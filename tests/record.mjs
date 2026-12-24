// Makes tests/runs.json, the runs both sides of the rules are checked by:
//   node tests/record.mjs
import { writeFileSync } from "node:fs";
import * as R from "../ui/rules.js";
import { play } from "./bots.mjs";

export function outcome(run) {
  return { score: R.score(run), ticks: run.tick, sum: R.sum(run), soars: run.soars, learned: R.learned(run) };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const runs = [];
  const add = (name, run) => { runs.push({ name, seed: run.seed, level: run.level, turns: R.written(run.turns), out: outcome(run) }); console.log(name, JSON.stringify(runs.at(-1).out), run.turns.length / 2, "turns"); };
  const still = (seed, level) => { const run = R.newRun(seed, level); while (!run.ended) R.step(run, 0); return run; };
  add("no hand at all", still(1, R.FULL));
  add("the largest seed", play(4294967295, "middling").run);
  for (let level = 0; level < R.FULL; level++) for (const kind of ["beginner", "middling"]) add(`learning ${level}, ${kind}`, play(20 + level, kind, { level }).run);
  for (const kind of ["beginner", "middling", "expert"]) for (let seed = 1; seed <= 5; seed++) add(`${kind} ${seed}`, play(seed * 7919, kind).run);
  for (let seed = 1; seed <= 3; seed++) add(`by keys ${seed}`, play(seed * 104729, "expert", { over: { keys: true, edge: 1 } }).run);
  writeFileSync(new URL("runs.json", import.meta.url), "[\n" + runs.map((each) => JSON.stringify(each)).join(",\n") + "\n]\n");
}
