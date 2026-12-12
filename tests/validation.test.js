import test from "node:test";
import assert from "node:assert/strict";
import { validateAnswer, validateQuestion } from "../functions/_utils.js";

test("accepts a valid question and trims whitespace", () => {
  assert.equal(validateQuestion("  This is a valid question?  "), "This is a valid question?");
});

test("rejects questions outside the allowed length", () => {
  assert.equal(validateQuestion("short"), null);
  assert.equal(validateQuestion("x".repeat(2001)), null);
  assert.equal(validateQuestion(null), null);
});

test("accepts valid answers and rejects invalid answers", () => {
  assert.equal(validateAnswer("A helpful answer."), "A helpful answer.");
  assert.equal(validateAnswer(" "), null);
  assert.equal(validateAnswer("x".repeat(5001)), null);
});


import { readFileSync } from "node:fs";

test("portfolio loads Cloudflare Turnstile using the build-time site key", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes("https://challenges.cloudflare.com/turnstile/v0/api.js"));
  assert.ok(html.includes('data-sitekey="%VITE_TURNSTILE_SITE_KEY%"'));
  assert.ok(html.includes('data-callback="portfolioTurnstileSuccess"'));
});

test("Studio has manual save, styling, and persistent image storage", () => {
  const html = readFileSync(new URL("../studio/index.html", import.meta.url), "utf8");
  const js = readFileSync(new URL("../src/studio.js", import.meta.url), "utf8");
  const storage = readFileSync(new URL("../src/studio-storage.js", import.meta.url), "utf8");
  assert.ok(html.includes('id="save-draft"'));
  assert.ok(html.includes('href="/src/studio.css"'));
  assert.ok(js.includes("saveStudioImage"));
  assert.ok(js.includes("portfolio-studio-live-preview"));
  assert.ok(storage.includes("indexedDB.open"));
});

test("GitHub Pages Q&A preview has a local test inbox and public test feed", () => {
  const js = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../src/admin.js", import.meta.url), "utf8");
  assert.ok(js.includes("portfolio-qna-preview-inbox"));
  assert.ok(js.includes("Nothing was sent to a server"));
  assert.ok(admin.includes("LOCAL DEMO ONLY"));
  assert.ok(admin.includes("portfolio-qna-preview-public"));
});


test("Turnstile token survives a callback that fires before the app module", () => {
  const js = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.ok(js.includes('turnstileToken = turnstileToken || window.__portfolioTurnstileToken || ""'));
  assert.ok(js.includes('window.__portfolioTurnstileToken || ""'));
});

test("Portfolio main page does not render non-functional movement overlays", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!html.includes('class="city-controls"'));
  assert.ok(!html.includes('class="walk-pad"'));
});

test("City scene includes modeled storefronts, textured asphalt and a pedestrian crossing", () => {
  const city = readFileSync(new URL("../src/city/city.js", import.meta.url), "utf8");
  assert.ok(city.includes("Ground-floor shopfronts"));
  assert.ok(city.includes("CanvasTexture"));
  assert.ok(city.includes("pedestrian crossing"));
  assert.ok(city.includes("new THREE.Vector3(0, 4.4, 25)"));
});

test("Studio export provides a manual download fallback on mobile browsers", () => {
  const js = readFileSync(new URL("../src/studio.js", import.meta.url), "utf8");
  assert.ok(js.includes("Tap here to download portfolio-update.zip"));
  assert.ok(js.includes("zipSync(archive"));
});
