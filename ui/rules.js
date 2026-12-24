// The rules, apart from drawing. worker/rules.go says the same in Go, and
// tests/runs.json checks both.
//
// Whole numbers only, so that both come out alike: a hundredth of a step on a
// field 360 wide, y upwards, one tick at a time. A metre is ten steps.
export const WIDE = 36000, METRE = 1000;
export const GRAVITY = 45, HOP = 1220;             // 165 steps high, 54 ticks long
export const TIP = 1310, TIPTOP = 1410;            // a tiptoe hop: 190 steps high, and 221 at the very end of the toes
export const DRUM = 2060, STOMP = 1500, CAUGHT = 2000;
export const SOAR = 2300, SOARING = 32;            // ticks of flight
export const GRASP = 1100;                         // how far over the top of a hop it still gets hold
export const SURE = 9;                             // plain hops before the first run has tiptoes
export const LINKS = 3;                            // tiptoes in a row that make one, each on another footing
/** Where the feet may be from a footing's middle: up to the first it is a plain
 * hop, up to the second on tiptoe, up to the third it catches the edge with its
 * wings and scrambles up, and past that it falls. */
export const reaches = (wide) => [whole(wide * 38 / 100), whole(wide / 2) + Math.min(1400, whole(wide * 26 / 100)), whole(wide / 2) + 2600];
export const FASTEST = 580, PUSH = 95, TURNS = 16; // sideways: the most, the change a tick, the steps of the steering
export const EYE = 34000;                          // the bird never goes higher over the ground line than this
export const DROP = 2500;                          // below the ground line, where a fall ends
export const AHEAD = 110000;
export const FULL = 4;                             // the level where everything is met
export const REGROWS = 170;                         // ticks till a leaf is there again
export const MOST_TICKS = 60 * 60 * 30;
// Bridges of magpies: one at each kilometre, sooner for who still learns. The
// first run ends at its first; later ones go on past it with what is new next.
export const BRIDGE = 1000 * METRE, SOONER = 600 * METRE;
/** So far into a part falls are caught, and past it its lessons are done. */
export const LEARNED = 240 * METRE;
/** The part of the way the bird is in: each of a learner's begins at a bridge, with the next new things. */
export const partAt = (run) => run.parts.findLast((each) => run.peak >= each.from) ?? run.parts[0];
export const learned = (run) => { const { level, from } = partAt(run); return level < FULL && run.peak - from >= LEARNED && (level > 0 || run.soars > 0) ? level + 1 : level; };
export const SPANS = 9000;                          // how wide its footings are
export const bridgeOf = (level) => level < FULL ? SOONER : BRIDGE;

// Kinds of footing.
export const STILL = 0, LEAF = 1, KITE = 2, DRUMS = 3, STONE = 4, CLOUD = 5;
// Kinds of stretch.
export const REST = 0, PLAIN = 1, LEAVES = 2, KITES = 3, BIG = 4, WIND = 5, STORM = 6, TINY = 7, SPAN = 8;

const whole = Math.trunc;
const between = (from, to, at, start, end) => at <= start ? from : at >= end ? to : from + whole((to - from) * (at - start) / (end - start));
export const apart = (a, b) => { let d = (a - b) % WIDE; if (d > WIDE / 2) d -= WIDE; if (d < -WIDE / 2) d += WIDE; return d; };

export function newRun(seed, level = FULL) {
  const run = {
    seed, level, random: seed >>> 0, tick: 0, x: WIDE / 2, y: 0, vx: 0, vy: HOP, axis: 0,
    ground: -14000, peak: 0, links: 0, soar: 0, dizzy: 0, ended: false, won: false, turns: [],
    footings: [], stretches: [], made: 0, next: 0, last: { x: WIDE / 2, y: 0 }, bag: [], kites: 0, shelter: 0, making: level, parts: [{ level, from: 0 }], lessons: 0, bridges: [],
    mother: true, tips: 0, clings: 0, soars: 0, landings: 0, caught: 0, happened: null, back: 0, crossed: 0,
  };
  put(run, STILL, WIDE / 2, 0, 12000);
  begin(run);
  make(run);
  return run;
}

