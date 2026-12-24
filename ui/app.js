// The screen: it plays a run by ui/rules.js, draws it with ui/draw.js and hands
// it to ui/shared/records.js as it ends.
import { on, recall, remember, words } from "./leafen.js";
import { openView } from "./draw.js";
import { openHand } from "./hand.js";
import { openLessons } from "./lessons.js";
import { load } from "./pictures.js";
import * as R from "./rules.js";
import { openRecords } from "./shared/records.js";
import { drawRanking, drawResults } from "./shared/ranking.js";
import { skyAt } from "./sky.js";
import { openSound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const root = document.documentElement, body = document.body;
const view = openView($("sky")), sound = openSound(), lessons = openLessons();

const night = matchMedia("(prefers-color-scheme: dark)"), still = matchMedia("(prefers-reduced-motion: reduce)");
let theme;
const dress = () => { root.dataset.theme = theme ?? (night.matches ? "dark" : "light"); view.dress(root.dataset.theme === "dark"); };
night.addEventListener("change", dress);
on("context", (told) => { theme = told.theme; dress(); });
still.addEventListener("change", () => view.calm(still.matches));

const closer = () => view.view.wideField ? 1.2 : innerHeight < 740 ? 1.14 : 1.4;      // how near the first screen is
const down = () => (view.view.wideField ? 0.3 : innerHeight < 740 ? 0.4 : 0.355) / closer();           // and how far up it the footing stands
const calm = 350;                          // ms a card's button doesn't take what was meant for the run
const magpie = 1000, magpies = 10;          // metres that bring one to the bridge, and how many make one

let run = resting(), before = null, ticket = null, idle = true;
let left = 0, clock = 0, steps = 0, shownAt = 0, endedAt = 0, offset = 0, veil = 0, tempo = 1, tempoFor = 0;
let starting = false, unreached = false, recorded = false, keptAt = 0, hinted = "", hintTill = 0, flags = [], seen = false, metres = -1, danger = 0;
let bestBefore = 0, dayBefore = 0, builtBefore = 0, builtNow = 0;

// Before a run it hops on one footing, with none above.
function resting() { const made = R.newRun(1, 0); made.footings.length = 1; made.last.y = Infinity; return made; }

const state = () => body.dataset.state;
// Taking the keyboard is for after a press of theirs.
const focus = (id) => { if (navigator.userActivation?.hasBeenActive !== false) $(id).focus({ preventScroll: true }); };
const enter = (name) => { body.dataset.state = name; shownAt = performance.now(); };
const hand = openHand($("area"), { scale: () => view.view.plain, playing: () => state() === "playing" });

// ---- the run

function frame(now) {
  requestAnimationFrame(frame);
  const seconds = Math.min(Math.max(0, now - clock), 100) / 1000;      // a long gap is no time the person had
  clock = now;
  if (state() === "paused" || state() === "elsewhere") { if (seen) return; }
  const moving = state() === "playing" || idle;
  if (tempoFor > 0) { tempoFor -= seconds; if (tempoFor <= 0) tempo = 1; }
  if (moving && !run.ended) {
    left += seconds * R.paceAt(run.peak) * tempo;
    while (left >= 1 && !run.ended) {
      left--;
      before = { x: run.x, y: run.y, vy: run.vy };
      R.step(run, idle ? 0 : hand.axis(run));
      if (idle) { run.turns.length = 0; if (run.happened) view.show(run, run.happened); } else came();
      if (tempo < 0.2) left = Math.min(left, 0.999);
    }
  }
  if (run.ended && !run.won && !idle) {
    // One last flutter up into view, and down it goes.
    const at = (now - endedAt) / 1000;
    offset = 90 + at * 620 - at * at * 900;
  } else offset *= Math.max(0, 1 - seconds * 9);
  veil += ((idle ? 0 : 1) - veil) * Math.min(1, seconds * 5);
  const lesson = idle || run.ended ? null : lessons.now(run);
  const began = performance.now();
  const drawn = view.draw(run, before, run.ended ? 1 : left, state() === "playing" || idle || run.ended ? seconds : 0, {
    marks: lesson?.marks, steer: idle ? 0 : run.axis, flags: idle ? [] : flags, offset, veil,
    mother: !idle && run.level > 0, hold: idle ? -(view.view.tall * down()) : undefined,
    nobird: run.ended && !run.won && now - endedAt > 1300, frozen: run.ended, clear: idle, signs: performance.now() < signedTill, near: idle ? closer() : run.won ? 1 - 0.09 * Math.min(1, Math.max(0, (now - endedAt - 1100) / 900)) ** 2 : 1, names: (key) => say(`sky.${key}`),
  });
  view.took(performance.now() - began, seconds * 1000);
  // Words step back where the bird comes down on them.
  body.classList.toggle("dim", view.sky?.dark ?? false);
  body.classList.toggle("low", !idle && (drawn.y - view.view.bottom) / view.view.tall < 0.16);
  seen = true;
  if (idle) return;
  if (drawn.begun && !run.ended) { place(drawn.begun.key); sound.play("sky"); }
  if (danger > 0.62 && drawn.danger < 0.2 && !run.ended) sound.play("relief");
  danger = drawn.danger > 0.62 ? drawn.danger : drawn.danger < 0.2 ? 0 : danger;
  const height = R.score(run);
  if (height !== metres) { metres = height; $("metres").textContent = height; }
  tell(lesson, now);
  $("hand").classList.toggle("shown", state() === "playing" && lessons.handShows);
  if (run.ended && state() === "playing" && now - endedAt > (run.won ? 2900 : 820)) showEnd();
}

// What just came of a tick.
function came() {
  const { happened } = run;
  if (lessons.learn(run)) void remember("lessons", lessons.done);
  if (happened) {
    view.show(run, happened, { first: run.soars === 1 });
    if (happened.what === "landed") {
      const { footing } = happened;
      steps++;
      if (happened.soar) {
        sound.play("soar");
        if (!still.matches) { tempo = run.soars === 1 ? 0.04 : 0.2; tempoFor = 0.085; }
        bump();
      } else if (happened.tip && !happened.again) { sound.play("tip", { link: run.links }); if (run.links === 2) bump(); if (!still.matches) { tempo = 0.1; tempoFor = 0.03; } }
      else if (happened.cling && !still.matches) { sound.play("cling"); tempo = 0.1; tempoFor = 0.07; }
      else sound.play(footing.kind === R.DRUMS ? "drum" : footing.kind === R.CLOUD ? "stomp" : happened.cling ? "cling" : footing.kind === R.LEAF ? "leaf" : "hop", { step: steps });
    } else if (happened.what === "caught") { steps = 0; sound.play("caught"); if (!still.matches) { tempo = 0.03; tempoFor = 0.4; } }
    else if (happened.what === "bump") sound.play("bump");
  }
  // At the top of the first flight, a moment to look about.
  if (run.soars === 1 && run.soar === 0 && before.vy > 300 && run.vy <= 300 && run.vy > 200 && lastSoar !== run.soars && !still.matches) { tempo = 0.45; tempoFor = 0.25; lastSoar = run.soars; }
  // The bridge is glad as one stands on it, or a moment later where one flew by.
  if (run.crossed === run.tick) greets = run.tick + 150;
  if (greets && !run.ended && (run.tick >= greets || (happened?.what === "landed" && happened.footing.wide === R.SPANS))) { greets = 0; sound.play("bridge"); view.crossed(run); place("bridge"); }
  if (!recorded && run.level > 0 && bestBefore > 0 && R.score(run) > bestBefore) { recorded = true; sound.play("record"); view.record(run); $("height").classList.add("gold"); bump(); }
  if (run.ended) {
    endedAt = performance.now();
    if (run.won) { sound.play("bridge"); view.cheer(run); } else { sound.play("fall"); }
    end();
  } else if (run.tick - keptAt > 700) keep();
}
let signedTill = 0, quietTill = 0, greets = 0;
let lastSoar = 0;
const bump = () => { const { classList } = $("height"); classList.remove("jump"); void $("height").offsetWidth; classList.add("jump"); };

function tell(lesson, now) {
  const key = lesson?.key ?? (run.soars === 1 && run.level === 0 && view.bird.flying ? "flew" : "");
  if (hinted === "flew" && key !== "flew") hintTill = now;
  if (!key && hinted) { hintTill = Math.min(hintTill, now + 1300); if (hinted.startsWith("tip")) hintTill = now; hinted = ""; }
  if (key && key !== hinted && !(key === "tip" && now < quietTill)) { $("hint").textContent = say(`hint.${key}`); $("hint").classList.add("shown"); hintTill = now + 2600; if (lesson?.then) { lessons.done[lesson.then] = true; void remember("lessons", lessons.done); hintTill = now + 3200; } hinted = key; }
  // It says so for a while, and again only after some more hops.
  if (now >= hintTill && hinted === key && key) { quietTill = hintTill + 5000; if (now > quietTill && ["tip", "tipThree"].includes(key)) hinted = ""; }
  if (state() !== "playing" || run.ended || now >= hintTill || run.shelter > 40 || (run.soar > 0 && hinted !== "flew")) $("hint").classList.remove("shown");
}
function place(key) {
  const sign = $("place");
  sign.textContent = say(`sky.${key}`);
  sign.classList.remove("shown"); void sign.offsetWidth; sign.classList.add("shown"); signedTill = performance.now() + 2000;
}

const keep = () => { if (ticket && !run.ended && !idle && run.tick > 0) { keptAt = run.tick; void records.keep(ticket, run.level, run.tick, R.written(run.turns)); } };

// ---- beginning, resting, ending

const level = () => Math.max(records.told.records?.level ?? 0, ahead);
let ahead = 0;                             // learned in runs the server hasn't heard of

async function begin(kind) {
  if (starting) return;
  starting = true;
  body.setAttribute("aria-busy", "true");
  try {
    ticket = kind === "today" ? await records.dayTicket() : await records.ticket();
    unreached = false;
  } catch { unreached = true; show(); return; } finally { starting = false; body.removeAttribute("aria-busy"); }
  close();
  const learns = kind === "today" || kind === "straight" ? R.FULL : kind === "learn" ? Math.min(level(), 0) : level();
  const was = state() === "title" && idle ? run.y / 100 : 0;
  play(R.newRun(ticket.seed, learns));
  if (was) offset = was; else { view.clear(); view.settle(run); }
  if (kind === "learn") for (const key of Object.keys(lessons.done)) delete lessons.done[key];
  records.told.refused = false;
  show();
  if (!was) place(skyAt(0, root.dataset.theme === "dark").key);
  void records.look();                     // another screen may have been opened since
}

function play(next) {
  run = next; before = null; left = 0; idle = false; steps = 0; keptAt = run.tick; danger = 0; recorded = false; hinted = ""; endedAt = 0; tempo = 1; tempoFor = 0;
  lastSoar = run.soars; greets = 0;
  const { records: kept } = records.told;
  bestBefore = Math.max(kept?.best ?? 0, bestHere);
  dayBefore = kept?.today?.mine?.score ?? 0;
  builtBefore = Math.max(builtNow, kept?.together ?? 0);
  $("height").classList.remove("gold");
  $("hint").classList.remove("shown");
  lessons.level(level(), kept?.runs ?? 0);
  lessons.begin();
  hand.let();
  flags = run.level === 0 ? [] : [
    ...(ticket.day ? [] : (kept?.week ?? []).filter((each) => !each.mine).map((each) => ({ score: each.score, label: each.name || say("nameless") }))),
    ...((ticket.day ? dayBefore : bestBefore) > 0 ? [{ kind: "nest", score: ticket.day ? dayBefore : bestBefore, label: say("nest") }] : []),
  ];
  goOn();
}

function goOn() {
  hand.let();
  clock = performance.now();
  enter("playing");
  seen = false;
  document.activeElement?.blur();
}

function pause() {
  if (state() !== "playing" || run.ended) return;
  keep();
  sound.hush();
  hand.let();
  $("left-at").textContent = say("left_at", { height: R.score(run) });
  enter("paused");
  focus("on");
}
function resume() { tempo = 0.45; tempoFor = 0.8; goOn(); }

let bestHere = 0;
function end() {
  const height = R.score(run), learned = R.learned(run);
  bestHere = Math.max(bestHere, height);
  ahead = Math.max(ahead, learned);
  builtNow = builtBefore + height;
  void records.finish(ticket, run.level, R.written(run.turns));
}

function showEnd() {
  enter("over");
  const height = R.score(run), full = run.level === R.FULL, top = run.level > 0 && height > (ticket.day ? dayBefore : bestBefore);
  $("over").classList.toggle("best", top);
  $("over").classList.toggle("won", run.won);
  $("kind").textContent = run.won ? say("won") : ticket.day ? say("today") : run.level > 0 && !top && bestBefore > 0 ? say("best_is", { height: bestBefore }) : "";
  counts(height);
  $("line").textContent = line(height, full, top);
  $("sitting").src = run.won ? "./art/magpie-cheer.webp" : "./art/magpie-shake.webp";
  $("sitting").classList.toggle("shakes", !run.won);
  if (!run.won) setTimeout(() => { $("sitting").src = "./art/magpie-sit.webp"; $("sitting").classList.remove("shakes"); }, 620);
  $("again").textContent = say(run.won ? "next" : "again");
  $("learn").hidden = !(full && !lessons.done.fly);
  build();
  if (run.won && !still.matches) view.rains(4); else view.sparks.clear();
  sound.play("card");
  show();
  focus("again");
}

// The height counts up to what it is, and gives a hop as it gets there.
let counting = 0;
function counts(height) {
  const digits = document.createTextNode(""), began = performance.now(), mine = ++counting;
  $("result").replaceChildren(digits, Object.assign(document.createElement("small"), { textContent: say("m") }));
  $("result").setAttribute("aria-label", say("height", { height }));
  $("result").classList.remove("there");
  const go = (now) => {
    if (mine !== counting) return;
    const part = still.matches ? 1 : Math.min(1, Math.max(0, now - began - 120) / 520);
    digits.data = String(Math.round(height * (1 - (1 - part) ** 3)));
    if (part < 1) requestAnimationFrame(go); else { $("result").classList.add("there"); if (!still.matches && height > 0) view.puffs(); }
  };
  go(began + (still.matches ? 1e4 : 0));
}

const build = () => { span($("build").querySelector(".span"), builtNow, builtBefore); $("build").querySelector("p").textContent = builtLine(builtNow); };

// One line of what is near: the best, someone's flag or the next sky.
function line(height, full, top) {
  if (run.won) return say("won_next");
  if (top && height > 0) return say("new_best");
  const next = [];
  if (run.level > 0) {
    for (const each of flags) if (each.score > height) next.push({ far: each.score - height, text: each.kind === "nest" ? "to_nest" : "to_flag", name: each.label });
  } else if (run.level === 0) next.push({ far: R.SOONER / R.METRE - height, text: "to_bridge" });
  const sky = skyAt(height, root.dataset.theme === "dark"), then = skyAt(sky.to + 1, root.dataset.theme === "dark");
  next.push({ far: sky.to - height, text: "to_sky", name: say(`sky.${then.key}`) });
  const nearest = next.sort((a, b) => a.far - b.far)[0];
  return say(nearest.text, { far: Math.max(1, nearest.far), name: nearest.name });
}

function goHome() {
  if (ticket && !run.ended && !idle) keep();
  view.clear();
  run = resting(); before = null; idle = true; offset = 0; veil = 0; left = 0; ticket = null; flags = [];
  view.settle(run); view.nearer(closer());
  view.view.bottom = -(view.view.tall * down());
  $("hint").classList.remove("shown"); $("hand").classList.remove("shown");
  enter("title");
  show();
}

// The run left in the middle, here or on another screen, is taken up where it was.
function takeUp() {
  const { going } = records.told;
  if (!going || !idle || state() !== "title") return false;
  const back = R.replay(going.seed, going.level, going.turns, going.ticks);
  records.told.going = null;
  if (back.ended || back.tick < 120) return false;
  ticket = { ticket: going.ticket, seed: going.seed, ...(going.day ? { day: going.day } : {}) };
  play(back);
  view.clear(); view.settle(run); veil = 1;
  for (const key of ["move"]) lessons.done[key] = true;
  pause();
  return true;
}

async function takeOver() {
  try {
    await records.open();
    unreached = false;
    enter("title");
    idle = true;
    if (!takeUp()) goHome();
  } catch { unreached = true; show(); }
}

// ---- all that isn't the sky, from what the worker last told

let say = (key) => key;
function show() {
  const { records: kept, waiting, trouble, refused } = records.told;
  $("note").textContent = refused ? say("refused") : waiting.length > 0 && trouble ? say("waiting") : unreached ? say("unreached") : "";
  $("straight").hidden = level() >= R.FULL || state() !== "title" || (kept?.runs ?? 0) > 0 && level() > 0;
  const met = { bridge: (kept?.runs ?? 0) > 0 || ahead > 0, mine: (kept?.runs ?? 0) > 0 || ahead > 0, today: level() >= R.FULL, week: level() >= 2 };
  for (const [name, is] of Object.entries(met)) { document.querySelector(`[data-opens="${name}"]`).hidden = !is; $(name).classList.toggle("unmet", !is); }
  labels();
  if (!kept) return;
  if (kept.elsewhere && state() !== "elsewhere") { sound.hush(); close(); enter("elsewhere"); }
  drawRanking($("ranking"), kept, say);
  $("few").textContent = kept.week.length === 0 ? say("week_empty") : kept.week.length === 1 && kept.mine ? say("week_alone", { best: kept.best }) : "";
  $("best").textContent = kept.best > 0 ? say("best_is", { height: kept.best }) : "";
  drawResults($("results"), kept.last, kept.best);
  $("runs").textContent = say("runs", { count: kept.runs });
  $("nameless").checked = kept.nameless;
  const built = Math.max(kept.together, waiting.length > 0 ? builtNow : 0);
  span($("bridge").querySelector(".span"), built, built);
  $("built").textContent = builtLine(built);
  $("arch").hidden = !met.bridge;
  span($("arch"), built, built);
  if (state() === "over" && waiting.length === 0 && kept.together !== builtNow) { builtNow = kept.together; build(); }
  const { today } = kept, rows = [["day_mine", today.mine && say("height", { height: today.mine.score })], ["day_first", today.first && !today.first.mine && `${today.first.name || say("nameless")} ${say("height", { height: today.first.score })}`],
    ["day_place", today.mine && today.many > 1 && String(today.mine.place)], ["day_before", today.yesterday && say("height", { height: today.yesterday.score })], ["day_then", today.then && !today.then.mine && `${today.then.name || say("nameless")} ${say("height", { height: today.then.score })}`]];
  $("day").replaceChildren(...rows.filter(([, text]) => text).map(([key, text]) => { const row = document.createElement("div"), name = document.createElement("dt"), value = document.createElement("dd"); name.textContent = say(key); value.textContent = text; row.append(name, value); return row; }));
}

// The bridge the week builds: a first one of ten kilometres, and each after it twice as long.
function bridgeAt(total) {
  let long = magpie * magpies, whole = 0;
  while (total >= long) { total -= long; long *= 2; whole++; }
  return { whole, there: Math.floor(total / long * magpies), left: Math.ceil(long / magpies - total % (long / magpies)) };
}
function span(box, total, was) {
  const { there: some, whole } = bridgeAt(total), there = some === 0 && whole > 0 ? magpies : some, old = bridgeAt(was), from = old.whole === whole ? old.there || (whole > 0 ? magpies : 0) : some === 0 ? old.there : 0;
  box.replaceChildren(...Array.from({ length: magpies }, (_, at) => {
    const one = document.createElement("i"), across = at / (magpies - 1);
    one.style.left = `${11 + across * 82}%`; one.style.top = `${96 - Math.sin(across * Math.PI) * 40}%`; one.style.zIndex = at; one.style.setProperty("--at", at);
    one.className = at >= there ? "none" : at >= from ? "new" : "";
    if (at >= from) one.style.animationDelay = `${0.35 + (at - from) * 0.12}s`;
    return one;
  }));
}
function builtLine(total) { const { whole, there, left: more } = bridgeAt(total); return [whole > 0 ? say("bridges", { count: whole }) : "", there === 0 && whole > 0 ? "" : say("to_magpie", { far: more })].filter(Boolean).join(" · "); }

const records = openRecords({ changed: () => { show(); if (records.told.going) takeUp(); } });

// ---- buttons, keys and windows

const close = () => { delete $("cards").dataset.open; };
for (const each of document.querySelectorAll("[data-opens]")) each.addEventListener("click", () => { $("cards").dataset.open = each.dataset.opens; sound.play("card"); focus("close"); void records.look(); });
$("close").addEventListener("click", close);
$("cards").addEventListener("click", (event) => { if (event.target === $("cards")) close(); });
$("play").addEventListener("click", () => void begin());
$("area").addEventListener("click", () => { if (state() === "title" && !$("cards").dataset.open) void begin(); });
$("straight").addEventListener("click", () => void begin("straight"));
$("play-today").addEventListener("click", () => { if (state() !== "playing") void begin("today"); });
const again = () => { if (performance.now() - shownAt > calm) void begin(ticket?.day ? "today" : undefined); };
$("again").addEventListener("click", again);
$("learn").addEventListener("click", () => void begin("learn"));
$("on").addEventListener("click", resume);
$("pause").addEventListener("click", pause);
$("home").addEventListener("click", goHome);
$("leave").addEventListener("click", goHome);
$("here").addEventListener("click", () => void takeOver());

addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === "Escape") return $("cards").dataset.open ? close() : pause();
  if (event.code !== "Space" || (event.target instanceof Element && event.target.closest("aside, .quiet, #ways, #pause"))) return;
  event.preventDefault();
  if (event.repeat) return;
  switch (state()) {
    case "playing": return pause();
    case "paused": return resume();
    case "over": return again();
    case "title": return void begin();
    case "elsewhere": return void takeOver();
  }
});
// Some browsers press a focused button as the space bar comes up.
addEventListener("keyup", (event) => { if (event.code === "Space" && !(event.target instanceof Element && event.target.closest("aside, .quiet, #ways"))) event.preventDefault(); });
addEventListener("blur", pause);
addEventListener("pagehide", () => { pause(); keep(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); sound.hush(); } else if (state() !== "playing") void records.look(); });
addEventListener("contextmenu", (event) => event.preventDefault());

