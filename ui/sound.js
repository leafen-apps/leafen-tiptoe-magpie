// Every sound is made here with Web Audio: no files. Off until set(true), which
// has to be called within a press, as browsers ask.

const MOST = 14; // voices at once; a voice is one struck, plucked or blown note
const TAIL = 0.9; // seconds the shared room rings

// sol la do re mi, with sol at D4. Degree 5 is sol again, an octave up.
const SCALE = [0, 2, 5, 7, 9];
const note = (degree) => 293.66 * 2 ** ((SCALE[((degree % 5) + 5) % 5] + 12 * Math.floor(degree / 5)) / 12);

// How loud each one is, set by measuring them: tests/sound.test.mjs.
const LEVEL = {
  hop: 0.13, tip: 0.12, soar: 0.14, cling: 0.39, leaf: 0.77, drum: 0.19, stomp: 0.44, bump: 0.34,
  caught: 0.2, relief: 0.26, sky: 0.18, bridge: 0.18, record: 0.085, fall: 0.075, card: 0.32, press: 0.46,
};

const between = (low, high) => low + Math.random() * (high - low);

// Up two octaves and back down, without playing either end twice.
function climb(step) {
  const place = Math.max(0, Math.floor(Number(step) || 1) - 1) % 20;
  return note(place <= 10 ? place : 20 - place);
}

