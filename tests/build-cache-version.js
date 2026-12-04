const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const toolPages = require(path.join(root, "tool-pages.js"));
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

execFileSync(process.execPath, [path.join(root, "build.js")], {
  cwd: root,
  stdio: "inherit"
});

const html = fs.readFileSync(path.join(root, "dist", "index.html"), "utf8");
const serviceWorker = fs.readFileSync(path.join(root, "dist", "sw.js"), "utf8");
const sitemap = fs.readFileSync(path.join(root, "dist", "sitemap.xml"), "utf8");
const sourceSitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
const robots = fs.readFileSync(path.join(root, "dist", "robots.txt"), "utf8");
const headers = fs.readFileSync(path.join(root, "_headers"), "utf8");
const buildId = html.match(/<meta name="handy-build" content="([a-f0-9]{12})">/)?.[1];
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);

assert(buildId, "The production HTML should expose its build ID.");
assert(
  serviceWorker.includes(`const CACHE_NAME = "handy-${buildId}";`),
  "The production service-worker cache should match the app build ID."
);
assert.match(html, /<link rel="canonical" href="https:\/\/usehandy\.online\/">/);
assert.match(html, /<meta property="og:image" content="https:\/\/usehandy\.online\/social-preview\.svg">/);
assert.match(html, /<meta name="twitter:image" content="https:\/\/usehandy\.online\/social-preview\.svg">/);
const websiteStructuredData = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
assert(websiteStructuredData, "The homepage should include website structured data.");
const websiteGraph = JSON.parse(websiteStructuredData)["@graph"];
assert.equal(
  websiteGraph.find((item) => item["@type"] === "WebSite")?.url,
  "https://usehandy.online/"
);
assert.equal(
  websiteGraph.find((item) => item["@type"] === "ItemList")?.numberOfItems,
  11
);
assert.match(sitemap, /<loc>https:\/\/usehandy\.online\/<\/loc>/);
assert.deepEqual(
  sitemapUrls,
  ["https://usehandy.online/", ...toolPages.map(({ slug }) => `https://usehandy.online/${slug}/`)],
  "The sitemap should list the homepage and every generated SEO page exactly once."
);
assert.doesNotMatch(sitemap, /<lastmod>/, "The sitemap should not claim unchanged pages were modified at build time.");
assert.doesNotMatch(sourceSitemap, /<lastmod>/, "The checked-in sitemap should not contain misleading modification dates.");
assert.match(robots, /^User-agent: \*\r?\nAllow: \/\r?\n\r?\nSitemap: https:\/\/usehandy\.online\/sitemap\.xml\r?\n?$/);
assert.match(html, /<a href="\/learn\/" class="learn-link">Explore guides/);
assert.match(html, /<a class="brand" href="\/"/);
for (const page of toolPages) {
  const pageHtml = fs.readFileSync(path.join(root, "dist", page.slug, "index.html"), "utf8");
  const canonical = `https://usehandy.online/${page.slug}/`;
  const structuredData = pageHtml.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];

  assert(pageHtml.includes(`<title>${escapeHtml(page.title)}</title>`));
  assert(pageHtml.includes(`<meta name="description" content="${escapeHtml(page.description)}">`));
  assert(pageHtml.includes(`<link rel="canonical" href="${canonical}">`));
  assert(pageHtml.includes(`<a class="tool-jump" href="#interactive-tool">Use ${escapeHtml(page.name)}</a>`));
  assert(pageHtml.includes(`<section class="tool-area" id="interactive-tool" aria-label="Interactive ${escapeHtml(page.name)}">`));
  assert(pageHtml.includes(`<meta property="og:url" content="${canonical}">`));
  assert.match(pageHtml, /<meta name="twitter:card" content="summary_large_image">/);
  assert(structuredData, `Generated page ${page.slug} should include structured data.`);
  assert.equal(JSON.parse(structuredData)["@graph"][0].url, canonical);
}
for (const assetPath of [
  ...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map(([, src]) => new URL(src, "https://handy.example").pathname),
  "/account.js",
  "/trip-sharing-itinerary.js",
  "/trip-print.js",
  "/password-generator.js",
  "/color-converter.js"
]) {
  const escapedPath = assetPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(
    headers,
    new RegExp(`^${escapedPath}\\r?\\n\\s+Cache-Control: public, max-age=31536000, immutable$`, "m"),
    `Production script ${assetPath} must use immutable caching.`
  );
}

console.log("Production build fingerprint, metadata, and script caching are valid.");
