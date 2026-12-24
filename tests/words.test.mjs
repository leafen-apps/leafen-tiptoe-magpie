// The words: every language has them all, with their marks, and the drawn letters have what they need.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const folder = new URL("../ui/locales/", import.meta.url), read = (name) => JSON.parse(readFileSync(new URL(name, folder), "utf8"));
const flat = (table, before = "") => Object.entries(table).flatMap(([key, value]) => typeof value === "object" ? flat(value, `${before}${key}.`) : [[before + key, value]]);
const files = readdirSync(folder).filter((name) => name.endsWith(".json")), english = Object.fromEntries(flat(read("en.json")));
const marks = (text) => [...text.matchAll(/{{(\w+)}}/g)].map(([mark]) => mark).sort().join();
const plural = /_(zero|one|two|few|many|other)$/;

test("each language has every word, with its marks and the plurals it takes", () => {
  for (const name of files) {
    const code = name.slice(0, -5), words = Object.fromEntries(flat(read(name))), forms = new Intl.PluralRules(code === "fil" ? "tl" : code).resolvedOptions().pluralCategories;
    const wanted = new Set(Object.keys(english).filter((key) => !plural.test(key)));
    for (const key of Object.keys(english).filter((each) => plural.test(each))) for (const form of forms) wanted.add(key.replace(plural, `_${form}`));
    assert.deepEqual([...wanted].filter((key) => !words[key]?.trim()), [], `${code} lacks`);
    assert.deepEqual(Object.keys(words).filter((key) => !wanted.has(key)), [], `${code} has what isn't used`);
    for (const [key, text] of Object.entries(words)) {
      const model = english[key] ?? english[key.replace(plural, "_other")];
      if (plural.test(key) && !text.includes("{{count}}")) assert.ok(/_(zero|one|two)$/.test(key), `${code} ${key}`);
      else assert.equal(marks(text), marks(model), `${code} ${key}`);
    }
  }
});

test("the drawn letters have all that English and Korean use", () => {
  const needed = new Set(["en.json", "ko.json"].flatMap((name) => flat(read(name)).flatMap(([, text]) => [...text])));
  const has = readFileSync(new URL("../ui/fonts/letters.txt", import.meta.url), "utf8");
  assert.deepEqual([...needed].filter((letter) => !has.includes(letter)), []);
});
