const assert = require("node:assert/strict");

const deploymentUrl = process.env.HANDY_AD_DEPLOYMENT_URL;
if (!deploymentUrl) {
  throw new Error("HANDY_AD_DEPLOYMENT_URL must identify the deployed isolated ad origin.");
}

const origin = new URL(deploymentUrl);
assert.equal(origin.hostname, "handy-ads.pages.dev", "The ad project must use its dedicated Pages origin.");

async function verifyAdOrigin() {
  const frameResponse = await fetch(new URL("/ad-frame/", origin));
  assert.equal(frameResponse.status, 200, "The isolated ad frame should respond successfully.");
  assert.match(
    frameResponse.headers.get("content-security-policy") || "",
    /frame-ancestors 'self' https:\/\/usehandy\.online https:\/\/www\.usehandy\.online/
  );
  const frameHtml = await frameResponse.text();
  assert.match(frameHtml, /<title>Advertisement<\/title>/);
  assert.match(frameHtml, /<script src="\/ad-loader\.js\?v=[a-f0-9]{12}" defer><\/script>/);

  const loaderResponse = await fetch(new URL("/ad-loader.js", origin));
  assert.equal(loaderResponse.status, 200, "The isolated ad loader should respond successfully.");
  const loader = await loaderResponse.text();
  assert.match(loader, /handy-ads\.pages\.dev/);
  assert.match(loader, /https:\/\/bauval\.org\/22\/5328d0f437aa3959075485df90831b7d/);
  assert.doesNotMatch(loader, /ads\.usehandy\.online/);

  console.log("The isolated ad frame, scoped CSP, and loader are available.");
}

verifyAdOrigin().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
