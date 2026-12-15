import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const workflow = read("../.github/workflows/gh-pages.yml");
const index = read("../site/index.html");

// The Cloudflare zone is shared with other sites, so a deploy may clear only
// this site's host. Purging the whole zone would empty their caches too.
describe("Cloudflare purge after a deploy", () => {
  it("never purges the whole zone", () => {
    assert.doesNotMatch(
      workflow,
      /purge_everything/,
      "Purge hosts for SITE_HOST. purge_everything clears every site on the zone.",
    );
  });

  it("sends one purge request, for SITE_HOST alone", () => {
    // The line as the workflow's shell reads it; ${SITE_HOST} is the shell's.
    const expected = '--data "{\\"hosts\\":[\\"${SITE_HOST}\\"]}" \\';
    const requests = workflow.match(/^\s*--data .*$/gm) ?? [];
    assert.deepEqual(
      requests.map((line) => line.trim()),
      [expected],
      'The purge request must send {"hosts":["${SITE_HOST}"]}.',
    );
    assert.equal(workflow.match(/\/purge_cache/g)?.length, 1);
  });

  it("names the host the site is served at", () => {
    // There is no CNAME file; the og:url meta tag names the site's address.
    const ogUrl = index.match(/<meta property="og:url" content="([^"]+)"/);
    assert.ok(ogUrl, "site/index.html has no og:url meta tag.");
    const hosts = [...workflow.matchAll(/^\s*SITE_HOST: (\S+)$/gm)].map((m) => m[1]);
    assert.deepEqual(hosts, [new URL(ogUrl[1]).host]);
  });
});
