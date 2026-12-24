// The built worker, with tests/host.mjs around it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as R from "../ui/rules.js";
import { play } from "./bots.mjs";
import { manifest, openHost } from "./host.mjs";

const recorded = JSON.parse(readFileSync(new URL("runs.json", import.meta.url)));
const people = Object.fromEntries(["dana", "min", ...Array.from({ length: 12 }, (_, index) => `p${index}`)].map((id) => [id, id.toUpperCase()]));
const dayAgo = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

const start = async () => {
  const host = await openHost({ people });
  const does = async (...asked) => { const answer = await host.run(...asked); assert.ok(answer.ok, answer.message); return answer.output; };
  // Plays on a ticket and sends the run: a new ticket, if none is given.
  const plays = async (person = "dana", { kind = "beginner", level = R.FULL, ticket, screen } = {}) => {
    if (!ticket) ({ screen, tickets: [ticket] } = await does("open", {}, person));
    const { run, score } = play(ticket.seed, kind, { level }), turns = R.written(run.turns);
    return { run, score, turns, screen, ticket, answer: await does("finish", { screen, ticket: ticket.ticket, level, turns }, person) };
  };
  const playsToday = async (person, options) => plays(person, { ...options, ticket: await does("today", {}, person) });
  const count = (table) => host.data.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
  const gives = (name, seed, person = "dana") => host.data.prepare("INSERT INTO tickets (ticket, person, seed) VALUES (?, ?, ?)").run(name, person, seed);
  /** Gives a ticket a seed whose run is long enough to stop in the middle of. */
  const seeds = ({ ticket }) => { host.data.prepare("UPDATE tickets SET seed = 7 WHERE ticket = ?").run(ticket); return { ticket, seed: 7 }; };
  return { ...host, does, plays, playsToday, count, gives, seeds };
};
const max = (list) => Math.max(...list), total = (list) => list.reduce((all, each) => all + each, 0);

test("the recorded runs come out the same in the worker", async () => {
  const { does, gives } = await start();
  for (const [index, { name, seed, level, turns, out }] of recorded.entries()) {
    const person = `run ${index}`;
    gives(name, seed, person);
    const { kept, records } = await does("finish", { ticket: name, level, turns }, person);
    assert.ok(kept, name);
    assert.deepEqual([records.last, records.level, records.best], [[out.score], out.learned, out.score], name);
  }
});

test("a run is kept: the best, how many, and the last ten", async () => {
  const { does, plays, count } = await start();
  const scores = [];
  for (let index = 0; index < 12; index++) scores.unshift((await plays("dana", { kind: index === 3 ? "expert" : "beginner" })).score);
  const now = await does("look", {});
  assert.deepEqual([now.best, now.runs, now.last, now.mine.score], [max(scores), 12, scores.slice(0, 10), max(scores)]);
  assert.equal(count("results"), 10);
  assert.ok(count("tickets") <= 50);
});

test("runs of who still learns raise the level; the first run is in no ranking, nor one easier than its person needs", async () => {
  const { does, plays, gives } = await start();
  // A first run without a flight teaches nothing.
  const seed = Array.from({ length: 200 }, (_, index) => index + 1).find((each) => { const run = R.replay(each, 0, "", R.MOST_TICKS); return run.ended && R.learned(run) === 0; });
  gives("nothing learned", seed);
  assert.equal((await does("finish", { ticket: "nothing learned", level: 0, turns: "" })).records.level, 0);
  const scores = [];
  let known = 0;
  const counted = [];
  for (let level = 0; level < R.FULL; level++) {
    const { run, score, answer: { records } } = await plays("dana", { kind: "middling", level });
    assert.ok(R.learned(run) > level);
    const was = known;
    known = Math.max(known, R.learned(run));
    scores.unshift(score);
    assert.deepEqual([records.level, records.last.slice(0, -1), records.best], [known, scores, max(scores)]);
    // The ranking has the best of those that were as hard as they had to be.
    if (level > 0 && level >= was) counted.push(score);
    assert.equal(records.mine?.score ?? 0, counted.length ? max(counted) : 0);
  }
  assert.equal((await does("today", {})).day, dayAgo(0));
  assert.deepEqual([(await does("look", {})).today.many, (await does("look", {})).runs], [0, 5]);
  const { score, answer } = await plays();
  assert.deepEqual([answer.records.best, answer.records.mine.score], [max([score, ...scores]), max([score, ...counted])]);
  // An easier run later takes no level away.
  assert.equal((await plays("dana", { level: 0 })).answer.records.level, R.FULL);
});

