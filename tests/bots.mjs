// Players of three kinds, to measure the rules by:  node tests/bots.mjs [runs]
// Each looks for a footing, aims at it with a shaky hand, and thinks again now and then.
import * as R from "../ui/rules.js";

export const players = {
  beginner: { shake: 1900, think: 0.45, greed: 0.5, edge: 0, speed: 11, slip: 0.2 },
  middling: { shake: 850, think: 0.27, greed: 0.8, edge: 0.45, speed: 15, slip: 0.06 },
  expert: { shake: 430, think: 0.17, greed: 1, edge: 0.85, speed: 16, slip: 0.012 },
};
export function hand(kind, seed, over = {}) {
  const who = { ...players[kind], ...over };
  let s = seed * 7919 + 13;
  const random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const shaky = () => (random() + random() + random() + random() - 2) * 1.7;
  let target = null, aim = 0, again = 0, axis = 0;
  return (run) => {
    const pace = R.paceAt(run.peak) / 60;
    const landed = run.happened?.what === "landed" || run.happened?.what === "caught";
    if (landed) again = Math.min(again, run.tick + Math.round(who.think * 60 * pace * (0.5 + random())));
    if (run.tick >= again) {
      again = run.tick + Math.round(who.think * 60 * pace * (1 + 1.2 * random()));
      let best = -Infinity, chosen = null;
      const lost = random() < who.slip;
      for (const each of run.footings) {
        if (R.hidden(each, run.tick)) continue;
        // When it comes down to this height, if ever.
        const under = each.y - run.y, d = run.vy * run.vy - 2 * R.GRAVITY * under;
        if (d < 0 || each.y < run.ground) continue;
        const ticks = (run.vy + Math.sqrt(d)) / R.GRAVITY;
        if (ticks < 2) continue;
        const x = R.placeOf(each, run.tick + Math.round(ticks));
        const far = Math.abs(R.apart(x, run.x)), can = ticks * R.FASTEST * who.speed / 16 * 0.9;
        if (far > can + each.wide / 2) continue;
        let worth = under / 1000 * who.greed - 9 * Math.max(0, far / can - 0.55) * 4 + (each.kind === R.DRUMS ? 14 * who.greed : 0) - (each.kind === R.STONE ? 4 : 0)
          - (each.kind === R.CLOUD ? 3 : 0) - (each.kind === R.KITE ? 3 : 0) + random() * 6 * (1.2 - who.greed);
        if (who.slip < 0.1 && run.vy > 0) for (const cloud of run.footings) {
          if (cloud.kind !== R.CLOUD || cloud.gone || cloud === each || cloud.y < run.y) continue;
          const upTo = run.y + run.vy * run.vy / (2 * R.GRAVITY);
          if (cloud.y - 4000 < upTo && (Math.abs(R.apart(cloud.x, run.x)) < 4200 || Math.abs(R.apart(cloud.x, x)) < 4200)) worth -= 8;
        }
        if (lost) worth = random();
        if (worth > best) { best = worth; chosen = { each, ticks, slack: can - far }; }
      }
      target = chosen;
      if (chosen) {
        const { each } = chosen, safe = run.footings.some((other) => other !== each && !R.hidden(other, run.tick) && other.y < each.y - 1500 && other.y > run.ground + 1500 && Math.abs(R.apart(R.placeOf(other, run.tick), each.x)) < 11000);
        const tries = !each.tipped && each.kind !== R.DRUMS && each.kind !== R.CLOUD && random() < (who.smart ? (safe ? (chosen.slack > 6000 ? 1 : 0.3) : run.links === R.LINKS - 1 && chosen.slack > 6000 ? 0.6 : 0) : who.edge * (safe || who.edge === 1 ? 1 : who.edge * 0.25));
        const lands = R.placeOf(each, run.tick + Math.round(chosen.ticks));
        const side = R.apart(run.x, lands) > 0 ? 1 : -1;
        const [plain, toes] = R.reaches(each.wide);
        aim = (tries ? side * (plain * 0.6 + toes * 0.4) : 0) + shaky() * who.shake * pace;
      }
    }
    if (!target) return 0;
    if (who.keys) { const at = R.apart(R.placeOf(target.each, run.tick) + aim, run.x), stop = run.vx * Math.abs(run.vx) / 190; return at - stop > 350 ? 16 : at - stop < -350 ? -16 : 0; }
    const under = target.each.y - run.y, d = Math.max(0, run.vy * run.vy - 2 * R.GRAVITY * under), ticks = Math.max(1, (run.vy + Math.sqrt(d)) / R.GRAVITY);
    const goal = R.placeOf(target.each, run.tick + Math.round(ticks)) + aim, off = R.apart(goal, run.x);
    axis = Math.max(-who.speed, Math.min(who.speed, Math.round(off / Math.min(9, ticks) / R.FASTEST * 16)));
    return Math.abs(off) < 120 ? 0 : axis;
  };
}
export function play(seed, kind, { level = R.FULL, over, most = Infinity, watch } = {}) {
  const run = R.newRun(seed, level), move = hand(kind, seed, over);
  let seconds = 0;
  while (!run.ended && R.score(run) < most) { R.step(run, move(run)); seconds += 1 / R.paceAt(run.peak); watch?.(run, seconds); }
  return { run, seconds, score: R.score(run) };
}
const middle = (list, part = 0.5) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * part)];
export function table(many = 300, options = {}) {
  for (const kind of Object.keys(players)) {
    const runs = Array.from({ length: many }, (_, i) => play(i + 1, kind, options));
    const of = (get) => runs.map(get);
    const q = (get, digits = 0) => [0.1, 0.5, 0.9].map((p) => middle(of(get), p).toFixed(digits)).join("/");
    const sum = (get) => runs.reduce((all, each) => all + get(each), 0);
    console.log(kind.padEnd(9), "sec", q((r) => r.seconds), " m", q((r) => r.score), " soars", q((r) => r.run.soars), " tip%", Math.round(100 * sum((r) => r.run.tips) / sum((r) => r.run.landings)), " landings", q((r) => r.run.landings), " cling%", Math.round(100 * sum((r) => r.run.clings) / sum((r) => r.run.landings)), "won%", Math.round(100 * sum((r) => +r.run.won) / runs.length), "caught", q((r) => r.run.caught));
    const ends = {};
    for (const { run } of runs) { const st = R.stretchAt(run, run.y); const n = ["rest","plain","leaves","kites","big","wind","storm","tiny","span"][st.kind]; ends[n] = (ends[n] ?? 0) + 1; }
    if (options.ends) console.log("   ends", JSON.stringify(ends));
  }
}
if (globalThis.process?.argv[1] === new URL(import.meta.url).pathname) {
  const many = Number(process.argv[2]) || 300;
  for (const level of [0, 1, 2, 3, 4]) { console.log("level", level); if (level === R.FULL || !process.argv[3]) table(many, { level, ends: true }); }
  for (const [name, over] of [["never on tiptoe", { edge: 0 }], ["on tiptoe when it is safe", { smart: true }], ["always on tiptoe", { edge: 1 }]]) { console.log(name); table(many, { over }); }
}
