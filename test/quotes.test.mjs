import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  DATA_FIELDS,
  DOUBLED_SPACE_PATTERN,
  findQuoteDuplicates,
  findRosterAuthorErrors,
  HTTPS_URL_PATTERN,
  INVISIBLE_CHARACTER_PATTERN,
  MAX_QUOTE_WORDS,
  OPTIONAL_STRING_FIELDS,
  ROSTER_AUTHORS,
  validateQuoteDataset,
  validateQuotes,
} from "../scripts/validate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const QUOTES_PATH = resolve(ROOT, "data/quotes.json");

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

describe("validateQuoteDataset", () => {
  const fullQuote = {
    text: "Waste no more time.",
    author: "Marcus Aurelius",
    work: "Meditations",
    locator: "2.1",
    translator: "George Long (1862)",
    url: "https://example.org/meditations-2-1",
  };

  it("accepts complete, well-formed entries", () => {
    const sample = [{ ...fullQuote }];
    assert.equal(validateQuoteDataset(sample), sample);
  });

  it("accepts the repository's data/quotes.json", () => {
    const quotes = JSON.parse(readFileSync(QUOTES_PATH, "utf8"));
    assert.equal(validateQuoteDataset(quotes), quotes);
  });

  it("accepts a quote exactly at the word limit", () => {
    const text = Array(MAX_QUOTE_WORDS).fill("word").join(" ");
    const sample = [{ ...fullQuote, text }];
    assert.equal(validateQuoteDataset(sample), sample);
  });

  it("rejects entries missing any of the six required fields", () => {
    for (const field of DATA_FIELDS) {
      const entry = { ...fullQuote };
      delete entry[field];
      assert.throws(
        () => validateQuoteDataset([entry]),
        new RegExp(`quotes\\[0\\]\\.${field}`),
        `expected missing ${field} to fail`,
      );
    }
  });

  it("rejects empty, non-string, or untrimmed optional fields", () => {
    for (const field of OPTIONAL_STRING_FIELDS) {
      for (const value of ["", " padded ", 42]) {
        assert.throws(
          () => validateQuoteDataset([{ ...fullQuote, [field]: value }]),
          new RegExp(`quotes\\[0\\]\\.${field}`),
        );
      }
    }
  });

  it("rejects unknown fields", () => {
    assert.throws(
      () => validateQuoteDataset([{ ...fullQuote, note: "extra" }]),
      /unknown field "note"/,
    );
  });

  it("rejects quotes over the word limit", () => {
    const text = Array(MAX_QUOTE_WORDS + 1).fill("word").join(" ");
    assert.throws(
      () => validateQuoteDataset([{ ...fullQuote, text }]),
      new RegExp(
        `${MAX_QUOTE_WORDS + 1} words; the limit is ${MAX_QUOTE_WORDS}`,
      ),
    );
  });

  it("rejects urls that are not https or contain whitespace", () => {
    for (const url of [
      "http://example.org/quote",
      "mailto:someone@example.org",
      "https://example.org/a quote",
      "https://",
    ]) {
      assert.throws(
        () => validateQuoteDataset([{ ...fullQuote, url }]),
        /https URL/,
      );
    }
  });

  it("rejects invisible characters in any field", () => {
    for (const field of DATA_FIELDS) {
      const value = `${fullQuote[field]}\u200b`;
      assert.throws(
        () => validateQuoteDataset([{ ...fullQuote, [field]: value }]),
        /invisible, control, or bidi/,
      );
    }
  });

  it("rejects doubled spaces in any field", () => {
    assert.throws(
      () =>
        validateQuoteDataset([
          { ...fullQuote, text: "Waste  no more time." },
        ]),
      /doubled spaces/,
    );
    assert.throws(
      () =>
        validateQuoteDataset([
          { ...fullQuote, author: "Marcus  Aurelius" },
        ]),
      /doubled spaces/,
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

  it("passes the full dataset validation", () => {
    assert.equal(validateQuoteDataset(quotes), quotes);
  });

  it("has only known fields, in every entry", () => {
    const known = new Set(DATA_FIELDS);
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
      assert.match(entry.url, HTTPS_URL_PATTERN, `${label(entry, i)} url`);
    });
  });

  it("keeps every quote short", () => {
    quotes.forEach((entry, i) => {
      const words = entry.text.split(/\s+/).length;
      assert.ok(
        words <= MAX_QUOTE_WORDS,
        `${label(entry, i)} has ${words} words; the limit is ${MAX_QUOTE_WORDS}`,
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
    quotes.forEach((entry, i) => {
      for (const [field, value] of Object.entries(entry)) {
        assert.doesNotMatch(
          value,
          INVISIBLE_CHARACTER_PATTERN,
          `${label(entry, i)} ${field}`,
        );
        assert.doesNotMatch(
          value,
          DOUBLED_SPACE_PATTERN,
          `${label(entry, i)} ${field}`,
        );
      }
    });
  });
});