test("everyone's scores of the week are added up, and begin anew", async () => {
  const { does, plays, data, count } = await start();
  const scores = [(await plays()).score, (await plays("min", { level: 1 })).score, (await plays("dana")).score];
  assert.equal((await does("look", {}, "p0")).together, total(scores));
  data.exec("UPDATE together SET week = '2020-01-06'");
  assert.equal((await does("look", {})).together, 0);
  const { score, answer } = await plays("min");
  assert.equal(answer.records.together, score);
  assert.equal(count("together"), 1);
});

test("what no run could be is refused", async () => {
  const { does, count } = await start();
  const { screen, tickets: [one, two] } = await does("open", {});
  const day = await does("today", {});
  await does("open", {}, "min");
  const turns = R.written(play(one.seed, "beginner").run.turns);
  const no = async (input, person) => assert.deepEqual(await does("finish", { screen, level: R.FULL, turns, ticket: one.ticket, ...input }, person), { kept: false }, JSON.stringify(input).slice(0, 80));
  for (const made of ["5", "Q", "3Q", "5A0B", "5A5A", "5h", "-5A", "5A 5B", "5A,", "9999999A", "999999A", `${turns}99999Z`, `${turns}99999A`, `${turns}5`, "1A1B".repeat(200000)]) await no({ turns: made });
  await no({ ticket: "made-up" });
  await no({ ticket: "" });
  await no({}, "min");                                                  // someone else's
  await no({ level: -1 });
  await no({ level: 5 });
  for (const level of [0, 1, 2, 3]) await no({ ticket: day.ticket, level, turns: "" });
  assert.deepEqual([count("results"), count("weeks"), count("day_scores"), count("together")], [0, 0, 0, 0]);
  // A score sent beside a run is not read, nor is a seed.
  const { records } = await does("finish", { screen, ticket: two.ticket, level: R.FULL, turns: "", score: 99999, seed: one.seed });
  const score = R.score(R.replay(two.seed, R.FULL, "", Infinity));
  assert.deepEqual([records.best, records.last], [score, [score]]);
  // The refused ticket is still good for its own run.
  assert.ok((await does("finish", { screen, ticket: one.ticket, level: R.FULL, turns })).kept);
});

test("input of another shape is refused, and no action runs without an account", async () => {
  const { run } = await start();
  assert.equal((await run("finish", { ticket: 5 })).ok, false);
  assert.equal((await run("finish", { turns: [0, 3] })).ok, false);
  for (const action of manifest.actions) assert.equal((await run(action, {}, null)).ok, false, action);
});

test("the same run sent twice counts once", async () => {
  const { does, plays } = await start();
  const { screen, ticket, turns, score, answer } = await plays();
  const again = await does("finish", { screen, ticket: ticket.ticket, level: R.FULL, turns });
  assert.ok(again.kept);
  assert.deepEqual([again.records.runs, again.records.last, again.records.together], [1, [score], score]);
  // A new ticket for the first, and none for the second.
  assert.equal(answer.records.tickets.length, 1);
  assert.equal(again.records.tickets, undefined);
});

