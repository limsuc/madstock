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

test("server-renders the MAD STOCK market home", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /MAD STOCK/);
  assert.match(html, /글로벌 시장 한눈에 보기/);
  assert.match(html, /한국 시장/);
  assert.match(html, /미국 시장/);
  assert.match(html, /MARKET DATA ONLY/);
  assert.doesNotMatch(html, /Your site is taking shape|Codex is working|codex-preview/i);
});

test("keeps market access read-only and renders dated chart routes", async () => {
  const [route, home, terminal, matrix, polling, ticker] = await Promise.all([
    readFile(new URL("../app/api/market/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/MarketTerminal.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/MatrixRain.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/hooks/useVisiblePolling.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/components/MarketTicker.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(route, /api\.stock\.naver\.com/);
  assert.match(route, /query1\.finance\.yahoo\.com/);
  assert.match(route, /SP500/);
  assert.match(route, /NIKKEI/);
  assert.doesNotMatch(route, /\^KS200/);
  assert.doesNotMatch(route, /X-Tossinvest-Account/);
  assert.doesNotMatch(route, /\/api\/v1\/(accounts|holdings|orders|buying-power|sellable-quantity|commissions|conditional-orders)/);
  assert.match(home, /charts\?market=/);
  assert.match(terminal, /"minute"/);
  assert.match(terminal, /"day"/);
  assert.match(terminal, /"week"/);
  assert.match(terminal, /"month"/);
  assert.match(terminal, /chartAxisLabel/);
  assert.match(terminal, /mode=search/);
  assert.match(route, /KIS_APP_KEY/);
  assert.match(route, /FHKIF03020200/);
  assert.match(route, /FHKIF03020100/);
  assert.match(route, /caches as CacheStorage/);
  assert.match(route, /EGW00201/);
  assert.match(route, /KIS_MINUTE_REFRESH_MS/);
  assert.match(route, /pageCount = cached\?\.candles\.length \? 1 : 4/);
  assert.match(polling, /visibilitychange/);
  assert.match(polling, /document\.visibilityState/);
  assert.match(home + terminal, /MarketTicker/);
  assert.match(ticker, /실시간 주요 지수 흐름/);
  assert.match(ticker, /charts\?market=/);
  assert.doesNotMatch(route, /CANO|ACNT_PRDT_CD|inquire-balance|order-cash/);
  assert.doesNotMatch(home + terminal, /TradingViewNightFutures|embed-widget-advanced-chart/);
  assert.match(matrix, /visibilitychange/);
  await access(new URL("../public/og-v2.png", import.meta.url));
});
