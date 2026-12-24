// The baby magpie: its poses, how it squashes and leans, and the three gold
// tail feathers that light up.
import { HOP } from "./rules.js";
import { catches, sinking } from "./catch.js";
import { baked, light } from "./pictures.js";
import { bird as frame } from "./art.js";

const ease = (at) => { const part = Math.min(1, Math.max(0, at)); return part * part * (3 - 2 * part); };

export function openBird() {
  let pose = "rise", since = 9;                           // the pose and the seconds since it came
  let squash = 0, pace = 0;                               // a spring: below 0 is flat, above is tall
  let face = 1, looks = 1, lean = 0, turn = 0;
  let held = null, clinging = 0, proud = 0, proudest = 1, happy = 0, dizzy = 0, shines = 0, pulls = 0, spins = 0, hugged = false, drags = 0, trails = 0, trailing = 0, surge = 0, fan = 0, blink = 2, flies = 0, time = 0;
  const lit = [0, 0, 0], pops = [0, 0, 0];
  let links = 0;
  let sweat = 0, under = null;
  const late = [0, 0, 0];

  // A new pose comes with a small give, as cut paper would.
  const be = (name) => { if (name !== pose) { if (since > 0.12 && !name.startsWith("fly")) pace -= 1.1; pose = name; since = 0; } };

  // Its poses in a light it will soon be in are made ready one at a time, before they are needed.
  let ahead = [];
  return {
    /** Tells it of a light to come. */
    awaits(next, wide) { if (next && ahead.id !== `${next.id} ${wide}`) { ahead = Object.keys(frame.poses).concat("tail").map((name) => [name, next, wide]); ahead.id = `${next.id} ${wide}`; } },
    /** Makes one ready; answers whether there was one. */
    readies() { const one = ahead.shift(); if (one) baked(`magpie-${one[0]}`, one[0] === "tail" ? one[2] * 0.42 : one[2], { light: one[1] }); return Boolean(one); },
    /** Puts all at rest, for a new run. */
    calm() { squash = pace = lean = turn = clinging = proud = happy = dizzy = 0; held = null; links = 0; lit.fill(0); flies = 0; },
    get facing() { return face; },
    get flying() { return flies > 0; },
    get clings() { return clinging > 0; },
    landed(what, on, x) {
      pace = what.soar ? -1.5 : what.cling ? -4 : -6;
      squash = what.cling ? 0.1 : -0.25;
      held = { x, y: on.y / 100, side: Math.sign(what.off) || 1, pull: what.pull, for: what.cling ? 0.17 : what.soar ? 0.085 : what.tip ? 0.075 : 0.055, at: 0, cling: what.cling };
      clinging = what.cling ? 0.1 : 0;
      if (what.cling) { sweat = 0.45; looks = face = -held.side; }
      proud = what.tip && !what.soar && !what.again ? 0.44 : 0;
      proudest = what.links;
      dizzy = 0;
    },
    /** It shoots up, stretched. */
    /** Once round at the top of a flight. */
    rolls() { spins = 0.42; },
    surges() { surge = 0.2; pace = 7; squash = 0.12; },
    links(count) { for (let at = 0; at < 3; at++) if (at < count && at >= links) pops[at] = 1; links = count; },
    /** In its mother's wings for a blink, before she throws it. */
    caught(x, y) { held = { x, y, side: 1, pull: 0, for: catches, at: 0, cling: false, hugs: true }; hugged = true; squash = -0.25; pace = -2; happy = 0; proud = 0; },
    bumped() { dizzy = 0.45; squash = -0.2; },
    cheers(seconds) { happy = seconds; },
    /** Draws the bird; at is where its feet are in steps, to turns that into the window's. */
    draw(pen, { run, x, y, vy, to, scale, sharp, seconds, dark, danger, steer, resting, still, sink = 0, reaches = false, light: lit = null, was = null, over = 1 }) {
      time += seconds; since += seconds; spins = Math.max(0, spins - seconds);
      if (hugged && (!held || held.at + seconds >= held.for)) { hugged = false; happy = 0.17; spins = 0.17 + 0.42; pace = 5; }
      pace += (-squash * 520 - pace * 19) * seconds;
      squash = Math.max(-0.25, Math.min(0.3, squash + pace * seconds));
      if (clinging > 0 && clinging <= seconds) pulls = 0.11;
      clinging -= seconds; pulls -= seconds; proud -= seconds; happy -= seconds; dizzy -= seconds; blink -= seconds; sweat -= seconds;
      if (blink < -0.12) blink = 1.8 + Math.random() * 3;
      flies = run.ended ? 0 : run.soar > 0 ? 1 : Math.max(0, vy > 380 && flies > 0 ? 1 : flies - seconds * 6);

      if (Math.abs(steer) > 3 && !(proud > 0) && !(clinging > 0) && !(pulls > 0)) looks = Math.sign(steer);
      face += Math.max(-seconds / 0.045, Math.min(seconds / 0.045, looks - face));
      const wants = run.ended && !run.won ? 0 : (run.vx / 580) * 0.26 * (flies ? 1.5 : 1) + (proud > 0 ? looks * (proudest === 2 ? -0.24 : 0.2) * ease(proud * 3) : 0);
      under = lit;
      lean += (wants - lean) * Math.min(1, seconds * 14);

      if (run.vy > vy + 300) vy = run.vy;            // between two ticks it is not falling any more
      if (run.ended && !run.won) { be("dizzy"); turn += seconds * 7; }
      else if (resting) be("sit");
      else if (hugged) be("hugged");
      else if (held && flies && held.at < held.for && run.soar > 0) be("gather");
      else if (happy > 0) be(happy > 1 && Math.floor(happy * 2.39) % 2 ? "tiptoe-2" : "cheer");
      else if (dizzy > 0) { be("dizzy"); turn = Math.sin(time * 18) * 0.35; }
      else if (flies && vy < 700 && run.soar === 0) be(["hover", "fly-mid"][Math.floor(time * 9) % 2]);
      else if (flies && surge > 0) be("soar");
      else if (flies) be(["fly-up", "fly-mid", "fly-down", "fly-mid"][Math.floor(time * 24) % 4]);
      else if (held && !held.cling && held.at < held.for) be(proud > 0 ? "tiptoe" : "land");
      else if (clinging > 0) be(clinging > 0.04 ? "cling" : "cling-2");
      else if (proud > 0 && vy > 120) be(proudest === 2 ? (proud > 0.28 ? "tiptoe-2" : proud > 0.16 ? "fly-up" : "fly-down") : proud > 0.26 ? "tiptoe" : "tiptoe-2");
      else if (pulls > 0) be("climb");             // over the edge, before it leaps
      else if (vy > 1090 && !resting) be("soar");
      else if (vy > 560) be("rise");
      // Over the top its wings open, carry it for a moment, and tip it into the fall.
      else if (vy > 210) be("open");
      else if (vy >= -170) be("hover");
      else if (vy > -400) be("dip");
      else be(reaches ? "reach" : "fall");
      if (Math.abs(face) < 0.55 && pose !== "land" && !flies && !hugged && vy > -400 && !(proud > 0) && !(clinging > 0) && !resting) be("turn");
      if (!(run.ended && !run.won) && dizzy <= 0) turn *= Math.max(0, 1 - seconds * 12);
      const roll = spins > 0 && spins < 0.42 ? looks * Math.PI * 2 * (1 - ease(1 - spins / 0.42)) : 0;
      // The tail comes after the body: down as it rises, wide at the top, up as it falls.
      const pulled = Math.max(-0.75, Math.min(0.95, vy / 1500)) + (run.vx - drags) * Math.sign(face || 1) * -0.0004;
      trailing += ((pulled - trails) * 210 - trailing * 13) * seconds; trails += trailing * seconds;
      fan += (Math.max(0, 1 - Math.abs(vy) / 420) - fan) * Math.min(1, seconds * 9);
      surge = Math.max(0, surge - seconds);
      const nods = Math.sin(time * 11) * Math.min(1, Math.abs(vy) / 900) * 0.022;
      drags += (run.vx - drags) * Math.min(1, seconds * 11);

      // The rules hop at once; the drawing stays on the footing for a blink and catches up.
      let feetX = x, feetY = y;
      if (held) {
        held.at += seconds;
        const back = ease((held.at - held.for) / (held.cling ? 0.11 : 0.075));
        if (back >= 1) held = null;
        else { let off = held.x - held.pull - x; if (off > 180) off -= 360; if (off < -180) off += 360; feetX = x + off * (1 - back); feetY = y + (held.y - (held.hugs ? sinking(held.at) : sink) - y) * (1 - back) - (held.cling && clinging > 0 ? frame.hangs : 0); }
      }
      if (danger > 0.45 && vy < 0 && !still) feetX += Math.sin(time * 60) * 0.5;

      const [px, py] = to(feetX, feetY), size = frame.high * scale, spot = frame.poses[pose];
      const stretch = 1 + (surge > 0 ? surge * 0.6 : 0) + squash + (held ? 0 : (vy > 1000 ? 0.13 : Math.min(0.1, Math.abs(vy) / HOP * 0.085))), broad = 1 / Math.max(0.6, stretch);
      const side = (0.74 + 0.26 * Math.abs(face)) * (Math.sign(face) || 1);

      shines += ((flies ? 1 : 0) - shines) * Math.min(1, seconds * (flies ? 20 : 4));
      if (shines > 0.02) {
        // Gold about it: light on a dark sky, color on a bright one.
        pen.globalCompositeOperation = dark ? "lighter" : "source-over";
        pen.globalAlpha = (dark ? 0.7 : 0.9) * shines;
        const glow = size * 2.6;
        pen.drawImage(light("255,196,84"), px - glow / 2, py - size * 0.45 - glow / 2, glow, glow);
        pen.globalAlpha = 1;
        pen.globalCompositeOperation = "source-over";
      }

      if (hugged && held && held.at > 0.05) return;       // the two are one picture then
      const one = (name, under = lit) => {
        const of = frame.poses[name], made = baked(`magpie-${name}`, Math.ceil(size * sharp / 16) * 16, { light: under, stands: 0.4 });
        if (!made) return;
        const fits = size / (made.width - 2 * made.edge);
        pen.drawImage(made, -of.x * size - made.edge * fits, -of.y * size - made.edge * fits, made.width * fits, made.height * fits);
      };
      pen.save();
      pen.translate(px, py);
      // It leans and turns about its middle, and squashes against its feet.
      pen.translate(0, -size * 0.4);
      pen.rotate(lean + turn + nods + (hugged ? 0 : roll));
      pen.translate(0, size * 0.4);
      pen.scale(side * broad, stretch);
      // What trails behind comes after, as it speeds up or turns.
      pen.transform(1, 0, Math.max(-0.16, Math.min(0.16, (run.vx - drags) * 0.00042)) * Math.sign(side), 1, 0, 0);
      if (!resting && spot.tail) { plume(pen, size, sharp, spot.tail); tail(pen, size, sharp, seconds, spot.tail); }
      // Between two places it is for a while in the light of both.
      if (was) { one(pose, was); pen.globalAlpha = over; one(pose); pen.globalAlpha = 1; } else one(pose);
      const sweats = sweat > 0 || (danger > 0.6 && vy < 0);
      if (sweats) {
        // Drops of sweat fly off behind, round below and pointed above.
        pen.fillStyle = "#e4f6ff"; pen.strokeStyle = "#2f6fb8"; pen.lineWidth = Math.max(1, size * 0.02);
        for (const [dx, dy, way] of [[-0.2, -0.78, 0], [-0.3, -0.6, 0.45]]) {
          const drop = (time * 3 + way) % 1, big = size * 0.05 * (1 - drop * 0.5);
          pen.save(); pen.translate(size * (dx - drop * 0.2), size * (dy - drop * 0.12 + drop * drop * 0.2)); pen.rotate(0.9);
          pen.globalAlpha = 1 - drop * drop;
          pen.beginPath(); pen.moveTo(0, -big * 1.9); pen.quadraticCurveTo(big * 1.2, 0, 0, big); pen.quadraticCurveTo(-big * 1.2, 0, 0, -big * 1.9); pen.fill(); pen.stroke();
          pen.restore();
        }
      }
      pen.restore();
    },
  };

  // Its own dark tail, that will be long one day.
  function plume(pen, size, sharp, from) {
    const made = baked("magpie-tail", Math.ceil(size * sharp / 16) * 16 * 0.42, { light: under, stands: 0.4 });
    if (!made) return;
    const fits = size * 0.42 / (made.width - 2 * made.edge);
    pen.save(); pen.translate(size * (from.x + 0.1), -size * from.y); pen.rotate(-trails * 0.95 + 0.1); pen.scale(1, 0.8 + fan * 0.45);
    pen.drawImage(made, (made.edge - made.width) * fits, -made.height * fits / 2, made.width * fits, made.height * fits); pen.restore();
  }

  // Three feathers fan out behind: pale ones to be lit, gold ones that are.
  function tail(pen, size, sharp, seconds, from) {
    for (let at = 0; at < 3; at++) {
      lit[at] += ((at < links ? 1 : 0) - lit[at]) * Math.min(1, seconds * 12);
      pops[at] = Math.max(0, pops[at] - seconds * 3);
      const seen = lit[at];
      if (seen < 0.04) continue;
      const long = size * (0.52 * lit[at] + 0.3 * pops[at] ** 2), made = baked("feather-gold", Math.round(size * 0.6 * sharp / 16) * 16);
      if (!made) continue;
      pen.save();
      pen.translate(size * from.x, -size * from.y);
      late[at] += (trails - late[at]) * Math.min(1, seconds * (13 - at * 3));
      pen.rotate(Math.PI + 0.85 - at * (0.42 + fan * 0.2) - late[at] * 0.85 + Math.sin(time * 5 + at) * 0.05);
      pen.globalAlpha = Math.min(1, 0.7 * lit[at] + pops[at] * 0.3);
      pen.drawImage(light("255,196,60"), -long * 0.1, -long * 0.6, long * 1.2, long * 1.2);
      pen.globalAlpha = Math.min(1, seen * 1.6);
      // The picture's quill is at its lower left.
      pen.rotate(Math.PI / 4);
      pen.drawImage(made, -long * 0.1, -long * 0.9, long, long * made.height / made.width);
      pen.restore();
    }
  }
}
