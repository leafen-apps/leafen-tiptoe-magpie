// The rules, without a screen or a server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as R from "../ui/rules.js";
import { play } from "./bots.mjs";
import { outcome } from "./record.mjs";

const recorded = JSON.parse(readFileSync(new URL("runs.json", import.meta.url)));
const HIGH = 1e12;
let made = 1000, up = 5000;
const footing = (kind, y, more = {}) => ({ id: made++, kind, x: 18000, y, wide: 6000, sway: 0, speed: 0, phase: 0, gone: 0, ...more });

// A run with nothing in the sky but what a test puts there.
function bare(level = R.FULL, more = {}) {
  const run = R.newRun(1, level);
  run.last.y = HIGH;                                   // so that nothing more is made
  return Object.assign(run, { footings: [footing(R.STILL, HIGH)], landings: level === 0 ? R.SURE : 0 }, more);
}
/** Drops the bird on a footing, so far from its middle, and answers what happened. */
function drop(run, on, off = 0) {
  if (!run.footings.includes(on)) run.footings.push(on);
  Object.assign(run, { x: (on.x + off + R.WIDE) % R.WIDE, y: on.y + 200, vx: 0, vy: -500, soar: 0, dizzy: 0 });
  R.step(run, 0);
  return run.happened;
}
const [plain, toes, edge] = R.reaches(6000);
const TIPTOE = plain + 100, CLING = toes + 100;

/** Carries the bird up through a sky, faster than any hop, and gives all that was made. */
function sky(seed, level, height) {
  const run = R.newRun(seed, level), all = new Map(), way = [{ ...run.last }];
  const keep = () => run.footings.forEach((each) => all.set(each.id, each));
  keep();
  run.last = new Proxy(run.last, { set(last, key, value) { last[key] = value; if (key === "y") way.push({ ...last }); return true; } });
  while (run.peak < height) { run.y += 40000; run.soar = 2; run.mother = true; R.step(run, 0); keep(); }
  return { run, way, all: [...all.values()] };
}
const shape = ({ id, kind, x, y, wide, sway, speed, phase }) => [id, kind, x, y, wide, sway, speed, phase].join(" ");

test("the recorded runs come out as they did", () => {
  for (const { name, seed, level, turns, out } of recorded) assert.deepEqual(outcome(R.replay(seed, level, turns, Infinity)), out, name);
});

test("the same seed and steering give the same run", () => {
  for (const level of [0, 2, R.FULL]) {
    const [a, b] = [play(77, "middling", { level }).run, play(77, "middling", { level }).run];
    assert.deepEqual(a, b);
    assert.notEqual(R.sum(a), R.sum(play(78, "middling", { level }).run));
  }
});

test("steering written and played again gives the same run, at its end and in the middle", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const level = seed % 5, marks = [];
    const { run } = play(seed, "middling", { level, watch: (now) => { if (now.tick % 997 === 0) marks.push([now.tick, R.sum(now), R.written(now.turns)]); } });
    const again = R.replay(seed, level, R.written(run.turns), Infinity);
    assert.deepEqual([R.sum(again), again.tick, again.turns, again.won], [R.sum(run), run.tick, run.turns.map((each) => each + 0), run.won]);   // -0 is 0
    assert.ok(marks.length > 0);
    for (const [tick, sum, text] of marks) assert.equal(R.sum(R.replay(seed, level, text, tick)), sum, `seed ${seed}, tick ${tick}`);
  }
  assert.equal(R.written([0, -16, 5, 0, 12, 16]), "0A5Q7g");
});

test("the way depends on the seed alone, not on the steering", () => {
  for (const level of [0, 1, 2, 3, R.FULL]) for (const seed of [5, 4294967295]) {
    const from = sky(seed, level, level === R.FULL ? 2500000 : R.SOONER).all.map(shape);
    for (const kind of ["beginner", "middling", "expert"]) {
      const seen = new Map();
      play(seed, kind, { level, watch: (run) => { for (const each of run.footings.slice(0, -1)) seen.set(each.id, shape(each)); } });   // the newest, far above the view, may still move out of the next one's way
      assert.ok(seen.size > 50);
      for (const [id, text] of seen) if (from[id] !== undefined) assert.equal(text, from[id], `level ${level}, ${kind}`);
    }
  }
  assert.notDeepEqual(sky(5, R.FULL, 200000).all.map(shape), sky(6, R.FULL, 200000).all.map(shape));
});

