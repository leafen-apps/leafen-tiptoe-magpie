// The skies one after another, from the village up: far pictures, the scenery
// between, clouds that drift and what passes by once in each.
import { baked, light, load, picture } from "./pictures.js";

// The light of each place: its air's color over all that is in it, and the side and
// color of what shines there.
const lights = {
  morning: { id: "morning", tint: "#fffaf0", lit: "#fffbe6", shade: "#3b6f8f", dim: 0.16, x: -0.7, y: -0.7, around: 0.32, into: 0.26 },
  noon: { id: "noon", tint: "#eef7ff", lit: "#ffffff", shade: "#2c62b8", dim: 0.2, x: 0.7, y: -0.7, around: 0.3, into: 0.3 },
  evening: { id: "evening", tint: "#f6d3e0", lit: "#ffd98a", shade: "#6a3f8f", dim: 0.5, x: 0, y: 1, thick: 3, around: 0.14, into: 0.62 },
  dawn: { id: "dawn", tint: "#c3bdf0", lit: "#ffc9ae", shade: "#2b2470", dim: 0.42, x: 0, y: 1, thick: 3, around: 0.25, into: 0.5 },
  night: { id: "night", tint: "#b3c0ee", lit: "#d4e8ff", shade: "#0d1a55", dim: 0.3, x: -0.5, y: -0.85, thick: 2.4, around: 0.28, into: 0.34 },
  river: { id: "river", tint: "#ccc0f4", lit: "#ffeaf8", shade: "#241a66", dim: 0.32, x: 0.6, y: -0.8, thick: 2.4, around: 0.32, into: 0.34 },
  moon: { id: "moon", tint: "#c6c4ec", lit: "#fff3bd", shade: "#2a2670", dim: 0.42, x: 0, y: 1, thick: 3, around: 0.3, into: 0.45 },
};
// Footings take less of the air's color, so that they stand out from it.
const airy = { morning: "#fffdf6", noon: "#f4faff", evening: "#fff0ee", dawn: "#dad3fb", night: "#c9d5fa", river: "#e6defc", moon: "#e8e4fd" };
const under = Object.fromEntries(Object.entries(lights).map(([key, each]) => [key, { ...each, id: `${key} footing`, tint: airy[key], dim: (each.dim ?? 0) * 0.55, shade: key === "evening" ? "#c04a86" : each.shade }]));

// The colors its clouds take, and how thickly they stand.
const hazes = { village: "#a5e4ea", hills: "#7fcdf2", clouds: "#4fabf4", sunset: "#e58cc0", dawn: "#6c60c0", stars: "#34489f", river: "#4a3c9c", moon: "#5b55b2", night: "#2c4a9c" };
const airs = { village: "#ffffff", hills: "#ffffff", clouds: "#f4fbff", sunset: "#ffc2b6", dawn: "#8f86d6", stars: "#6474c4", river: "#8b78cf", moon: "#a698dc", night: "#5868b6" };

// Where each begins, in metres; the footing it is made of; the scenery at its foot.
const day = [
  { key: "village", light: "morning", layer: "far-trees", at: 0, far: "sky-1", step: "step-branch", bank: "bank-roofs", passes: "leaves", ink: "#2c4a52" },
  { key: "hills", light: "morning", layer: "far-hills", at: 200, far: "sky-2", step: "step-straw", bank: "bank-hills", passes: "kite", ink: "#24505e" },
  { key: "clouds", light: "noon", layer: "far-peaks", at: 450, far: "sky-3", step: "step-cloud", bank: "bank-clouds", rim: "#3f78c4", passes: "rays", sight: "whale", stone: "stone-frost", ink: "#234a6b" },
  { key: "sunset", light: "evening", layer: "far-dusk", at: 750, far: "sky-4", step: "step-dusk", bank: "bank-dusk", sight: "geese", stone: "stone-frost", ink: "#6b2f45" },
  { key: "stars", light: "night", layer: "far-night", at: 1040, far: "sky-5", step: "step-star", dark: true, passes: "falling", sight: "lanterns", stone: "stone-star" },
  { key: "river", light: "river", layer: "far-night", at: 1500, far: "sky-6", step: "step-star", dark: true, rim: "#33307e", passes: "falling", sight: "whale", stone: "stone-star" },
  { key: "moon", light: "moon", at: 2200, far: "sky-7", step: "step-moon", dark: true, rim: "#4a4a9c", lights: "120,255,214", passes: "falling", sight: "rabbit", stone: "stone-star" },
];
const night = day.map((each) => ({ ...each }));
Object.assign(night[0], { light: "night", air: "night", far: "sky-1-night", dark: true, sight: "lanterns" });
Object.assign(night[1], { light: "night", air: "night", layer: "far-night", far: "sky-2-night", dark: true });
Object.assign(night[2], { light: "night", air: "night", layer: "far-night", far: "sky-3-night", dark: true, step: "step-star", rim: undefined });
Object.assign(night[3], { light: "dawn", layer: "far-dusk", key: "dawn", tint: "rgba(58,44,150,.55)", dark: true });
// Past the moon the two highest take turns, each time in another light.
const beyond = ["200,130,255", "255,206,120", "120,220,255", "120,255,214"];