export function openSound({ make = () => new AudioContext({ latencyHint: "interactive" }) } = {}) {
  let on = false, desk = null, sleep = 0, quiet = false;
  const voices = []; // oldest first

  function build() {
    const ctx = make();
    const bus = ctx.createGain(), room = ctx.createGain(), echo = ctx.createConvolver();
    const press = ctx.createDynamicsCompressor(), master = ctx.createGain(), ceiling = ctx.createWaveShaper();
    press.threshold.value = -16;
    press.knee.value = 12;
    press.ratio.value = 5;
    press.attack.value = 0.004;
    press.release.value = 0.2;
    ceiling.curve = softCeiling();
    echo.buffer = roomBuffer(ctx);
    bus.connect(press);
    room.connect(echo).connect(press);
    press.connect(master).connect(ceiling).connect(ctx.destination);
    return { ctx, bus, room, master, noise: noiseBuffer(ctx), strings: [note(0), note(5)].map((pitch) => ({ pitch, buffer: stringBuffer(ctx, pitch) })) };
  }

  function wake() {
    clearTimeout(sleep);
    const { ctx, master } = desk;
    if (quiet) {
      quiet = false;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(1, ctx.currentTime, 0.004);
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
  }

  function hush() {
    if (!desk || quiet) return;
    const { ctx, master } = desk;
    quiet = true;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    for (const each of [...voices]) each.leave(0.12);
    // Wait for the room to empty, or its tail would come back with the next sound.
    clearTimeout(sleep);
    sleep = setTimeout(() => ctx.suspend().catch(() => {}), (TAIL + 0.2) * 1000);
  }

  // One note: any number of short parts that sound, end and are taken apart together.
  function voice(level, wet = 0.15, pan = 0) {
    const { ctx, bus, room, noise, strings } = desk;
    while (voices.length >= MOST) voices[0].leave(0.03);
    const out = ctx.createGain(), side = ctx.createStereoPanner(), send = ctx.createGain();
    const nodes = [out, side, send], sources = [];
    let sounding = 0;
    out.gain.value = level;
    send.gain.value = wet;
    side.pan.value = pan;
    out.connect(side).connect(bus);
    out.connect(send).connect(room);

    const self = {
      asked: performance.now(),
      leave(over) {
        const now = ctx.currentTime;
        out.gain.setValueAtTime(level, now);
        out.gain.linearRampToValueAtTime(0, now + over);
        for (const each of sources) each.stop(now + over + 0.01);
        forget();
      },
      // An oscillator, sliding from pitch to `to`, swaying if asked.
      wave(at, pitch, peak, attack, decay, { type = "sine", to = pitch, hold = 0, over = attack + hold + decay, sway = 0, rate = 5 } = {}) {
        const source = ctx.createOscillator();
        source.type = type;
        slide(source.frequency, at, pitch, to, over);
        start(source, source, at, peak, attack, hold, decay);
        if (sway) {
          const slow = ctx.createOscillator(), depth = ctx.createGain();
          slow.frequency.value = rate;
          depth.gain.value = sway;
          slow.connect(depth).connect(source.detune);
          nodes.push(depth);
          run(slow, at, attack + hold + decay);
        }
        return self;
      },
      // Filtered noise, its filter sliding from pitch to `to`.
      air(at, pitch, peak, attack, decay, { type = "bandpass", q = 0.8, to = pitch, hold = 0, over = attack + hold + decay } = {}) {
        const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
        source.buffer = noise;
        source.loop = true;
        filter.type = type;
        filter.Q.value = q;
        slide(filter.frequency, at, pitch, to, over);
        source.connect(filter);
        nodes.push(filter);
        start(source, filter, at, peak, attack, hold, decay, Math.random() * 1.5);
        return self;
      },
      // A plucked string; `bend` is how far, in cents, the left hand pulls it.
      string(at, pitch, peak, decay, bend = 0) {
        const source = ctx.createBufferSource();
        const from = pitch >= strings[1].pitch * 0.99 ? strings[1] : strings[0];
        source.buffer = from.buffer;
        source.playbackRate.value = pitch / from.pitch;
        if (bend) {
          source.detune.setValueAtTime(0, at + 0.09);
          source.detune.linearRampToValueAtTime(bend, at + 0.2);
          source.detune.linearRampToValueAtTime(bend * 0.1, at + 0.34);
          source.detune.linearRampToValueAtTime(bend * 0.5, at + 0.46);
          source.detune.linearRampToValueAtTime(0, at + 0.6);
        }
        start(source, source, at, peak, 0.002, 0, decay);
        return self;
      },
    };

    function slide(param, at, from, to, over) {
      param.setValueAtTime(from, at);
      if (to !== from) param.exponentialRampToValueAtTime(to, at + over);
    }
    function start(source, last, at, peak, attack, hold, decay, offset) {
      const shape = ctx.createGain();
      shape.gain.value = 0;
      shape.gain.setValueAtTime(0, at);
      shape.gain.linearRampToValueAtTime(peak, at + attack);
      if (hold) shape.gain.setValueAtTime(peak, at + attack + hold);
      shape.gain.exponentialRampToValueAtTime(peak * 0.001, at + attack + hold + decay);
      last.connect(shape).connect(out);
      nodes.push(shape);
      run(source, at, attack + hold + decay, offset);
    }
    function run(source, at, length, offset) {
      nodes.push(source);
      sources.push(source);
      sounding++;
      source.onended = () => {
        if (--sounding) return;
        forget();
        for (const each of nodes) each.disconnect();
      };
      if (offset === undefined) source.start(at);
      else source.start(at, offset);
      source.stop(at + length);
    }
    function forget() {
      const place = voices.indexOf(self);
      if (place >= 0) voices.splice(place, 1);
    }
    voices.push(self);
    return self;
  }

  // What the sounds are built from.
  const wood = (level, at, pitch, bright = 1, wet = 0.14) => voice(level, wet, between(-0.08, 0.08))
    .wave(at, pitch, 1, 0.003, 0.42)
    .wave(at, pitch * 3.01, 0.16 * bright, 0.002, 0.09)
    .wave(at, pitch * 6.2, 0.05 * bright, 0.001, 0.035)
    .air(at, 1500, 0.12 * bright, 0.001, 0.018);
  const bell = (level, at, pitch, bright = 1, decay = 1) => voice(level, 0.3)
    .wave(at, pitch, 1, 0.003, decay)
    .wave(at, pitch * 2.004, 0.28 * bright, 0.002, decay * 0.6)
    .wave(at, pitch * 2.98, 0.14 * bright, 0.002, decay * 0.35)
    .wave(at, pitch * 5.1, 0.05 * bright, 0.001, 0.08);
  const pluck = (level, at, pitch, decay = 1, bend = 0) => voice(level, 0.25, between(-0.15, 0.15)).string(at, pitch, 1, decay, bend);
  const wings = (level, at, beats, gap) => {
    const each = voice(level, 0.12);
    for (let i = 0; i < beats; i++) {
      each.air(at + i * gap, 620 + (i % 2) * 260, 1 - (i / beats) * 0.6, gap * 0.35, gap * 0.9, { q: 0.7, to: 420 });
    }
    return each;
  };

  const sounds = {
    hop(at, level, { step }) {
      wood(level * between(0.86, 1.08), at, climb(step) * between(0.998, 1.002), between(0.55, 1.15));
    },
    tip(at, level, { link }) {
      if (link >= 2) bell(level, at, note(10), 1.4, 0.9);
      else bell(level, at, note(8), 0.8, 0.8);
    },
    soar(at, level) {
      [7, 9, 12].forEach((degree, i) => bell(level * [0.75, 0.6, 0.5][i], at + i * 0.012, note(degree), 1, 1.3));
      voice(level * 1.9, 0.25)
        .air(at + 0.04, 420, 1, 0.5, 0.75, { q: 0.9, to: 1300, over: 0.6, hold: 0.15 })
        .air(at + 0.3, 1500, 0.3, 0.3, 0.75, { q: 1.2, to: 700 });
      for (let i = 0; i < 8; i++) pluck(level * (0.7 + i * 0.08), at + 0.14 + i * 0.115, note(i + 2), 1.3);
    },
    cling(at, level) {
      const each = voice(level, 0.08);
      let when = at;
      for (let i = 0; i < 5; i++) {
        each.air(when, between(1300, 2400), between(0.6, 1), 0.004, 0.035, { q: 1 });
        when += between(0.022, 0.038);
      }
      each.wave(when + 0.02, 1250, 0.24, 0.012, 0.11, { to: 2100, over: 0.07 });
    },
    leaf(at, level) {
      const each = voice(level, 0.06);
      for (let i = 0; i < 11; i++) {
        each.air(at + 0.26 * (i / 11) ** 1.3 + between(0, 0.02), between(1900, 4200), between(0.4, 1) * (1 - i / 16), 0.002, between(0.012, 0.035), { q: 1.4 });
      }
    },
    drum(at, level) {
      voice(level, 0.2)
        .wave(at, 165, 1, 0.004, 0.6, { to: 98, over: 0.09 })
        .wave(at, 262, 0.4, 0.003, 0.24, { to: 196, over: 0.07 })
        .wave(at, 410, 0.12, 0.002, 0.1)
        .air(at, 900, 0.4, 0.002, 0.05, { type: "lowpass" });
    },
    stomp(at, level) {
      const each = voice(level, 0.2)
        .air(at, 900, 1, 0.012, 0.16, { type: "lowpass", to: 250 })
        .wave(at, 230, 0.7, 0.008, 0.16, { to: 120 });
      for (let i = 0; i < 4; i++) {
        const pitch = between(850, 1350);
        each.wave(at + 0.12 + i * 0.075 + between(0, 0.03), pitch, 0.2 - i * 0.03, 0.004, 0.06, { to: pitch * 1.5, over: 0.045 });
      }
    },
    bump(at, level) {
      voice(level, 0.12)
        .wave(at, 175, 1, 0.004, 0.2, { to: 85, over: 0.12 })
        .air(at, 420, 0.8, 0.003, 0.07, { type: "lowpass" })
        .wave(at + 0.08, 370, 0.26, 0.06, 0.6, { type: "triangle", to: 290, sway: 90, rate: 7 });
    },
    caught(at, level) {
      wings(level * 1.3, at, 6, 0.075);
      wood(level * 0.6, at + 0.2, note(0), 0.6, 0.25);
      wood(level * 0.6, at + 0.38, note(2), 0.6, 0.25);
    },
    relief(at, level) {
      voice(level, 0.15).air(at, 900, 1, 0.13, 0.5, { q: 0.7, to: 420 });
    },
    sky(at, level) {
      pluck(level, at, note(0), 2.4);
      pluck(level, at + 0.24, note(3), 2.2, 110);
    },
    bridge(at, level) {
      [2, 4, 5, 7, 9].forEach((degree, i) => pluck(level, at + i * 0.105, note(degree), 1.6));
      wings(level * 0.7, at + 0.1, 6, 0.08);
    },
    record(at, level) {
      [7, 9, 10].forEach((degree, i) => bell(level, at + i * 0.13, note(degree), 1.2, i === 2 ? 1.1 : 0.6));
    },
    fall(at, level) {
      voice(level, 0.3)
        .wave(at, 587, 1, 0.05, 0.5, { to: 300, over: 0.58, hold: 0.32, sway: 18 })
        .wave(at, 1174, 0.16, 0.05, 0.45, { to: 600, over: 0.58, hold: 0.2, sway: 18 })
        .air(at, 1100, 0.35, 0.04, 0.4, { q: 2, to: 600, hold: 0.2 });
    },
    card(at, level) {
      voice(level, 0.06).air(at, 1500, 1, 0.05, 0.15, { q: 0.8, to: 2600 });
    },
    press(at, level) {
      voice(level, 0.05).wave(at, 1050, 1, 0.002, 0.05, { to: 900 }).air(at, 1800, 0.5, 0.001, 0.015);
    },
  };

  return {
    get on() { return on; },
    set(next) {
      on = Boolean(next);
      if (!on) return hush();
      try {
        desk ??= build();
        wake();
      } catch { desk = null; } // no sound on this device: the game goes on without
    },
    play(name, detail) {
      if (!on || !desk || !Object.hasOwn(sounds, name)) return;
      wake();
      const { ctx } = desk;
      // While the clock stands still, old sounds would pile up and all start at once.
      if (ctx.state !== "running") {
        const now = performance.now();
        for (const each of [...voices]) if (now - each.asked > 250) each.leave(0);
      }
      sounds[name](ctx.currentTime + 0.01, LEVEL[name], detail ?? {});
    },
    hush,
  };
}

// Straight up to 0.4, then bending so that nothing goes past 0.66.
function softCeiling() {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i - 1024) / 1024, size = Math.abs(x);
    curve[i] = size <= 0.4 ? x : Math.sign(x) * (0.4 + 0.26 * Math.tanh((size - 0.4) / 0.26));
  }
  return curve;
}

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// A small wooden room: noise dying away, its high end first.
function roomBuffer(ctx) {
  const length = Math.floor(ctx.sampleRate * TAIL), buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      const gone = i / length;
      soft += (Math.random() * 2 - 1 - soft) * (0.45 - 0.35 * gone);
      data[i] = soft * Math.exp(-6.5 * gone) * Math.min(1, i / 200) * (1 - gone);
    }
  }
  return buffer;
}

