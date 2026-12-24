// Opens the app in a browser with a bot for a hand, for looking at it and for
// the screen's tests. It needs Playwright, and its Chrome or the one CHROME names.
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
export const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const desktop = { viewport: { width: 1280, height: 800 } };

export async function start(options) {
  const here = await serve(0, options), browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const problems = [];
  return {
    ...here, browser, problems,
    async close() { await browser.close(); here.server.close(); },
    async open(person, { language = "en", theme = "light", ...device } = {}) {
      const context = await browser.newContext({ deviceScaleFactor: 1, colorScheme: theme, ...device }), page = await context.newPage();
      page.on("pageerror", (error) => problems.push(`${person}: ${error}`));
      page.on("console", (line) => { if (["error", "warning"].includes(line.type())) problems.push(`${person}: ${line.text()}`); });
      // What the game has inside, to be looked at; the bot steers in place of the hand.
      await page.route("**/ui/app.js", async (route) => {
        const answer = await route.fetch();
        await route.fulfill({ response: answer, body: `${await answer.text()}
          globalThis.game = { get run() { return run; }, get state() { return state(); }, get idle() { return idle; }, view, hand, records, lessons, R, sound };
          globalThis.skip = (metres) => { while (R.score(run) < metres && !run.ended) { R.step(run, hand.axis(run)); if (run.y < run.ground + 2000) run.mother = true; } before = null; view.clear(); view.settle(run); };
          // Plays on by the rules alone, till the bird falls for good, without drawing.
          globalThis.hurry = () => { while (!run.ended) { before = { x: run.x, y: run.y, vy: run.vy }; R.step(run, hand.axis(run)); came(); } };
          globalThis.bot = async (kind, seed = 1, over) => { const { hand: made } = await import("../tests/bots.mjs"); const move = made(kind, seed, over); hand.axis = (run) => { hand.used = "keys"; return move(run); }; };` });
      });
      await page.goto(`${here.address}?language=${language}&person=${person}&theme=${theme}`);
      const frame = page.frames()[1];
      await frame.waitForFunction(() => globalThis.game?.records.told.records);
      return { page, frame, context, state: (name, timeout = 30000) => frame.waitForFunction((wanted) => game.state === wanted, name, { timeout }), close: () => context.close() };
    },
  };
}
