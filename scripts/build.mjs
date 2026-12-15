import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { formatCitation, normalizeHttpsUrl } from "../site/logic.js";
import {
  findQuoteDuplicates,
  findRosterAuthorErrors,
  validateQuotes,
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
  "fonts/satoshi-variable.woff2",
];

const ROOT_ASSETS = ["screenshot.png"];

const CITATION_LINK_CLASS =
  "underline decoration-white/40 underline-offset-2 hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
 * @param {Array<{ text: string, author: string, work?: string, locator?: string, translator?: string, url?: string }>} quotes
 */
export function serializeQuotesForClient(quotes) {
  return quotes.map((entry, index) => {
    const slim = { text: entry.text, author: entry.author };
    if (typeof entry.work === "string" && entry.work.trim()) {
      slim.work = entry.work.trim();
      if (typeof entry.locator === "string" && entry.locator.trim()) {
        slim.locator = entry.locator.trim();
      }
    }
    if (typeof entry.translator === "string" && entry.translator.trim()) {
      slim.translator = entry.translator.trim();
    }
    if (typeof entry.url === "string" && entry.url.trim()) {
      const url = normalizeHttpsUrl(entry.url);
      if (!url) {
        throw new Error(`quotes[${index}].url must be an https URL`);
      }
      slim.url = url;
    }
    return slim;
  });
}

/**
 * Render index.html with a build-time fallback quote for no-JS visitors.
 *
 * @param {string} template
 * @param {{ text: string, author: string, work?: string, locator?: string, translator?: string, url?: string }} fallbackQuote
 * @returns {string}
 */
export function renderIndexHtml(template, fallbackQuote) {
  const citation = formatCitation(fallbackQuote);
  let citationHtml = "";
  if (citation) {
    const sourceUrl = normalizeHttpsUrl(fallbackQuote.url);
    const escapedCitation = escapeHtml(citation);
    citationHtml = sourceUrl
      ? `<a class="${CITATION_LINK_CLASS}" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapedCitation}<span class="sr-only"> (opens in a new tab)</span></a>`
      : escapedCitation;
  }
  return template
    .replaceAll("{{FALLBACK_TEXT}}", () => escapeHtml(fallbackQuote.text))
    .replaceAll("{{FALLBACK_AUTHOR}}", () => escapeHtml(fallbackQuote.author))
    .replaceAll("{{FALLBACK_CITATION}}", () => citationHtml)
    .replaceAll("{{FALLBACK_CITATION_ATTR}}", () => (citation ? "" : " hidden"));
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
  const cleanLogic = logicSource.replace(/^export\s+/gm, "");
  const cleanApp = appSource.replace(/^import\s+[^\n]+;\r?\n+/gm, "");
  const dataJson = JSON.stringify(serializeQuotesForClient(quotes));
  return `"use strict";\n(() => {\nconst QUOTES = ${dataJson};\n${cleanLogic}\n${cleanApp}\n})();\n`;
}

export function build() {
  const quotes = validateQuotes(JSON.parse(readFileSync(QUOTES_PATH, "utf8")));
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
    const destination = resolve(DIST_DIR, filename);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(resolve(SITE_DIR, filename), destination);
  }
  for (const filename of ROOT_ASSETS) {
    copyFileSync(resolve(ROOT, filename), resolve(DIST_DIR, filename));
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  build();
}
