// The drawn pictures, and copies of them made ready at the size they show at.
const kept = new Map(), ready = new Map();

/** Begins to load a picture, once. Its promise is for the ones the first screen waits for. */
export function load(name) {
  if (!kept.has(name)) {
    const image = new Image(), entry = { image, done: false };
    entry.loaded = new Promise((done) => { image.onload = () => { entry.done = true; done(image); }; image.onerror = () => done(null); });
    image.src = `./art/${name}.webp`;
    kept.set(name, entry);
  }
  return kept.get(name).loaded;
}
export const picture = (name) => { load(name); const entry = kept.get(name); return entry.done ? entry.image : null; };

const sheet = (wide, high) => { const made = document.createElement("canvas"); made.width = Math.max(1, Math.ceil(wide)); made.height = Math.max(1, Math.ceil(high)); return made; };

/**
 * A picture drawn once at a size in the screen's own pixels, by itself or with
 * a light rim around it, so that it stays clear before a dark sky. The rim is
 * the picture's own shape, moved a little to every side.
 */
export function baked(name, wide, { rim = 0, color = "#fff3d6", shade = "", light: lit = null, stands = 0.02 } = {}) {
  const image = picture(name);
  if (!image) return null;
  const size = Math.max(4, Math.round(wide)), key = `${name} ${size} ${rim} ${rim ? color : ""} ${shade} ${lit?.id ?? ""}`;
  let made = ready.get(key);
  if (made) { made.used = ++clock; if (lit?.id !== "gilded") latest.set(name, made); return made; }
  // Not too many in one frame: till its turn comes, one of the same picture made before stands in for it.
  const other = latest.get(name);
  if (spent > 5 && other && Math.abs(other.width - 2 * other.edge - size) <= size * stands) return other;
  const began = performance.now();
  const high = size * image.naturalHeight / image.naturalWidth, edge = Math.ceil(rim + (lit?.lit ? 4 : 0)) + 1;
  made = sheet(size + 2 * edge, high + 2 * edge);
  made.edge = edge;
  const pen = made.getContext("2d");
  pen.imageSmoothingQuality = "high";
  if (rim > 0) {
    const shape = sheet(made.width, made.height), ink = shape.getContext("2d");
    ink.imageSmoothingQuality = "high";
    ink.drawImage(image, edge, edge, size, high);
    ink.globalCompositeOperation = "source-in";
    ink.fillStyle = color;
    ink.fillRect(0, 0, shape.width, shape.height);
    for (let turn = 0; turn < 16; turn++) pen.drawImage(shape, Math.cos(turn * Math.PI / 8) * rim, Math.sin(turn * Math.PI / 8) * rim);
  }
  if (lit) pen.drawImage(under(lit, image, made.width, made.height, edge, size, high), 0, 0); else pen.drawImage(image, edge, edge, size, high);
  if (shade) { pen.globalCompositeOperation = "source-atop"; pen.fillStyle = shade; pen.fillRect(0, 0, made.width, made.height); }
  made.used = ++clock;
  spent += performance.now() - began;
  if (lit?.id !== "gilded") latest.set(name, made);
  ready.set(key, made);
  if (ready.size > 260) for (const [old] of [...ready].sort((a, b) => a[1].used - b[1].used).slice(0, 80)) ready.delete(old);
  return made;
}
/**
 * A picture as the light of its place falls on it: the air's color over all of
 * it, shade on the far side, a bright edge outside its ink where the light
 * comes from, and a thin quiet one all around so that it stands clear.
 */
