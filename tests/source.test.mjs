import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

test("keeps MAD STOCK market access read-only", async () => {
  const [route, home, terminal, ticker, polling, cache, styles, layout] = await Promise.all([
    readFile(new URL("../app/api/market/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/MarketTerminal.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/components/MarketTicker.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/hooks/useVisiblePolling.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/market-cache.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);

  assert.match(route, /api\.stock\.naver\.com/);
  assert.match(route, /query1\.finance\.yahoo\.com/);
  assert.match(route, /KIS_APP_KEY/);
  assert.match(route, /FHKIF03020200/);
  assert.match(route, /FHKIF03020100/);
  assert.match(route, /KIS_MINUTE_REFRESH_MS/);
  assert.match(route, /코스피200 주간선물/);
  assert.doesNotMatch(route, /KRX 야간선물/);
  assert.match(route, /pageCount = cached\?\.candles\.length \? 1 : 4/);
  assert.match(cache, /getCache/);
  assert.match(cache, /madstock-market/);
  assert.match(polling, /visibilitychange/);
  assert.match(home + terminal, /MarketTicker/);
  assert.match(terminal, /https:\/\/esignal\.co\.kr\/kospi200-futures-night\//);
  assert.match(terminal, /nightEmbedOpen/);
  assert.match(terminal, /loading="lazy"/);
  assert.match(ticker, /실시간 주요 지수 흐름/);
  assert.match(styles, /--font-geist-mono:[^;]+Pretendard Variable/);
  assert.match(layout, /pretendardvariable-dynamic-subset\.min\.css/);
  assert.doesNotMatch(route, /CANO|ACNT_PRDT_CD|inquire-balance|order-cash|holdings|buying-power/);
  await access(new URL("../public/og-v2.png", import.meta.url));
});
