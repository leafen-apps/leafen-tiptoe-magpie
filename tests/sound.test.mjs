// Listens to every sound in Chromium, by numbers:  node --test tests/sound.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const source = readFileSync(new URL("../ui/sound.js", import.meta.url), "utf8");
const kinds = [
  ["hop", { step: 1 }], ["hop", { step: 6 }], ["hop", { step: 11 }], ["tip", { link: 1 }], ["tip", { link: 2 }], ["soar"], ["cling"], ["leaf"], ["drum"],
  ["stomp"], ["bump"], ["caught"], ["relief"], ["sky"], ["bridge"], ["record"], ["fall"], ["card"], ["press"],
];
let browser, page;

before(async () => {
  browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  page = await browser.newPage();
  await page.evaluate(async (text) => {
    const { openSound } = await import(URL.createObjectURL(new Blob([text], { type: "text/javascript" })));
    window.openSound = openSound;
    const RATE = 48000;
    // Plays [seconds, name, detail] at their times and gives back what came out.
    window.render = async (plays, seconds) => {
      const ctx = new OfflineAudioContext(2, RATE * seconds, RATE);
      const go = ctx.resume.bind(ctx);
      ctx.resume = async () => {}; // the test alone moves this clock
      const sound = openSound({ make: () => ctx });
      sound.set(true);
      const times = new Map();
      for (const [at, ...what] of plays) times.set(at, [...(times.get(at) ?? []), what]);
      for (const [at, list] of times) {
        const all = () => list.forEach(([name, detail]) => sound.play(name, detail));
        if (at === 0) all();
        else ctx.suspend(at).then(() => { all(); go(); });
      }
      return ctx.startRendering();
    };
    // Weighs low and high as an ear does, before loudness is measured.
    const weigh = async (buffer) => {
      const ctx = new OfflineAudioContext(2, buffer.length, RATE);
      const from = new AudioBufferSourceNode(ctx, { buffer });
      const shelf = new BiquadFilterNode(ctx, { type: "highshelf", frequency: 1500, gain: 4 });
      const low = new BiquadFilterNode(ctx, { type: "highpass", frequency: 60, Q: 0.5 });
      from.connect(shelf).connect(low).connect(ctx.destination);
      from.start();
      return ctx.startRendering();
    };
    window.measure = async (buffer) => {
      const sides = [0, 1].map((side) => buffer.getChannelData(side));
      const ear = await weigh(buffer), heard = [0, 1].map((side) => ear.getChannelData(side));
      let peak = 0, bad = 0, last = 0, loudest = 0, late = 0;
      for (const data of sides) data.forEach((value, i) => {
        if (!Number.isFinite(value)) bad++;
        peak = Math.max(peak, Math.abs(value));
        if (Math.abs(value) > 0.001) last = Math.max(last, i / RATE);
        if (i > RATE * 3) late = Math.max(late, Math.abs(value));
      });
      const wide = RATE / 10;
      for (let from = 0; from + wide <= buffer.length; from += wide / 4) {
        let sum = 0;
        for (const data of heard) for (let i = from; i < from + wide; i++) sum += data[i] ** 2;
        loudest = Math.max(loudest, Math.sqrt(sum / wide / 2));
      }
      return { peak, bad, last, late, loudness: 20 * Math.log10(loudest) };
    };
  }, source);
});
after(() => browser?.close());

test("each sound is heard, stays soft and ends", async () => {
  const seen = [];
  for (const [name, detail] of kinds) {
    // A few takes: the sounds differ a little each time.
    for (let take = 0; take < 3; take++) {
      const got = await page.evaluate(async ([name, detail]) => measure(await render([[0, name, detail]], 4)), [name, detail]);
      const label = name + (detail ? JSON.stringify(detail) : "");
      if (!take) console.log(label.padEnd(16), `peak ${got.peak.toFixed(3)}  loudness ${got.loudness.toFixed(1)} dB  ends ${got.last.toFixed(2)} s`);
      assert.equal(got.bad, 0, `${label}: not a number`);
      assert.ok(got.peak > 0.01, `${label}: silent`);
      assert.ok(got.peak < 0.7, `${label}: peak ${got.peak}`);
      assert.ok(got.late < 0.0002, `${label}: still rings after 3 s, ${got.late}`);
      seen.push({ name, loudness: got.loudness });
    }
  }
  const mean = (name) => { const all = seen.filter((each) => each.name === name); return all.reduce((sum, each) => sum + each.loudness, 0) / all.length; };
  const each = [...new Set(seen.map((one) => one.name))].map((name) => [name, mean(name)]).sort((a, b) => a[1] - b[1]);
  const spread = each.at(-1)[1] - each[0][1];
  console.log(`spread ${spread.toFixed(1)} dB, from ${each[0][0]} to ${each.at(-1)[0]}`);
  assert.ok(spread < 13, `spread ${spread}`);
  assert.equal(each.at(-1)[0], "soar");
  assert.ok(each.findIndex(([name]) => name === "hop") < 5, "hop is among the quietest");
});