export function skyAt(metres, dark) {
  const all = dark ? night : day;
  if (metres >= 3200) {
    const turn = Math.floor((metres - 3200) / 1000), base = all[turn % 2 === 0 ? 5 : 6];
    return { ...base, key: turn % 2 === 0 ? "river" : "moon", id: `beyond ${turn}`, at: 3200 + turn * 1000, to: 4200 + turn * 1000, lights: beyond[turn % beyond.length] };
  }
  const index = all.findLastIndex((each) => metres >= each.at);
  return { ...all[index], id: all[index].key, to: all[index + 1]?.at ?? 3200 };
}

export const lightAt = (metres, dark) => under[skyAt(metres, dark).light];

let beam = null;
/** A shaft of light, drawn once: soft at its sides, wider and paler the lower it comes. */
export function shaft() {
  if (beam) return beam;
  beam = document.createElement("canvas"); beam.width = 96; beam.height = 256;
  const pen = beam.getContext("2d");
  for (let row = 0; row < 256; row++) {
    const part = row / 255, half = 14 + part * 34, line = pen.createLinearGradient(48 - half, 0, 48 + half, 0), much = 0.62 * (1 - part) ** 1.1 * Math.min(1, part * 12);
    line.addColorStop(0, "rgba(255,246,208,0)"); line.addColorStop(0.35, `rgba(255,246,208,${much * 0.7})`); line.addColorStop(0.55, `rgba(255,250,226,${much})`); line.addColorStop(1, "rgba(255,246,208,0)");
    pen.fillStyle = line; pen.fillRect(0, row, 96, 1);
  }
  return beam;
}

