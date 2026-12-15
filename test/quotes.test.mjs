import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  findQuoteDuplicates,
  findRosterAuthorErrors,
  OPTIONAL_STRING_FIELDS,
  ROSTER_AUTHORS,
  validateQuotes,
} from "../scripts/validate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const QUOTES_PATH = resolve(ROOT, "data/quotes.json");
// Quotes are meant to be read in one glance; see "Curation" in the README.
const MAX_WORDS = 35;

describe("validateQuotes", () => {
  it("accepts minimal and full-metadata entries", () => {
    const sample = [
      { text: "Waste no more time.", author: "Marcus Aurelius" },
      {
        text: "Nowhere can man find a quieter retreat than in his own soul.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
        translator: "George Long",
        url: "https://example.org/meditations-4-3",
      },
    ];
    assert.equal(validateQuotes(sample), sample);
  });

  it("rejects non-arrays and empty arrays", () => {
    assert.throws(() => validateQuotes({}), /JSON array/);
    assert.throws(() => validateQuotes([]), /must not be empty/);
  });

  it("rejects entries with missing, empty, or untrimmed text or author", () => {
    assert.throws(() => validateQuotes([null]), /must be an object/);
    assert.throws(
      () => validateQuotes([{ text: "", author: "Seneca" }]),
      /non-empty trimmed string/,
    );
    assert.throws(
      () => validateQuotes([{ text: " Leading space", author: "Seneca" }]),
      /non-empty trimmed string/,
    );
    assert.throws(
      () => validateQuotes([{ text: "Quote.", author: "Seneca " }]),
      /non-empty trimmed string/,
    );
    assert.throws(
      () => validateQuotes([{ text: "Quote." }]),
      /author must be a string/,
    );
  });

  it("rejects non-https source urls", () => {
    for (const url of [
      "http://example.org",
      "javascript:alert(1)",
      "not a url",
    ]) {
      assert.throws(
        () =>
          validateQuotes([{ text: "Quote.", author: "Seneca", url }]),
        /url must be an https URL/,
      );
    }
  });

  it("rejects non-string optional fields", () => {
    assert.throws(
      () =>
        validateQuotes([
          { text: "Quote.", author: "Seneca", work: 42 },
        ]),
      /work must be a string/,
    );
    assert.throws(
      () =>
        validateQuotes([
          { text: "Quote.", author: "Seneca", locator: null },
        ]),
      /locator must be a string/,
    );
    assert.throws(
      () =>
        validateQuotes([
          { text: "Quote.", author: "Seneca", translator: true },
        ]),
      /translator must be a string/,
    );
    assert.throws(
      () =>
        validateQuotes([
          { text: "Quote.", author: "Seneca", url: ["https://example.org"] },
        ]),
      /url must be a string/,
    );
  });
});

describe("findRosterAuthorErrors", () => {
  it("rejects Diogenes and Plato, the non-Stoics cut from the old roster", () => {
    const errors = findRosterAuthorErrors([
      {
        text: "I am not an Athenian or a Greek, but a citizen of the world.",
        author: "Diogenes",
      },
      {
        text: "Love is born into every human being.",
        author: "Plato",
      },
    ]);
    assert.deepEqual(
      errors.map((error) => error.message),
      [
        'quotes[0] author "Diogenes" is not on the roster (Marcus Aurelius, Epictetus, Seneca, Zeno of Citium, Hecato of Rhodes, Musonius Rufus). Add the name to ROSTER_AUTHORS in scripts/validate.mjs only if the line is theirs and they are a Stoic.',
        'quotes[1] author "Plato" is not on the roster (Marcus Aurelius, Epictetus, Seneca, Zeno of Citium, Hecato of Rhodes, Musonius Rufus). Add the name to ROSTER_AUTHORS in scripts/validate.mjs only if the line is theirs and they are a Stoic.',
      ],
    );
  });

  it("accepts every author on the roster", () => {
    const errors = findRosterAuthorErrors(
      ROSTER_AUTHORS.map((author) => ({ text: "A line.", author })),
    );
    assert.deepEqual(errors, []);
  });
});

