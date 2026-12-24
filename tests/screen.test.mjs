// The screen in a browser, with tests/page.html around it and the built worker behind.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { desktop, phone, start } from "./drive.mjs";

let here;
before(async () => { here = await start({ people: Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`p${index}`, `P${index}`])) }); });
after(async () => { await here?.close(); });
const kept = async (person) => (await here.run("look", {}, person)).output;
// Ends the run at hand: past help, and falling.
const fall = (frame) => frame.evaluate(() => { const { run } = game; run.mother = false; run.level = 4; run.ground = run.y + 2600; run.vy = -900; run.soar = 0; });
const text = (frame, id) => frame.evaluate((name) => document.getElementById(name).textContent, id);

test("one press begins, a finger that drags steers, and the bird goes where it goes", { concurrency: false }, async () => {
  const { page, frame, context, state, close } = await here.open("p0", phone);
  await frame.tap("#play");
  await state("playing");
  const finger = await context.newCDPSession(page), touch = (type, x) => finger.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: 600 }] });
  const at = () => frame.evaluate(() => game.run.x / 100);
  const from = await at();
  await touch("touchStart", 150);
  for (let x = 150; x <= 210; x += 10) { await touch("touchMove", x); await page.waitForTimeout(16); }
  await page.waitForTimeout(500);
  const dragged = await at() - from;
  assert.ok(dragged > 55 && dragged < 95, `${dragged}`);
  assert.equal(await frame.evaluate(() => game.hand.used), "drag");
  await touch("touchEnd");
  // Put down again on the right and pulled slowly a little to the left, it never sets off to the right.
  const there = await at();
  await touch("touchStart", 330); await page.waitForTimeout(150); await touch("touchMove", 327); await page.waitForTimeout(300); await touch("touchMove", 322); await page.waitForTimeout(200);
  const went = await frame.evaluate((was) => { const { R } = game; return R.apart(game.run.x, was * 100) / 100; }, there);
  assert.ok(went > -25 && went < 2, `${went}`);
  await touch("touchEnd");
  // A finger that rests on the left goes left.
  const before = await at();
  await touch("touchStart", 60); await page.waitForTimeout(650); await touch("touchEnd");
  const moved = await frame.evaluate((was) => { const { R } = game; return R.apart(game.run.x, was * 100) / 100; }, before);
  assert.ok(moved < -20, `${moved}`);
  await close();
});

test("keys steer, space rests and goes on", async () => {
  const { page, frame, state, close } = await here.open("p1", desktop);
  await frame.click("#play"); await state("playing");
  await page.keyboard.down("KeyD"); await page.waitForTimeout(300); await page.keyboard.up("KeyD");
  assert.ok(await frame.evaluate(() => game.R.apart(game.run.x, 18000)) > 3000);
  await page.keyboard.press("Space"); await state("paused");
  const tick = await frame.evaluate(() => game.run.tick);
  await page.waitForTimeout(400);
  assert.equal(await frame.evaluate(() => game.run.tick), tick);
  await page.keyboard.press("Space"); await state("playing");
  await frame.waitForFunction((was) => game.run.tick > was + 10, tick);
  await frame.evaluate(() => dispatchEvent(new Event("blur"))); await state("paused");
  await close();
});

test("a run in the middle goes on, on another screen, right where it was", async () => {
  const one = await here.open("p2", phone);
  await one.frame.evaluate(() => bot("middling", 4));
  await one.frame.tap("#play"); await one.state("playing");
  await one.page.waitForTimeout(3500);
  await one.frame.tap("#pause"); await one.state("paused");
  await one.page.waitForTimeout(200);
  const was = await one.frame.evaluate(() => [game.run.tick, game.R.sum(game.run)]);
  const two = await here.open("p2", desktop);
  await two.state("paused");
  assert.deepEqual(await two.frame.evaluate(() => [game.run.tick, game.R.sum(game.run)]), was);
  await two.frame.click("#on"); await two.state("playing");
  // The first screen hears of it as it looks again.
  await one.frame.evaluate(() => game.records.look());
  await one.state("elsewhere");
  await one.close(); await two.close();
});

test("a run that ends while the connection is gone waits, and is saved when it is back", async () => {
  const { page, frame, state, close } = await here.open("p3", phone);
  await frame.evaluate(() => bot("middling", 2));
  await page.evaluate(() => { window.cut = true; });
  await frame.tap("#straight"); await state("playing");
  await frame.evaluate(() => { skip(150); game.hand.axis = () => 16; });
  // Steered to one side alone it falls by itself, caught once by its mother.
  await state("over", 60000);
  await frame.waitForFunction(() => document.getElementById("note").textContent.includes("waits here"));
  assert.equal((await kept("p3")).runs, 0);
  await page.waitForTimeout(400);
  await frame.tap("#again"); await state("playing");
  await page.evaluate(() => { window.cut = false; });
  await frame.waitForFunction(() => document.getElementById("note").textContent === "", null, { timeout: 20000 });
  const now = await kept("p3");
  assert.equal(now.runs, 1);
  assert.equal(now.level, 4);
  await close();
});

