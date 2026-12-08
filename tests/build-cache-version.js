const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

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
const adDist = path.join(root, "ad-dist");
const adDistHeaders = fs.readFileSync(path.join(adDist, "_headers"), "utf8");
const globalCsp = headers.match(/^  Content-Security-Policy: ([^\r\n]+)$/m)?.[1];
const buildId = html.match(/<meta name="handy-build" content="([a-f0-9]{12})">/)?.[1];
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const appStyleLoader = fs.readFileSync(path.join(root, "dist", "app-style-loader.js"), "utf8");
const appScriptLoader = fs.readFileSync(path.join(root, "dist", "app-script-loader.js"), "utf8");

assert(buildId, "The production HTML should expose its build ID.");
assert(
  serviceWorker.includes(`const CACHE_NAME = "handy-${buildId}";`),
  "The production service-worker cache should match the app build ID."
);
assert.match(html, /<script src="\/app-style-loader\.js\?v=[a-f0-9]{12}"><\/script>/);
assert.match(html, /<script src="\/app-script-loader\.js\?v=[a-f0-9]{12}"><\/script>/);
assert.match(appStyleLoader, /styles-home\.css/);
assert.match(appStyleLoader, /styles\.css/);
assert.match(appScriptLoader, /travel-kit-app\.js/);
assert.match(appScriptLoader, /\/script\.js/);
assert.match(html, /<link rel="canonical" href="https:\/\/usehandy\.online\/">/);
assert.match(html, /<title>Free Online Tools: Calculator, Converter &amp; More \| UseHandy<\/title>/);
const homepageDescription = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
assert(homepageDescription && homepageDescription.length <= 160, "Homepage description should fit a typical search snippet.");
assert.match(html, /<meta property="og:image" content="https:\/\/usehandy\.online\/social-preview\.svg">/);
assert.match(html, /<meta name="twitter:image" content="https:\/\/usehandy\.online\/social-preview\.svg">/);
assert.match(html, /<meta name="handy-turnstile-site-key" content="0x4AAAAAAGg4ZDPXlljD-2qd">/);
assert.match(headers, /script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
assert.match(headers, /connect-src [^;]*https:\/\/challenges\.cloudflare\.com/);
assert.match(headers, /frame-src [^;]*https:\/\/challenges\.cloudflare\.com/);
const websiteStructuredData = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
assert(websiteStructuredData, "The homepage should include website structured data.");
const websiteGraph = JSON.parse(websiteStructuredData)["@graph"];
assert.equal(
  websiteGraph.find((item) => item["@type"] === "WebSite")?.url,
  "https://usehandy.online/"
);
assert.equal(
  websiteGraph.find((item) => item["@type"] === "ItemList")?.numberOfItems,
  14
);
const toolsPage = fs.readFileSync(path.join(root, "dist", "tools", "index.html"), "utf8");
assert.match(toolsPage, /<title>Free Online Tools Directory \| UseHandy<\/title>/);
assert.match(toolsPage, /<link rel="canonical" href="https:\/\/usehandy\.online\/tools\/">/);
assert.match(toolsPage, /<body class="tools-directory">/);
assert.match(toolsPage, /<link rel="stylesheet" href="\/styles\.css\?v=[a-f0-9]{12}">/);
assert.match(toolsPage, /<script src="\/tools-directory\.js\?v=[a-f0-9]{12}" defer><\/script>/);
assert.match(toolsPage, /<h1>All Free Online Tools<\/h1>/);
const toolsDescription = toolsPage.match(/<meta name="description" content="([^"]+)">/)?.[1];
assert(toolsDescription && toolsDescription.length <= 160, "Tools directory description should fit a typical search snippet.");
const toolsStructuredData = JSON.parse(
  toolsPage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || "null"
);
assert.equal(toolsStructuredData["@type"], "CollectionPage");
assert.equal(toolsStructuredData.mainEntity.numberOfItems, 14);
const listedToolUrls = toolsStructuredData.mainEntity.itemListElement.map((item) => item.url);
for (const url of listedToolUrls) {
  assert(toolsPage.includes(`href="${new URL(url).pathname}"`), `Tools directory should link to ${url}.`);
}
assert.equal((toolsPage.match(/class="tool-card"/g) || []).length, 14);
assert.match(serviceWorker, /"\/tools\/"/);
assert.match(serviceWorker, /"\/tools-directory\.js"/);
assert.match(serviceWorker, /"\/merge-pdf\/"/);
assert.match(serviceWorker, /"\/merge-pdf\.js"/);
assert.match(serviceWorker, /"\/merge-pdf\.css"/);
assert.match(serviceWorker, /"\/compress-pdf\/"/);
assert.match(serviceWorker, /"\/vendor\/pdf.worker.min.mjs"/);
assert.match(html, /<aside class="ad-banner-bottom" id="adsterra-banner" aria-label="Advertisement">/);
assert.match(sitemap, /<loc>https:\/\/usehandy\.online\/<\/loc>/);
assert.deepEqual(
  sitemapUrls,
  ["https://usehandy.online/", "https://usehandy.online/tools/", ...toolPages.map(({ slug }) => `https://usehandy.online/${slug}/`)],
  "The sitemap should list the homepage and every generated SEO page exactly once."
);
assert.doesNotMatch(sitemap, /<lastmod>/, "The sitemap should not claim unchanged pages were modified at build time.");
assert.doesNotMatch(sourceSitemap, /<lastmod>/, "The checked-in sitemap should not contain misleading modification dates.");
assert.match(robots, /^User-agent: \*\r?\nAllow: \/\r?\n\r?\nSitemap: https:\/\/usehandy\.online\/sitemap\.xml\r?\n?$/);
assert.match(html, /<a href="\/learn\/" class="learn-link">Explore guides/);
assert.match(html, /<a href="\/merge-pdf\/">Merge PDF files in your browser<\/a>/);
assert.match(html, /<a href="\/compress-pdf\/">Compress PDF files in your browser<\/a>/);
assert.match(html, /<a class="brand" href="\/"/);
assert.match(headers, /script-src 'self' https:\/\/bauval\.org https:\/\/static\.cloudflareinsights\.com/);
assert(globalCsp, "The site-wide Content Security Policy should be present.");
assert.doesNotMatch(globalCsp, /script-src[^;]*'unsafe-(?:inline|eval)'/);
assert.match(headers, /frame-src 'self' https:\/\/bauval\.org https:\/\/handy-ads\.pages\.dev/);
assert.match(headers, /connect-src[^;]*https:\/\/bauval\.org/);
for (const page of toolPages) {
  const pageHtml = fs.readFileSync(path.join(root, "dist", page.slug, "index.html"), "utf8");
  const canonical = `https://usehandy.online/${page.slug}/`;
  const structuredData = pageHtml.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];

  assert(pageHtml.includes(`<title>${escapeHtml(page.title)}</title>`));
  assert(pageHtml.includes(`<meta name="description" content="${escapeHtml(page.description)}">`));
  assert(pageHtml.includes(`<link rel="canonical" href="${canonical}">`));
  assert(pageHtml.includes(`<script src="/tool-theme.js?v=${buildId}"></script>`));
  assert(pageHtml.includes('id="siteThemeToggle"'));
  assert(pageHtml.includes(`<a class="tool-jump" href="#interactive-tool">Use ${escapeHtml(page.name)}</a>`));
  assert(pageHtml.includes(`<section class="tool-area" id="interactive-tool" aria-label="Interactive ${escapeHtml(page.name)}">`));
  assert(pageHtml.includes(`<meta property="og:url" content="${canonical}">`));
  assert.match(pageHtml, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(pageHtml, /<a href="\/tools\/"(?: aria-current="page")?>Tools<\/a>/);
  assert.doesNotMatch(pageHtml, /href="\/#tools"/);
  assert(structuredData, `Generated page ${page.slug} should include structured data.`);
  assert.equal(JSON.parse(structuredData)["@graph"][0].url, canonical);
  assert(pageHtml.includes('<aside class="ad-banner-bottom" id="adsterra-banner" aria-label="Advertisement">'));
  assert(pageHtml.includes('<script src="/ad-loader.js?v='));
  assert.doesNotMatch(pageHtml, /<script>\s*atOptions\s*=/);
  if (page.interactiveMarkupPath) {
    assert.match(pageHtml, /<div class="merge-pdf-tool" id="mergePdfTool">/);
    assert(pageHtml.includes(`<script src="/merge-pdf.js?v=${buildId}" defer></script>`));
    assert(pageHtml.includes(`<link rel="stylesheet" href="/merge-pdf.css?v=${buildId}">`));
    assert.doesNotMatch(pageHtml, /<iframe[^>]+title="Interactive Merge PDF"/);
  }
  if (page.slug === "compress-pdf") {
    const compressionHtml = fs.readFileSync(path.join(root, "dist", "compress-pdf-tool.html"), "utf8");
    assert(compressionHtml.includes(`<meta name="handy-build" content="${buildId}">`));
    assert(compressionHtml.includes(`<script type="module" src="/compress-pdf-tool.js?v=${buildId}"></script>`));
    assert(compressionHtml.includes(`<link rel="stylesheet" href="/compress-pdf-tool.css?v=${buildId}">`));
    assert.doesNotMatch(compressionHtml, /BUILD_ID/);
  }
}
const adLoader = fs.readFileSync(path.join(root, "ad-loader.js"), "utf8");
const adFrame = fs.readFileSync(path.join(root, "dist", "ad-frame", "index.html"), "utf8");
const adDeploymentFrame = fs.readFileSync(path.join(adDist, "ad-frame", "index.html"), "utf8");
const adDeploymentLoader = fs.readFileSync(path.join(adDist, "ad-loader.js"), "utf8");
const adLoaderVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(root, "dist", "ad-loader.js")))
  .digest("hex")
  .slice(0, 12);