// How long a hop takes to come down on what is so much higher, and how far it gets sideways.
function flight(up, vy) {
  let y = 0, vx = 0, far = 0;
  for (let ticks = 1; ticks < 200; ticks++) {
    const from = y;
    vy -= R.GRAVITY; y += vy;
    vx = Math.min(R.FASTEST, vx + R.PUSH); far += vx;
    if (vy < 0 && from >= up && y <= up) return { ticks, far };
    if (vy < 0 && y < up) return null;
  }
}
/** Whether a hop gets from one footing's middle to another's plain part, either way round. */
function gets(run, a, b) {
  const can = flight(b.y - a.y, a.kind === R.DRUMS ? R.DRUM : R.HOP);
  if (!can) return false;
  const { kind, also, way } = R.stretchAt(run, a.y), blown = kind === R.WIND || also === R.WIND ? way * 210 * can.ticks : 0;
  // A kite is waited for: it is enough that it comes near at some moment.
  for (let tick = 0; tick < (a.sway || b.sway ? 400 : 1); tick += 10) {
    const right = (R.placeOf(b, tick + can.ticks) - R.placeOf(a, tick) - blown + 3 * R.WIDE) % R.WIDE;
    if (Math.min(right, R.WIDE - right) <= can.far + R.reaches(b.wide)[0]) return true;
  }
  return false;
}

test("no gap on the way is more than a plain hop, but where a drum is there for it", () => {
  let hops = 0, drums = 0;
  for (const level of [0, 1, 2, 3, R.FULL]) for (let seed = 1; seed <= (level === R.FULL ? 80 : 40); seed++) {
    const { run, way, all } = sky(seed * 7919, level, level === R.FULL ? 3600000 : 700000);
    const at = new Map(all.map((each) => [`${each.x} ${each.y}`, each]));
    // What was there from the start: reached from the ground by hops, and drums.
    const early = all.filter((each) => each.y <= way[0].y && each.kind !== R.CLOUD), reached = new Set([early[0]]);
    for (const a of reached) for (const b of early) if (!reached.has(b) && gets(run, a, b)) reached.add(b);
    const say = (a, b) => `level ${level}, seed ${seed * 7919}: from ${a.x} ${a.y} to ${b.x} ${b.y}, stretch ${JSON.stringify(R.stretchAt(run, a.y))}`;
    assert.ok(reached.has(at.get(`${way[0].x} ${way[0].y}`)), say(early[0], way[0]));
    // And from there on, one by one.
    for (let index = 1; index < way.length; index++) {
      const [a, b] = [way[index - 1], way[index]].map(({ x, y }) => at.get(`${x} ${y}`));
      if (b.y > run.peak) break;
      const drum = all[b.id - 1];
      if (drum.kind !== R.DRUMS) { assert.ok(gets(run, a, b), say(a, b)); hops++; continue; }
      assert.ok(!gets(run, a, b), "a gap for a drum is no plain hop");
      assert.ok(!gets(run, a, b), "a gap for a drum is no plain hop");
      const foot = all[b.id - 2];
      assert.equal(run.stretches.findLast((each) => each.from <= a.y && each.kind !== R.REST)?.kind, R.BIG);
      assert.ok(gets(run, a, foot) && gets(run, foot, drum) && gets(run, drum, b), say(a, b));
      drums++;
    }
  }
  assert.ok(hops > 10000 && drums > 100, `${hops} hops, ${drums} drums`);
});