test("the week's ranking: the first ten, one's own place, shared places, and no time or ID", async () => {
  const { does, plays, data } = await start();
  for (let index = 0; index < 12; index++) await plays(`p${index}`);
  data.exec("UPDATE weeks SET score = 99000 - CAST(substr(person, 2) AS INTEGER)");
  data.exec("UPDATE weeks SET score = 98999 WHERE person = 'p2'");
  await plays("min");
  const { week, mine } = await does("look", {}, "min");
  assert.deepEqual(week.map(({ place }) => place), [1, 2, 2, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual([week[0].name, mine.name, mine.place, mine.mine], ["P0", "MIN", 13, true]);
  assert.ok(week.every((each) => !each.mine));
  assert.deepEqual(Object.keys(week[0]).sort(), ["mine", "name", "place", "score"]);
  assert.doesNotMatch(JSON.stringify(week), /p\d|\d{4}-\d\d/);
  const own = await does("look", {}, "p2");
  assert.deepEqual([own.mine.place, own.week[2].mine, own.week.filter((each) => each.mine).length], [2, true, 1]);
});

test("a name can be left out, and put back", async () => {
  const { does, playsToday } = await start();
  await playsToday("dana");
  const names = async () => { const { week, today } = await does("look", {}, "min"); return [week[0].name, today.first.name]; };
  assert.deepEqual(await names(), ["DANA", "DANA"]);
  assert.ok((await does("name", { out: true })).nameless);
  assert.deepEqual(await names(), ["", ""]);
  assert.equal((await does("name", { out: false })).nameless, false);
  assert.deepEqual(await names(), ["DANA", "DANA"]);
});

test("a new week begins anew, and the best stays", async () => {
  const { does, plays, data, count } = await start();
  const { score } = await plays("dana", { kind: "expert" });
  data.exec("UPDATE weeks SET week = '2020-01-06'");
  const now = await does("look", {});
  assert.deepEqual([now.week, now.mine, now.best], [[], null, score]);
  const next = await plays();
  assert.deepEqual([next.answer.records.mine.score, next.answer.records.best], [next.score, Math.max(score, next.score)]);
  assert.equal(count("weeks"), 1);
});

test("one's records can be cleared, and no one else's", async () => {
  const { does, playsToday, data } = await start();
  for (const person of ["dana", "min"]) {
    await playsToday(person);
    const { screen, tickets: [{ ticket }] } = await does("open", {}, person);
    await does("keep", { screen, ticket, level: R.FULL, ticks: 5, turns: "" }, person);
  }
  const before = await does("look", {}, "min");
  const now = await does("clear", {});
  assert.deepEqual([now.best, now.runs, now.last, now.mine, now.week.length, now.today.mine, now.today.many], [0, 0, [], null, 1, null, 1]);
  assert.equal((await does("open", {})).going, undefined);
  const after = await does("look", {}, "min");
  assert.deepEqual([after.best, after.runs, after.last, after.today.mine.score], [before.best, 1, before.last, before.best]);
  assert.deepEqual(data.prepare("SELECT person FROM going").all().map(({ person }) => person), ["min"]);
});

test("the screen opened last goes on, and the other hears so", async () => {
  const { does, plays } = await start();
  const first = await does("open", {}), second = await does("open", {});
  assert.deepEqual([first.elsewhere, second.elsewhere], [false, false]);
  await does("open", {}, "min");                                        // someone else's changes nothing
  assert.equal((await does("look", { screen: first.screen })).elsewhere, true);
  assert.equal((await does("look", { screen: second.screen })).elsewhere, false);
  // The run it was in the middle of is kept all the same.
  const { answer } = await plays("dana", { ticket: first.tickets[0], screen: first.screen });
  assert.ok(answer.kept && answer.records.elsewhere);
});

test("today: one sky for everyone, the best of many tries, the first and how many", async () => {
  const { does, playsToday, data } = await start();
  const [mine, again, other] = [await does("today", {}), await does("today", {}), await does("today", {}, "min")];
  assert.deepEqual([again.seed, other.seed, mine.day], [mine.seed, mine.seed, dayAgo(0)]);
  assert.equal(new Set([mine, again, other].map(({ ticket }) => ticket)).size, 3);
  assert.deepEqual((await does("look", {})).today, { day: dayAgo(0), mine: null, first: null, many: 0, yesterday: null, then: null });
  const scores = [];
  for (const kind of ["beginner", "expert", "beginner"]) {
    const { score, answer } = await playsToday("dana", { kind });
    scores.push(score);
    assert.equal(answer.records.today.mine.score, max(scores));
    assert.equal(answer.records.tickets, undefined);
  }
  await playsToday("min");
  await playsToday("p0");
  data.exec("UPDATE day_scores SET score = 99000 WHERE person = 'min'");
  const { today } = await does("look", {});
  assert.deepEqual(today.first, { place: 1, name: "MIN", score: 99000, mine: false });
  assert.deepEqual([today.many, today.mine.place, today.mine.mine], [3, 2, true]);
  assert.deepEqual([(await does("look", {}, "p1")).today.mine, (await does("look", {}, "p1")).today.many], [null, 3]);
});

test("yesterday's own and first, and old days go", async () => {
  const { does, plays, playsToday, data, count } = await start();
  const { score } = await playsToday("dana");
  await playsToday("min");
  data.exec("UPDATE day_scores SET score = 99000 WHERE person = 'min'");
  data.prepare("UPDATE day_scores SET day = ?").run(dayAgo(1));
  const { today } = await does("look", {});
  assert.deepEqual([today.mine, today.first, today.many], [null, null, 0]);
  assert.deepEqual([today.yesterday.score, today.yesterday.place, today.then.name, today.then.score], [score, 2, "MIN", 99000]);
  // A run begun before midnight counts for its day; one older counts for none.
  const late = await does("today", {}, "p0"), old = await does("today", {}, "p1");
  data.prepare("UPDATE tickets SET day = ? WHERE ticket = ?").run(dayAgo(1), late.ticket);
  data.prepare("UPDATE tickets SET day = ? WHERE ticket = ?").run(dayAgo(2), old.ticket);
  const { answer } = await plays("p0", { ticket: late });
  assert.deepEqual([answer.records.today.mine, answer.records.today.yesterday.mine], [null, true]);
  assert.ok((await plays("p1", { ticket: old })).answer.kept);
  assert.equal(count("day_scores"), 3);
  data.prepare("UPDATE day_scores SET day = ?").run(dayAgo(2));
  data.prepare("INSERT INTO days (day, seed) VALUES (?, 1), (?, 2)").run(dayAgo(8), dayAgo(6));
  await playsToday("dana");
  assert.equal(count("day_scores"), 1);
  assert.deepEqual(data.prepare("SELECT day FROM days ORDER BY day").all().map(({ day }) => day), [dayAgo(6), dayAgo(0)]);
});

/** A run and what is sent of it at some ticks on the way. */
const parts = (seed, level, ticks) => {
  const at = [];
  const { run } = play(seed, "middling", { level, watch: (now) => { if (ticks.includes(now.tick)) at.push({ level, ticks: now.tick, turns: R.written(now.turns), sum: R.sum(now) }); } });
  return { at, turns: R.written(run.turns), score: R.score(run) };
};
const sent = ({ sum, ...rest }) => rest;

test("a run in the middle goes on, on another screen, just as it was", async () => {
  const { does, seeds } = await start();
  for (const level of [1, R.FULL]) {
    const { screen, tickets: [given] } = await does("open", {}), { ticket, seed } = seeds(given);
    const { at: [early, late], turns, score } = parts(seed, level, [400, 1000]);
    assert.deepEqual(await does("keep", { screen, ticket, ...sent(early) }), { kept: true });
    await does("keep", { screen, ticket, ...sent(late) });
    await does("keep", { screen, ticket, ...sent(early) });             // come late: an earlier moment
    const next = await does("open", {});
    assert.deepEqual(next.going, { ticket, seed, day: "", ...sent(late) });
    assert.equal(R.sum(R.replay(next.going.seed, next.going.level, next.going.turns, next.going.ticks)), late.sum);
    const { kept, records } = await does("finish", { screen: next.screen, ticket, level, turns });
    assert.deepEqual([kept, records.last[0]], [true, score]);
    assert.equal((await does("open", {})).going, undefined);
    // What comes after its end doesn't bring it back.
    await does("keep", { screen: (await does("open", {})).screen, ticket, ...sent(late) });
    assert.equal((await does("open", {})).going, undefined);
  }
});

test("only the screen opened last keeps a run, or gives it up", async () => {
  const { does, data } = await start();
  const left = () => data.prepare("SELECT ticket, ticks FROM going").all().map((each) => ({ ...each }));
  const first = await does("open", {}), [one, two] = first.tickets.map(({ ticket }) => ticket), second = await does("open", {});
  const keep = (screen, ticket, ticks, person) => does("keep", { screen, ticket, level: R.FULL, ticks, turns: "" }, person);
  await keep(first.screen, one, 50);
  await keep("made-up", one, 50);
  await keep("", one, 50);
  assert.deepEqual(left(), []);
  await keep(second.screen, one, 50);
  await keep(first.screen, one, 90);
  await keep(first.screen, one, 0);
  assert.deepEqual(left(), [{ ticket: one, ticks: 50 }]);
  // Someone else's ticket, and one that isn't there.
  const { screen } = await does("open", {}, "min");
  await keep(screen, two, 50, "min");
  await keep(second.screen, "made-up", 60);
  assert.deepEqual(left(), [{ ticket: one, ticks: 50 }]);
  // Another run takes its place, however short; giving up the one before leaves it.
  await keep(second.screen, two, 10);
  await keep(second.screen, one, 0);
  assert.deepEqual(left(), [{ ticket: two, ticks: 10 }]);
  await keep(second.screen, two, 0);
  assert.deepEqual(left(), []);
  assert.equal((await does("open", {})).going, undefined);
});

test("what is too long or out of range is not kept", async () => {
  const { does, count } = await start();
  const { screen, tickets: [{ ticket }] } = await does("open", {});
  for (const over of [{ ticks: -1 }, { ticks: R.MOST_TICKS + 1 }, { level: -1 }, { level: 5 }, { turns: "1".repeat(700001) }]) {
    assert.deepEqual(await does("keep", { screen, ticket, level: R.FULL, ticks: 5, turns: "", ...over }), { kept: false });
  }
  assert.equal(count("going"), 0);
});

test("the ticket of a run in the middle outlives the trimming of old ones", async () => {
  const { does, count, seeds } = await start();
  const { screen, tickets: [given, other] } = await does("open", {}), { ticket, seed } = seeds(given);
  const { at: [part], turns, score } = parts(seed, R.FULL, [700]);
  await does("keep", { screen, ticket, ...sent(part) });
  for (let index = 0; index < 13; index++) await does("open", {});
  assert.equal(count("tickets"), 51);
  assert.deepEqual(await does("finish", { ticket: other.ticket, level: R.FULL, turns: "" }), { kept: false });
  assert.equal((await does("open", {})).going.ticket, ticket);
  assert.equal((await does("finish", { ticket, level: R.FULL, turns })).records.best, score);
});
