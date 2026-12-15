import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { formatCitation } from "../site/logic.js";
import {
  findQuoteDuplicates,
  findRosterAuthorErrors,
  validateQuoteDataset,
} from "./validate.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = resolve(ROOT, "site");
const DIST_DIR = resolve(ROOT, "dist");
const QUOTES_PATH = resolve(ROOT, "data/quotes.json");

const STATIC_ASSETS = [
  "sw.js",
  "manifest.json",
  "icon.svg",
  "favicon-32x32.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-512-maskable.png",
];

/**
 * Escape text for safe interpolation inside HTML text nodes.
 *
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Project quote entries to the fields used at runtime.
 *
 * @param {Array<{ text: string, author: string, work?: string, locator?: string }>} quotes
 */
export function serializeQuotesForClient(quotes) {
  return quotes.map((entry) => {
    const slim = { text: entry.text, author: entry.author };
    if (typeof entry.work === "string" && entry.work.trim()) {
      slim.work = entry.work.trim();
      if (typeof entry.locator === "string" && entry.locator.trim()) {
        slim.locator = entry.locator.trim();
      }
    }
    return slim;
  });
}

/**
 * Render index.html with a build-time fallback quote for no-JS visitors.
 *
 * @param {string} template
 * @param {{ text: string, author: string, work?: string, locator?: string }} fallbackQuote
 * @returns {string}
 */
export function renderIndexHtml(template, fallbackQuote) {
  const citation = formatCitation(fallbackQuote);
  return template
    .replaceAll("{{FALLBACK_TEXT}}", escapeHtml(fallbackQuote.text))
    .replaceAll("{{FALLBACK_AUTHOR}}", escapeHtml(fallbackQuote.author))
    .replaceAll("{{FALLBACK_CITATION}}", escapeHtml(citation))
    .replaceAll("{{FALLBACK_CITATION_ATTR}}", citation ? "" : " hidden");
}

/**
 * Strip top-level `export` prefixes and `import` lines while leaving comments
 * and string/template literals untouched.
 *
 * The non-code alternatives come first so their contents are returned as a
 * single match and never reconsidered for module syntax.
 *
 * @param {string} source
 * @returns {string}
 */
function stripModuleSyntax(source) {
  const pattern =
    /\/\/[^\n\r]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n\r])*'|"(?:\\.|[^"\\\n\r])*"|`(?:\\.|[^`\\])*`|^export[ \t]+|^import\s+[^\n]+;[ \t]*(?:\r?\n)*/gm;
  return source.replace(pattern, (match) =>
    /^export[ \t]+/.test(match) || /^import\s/.test(match) ? "" : match,
  );
}

/**
 * Combine client quotes data, pure logic, and app wiring into a single classic script.
 *
 * @param {Array<{ text: string, author: string, work?: string, locator?: string }>} quotes
 * @param {string} logicSource
 * @param {string} appSource
 * @returns {string}
 */
export function bundleAppJs(quotes, logicSource, appSource) {
  const cleanLogic = stripModuleSyntax(logicSource);
  const cleanApp = stripModuleSyntax(appSource);
  const dataJson = JSON.stringify(serializeQuotesForClient(quotes));
  return `"use strict";\n(() => {\nconst QUOTES = ${dataJson};\n${cleanLogic}\n${cleanApp}\n})();\n`;
}

export function build() {
  const quotes = validateQuoteDataset(
    JSON.parse(readFileSync(QUOTES_PATH, "utf8")),
  );
  const authors = findRosterAuthorErrors(quotes);
  if (authors.length > 0) {
    throw new Error(authors[0].message);
  }
  const duplicates = findQuoteDuplicates(quotes);
  if (duplicates.length > 0) {
    throw new Error(duplicates[0].message);
  }

  rmSync(DIST_DIR, { recursive: true, force: true });
  mkdirSync(DIST_DIR, { recursive: true });

  const tailwindBin = resolve(
    ROOT,
    "node_modules/.bin",
    process.platform === "win32" ? "tailwindcss.cmd" : "tailwindcss",
  );
  execFileSync(
    tailwindBin,
    [
      "-i",
      resolve(SITE_DIR, "styles.css"),
      "-o",
      resolve(DIST_DIR, "styles.css"),
      "--minify",
    ],
    { cwd: ROOT, stdio: "inherit" },
  );

  const indexTemplate = readFileSync(resolve(SITE_DIR, "index.html"), "utf8");
  writeFileSync(
    resolve(DIST_DIR, "index.html"),
    renderIndexHtml(indexTemplate, quotes[0]),
  );

  const logicSource = readFileSync(resolve(SITE_DIR, "logic.js"), "utf8");
  const appSource = readFileSync(resolve(SITE_DIR, "app.js"), "utf8");
  writeFileSync(
    resolve(DIST_DIR, "app.js"),
    bundleAppJs(quotes, logicSource, appSource),
  );

  for (const filename of STATIC_ASSETS) {
    copyFileSync(resolve(SITE_DIR, filename), resolve(DIST_DIR, filename));
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  build();
}