test("the height on the card is the one the worker keeps, and what is new comes by and by", async () => {
  const { page, frame, state, close } = await here.open("p4", phone);
  const shown = () => frame.evaluate(() => [...document.querySelectorAll("#ways button")].filter((each) => !each.hidden).map((each) => each.dataset.opens));
  assert.deepEqual(await shown(), []);
  await frame.evaluate(() => bot("expert", 9));
  await frame.tap("#play"); await state("playing");
  await frame.evaluate(() => skip(560));
  await state("over", 40000);
  await page.waitForTimeout(300);
  assert.equal(await frame.evaluate(() => game.run.won), true);
  const now = await kept("p4");
  await frame.waitForSelector("#result.there");
  assert.equal(await text(frame, "result"), `${now.last[0]}m`);
  assert.deepEqual([now.level, now.best], [1, now.last[0]]);
  await frame.tap("#leave"); await state("title");
  assert.deepEqual(await shown(), ["bridge", "mine"]);
  await close();
});

test("whole runs come out in the worker as they were on the screen", async () => {
  const { page, frame, state, close } = await here.open("p5", phone);
  for (const [index, kind] of ["beginner", "middling", "expert", "middling"].entries()) {
    await frame.evaluate(([who, seed]) => bot(who, seed), [kind, index + 1]);
    await frame.evaluate((first) => document.querySelector(first ? "#straight" : "#again").click(), index === 0);
    await state("playing");
    await frame.evaluate(() => hurry());
    await state("over");
    await page.waitForTimeout(500);
    const now = await kept("p5"), height = await frame.evaluate(() => game.R.score(game.run));
    assert.deepEqual([now.runs, now.last[0], now.best], [index + 1, height, Math.max(...now.last)]);
    await frame.waitForSelector("#result.there");
    assert.equal(await text(frame, "result"), `${height}m`);
  }
  await close();
});

test("records are deleted by a second press, and a name is left out", async () => {
  const { page, frame, state, close } = await here.open("p3", { ...phone, language: "ko" });
  if (await frame.evaluate(() => game.state) === "paused") { await frame.tap("#home"); }
  await state("title");
  await frame.tap("[data-opens=mine]"); await page.waitForTimeout(300);
  await frame.tap("#out"); await page.waitForTimeout(300);
  assert.equal((await kept("p3")).nameless, true);
  await frame.tap("#clear"); assert.equal((await kept("p3")).runs, 1);
  await frame.tap("#clear"); await page.waitForTimeout(300);
  assert.equal((await kept("p3")).runs, 0);
  await close();
});

test("nothing is wider than the screen, words fit their buttons, and what is pressed is 44 pixels or more", async () => {
  for (const [index, viewport] of [[360, 640], [390, 844], [768, 1024], [844, 390], [1280, 800], [1920, 1080]].entries()) {
    const { page, frame, state, close } = await here.open("p3", { viewport: { width: viewport[0], height: viewport[1] }, language: index % 2 ? "ko" : "en" });
    if (await frame.evaluate(() => game.state) === "paused") await frame.click("#home");
    await state("title");
    await page.waitForTimeout(250);
    const look = () => frame.evaluate(() => {
      const seen = (each) => { const box = each.getBoundingClientRect(); return box.width > 0 && getComputedStyle(each).visibility === "visible"; };
      const out = [];
      for (const each of document.querySelectorAll("button, label, h1, .card, .sheet")) {
        if (!seen(each)) continue;
        const { left, right, top, bottom, width, height } = each.getBoundingClientRect(), name = each.id || each.className || each.textContent;
        if (left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1) out.push(`${name} out of the window`);
        if (each.matches("button, label") && Math.min(width, height) < 43.5) out.push(`${name} is ${Math.round(width)} by ${Math.round(height)}`);
        if (each.scrollWidth > each.clientWidth + 3) out.push(`${name} overflows`);
      }
      return out;
    });
    assert.deepEqual(await look(), [], `title at ${viewport}`);
    await frame.click("#play"); await state("playing"); await page.waitForTimeout(150); await frame.click("#pause"); await state("paused"); await page.waitForTimeout(500);
    assert.deepEqual(await look(), [], `paused at ${viewport}`);
    await frame.click("#on"); await state("playing"); await fall(frame); await state("over"); await page.waitForTimeout(500);
    assert.deepEqual(await look(), [], `over at ${viewport}`);
    await close();
  }
});

test("no errors on the way", () => { assert.deepEqual(here.problems, []); });
