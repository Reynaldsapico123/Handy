const crypto = require("crypto");
const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const dist = path.join(root, "dist");
const adDist = path.join(root, "ad-dist");
const toolPages = require("./tool-pages");
const toolPageCssVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(root, "tool-pages.css")))
  .digest("hex")
  .slice(0, 12);
const toolPageRuntimeVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(root, "tool-page-runtime.js")))
  .digest("hex")
  .slice(0, 12);
const adLoaderVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(root, "ad-loader.js")))
  .digest("hex")
  .slice(0, 12);

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  });
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderToolPage(page) {
  const canonical = `https://usehandy.online/${page.slug}/`;
  const breadcrumbId = `${canonical}#breadcrumb`;
  const isInteractiveTool = Boolean(page.toolId || page.interactiveMarkupPath || page.standaloneTool);
  const activeNavigation = isInteractiveTool ? "tools" : page.slug;
  const navigationLink = (id, href, label) =>
    `<a href="${href}"${activeNavigation === id ? ' aria-current="page"' : ""}>${label}</a>`;
  const graph = [
    {
      "@type": "WebPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: page.title,
      description: page.description,
      ...(isInteractiveTool ? { mainEntity: { "@id": `${canonical}#app` } } : {}),
      breadcrumb: { "@id": breadcrumbId }
    },
    {
      "@type": "BreadcrumbList",
      "@id": breadcrumbId,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://usehandy.online/" },
        { "@type": "ListItem", position: 2, name: page.name, item: canonical }
      ]
    }
  ];
  if (isInteractiveTool) {
    graph.push({
      "@type": "WebApplication",
      "@id": `${canonical}#app`,
      name: page.name,
      url: canonical,
      description: page.description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a modern web browser with JavaScript enabled.",
      isAccessibleForFree: true,
      featureList: page.supported
    });
  }
  const structuredData = JSON.stringify({ "@context": "https://schema.org", "@graph": graph })
    .replace(/</g, "\\u003c");
  const embedUrl = page.embedUrl || (page.interactiveMarkupPath
    ? null
    : page.embedPath
      ? `/?embed=1${page.embedPath.slice(1)}`
      : `/?tool=${encodeURIComponent(page.toolId)}${page.mode ? `&mode=${encodeURIComponent(page.mode)}` : ""}&embed=1`);
  const interactiveMarkup = page.interactiveMarkupPath
    ? fs.readFileSync(path.join(root, page.interactiveMarkupPath), "utf8")
    : null;
  const list = (items) => items.map((item) => `<li>${escapeHtml(item)}</li>`).join("\n          ");
  const related = page.related.map((item) =>
    `<a href="/${escapeHtml(item.slug)}/">${escapeHtml(item.name)}</a>`
  ).join(" · ");
  const faqs = page.faqs.map(({ question, answer }) =>
    `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`
  ).join("\n      ");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(page.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta name="theme-color" content="#f7f8fc">
  <meta property="og:site_name" content="UseHandy">
  <meta property="og:locale" content="en_US">
  <meta property="og:title" content="${escapeHtml(page.title)}">
  <meta property="og:description" content="${escapeHtml(page.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="https://usehandy.online/social-preview.svg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(page.title)}">
  <meta name="twitter:description" content="${escapeHtml(page.description)}">
  <meta name="twitter:image" content="https://usehandy.online/social-preview.svg">
  <title>${escapeHtml(page.title)}</title>
  <script type="application/ld+json">${structuredData}</script>
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <script src="/tool-theme.js?v=BUILD_ID"></script>
  ${page.interactiveMarkupPath
    ? '<link rel="stylesheet" href="/merge-pdf.css?v=BUILD_ID">\n  <script src="/merge-pdf.js?v=BUILD_ID" defer></script>'
    : ""}
  <link rel="stylesheet" href="/tool-pages.css?v=${toolPageCssVersion}">
  <script src="/ad-loader.js?v=${adLoaderVersion}" defer></script>
</head>
<body>
  <header class="site-header">
    <div class="site-header-inner">
      <a class="site-brand" href="/" aria-label="Handy home">
        <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7.2 12.2V7.4a1.7 1.7 0 0 1 3.4 0v3.2-5.1a1.7 1.7 0 0 1 3.4 0v5.1-3.7a1.7 1.7 0 0 1 3.4 0v4.9-2.4a1.7 1.7 0 0 1 3.4 0v4.7c0 5-3.3 8.2-8.2 8.2h-.8a8.2 8.2 0 0 1-7.7-5.4l-.8-2.2a1.9 1.9 0 0 1 3.5-1.5l.4 1Z"/></svg></span>
        <span>Handy</span>
      </a>
      <nav class="site-nav" aria-label="Primary navigation">
        ${navigationLink("home", "/", "Home")}
        ${navigationLink("tools", "/tools/", "Tools")}
        ${navigationLink("travel-kit", "/travel-kit/", "Travel Kit")}
        ${navigationLink("learn", "/learn/", "Learn")}
        ${navigationLink("about", "/about/", "About")}
        ${navigationLink("privacy", "/privacy/", "Privacy")}
        ${navigationLink("feedback", "/feedback/", "Feedback")}
      </nav>
      <div class="site-header-actions">
        <div class="site-header-status" aria-label="Connection status"><span></span>Online</div>
        <button class="site-theme-toggle" id="siteThemeToggle" type="button" aria-label="Switch to dark mode" aria-pressed="false">
          <svg class="sun-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></svg>
          <svg class="moon-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.1A8.5 8.5 0 0 1 9.9 3.5 8.5 8.5 0 1 0 20.5 14.1Z"/></svg>
        </button>
      </div>
    </div>
  </header>
  <main>
    <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span>${escapeHtml(page.name)}</span></nav>
    <div class="page-hero page-hero-${escapeHtml(page.slug)}">
      <section class="intro">
        <p class="eyebrow">FREE ONLINE TOOL</p>
        <h1>${escapeHtml(page.h1)}</h1>
        <p>${escapeHtml(page.intro)}</p>
        <a class="tool-jump" href="#interactive-tool">Use ${escapeHtml(page.name)}</a>
      </section>
      <section class="tool-area" id="interactive-tool" aria-label="Interactive ${escapeHtml(page.name)}">
        ${page.toolId && !interactiveMarkup ? `<p class="tool-loading" role="status">Loading ${escapeHtml(page.name)}…</p>` : ""}
        ${interactiveMarkup
          ? interactiveMarkup
          : `<script src="/tool-page-runtime.js?v=${toolPageRuntimeVersion}"></script>
          <iframe class="page-embed page-embed-${escapeHtml(page.slug)}${page.toolId ? " page-embed-tool" : ""}" src="${escapeHtml(embedUrl)}" title="Interactive ${escapeHtml(page.name)}" loading="eager" allow="${page.mode === "scan" ? "camera" : ""}" referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
      </section>
    </div>
    <section class="content-card">
      <h2>How to use ${escapeHtml(page.name.toLowerCase())}</h2>
      <ol>${list(page.steps)}</ol>
    </section>
    <section class="content-card">
      <h2>${escapeHtml(page.supportedTitle)}</h2>
      <p>${escapeHtml(page.supported)}</p>
    </section>
    <section class="content-card faq">
      <h2>Frequently asked questions</h2>
      ${faqs}
    </section>
    <nav class="related" aria-label="Related tools"><h2>Related tools</h2><p>${related}</p></nav>
    <aside class="ad-banner-bottom" id="adsterra-banner" aria-label="Advertisement">
    </aside>
  </main>
  <footer><a href="/">UseHandy</a> · Free everyday tools</footer>
</body>
</html>
`;
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const excluded = new Set([
  "node_modules",
  ".git",
  ".tsupgrader",
  "dist",
  "ad-dist",
  "functions",
  "test-results",
  "tests",
  "tool-pages.js",
  "merge-pdf.html",
  "merge-pdf-core.js",
  "package.json",
  "package-lock.json",
  "build.js",
  "netlify.toml"
]);

for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (excluded.has(entry.name)) continue;
  const source = path.join(root, entry.name);
  const destination = path.join(dist, entry.name);
  if (entry.isDirectory()) {
    fs.cpSync(source, destination, { recursive: true });
  } else if (entry.name === "index.html") {
    const html = fs.readFileSync(source, "utf8")
      .replace("node_modules/qrcode-generator/dist/qrcode.js", "vendor/qrcode.js")
      .replace("node_modules/jsqr/dist/jsQR.js", "vendor/jsQR.js")
      .replace("node_modules/@supabase/supabase-js/dist/umd/supabase.js", "vendor/supabase.js");
    fs.writeFileSync(destination, html);
  } else if (entry.name === "script.js" || entry.name === "travel-kit-app.js") {
    const contents = fs.readFileSync(source, "utf8")
      .replaceAll("node_modules/qrcode-generator/dist/qrcode.js", "vendor/qrcode.js")
      .replaceAll("node_modules/jsqr/dist/jsQR.js", "vendor/jsQR.js");
    const minified = esbuild.transformSync(contents, {
      loader: "js",
      minify: true,
      legalComments: "none"
    });
    fs.writeFileSync(destination, minified.code);
  } else if (
    entry.name === "itinerary-notes.js"
    || entry.name === "trip-sharing-itinerary.js"
    || entry.name === "trip-print.js"
  ) {
    const contents = fs.readFileSync(source, "utf8");
    const minified = esbuild.transformSync(contents, {
      loader: "js",
      minify: true,
      legalComments: "none"
    });
    fs.writeFileSync(destination, minified.code);
  } else if (entry.name === "sw.js") {
    const contents = fs.readFileSync(source, "utf8")
      .replaceAll("node_modules/qrcode-generator/dist/qrcode.js", "vendor/qrcode.js")
      .replaceAll("node_modules/jsqr/dist/jsQR.js", "vendor/jsQR.js");
    fs.writeFileSync(destination, contents);
  } else if (entry.name.endsWith(".css")) {
    fs.writeFileSync(destination, minifyCss(fs.readFileSync(source, "utf8")));
  } else {
    fs.copyFileSync(source, destination);
  }
}

esbuild.buildSync({
  entryPoints: [path.join(root, "merge-pdf.js")],
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  legalComments: "none",
  outfile: path.join(dist, "merge-pdf.js")
});

esbuild.buildSync({
  entryPoints: [path.join(root, "split-pdf-tool.js")],
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  legalComments: "none",
  outfile: path.join(dist, "split-pdf-tool.js")
});

esbuild.buildSync({
  entryPoints: [path.join(root, "compress-pdf-tool.js")],
  bundle: true,
  minify: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  legalComments: "none",
  outfile: path.join(dist, "compress-pdf-tool.js")
});

const adFrameIndexPath = path.join(dist, "ad-frame", "index.html");
const adFrameHtml = fs.readFileSync(adFrameIndexPath, "utf8");
const versionedAdFrameHtml = adFrameHtml.replace(
  'src="/ad-loader.js"',
  `src="/ad-loader.js?v=${adLoaderVersion}"`
);
if (versionedAdFrameHtml === adFrameHtml) {
  throw new Error("Could not version the isolated ad-frame loader.");
}
fs.writeFileSync(adFrameIndexPath, versionedAdFrameHtml);

fs.rmSync(adDist, { recursive: true, force: true });
fs.mkdirSync(path.join(adDist, "ad-frame"), { recursive: true });
fs.copyFileSync(adFrameIndexPath, path.join(adDist, "ad-frame", "index.html"));
fs.copyFileSync(path.join(dist, "ad-loader.js"), path.join(adDist, "ad-loader.js"));
const headerLines = fs.readFileSync(path.join(root, "_headers"), "utf8").split(/\r?\n/);
const adFrameHeaderIndex = headerLines.indexOf("/ad-frame/");
if (adFrameHeaderIndex === -1) {
  throw new Error("Could not find the isolated ad-frame headers.");
}
const adFrameHeaderLines = [headerLines[adFrameHeaderIndex]];
for (const line of headerLines.slice(adFrameHeaderIndex + 1)) {
  if (!line.trim() || !/^\s/.test(line)) break;
  adFrameHeaderLines.push(line);
}
adFrameHeaderLines[0] = "/*";
fs.writeFileSync(path.join(adDist, "_headers"), `${adFrameHeaderLines.join("\n")}\n`);

const toolsIndexPath = path.join(dist, "tools", "index.html");
const toolsStylesheetPath = path.join(dist, "styles.css");
const toolsDirectoryScriptPath = path.join(dist, "tools-directory.js");
const toolsStylesheetVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(toolsStylesheetPath))
  .digest("hex")
  .slice(0, 12);