describe("findQuoteDuplicates", () => {
  it("flags a second copy once punctuation is ignored", () => {
    const duplicates = findQuoteDuplicates([
      { text: "Life is long if you know how to use it.", author: "Seneca" },
      { text: "Life is long, if you know how to use it.", author: "Seneca" },
    ]);
    assert.deepEqual(
      duplicates.map((duplicate) => duplicate.message),
      ["quotes[1] repeats quotes[0]. Delete one entry from data/quotes.json."],
    );
  });

  it("flags near-duplicate pairs the pre-curation roster shipped", () => {
    const pairs = [
      [
        "It is not what happens to you, but how you react to it that matters.",
        "It's not what happens to you, but how you react to it that matters.",
        85,
      ],
      [
        "The best revenge is not to be like your enemy.",
        "The best revenge is not to be like that.",
        73,
      ],
      [
        "No man is free who is not master of himself.",
        "No man is free until he is a master of himself.",
        58,
      ],
      [
        "We are more often frightened than hurt; and we suffer more from imagination than from reality.",
        "We suffer more often in imagination than in reality.",
        54,
      ],
    ];
    for (const [earlier, later, percent] of pairs) {
      const duplicates = findQuoteDuplicates([
        { text: earlier, author: "Seneca" },
        { text: later, author: "Seneca" },
      ]);
      assert.deepEqual(duplicates.map((duplicate) => duplicate.message), [
        `quotes[1] repeats the wording of quotes[0] (${percent}% of the words are the same). Delete one entry from data/quotes.json.`,
      ]);
    }
  });

  it("keeps quotes that only share a turn of phrase", () => {
    const duplicates = findQuoteDuplicates([
      {
        text: "It is not the man who has too little, but the man who craves more, that is poor.",
        author: "Seneca",
      },
      {
        text: "The invulnerable is not that which is never struck, but that which is never wounded.",
        author: "Seneca",
      },
    ]);
    assert.deepEqual(duplicates, []);
  });
});

describe("data/quotes.json", () => {
  const quotes = JSON.parse(readFileSync(QUOTES_PATH, "utf8"));
  const label = (entry, i) => `quotes[${i}] (${entry.author}: "${entry.text}")`;

  it("parses as valid JSON and passes structural validation", () => {
    const validated = validateQuotes(quotes);
    assert.ok(validated.length > 0);
  });

  it("has only known fields, in every entry", () => {
    const known = new Set(["text", "author", ...OPTIONAL_STRING_FIELDS]);
    quotes.forEach((entry, i) => {
      for (const key of Object.keys(entry)) {
        assert.ok(known.has(key), `${label(entry, i)} has unknown field "${key}"`);
      }
    });
  });

  it("attributes every quote to an author on the roster", () => {
    const errors = findRosterAuthorErrors(quotes);
    assert.deepEqual(
      errors.map((error) => error.message),
      [],
    );
  });

  it("cites a primary source for every quote", () => {
    quotes.forEach((entry, i) => {
      for (const field of OPTIONAL_STRING_FIELDS) {
        const value = entry[field];
        assert.ok(
          typeof value === "string" && value.length > 0 && value.trim() === value,
          `${label(entry, i)} needs a non-empty trimmed "${field}"`,
        );
      }
      assert.match(entry.url, /^https:\/\/\S+$/, `${label(entry, i)} url`);
    });
  });

  it("keeps every quote short", () => {
    quotes.forEach((entry, i) => {
      const words = entry.text.split(/\s+/).length;
      assert.ok(
        words <= MAX_WORDS,
        `${label(entry, i)} has ${words} words; the limit is ${MAX_WORDS}`,
      );
    });
  });

  it("has no duplicate quotes", () => {
    const duplicates = findQuoteDuplicates(quotes);
    assert.deepEqual(
      duplicates.map((duplicate) => duplicate.message),
      [],
    );
  });

  it("has no invisible, control, or doubled whitespace characters", () => {
    // Control characters, no-break and exotic spaces, zero-width characters,
    // bidi marks, and the byte order mark.
    const invisible =
      /[\u0000-\u001f\u007f-\u00a0\u00ad\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u2064\u3000\ufeff]/;
    quotes.forEach((entry, i) => {
      for (const [field, value] of Object.entries(entry)) {
        assert.doesNotMatch(value, invisible, `${label(entry, i)} ${field}`);
        assert.doesNotMatch(value, / {2}/, `${label(entry, i)} ${field}`);
      }
    });
  });
});
