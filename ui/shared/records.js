// Shared by games, with nothing of this one in it: the runs a person played, on
// their way to the server, and what it keeps of them.
//
// Each run is played on a ticket the worker gave, with its seed. A run that
// ended while the connection was gone waits here, and in the browser in case
// the page closes, and goes to the server when it is back. A run in the middle
// is kept there too, now and then, to go on with on any screen.
import { recall, remember, run } from "../leafen.js";

const soonest = 3000, latest = 60000;

export function openRecords({ changed }) {
  let tickets = [], days = [], screen = "", opening = null, sending = false, rest = soonest, timer = 0, keeping = null, asking = null;
  const told = {
    records: null,     // the worker's last answer
    waiting: [],       // runs not on the server yet: { ticket, level, turns }
    going: null,       // the run left in the middle, as the screen opened
    trouble: false,    // the last try didn't reach it
    refused: false,    // the worker didn't take the last run
  };

  const heard = (records) => {
    tickets.push(...(records.tickets ?? []));
    if (records.screen) screen = records.screen;
    const { tickets: given, screen: name, going, ...shown } = records;
    told.records = shown;
    void remember("records", shown);
  };

  // Makes this the screen that goes on. Another one open somewhere stops.
  const open = () => opening ??= run("open").then(async (records) => {
    tickets = [];
    days = [];
    told.trouble = false;
    told.going = later(records.going, await recall("going"));
    heard(records);
    changed();
    void send();
  }).catch((error) => { told.trouble = true; changed(); throw error; }).finally(() => { opening = null; });

  // What the browser kept of the same run can be a little ahead of the server's.
  const later = (kept, here) => {
    if (kept && here && here.ticket === kept.ticket && here.ticks > kept.ticks) return { ...kept, ...here };
    return kept ?? null;
  };

  async function send() {
    if (sending || !screen) return;
    sending = true;
    clearTimeout(timer);
    try {
      while (told.waiting.length > 0) {
        const next = told.waiting[0];
        const answer = await run("finish", { screen, ...next });
        told.waiting = told.waiting.filter((each) => each !== next);
        void remember("waiting", told.waiting);
        told.refused = !answer.kept;
        told.trouble = false;
        rest = soonest;
        if (answer.kept) heard(answer.records);
        changed();
      }
    } catch {
      told.trouble = true;
      timer = setTimeout(send, rest);
      rest = Math.min(rest * 2, latest);
      changed();
    } finally {
      sending = false;
    }
  }

  // Runs an action that answers the records anew.
  const ask = async (action, input) => { heard(await run(action, { screen, ...input })); changed(); };

  // One of today's tickets in hand, so that it starts at once.
  const day = () => asking ??= run("today").then((ticket) => { days = [ticket]; return ticket; }).finally(() => { asking = null; });

  addEventListener("online", () => void send());

  return {
    told,
    open,
    /** The ticket the next run would have, if one is in hand: to show its way beforehand. */
    get next() { return tickets[0]; },
    /** A ticket for the next run, at once where one is in hand; an error where none can be had. */
    async ticket() {
      if (tickets.length === 0) await open();
      return tickets.shift();
    },
    /** One for the seed that is everyone's today. */
    async dayTicket() {
      const now = new Date().toISOString().slice(0, 10);
      if (days[0]?.day !== now) { if (!screen) await open(); await day(); }
      return days.shift();
    },
    finish(ticket, level, turns) {
      told.going = null;
      told.waiting.push({ ticket: ticket.ticket, level, turns });
      void remember("waiting", told.waiting);
      void remember("going", null);
      return send();
    },
    /** Keeps how far a run got; with no ticks it is given up. */
    async keep(ticket, level, ticks, turns) {
      const now = { ticket: ticket.ticket, level, ticks, turns };
      void remember("going", ticks ? now : null);
      if (!screen || keeping) return;
      try { keeping = run("keep", { screen, ...now }); await keeping; } catch { /* the next one tells it all again */ } finally { keeping = null; }
    },
    /** Reads how things stand now, once this screen has opened. */
    look: () => (screen ? ask("look").catch(() => {}) : undefined),
    leaveNameOut: (out) => ask("name", { out }),
    clear: () => ask("clear"),
    /** Draws from what the last visit left, then opens. */
    async begin() {
      const opened = open();
      opened.catch(() => {});
      const [records, waiting] = await Promise.all([recall("records"), recall("waiting")]);
      if (records && !told.records) { told.records = { ...records, elsewhere: false }; changed(); }
      if (waiting?.length) { told.waiting.unshift(...waiting); void send(); }
      await opened;
    },
  };
}
