import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const index = read("../site/index.html");
const app = read("../site/app.js");
const styles = read("../site/styles.css");
const sw = read("../site/sw.js");

const cspMatch = index.match(
  /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/i,
);
assert.ok(cspMatch, "site/index.html must include a CSP meta tag");
const csp = cspMatch[1];

function directive(name) {
  const match = csp.match(new RegExp(`(?:^|;)\\s*${name}\\s+([^;]*)`));
  assert.ok(match, `CSP is missing ${name}`);
  return match[1].trim().split(/\s+/);
}

function inlineHashes(tag) {
  const re = new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const hashes = [];
  for (const match of index.matchAll(re)) {
    if (tag === "script" && /\bsrc\s*=/.test(match[1])) continue;
    const hash = createHash("sha256").update(match[2]).digest("base64");
    hashes.push(`'sha256-${hash}'`);
  }
  return hashes.sort();
}

function cspHashes(name) {
  return directive(name)
    .filter((token) => token.startsWith("'sha256-"))
    .sort();
}

describe("Content Security Policy", () => {
  it("hashes match the inline style blocks", () => {
    assert.deepEqual(cspHashes("style-src"), inlineHashes("style"));
  });

  it("hashes match the inline script blocks", () => {
    assert.deepEqual(cspHashes("script-src"), inlineHashes("script"));
  });

  it("keeps defaults same-origin and locks down active content", () => {
    assert.deepEqual(directive("default-src"), ["'self'"]);
    assert.deepEqual(directive("object-src"), ["'none'"]);
    assert.deepEqual(directive("base-uri"), ["'self'"]);
    assert.deepEqual(directive("form-action"), ["'none'"]);
    assert.ok(directive("font-src").includes("'self'"));
    assert.ok(directive("worker-src").includes("'self'"));
    assert.doesNotMatch(csp, /https?:\/\//);
  });
});

describe("self-hosted Satoshi font", () => {
  it("is present in site/fonts/ and referenced locally", () => {
    assert.ok(
      existsSync(new URL("../site/fonts/satoshi-variable.woff2", import.meta.url)),
      "site/fonts/satoshi-variable.woff2 is missing",
    );
    assert.match(
      styles,
      /@font-face\s*\{[^}]*font-family:\s*"Satoshi"[^}]*url\("\.\/fonts\/satoshi-variable\.woff2"\)[^}]*font-weight:\s*300 900[^}]*font-style:\s*normal[^}]*font-display:\s*swap/s,
    );
  });

  it("is preloaded locally and loaded from no third-party origin", () => {
    assert.match(
      index,
      /<link\s+rel="preload"\s+href="\.\/fonts\/satoshi-variable\.woff2"\s+as="font"\s+type="font\/woff2"\s+crossorigin\s*\/>/,
    );
    assert.doesNotMatch(index, /fontshare\.com/i);
  });
});

describe("service worker cache", () => {
  const precacheMatch = sw.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
  const precache = [...precacheMatch[1].matchAll(/"(\.\/[^"]*)"/g)].map(
    (match) => match[1],
  );

  it("precaches the app shell, font, and all PWA icons", () => {
    assert.deepEqual(precache, [
      "./",
      "./styles.css",
      "./app.js",
      "./manifest.json",
      "./fonts/satoshi-variable.woff2",
      "./icon.svg",
      "./favicon-32x32.png",
      "./apple-touch-icon.png",
      "./icon-192.png",
      "./icon-512.png",
      "./icon-512-maskable.png",
    ]);
  });

  it("uses a new cache version and limits writes to allowlisted URLs", () => {
    const version = sw.match(/const CACHE = "stoic-quotes-v(\d+)";/);
    assert.ok(version && Number(version[1]) > 3);
    assert.match(sw, /isCacheable\(response\) && isAppShell\(url\)/);
  });
});

describe("deferred app initialization", () => {
  it("loads app.js with defer", () => {
    assert.match(index, /<script\s+src="\.\/app\.js"\s+defer\s*><\/script>/);
  });

  it("runs initialization after DOMContentLoaded while keeping __stoicInit", () => {
    const inline = index.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/);
    assert.ok(inline, "missing inline init script");
    assert.match(inline[1], /DOMContentLoaded/);
    assert.match(inline[1], /window\.__stoicInit/);
  });
});

describe("quote stage reservation", () => {
  it("uses one hidden offscreen sizer instead of per-quote DOM copies", () => {
    assert.doesNotMatch(app, /quote-sizers/);
    assert.match(styles, /\.quote-sizer\s*\{/);
  });

  it("caps the reserved height against the viewport", () => {
    assert.match(styles, /--quote-reserved-height/);
    assert.match(styles, /calc\(100svh - 11rem\)/);
  });

  it("remeasures after fonts load and on debounced viewport changes", () => {
    assert.match(app, /document\.fonts\.ready/);
    assert.match(app, /"orientationchange"/);
    assert.match(app, /setTimeout\(measure, RESIZE_DEBOUNCE_MS\)/);
  });

  it("leaves no-JS markup untouched", () => {
    assert.doesNotMatch(index, /id="quote-stage"[^>]*style=/);
  });
});