export function openSky() {
  let now = null, before = null, part = 1, time = 0, dark = null, calm = false;
  const puffs = Array.from({ length: 8 }, (_, index) => ({
    x: (index * 0.618) % 1, y: (index * 0.37) % 1, deep: 0.14 + (index % 3) * 0.13, size: 0.55 + (index * 0.29) % 0.7, kind: index % 4, speed: 3 + (index % 4) * 1.7,
  }));
  const stars = Array.from({ length: 70 }, (_, index) => ({ x: (index * 0.7548) % 1, y: (index * 0.5698) % 1, size: 0.6 + (index * 0.31) % 1.3, beat: 1.2 + (index * 0.47) % 2.6, at: index * 1.7 }));
  let passing = null, passed = new Set(), shown = new Set();

  // Between two skies lies a bank of clouds that it breaks through: the new sky
  // is above it and the old one below, and no color ever shines through another.
  function bank(pen, sky, wide, high, at) {
    const tones = { morning: ["#ffffff", "#e6f4f2"], noon: ["#ffffff", "#dcefff"], evening: ["#ffe3c4", "#ffb9a6"], dawn: ["#d6c4ee", "#a493d6"], night: ["#7f8fd0", "#5a69b2"], river: ["#a08fdc", "#7a68bf"], moon: ["#b9afe2", "#8f84c8"] }[sky.light];
    const thick = high * 0.2, body = pen.createLinearGradient(0, at - thick * 0.62, 0, at + thick * 0.75);
    body.addColorStop(0, `${tones[0]}00`); body.addColorStop(0.3, tones[0]); body.addColorStop(0.62, tones[1]); body.addColorStop(1, `${tones[1]}00`);
    pen.fillStyle = body; pen.fillRect(0, at - thick * 0.62, wide, thick * 1.37);
    const big = Math.max(190, Math.min(wide * 0.62, 330)), many = Math.ceil(wide / (big * 0.44)) + 2;
    for (const [row, low, size, tone] of [[0, -0.34, 0.95, tones[0]], [1, 0.42, 1.15, tones[1]], [2, 0.06, 1.05, tones[0]]]) {
      for (let one = 0; one < many; one++) {
        const kind = [1, 4, 3][(one + row) % 3], across = big * size * (0.92 + 0.16 * ((one * 7 + row * 3) % 5) / 4), made = baked(`cloud-${kind}`, Math.round(big * size * density / 24) * 24, { light: { id: `bank ${sky.light} ${row}`, tint: tone } });
        if (!made) continue;
        const tall = across * made.height / made.width, x = (one - 0.9) * big * 0.44 + (row % 2) * big * 0.2 + Math.sin(time * 0.7 + one + row) * 7 + (row - 1) * time * 5 % big;
        pen.drawImage(made, x, at + low * thick - tall * 0.5 + ((one * 5 + row) % 4) * thick * 0.07, across, tall);
      }
    }
  }

  function far(pen, sky, metres, wide, high, alpha) {
    const image = picture(sky.far);
    pen.globalAlpha = alpha;
    if (image) {
      const size = Math.max(wide / image.naturalWidth, high * 1.32 / image.naturalHeight);
      const tall = image.naturalHeight * size, broad = image.naturalWidth * size, up = Math.min(1, Math.max(0, (metres - sky.at) / (sky.to - sky.at)));
      const room = Math.min(tall - high, high * 0.75);
      pen.drawImage(image, (wide - broad) / 2, high - tall + room * up, broad, tall);
      if (sky.key === "village") smoke(pen, (wide - broad) / 2 + broad * 0.633, high - tall + room * up + tall * 0.869, broad * 0.017);
    } else {
      const wash = pen.createLinearGradient(0, 0, 0, high);
      wash.addColorStop(0, sky.dark ? "#141b45" : "#7cc7e8");
      wash.addColorStop(1, sky.dark ? "#2b3a78" : "#fdf0d5");
      pen.fillStyle = wash;
      pen.fillRect(0, 0, wide, high);
    }
    if (sky.deep) { pen.fillStyle = sky.deep; pen.globalAlpha = alpha; pen.fillRect(0, 0, wide, high); }
    if (sky.tint) { pen.globalCompositeOperation = "multiply"; pen.fillStyle = sky.tint; pen.fillRect(0, 0, wide, high); pen.globalCompositeOperation = "source-over"; }
    pen.globalAlpha = 1;
  }

  function shine(pen, sky, wide, high, alpha) {
    if (sky.dark) {
      for (const each of stars) {
        const bright = 0.35 + 0.65 * Math.max(0, Math.sin(time / each.beat + each.at)) ** 3;
        pen.globalAlpha = alpha * bright * 0.8;
        pen.drawImage(light("255,246,214"), each.x * wide - each.size * 4, each.y * high * 0.8 - each.size * 4, each.size * 8, each.size * 8);
      }
    }
    if (sky.lights) {
      // Northern lights: a few soft curtains that sway.
      pen.globalCompositeOperation = "lighter";
      for (let curtain = 0; curtain < 3; curtain++) {
        for (let at = 0; at < 14; at++) {
          const x = (at / 13) * wide * 1.1 - wide * 0.05, wave = Math.sin(at * 0.55 + time * 0.22 + curtain * 2.1) + 0.5 * Math.sin(at * 1.3 - time * 0.31 + curtain);
          const y = high * (0.12 + curtain * 0.12) + wave * high * 0.05, tall = high * (0.32 + 0.08 * Math.sin(at * 0.9 + time * 0.4 + curtain * 1.4));
          pen.globalAlpha = alpha * (0.13 + 0.05 * Math.sin(at * 1.7 + time * 0.6));
          pen.drawImage(light(sky.lights), x - wide * 0.09, y - tall * 0.5, wide * 0.18, tall);
        }
      }
      pen.globalCompositeOperation = "source-over";
    }
    pen.globalAlpha = 1;
  }

  // Smoke curls up from a hearth, thinner the higher it is.
  function smoke(pen, x, y, size) {
    for (let at = 0; at < 9; at++) {
      const part = ((time * 0.11 + at / 9) % 1), up = part * size * 6.5, big = size * (0.35 + part * 1.25);
      pen.globalAlpha = Math.sin(part * Math.PI) ** 0.8 * (now?.dark ? 0.3 : 0.62);
      pen.drawImage(light("255,250,240"), x + Math.sin(part * 5.2 - time * 1.1) * size * (0.2 + part * 1.1) + part * size * 1.3 - big, y - up - big, big * 2, big * 2);
    }
  }
  // At night the paper windows glow, and what is near them with them.
  function windows(pen, x, y, across, tall, alpha) {
    pen.globalCompositeOperation = "lighter";
    for (const [at, [wx, wy, big]] of [[0.315, 0.8, 0.8], [0.525, 0.775, 1.25], [0.75, 0.81, 1], [0.845, 0.795, 0.8], [0.922, 0.79, 0.9]].entries()) {
      const beat = 0.86 + 0.1 * Math.sin(time * (0.9 + at * 0.23) + at * 2) + 0.04 * Math.sin(time * 7.3 + at * 5);
      for (const [wide, much] of [[0.055, 0.85], [0.2, 0.3]]) { const size = across * wide * big; pen.globalAlpha = alpha * much * beat; pen.drawImage(light("255,176,74"), x + across * wx - size, y + tall * wy - size * 0.8, size * 2, size * 1.6); }
    }
    pen.globalCompositeOperation = "source-over";
  }

  // Far off between the sky and the clouds: one great thing to each sky, that sinks slowly.
  function layer(pen, sky, metres, wide, high, scale, alpha) {
    if (!sky.layer) return;
    const part = (metres - sky.at) / Math.min(700, sky.to - sky.at), broad = Math.min(wide * 1.4, sky.key === "village" ? 860 : 1500), sharp = Math.min(density, 1.5);
    // The farther of the two is smaller, paler and slower.
    for (const [size, from, way, much, flip, name = sky.layer] of sky.key === "village" ? [[0.62, 0.61, 1.1, 0.9, 1, "far-trees"], [0.72, -0.1, 0.8, 0.85, 1, "far-pavilion"], [0.6, -0.72, 0.8, 0.85, -1, "far-poles"]] : [[0.8, 0.02, 0.34, 0.5, -1], [1, -0.22, 0.72, 0.9, 1], [1, -0.98, 0.72, 0.9, -1]]) {
      const made = baked(name, broad * sharp, sky.dark && name !== "far-night" ? { light: { id: `far ${sky.key}`, tint: airs[sky.air ?? sky.key] } } : {});
      if (!made) continue;
      const tall = broad * made.height / made.width, y = high * (from + part * way);
      if (y > high || y < -tall) continue;
      pen.save(); pen.globalAlpha = alpha * much * (sky.key === "river" ? 0.4 : sky.dark ? 0.7 : 0.8); pen.translate(wide / 2 + Math.sin(time * 0.05 + from * 9) * 7, y); pen.scale(size * flip, size);
      pen.drawImage(made, -broad / 2, 0, broad, tall); pen.restore();
    }
  }

  // Every three hundred metres something great stands far behind the way, and sinks slowly.
  const greats = [["great-kite", 330], ["great-peak", 560], ["great-boat", 860], ["great-mill", 1180], ["great-boat", 1480], ["great-gate", 1800], ["great-mill", 2100], ["great-peak", 2450], ["great-gate", 2800], ["great-boat", 3100]];
  const stands = (metres) => greats.some(([, at]) => metres > at - 190 && metres < at + 120);
  function great(pen, sky, metres, wide, high, alpha) {
    const turn = metres > 3260 ? Math.floor((metres - 3260) / 1200) * 1200 + 1200 : 0;
    for (const [name, at] of turn ? greats.slice(4).map(([one, height]) => [one, height + turn]) : greats) {
      const part = (metres - at + 160) / 330;
      if (part < 0 || part > 1) { if (part > -1.2 && part < 0) load(name); continue; }
      const kite = name === "great-kite", broad = kite ? Math.min(wide * 0.36, 240) : Math.min(wide * 0.8, 620), sharp = Math.min(density, 1.5), made = baked(name, broad * sharp, { light: { id: `great ${sky.air ?? sky.key}`, tint: "#ffffff", wash: [hazes[sky.air ?? sky.key], kite ? 0.3 : 0.55] } });
      if (!made) continue;
      const tall = broad * made.height / made.width, side = at % 7 % 2 ? 1 : -1, aside = wide > high ? wide * 0.35 : Math.min(wide * 0.14, 90);
      pen.globalAlpha = alpha * Math.min(1, (1 - part) * 7);
if (kite) {
        // It pulls at its string and rocks.
        const kx = wide / 2 + (wide > high ? wide * 0.34 : Math.min(wide * 0.2, 130)), ky = -tall * 0.6 + part * (high * 0.95 + tall * 0.4) + Math.sin(time * 1.57) * 9;
        pen.strokeStyle = "rgba(255,255,255,.75)"; pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(kx, ky); pen.quadraticCurveTo(kx - 60, ky + high * 0.4, kx - 150, high * 1.1); pen.stroke();
        pen.save(); pen.translate(kx, ky); pen.rotate(Math.sin(time * 1.57 + 0.6) * 0.09); pen.drawImage(made, -broad / 2, -tall / 2, broad, tall); pen.restore();
        continue;
      }
      const gx = wide / 2 + side * aside - broad / 2 + (name === "great-boat" ? (part - 0.5) * wide * 0.35 : 0), gy = -tall * 0.9 + part * (high * 0.95 + tall * 0.4) + Math.sin(time * 0.6) * 4;
      if (name === "great-boat") { pen.save(); pen.translate(gx + broad / 2, gy + tall * 0.8); pen.rotate(Math.sin(time * 1.05) * 0.03); pen.drawImage(made, -broad / 2, -tall * 0.8, broad, tall); pen.restore(); } else pen.drawImage(made, gx, gy, broad, tall);
      if (name === "great-peak") for (const [kind, dx, dy, size] of [[4, -0.42, 0.66, 0.62], [1, 0.02, 0.7, 0.7], [3, -0.2, 0.82, 0.8]]) {
        const heap = baked(`cloud-${kind}`, broad * size * sharp, { light: { id: `foot ${sky.air ?? sky.key}`, tint: airs[sky.air ?? sky.key], wash: [hazes[sky.air ?? sky.key], 0.16] } });
        if (heap) { const long = broad * size * (1 + 0.012 * Math.sin(time * 0.4 + kind)); pen.drawImage(heap, wide / 2 + side * aside + dx * broad, -tall * 0.9 + part * (high * 0.95 + tall * 0.4) + tall * dy, long, long * heap.height / heap.width); }
      }
      if (name === "great-mill") for (let at = 0; at < 9; at++) {
        const own = (time * 0.32 + at / 9) % 1, mx = wide / 2 + side * aside + broad * (0.24 + 0.09 * own + 0.02 * Math.sin(at * 9)), my = -tall * 0.9 + part * (high * 0.95 + tall * 0.4) + tall * (0.22 + 0.5 * own * own);
        const keep = pen.globalAlpha; pen.globalAlpha = keep * Math.sin(own * Math.PI); pen.drawImage(light("255,236,170"), mx - 7, my - 7, 14, 14); pen.globalAlpha = keep;
      }
      if (name === "great-boat" || name === "great-mill") { pen.globalCompositeOperation = "lighter"; pen.globalAlpha *= 0.16 + 0.05 * Math.sin(time * 1.7); pen.drawImage(light(name === "great-boat" ? "255,184,92" : "220,226,255"), wide / 2 + side * aside - broad * 0.5, -tall * 0.9 + part * (high * 0.95 + tall * 0.4), broad, tall); pen.globalCompositeOperation = "source-over"; }
    }
    pen.globalAlpha = 1;
  }

  // Star dust drifts along the river of light, in two layers.
  const dust = Array.from({ length: 46 }, (_, index) => ({ along: (index * 0.618) % 1, off: ((index * 0.37) % 1 - 0.5), slow: index % 2, size: 1.6 + (index * 0.29) % 2.4 }));
  function river(pen, sky, wide, high, alpha) {
    if (sky.key !== "river") return;
    for (const each of dust) {
      const part = (each.along + time * (each.slow ? 0.035 : 0.07)) % 1, x = wide * (-0.1 + part * 1.2) + each.off * wide * 0.22, y = high * (0.92 - part * 0.84) + each.off * high * 0.3 + Math.sin(time * 0.6 + each.along * 20) * 5;
      pen.globalAlpha = alpha * Math.sin(part * Math.PI) * (0.5 + 0.4 * Math.sin(time * 1.3 + each.along * 40)); pen.drawImage(light("255,246,226"), x - each.size * 3, y - each.size * 3, each.size * 6, each.size * 6);
    }
    pen.globalAlpha = 1;
  }

  // Over the kite hills someone always has a few in the air, a long way off.
  function kites(pen, wide, high, metres, sky, scale, alpha) {
    for (const [at, [tone, side, up, size]] of [["#f6a58c", 0.17, 0.2, 15], ["#8fb8ee", 0.8, 0.33, 12], ["#f7cf74", 0.62, 0.1, 10]].entries()) {
      const x = wide * side + Math.sin(time * 0.55 + at * 2) * 22, y = high * up + (metres - sky.at) * scale * 0.7 + Math.sin(time * 0.9 + at * 1.7) * 14, tilt = 0.35 + Math.sin(time * 0.9 + at) * 0.2;
      pen.globalAlpha = alpha * (sky.dark ? 0.5 : 0.75);
      pen.strokeStyle = "rgba(255,255,255,.6)"; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x - 30, y + high * 0.4, x - 120 + at * 90, high * 1.1); pen.stroke();
      pen.save(); pen.translate(x, y); pen.rotate(tilt);
      pen.strokeStyle = "#fff6e2"; pen.lineWidth = 2.6; pen.lineCap = "round"; pen.beginPath(); pen.moveTo(0, size * 1.2);
      for (let knot = 1; knot <= 12; knot++) pen.lineTo(Math.sin(time * 3.4 - knot * 0.6 + at) * (2 + knot * 0.7), size * 1.2 + knot * 6); pen.stroke();
      pen.fillStyle = tone; pen.beginPath(); pen.moveTo(0, -size * 1.3); pen.lineTo(size, 0); pen.lineTo(0, size * 1.3); pen.lineTo(-size, 0); pen.closePath(); pen.fill();
      pen.fillStyle = "rgba(255,255,255,.35)"; pen.beginPath(); pen.moveTo(0, -size * 1.3); pen.lineTo(-size, 0); pen.lineTo(0, 0); pen.closePath(); pen.fill();
      pen.restore();
    }
    pen.globalAlpha = 1;
  }

  function between(pen, sky, metres, wide, high, scale, alpha, push) {
    river(pen, sky, wide, high, alpha);
    layer(pen, sky, metres, wide, high, scale, alpha);
    if (sky.key === "hills") kites(pen, wide, high, metres, sky, scale, alpha);
    const air = { light: { id: `air ${sky.air ?? sky.key}`, tint: airs[sky.air ?? sky.key] } };
    for (const [index, each] of puffs.entries()) {
      const size = each.size * Math.min(wide * 0.62, 330), made = baked(`cloud-${index % 6 + 1}`, Math.round(size * density / 24) * 24, air);
      if (!made) continue;
      const swell = 1 + 0.018 * Math.sin(time * 0.24 + index * 1.9), across = size * swell, tall = across * made.height / made.width;
      let x = ((each.x + time * each.speed / 1400) % 1) * (wide + size * 2) - size;
      // One that soars parts them.
      if (push?.much > 0.01) x += Math.sign(x + across / 2 - push.x) * push.much * 60 * (0.6 + each.deep);
      const y = ((each.y + metres * 10 * scale * each.deep / (high * 1.6)) % 1) * high * 1.6 - high * 0.3;
      // Over the land they keep above the hills.
      const clear = sky.at < 400 && metres < sky.at + 160 ? Math.min(1, Math.max(0, (high * 0.6 - y) / (high * 0.1))) : 1;
      pen.globalAlpha = clear * alpha * (sky.key === "river" ? 0.22 : sky.dark ? 0.5 : sky.key === "sunset" ? 0.42 : 0.5 + each.deep * 0.45);
      pen.drawImage(made, x, y, across, tall);
    }
    pen.globalAlpha = 1;
    great(pen, sky, metres, wide, high, alpha);
    // The scenery stands at the foot of its sky and sinks a third as fast as the way.
    if (sky.bank) {
      const down = (metres - sky.at) * 10 * scale * 0.34, broad = Math.min(wide * 1.12, 1100);
      if (down < high * 0.5) {
        const made = baked(sky.bank, Math.max(broad, wide * 0.56) * density, { shade: sky.dark ? "rgba(26,34,92,.62)" : "" });
        if (made) {
          const across = made.width / density, tall = made.height / density;
          pen.globalAlpha = alpha * 1;
          for (let x = wide / 2 - across / 2 - (wide > across ? across * 0.94 : 0); x < wide; x += across * 0.94) { const top = high - tall * 0.92 + down; if (sky.bank === "bank-roofs") smoke(pen, x + across * 0.715, top + tall * 0.5, across * 0.05); pen.globalAlpha = alpha; pen.drawImage(made, x, top, across, tall); if (sky.bank === "bank-roofs" && sky.dark) windows(pen, x, top, across, tall, alpha); }
        }
      }
    }
    pen.globalAlpha = 1;
  }

  // Once in each sky, something to look at goes by.
  function pass(pen, wide, high, alpha) {
    if (!passing) return;
    const at = (time - passing.began) / passing.lasts;
    if (at > 1) { passing = null; return; }
    const seen = alpha * Math.min(1, at * 6, (1 - at) * 6);
    if (passing.what === "birds") {
      for (let index = 0; index < 7; index++) {
        const row = Math.ceil(index / 2) * (index % 2 ? 1 : -1), size = 26 - Math.abs(row) * 2.5;
        const x = (at * 1.5 - 0.25) * wide - Math.abs(row) * 30, y = high * (0.3 - at * 0.1) + row * 17 + Math.sin(time * 2 + index) * 3, flap = Math.sin(time * 9 + index * 0.9);
        pen.globalAlpha = seen * 0.8;
        pen.strokeStyle = now?.dark ? "#f4e9cf" : "#4a3550";
        pen.lineWidth = 2.6; pen.lineCap = pen.lineJoin = "round";
        pen.beginPath();
        pen.moveTo(x - size * 0.5, y - flap * size * 0.32);
        pen.quadraticCurveTo(x - size * 0.2, y - size * 0.16, x, y);
        pen.quadraticCurveTo(x + size * 0.2, y - size * 0.16, x + size * 0.5, y - flap * size * 0.32);
        pen.stroke();
      }
    } else if (passing.what === "falling") {
      for (let index = 0; index < 6; index++) {
        const own = at * 6 - index * 0.8;
        if (own < 0 || own > 1) continue;
        const x = wide * (0.95 - index * 0.13 - own * 0.45), y = high * (0.04 + (index % 3) * 0.08 + own * 0.3), tail = pen.createLinearGradient(x, y, x + 90, y - 60);
        tail.addColorStop(0, "rgba(255,248,220,.95)"); tail.addColorStop(1, "rgba(255,248,220,0)");
        pen.globalAlpha = seen * Math.sin(own * Math.PI);
        pen.strokeStyle = tail; pen.lineWidth = 2.4; pen.lineCap = "round";
        pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 90, y - 60); pen.stroke();
      }
    } else if (passing.what === "rays") {
      pen.globalCompositeOperation = "lighter";
      for (let index = 0; index < 5; index++) {
        pen.save();
        pen.translate(wide * (-0.05 + index * 0.17), -high * 0.1);
        pen.rotate(-0.42 - index * 0.09);
        const broad = wide * (0.16 + (index * 3 % 5) * 0.035);
        pen.globalAlpha = seen * (0.42 + 0.34 * Math.sin(time * 0.85 + index * 1.9));
        pen.drawImage(shaft(), -broad / 2, 0, broad, high * 1.3);
        pen.restore();
      }
      pen.globalCompositeOperation = "source-over";
    } else if (passing.what === "kite") {
      // Far off, two small kites on their strings, pale and without a line about them.
      for (const [side, tone, tail] of [[0, "#f6b7a0", "#fff1d8"], [1, "#a9c6ef", "#fff1d8"]]) {
        const x = wide * (0.16 + side * 0.6 + at * 0.12) + Math.sin(time * 0.9 + side * 2) * 14, y = high * (0.3 + side * 0.13 - at * 0.08) + Math.sin(time * 1.3 + side) * 12, size = 13 - side * 2;
        pen.globalAlpha = seen * 0.7;
        pen.strokeStyle = "rgba(255,255,255,.55)"; pen.lineWidth = 1;
        pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x - 40, y + high * 0.35, x - 110, high * 1.05); pen.stroke();
        pen.save(); pen.translate(x, y); pen.rotate(0.5 + Math.sin(time * 1.3 + side) * 0.18);
        pen.strokeStyle = tail; pen.lineWidth = 3; pen.lineCap = "round"; pen.beginPath(); pen.moveTo(0, size * 1.2);
        for (let knot = 1; knot <= 6; knot++) pen.lineTo(Math.sin(time * 5 + knot * 0.9) * 4, size * 1.2 + knot * 6);
        pen.stroke();
        pen.fillStyle = tone; pen.beginPath(); pen.moveTo(0, -size * 1.3); pen.lineTo(size, 0); pen.lineTo(0, size * 1.3); pen.lineTo(-size, 0); pen.closePath(); pen.fill();
        pen.fillStyle = "rgba(255,255,255,.4)"; pen.beginPath(); pen.moveTo(0, -size * 1.3); pen.lineTo(-size, 0); pen.lineTo(0, 0); pen.closePath(); pen.fill();
        pen.restore();
      }
    } else if (passing.what === "leaves") {
      for (let index = 0; index < 9; index++) {
        const x = ((index * 0.17 + at * (0.7 + index * 0.05)) % 1.1) * wide, y = high * ((index * 0.23 + at * 0.8) % 1);
        pen.save(); pen.translate(x, y); pen.rotate(time * (1 + index * 0.2)); pen.globalAlpha = seen * 0.7;
        pen.fillStyle = index % 3 ? "#e8843c" : "#8fb544";
        pen.beginPath(); pen.moveTo(-6, 0); pen.quadraticCurveTo(0, -5, 6, 0); pen.quadraticCurveTo(0, 5, -6, 0); pen.fill(); pen.restore();
      }
    }
    pen.globalAlpha = 1;
  }

  // Something drawn goes slowly by, far behind the way.
  let sight = null;
  function drift(pen, metres, wide, high, scale) {
    if (!sight) return;
    const at = (time - sight.began) / 15;
    if (at > 1) { sight = null; return; }
    if (at < 0) return;
    const across = Math.min(170, wide * (sight.what === "lanterns" ? 0.24 : 0.32)), made = baked(`sight-${sight.what}`, across * density, sight.what === "lanterns" ? {} : { light: { id: `sight ${now.air ?? now.key}`, tint: "#ffffff", wash: [hazes[now.air ?? now.key], now.dark ? 0.42 : 0.34] } });
    if (!made) return;
    const long = made.width / density, tall = made.height / density, way = sight.what === "geese" ? 1.3 : 0.32;
    const x = wide * (sight.what === "geese" ? -0.3 : 0.12) + at * way * wide, y = high * (sight.what === "lanterns" ? 0.42 - at * 0.2 : 0.16) + (metres - sight.from) * scale * 0.9 + Math.sin(time * 0.9) * 7;
    pen.save();
    pen.globalAlpha = 0.95 * Math.min(1, at * 9, (1 - at) * 9);
    pen.translate(x + long / 2, y + tall / 2);
    if (sight.what === "rabbit") { const puff = baked("cloud-4", long * 1.5 * density, { light: { id: "air moon", tint: airs.moon } }); if (puff) pen.drawImage(puff, -long * 0.75, tall * 0.2, long * 1.5, long * 1.5 * puff.height / puff.width); }
    pen.rotate(Math.sin(time * 0.8) * (sight.what === "rabbit" ? 0.015 : 0.05));
    pen.drawImage(made, -long / 2, -tall / 2, long, tall);
    pen.restore();
    if (sight.what === "lanterns") glows.push([x + long / 2, y + tall / 2, long * 1.5, Math.min(1, at * 9, (1 - at) * 9)]);
  }

  let glows = [];
  let density = 1;
  return {
    get now() { return now; },
    /** What shines in it, for the light to fall on what is before it: x, y, how far, how much. */
    get glows() { return glows; },
    /** The light it is in, the one it comes out of, and how far it is over. */
    lightOf(metres) { return lights[skyAt(metres, dark).light]; },
    get light() { return lights[now?.light]; }, get was() { return part < 1 && before ? lights[before.light] : null; }, get over() { return part * part * (3 - 2 * part); },
    calm(is) { calm = is; },
    /** Forgets the sky it was in: the next one drawn is there at once. */
    clear() { now = null; sight = null; },
    /** Draws the whole window's sky for a height; answers the sky when a new one begins. */
    draw(pen, { metres, wide, high, scale, seconds, night: isDark, sharp, push }) {
      density = sharp; glows = [];
      time += calm ? seconds * 0.35 : seconds;
      const here = skyAt(metres, isDark);
      let begun = null;
      if (!now || dark !== isDark || metres < now.at - 80) { now = here; before = null; part = 1; dark = isDark; passed = new Set([here.id]); shown = new Set(); passing = { what: here.passes, began: time + 2, lasts: 9 }; }
      else if (part >= 1 && here.id !== now.id && here.at > now.at) { before = now; now = here; part = 0; begun = here; if (passing) passing.lasts = Math.min(passing.lasts, Math.max(0.1, (time - passing.began) / 0.84)); }
      const next = skyAt(now.to + 1, isDark);
      if (metres > now.to - 140) { load(next.far); if (next.bank) load(next.bank); if (next.layer) load(next.layer); load(next.step); }
      if (begun || (!sight && !shown.has(now.id) && now.sight)) { shown.add(now.id); if (now.sight && !stands(metres + 40)) { load(`sight-${now.sight}`); sight = { what: now.sight, began: time + 2.2, from: metres + 40 }; } }
      if (part < 1) part = Math.min(1, part + seconds / 1.7);
      if (before && part < 1) {
        const eased = part * part * (3 - 2 * part), at = high * (-0.24 + eased * 1.5);
        const half = (sky, from, till) => { if (till <= from) return; pen.save(); pen.beginPath(); pen.rect(0, from, wide, till - from); pen.clip(); far(pen, sky, metres, wide, high, 1); shine(pen, sky, wide, high, 1); between(pen, sky, metres, wide, high, scale, 1, push); pen.restore(); };
        half(before, Math.max(0, at), high); half(now, 0, Math.min(high, at));
        if (passing && time >= passing.began) pass(pen, wide, high, 1);
        bank(pen, now, wide, high, at);
        drift(pen, metres, wide, high, scale);
        return begun;
      }
      far(pen, now, metres, wide, high, 1);
      shine(pen, now, wide, high, 1);
      between(pen, now, metres, wide, high, scale, 1, push);
      if (!passing && !passed.has(now.id) && metres > now.at + (now.to - now.at) * 0.35) { passed.add(now.id); passing = { what: now.passes, began: time, lasts: 8 }; }
      if (passing && time >= passing.began) pass(pen, wide, high, 1);
      drift(pen, metres, wide, high, scale);
      return begun;
    },
  };
}