function chance(run, below) {
  let t = run.random = (run.random + 0x6D2B79F5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % below;
}

function put(run, kind, x, y, wide, sway = 0, speed = 0) {
  const footing = { id: run.made++, kind, x, y, wide, sway, speed, phase: sway ? chance(run, 4096) : 0, gone: 0, tipped: false };
  // A storm cloud never hangs right under what comes next: it goes to the other side.
  const over = run.footings.at(-1);
  if (over?.kind === CLOUD && kind !== CLOUD && y - over.y < 7000 && Math.abs(apart(x, over.x)) < 6500) over.x = Math.max(4200, Math.min(WIDE - 4200, (over.x + WIDE / 2) % WIDE));
  run.footings.push(footing);
  return footing;
}

/** Where a footing is at a tick: a kite goes to and fro. */
export function placeOf(footing, tick) {
  if (!footing.sway) return footing.x;
  const at = (footing.phase + tick * footing.speed) & 4095, up = at <= 2047 ? at : 4095 - at;   // 0…2047 and back
  const eased = whole(up * up * (3 * 2047 - 2 * up) / (2047 * 2047));                            // slow at both ends
  return footing.x - footing.sway + whole(2 * footing.sway * eased / 2047);
}

/** Whether a footing isn't there now: a cloud that burst, a leaf that fell and hasn't grown again. */
export const hidden = (each, tick) => each.gone > 0 && (each.kind !== LEAF || tick - each.gone < REGROWS);

// How hard it is at a height, as numbers.
export const gapAt = (y) => between(7400, 14000, y, 0, 1700000);
export const wideAt = (y) => y < 1500000 ? between(6800, 4600, y, 60000, 1500000) : between(4600, 2400, y, 1500000, 3500000);
/** How many ticks a second: the same hops, quicker the higher one is. */
export const paceAt = (y) => between(600, 840, y, 150000, 2800000) / 10;
/** How much the mist rises a tick. It is slower than anyone climbs, and waits for no one. */
export const mistAt = (y) => between(0, 130, y, 100000, 3600000);

// The first run is all plain footings: it grows hard sooner, and its footings are
// wider at first. Who has met everything begins where others are at 300 metres.
const hard = (run, y) => run.level === 0 ? whole(y * 14 / 10) : run.level === FULL ? y + 300000 : y;

const lessons = [[], [LEAVES, BIG], [KITES, WIND], [STORM, TINY]];
const known = [[PLAIN], [LEAVES, BIG], [LEAVES, BIG, KITES, WIND], [LEAVES, BIG, KITES, WIND, STORM, TINY], [LEAVES, BIG, KITES, WIND, STORM, TINY]];

// The next stretch: hard ones by turns from a bag, a rest between them.
function begin(run) {
  const from = run.next, count = run.stretches.length, before = run.stretches.at(-1);
  let kind = REST, tall = run.level === FULL ? 25000 : 45000, also = 0, lesson = false, way = 0;
  const bridge = bridgeOf(run.making);
  if (count > 0) {
    const taught = lessons[run.making] ?? [];
    if (whole((from + 60000) / bridge) > whole((before.from + 60000) / bridge)) {
      kind = SPAN; tall = run.level === 0 ? 900000 : 90000;
      run.bridges.push(from + 6000);
      if (run.making > 0 && run.making < FULL) { run.making++; run.lessons = 0; run.bag = []; run.parts.push({ level: run.making, from }); }
    }
    else if (before.kind !== REST) { kind = REST; tall = between(50000, 32000, from, 0, 1500000); }
    else {
      if (run.lessons < taught.length) { kind = taught[run.lessons++]; lesson = true; tall = 70000; }
      else {
        if (run.bag.length === 0) run.bag = known[run.making].slice();
        kind = run.bag.splice(chance(run, run.bag.length), 1)[0];
        tall = kind === WIND ? 60000 + chance(run, 30000) : 80000 + chance(run, 50000);
        if (run.making >= FULL && from > 900000 && kind !== WIND && kind !== BIG && chance(run, 100) < between(25, 80, from, 900000, 2000000)) also = from > 1500000 && (kind === LEAVES || kind === KITES || kind === TINY) && chance(run, 2) ? STORM : WIND;
      }
      if (kind === WIND || also === WIND) way = chance(run, 2) ? 1 : -1;
    }
  }
  run.stretches.push({ kind, also, from, to: from + tall, lesson, way });
}

function spot(run, near, reach, least = 3500) {
  // Not straight above the last, and not farther than a hop goes with ease.
  const side = chance(run, 2) ? 1 : -1, far = least + chance(run, reach);
  const x = near + side * far, edge = 4200;
  if (x < edge) return Math.min(WIDE - edge, near + far);
  if (x > WIDE - edge) return Math.max(edge, near - far);
  return x;
}

function make(run) {
  while (run.last.y < run.ground + AHEAD) {
    const y = run.last.y;
    let stretch = run.stretches.at(-1);
    if (y >= stretch.to) { run.next = stretch.to; begin(run); stretch = run.stretches.at(-1); }
    const { kind, lesson } = stretch, gap = gapAt(hard(run, y)), wide = wideAt(hard(run, y)) + (run.level === 0 ? between(1000, 0, y, 0, 300000) : 0);
    const step = Math.min(14500, whole(gap * (80 + chance(run, 41)) / 100));
    const x = spot(run, run.last.x, 12500);
    if (kind === REST) { put(run, STILL, x, y + whole(step * 8 / 10), wide + 800); next(run, x, y + whole(step * 8 / 10)); side(run, 45); }
    else if (kind === SPAN) { put(run, STILL, x, y + 8000, SPANS); next(run, x, y + 8000); }
    else if (kind === PLAIN || kind === WIND) {
      // High up the wind blows over leaves as well.
      put(run, y > 1500000 && chance(run, 100) < 40 ? LEAF : STILL, x, y + step, wide); next(run, x, y + step); side(run, 40);
    }
    else if (kind === LEAVES) {
      const dry = lesson ? run.made % 2 === 0 : chance(run, 100) < between(45, 80, y, 0, 2000000);
      put(run, dry ? LEAF : STILL, x, y + step, dry ? wide + 400 : wide); next(run, x, y + step); side(run, 30);
      if (stretch.also === STORM) cloud(run, 35);
    } else if (kind === KITES) {
      // Two kites at most, then something that stays to rest on.
      const flies = lesson || chance(run, 100) < between(60, 90, y, 0, 1500000), kite = flies && run.kites < 2, sway = 5000 + chance(run, 6000);
      run.kites = kite ? run.kites + 1 : 0;
      if (kite) {
        const middle = Math.max(4200 + sway, Math.min(WIDE - 4200 - sway, x));
        put(run, KITE, middle, y + step, wide + 400, sway, between(14, 26, y, 100000, 2000000) + chance(run, 6)); next(run, middle, y + step);
      } else { put(run, STILL, x, y + step, wide); next(run, x, y + step); }
      if (stretch.also === STORM) cloud(run, 35); else if (!kite) side(run, 60);
    } else if (kind === BIG) {
      // A few footings, a drum among them, and a gap only the drum gets over.
      const at = y + whole(step * 9 / 10);
      put(run, STILL, x, at, wide);
      const beside = spot(run, x, 5500, 7000);
      put(run, DRUMS, beside, at + 2500 + chance(run, 2500), 5200);
      const over = spot(run, beside, 7000), far = at + 23000 + chance(run, whole(between(6000, 14000, y, 0, 1500000)));
      put(run, STILL, over, far, wide + 1000);
      put(run, STILL, spot(run, over, 9000), far - 3500, wide);
      next(run, over, far);
    } else if (kind === STORM) {
      put(run, STILL, x, y + step, wide); next(run, x, y + step);
      if (!cloud(run, lesson ? 75 : between(35, 60, y, 0, 2000000))) side(run, 60);
    } else {
      const at = y + whole(step * 8 / 10);
      put(run, STONE, x, at, 2600); next(run, x, at);
      if (chance(run, 100) < 70) put(run, STONE, spot(run, x, 14000), at - 1500 + chance(run, 3000), 2600);
      if (stretch.also === STORM) cloud(run, 30);
    }
  }
}
const next = (run, x, y) => { run.last.x = x; run.last.y = y; };
// A storm cloud over the last footing, off to a side.
function cloud(run, often) {
  if (chance(run, 100) >= often) return false;
  const { x, y } = run.last;
  put(run, CLOUD, spot(run, x, 6500, 6800), y + 5000 + chance(run, 3000), 4800);
  return true;
}
// Another footing beside the way, so that there is one to choose.
function side(run, often) {
  const { x, y } = run.last;
  if (chance(run, 100) >= often + between(35, -30, hard(run, y), 200000, 2500000)) return;
  put(run, STILL, spot(run, x, 9500, 8000), y - 2500 + chance(run, 5000), wideAt(hard(run, y)));
}

export const stretchAt = (run, y) => run.stretches.find((each) => y < each.to) ?? run.stretches.at(-1);
export const score = (run) => whole(run.peak / METRE);
/** Whether a fall here is caught for nothing: while something new is learned. */
export const caughtHere = (run) => partAt(run).level < FULL && run.peak - partAt(run).from < LEARNED;

// How far the wind pushes in a tick at a height.
function blownAt(run, y) {
  const { kind, also, way } = stretchAt(run, y);
  return kind === WIND || also === WIND ? way * between(110, 180, y, 0, 2000000) : 0;
}
/** What it comes down on if it is steered on as it is, or null. */
export function ahead(run) {
  if (run.soar > 0 || run.dizzy > 0) return null;
  let { x, y, vx, vy } = run;
  const wanted = whole(run.axis * FASTEST / TURNS);
  for (let tick = run.tick + 1; tick < run.tick + 70 && y > run.ground; tick++) {
    vx += Math.max(-PUSH, Math.min(PUSH, wanted - vx));
    x = (x + vx + (tick - run.tick > run.shelter - 1 ? blownAt(run, y) : 0) + WIDE) % WIDE;
    const from = y;
    vy -= GRAVITY; y += vy;
    if (vy >= 0) continue;
    let on = null;
    for (const each of run.footings) if (each.y <= from && each.y >= y && (!on || each.y > on.y) && !hidden(each, tick) && Math.abs(apart(x, placeOf(each, tick))) <= reaches(each.wide)[2]) on = each;
    if (!on && vy >= -GRAVITY) for (const each of run.footings) if (each.y > from && each.y <= from + GRASP && (!on || each.y < on.y) && !hidden(each, tick) && Math.abs(apart(x, placeOf(each, tick))) <= reaches(each.wide)[1]) on = each;
    if (on) return on;
  }
  return null;
}

/** Goes on a tick, steered by axis (-16…16). run.happened says what came of it, for drawing alone. */
export function step(run, axis) {
  if (run.ended) return;
  if (axis !== run.axis) { run.axis = axis; run.turns.push(run.tick, axis); }
  run.tick++;
  run.happened = null;
  const wanted = run.dizzy > 0 ? 0 : whole(axis * FASTEST / TURNS);
  run.vx += Math.max(-PUSH, Math.min(PUSH, wanted - run.vx));
  // Just thrown back up, it is spared the wind that brought it down.
  if (run.shelter > 0) run.shelter--;
  const blown = run.soar === 0 && run.shelter === 0 ? blownAt(run, run.y) : 0;
  run.x = (run.x + run.vx + blown + WIDE) % WIDE;
  const from = run.y;
  if (run.soar > 0) { run.soar--; run.vy = run.soar === 0 ? HOP : SOAR; } else run.vy -= GRAVITY;
  run.y += run.vy;
  if (run.dizzy > 0) run.dizzy--;

  if (run.vy < 0) {
    // The highest footing passed on the way down is the one that is landed on.
    let on = null;
    for (const each of run.footings) {
      if (hidden(each, run.tick) || each.y > from || each.y < run.y || (on && on.y >= each.y)) continue;
      if (Math.abs(apart(run.x, placeOf(each, run.tick))) <= reaches(each.wide)[2]) on = each;
    }
    // At the very top it still gets hold of a footing it all but reached.
    if (!on && run.vy >= -GRAVITY && from >= run.y) for (const each of run.footings) {
      if (hidden(each, run.tick) || each.y <= from || each.y > from + GRASP || (on && on.y <= each.y)) continue;
      if (Math.abs(apart(run.x, placeOf(each, run.tick))) <= reaches(each.wide)[1]) on = each;
    }
    if (on) land(run, on, on.y > from);
  } else if (run.soar === 0 && run.dizzy === 0) {
    for (const each of run.footings) {
      if (each.kind !== CLOUD || each.gone) continue;
      if (Math.abs(apart(run.x, each.x)) < whole(each.wide / 2) + 700 && run.y + 3000 > each.y - 1500 && run.y < each.y - 1000) {
        run.vy = -100; run.dizzy = 16; run.links = 0; each.gone = run.tick;      // It rains itself out.
        run.happened = { what: "bump", footing: each };
        break;
      }
    }
  }
  if (run.y > run.peak) {
    // Past a bridge the mother is there again.
    if (run.bridges.length > 0 && run.y >= run.bridges[0]) { run.bridges.shift(); run.crossed = run.tick; if (!run.mother) { run.mother = true; run.back = run.tick; } }
    run.peak = run.y;
  }
  const mist = run.soar === 0 && run.level > 0 ? mistAt(run.peak) : 0;
  if (mist > 0 || run.y - EYE > run.ground) {
    run.ground = Math.max(run.ground + mist, run.y - EYE);
    if (run.footings[0].y < run.ground - 8000) run.footings = run.footings.filter((each) => each.y >= run.ground - 8000);
    make(run);
  }
  if (run.y < run.ground - DROP) {
    const free = caughtHere(run);
    if (free || run.mother) {
      if (!free) run.mother = false;
      run.vy = CAUGHT; run.shelter = 110; run.dizzy = 0; run.links = 0; run.caught++; run.happened = { what: "caught", free };
    }
    else { run.ended = true; run.happened = { what: "fell" }; }
  }
  // The first run has made it at the bridge.
  if (run.level === 0 && run.happened?.what === "landed" && run.happened.footing.wide === SPANS) run.ended = run.won = true;
  if (run.tick >= MOST_TICKS) run.ended = true;
}

function land(run, on, grasped = false) {
  const off = apart(run.x, placeOf(on, run.tick));
  run.y = on.y;
  run.landings++;
  run.dizzy = 0;
  // The first run is on two feet till its first hops are made.
  const ready = run.level > 0 || run.landings > SURE;
  const far = Math.abs(off), [plain, toes] = reaches(on.wide), springs = on.kind === CLOUD || on.kind === DRUMS;
  const tip = !springs && !grasped && ready && far > plain && far <= toes, cling = !springs && (grasped || far > toes);
  run.happened = { what: "landed", footing: on, off, tip, cling, soar: false, lost: 0 };
  if (on.kind === LEAF || on.kind === CLOUD) on.gone = run.tick;
  if (on.kind === DRUMS) run.vy = DRUM;
  else if (on.kind === CLOUD) run.vy = STOMP;
  else if (tip) {
    run.tips++;
    run.vy = TIP + whole((TIPTOP - TIP) * (far - plain) / (toes - plain));
    // One footing gives one feather: hopping on the spot earns nothing more.
    const anew = !on.tipped;
    on.tipped = true;
    if (!anew) { run.happened.again = true; run.vy = HOP; }
    else if (++run.links === LINKS) { run.links = 0; run.soar = SOARING; run.vy = SOAR; run.soars++; run.happened.soar = true; }
  } else {
    run.vy = HOP;
    // Only the middle costs the feathers: one that aims for the edge and slips keeps them.
    if (cling) run.clings++;
    else if (run.level > 0) { run.happened.lost = run.links; run.links = 0; }
  }
}

// The steering on its way to the server: how many ticks since the last change,
// and a letter for where it went, from A for -16 to g for 16.
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg";
export function written(turns) {
  let text = "", last = 0;
  for (let at = 0; at < turns.length; at += 2) {
    text += turns[at] - last + letters[turns[at + 1] + TURNS];
    last = turns[at];
  }
  return text;
}
/** Plays written steering again, up to a tick. */
export function replay(seed, level, text, ticks) {
  const run = newRun(seed, level);
  let tick = 0, axis = 0;
  for (const [, passed, letter] of text.matchAll(/(\d+)([A-Za-g])/g)) {
    tick += Number(passed);
    while (run.tick < tick && run.tick < ticks && !run.ended) step(run, axis);
    axis = letters.indexOf(letter) - TURNS;
  }
  while (run.tick < ticks && !run.ended) step(run, axis);
  return run;
}
/** A number for all that a run is now, to hold two of them against each other. */
export function sum(run) {
  let all = 0;
  for (const each of [run.x, run.y, run.vx, run.vy, run.ground, run.peak, run.links, run.soar, run.dizzy, run.made, run.random, run.landings, run.tips, run.clings]) all = (all * 31 + each) % 1000000007;
  return all;
}