test("where the feet are: plain, on tiptoe, by the wings, or past it", () => {
  for (const side of [1, -1]) {
    for (const [off, tip, cling] of [[0, false, false], [plain, false, false], [plain + 1, true, false], [toes, true, false], [toes + 1, false, true], [edge, false, true]]) {
      const run = bare(), { what, tip: tipped, cling: clung } = drop(run, footing(R.STILL, 5000), side * off);
      assert.deepEqual([what, tipped, clung, run.y], ["landed", tip, cling, 5000], `${side * off}`);
      assert.equal(run.vy, off === toes ? R.TIPTOP : tip ? run.vy : R.HOP);
      if (tip) assert.ok(run.vy >= R.TIP && run.vy <= R.TIPTOP);
      assert.deepEqual([run.tips, run.clings, run.links], [+tip, +cling, +tip]);
    }
    const run = bare();
    assert.equal(drop(run, footing(R.STILL, 5000), side * (edge + 1)), null);
    assert.ok(run.y < 5000);
  }
  // Round the side of the field, too.
  assert.equal(drop(bare(), footing(R.STILL, 5000, { x: 500 }), -TIPTOE).tip, true);
  // The highest of those passed in a tick is landed on, and none on the way up.
  const run = bare(), low = footing(R.STILL, 4900), high = footing(R.STILL, 5000);
  run.footings.push(low, high);
  assert.equal(drop(run, high).footing, high);
  const up = bare(R.FULL, { y: 4000, vy: 1200, footings: [footing(R.STILL, 4500)] });
  R.step(up, 0);
  assert.ok(up.y > 4500 && up.happened === null);
});

test("three tiptoes in a row fly", () => {
  for (const level of [0, 1, R.FULL]) {
    const run = bare(level), next = () => footing(R.STILL, up += 1000);
    assert.deepEqual([1, 2, 3].map(() => [drop(run, next(), TIPTOE).soar, run.links]), [[false, 1], [false, 2], [true, 0]]);
    assert.deepEqual([run.soars, run.vy, run.soar], [1, R.SOAR, R.SOARING]);
    const from = run.y;
    for (let tick = 0; tick < R.SOARING; tick++) R.step(run, 0);
    assert.deepEqual([run.soar, run.vy], [0, R.HOP]);
    assert.ok(run.y - from >= R.SOAR * (R.SOARING - 1));
  }
});

test("one footing gives one feather, however often it is hopped on", () => {
  const run = bare(R.FULL), on = footing(R.STILL, 5000);
  assert.deepEqual([drop(run, on, TIPTOE).tip, run.links], [true, 1]);
  for (let hop = 0; hop < 5; hop++) assert.deepEqual([drop(run, on, TIPTOE).again, run.links, run.vy, run.soars], [true, 1, R.HOP, 0]);
  drop(run, footing(R.STILL, 9000), TIPTOE);
  assert.equal(run.links, 2);
});

test("a hop from the middle loses the links, a cling keeps them, and the first run loses none", () => {
  for (const level of [0, 1, 2, 3, R.FULL]) for (const off of [0, CLING]) {
    const run = bare(level), next = () => footing(R.STILL, up += 1000);
    drop(run, next(), TIPTOE); drop(run, next(), TIPTOE);
    const { lost } = drop(run, next(), off);
    const keeps = level === 0 || off === CLING;
    assert.deepEqual([run.links, lost], keeps ? [2, 0] : [0, 2], `level ${level}`);
    assert.equal(drop(run, next(), TIPTOE).soar, keeps);
  }
  // A drum keeps them.
  const run = bare();
  drop(run, footing(R.STILL, 5000), TIPTOE); drop(run, footing(R.DRUMS, 9000), TIPTOE);
  assert.deepEqual([run.links, run.vy], [1, R.DRUM]);
});

test("the first run has no tiptoe till nine hops are made", () => {
  const run = bare(0, { landings: 0 }), on = footing(R.STILL, 5000);
  for (let hop = 1; hop <= 9; hop++) { assert.equal(drop(run, on, TIPTOE).tip, false, `hop ${hop}`); assert.deepEqual([run.vy, run.links], [R.HOP, 0]); }
  assert.equal(drop(run, on, TIPTOE).tip, true);
  assert.equal(drop(bare(1), footing(R.STILL, 5000), TIPTOE).tip, true);
  for (let seed = 1; seed <= 20; seed++) play(seed, "expert", { level: 0, over: { edge: 1 }, watch: (now) => { if (now.landings <= 9) assert.equal(now.tips, 0); } });
});

test("a leaf falls once it is stood on, and grows again", () => {
  const run = bare(), leaf = footing(R.LEAF, 5000);
  assert.equal(drop(run, leaf).what, "landed");
  const fell = run.tick;
  assert.equal(leaf.gone, fell);
  assert.equal(drop(run, leaf), null);
  assert.ok(R.hidden(leaf, fell + R.REGROWS - 1) && !R.hidden(leaf, fell + R.REGROWS));
  run.tick = fell + R.REGROWS - 1;
  assert.equal(drop(run, leaf).what, "landed");
});