// A silk string: a burst of soft noise going round a loop that dulls it each time.
function stringBuffer(ctx, pitch) {
  const rate = ctx.sampleRate, length = Math.floor(rate * 2), buffer = ctx.createBuffer(1, length, rate), data = buffer.getChannelData(0);
  const turn = rate / pitch - 0.5, whole = Math.floor(turn), part = turn - whole; // the averaging below adds half a sample
  const burst = whole + 1;
  let soft = 0, mean = 0, seed = 7; // the same burst every time, so the string keeps its voice
  for (let i = 0; i < burst; i++) {
    seed = (seed * 16807) % 2147483647;
    soft += ((seed / 2147483647) * 2 - 1 - soft) * 0.3;
    data[i] = soft;
    mean += soft / burst;
  }
  for (let i = 0; i < burst; i++) data[i] -= mean;
  const at = (i) => (i < 0 ? 0 : data[i]);
  const round = (i) => at(i - whole) * (1 - part) + at(i - whole - 1) * part;
  let most = 0;
  for (let i = burst; i < length; i++) data[i] = 0.996 * 0.5 * (round(i) + round(i - 1));
  for (let i = 0; i < length; i++) most = Math.max(most, Math.abs(data[i]));
  for (let i = 0; i < length; i++) data[i] *= Math.min(1, (length - i) / (rate * 0.2)) / most;
  return buffer;
}
