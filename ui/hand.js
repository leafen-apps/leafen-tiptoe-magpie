// The hand: fingers, a mouse and keys, come to one number a tick, how hard the
// bird steers and to which side (-16 to 16).
//
// A finger that rests goes to its side of the screen. One that moves drags: the
// bird goes where the finger goes, wherever on the screen that is.
import { FASTEST, PUSH, TURNS, WIDE, apart } from "./rules.js";

const settles = 90;         // ms till a finger that doesn't move is one that rests
const moves = 6, pulls = 28; // px that make a drag, before and after it settled
const follows = 1.35;       // steps of the bird for one of the finger
const patient = { settles: 340, moves: 2 };   // the same for one who has dragged: a finger put down again, and slow, still drags
const tapped = 110;         // ms a short tap steers on

export function openHand(area, { scale, playing }) {
  const keys = new Set();
  let finger = null, tap = null;
  const sides = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

  addEventListener("keydown", (event) => {
    if (!(event.code in sides) || event.ctrlKey || event.metaKey || event.altKey || !playing()) return;
    event.preventDefault();
    keys.delete(event.code);
    keys.add(event.code);      // the last one pressed counts
    hand.used = "keys";
  });
  addEventListener("keyup", (event) => keys.delete(event.code));

  area.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button > 0) return;
    const side = event.clientX < innerWidth / 2 ? -1 : 1;
    finger = { id: event.pointerId, side, x: event.clientX, from: event.clientX, at: performance.now(), drags: false, moved: 0, ...(hand.used === "drag" ? patient : { settles, moves }) };
    area.setPointerCapture?.(event.pointerId);
  });
  area.addEventListener("pointermove", (event) => {
    if (!finger || event.pointerId !== finger.id) return;
    const far = event.clientX - finger.from;
    if (!finger.drags && Math.abs(far) > (performance.now() - finger.at < finger.settles ? finger.moves : pulls)) {
      finger.drags = true;
      finger.lead = performance.now() - finger.at < finger.settles ? 0 : 20 * finger.side;
      finger.x = finger.from;
      finger.goal = undefined;
    }
    if (finger.drags) { finger.moved += event.clientX - finger.x; finger.x = event.clientX; hand.used = "drag"; }
  });
  const over = (event) => {
    if (!finger || event.pointerId !== finger.id) return;
    if (!finger.drags) {
      hand.used = "press";
      if (performance.now() - finger.at < tapped) tap = { side: finger.side, till: finger.at + tapped };
    }
    finger = null;
  };
  area.addEventListener("pointerup", over);
  area.addEventListener("pointercancel", over);

  const hand = {
    /** What was steered with last: keys, press or drag. */
    used: "",
    get down() { return finger !== null || keys.size > 0; },
    let() { keys.clear(); finger = null; tap = null; },
    /** The steering for the tick to come. */
    axis(run) {
      if (keys.size > 0) return sides[[...keys].at(-1)] * TURNS;
      const now = performance.now();
      if (tap && now < tap.till) return tap.side * TURNS;
      if (!finger) return 0;
      if (!finger.drags) return finger.side * (now - finger.at >= finger.settles ? TURNS : finger.settles > settles ? 0 : TURNS / 2);
      // Where the finger wants the bird, and how fast to go to stop right there.
      if (finger.goal === undefined) finger.goal = run.x + finger.lead * 100;
      finger.goal = (finger.goal + Math.round(finger.moved / scale() * follows * 100) + 2 * WIDE) % WIDE;
      finger.moved = 0;
      const off = apart(finger.goal, run.x);
      const speed = Math.sign(off) * Math.min(FASTEST, Math.sqrt(2 * PUSH * 0.6 * Math.abs(off)), Math.abs(off) / 2.2);
      return Math.max(-TURNS, Math.min(TURNS, Math.round(speed / FASTEST * TURNS)));
    },
  };
  return hand;
}