const toolsDirectoryScriptVersion = crypto.createHash("sha256")
  .update(fs.readFileSync(toolsDirectoryScriptPath))
  .digest("hex")
  .slice(0, 12);
const toolsIndexHtml = fs.readFileSync(toolsIndexPath, "utf8");
const versionedToolsStylesheetHtml = toolsIndexHtml.replace(
  'href="/styles.css"',
  `href="/styles.css?v=${toolsStylesheetVersion}"`
);
if (versionedToolsStylesheetHtml === toolsIndexHtml) {
  throw new Error("Could not version the tools directory stylesheet.");
}
const versionedToolsIndexHtml = versionedToolsStylesheetHtml.replace(
  'src="/tools-directory.js"',
  `src="/tools-directory.js?v=${toolsDirectoryScriptVersion}"`
);
if (versionedToolsIndexHtml === versionedToolsStylesheetHtml) {
  throw new Error("Could not version the tools directory controls script.");
}
fs.writeFileSync(toolsIndexPath, versionedToolsIndexHtml);

// Keep tool fragments in a dedicated URL namespace so Cloudflare Pages clean
// URLs cannot confuse /calculator.html with the /calculator/ SEO landing page.
const toolFragmentNames = [
  "bill-splitter",
  "calculator",
  "color-converter",
  "currency",
  "guides",
  "password-generator",
  "qr-code",
  "recipe-scaler",
  "timer",
  "unit-converter",
  "world-clock"
];
const toolFragmentsDirectory = path.join(dist, "fragments");
fs.mkdirSync(toolFragmentsDirectory, { recursive: true });
for (const name of toolFragmentNames) {
  fs.copyFileSync(path.join(root, `${name}.html`), path.join(toolFragmentsDirectory, `${name}.html`));
}