const soundWords = () => { for (const each of document.querySelectorAll(".sound")) each.textContent = say(sound.on ? "sound_off" : "sound_on"); };
for (const each of document.querySelectorAll(".sound")) each.addEventListener("click", () => { sound.set(!sound.on); soundWords(); if (sound.on) sound.play("tip", { link: 1 }); });

$("nameless").addEventListener("change", async ({ target }) => {
  target.disabled = true;
  try { await records.leaveNameOut(target.checked); } catch { show(); $("note").textContent = say("not_changed"); }
  target.disabled = false;
});
let sure = 0;
const unsure = () => { clearTimeout(sure); sure = 0; $("clear").classList.remove("sure"); $("clear").textContent = say("clear"); };
$("clear").addEventListener("click", async () => {
  if (!sure) { sure = setTimeout(unsure, 4000); $("clear").classList.add("sure"); $("clear").textContent = say("clear_sure"); return; }
  unsure();
  try { await records.clear(); bestHere = bestBefore = 0; show(); } catch { $("note").textContent = say("not_changed"); }
});

// The four small buttons' words are as large as the longest of them allows, and never broken in the middle.
function labels() {
  const all = [...document.querySelectorAll("#ways button")];
  for (let size = 14; size >= 10; size -= 0.5) { for (const each of all) each.style.fontSize = `${size}px`; if (all.every((each) => each.scrollWidth <= each.clientWidth + 1)) break; }
}

