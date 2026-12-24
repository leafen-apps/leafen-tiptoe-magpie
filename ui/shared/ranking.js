// Shared by games, with nothing of this one in it: the week's ranking and a
// person's own results, drawn from what the worker answers.
export function drawRanking(list, { week, mine }, say) {
  const rows = mine && !week.some((each) => each.mine) ? [...week, { ...mine, apart: true }] : week;
  list.replaceChildren(...rows.map((each) => {
    const line = document.createElement("li");
    const part = (kind, text) => { const span = document.createElement("span"); span.className = kind; span.textContent = text; return span; };
    line.classList.toggle("mine", each.mine);
    line.classList.toggle("apart", each.apart === true);
    const name = part("name", each.name || say(each.mine ? "you" : "nameless"));
    if (each.mine && each.name) name.append(" ", part("tag", say("you")));
    line.append(part("place", each.place), name, part("score", each.score));
    return line;
  }));
}

export function drawResults(list, results, best = Math.max(...results)) {
  list.replaceChildren(...results.map((score) => {
    const line = document.createElement("li");
    line.textContent = score;
    line.classList.toggle("top", score === best && score > 0);
    return line;
  }));
}
