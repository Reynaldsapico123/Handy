(() => {
  const parameters = new URLSearchParams(window.location.search);
  const travelKitView = parameters.get("tool")?.toLowerCase() === "travelkit"
    || window.location.hash.slice(1).toLowerCase().startsWith("travelkit");
  const currentScript = document.currentScript;
  const version = currentScript ? new URL(currentScript.src).searchParams.get("v") : null;
  const appScript = travelKitView ? "/travel-kit-app.js" : "/script.js";
  const versionedAppScript = version ? `${appScript}?v=${encodeURIComponent(version)}` : appScript;
  document.write(`<script src="${versionedAppScript}"><` + "/script>");
})();
