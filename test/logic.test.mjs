import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatCitation,
  normalizeHttpsUrl,
  pickNextIndex,
} from "../site/logic.js";

describe("pickNextIndex", () => {
  it("throws when count is not a positive integer", () => {
    assert.throws(() => pickNextIndex(0), RangeError);
    assert.throws(() => pickNextIndex(-3), RangeError);
    assert.throws(() => pickNextIndex(1.5), RangeError);
  });

  it("returns 0 when there is only one quote", () => {
    assert.equal(pickNextIndex(1, null, () => 0.5), 0);
    assert.equal(pickNextIndex(1, 0, () => 0.5), 0);
  });

  it("picks across the full range when currentIndex is null", () => {
    assert.equal(pickNextIndex(4, null, () => 0), 0);
    assert.equal(pickNextIndex(4, null, () => 0.5), 2);
    assert.equal(pickNextIndex(4, null, () => 0.999999), 3);
  });

  it("never returns currentIndex when count > 1", () => {
    const count = 5;
    for (let current = 0; current < count; current += 1) {
      const seen = new Set();
      for (let step = 0; step < 100; step += 1) {
        const next = pickNextIndex(count, current, () => step / 100);
        assert.notEqual(next, current);
        assert.ok(next >= 0 && next < count);
        seen.add(next);
      }
      assert.equal(seen.size, count - 1);
    }
  });

  it("alternates cleanly with two quotes", () => {
    assert.equal(pickNextIndex(2, 0, () => 0), 1);
    assert.equal(pickNextIndex(2, 0, () => 0.99), 1);
    assert.equal(pickNextIndex(2, 1, () => 0), 0);
    assert.equal(pickNextIndex(2, 1, () => 0.99), 0);
  });

  it("clamps cleanly if random returns 1", () => {
    assert.equal(pickNextIndex(3, null, () => 1), 2);
    assert.equal(pickNextIndex(3, 2, () => 1), 1);
    assert.equal(pickNextIndex(3, 0, () => 1), 2);
  });
});

describe("formatCitation", () => {
  it("returns empty string when work is absent or blank", () => {
    assert.equal(formatCitation(null), "");
    assert.equal(formatCitation({ text: "x", author: "Seneca" }), "");
    assert.equal(formatCitation({ work: "" }), "");
    assert.equal(formatCitation({ work: "   " }), "");
    assert.equal(formatCitation({ locator: "4.3" }), "");
  });

  it("returns work alone when locator is absent or blank", () => {
    assert.equal(formatCitation({ work: "Meditations" }), "Meditations");
    assert.equal(
      formatCitation({ work: "  Meditations  ", locator: "  " }),
      "Meditations",
    );
  });

  it("formats work, locator, and translator together", () => {
    assert.equal(
      formatCitation({
        text: "Retreat into yourself.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
        translator: "  C. R. Haines (1916)  ",
        url: "https://example.org/meditations",
      }),
      "Meditations 4.3 · C. R. Haines (1916)",
    );
  });

  it("omits a blank translator and ignores translator without work", () => {
    assert.equal(
      formatCitation({
        work: "Meditations",
        locator: "4.3",
        translator: "   ",
      }),
      "Meditations 4.3",
    );
    assert.equal(formatCitation({ translator: "C. R. Haines (1916)" }), "");
  });
});

describe("normalizeHttpsUrl", () => {
  it("returns trimmed https urls", () => {
    assert.equal(
      normalizeHttpsUrl("  https://example.org/meditations?q=1  "),
      "https://example.org/meditations?q=1",
    );
  });

  it("rejects missing, malformed, and non-https urls", () => {
    for (const value of [
      null,
      undefined,
      "",
      "   ",
      "http://example.org",
      "javascript:alert(1)",
      "data:text/html,hi",
      "not a url",
    ]) {
      assert.equal(normalizeHttpsUrl(value), "");
    }
  });
});