test("a storm cloud bounces from above and dizzies from below, once", () => {
  const above = bare(), cloud = footing(R.CLOUD, 9000);
  assert.deepEqual([drop(above, cloud, TIPTOE).tip, above.vy, above.dizzy, above.links], [false, R.STOMP, 0, 0]);
  assert.ok(R.hidden(cloud, above.tick + 100000));
  const under = bare(R.FULL, { x: 18000, y: 4000, vy: 1200, links: 2, footings: [footing(R.CLOUD, 9000)] });
  R.step(under, 16);
  assert.equal(under.happened.what, "bump");
  assert.deepEqual([under.vy, under.links], [-100, 0]);
  assert.ok(under.dizzy > 0 && under.footings[0].gone);
  const { vx } = under;
  R.step(under, 16);                                   // The steering does nothing for a while.
  assert.ok(under.vx <= vx);
  // Flying, it goes through.
  const flying = bare(R.FULL, { x: 18000, y: 4000, soar: 9, footings: [footing(R.CLOUD, 9000)] });
  for (let tick = 0; tick < 5; tick++) { R.step(flying, 0); assert.equal(flying.happened, null); }
});

const fall = (run) => { for (let tick = 0; tick < 500 && !run.ended; tick++) { R.step(run, 0); if (run.happened) return run.happened; } return run.happened; };

test("at the very top of a hop it gets hold of a footing it all but reached", () => {
  for (const [over, off, holds] of [[R.GRASP - 100, 0, true], [R.GRASP + 200, 0, false], [500, toes - 10, true], [500, toes + 50, false]]) {
    const run = bare(R.FULL, { links: 2 }), on = footing(R.STILL, 50000 + over);
    run.footings.push(on);
    Object.assign(run, { x: on.x + off, y: 50000, vx: 0, vy: 0, soar: 0, dizzy: 0 });
    R.step(run, 0);
    assert.equal(run.happened?.what === "landed", holds, `${over} ${off}`);
    if (holds) assert.deepEqual([run.y, run.vy, run.links, run.happened.cling], [on.y, R.HOP, 2, true]);
  }
});

test("the mother catches once, and is back past a bridge", () => {
  const run = bare(R.FULL, { links: 2 });
  assert.deepEqual(fall(run), { what: "caught", free: false });
  assert.deepEqual([run.mother, run.vy, run.links, run.caught, run.ended], [false, R.CAUGHT, 0, 1, false]);
  Object.assign(run, { bridges: [R.BRIDGE], y: R.BRIDGE - 3000, peak: R.BRIDGE - 3000, ground: R.BRIDGE - 20000, soar: 5 });
  R.step(run, 0);
  assert.equal(run.mother, false);
  R.step(run, 0);
  assert.deepEqual([run.mother, run.back], [true, run.tick]);
  assert.equal(fall(run).what, "caught");
  assert.equal(fall(run).what, "fell");
  assert.ok(run.ended && !run.won);
  const { tick } = run;
  R.step(run, 16);
  assert.equal(run.tick, tick);
});

test("who still learns is caught for nothing up to 240 metres", () => {
  for (const level of [0, 1, 2, 3]) {
    const run = bare(level, { peak: R.LEARNED - 1 });
    for (let time = 1; time <= 5; time++) assert.deepEqual([fall(run), run.mother, run.caught], [{ what: "caught", free: true }, true, time]);
    run.peak = R.LEARNED;
    assert.deepEqual([fall(run), run.mother], [{ what: "caught", free: false }, false]);
    assert.equal(fall(run).what, "fell");
  }
});