function under({ tint, lit, shade, x = 0, y = 0, strong = 0.9, thick = 2, around = 0.35, into = 0.3, dim = 0, wash }, image, wide, tall, edge, size, high) {
  const all = sheet(wide, tall), pen = all.getContext("2d"), dense = Math.min(2, globalThis.devicePixelRatio || 1);
  const shape = (color) => { const one = sheet(wide, tall), ink = one.getContext("2d"); ink.imageSmoothingQuality = "high"; ink.drawImage(image, edge, edge, size, high); ink.globalCompositeOperation = "source-in"; ink.fillStyle = color; ink.fillRect(0, 0, wide, tall); return one; };
  pen.imageSmoothingQuality = "high";
  pen.drawImage(image, edge, edge, size, high);
  if (tint) {
    pen.globalCompositeOperation = "multiply"; pen.fillStyle = tint; pen.fillRect(0, 0, wide, tall);
    pen.globalCompositeOperation = "destination-in"; pen.drawImage(image, edge, edge, size, high);
  }
  // Far off, the air itself lies over it.
  if (wash) { pen.globalCompositeOperation = "source-atop"; pen.globalAlpha = wash[1]; pen.fillStyle = wash[0]; pen.fillRect(0, 0, wide, tall); pen.globalAlpha = 1; }
  if (!lit) return all;
  const far = Math.min(edge - 1, thick * dense * Math.min(1, 0.55 + size / 260)), long = Math.hypot(x, y) || 1, dx = x / long, dy = y / long;
  if (shade) {
    // What the light doesn't reach: the picture less itself moved toward the shade.
    const dim = shape(shade), ink = dim.getContext("2d"), deep = Math.max(2, size * 0.09);
    ink.globalCompositeOperation = "destination-out"; ink.drawImage(image, edge + dx * deep, edge + dy * deep, size, high);
    pen.globalCompositeOperation = "source-atop"; pen.globalAlpha = 0.3; pen.drawImage(dim, 0, 0);
  }
  const bright = shape(lit);
  {
    // And into the picture from that side.
    const mx = wide / 2, my = tall / 2, half = (Math.abs(dx) * wide + Math.abs(dy) * tall) / 2, glow = pen.createLinearGradient(mx + dx * half, my + dy * half, mx - dx * half * 0.25, my - dy * half * 0.25);
    glow.addColorStop(0, lit); glow.addColorStop(1, `${lit}00`);
    if (dim && shade) { const dusk = pen.createLinearGradient(mx - dx * half, my - dy * half, mx + dx * half * 0.3, my + dy * half * 0.3); dusk.addColorStop(0, shade); dusk.addColorStop(1, `${shade}00`); pen.globalCompositeOperation = "source-atop"; pen.globalAlpha = dim; pen.fillStyle = dusk; pen.fillRect(0, 0, wide, tall); }
    pen.globalCompositeOperation = "source-atop"; pen.globalAlpha = into; pen.fillStyle = glow; pen.fillRect(0, 0, wide, tall);
  }
  pen.globalCompositeOperation = "destination-over";
  pen.globalAlpha = strong;
  for (const turn of [0, -0.5, 0.5, -0.95, 0.95]) { const cos = Math.cos(turn), sin = Math.sin(turn), much = far * (1 - Math.abs(turn) * 0.35); pen.drawImage(bright, (dx * cos - dy * sin) * much, (dx * sin + dy * cos) * much); }
  pen.globalAlpha = around;
  for (let turn = 0; turn < 8; turn++) pen.drawImage(bright, Math.cos(turn * Math.PI / 4) * dense * 0.9, Math.sin(turn * Math.PI / 4) * dense * 0.9);
  return all;
}
let clock = 0, spent = 0;
const latest = new Map();
/** A new frame, with time again to make pictures ready. */
export const newFrame = () => { spent = 0; };
export const isBusy = () => spent > 3;
export const forgetSizes = () => { ready.clear(); latest.clear(); };

/** A soft round light of one color, drawn once. */
const lights = new Map();
export function light(color) {
  let made = lights.get(color);
  if (!made) {
    made = sheet(128, 128);
    const pen = made.getContext("2d"), glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, `rgba(${color},1)`);
    glow.addColorStop(0.35, `rgba(${color},.45)`);
    glow.addColorStop(0.7, `rgba(${color},.12)`);
    glow.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 128, 128);
    lights.set(color, made);
  }
  return made;
}