function fit() {
  view.fit();
  if (idle) view.nearer(closer());
  const wide = view.view.side >= 270 && innerHeight >= 740;
  body.classList.toggle("wide", wide);
  labels();
  root.style.setProperty("--margin", `${view.view.side}px`);
  if (idle) { view.settle(run); view.view.bottom = -(view.view.tall * down()); }
  seen = false;
}
new ResizeObserver(fit).observe($("sky"));

dress();
view.calm(still.matches);
fit();
for (const name of ["magpie-rise", "magpie-top", "magpie-fall", view.sky?.far ?? skyAt(0, root.dataset.theme === "dark").far, skyAt(0, root.dataset.theme === "dark").step, skyAt(0, root.dataset.theme === "dark").bank, "cloud-1", "cloud-2", "cloud-3", "cloud-4", "cloud-5", "cloud-6", root.dataset.theme === "dark" ? "near-lanterns" : "near-branch"]) void load(name);
requestAnimationFrame((now) => { clock = now; frame(now); });
// The rest, once the first screen stands.
setTimeout(() => { for (const name of ["magpie-tiptoe", "magpie-tiptoe-2", "magpie-cling", "magpie-cling-2", "magpie-fly-up", "magpie-fly-mid", "magpie-fly-down", "magpie-hover", "magpie-climb", "magpie-land", "magpie-open", "magpie-dip", "magpie-gather", "magpie-hugged", "magpie-shake", "magpie-dizzy", "step-branch-2", "step-branch-3", "step-straw-2", "step-straw-3", "step-cloud-2", "step-cloud-3", "step-dusk-2", "step-star-2", "stone-2", "fruit", "tassel", "stroke-ring", "flash-wings", "mist-1", "mist-2", "near-leaf", "far-trees", "flash-bud", "flash-half", "flash-loose", "magpie-soar", "magpie-tail", "mother-come", "mother-watch", "mother-hug", "magpie-reach", "magpie-turn", "friend-tilt", "friend-preen", "far-pavilion", "far-poles", "step-branch-4", "step-branch-5", "step-cloud-4", "feather-gold", "mother-dive", "mother-hold", "friend-up", "friend-down", "friend-land", "friend-cheer", "magpie-cheer", "magpie-sit", "step-straw", "step-cloud", "step-dusk", "step-star", "step-moon", "step-bridge", "stone-frost", "stone-star", "leaf", "leaf-left", "leaf-right", "kite", "drum", "stone", "grumble", "burst", "mother", "mother-throw", "mother-fly", "nest", "flag", "perch"]) void load(name); }, 300);

say = await words();
document.title = say("title");
root.dataset.title = [...say("title")].length <= 5 ? "short" : [...say("title")].length <= 14 && Math.max(...say("title").split(" ").map((word) => word.length)) <= 10 ? "middling" : "long";
// The bridge hangs right under the title, on one line or on two.
labels();
new ResizeObserver(([{ target }]) => root.style.setProperty("--title-high", `${target.offsetHeight}px`)).observe(document.querySelector("h1"));
// The drawn letters are for the languages that have them all.
root.dataset.letters = [...document.querySelectorAll("[data-say]")].every((each) => /^[ -~\uac00-\ud7a3]*$/.test(say(each.dataset.say))) ? "drawn" : "plain";
for (const each of document.querySelectorAll("[data-say]")) each.textContent = say(each.dataset.say);
for (const each of document.querySelectorAll("[data-say-label]")) each.ariaLabel = say(each.dataset.sayLabel);
unsure();
soundWords();
Object.assign(lessons.done, await recall("lessons") ?? {});
show();
records.begin().catch(() => { unreached = true; show(); });
