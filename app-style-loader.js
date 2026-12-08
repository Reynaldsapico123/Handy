(() => {
  const parameters = new URLSearchParams(window.location.search);
  const travelKitView = parameters.get("tool")?.toLowerCase() === "travelkit"
    || window.location.hash.slice(1).toLowerCase().startsWith("travelkit");
  const currentScript = document.currentScript;
  const version = currentScript ? new URL(currentScript.src).searchParams.get("v") : null;
  const stylesheet = travelKitView ? "/styles.css" : "/styles-home.css";
  const versionedStylesheet = version ? `${stylesheet}?v=${encodeURIComponent(version)}` : stylesheet;
  document.write(`<link rel="stylesheet" href="${versionedStylesheet}">`);
})();