assert.match(adLoader, /usehandy\.online/);
assert.match(adLoader, /handy-ads\.pages\.dev/);
assert.match(adLoader, /https:\/\/bauval\.org\/22\/5328d0f437aa3959075485df90831b7d/);
assert.match(adLoader, /sandbox/);
assert.match(adFrame, /<aside id="adsterra-banner" aria-label="Advertisement"><\/aside>/);
assert(adFrame.includes(`<script src="/ad-loader.js?v=${adLoaderVersion}" defer></script>`));
assert(!fs.existsSync(path.join(root, "dist", "ad-frame.html")));
assert.deepEqual(fs.readdirSync(adDist).sort(), ["_headers", "ad-frame", "ad-loader.js"]);
assert.deepEqual(fs.readdirSync(path.join(adDist, "ad-frame")), ["index.html"]);
assert.equal(adDeploymentFrame, adFrame);
assert.equal(adDeploymentLoader, fs.readFileSync(path.join(root, "dist", "ad-loader.js"), "utf8"));
assert.match(adDistHeaders, /^\/\*\r?\n/);
assert.match(adDistHeaders, /frame-ancestors 'self' https:\/\/usehandy\.online https:\/\/www\.usehandy\.online/);
assert.match(adDistHeaders, /script-src 'self' 'unsafe-inline' 'unsafe-eval' https:\/\/bauval\.org/);
assert.match(
  headers,
  /\/ad-frame\/\r?\n\s+! X-Frame-Options\r?\n\s+! Content-Security-Policy\r?\n\s+Content-Security-Policy:[^\r\n]*frame-ancestors 'self' https:\/\/usehandy\.online https:\/\/www\.usehandy\.online; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:\/\/bauval\.org https:\/\/static\.cloudflareinsights\.com/
);
const adFrameCsp = headers.match(/\/ad-frame\/\r?\n\s+! X-Frame-Options\r?\n\s+! Content-Security-Policy\r?\n\s+Content-Security-Policy: ([^\r\n]+)/)?.[1];
assert(adFrameCsp, "The isolated ad frame should have its own CSP.");
assert.match(adFrameCsp, /connect-src[^;]*https:\/\/static\.cloudflareinsights\.com/);
assert.match(adFrameCsp, /connect-src 'self'/);
assert.doesNotMatch(
  globalCsp,
  /script-src[^;]*'unsafe-inline'/,
  "Inline scripts must remain blocked outside the isolated ad frame."
);
assert.doesNotMatch(
  globalCsp,
  /script-src[^;]*'unsafe-eval'/,
  "Dynamic evaluation must remain blocked outside the isolated ad frame."
);
assert(serviceWorker.includes('"/ad-loader.js"'), "The ad loader should be available offline.");
for (const { hostname, pathname, expectedFrames, expectedScripts } of [
  { hostname: "usehandy.online", pathname: "/", expectedFrames: 1, expectedScripts: 0 },
  { hostname: "www.usehandy.online", pathname: "/calculator/", expectedFrames: 1, expectedScripts: 0 },
  { hostname: "handy-ads.pages.dev", pathname: "/ad-frame/", expectedFrames: 0, expectedScripts: 1 },
  { hostname: "handy-ads.pages.dev", pathname: "/", expectedFrames: 0, expectedScripts: 0 },
  { hostname: "preview.pages.dev", pathname: "/", expectedFrames: 0, expectedScripts: 0 }
]) {
  const frames = [];
  const scripts = [];
  const banner = {
    append: (script) => scripts.push(script),
    replaceChildren: (frame) => frames.push(frame)
  };
  const window = { location: { hostname, pathname }, addEventListener() {} };
  const document = {
    readyState: "complete",
    getElementById: (id) => id === "adsterra-banner" ? banner : null,
    createElement: (tag) => ({
      tagName: tag,
      dataset: {},
      attributes: {},
      setAttribute(name, value) {
        this.attributes[name] = value;
      }
    }),
    addEventListener() {}
  };
  vm.runInNewContext(adLoader, { window, document });
  assert.equal(frames.length, expectedFrames, `The ad frame should be isolated on ${hostname}${pathname}.`);
  assert.equal(scripts.length, expectedScripts, `Adsterra should only load inside its isolated frame on ${hostname}${pathname}.`);
  if (expectedFrames) {
    assert.equal(frames[0].src, "https://handy-ads.pages.dev/ad-frame/");
    assert.equal(frames[0].width, "320");
    assert.equal(frames[0].height, "50");
    assert.equal(frames[0].attributes.frameborder, "0");
    assert.equal(
      frames[0].attributes.sandbox,
      "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    );
  }
  if (expectedScripts) {
    assert.equal(scripts[0].src, "https://bauval.org/22/5328d0f437aa3959075485df90831b7d");
    assert.equal(scripts[0].async, true);
    assert.equal(scripts[0].dataset.cfasync, "false");
    assert.equal(window.atOptions.width, 320);
    assert.equal(window.atOptions.height, 50);
  }
}
for (const assetPath of [
  ...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
    .map(([, src]) => new URL(src, "https://handy.example"))
    .filter(({ origin }) => origin === "https://handy.example")
    .map(({ pathname }) => pathname),
  "/account.js",
  "/trip-sharing-itinerary.js",
  "/trip-print.js",
  "/travel-kit-app.js",
  "/app-style-loader.js",
  "/app-script-loader.js",
  "/password-generator.js",
  "/color-converter.js",
  "/merge-pdf.js",
  "/tools-directory.js",
  "/tool-theme.js",
  "/pdf-tool-theme.js",
  "/compress-pdf-tool.js",
  "/vendor/pdfjs.min.mjs",
  "/vendor/pdf.worker.min.mjs",
  "/ad-loader.js"
]) {
  const escapedPath = assetPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(
    headers,
    new RegExp(`^${escapedPath}\\r?\\n\\s+Cache-Control: public, max-age=31536000, immutable$`, "m"),
    `Production script ${assetPath} must use immutable caching.`
  );
}

console.log("Production build fingerprint, metadata, and script caching are valid.");