test("forty fast plays do not clip", async () => {
  for (const [label, gap, names] of [["all kinds", 0.05, kinds], ["soar only", 0.05, [["soar"]]], ["drums at once", 0, [["drum"]]]]) {
    const plays = Array.from({ length: 40 }, (_, i) => [Math.round(i * gap * 1000) / 1000, ...names[i % names.length]]);
    const got = await page.evaluate(async (plays) => measure(await render(plays, 6)), plays);
    console.log(label.padEnd(16), `peak ${got.peak.toFixed(3)}  loudness ${got.loudness.toFixed(1)} dB`);
    assert.equal(got.bad, 0);
    assert.ok(got.peak > 0.05 && got.peak < 0.7, `${label}: peak ${got.peak}`);
  }
});

test("hops climb the scale two octaves and come back", async () => {
  const pitches = await page.evaluate(async () => {
    const heard = [], real = OfflineAudioContext.prototype.createOscillator;
    for (let step = 1; step <= 21; step++) {
      const ctx = new OfflineAudioContext(2, 128, 48000), made = [];
      ctx.resume = async () => {};
      ctx.createOscillator = () => {
        const node = real.call(ctx), set = node.frequency.setValueAtTime.bind(node.frequency);
        node.frequency.setValueAtTime = (value, at) => { made.push(value); return set(value, at); };
        return node;
      };
      const sound = openSound({ make: () => ctx });
      sound.set(true);
      sound.play("hop", { step });
      heard.push(Math.round(12 * Math.log2(made[0] / 293.66)) + 0); // + 0 turns -0 into 0
    }
    return heard;
  });
  const up = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];
  assert.deepEqual(pitches, [...up, ...up.slice(0, -1).reverse()]);
});

test("nothing is made before it is turned on; it sleeps, wakes and tidies up", async () => {
  const got = await page.evaluate(async () => {
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const linked = new Set(), { connect, disconnect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (...to) { linked.add(this); return connect.apply(this, to); };
    AudioNode.prototype.disconnect = function (...to) { linked.delete(this); return disconnect.apply(this, to); };
    let made = 0, ctx;
    const sound = openSound({ make: () => { made++; return (ctx = new AudioContext()); } });
    const out = { offAtFirst: sound.on };
    sound.play("hop", { step: 1 });
    sound.hush();
    out.madeWhileOff = made;
    sound.set(true);
    const fixed = linked.size;
    sound.play("nothing");
    out.unknown = linked.size - fixed;
    for (let i = 0; i < 40; i++) { sound.play("press"); await wait(5); }
    sound.play("soar");
    out.running = ctx.state;
    sound.hush();
    await wait(1600);
    out.hushed = ctx.state;
    out.leftAfterHush = linked.size - fixed;
    sound.play("tip", { link: 1 });
    await wait(1600);
    out.woken = ctx.state;
    out.leftAfterEnd = linked.size - fixed;
    sound.set(false);
    sound.play("drum");
    out.playedWhileOff = linked.size - fixed;
    await wait(1400);
    out.off = [sound.on, ctx.state];
    sound.set(true);
    out.made = made;
    Object.assign(AudioNode.prototype, { connect, disconnect });
    await ctx.close();
    return out;
  });
  assert.deepEqual(got, {
    offAtFirst: false, madeWhileOff: 0, unknown: 0, running: "running", hushed: "suspended", leftAfterHush: 0,
    woken: "running", leftAfterEnd: 0, playedWhileOff: 0, off: [false, "suspended"], made: 1,
  });
});
