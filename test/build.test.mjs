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

  it("projects only displayed fields for the client bundle", () => {
    const slim = serializeQuotesForClient([
      { text: "One.", author: "Seneca" },
      {
        text: "Two.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
        translator: "George Long",
        url: "https://example.org",
      },
    ]);
    assert.deepEqual(slim, [
      { text: "One.", author: "Seneca" },
      {
        text: "Two.",
        author: "Marcus Aurelius",
        work: "Meditations",
        locator: "4.3",
      },
    ]);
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

  it("does not strip export-looking lines inside comments or strings", () => {
    const logic = [
      "/*",
      "export function commentedOut() {}",
      "*/",
      "const doc = `",
      "export const documented = 1;",
      "`;",
      "export function realExport() { return doc; }",
    ].join("\n");
    const app = [
      'import { realExport } from "./logic.js";',
      "const quoted = `",
      "export const inString = 2;",
      "`;",
      "/*",
      "export function alsoCommented() {}",
      "*/",
      "window.__stoicInit = () => realExport();",
    ].join("\n");
    const out = bundleAppJs(
      [{ text: "Test.", author: "Zeno" }],
      logic,
      app,
    );
    assert.match(out, /^export function commentedOut\(\) \{\}$/m);
    assert.match(out, /^export const documented = 1;$/m);
    assert.match(out, /^export const inString = 2;$/m);
    assert.match(out, /^export function alsoCommented\(\) \{\}$/m);
    assert.match(out, /^function realExport\(\)/m);
    assert.doesNotMatch(out, /^import /m);
  });
});
