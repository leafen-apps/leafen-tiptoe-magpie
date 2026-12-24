// Draws a run: the sky, the way up, the bird and all that happens, on one canvas.
import { ahead, CLOUD, DRUMS, EYE, KITE, LEAF, REGROWS, SPANS, STILL, STONE, WIDE, WIND, hidden, paceAt, placeOf, reaches } from "./rules.js";
import { openBird } from "./bird.js";
import { lightAt, openSky, shaft, skyAt } from "./sky.js";
import { openSparks } from "./sparks.js";
import { catches, sinking } from "./catch.js";
import { baked, forgetSizes, isBusy, light, newFrame } from "./pictures.js";
import { grown, steps as shapes } from "./art.js";

const plainFace = 'system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';      // for people's names, whatever letters they have
const field = WIDE / 100;                    // 360 steps
const least = (wide, high) => wide > high ? 610 : 700;      // steps of height that show, nearer where the window is wide
const below = 20;                            // the ground line, over the window's lower edge
const lag = 0.35;                            // seconds the view is behind, so that a higher hop is seen to be higher

const ease = (at) => { const part = Math.min(1, Math.max(0, at)); return part * part * (3 - 2 * part); };
const mix = (a, b, part) => a + (b - a) * part;

// A stroke that is thick in its middle and runs out at both ends, bent about a point.
function taper(pen, x, y, bx, by, ex, ey, thick) {
  const long = Math.hypot(ex - x, ey - y) || 1, ox = -(ey - y) / long * thick, oy = (ex - x) / long * thick;
  pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(bx + ox, by + oy, ex, ey); pen.quadraticCurveTo(bx - ox, by - oy, x, y); pen.fill();
}

// Some are drawn more than once, so that no two beside each other are alike.
const kin = { "step-branch": 5, "step-straw": 3, "step-cloud": 4, "step-dusk": 2, "step-star": 2, stone: 2 };
// What flies off as each is landed on.
const stuff = { "step-branch": ["leaf", "#7fae3f"], "step-straw": ["straw"], leaf: ["leaf", "#c9672c"], stone: ["leaf", "#8a9a55"] };
const fluffs = { "step-cloud": "#ffffff", "step-dusk": "#ffd2bd", "step-star": "#e9e2ff", "step-moon": "#ffe9a0", "stone-frost": "#e8f6ff" };

