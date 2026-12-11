import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { validateQuotes } from "../scripts/validate.mjs";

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

describe("data/quotes.json", () => {
  it("parses as valid JSON and passes structural validation", () => {
    const raw = readFileSync(QUOTES_PATH, "utf8");
    const parsed = JSON.parse(raw);
    const validated = validateQuotes(parsed);
    assert.ok(validated.length > 0);
  });
});
