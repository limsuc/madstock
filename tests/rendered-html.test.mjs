import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the DUALIST live market terminal", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /DUALIST/);
  assert.match(html, /실시간 시장 터미널/);
  assert.match(html, /주요 시장 지표/);
  assert.match(html, /MARKET DATA ONLY/);
  assert.doesNotMatch(html, /Your site is taking shape|Codex is working|codex-preview/i);
});

test("keeps market access read-only and account-free", async () => {
  const [route, page] = await Promise.all([
    readFile(new URL("../app/api/market/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(route, /\/api\/v1\/prices/);
  assert.match(route, /\/api\/v1\/candles/);
  assert.match(route, /\/api\/v1\/stocks/);
  assert.match(route, /\/api\/v1\/market-indicators\/prices/);
  assert.match(route, /\/api\/v1\/exchange-rate/);
  assert.doesNotMatch(route, /X-Tossinvest-Account/);
  assert.doesNotMatch(route, /\/api\/v1\/(accounts|holdings|orders|buying-power|sellable-quantity|commissions|conditional-orders)/);
  assert.match(page, /"minute"/);
  assert.match(page, /"day"/);
  assert.match(page, /"week"/);
  assert.match(page, /"month"/);
  assert.match(page, /mode=search/);
  await access(new URL("../public/og-v2.png", import.meta.url));
});