export function openView(canvas) {
  const pen = canvas.getContext("2d", { alpha: false });
  const bird = openBird(), sky = openSky(), sparks = openSparks();
  const view = { wide: 0, high: 0, sharp: 1, scale: 1, plain: 1, zoom: 1, side: 0, left: 0, tall: 700, bottom: 0, speed: 0, wideField: false };
  const moves = new Map();                   // what a footing is doing: { dip, dipPace, tip, tipPace, hit }
  let calm = false, dark = false, time = 0, shake = 0, flash = 0, sharpest = 2.5, slow = 0, gaps = 16, frames = 0;
  let soared = false, joy = null, wave = [];
  const gilds = { much: 0, x: 0, y: 0 };      // the light of a flight, and where it is
  let trail = [], punch = 0, vignette = 0, burst = null, guests = [], fronts = [], later = [], crests = false, hugs = 0;
  let halves = [], stands = null, mothers = null, streaks = [], sides = [], lines = [], breath = 0;

  function fit() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    view.wide = box.width; view.high = box.height;
    view.sharp = Math.min(devicePixelRatio || 1, sharpest);
    view.plain = Math.min(box.width / field, box.height / least(box.width, box.height));
    view.tall = box.height / view.plain;
    view.side = (box.width - field * view.plain) / 2;
    view.wideField = view.side > 24;
    nearer(view.zoom);
    canvas.width = Math.round(box.width * view.sharp); canvas.height = Math.round(box.height * view.sharp);
    forgetSizes();
  }
  const to = (x, y) => [view.left + x * view.scale, view.high - (y - view.bottom) * view.scale];
  // Before a run the view is nearer, about the field's middle.
  const nearer = (zoom) => { view.zoom = zoom; view.scale = view.plain * zoom; view.left = (view.wide - field * view.scale) / 2; };
  const move = (id) => { let one = moves.get(id); if (!one) moves.set(id, one = { dip: 0, dipPace: 0, tip: 0, tipPace: 0, hit: 9 }); return one; };
  const rimmed = () => (dark || (sky.now?.dark ?? false));

  // ---- the footings

  function footing(run, each, tick, seconds, plays) {
    const y = each.y / 100, x = placeOf(each, tick) / 100, wide = each.wide / 100;
    // The burst of a flight pushes what is near away for a moment.
    let [px, flat] = to(x, y);
    if (burst && burst.age > 0) { const ox = x - burst.x, oy = y - burst.y, far = Math.hypot(ox, oy) || 1, much = 11 * Math.exp(-far / 120) * Math.sin(Math.min(1, burst.age / 0.4) * Math.PI) * view.scale; px += ox / far * much; flat -= oy / far * much; }
    if (flat < -120 || flat > view.high + 160) return;
    const base = each.kind === STILL ? (isBridge(run, each) ? "step-bridge" : skyAt(each.y / 1000, dark).step) : each.kind === LEAF ? "leaf" : each.kind === KITE ? "kite" : each.kind === DRUMS ? "drum" : each.kind === STONE ? skyAt(each.y / 1000, dark).stone ?? "stone" : "grumble";
    const other = kin[base] && each.y > 0 ? (each.id * 7 + (each.id >> 2)) % kin[base] : 0, name = other ? `${base}-${other + 1}` : base;
    const one = moves.get(each.id);
    let dip = 0, tip = 0, grow = 1;
    if (one) {
      // Each stuff gives in its own way: wood and straw swing twice, cloud sinks and comes back slowly.
      const soft = base in fluffs || each.kind === CLOUD, [stiff, holds] = soft ? [150, 11] : each.kind === DRUMS ? [620, 15] : [300, 8.5];
      one.hit += seconds;
      one.dipPace += (-one.dip * stiff - one.dipPace * holds) * seconds; one.dip += one.dipPace * seconds;
      one.tipPace += (-one.tip * 230 - one.tipPace * 7.5) * seconds; one.tip += one.tipPace * seconds;
      // What hangs from it follows late.
      one.hangPace = (one.hangPace ?? 0) + ((-one.tip * 1.6 - (one.hang ?? 0)) * 130 - (one.hangPace ?? 0) * 3.4 + one.tipPace * 9) * seconds; one.hang = Math.max(-1, Math.min(1, (one.hang ?? 0) + one.hangPace * seconds));
      dip = one.dip; tip = one.tip;
    }
    if (hidden(each, tick)) {
      const left = REGROWS - (tick - each.gone);
      if (each.kind !== LEAF || left > 16) return;
      grow = 1 - left / 16;
    } else if (each.kind === LEAF && each.gone && tick - each.gone < REGROWS + 8) grow = 1 + 0.12 * Math.sin((tick - each.gone - REGROWS) / 8 * Math.PI);
    const shape = shapes[name] ?? shapes[base], size = wide * view.scale / (shape.to - shape.from) * grow;
    // Made ready at a few sizes only, and drawn at its own.
    const ready = Math.ceil(size * view.sharp / 14) * 14;
    const made = baked(name, ready, { stands: 0.4, light: lightAt(each.y / 1000, dark), ...((each.kind === CLOUD && rimmed()) || base === "stone-star" ? { rim: 2.2 * Math.max(1, view.sharp * 0.75), color: "#ffe9a8" } : sky.now?.rim && each.kind !== CLOUD ? { rim: (base === "step-moon" ? 2.6 : 1.5) * Math.max(1, view.sharp * 0.75), color: sky.now.rim } : {}) });
    const py = flat + dip * view.scale;
    if (!made || (plays.veil < 0.02 && each.y > 0)) return;
    pen.save();
    const haze = 0.12 + 0.88 * ease((py - 44 - 40 * signs) / 78);      // and out of the way of a sky's name
    const near = Math.hypot(x - gilds.x, (y - gilds.y) * 0.85), clear = haze * (each.y > 0 ? plays.veil : 1) * (plays.clear ? 1 : 1 - 0.24 * ease((near - 150) / 230));
    pen.globalAlpha = clear;
    pen.translate(px, py);
    let sway = tip;
    if (each.kind === KITE) sway += Math.cos((each.phase + tick * each.speed) / 4096 * Math.PI * 2) * 0.05 + Math.sin(time * 2.3 + each.id) * 0.02;
    else if (each.kind === CLOUD) { pen.translate(Math.sin(time * 1.7 + each.id) * 2, 0); pen.scale(1 + Math.sin(time * 3 + each.id) * 0.018, 1 - Math.sin(time * 3 + each.id) * 0.018); }
    else if (each.kind === DRUMS) { const beat = Math.max(0, Math.sin(time * 5.2 + each.id)) ** 8; pen.scale(1 + beat * 0.035, 1 + beat * 0.05); }
    else if (each.kind === STILL && !calm) sway += Math.sin(time * 1.1 + each.id * 1.3) * 0.008 + breeze(x) * 0.045;
    pen.rotate(sway);
    if (one) {
      const give = Math.max(-0.16, Math.min(0.24, one.dip * (each.kind === DRUMS ? 0.026 : base in fluffs ? 0.028 : each.kind === KITE ? -0.024 : 0.006)));
      pen.scale(1 + give * 0.7, 1 - give);
    }
    const fits = size * view.sharp / (made.width - 2 * made.edge), edge = made.edge / view.sharp * fits, across = made.width / view.sharp * fits - 2 * edge, tall = made.height / view.sharp * fits - 2 * edge, left = -across * (shape.from + shape.to) / 2 - edge, top = -tall * shape.top - edge;
    // A persimmon on its stem, or the bridge's tassel, that swings by itself.
    if ((base === "step-branch" && (other === 1 || other === 2)) || (base === "step-bridge" && each.id % 2)) {
      const fruit = base === "step-branch", hangs = baked(fruit ? "fruit" : "tassel", (fruit ? 15 : 13) * view.scale * view.sharp * (fruit ? 1 : 1.25), { light: lightAt(each.y / 1000, dark) });
      if (hangs) { pen.save(); pen.translate((fruit ? (each.id % 2 ? 0.2 : -0.22) : (each.id % 4 > 1 ? 0.43 : -0.43)) * wide * view.scale, (fruit ? 15 : 7) * view.scale); pen.rotate(-sway + (one?.hang ?? 0) + Math.sin(time * 1.6 + each.id) * 0.05 + breeze(x - 24) * 0.3); pen.drawImage(hangs, -hangs.width / view.sharp / 2, -1, hangs.width / view.sharp, hangs.height / view.sharp); pen.restore(); }
    }
    pen.drawImage(made, left, top, across + 2 * edge, tall + 2 * edge);
    // The gold of one that soars by falls on what is near.
    const gilt = gilds.much > 0.02 ? 1 - Math.hypot(x - gilds.x, (y - gilds.y) * 0.8) / 130 : 0;
    if (gilt > 0.1 && !one) move(each.id).dipPace += 90;
    if (one) one.gilt = Math.max((one.gilt ?? 0) - seconds / 0.35, gilt * gilds.much);
    if (gilt > 0 || one?.gilt > 0.02) {
      const near = one?.gilt ?? gilt;
      if (near > 0) { const gold = baked(name, ready, { light: { id: "gilded", tint: "#ffcf5a", lit: "#fff3b0", x: Math.sign(gilds.x - x) || 1, y: 0, strong: 1, thick: 3 } }); if (gold) { const goes = size * view.sharp / (gold.width - 2 * gold.edge); pen.globalAlpha *= Math.min(0.9, near * 1.6); pen.drawImage(gold, -across * (shape.from + shape.to) / 2 - gold.edge / view.sharp * goes, -tall * shape.top - gold.edge / view.sharp * goes, gold.width / view.sharp * goes, gold.height / view.sharp * goes); pen.globalAlpha = clear; } }
    }
    const lit = plays.marks?.has(each.id) ? 1 : plays.nearest === each.id ? 0.6 : 0;
    if (one) one.lit = (one.lit ?? 0) + (lit - (one.lit ?? 0)) * Math.min(1, seconds * 14);
    if ((one ? one.lit : lit) > 0.03) toes(each, wide, one ? one.lit : lit);
    pen.restore();
  }

  // How far the end it stands on has gone down under it.
  function sinks() { const one = stands && moves.get(stands.id); return one ? one.dip + Math.sin(one.tip) * stands.side * stands.half : 0; }

  // The bridge's footings hang together by a cord of five colors.
  const five = ["#e2483d", "#f5b82e", "#fff6e2", "#3f63d6", "#4a9d5b"];
  function garland(run) {
    let last = null;
    for (const each of run.footings) {
      if (!isBridge(run, each)) continue;
      if (last && each.y - last.y < 9000) {
        const [ax, ay] = to(last.x / 100, last.y / 100), [bx, by] = to(each.x / 100, each.y / 100), cx = (ax + bx) / 2 + (bx > ax ? 26 : -26) * view.scale, cy = (ay + by) / 2 + 22 * view.scale;
        pen.lineCap = "round"; pen.beginPath(); pen.moveTo(ax, ay); pen.quadraticCurveTo(cx, cy, bx, by);
        pen.lineWidth = 2.6 * view.scale; pen.strokeStyle = "rgba(43,42,51,.75)"; pen.stroke(); pen.lineWidth = 1.2 * view.scale; pen.strokeStyle = "#fff6e2"; pen.stroke();
        for (let at = 1; at <= 5; at++) {
          const part = at / 6, x = (1 - part) ** 2 * ax + 2 * part * (1 - part) * cx + part * part * bx, y = (1 - part) ** 2 * ay + 2 * part * (1 - part) * cy + part * part * by, wave = Math.sin(time * 2.6 + at + each.id) * 0.25;
          pen.save(); pen.translate(x, y); pen.rotate(wave); pen.scale(view.scale, view.scale);
          pen.beginPath(); pen.moveTo(-4, 0); pen.lineTo(4, 0); pen.lineTo(0, 10); pen.closePath(); pen.fillStyle = five[at - 1]; pen.fill(); pen.lineWidth = 1.1; pen.strokeStyle = "#2b2a33"; pen.stroke(); pen.restore();
        }
      }
      last = each;
    }
  }
  const isBridge = (run, each) => each.wide === SPANS && each.kind === STILL;

  // Where tiptoe is: golden prints that shimmer at both ends.
  function toes(each, wide, bright) {
    const [from, till] = reaches(each.wide).map((far) => far / 100 * view.scale), middle = (from + till) / 2, half = (till - from) / 2;
    for (const side of [-1, 1]) {
      const beat = 0.5 + 0.5 * Math.sin(time * 6 + side);
      if (rimmed()) pen.globalCompositeOperation = "lighter";
      pen.globalAlpha = bright * (0.55 + 0.35 * beat);
      pen.drawImage(light("255,196,60"), side * middle - half * 1.7, -half * 1.5, half * 3.4, half * 2.6);
      pen.globalCompositeOperation = "source-over";
      pen.globalAlpha = bright;
      pen.save();
      pen.translate(side * middle, -3 * view.scale - beat * 2.5 * view.scale);
      pen.scale(side * view.scale, view.scale);
      // A little three-toed print.
      pen.lineCap = "round"; pen.lineJoin = "round";
      for (const [width, color] of [[5, "#7a4a12"], [2.6, "#ffd23f"]]) {
        pen.lineWidth = width; pen.strokeStyle = color;
        pen.beginPath(); pen.moveTo(-4.5, 0); pen.lineTo(5, -3.5); pen.moveTo(-4.5, 0); pen.lineTo(6.5, 0); pen.moveTo(-4.5, 0); pen.lineTo(5, 3.5); pen.stroke();
      }
      pen.restore();
      pen.globalAlpha = 1;
    }
  }

  // ---- what stands beside the way

  function flags(run, marks) {
    for (const each of marks) {
      const y = each.score * 10;
      if (y < view.bottom - 60 || y > view.bottom + view.tall + 60) continue;
      const own = each.kind === "nest", x = own ? 24 : field - 22, [px, py] = to(x, y), size = (own ? 42 : 36) * view.scale;
      const made = baked(own ? "nest" : "flag", size * view.sharp);
      pen.globalAlpha = 0.95 * (own ? 1 : ease((py - 84) / 30));             // clear of the pause button
      pen.setLineDash([5, 7]); pen.lineWidth = 1.5; pen.strokeStyle = rimmed() ? "rgba(255,243,214,.5)" : "rgba(43,42,51,.3)";
      pen.beginPath(); pen.moveTo(view.left + 8, py); pen.lineTo(view.left + field * view.scale - 8, py); pen.stroke(); pen.setLineDash([]);
      if (made) pen.drawImage(made, px - size / 2, py - size * (own ? 0.7 : 0.95), made.width / view.sharp, made.height / view.sharp);
      const text = each.label;
      pen.font = `700 ${Math.round(13 * Math.max(1, view.scale))}px ${own ? face : plainFace}`;
      const broad = pen.measureText(text).width + 14, high = 21 * Math.max(1, view.scale), at = own ? px + size * 0.55 : px - size * 0.55 - broad;
      pen.fillStyle = "rgba(255,248,231,.94)"; pen.strokeStyle = "#2b2a33"; pen.lineWidth = 1.6;
      pen.beginPath(); pen.roundRect(at, py - high - 3, broad, high, 8); pen.fill(); pen.stroke();
      pen.fillStyle = "#2b2a33"; pen.textBaseline = "middle"; pen.textAlign = "left"; pen.fillText(text, at + 7, py - high / 2 - 2.5);
      pen.globalAlpha = 1;
    }
  }

  // Wind: streaks and leaves that go its way, wherever its stretch is in view.
  function wind(run, seconds) {
    for (const stretch of run.stretches) {
      if (stretch.kind !== WIND && stretch.also !== WIND) continue;
      const from = Math.max(view.bottom, stretch.from / 100), till = Math.min(view.bottom + view.tall, stretch.to / 100);
      if (till <= from) continue;
      if (streaks.length < (calm ? 6 : 16)) streaks.push({ x: stretch.way > 0 ? -60 : field + 60, y: mix(from, till, Math.random()), speed: 260 + Math.random() * 220, long: 50 + Math.random() * 80, way: stretch.way, leaf: Math.random() < 0.35, at: Math.random() * 6, bend: 6 + Math.random() * 10 });
    }
    streaks = streaks.filter((each) => each.x > -200 && each.x < field + 200);
    for (const each of streaks) {
      each.x += each.way * each.speed * seconds;
      const [x, y] = to(each.x, each.y + Math.sin(each.x * 0.02 + each.at) * each.bend), long = each.long * view.scale * -each.way;
      if (each.leaf) {
        pen.save(); pen.translate(x, y); pen.rotate(time * 5 + each.at); pen.fillStyle = "#e8843c"; pen.strokeStyle = "#2b2a33"; pen.lineWidth = 1.1;
        pen.beginPath(); pen.moveTo(-7, 0); pen.quadraticCurveTo(0, -6, 7, 0); pen.quadraticCurveTo(0, 6, -7, 0); pen.fill(); pen.stroke(); pen.restore();
        continue;
      }
      pen.fillStyle = rimmed() ? "rgba(214,232,255,.55)" : "rgba(255,255,255,.85)";
      taper(pen, x, y, x + long * 0.6, y - each.bend * 1.5, x + long * 1.25, y + each.bend * 0.5, 3.4 * view.scale);
    }
  }

  // The mist rises with the ground line; it thickens as the bird comes near.
  function mist(run, danger) {
    const [, top] = to(0, run.ground / 100 + 6), thick = (view.wideField ? 0.6 : 1) * (run.level === 0 ? 0.2 : 0.38) + 0.6 * danger, tone = rimmed() ? "176,190,232" : "255,255,255";
    const high = view.high - top + 40;
    if (high < 0) return;
    const wash = pen.createLinearGradient(0, top - 70 * view.scale, 0, top + 40 * view.scale);
    wash.addColorStop(0, `rgba(${tone},0)`); wash.addColorStop(1, `rgba(${tone},${0.8 * thick})`);
    pen.fillStyle = wash; pen.fillRect(view.left, top - 70 * view.scale, field * view.scale, high + 100 * view.scale);
    // Two rows of heaps roll by, one against the other.
    for (const [name, lasts, way, big, low, much] of [["mist-2", 32, -1, 1.5, -16, 0.55], ["mist-1", 21, 1, 1.25, 4, 0.95]]) {
      const broad = Math.round(field * big * view.scale), made = baked(name, broad * Math.min(view.sharp, 1.5), rimmed() ? { light: { id: "mist night", tint: "#6f78b8" } } : sky.now?.light === "evening" ? { light: { id: "mist evening", tint: "#ffd9cf" } } : {});
      if (!made) continue;
      const edge = made.edge, tall = Math.round(broad * made.height / made.width), from = Math.round(((time / lasts * way) % 1 + 1) % 1 * broad), y = top - tall * 0.55 + low * view.scale + Math.sin(time * 0.8 + low) * 3 * view.scale;
      pen.globalAlpha = much * (0.45 + 0.55 * thick) * (rimmed() ? 0.62 : 0.9) * (view.wideField ? 0.6 : 1);
      for (let x = Math.round(view.left) - broad + from; x < view.left + field * view.scale; x += broad) pen.drawImage(made, edge, edge, made.width - 2 * edge, made.height - 2 * edge, x, y, broad, tall);
    }
    pen.globalAlpha = 1;
  }

  // Now and then a leaf sweeps by close to one's eyes, or a shred of cloud higher up.
  let sweep = null, sweeps = 3;
  function near(run, seconds) {
    if (calm || run.ended) return;
    sweeps -= seconds;
    if (sweeps < 0 && !sweep) { sweeps = 6 + Math.random() * 4; sweep = { age: 0, side: Math.random() < 0.5 ? -1 : 1, turn: Math.random() * 6, leaf: view.bottom < 4300 }; }
    if (!sweep) return;
    sweep.age += seconds / 1.15;
    if (sweep.age > 1) { sweep = null; return; }
    const { age, side, leaf } = sweep, size = (leaf ? 78 : 150) * view.scale, made = baked(leaf ? "near-leaf" : "cloud-5", size * 0.42, { light: sky.light });
    if (!made) return;
    pen.save(); pen.imageSmoothingQuality = "high"; pen.globalAlpha = 0.55 * Math.sin(age * Math.PI) ** 0.5; pen.translate(view.left + (side < 0 ? 12 + Math.sin(age * 5) * 26 : field - 12 - Math.sin(age * 5) * 26) * view.scale, view.high * (-0.12 + age * 1.25)); if (leaf) pen.rotate(sweep.turn + age * 4 * side);
    pen.drawImage(made, -size / 2, -size / 2 * made.height / made.width, size, size * made.height / made.width); pen.restore();
  }

  // She sinks under the weight, holds it for a moment, and throws it up with both wings.
  function mother(seconds) {
    if (!mothers) return;
    mothers.age += seconds;
    const { age } = mothers;
    if (age > 1.45) { mothers = null; return; }
    const thrown = age > catches, back = age - catches;
    if (thrown && !mothers.thrown) { mothers.thrown = true; sparks.gust(mothers.x, mothers.y + 8, 62, "#ffffff"); sparks.feathers(mothers.x, mothers.y, 6, { color: "#4a6fd8", edge: "#1f1a1c", up: 190 }); }
    if (!thrown || back < 0.3) {
      // It gets warm and quiet about them.
      const [gx, gy] = to(mothers.x, mothers.y + 16), much = Math.min(1, age * 9) * (thrown ? 1 - back / 0.3 : 1), size = 210 * view.scale;
      pen.globalAlpha = 0.1 * much; pen.fillStyle = "#1c1440"; pen.fillRect(view.left - 20, -20, field * view.scale + 40, view.high + 40);
      pen.globalAlpha = 0.7 * much; pen.drawImage(light("255,214,140"), gx - size, gy - size, size * 2, size * 2); pen.globalAlpha = 1;
    }
    const squeeze = thrown ? 0.2 * Math.exp(-back * 7) * Math.cos(back * 20) : -0.16 * Math.sin(Math.min(1, age / 0.1) * Math.PI / 2) - 0.12 * ease((age - 0.2) / (catches - 0.2)), name = !thrown && age > 0.05 ? "mother-hug" : back > 0.42 ? "mother-watch" : thrown ? "mother-throw" : age < 0.07 ? "mother" : "mother-hold";
    const y = mothers.y - sinking(age) - (thrown ? 138 * ease((back - 0.35) / 0.8) : 0) - 16, size = (name === "mother-hug" ? 96 : 92 + 26 * Math.max(0, 1 - back / 0.2)) * view.scale, made = baked(name, size * view.sharp, { light: sky.light });
    if (!made) return;
    const [px, py] = to(mothers.x, y);
    pen.save(); pen.translate(px, py + size * 0.4); pen.scale(1 - squeeze * 0.6, 1 + squeeze); pen.globalAlpha = Math.min(1, (1.45 - age) * 3);
    pen.drawImage(made, -size / 2, size * 0.05 - made.height / view.sharp, made.width / view.sharp, made.height / view.sharp); pen.restore();
  }

  // While she can still help she keeps along, low at the side, behind the way.
  let comes = 0, meets = 0;
  function along(run, seconds, plays, falls) {
    comes += ((falls && run.mother ? 1 : 0) - comes) * Math.min(1, seconds * (falls ? 11 : 4));
    if (falls) meets = run.x / 100;
    breath += ((run.mother && plays.mother ? 1 : 0) - breath) * Math.min(1, seconds * 3);
    if (breath > 0.02 && !mothers) {
      const size = mix(52, 88, comes) * view.scale, made = baked(comes > 0.55 ? "mother-come" : comes > 0.12 ? "mother-dive" : "mother-fly", size * view.sharp, { light: sky.light });
      const x = view.left + mix(30 + Math.sin(time * 0.7) * 7, meets, comes) * view.scale - (1 - breath) * 90, y = view.high - (mix(74, 52, comes) + Math.sin(time * 1.9) * 5) * view.scale;
      if (made) { pen.globalAlpha = 0.96 * breath; pen.save(); pen.translate(x, y); pen.rotate(Math.sin(time * 1.9) * 0.06); pen.scale(1, 1 + Math.sin(time * 9) * 0.05); pen.drawImage(made, -size / 2, -size / 2, made.width / view.sharp, made.height / view.sharp); pen.restore(); pen.globalAlpha = 1; }
    }
  }

  function pieces(seconds) {
    for (const each of halves) {
      each.age += seconds; each.vy -= 520 * seconds; each.x += each.vx * seconds; each.y += each.vy * seconds; each.turn += each.spin * seconds;
      const made = baked(each.name, each.size * view.scale * view.sharp);
      if (!made) continue;
      const [x, y] = to(each.x, each.y);
      pen.save(); pen.globalAlpha = Math.min(1, (each.lasts - each.age) * 3); pen.translate(x, y); pen.rotate(each.turn); if (each.flat) pen.scale(1 + each.age * 0.9, 1 - each.age * 0.55);
      pen.drawImage(made, -made.width / view.sharp / 2, -made.height / view.sharp / 2, made.width / view.sharp, made.height / view.sharp); pen.restore();
    }
    halves = halves.filter((each) => each.age < each.lasts);
  }

  // Wind that streams past as it soars, bent about the bird, thin at both ends.
  function rush(run, seconds) {
    const flies = run.soar > 0 && !run.ended && !calm;
    if (flies && lines.length < 22) { const side = Math.random() < 0.5 ? -1 : 1; lines.push({ x: run.x / 100 + side * (24 + Math.random() ** 0.7 * 170), side, y: view.bottom + view.tall * (0.62 + Math.random() * 0.5), long: 90 + Math.random() * 190, deep: 0.35 + Math.random() * 0.65, age: 0 }); }
    if (flies && Math.random() < seconds * 16) sparks.add({ kind: "star", x: run.x / 100 + (Math.random() - 0.5) * 26, y: run.y / 100 - 6, vx: (Math.random() - 0.5) * 60, vy: 380, slow: 1.6, pull: -420, size: 3 + Math.random() * 4, lasts: 0.9, spin: 4, turn: Math.random() * 6 });
    if (flies && fronts.length < 3 && Math.random() < seconds * 3) fronts.push({ x: Math.random() < 0.5 ? Math.random() * 34 : field - Math.random() * 34, y: view.high * -0.1, turn: Math.random() * 6, age: 0 });
    pen.globalCompositeOperation = rimmed() ? "lighter" : "source-over";
    for (const each of lines) {
      each.age += seconds;
      const [x, y] = to(each.x, each.y), long = each.long * view.scale, bend = each.side * 20 * view.scale;
      pen.globalAlpha = Math.max(0, 0.85 - each.age * 1.3) * each.deep; pen.fillStyle = each.deep > 0.7 ? "#fff8dc" : rimmed() ? "#ffd873" : "#ffffff";
      taper(pen, x, y, x + bend, y + long * 0.5, x - bend * 0.2, y + long, (1.5 + 5 * each.deep) * view.scale);
    }
    lines = lines.filter((each) => each.age < 0.65);
    pen.globalCompositeOperation = "source-over"; pen.globalAlpha = 1;
  }

  // Two ribbons of light wind about each other after it, broad behind the bird and gone in hairs.
  function ribbons(run, x, y, seconds) {
    const flies = run.soar > 0 && !run.ended, lasts = 0.34;
    for (const each of trail) each.age += seconds;
    trail = trail.filter((each) => each.age < lasts);
    if (flies && !calm && seconds > 0) { trail.push({ x, y: y + 30, age: 0, beat: 0.5 + 0.5 * Math.sin(time * 15), winds: Math.cos(time * 17) }); if (Math.random() < seconds * 26) sparks.add({ kind: "feather", x: x + (Math.random() < 0.5 ? -1 : 1) * 26, y: y + 26, vx: (Math.random() - 0.5) * 90, vy: 120, slow: 1.8, pull: -240, sways: 4, size: 5 + Math.random() * 6, lasts: 0.9, spin: (Math.random() - 0.5) * 7, turn: Math.random() * 6 }); }
    if (trail.length < 3) return;
    // Each is a brush of four strands, smooth, thick in the middle and gone at both ends.
    const curve = (line) => { for (let one = 2; one < line.length - 2; one += 2) pen.quadraticCurveTo(line[one], line[one + 1], (line[one] + line[one + 2]) / 2, (line[one + 1] + line[one + 3]) / 2); pen.lineTo(line.at(-2), line.at(-1)); };
    const lets = flies ? 1 : Math.max(0, 1 - trail.at(-1).age / 0.2);
    for (const [reach, wide, much] of [[0, 34, 0.3], [-1, 26, 0.95], [1, 26, 0.95]]) {
      for (const [at, [off, thick, long, tone]] of [[-0.8, 0.16, 0.7, "#f9b23c"], [0.75, 0.2, 0.82, "#ffc94a"], [-0.2, 0.5, 1, "#ffdf82"], [0.1, 0.3, 0.9, "#fff6d2"]].entries()) {
        const left = [], right = [];
        for (let one = trail.length - 1; one >= 0; one--) {
          const each = trail[one], part = each.age / (lasts * long);
          if (part > 1) break;
          const tip = Math.min(1, (trail.length - 1 - one) / (flies ? 2.5 : 5)), [px, py] = to(each.x + reach * each.winds * 25 * Math.min(1, part * 3 + 0.25) * (1 - part * 0.35) + off * wide * (0.3 + 0.55 * part * part), each.y), half = thick * wide / 2 * (0.8 + 0.3 * each.beat) * tip * (1 - part) ** 1.25 * view.scale;
          left.push(px - half, py); right.unshift(px + half, py);
        }
        if (left.length < 8) continue;
        pen.globalAlpha = much * lets * (at === 2 ? 0.9 : 1); pen.fillStyle = tone;
        pen.beginPath(); pen.moveTo(left[0], left[1]); curve(left); curve(right); pen.closePath(); pen.fill();
      }
    }
    pen.globalAlpha = 1;
  }

  // The first screen: morning light aslant, and a bough of the tree by the nest close by.
  let knocks = 0, knock = 0;
  function opening(seconds) {
    // The bough gives as the bird lands.
    knock += (-knocks * 60 - knock * 3.2) * seconds; knocks += knock * seconds;
    // A few birds cross the far sky now and then.
    const cross = (time % 8) / 5.5;
    if (cross < 1) for (let at = 0; at < 5; at++) { const row = Math.ceil(at / 2) * (at % 2 ? 1 : -1), x = view.left + field * view.scale * (cross * 1.4 - 0.2) - Math.abs(row) * 15 * view.plain, y = view.high * (0.36 - cross * 0.07) + row * 8 * view.plain, flap = Math.sin(time * 10 + at) * 3.4 * view.plain, wing = 6 * view.plain; pen.strokeStyle = rimmed() ? "rgba(214,226,255,.6)" : "rgba(58,86,104,.55)"; pen.lineWidth = 1.7 * view.plain; pen.lineCap = "round"; pen.beginPath(); pen.moveTo(x - wing, y - flap); pen.quadraticCurveTo(x - wing * 0.4, y - 2, x, y); pen.quadraticCurveTo(x + wing * 0.4, y - 2, x + wing, y - flap); pen.stroke(); }
    if (!rimmed()) {
      pen.save(); pen.globalCompositeOperation = "overlay";
      for (let at = 0; at < 4; at++) {
        pen.save(); pen.translate(view.left + field * view.scale * (0.02 + at * 0.1), -view.high * 0.08); pen.rotate(-0.42 - at * 0.1); pen.globalAlpha = 0.75 + 0.25 * Math.sin(time * 0.8 + at * 1.4); const broad = (110 + at * 34) * view.plain; pen.drawImage(shaft(), -broad / 2, 0, broad, view.high * 1.3); pen.restore();
      }
      pen.restore();
    }
    if (view.wideField) return;
    const wide = view.wide * 0.6, made = baked(dark ? "near-lanterns" : "near-branch", wide * Math.min(view.sharp, 2), { light: sky.light });
    if (made) { pen.save(); pen.translate(-wide * 0.12, -wide * 0.07); pen.rotate(Math.sin(time * 1.57) * 0.04 + Math.sin(time * 0.41) * 0.016 + breeze(0) * 0.05 + knocks); pen.drawImage(made, 0, 0, wide, wide * made.height / made.width); pen.restore(); }
  }
  // Feathers of five colors come down for a while, once it got there.
  let rains = 0;
  function rain(seconds) {
    rains -= seconds;
    if (Math.random() < seconds * 14) sparks.add({ kind: "feather", x: Math.random() * field, y: view.bottom + view.tall + 14, vx: (Math.random() - 0.5) * 40, vy: -70 - Math.random() * 50, pull: 0, sways: 2 + Math.random() * 2, size: 7 + Math.random() * 6, lasts: 7, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 3, color: five[Math.floor(Math.random() * 5)], edge: "#2b2a33" });
  }

  // One breeze goes through everything, from left to right, every few seconds.
  const breeze = (x) => { const at = (time % 5.2) - 0.8 * x / field; return at > 0 && at < 1.4 ? Math.sin(at / 1.4 * Math.PI * 3) * Math.sin(at / 1.4 * Math.PI) : 0; };

  // The burst behind it, in the shape of the wings it will have one day.
  function wings(seconds) {
    if (!burst) return;
    burst.age += seconds;
    if (burst.age < 0) return;
    if (burst.age >= 0.5) { burst = null; return; }
    // A bud, half open, wide, and then loose feathers.
    const { age } = burst, edgeTone = { evening: "#f0408a", dawn: "#e0508f" }[sky.now?.light] ?? "#f07a1c", name = burst.crest ? (age < 0.12 ? "flash-wings" : "flash-loose") : age < 0.05 ? "flash-bud" : age < 0.1 ? "flash-half" : age < 0.22 ? "flash-wings" : "flash-loose", part = Math.max(0, (age - 0.1) / 0.4);
    const wide = (burst.crest ? 120 + 70 * Math.min(1, age / 0.12) + 60 * part : age < 0.05 ? 95 : age < 0.1 ? 170 : 205 + 95 * (1 - (1 - part) ** 3)) * burst.big * view.scale, made = baked(name, 260 * view.sharp);
    if (!made) return;
    if (!burst.crest && age < 0.24) { burst.x = gilds.x; burst.y = gilds.y - 24; }
    const [px, py] = to(burst.x, burst.y + 34 * part);
    // Orange at its rim, deep gold, and white at its heart, so that it shines by day as well.
    const tall = wide * made.height / made.width, down = -tall - (name === "flash-bud" ? tall * 0.2 : 0), beat = age > 0.1 && age < 0.3 ? 1 - 0.14 * Math.sin((age - 0.1) / 0.2 * Math.PI) : 1;
    pen.save(); pen.globalAlpha = age < 0.24 ? 1 : Math.max(0, 1 - (age - 0.24) / 0.26); pen.translate(px, py); if (age > 0.22) pen.rotate(Math.sin(age * 9) * 0.03); pen.scale(1, beat);
    for (const [big, tone] of [[1.07, edgeTone], [1, "#ffb629"], [0.86, "#ffffff"]]) { const one = baked(name, 260 * view.sharp, { light: { id: `flash ${tone}`, tint: tone } }); if (one) pen.drawImage(one, -wide * big, down * big, wide * 2 * big, tall * 2 * big); }
    pen.restore();
    if (age > 0.2 && Math.random() < 0.8) sparks.add({ kind: "feather", x: burst.x + (Math.random() - 0.5) * wide / view.scale * 1.7, y: burst.y + (0.2 + Math.random()) * tall / view.scale * 0.8, vx: (Math.random() - 0.5) * 90, vy: 10 + Math.random() * 40, pull: -50, slow: 1.6, sways: 3, size: 5 + Math.random() * 7, lasts: 0.9 + Math.random() * 0.5, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 4, color: "#ffbf33", edge: "#a8590f" });
  }

  // A few great feathers fall by, right before one's eyes.
  function passBy(seconds) {
    for (const each of fronts) {
      each.age += seconds; each.y += view.high * 1.25 * seconds; each.turn += seconds * 1.6;
      const made = baked("feather-gold", 16);
      if (!made) continue;
      pen.save(); pen.imageSmoothingQuality = "high"; pen.globalAlpha = 0.3; pen.translate(view.left + (each.x + Math.sin(each.age * 4) * 14) * view.scale, each.y); pen.rotate(each.turn); pen.scale(2.3 * view.scale, 2.3 * view.scale);
      pen.drawImage(made, -31, -31, 62, 62 * made.height / made.width); pen.restore();
    }
    fronts = fronts.filter((each) => each.y < view.high * 1.2);
  }

  // The bridge's magpies come from both sides, sit down on it one after another and sing.
  function party(seconds) {
    for (const each of guests) {
      each.age += seconds;
      if (each.age < 0) continue;
      const flies = Math.min(1, each.age / each.comes), part = 1 - (1 - flies) ** 2, x = mix(each.from, each.x, part), y = each.y + Math.sin(part * Math.PI) * 60 * each.high + (1 - part) * 70, side = Math.sign(each.x - each.from) || 1;
      const name = flies < 0.86 ? (Math.sin(each.age * 26 + each.from) > 0 ? "friend-up" : "friend-down") : each.age < each.comes + 0.22 ? "friend-land" : each.age > 1.9 && each.age < 3 ? "friend-cheer" : ["friend-cheer", "perch", "friend-tilt", "friend-preen", "friend-cheer", "friend-tilt"][Math.floor(each.age * 1.7 + each.x * 0.13 + each.y * 0.09) % 6];
      if (flies >= 1 && !each.sat) { each.sat = true; const one = move(each.on); one.dipPace += 95; one.tipPace += side * 1.9; }
      const size = (name === "perch" ? 40 : name === "friend-preen" || name === "friend-tilt" ? 46 : 50) * view.scale, made = baked(name, size * view.sharp, { light: sky.light }), one = moves.get(each.on);
      if (!made) continue;
      const [px, py] = to(x, y - (each.sat && one ? one.dip : 0)), feet = grown[name] ?? [0.5, 0.9], hops = each.sat ? Math.max(0, Math.sin(each.age * 5.2 - each.y * 0.017)) * 7 * view.scale : 0;
      pen.save(); pen.globalAlpha = Math.min(1, (each.lasts - each.age) * 2); pen.translate(px, py - hops); pen.scale((each.sat ? each.looks : side), 1);
      pen.drawImage(made, -made.width / view.sharp * feet[0], -made.height / view.sharp * feet[1], made.width / view.sharp, made.height / view.sharp); pen.restore();
    }
    guests = guests.filter((each) => each.age < each.lasts);
  }
  function invite(run, lasts) {
    const seats = run.footings.filter((each) => each.wide === SPANS && Math.abs(each.y - run.y) < 42000 && each.y / 100 < view.bottom + view.tall - 130).sort((a, b) => Math.abs(a.y - run.y) - Math.abs(b.y - run.y)).slice(1, 6);
    guests = seats.flatMap((each, index) => [-1, 1].map((side, at) => ({ on: each.id, x: each.x / 100 + side * 27, y: each.y / 100, from: side < 0 ? -50 : field + 50, comes: 0.55, high: 0.4 + at * 0.4, looks: -side, age: -(0.12 + index * 0.13 + at * 0.09), lasts })));
  }

  // Beside the field of a wide window the same sky goes on, dimmer, past a paper edge.
  function margins() {
    if (!view.wideField) return;
    const right = view.side + field * view.plain;
    pen.globalCompositeOperation = "multiply"; pen.fillStyle = dark ? "#c4c9ea" : "#e6f0f2";
    pen.fillRect(0, 0, view.side, view.high); pen.fillRect(right, 0, view.wide - right, view.high);
    pen.globalCompositeOperation = "source-over";
    corners(right);
    for (const [x, way] of [[view.side, -1], [right, 1]]) {
      const shade = pen.createLinearGradient(x, 0, x + way * 26, 0);
      shade.addColorStop(0, "rgba(16,18,40,.24)"); shade.addColorStop(1, "rgba(16,18,40,0)");
      pen.fillStyle = shade; pen.fillRect(Math.min(x, x + way * 26), 0, 26, view.high);
      pen.beginPath();
      for (let y = -10; y <= view.high + 10; y += 14) pen.lineTo(x + way * (3.2 + Math.sin(y * 0.09 + way) * 1.1 + Math.sin(y * 0.031) * 1.3), y);
      pen.lineTo(x - way * 1.5, view.high + 10); pen.lineTo(x - way * 1.5, -10); pen.closePath();
      pen.fillStyle = dark ? "#cfc6b4" : "#fff8e7"; pen.fill(); pen.lineWidth = 1.2; pen.strokeStyle = "rgba(43,42,51,.55)"; pen.stroke();
    }
  }

  // And something close by reaches in at its outer corners: the place's own.
  let cornered = null, comesIn = 1, ruled = false;
  function corners(right) {
    const now = sky.now, name = !now ? "" : now.key === "village" ? "near-branch" : now.key === "hills" ? "near-reeds" : dark && now.key !== "moon" ? "near-lanterns" : "near-cloud";
    if (cornered !== name) { cornered = name; comesIn = 0; }
    comesIn = Math.min(1, comesIn + 1 / 60);
    if (!name || view.side < 150) return;
    const low = name === "near-reeds" || name === "near-cloud", wide = Math.min(view.side * (low ? 0.86 : 0.66), 380), made = baked(name, wide * 0.8, { light: { ...sky.light, id: `corner ${sky.light?.id}`, wash: [rimmed() ? "#26306e" : "#9fd0dc", rimmed() ? 0.38 : 0.26] } });
    if (!made) return;
    const across = wide, tall = wide * made.height / made.width, sway = Math.sin(time * 1.8) * 0.03 + Math.sin(time * 0.7) * 0.02 + gilds.much * Math.sin(time * 13) * 0.03, off = (1 - ease(comesIn)) * wide;
    for (const side of ruled ? [-1] : [1, -1]) {
      pen.save(); pen.beginPath(); pen.rect(side > 0 ? 0 : right, 0, view.side, view.high); pen.clip();
      pen.translate(side > 0 ? -off - 14 : view.wide + off + 14, low ? view.high + 8 : -10); pen.scale(side, 1); pen.rotate(sway * (low ? 1 : -1)); pen.drawImage(made, 0, low ? -tall : 0, across, tall); pen.restore();
    }
  }

  // The gold of a flight goes out over the paper's edges, and some feathers with it.
  let strays = [];
  function shines(seconds) {
    const right = view.side + field * view.plain, y = view.high - (gilds.y - view.bottom) * view.scale;
    pen.save(); pen.beginPath(); pen.rect(0, 0, view.side, view.high); pen.rect(right, 0, view.wide - right, view.high); pen.clip();
    pen.globalCompositeOperation = rimmed() ? "lighter" : "soft-light"; pen.globalAlpha = gilds.much * (rimmed() ? 0.35 : 0.9);
    for (const x of [view.side, right]) { const far = view.side * 1.05; pen.drawImage(light("255,206,96"), x - far, y - far, far * 2, far * 2); }
    pen.globalCompositeOperation = "source-over"; pen.globalAlpha = 1;
    if (!calm && strays.length < 9 && Math.random() < seconds * 14) { const side = Math.random() < 0.5 ? -1 : 1; strays.push({ x: side < 0 ? view.side : right, y: y + (Math.random() - 0.3) * 160, vx: side * (90 + Math.random() * 170), vy: -60 + Math.random() * 60, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 5, size: 18 + Math.random() * 20, age: 0 }); }
    for (const each of strays) {
      each.age += seconds; each.x += each.vx * seconds; each.vx *= 1 - seconds * 1.4; each.vy += 90 * seconds; each.y += (each.vy + Math.sin(each.age * 5) * 30) * seconds; each.turn += each.spin * seconds;
      const made = baked("feather-gold", 34 * view.sharp); if (!made) continue;
      pen.save(); pen.globalAlpha = Math.max(0, Math.min(1, (1.6 - each.age) * 2)); pen.translate(each.x, each.y); pen.rotate(each.turn); pen.drawImage(made, -each.size / 2, -each.size / 2, each.size, each.size * made.height / made.width); pen.restore();
    }
    strays = strays.filter((each) => each.age < 1.6);
    pen.restore();
  }

  // In a wide window a cord beside the field says how high it is: the skies
  // passed and the next one, the flags of others and one's own nest.
  let signs = 0, climbed = 0;
  function ruler(run, plays) {
    const metres = run.peak / 1000, best = Math.max(metres, ...(plays.flags ?? []).filter((each) => each.kind === "nest").map((each) => each.score));
    const skies = []; for (let at = 0; ;) { const each = skyAt(at, dark); skies.push(each); if (at > best) break; at = each.to; }
    const most = Math.max(600, skies.at(-1).at * 1.06), top = view.high * 0.13, low = view.high * 0.88, x = view.side * 0.5;
    climbed += (metres - climbed) * 0.2;
    if (climbed > metres) climbed = metres;
    const at = (height) => low - (low - top) * Math.min(1, height / most);
    pen.lineCap = "round"; pen.lineWidth = 9; pen.strokeStyle = "#1f1a1c"; pen.beginPath(); pen.moveTo(x, low); pen.lineTo(x, top); pen.stroke();
    pen.lineWidth = 5; pen.strokeStyle = "#fff6e2"; pen.stroke();
    pen.strokeStyle = "#ffc83a"; pen.beginPath(); pen.moveTo(x, low); pen.lineTo(x, at(climbed)); pen.stroke();
    // Twisted, as a straw rope is.
    pen.lineWidth = 1.2; pen.strokeStyle = "rgba(110,74,24,.75)"; pen.beginPath(); for (let y = top + 4; y < low; y += 7) { pen.moveTo(x - 2.6, y + 3); pen.lineTo(x + 2.6, y - 2); } pen.stroke();
    pen.textBaseline = "middle"; pen.lineJoin = "round";
    const word = (text, wx, wy, side, size, drawn = face) => { pen.font = `${drawn === face ? "" : "700 "}${size}px ${drawn}`; pen.textAlign = side > 0 ? "left" : "right"; pen.lineWidth = 3.6; pen.strokeStyle = "#1f1a1c"; pen.strokeText(text, wx, wy); pen.fillStyle = "#fff6e2"; pen.fillText(text, wx, wy); };
    const named = new Set();
    for (const [index, each] of skies.entries()) {
      const y = at(each.at), reached = metres >= each.at;
      pen.beginPath(); pen.arc(x, y, reached ? 9 : 7, 0, 7); pen.fillStyle = reached ? five[index % 5] : "#cfc6b4"; pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = "#1f1a1c"; pen.stroke();
      pen.globalAlpha = reached ? 1 : 0.9; if (!named.has(each.key)) word(plays.names?.(each.key) ?? "", x + 20, y, 1, 21); named.add(each.key); pen.globalAlpha = 1;
    }
    let last = Infinity;
    for (const each of [...(plays.flags ?? [])].sort((a, b) => a.score - b.score)) {
      if (each.score > most) continue;
      const y = Math.min(at(each.score), last - 24); last = y;
      pen.beginPath(); pen.moveTo(x - 5, at(each.score)); pen.lineTo(x - 18, y); pen.lineWidth = 2; pen.strokeStyle = "#1f1a1c"; pen.stroke();
      word(`${each.label.length > 12 ? `${each.label.slice(0, 11)}…` : each.label}`, x - 22, y, -1, 18, each.kind === "nest" ? face : plainFace);
    }
    const made = baked("magpie-top", 46 * view.sharp);
    if (made) pen.drawImage(made, x - 23, at(climbed) - 26, made.width / view.sharp, made.height / view.sharp);
  }

  const face = '"Jua", ui-rounded, "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", "Segoe UI", system-ui, sans-serif';

  return {
    view, bird, sparks, fit, to,
    dress(isDark) { dark = isDark; },
    calm(is) { calm = is; sky.calm(is); sparks.fewer(is ? 0.4 : 1); },
    get sky() { return sky.now; },
    nearer,
    clear() { moves.clear(); halves = []; mothers = null; streaks = []; lines = []; sparks.clear(); shake = flash = 0; joy = null; wave = []; guests = []; later = []; trail = []; fronts = []; burst = null; punch = vignette = 0; gilds.much = 0; stands = null; rains = 0; bird.calm(); sky.clear(); breath = 0; },
    /** Puts the view where the run is, at once. */
    settle(run) { view.bottom = run.ground / 100 - below; view.speed = 0; },
    /** What just came of a tick, to be seen. */
    show(run, happened, { first = false } = {}) {
      const x = run.x / 100, y = run.y / 100;
      if (happened.what === "landed") {
        run.happenedOn = happened.footing; knock += 0.32;
        // Got hold of from right above, it hops onto it rather than hanging from its middle.
        if (happened.cling && Math.abs(happened.off) < happened.footing.wide / 2 - 500) happened = { ...happened, cling: false };
        const each = happened.footing, one = move(each.id), side = Math.sign(happened.off), half = each.wide / 200;
        const reach = happened.cling ? -13 : happened.tip ? -13 : 99, off = Math.abs(happened.off) / 100;
        stands = { id: each.id, side, half }; bird.landed({ ...happened, links: run.links, pull: side * Math.max(0, Math.min(happened.cling ? 40 : 30, off - half - reach)) }, each, x);
        one.dipPace += happened.cling ? 60 : happened.tip ? 130 : 235; one.hit = 0;
        one.tipPace += side * (happened.cling ? 2.6 : happened.tip ? 4.8 : off / half * 1.4);
        const edgeX = x - side * Math.max(0, off - half);
        const from = each.kind === LEAF ? "leaf" : each.kind === STONE ? skyAt(each.y / 1000, dark).stone ?? "stone" : isBridge(run, each) ? "" : each.kind === STILL ? skyAt(each.y / 1000, dark).step : "";
        const flies = (many) => { if (stuff[from]) sparks.low(stuff[from][0], x, y, many, stuff[from][1]); else if (fluffs[from]) { sparks.lumps(x, y, many + 2, fluffs[from]); if (many > 4) sparks.gust(x, y - 2, 26, fluffs[from]); } };
        if (happened.soar) {
          // It coils, it bursts, and the whole sky goes with it.
          const big = first ? 1 : 0.75;
          vignette = 1; burst = { x, y: y + 26, age: -0.08, big }; punch = -0.08; flash = first ? 0.5 : 0.28;
          later.push({ at: 0.08, does() { sparks.burst(x, y + 26, first ? 34 : 22, "#ffc83a", "#7a4a12"); bird.surges(); sparks.gust(x, y + 8, first ? 105 : 80); sparks.stars(x, y + 10, first ? 12 : 7, 1.35); if (!calm) shake = first ? 0.3 : 0.16; } });
          if (each.kind === STILL || each.kind === STONE) flies(8);
        } else if (happened.tip && !happened.again) { sparks.stars(edgeX, y, run.links === 2 ? 7 : 4, run.links === 2 ? 1.25 : 1); flies(4); }
        else if (each.kind === DRUMS) { sparks.gust(x, y, 34, "#fff3cf"); later.push({ at: 0.07, does() { sparks.gust(x, y, 52, "#ffb27a"); } }); if (!calm) shake = 0.12; }
        else if (each.kind === CLOUD) { sparks.drops(each.x / 100, y - 8, 16); halves.push({ name: "burst", x: each.x / 100, y: y - 8, vx: 0, vy: 90, turn: 0, spin: 0, size: each.wide / 100 * 1.15, age: 0, lasts: 0.4, flat: true }); }
        else flies(happened.cling ? 3 : 6);
        if (each.kind === LEAF) {
          for (const way of [-1, 1]) halves.push({ name: way < 0 ? "leaf-left" : "leaf-right", x: x - happened.off / 100 + way * each.wide / 400, y: y - 5, vx: way * 34, vy: 30, turn: 0, spin: way * 2.6, size: each.wide / 190, age: 0, lasts: 0.9 });
          halves.slice(-2).forEach((half) => { half.size = each.wide / 100 * 0.55; });
        }
        if (isBridge(run, each)) sparks.feathers(x, y, 3, { color: "#4a6fd8", edge: "#2b2a33" });
        if (happened.lost > 0) sparks.feathers(x - 12, y + 16, happened.lost, { color: "#b9b4ae", edge: "#5d5a60", big: 0.8, up: 30 });
      } else if (happened.what === "bump") {
        bird.bumped(); halves.push({ name: "burst", x: happened.footing.x / 100, y: happened.footing.y / 100, vx: 0, vy: 120, turn: 0, spin: 1, size: 50, age: 0, lasts: 0.45, flat: true });
        sparks.stars(x, y + 40, 6, 1.1, "#ffe25a"); sparks.drops(x, happened.footing.y / 100, 9); sparks.feathers(x, y + 20, 2, { color: "#3c55b8", edge: "#2b2a33" }); if (!calm) shake = 0.2;
      } else if (happened.what === "caught") {
        mothers = { x: Math.max(50, Math.min(field - 50, x)), y: run.ground / 100 + 58, age: 0, thrown: false }; bird.caught(mothers.x, mothers.y - 14);
        sparks.feathers(mothers.x, mothers.y, 5, { color: "#fff6e2", edge: "#5d5a60", big: 0.8, up: 80 }); sparks.gust(mothers.x, mothers.y - 30, 70, "#ffffff"); if (!calm) shake = 0.1;
      } else if (happened.what === "fell") { sparks.feathers(x, y + 30, 5, { color: "#3c55b8", edge: "#2b2a33", up: 190 }); const low = run.ground / 100 + 8; for (let one = 0; one < 11; one++) sparks.add({ kind: "lump", at: one, x: x + (one - 5) * 7, y: low, vx: (one - 5) * 26, vy: 210 - Math.abs(one - 5) * 26, pull: -420, slow: 0.7, size: 10 + (one % 3) * 4, lasts: 0.95, color: rimmed() ? "#8792cc" : "#ffffff" }); sparks.gust(x, low, 60, "#ffffff"); if (!calm) shake = 0.12; }
    },
    record(run) { for (let one = 0; one < 18; one++) sparks.feathers(run.x / 100 + (Math.random() - 0.5) * 170, run.y / 100 + (Math.random() - 0.4) * 120, 1, { color: "#ffc83a", big: 1.4, up: 170 }); sparks.ring(run.x / 100, run.y / 100 + 20, 110, { color: "#ffe08a", thick: 5, lasts: 0.7 }); },
    /** A few gold feathers from behind the card, as the count comes to its end. */
    puffs() { const y = view.bottom + view.tall * 0.52; for (let one = 0; one < 8; one++) sparks.add({ kind: "feather", x: field / 2 + (one - 3.5) * 40, y, vx: (one - 3.5) * 34, vy: 150 + Math.random() * 130, pull: -150, slow: 0.9, sways: 3, size: 7 + Math.random() * 6, lasts: 2.2, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 5, color: "#ffc83a", edge: "#7a4a12" }); },
    /** For the end of a run that got there. */
    rains(lasts) { rains = lasts; },
    /** Past a bridge: feathers of many colors, and a glad moment. */
    crossed(run) { const y = run.y / 100; bird.cheers(0.6); invite(run, 3.2); for (const [at, color] of ["#ffc83a", "#ff8f7a", "#7fd0ff", "#a6e07a", "#d9a5ff"].entries()) for (let one = 0; one < 5; one++) sparks.feathers(20 + Math.random() * (field - 40), y + 20 + Math.random() * 130, 1, { color, edge: "#2b2a33", big: 1.5, up: 170 }); },
    cheer(run) { const y = run.y / 100; joy = { age: 0, x: run.happened.footing.x / 100, from: run.x / 100, y }; wave = run.footings.filter((each) => each.wide === SPANS).map((each) => ({ id: each.id, at: 0.15 + Math.abs(each.y - run.y) / 100000 * 1.2 })); bird.cheers(9); invite(run, 60);
      for (const each of run.footings.filter((one) => one.wide === SPANS && Math.abs(one.y - run.y) < 45000).sort((a, b) => a.y - b.y).entries()) later.push({ at: 1.35 + each[0] * 0.085, does() { const one = move(each[1].id), ex = each[1].x / 100, ey = each[1].y / 100; one.dipPace += 130; one.tipPace += each[0] % 2 ? 2.6 : -2.6; for (const color of five) sparks.feathers(ex + (Math.random() - 0.5) * 70, ey + 26, 1, { color, edge: "#2b2a33", big: 1.1, up: 230 }); } });
      later.push({ at: 2.25, does() { flash = 0.42; sparks.stars(joy?.x ?? field / 2, y + 40, 9, 1.4); } }); for (const [at, color] of ["#ffc83a", "#ff8f7a", "#7fd0ff", "#a6e07a", "#d9a5ff"].entries()) for (let one = 0; one < 6; one++) sparks.feathers(20 + Math.random() * (field - 40), y + Math.random() * 120, 1, { color, edge: "#2b2a33", big: 1.6, up: 190 }); },
    /**
     * Draws a moment: the bird between its last two ticks, at a part of the way.
     * plays has what the screen knows beside the run: marks, links, steer, flags.
     */
    draw(run, before, part, seconds, plays) {
      newFrame();
      time += seconds;
      const wantsZoom = plays.near ?? 1;
      if (Math.abs(view.zoom - wantsZoom) > 0.002) nearer(view.zoom + (wantsZoom - view.zoom) * Math.min(1, seconds * 7)); else if (view.zoom !== wantsZoom) nearer(wantsZoom);
      const goal = run.ground / 100 - below;
      let x = run.x, y = run.y, vy = run.vy;
      if (before) {
        let from = before.x;
        if (from - x > WIDE / 2) from -= WIDE; else if (x - from > WIDE / 2) from += WIDE;
        x = (mix(from, x, part) + WIDE) % WIDE; y = mix(before.y, y, part); vy = mix(before.vy, vy, part);
        if (run.happened?.what === "landed" && part < 1) { y = mix(before.y, y, part); vy = before.vy; }
      }
      if (plays.offset) y += plays.offset * 100;
      x /= 100; y /= 100;
      if (joy) {
        joy.age += seconds;
        x = mix(joy.from, joy.x, ease(joy.age / 0.3)); y = joy.y + Math.abs(Math.sin(joy.age * 7.5)) * 18; vy = 0;
        for (const each of wave) if (each.at !== null && joy.age > each.at) { each.at = null; const one = move(each.id); one.dipPace -= 150; one.tipPace += 1.6; if (one.hit > 0) one.hit = 0; }
      }
      // The view goes after the ground line a little late; as the bird soars it goes ahead of it.
      const soars = !run.ended && (run.soar > 0 || bird.flying), drummed = !run.ended && !soars && vy > 900 && run.vy > 900, pull = soars ? 7 : drummed ? 6.5 : 2 / lag;
      // As it soars the view leads by what it would fall behind.
      const wants = plays.hold !== undefined ? plays.hold : soars ? Math.max(goal, y - view.tall * 0.4 + Math.max(0, vy) / 100 * paceAt(run.peak) * 2 / pull * ease(run.soar > 0 ? 1 : vy / 1200)) :drummed ? Math.max(goal, Math.min(y, run.y / 100) - view.tall * 0.64 + vy / 100 * paceAt(run.peak) * 1.4 / pull) : goal;
      if (calm) { view.bottom += (wants - view.bottom) * Math.min(1, seconds * pull * 1.6); }
      else {
        const quick = Math.min(seconds, 0.05);
        view.speed += ((wants - view.bottom) * pull * pull - 2 * pull * view.speed) * quick;
        view.bottom += view.speed * quick;
      }
      if (plays.hold === undefined) view.bottom = Math.max(view.bottom, y + 56 - view.tall);   // never out at the top

      const danger = run.ended ? 0 : ease(1 - (y - run.ground / 100) / ((EYE / 100 - 165) * 0.9)) * (run.mother && plays.mother ? 0.8 : 1);
      const metres = Math.max(0, (view.bottom + below + 340) / 10 - 20);
      pen.setTransform(view.sharp, 0, 0, view.sharp, 0, 0);
      sparks.dark(rimmed());
      const begun = sky.draw(pen, { metres, wide: view.wide, high: view.high, scale: view.plain, seconds, night: dark, sharp: view.sharp, push: { x: view.left + x * view.scale, much: gilds.much } });
      const poseWide = Math.ceil(76 * view.plain * view.sharp / 16) * 16;
      bird.awaits(metres > (sky.now?.to ?? 1e9) - 130 ? sky.lightOf(sky.now.to + 5) : sky.light, poseWide);
      if (view.wideField) wings(seconds);
      pen.save();
      pen.beginPath(); pen.rect(view.side, 0, field * view.plain, view.high); pen.clip();
      if (shake > 0) { shake = Math.max(0, shake - seconds); pen.translate(Math.sin(time * 71) * shake * 13, Math.cos(time * 63) * shake * 13); }
      const [bx, by] = to(x, y + 30);
      hugs += ((mothers && mothers.age < catches ? 1 : 0) - hugs) * Math.min(1, seconds * (mothers && mothers.age < catches ? 13 : 9));
      if (!calm && hugs > 0.01) { const close = 1 + 0.17 * hugs, hx = Math.max(view.left + 60, Math.min(view.left + field * view.scale - 60, bx)); pen.translate(hx, view.high); pen.scale(close, close); pen.translate(-hx, -view.high); }
      punch = Math.max(-0.2, punch) + (punch < 0 ? seconds : 0);
      if (punch >= 0 && punch < 1 && burst) punch = Math.min(1, punch + seconds / 0.55);
      if (!calm && punch > 0 && punch < 1) { const close = 1 + 0.07 * Math.sin(Math.min(1, punch * 1.15) * Math.PI) ** 1.5; pen.translate(bx, by); pen.scale(close, close); pen.translate(-bx, -by); }
      gilds.x = x; gilds.y = y + 30; gilds.much += ((run.soar > 0 && !run.ended ? 1 : 0) - gilds.much) * Math.min(1, seconds * (run.soar > 0 ? 22 : 5));
      for (const each of later) each.at -= seconds;
      for (const each of later.filter((one) => one.at <= 0)) each.does();
      later = later.filter((each) => each.at > 0);
      wind(run, seconds);
      flags(run, plays.flags ?? []);
      const tick = run.tick - 1 + part;
      // Where the good edge is, on what the bird will come down on as it is steered now.
      const lands = vy < 350 && !run.ended && (run.level > 0 || run.landings > 9) ? ahead(run) : null;
      const nearest = lands && !lands.tipped && lands.kind !== CLOUD && lands.kind !== DRUMS ? lands : null;
      if (nearest) move(nearest.id);
      signs += ((plays.signs ? 1 : 0) - signs) * Math.min(1, seconds * 6);
      const shown = { marks: plays.marks, links: run.links, nearest: nearest?.id, veil: plays.veil ?? 1 };
      along(run, seconds, plays, vy < -200 && y < run.ground / 100 + 95 && !run.ended);
      if (!plays.clear) garland(run);
      for (const each of run.footings) footing(run, each, plays.frozen ? run.tick : Math.max(0, tick), seconds, shown);
      pieces(seconds);
      rush(run, seconds);
if (run.soar > 0) crests = true;
      if (crests && run.soar === 0 && vy < 260) {
        crests = false;
        if (!run.ended && bird.flying) {
          // At its top it turns once round, and a thin ring of feathers goes out to all sides.
          bird.rolls(); sparks.gust(x, y + 34, 74); sparks.stars(x, y + 38, 6, 1.15);
          for (let one = 0; one < 18; one++) { const way = one / 18 * Math.PI * 2, far = 150 + (one % 3) * 45; sparks.add({ kind: "feather", x: x + Math.cos(way) * 26, y: y + 34 + Math.sin(way) * 7, vx: Math.cos(way) * far * 1.5, vy: Math.sin(way) * far * 0.35 + 30, slow: 2.2, pull: -46, sways: 2 + one % 3, size: 6 + (one % 4) * 2.4, lasts: 1.2 + (one % 5) * 0.16, turn: -way, spin: (one % 2 ? 1 : -1) * 1.3, color: "#ffc83a", edge: "#8a5208" }); }
        }
      }
      soared = run.soar > 0;
      ribbons(run, x, y, seconds);
      if (gilds.much > 0.02) {
        // The whole neighbourhood is warm with it.
        const [gx, gy] = to(x, y + 30), far = field * 0.72 * view.scale;
        pen.globalCompositeOperation = rimmed() ? "lighter" : "overlay"; pen.globalAlpha = gilds.much * (rimmed() ? 0.2 : 0.5); pen.drawImage(light("255,176,64"), gx - far, gy - far, far * 2, far * 2); pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over";
      }
      if (!view.wideField) wings(seconds);
      sparks.draw(pen, { to, scale: view.scale, seconds });
      const holds = Boolean(mothers);
      if (holds) { if (!plays.clear) mist(run, danger); mother(seconds); }
      if (!plays.nobird) {
        const how = { run, y, vy, to, scale: view.scale, sharp: view.sharp, seconds, dark: rimmed(), danger, light: sky.light, was: sky.was, over: sky.over, steer: plays.steer ?? 0, resting: plays.resting };
        bird.links(run.links);
        bird.draw(pen, { sink: sinks(), ...how, reaches: lands !== null && y - lands.y / 100 < 40, x });
        // What it clings to is before it where that is small, or no one would see it.
        if (bird.clings && run.happenedOn && run.happenedOn.wide < 5200) footing(run, run.happenedOn, plays.frozen ? run.tick : Math.max(0, tick), 0, { ...shown, nearest: undefined });
          // What shines in the sky warms what is before it.
        // Half over one side, half in at the other.
        if (x < 34 || x > field - 34) bird.draw(pen, { ...how, seconds: 0, x: x < 34 ? x + field : x - field, still: false });
      }
      if (sky.glows.length) { pen.globalCompositeOperation = "lighter"; for (const [gx, gy, far, much] of sky.glows) { const beat = much * (0.44 + 0.07 * Math.sin(time * 2.6)); pen.globalAlpha = beat; pen.drawImage(light("255,160,70"), gx - far, gy - far, far * 2, far * 2); } pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over"; }
      passBy(seconds);
      if (!plays.clear && !holds) mist(run, danger);
      if (!holds) mother(seconds);
      party(seconds);
      near(run, seconds);
      if (vignette > 0) {
        vignette = Math.max(0, vignette - seconds * 2.3);
        const deep = rimmed() ? "14,12,46" : sky.now?.light === "evening" ? "104,26,96" : "16,84,110";
        const far = Math.max(field * view.scale, view.high) * 0.62, [vx, vyy] = to(x, y + 30), shade = pen.createRadialGradient(vx, vyy, far * 0.12, vx, vyy, far);
        shade.addColorStop(0, `rgba(${deep},0)`); shade.addColorStop(1, `rgba(${deep},${(rimmed() ? 0.4 : 0.62) * Math.sin(vignette * Math.PI) ** 0.7})`);
        pen.fillStyle = shade; pen.fillRect(view.left - 20, -20, field * view.scale + 40, view.high + 40);
      }
      if (flash > 0) { flash = Math.max(0, flash - seconds * 2.2); pen.globalCompositeOperation = rimmed() ? "lighter" : "source-over"; pen.globalAlpha = flash; const [fx, fy] = to(x, y + 20), size = 520 * view.scale; pen.drawImage(light("255,214,120"), fx - size / 2, fy - size / 2, size, size); pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over"; }
      pen.restore();
      if (plays.clear) opening(seconds);
      if (rains > 0) rain(seconds);
      ruled = view.side > 150 && !plays.clear && !run.ended;
      margins();
      if (view.wideField && gilds.much > 0.03) shines(seconds);
      if (view.side > 150 && !plays.clear && !run.ended) ruler(run, plays);
      if (!isBusy()) bird.readies();
      if (moves.size > 90) for (const [id, one] of moves) if (one.hit > 3) moves.delete(id);
      return { begun, danger, x, y };
    },
    /** Takes how long a frame took to draw; where it is long, fewer dots and fewer sparks. */
    took(ms, gap) {
      frames++; slow += (ms - slow) * 0.05; if (gap < 100) gaps += (gap - gaps) * 0.04;
      if (frames > 100 && (slow > 11 || gaps > 21) && sharpest > 1.25) { sharpest = Math.max(1.25, Math.min(sharpest, devicePixelRatio || 1) - 0.5); sparks.fewer(0.6); frames = 0; slow = 0; gaps = 16; fit(); }
    },
  };
}
