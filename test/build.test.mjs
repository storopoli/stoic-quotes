import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  bundleAppJs,
  escapeHtml,
  renderIndexHtml,
  serializeQuotesForClient,
} from "../scripts/build.mjs";

describe("build helpers", () => {
  it("escapes HTML special characters", () => {
    assert.equal(
      escapeHtml(`<script>"&'</script>`),
      "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
    );
  });

  it("renders fallback quote without citation as hidden", () => {
    const tpl =
      "<p>{{FALLBACK_TEXT}}</p><p>{{FALLBACK_AUTHOR}}</p><p{{FALLBACK_CITATION_ATTR}}>{{FALLBACK_CITATION}}</p>";
    const html = renderIndexHtml(tpl, {
      text: "A < B & C",
      author: "Zeno",
    });
    assert.equal(
      html,
      "<p>A &lt; B &amp; C</p><p>Zeno</p><p hidden></p>",
    );
  });

  it("renders fallback quote with citation visible", () => {
    const tpl =
      "<p>{{FALLBACK_TEXT}}</p><p>{{FALLBACK_AUTHOR}}</p><p{{FALLBACK_CITATION_ATTR}}>{{FALLBACK_CITATION}}</p>";
    const html = renderIndexHtml(tpl, {
      text: "Retreat into yourself.",
      author: "Marcus Aurelius",
      work: "Meditations",
      locator: "4.3",
    });
    assert.equal(
      html,
      "<p>Retreat into yourself.</p><p>Marcus Aurelius</p><p>Meditations 4.3</p>",
    );
  });

  it("renders fallback citation with translator and safe source link", () => {
    const tpl =
      "<p>{{FALLBACK_TEXT}}</p><p>{{FALLBACK_AUTHOR}}</p><p{{FALLBACK_CITATION_ATTR}}>{{FALLBACK_CITATION}}</p>";
    const html = renderIndexHtml(tpl, {
      text: "Retreat into yourself.",
      author: "Marcus Aurelius",
      work: "Meditations",
      locator: "4.3",
      translator: "C. R. Haines (1916)",
      url: "https://example.org/meditations?a=1&b=2",
    });
    assert.match(
      html,
      /<p>Marcus Aurelius<\/p><p><a class="[^"]+" href="https:\/\/example\.org\/meditations\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">Meditations 4\.3 · C\. R\. Haines \(1916\)<span class="sr-only"> \(opens in a new tab\)<\/span><\/a><\/p>$/,
    );
  });

  it("does not link a fallback citation to a non-https url", () => {
    const tpl = "<p{{FALLBACK_CITATION_ATTR}}>{{FALLBACK_CITATION}}</p>";
    const html = renderIndexHtml(tpl, {
      text: "Retreat into yourself.",
      author: "Marcus Aurelius",
      work: "Meditations",
      locator: "4.3",
      translator: "C. R. Haines (1916)",
      url: "javascript:alert(1)",
    });
    assert.equal(
      html,
      "<p>Meditations 4.3 · C. R. Haines (1916)</p>",
    );
  });

  it("projects displayed fields, including translator and url, for the client", () => {
    const slim = serializeQuotesForClient([
      { text: "One.", author: "Seneca" },
      {
        text: "Two.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
        translator: "  George Long  ",
        url: "  https://example.org/source  ",
      },
    ]);
    assert.deepEqual(slim, [
      { text: "One.", author: "Seneca" },
      {
        text: "Two.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
        translator: "George Long",
        url: "https://example.org/source",
      },
    ]);
  });

  it("rejects non-https source urls in the client payload", () => {
    for (const url of [
      "http://example.org",
      "javascript:alert(1)",
      "not a url",
    ]) {
      assert.throws(
        () =>
          serializeQuotesForClient([
            { text: "One.", author: "Seneca", url },
          ]),
        /url must be an https URL/,
      );
    }
  });

  it("bundles quotes and strips module syntax", () => {
    const out = bundleAppJs(
      [{ text: "Test.", author: "Zeno" }],
      "export function pickNextIndex() { return 0; }",
      'import { pickNextIndex } from "./logic.js";\nwindow.__stoicInit = () => pickNextIndex();',
    );
    assert.doesNotMatch(out, /^export /m);
    assert.doesNotMatch(out, /^import /m);
    assert.match(out, /const QUOTES = \[\{"text":"Test\.","author":"Zeno"\}\];/);
  });
});
