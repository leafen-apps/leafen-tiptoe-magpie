// Small things that fly off as something happens: stars, dust, leaves, feathers, drops, rings.
import { baked, light } from "./pictures.js";

export function openSparks({ most = 260 } = {}) {
  let all = [], few = 1, dark = false;
  const add = (each) => { if (all.length >= most * few) all.shift(); all.push({ age: 0, spin: 0, turn: 0, pull: 0, slow: 0, ...each }); };
  const any = (from, to) => from + Math.random() * (to - from);
  const ink = "#2b2a33";
  const draws = {
    star(pen, each, size) {
      pen.beginPath();
      for (let at = 0; at < 8; at++) { const far = at % 2 ? size * 0.36 : size, way = at * Math.PI / 4; pen.lineTo(Math.cos(way) * far, Math.sin(way) * far); }
      pen.closePath(); pen.fillStyle = each.color ?? "#ffd34d"; pen.fill();
      if (size > 4) { pen.lineWidth = 1.2; pen.strokeStyle = "rgba(122,74,18,.8)"; pen.stroke(); }
    },
    leaf(pen, each, size) {
      pen.beginPath(); pen.moveTo(-size, 0); pen.quadraticCurveTo(0, -size * 0.85, size, 0); pen.quadraticCurveTo(0, size * 0.85, -size, 0);
      pen.fillStyle = each.color ?? "#8fb544"; pen.fill(); pen.lineWidth = 1.1; pen.strokeStyle = ink; pen.stroke();
      pen.beginPath(); pen.moveTo(-size * 0.7, 0); pen.lineTo(size * 0.7, 0); pen.stroke();
    },
    straw(pen, each, size) { pen.beginPath(); pen.moveTo(-size, 0); pen.lineTo(size, 0); pen.lineCap = "round"; pen.lineWidth = 3; pen.strokeStyle = ink; pen.stroke(); pen.lineWidth = 1.7; pen.strokeStyle = "#e9b93e"; pen.stroke(); },
    // A lump of what the footing is made of, soft and without a line.
    lump(pen, each, size) { const made = baked(each.at % 2 ? "cloud-4" : "cloud-5", 72, { light: { id: `lump ${each.color ?? "#ffffff"}`, tint: each.color ?? "#ffffff" } }); if (made) pen.drawImage(made, -size * 1.5, -size * 1.5 * made.height / made.width, size * 3, size * 3 * made.height / made.width); },
    gust(pen, each, size) { const part = each.age / each.lasts, made = baked("stroke-ring", 200, { light: { id: `gust ${each.color ?? "#ffcf45"}`, tint: each.color ?? "#ffcf45" } }); if (!made) return; const wide = size * (0.5 + 1.7 * (1 - (1 - part) ** 2.6)); pen.globalAlpha *= 1 - part * 0.4; pen.drawImage(made, -wide, -wide * made.height / made.width, wide * 2, wide * 2 * made.height / made.width); },
    puff(pen, each, size) { pen.beginPath(); pen.arc(0, 0, size, 0, 7); pen.fillStyle = each.color ?? "#fffaf0"; pen.fill(); },
    drop(pen, each, size) { pen.beginPath(); pen.moveTo(0, -size * 1.5); pen.quadraticCurveTo(size, 0, 0, size); pen.quadraticCurveTo(-size, 0, 0, -size * 1.5); pen.fillStyle = "#5aa9ec"; pen.fill(); pen.lineWidth = 1; pen.strokeStyle = ink; pen.stroke(); },
    feather(pen, each, size) {
      pen.beginPath(); pen.moveTo(-size, 0); pen.bezierCurveTo(-size * 0.3, -size * 0.55, size * 0.7, -size * 0.5, size, 0); pen.bezierCurveTo(size * 0.7, size * 0.4, -size * 0.3, size * 0.45, -size, 0);
      pen.fillStyle = each.color ?? "#ffc83a"; pen.fill(); pen.lineWidth = 1.2; pen.strokeStyle = each.edge ?? "#7a4a12"; pen.stroke();
      pen.beginPath(); pen.moveTo(-size * 1.25, 0); pen.lineTo(size * 0.7, 0); pen.stroke();
    },
    glow(pen, each, size) { pen.globalCompositeOperation = dark ? "lighter" : "source-over"; pen.drawImage(light(each.color ?? "255,200,90"), -size, -size, size * 2, size * 2); pen.globalCompositeOperation = "source-over"; },
    ring(pen, each, size) { const part = each.age / each.lasts; pen.beginPath(); pen.ellipse(0, 0, size * (0.3 + 0.9 * (1 - (1 - part) ** 2.4)), size * (each.flat ?? 0.32) * (0.3 + 0.9 * (1 - (1 - part) ** 2.4)), 0, 0, 7); pen.lineWidth = (each.thick ?? 3) * (1 - part); pen.strokeStyle = each.color ?? "#fff6de"; pen.stroke(); },
  };
  return {
    get count() { return all.length; },
    /** On a dark sky light adds up; on a bright one it would only turn white. */
    dark(is) { dark = is; },
    clear() { all = []; },
    fewer(part) { few = part; },
    add,
    stars(x, y, many, big = 1, color) { for (let at = 0; at < many; at++) add({ kind: "star", x, y, vx: any(-70, 70) * big, vy: any(40, 190) * big, pull: -330, size: any(3, 6) * big, lasts: any(0.45, 0.8), spin: any(-7, 7), color }); add({ kind: "glow", x, y, vx: 0, vy: 0, size: 30 * big, lasts: 0.3 }); },
    lumps(x, y, many, color) { for (let at = 0; at < many; at++) { const side = at % 2 ? 1 : -1; add({ kind: "lump", at, x: x + side * any(6, 20), y: y - 1, vx: side * any(26, 95), vy: any(2, 24), slow: 3.6, size: any(7, 14), lasts: any(0.4, 0.75), color, shrinks: true }); } },
    /** What it lands on flies low to both sides. */
    low(kind, x, y, many, color) { for (let at = 0; at < many; at++) { const side = at % 2 ? 1 : -1; add({ kind, x: x + side * any(6, 24), y: y + 2, vx: side * any(40, 130), vy: any(20, 74), pull: -260, slow: 2.4, size: any(3.4, 6.4), lasts: any(0.5, 0.95), turn: any(0, 6), spin: any(-9, 9), color }); } },
    gust(x, y, size, color) { add({ kind: "gust", x, y, vx: 0, vy: 0, size, lasts: 0.5, color }); },
    dust(x, y, color) { for (const side of [-1, 1]) for (let at = 0; at < 3; at++) add({ kind: "puff", x: x + side * 8, y: y + 2, vx: side * any(30, 75), vy: any(4, 26), slow: 4, size: any(2.4, 4.6), lasts: any(0.25, 0.42), color, shrinks: true }); },
    bits(kind, x, y, many, color) { for (let at = 0; at < many; at++) add({ kind, x: x + any(-22, 22), y, vx: any(-50, 50), vy: any(10, 80), pull: -210, slow: 1.4, size: any(4, 7), lasts: any(0.7, 1.2), turn: any(0, 6), spin: any(-6, 6), color }); },
    feathers(x, y, many, { color, edge, big = 1, up = 60 } = {}) { for (let at = 0; at < many; at++) add({ kind: "feather", x: x + any(-20, 20) * big, y: y + any(-14, 16) * big, vx: any(-90, 90) * big, vy: any(up * 0.1, up * 1.7), pull: -90, slow: 2.1, size: any(6, 10) * Math.min(1.4, big), lasts: any(1, 1.9), turn: any(0, 6), spin: any(-3, 3), color, edge }); },
    /** Feathers of three sizes thrown out in a fan, most of them down and away. */
    burst(x, y, many, color, edge) { for (let at = 0; at < many; at++) { const way = -Math.PI / 2 + any(-1, 1) ** 3 * 1.5 + any(-0.75, 0.75), far = any(120, 430), big = [0.65, 1, 1.75][at % 7 === 0 ? 2 : at % 2]; add({ kind: "feather", x: x + Math.cos(way) * 18, y: y + Math.sin(way) * 14, vx: Math.cos(way) * far * 1.15, vy: Math.sin(way) * far * 0.75 + any(20, 90), slow: 3 - big * 0.5, pull: -58, sways: any(2, 5), size: 9 * big, lasts: any(1, 1.9), turn: -way, spin: any(-2.4, 2.4), color, edge }); } },
    drops(x, y, many) { for (let at = 0; at < many; at++) add({ kind: "drop", x: x + any(-22, 22), y: y - any(4, 14), vx: any(-25, 25), vy: any(-60, 20), pull: -560, size: any(2.6, 4.2), lasts: any(0.5, 0.9) }); },
    ring(x, y, size, more = {}) { add({ kind: "ring", x, y, vx: 0, vy: 0, size, lasts: 0.45, ...more }); },
    draw(pen, { to, scale, seconds }) {
      for (const each of all) {
        each.age += seconds;
        const hold = Math.max(0, 1 - each.slow * seconds);
        each.vx *= hold; each.vy = each.vy * hold + each.pull * seconds;
        each.x += (each.vx + (each.sways ? Math.sin(each.age * each.sways + each.size) * 46 * Math.min(1, each.age * 2) : 0)) * seconds; each.y += each.vy * seconds; each.turn += each.spin * seconds;
        const left = 1 - each.age / each.lasts;
        if (left <= 0) continue;
        const [x, y] = to(each.x, each.y);
        pen.save(); pen.translate(x, y); pen.rotate(each.turn);
        pen.globalAlpha = each.shrinks ? Math.min(1, left * 2) * 0.85 : Math.min(1, left * 2.6);
        draws[each.kind](pen, each, each.size * scale * (each.shrinks ? 0.6 + left * 0.6 : each.kind === "glow" ? 1 + (1 - left) : 1));
        pen.restore();
      }
      all = all.filter((each) => each.age < each.lasts);
    },
  };
}
