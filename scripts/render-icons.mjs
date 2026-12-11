/**
 * Render PNG PWA icons and favicons from site/icon.svg using Playwright.
 *
 * Usage (inside the Playwright container with playwright-core available on NODE_PATH):
 *   docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/work -w /work \
 *     -e NODE_PATH=/work/.cache/pw/node_modules \
 *     mcr.microsoft.com/playwright:v1.66.0-noble node scripts/render-icons.mjs
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = resolve(ROOT, "site");
const SVG_PATH = resolve(SITE_DIR, "icon.svg");
const BG_COLOR = "#1d232a";

const OUTPUTS = [
  { file: "favicon-32x32.png", size: 32, scale: 1, background: "transparent" },
  { file: "apple-touch-icon.png", size: 180, scale: 0.84, background: BG_COLOR },
  { file: "icon-192.png", size: 192, scale: 1, background: "transparent" },
  { file: "icon-512.png", size: 512, scale: 1, background: "transparent" },
  // Maskable safe zone is an inscribed circle of diameter 80% (radius 204.8px);
  // a 54% square (276px) has half-diagonal ~195px, staying fully inside the safe zone.
  { file: "icon-512-maskable.png", size: 512, scale: 0.54, background: BG_COLOR },
];

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const candidate of [
    "playwright-core",
    "playwright",
    resolve(ROOT, ".cache/pw/node_modules/playwright-core"),
    resolve(ROOT, ".cache/pw/node_modules/playwright"),
  ]) {
    try {
      return require(candidate);
    } catch {
      // try next location
    }
  }
  throw new Error(
    "Playwright not found. Install playwright-core (e.g. in .cache/pw) or set NODE_PATH.",
  );
}

async function main() {
  const { chromium } = loadPlaywright();
  const svgMarkup = readFileSync(SVG_PATH, "utf8");
  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

  const browser = await chromium.launch();
  try {
    for (const spec of OUTPUTS) {
      const page = await browser.newPage({
        viewport: { width: spec.size, height: spec.size },
        deviceScaleFactor: 1,
      });
      const markSize = Math.round(spec.size * spec.scale);
      await page.setContent(
        `<!doctype html>
        <html>
          <body style="margin:0;width:${spec.size}px;height:${spec.size}px;display:flex;align-items:center;justify-content:center;background:${spec.background};overflow:hidden;">
            <img src="${svgDataUri}" width="${markSize}" height="${markSize}" alt="" style="display:block;" />
          </body>
        </html>`,
      );
      await page.screenshot({
        path: resolve(SITE_DIR, spec.file),
        omitBackground: spec.background === "transparent",
      });
      await page.close();
      console.log(`Rendered site/${spec.file} (${spec.size}x${spec.size})`);
    }
  } finally {
    await browser.close();
  }
}

await main();