for (const page of toolPages) {
  const pageDirectory = path.join(dist, page.slug);
  fs.mkdirSync(pageDirectory, { recursive: true });
  fs.writeFileSync(path.join(pageDirectory, "index.html"), renderToolPage(page));
}

const sitemapEntries = [
  { url: "https://usehandy.online/", changefreq: "weekly", priority: "1.0" },
  { url: "https://usehandy.online/tools/", changefreq: "weekly", priority: "0.9" },
  ...toolPages.map((page) => ({
    url: `https://usehandy.online/${page.slug}/`,
    changefreq: "monthly",
    priority: "0.8"
  }))
];
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map((entry) => `  <url>\n    <loc>${entry.url}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`).join("\n")}\n</urlset>\n`
);

const vendorDirectory = path.join(dist, "vendor");
fs.mkdirSync(vendorDirectory, { recursive: true });
fs.copyFileSync(
  path.join(root, "node_modules", "qrcode-generator", "dist", "qrcode.js"),
  path.join(vendorDirectory, "qrcode.js")
);
fs.copyFileSync(
  path.join(root, "node_modules", "jsqr", "dist", "jsQR.js"),
  path.join(vendorDirectory, "jsQR.js")
);
fs.copyFileSync(
  path.join(root, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.js"),
  path.join(vendorDirectory, "supabase.js")
);
fs.copyFileSync(
  path.join(root, "node_modules", "pdfjs-dist", "legacy", "build", "pdf.min.mjs"),
  path.join(vendorDirectory, "pdfjs.min.mjs")
);
fs.copyFileSync(
  path.join(root, "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.min.mjs"),
  path.join(vendorDirectory, "pdf.worker.min.mjs")
);

const indexPath = path.join(dist, "index.html");
const html = fs.readFileSync(indexPath, "utf8");
const buildFiles = listFiles(dist)
  .map((file) => path.relative(dist, file))
  .sort();
const buildFingerprint = crypto.createHash("sha256");
buildFiles.forEach((file) => {
  buildFingerprint.update(file.replaceAll(path.sep, "/"));
  const contents = fs.readFileSync(path.join(dist, file));
  if (file === "sw.js") {
    buildFingerprint.update(
      contents.toString("utf8").replace(
        /const CACHE_NAME = "handy-v\d+";/,
        'const CACHE_NAME = "handy-build";'
      )
    );
  } else {
    buildFingerprint.update(contents);
  }
});
const buildId = buildFingerprint.digest("hex").slice(0, 12);
for (const file of listFiles(dist)) {
  if (!file.endsWith(".html") || file === indexPath) continue;
  const pageHtml = fs.readFileSync(file, "utf8");
  if (pageHtml.includes("v=BUILD_ID") || pageHtml.includes('content="BUILD_ID"')) {
    const versionedPage = pageHtml
      .replaceAll("v=BUILD_ID", `v=${buildId}`)
      .replaceAll('content="BUILD_ID"', `content="${buildId}"`);
    fs.writeFileSync(file, versionedPage);
  }
}
const stampedHtml = html.replace(
  '<meta name="handy-build" content="development">',
  `<meta name="handy-build" content="${buildId}">`
);
const versionedHtml = stampedHtml.replace(/((?:src|href)=")([^"]+\.(?:js|css))"/g, (match, prefix, assetUrl) => {
  const assetPath = path.join(dist, assetUrl);
  const version = crypto.createHash("sha256").update(fs.readFileSync(assetPath)).digest("hex").slice(0, 12);
  return `${prefix}${assetUrl}?v=${version}"`;
});
fs.writeFileSync(indexPath, versionedHtml);

const serviceWorkerPath = path.join(dist, "sw.js");
const serviceWorker = fs.readFileSync(serviceWorkerPath, "utf8");
const versionedServiceWorker = serviceWorker.replace(
  /const CACHE_NAME = "handy-v\d+";/,
  `const CACHE_NAME = "handy-${buildId}";`
);
if (versionedServiceWorker === serviceWorker) {
  throw new Error("Could not stamp the service-worker cache with the production build ID.");
}
fs.writeFileSync(serviceWorkerPath, versionedServiceWorker);

console.log("Production files created in dist/");