test("the first run ends at its bridge, and others go on past it with what is new next", () => {
  for (const [level, ends] of [[0, true], [1, false], [2, false], [3, false], [R.FULL, false]]) {
    for (const wide of [6000, R.SPANS]) {
      const run = bare(level, { peak: R.SOONER, ground: R.SOONER - 20000 });
      drop(run, footing(R.STILL, R.SOONER, { wide }));
      assert.deepEqual([run.ended, run.won], [ends && wide === R.SPANS, ends && wide === R.SPANS], `level ${level}, ${wide}`);
    }
  }
  const { run } = play(3, "expert", { level: 0 });
  assert.ok(run.won && run.y >= R.SOONER - 60000, `${run.y}`);
  assert.equal(R.learned(run), 1);
  for (let seed = 1; seed <= 20; seed++) {
    const { run, all } = sky(seed, 1, 2000 * R.METRE), kinds = (from, to) => new Set(all.filter((each) => each.y >= from && each.y < to).map((each) => each.kind));
    assert.deepEqual(run.parts.map((each) => each.level), [1, 2, 3, R.FULL]);
    const [, second, third] = run.parts.map((each) => each.from);
    assert.ok(!kinds(0, second).has(R.KITE) && !kinds(0, third).has(R.CLOUD) && !kinds(0, third).has(R.STONE));
    assert.ok(kinds(0, second).has(R.LEAF) && kinds(second, third).has(R.KITE) && kinds(third, 2000000).has(R.CLOUD));
    // Learned is what the parts passed say, and falls are caught as each begins.
    for (const [at, each] of run.parts.entries()) {
      run.peak = each.from + 1000;
      assert.deepEqual([R.learned(run), R.caughtHere(run)], [each.level, each.level < R.FULL], `part ${at}`);
      run.peak = each.from + R.LEARNED;
      assert.deepEqual([R.learned(run), R.caughtHere(run)], [Math.min(R.FULL, each.level + 1), false], `part ${at}`);
    }
  }
  assert.equal(R.learned(bare(0, { peak: R.LEARNED, soars: 0 })), 0);
  assert.equal(R.learned(bare(1, { peak: R.LEARNED - 1 })), 1);
});

const part = (list, at) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * at)];

test("runs are as long as they should be, and practice pays", () => {
  const of = Object.fromEntries(["beginner", "middling", "expert"].map((kind) => [kind, Array.from({ length: 60 }, (_, index) => play(index + 1, kind))]));
  const seconds = (kind, at) => part(of[kind].map((each) => each.seconds), at), metres = (kind) => part(of[kind].map((each) => each.score), 0.5);
  const first = seconds("beginner", 0.5), last = seconds("expert", 0.9);
  assert.ok(first >= 60 && first <= 180, `a beginner's run is ${first} s`);
  assert.ok(last < 300, `an expert's long run is ${last} s`);
  assert.ok(metres("beginner") * 1.2 < metres("middling") && metres("middling") * 1.2 < metres("expert"), `${Object.keys(of).map(metres)} m`);
});

test("a beginner flies within the first minute of the first run", () => {
  let soon = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let flew = Infinity;
    play(seed, "beginner", { level: 0, watch: (run, seconds) => { if (run.soars > 0) flew = Math.min(flew, seconds); } });
    if (flew <= 60) soon++;
  }
  assert.ok(soon >= 54, `${soon} of 60`);
});

test("what it is said to come down on is what it comes down on, steered on the same", () => {
  let told = 0;
  for (let seed = 1; seed <= 40; seed++) play(seed, "middling", { watch: (now) => {
    if (now.tick % 37 || now.vy > 300 || now.soar || now.ended) return;
    const on = R.ahead(now);
    if (!on) return;
    const run = structuredClone(now);
    for (let tick = 0; tick < 80 && !run.happened && !run.ended; tick++) R.step(run, run.axis);
    // A storm cloud on the way up can come between.
    if (run.happened?.what !== "landed" || run.dizzy) return;
    told++;
    assert.equal(run.happened.footing.id, on.id, `seed ${seed} tick ${now.tick}`);
  } });
  assert.ok(told > 200, `${told}`);
});

test("a storm cloud never hangs right under a footing", () => {
  let many = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { all } = sky(seed, R.FULL, 2500000);
    for (const [at, each] of all.entries()) if (each.kind === R.CLOUD && all[at + 1]) { many++; const next = all[at + 1]; assert.ok(next.kind === R.CLOUD || next.y - each.y >= 7000 || Math.abs(R.apart(next.x, each.x)) >= 6500, `seed ${seed}, ${each.y}`); }
  }
  assert.ok(many > 100, `${many}`);
});
