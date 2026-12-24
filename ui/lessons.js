// What to say and show of the rules, and when: one thing at a time, as it is
// at hand, and nothing once it was done.
import { BIG, CLOUD, DRUMS, FULL, KITE, KITES, LEAF, LEAVES, SURE, STILL, STORM, TINY, WIND, hidden } from "./rules.js";

export function openLessons(done = {}) {
  let moved = 0, shown = null, tried = 0;
  const told = {};                          // how many ticks each new thing was spoken of
  const know = (key) => { if (!done[key]) { done[key] = true; return true; } return false; };
  return {
    done,
    /** What the levels passed already say of a person, on a device that knows nothing of them. */
    level(level, runs) { if ((level >= 1 && level < FULL) || runs > 7) Object.assign(done, { move: true, tip: true, fly: true }); if (level >= 2) Object.assign(done, { leaf: true, drum: true }); if (level >= 3) Object.assign(done, { kite: true, wind: true }); if (level >= FULL) Object.assign(done, { cloud: true }); },
    begin() { this.stood = this.saved = this.helped = this.lost = this.wrapped = this.last = undefined; moved = 0; tried = 0; shown = null; },
    /** Takes what came of a tick; answers true when something was learned. */
    learn(run) {
      const { happened } = run;
      moved += Math.abs(run.vx);
      if (moved > 9000) know("move");
      if (!happened) { if (!done.wind) { const at = run.stretches.findIndex((each) => each.kind === WIND); if (at >= 0 && run.y > run.stretches[at].to) return know("wind"); } return false; }
      if (happened.what === "landed") {
        const { footing } = happened;
        this.stood = footing.y;
        if (happened.tip) know("tip"); else if (!done.tip && run.landings > SURE) tried++;
        if (happened.soar) return know("fly");
        if (happened.lost > 0) this.lost = run.tick;
        if (footing.kind === LEAF) { return know("leaf"); }
        if (footing.kind === DRUMS) return know("drum");
        if (footing.kind === KITE) return know("kite");
        if (footing.kind === CLOUD) return know("cloud");
      }
      if (happened.what === "caught") this[happened.free ? "helped" : "saved"] = run.tick;
      if (this.last !== undefined && Math.abs(run.x - this.last) > 30000 && !done.wrap) this.wrapped = run.tick;
      this.last = run.x;
      return false;
    },
    /** What to say now, and which footings to mark. */
    now(run) {
      const marks = new Set(), says = (key, more) => ({ key, marks, ...more });
      const hopping = run.landings > (run.level === 0 ? SURE - 1 : 3) && run.soar === 0;
      if (!done.fly && hopping) {
        let many = 0;
        for (const each of [...run.footings].sort((a, b) => a.y - b.y)) if (each.y > (this.stood ?? run.ground) + 2500 && each.kind !== DRUMS && each.kind !== CLOUD && !each.tipped && many < 2) { marks.add(each.id); many++; }
        if (!done.tip) return says("tip");
        return says(run.links === 0 ? "tipThree" : run.links === 1 ? "tipTwo" : "tipOne");
      }
      if (!done.near && run.level > 0 && run.landings > 2) return says("mother_near", { then: "near" });
      if (this.saved && run.tick - this.saved > 55 && run.tick - this.saved < 190) return says("mother_once");
      if (this.helped && run.tick - this.helped > 55 && run.tick - this.helped < 240) return says("mother_free");
      if (this.wrapped && !done.wrap && run.tick - this.wrapped < 170) return says("wrap", { then: "wrap" });
      if (this.lost && !done.lost && run.tick - this.lost < 170) return says("links_lost", { then: "lost" });
      // Of all that is new and near, what the bird comes to first.
      let first = null;
      for (const each of run.footings) {
        const key = { [LEAF]: "leaf", [DRUMS]: "drum", [KITE]: "kite", [CLOUD]: "cloud" }[each.kind];
        if (key && !done[key] && !hidden(each, run.tick) && each.y > run.y - 3000 && each.y < run.ground + 58000 && (!first || each.y < first.y)) first = { key, y: each.y };
      }
      const windy = done.wind ? null : run.stretches.find((each) => (each.kind === WIND || each.also === WIND) && each.to > run.y && each.from < run.ground + 50000);
      const next = windy && (!first || windy.from < first.y) ? "wind" : first?.key;
      if (next) {
        // What was spoken of long enough needn't be again, landed on or not.
        if (told[next] === undefined) told[next] = run.tick;
        if (run.tick - told[next] > 400) know(next);
        return says(next);
      }
      if (run.level === 0 && run.peak > 430000) return says("bridge_near");
      if (!done.wrap && run.level > 0 && run.landings > 12 && (run.x < 2600 || run.x > 33400)) return says("wrap", { then: "wrap" });
      return null;
    },
    get handShows() { return !done.move; },
  };
}
export { BIG, KITES, LEAVES, STILL, STORM, TINY };
