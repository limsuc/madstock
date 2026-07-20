export const dynamic = "force-dynamic";

import { readMarketCache, writeMarketCache } from "../../../lib/market-cache";

const NAVER_API = "https://api.stock.naver.com";
const NAVER_MOBILE = "https://m.stock.naver.com/api";
const YAHOO_SEARCH = "https://query2.finance.yahoo.com/v1/finance/search";
const YAHOO_CHARTS = ["https://query1.finance.yahoo.com/v8/finance/chart", "https://query2.finance.yahoo.com/v8/finance/chart"];
const KIS_API = "https://openapi.koreainvestment.com:9443";
const DEFAULT_KIS_FUTURES_SYMBOL = "A01609";
const KIS_MINUTE_REFRESH_MS = 55_000;
const KIS_DAILY_REFRESH_MS = 10 * 60_000;

const adrPairs = {
  skhynix: { company: "SK하이닉스", companyEn: "SK hynix", krSymbol: "000660", globalSymbol: "SKHY", globalNaver: "SKHY.O", venue: "NASDAQ", underlyingPerDr: 0.1, ratio: "10 ADR : 1 원주" },
  posco: { company: "POSCO홀딩스", companyEn: "POSCO Holdings", krSymbol: "005490", globalSymbol: "PKX", globalNaver: "PKX", venue: "NYSE", underlyingPerDr: 0.25, ratio: "4 ADR : 1 원주" },
  kb: { company: "KB금융", companyEn: "KB Financial", krSymbol: "105560", globalSymbol: "KB", globalNaver: "KB", venue: "NYSE", underlyingPerDr: 1, ratio: "1 ADR : 1 원주" },
  shinhan: { company: "신한지주", companyEn: "Shinhan Financial", krSymbol: "055550", globalSymbol: "SHG", globalNaver: "SHG", venue: "NYSE", underlyingPerDr: 1, ratio: "1 ADR : 1 원주" },
  skt: { company: "SK텔레콤", companyEn: "SK Telecom", krSymbol: "017670", globalSymbol: "SKM", globalNaver: "SKM", venue: "NYSE", underlyingPerDr: 5 / 9, ratio: "9 ADR : 5 원주" },
  lgdisplay: { company: "LG디스플레이", companyEn: "LG Display", krSymbol: "034220", globalSymbol: "LPL", globalNaver: "LPL", venue: "NYSE", underlyingPerDr: 0.5, ratio: "2 ADR : 1 원주" },
  kepco: { company: "한국전력", companyEn: "Korea Electric Power", krSymbol: "015760", globalSymbol: "KEP", globalNaver: "KEP", venue: "NYSE", underlyingPerDr: 0.5, ratio: "2 ADR : 1 원주" },
} as const;

const directory = [
  ["005930", "삼성전자", "Samsung Electronics", "KOSPI"], ["009150", "삼성전기", "Samsung Electro-Mechanics", "KOSPI"],
  ["000660", "SK하이닉스", "SK hynix", "KOSPI"],
  ["373220", "LG에너지솔루션", "LG Energy Solution", "KOSPI"], ["207940", "삼성바이오로직스", "Samsung Biologics", "KOSPI"],
  ["005380", "현대차", "Hyundai Motor", "KOSPI"], ["000270", "기아", "Kia", "KOSPI"],
  ["005490", "POSCO홀딩스", "POSCO Holdings", "KOSPI"], ["035420", "NAVER", "NAVER", "KOSPI"],
  ["035720", "카카오", "Kakao", "KOSPI"], ["068270", "셀트리온", "Celltrion", "KOSPI"],
  ["105560", "KB금융", "KB Financial", "KOSPI"], ["055550", "신한지주", "Shinhan Financial", "KOSPI"],
  ["017670", "SK텔레콤", "SK Telecom", "KOSPI"], ["034220", "LG디스플레이", "LG Display", "KOSPI"],
  ["015760", "한국전력", "Korea Electric Power", "KOSPI"], ["006400", "삼성SDI", "Samsung SDI", "KOSPI"],
  ["051910", "LG화학", "LG Chem", "KOSPI"], ["012330", "현대모비스", "Hyundai Mobis", "KOSPI"],
  ["028260", "삼성물산", "Samsung C&T", "KOSPI"], ["096770", "SK이노베이션", "SK Innovation", "KOSPI"],
  ["247540", "에코프로비엠", "Ecopro BM", "KOSDAQ"], ["086520", "에코프로", "Ecopro", "KOSDAQ"],
  ["196170", "알테오젠", "Alteogen", "KOSDAQ"], ["035900", "JYP Ent.", "JYP Entertainment", "KOSDAQ"],
  ["AAPL", "애플", "Apple", "NASDAQ"], ["MSFT", "마이크로소프트", "Microsoft", "NASDAQ"],
  ["NVDA", "엔비디아", "NVIDIA", "NASDAQ"], ["GOOGL", "알파벳", "Alphabet", "NASDAQ"],
  ["AMZN", "아마존", "Amazon", "NASDAQ"], ["META", "메타", "Meta Platforms", "NASDAQ"],
  ["TSLA", "테슬라", "Tesla", "NASDAQ"], ["AVGO", "브로드컴", "Broadcom", "NASDAQ"],
  ["NFLX", "넷플릭스", "Netflix", "NASDAQ"], ["AMD", "AMD", "Advanced Micro Devices", "NASDAQ"],
  ["MU", "마이크론", "Micron Technology", "NASDAQ"], ["SNDK", "샌디스크", "SanDisk", "NASDAQ"],
  ["SPCX", "스페이스X", "SpaceX", "NASDAQ"],
  ["SKHY", "SK하이닉스 ADR", "SK hynix ADR", "NASDAQ"], ["PKX", "POSCO ADR", "POSCO Holdings ADR", "NYSE"],
  ["KB", "KB금융 ADR", "KB Financial ADR", "NYSE"], ["SHG", "신한지주 ADR", "Shinhan Financial ADR", "NYSE"],
] as const;

type PairId = keyof typeof adrPairs;
type MinuteInterval = 1 | 5 | 10 | 30 | 60;
type Candle = { timestamp: string; open: number; high: number; low: number; close: number; volume: number };
type NaverBasic = {
  stockName?: string; stockNameEng?: string; symbolCode?: string; reutersCode?: string; closePrice?: string;
  fluctuationsRatio?: string; localTradedAt?: string; delayTimeName?: string;
  stockExchangeType?: { name?: string; nameKor?: string; nameEng?: string; code?: string };
  currencyType?: { code?: string }; stockItemTotalInfos?: Array<{ key: string; value: string }>;
};
type NaverPrice = { localTradedAt: string; closePrice: string; fluctuationsRatio?: string; openPrice?: string; highPrice?: string; lowPrice?: string };
type NaverChart = { priceInfos?: Array<{ localDate: string; closePrice: number; openPrice: number; highPrice: number; lowPrice: number; accumulatedTradingVolume?: number }> };
type NaverMajor = { reutersCode?: string; name?: string; closePrice?: string; fluctuationsRatio?: string; localTradedAt?: string; delayTimeName?: string };
type YahooResult = {
  meta?: { regularMarketPrice?: number; previousClose?: number; chartPreviousClose?: number; currency?: string; exchangeName?: string; fullExchangeName?: string; shortName?: string; longName?: string; regularMarketTime?: number };
  timestamp?: number[];
  indicators?: { quote?: Array<{ open?: Array<number | null>; high?: Array<number | null>; low?: Array<number | null>; close?: Array<number | null>; volume?: Array<number | null> }> };
};
type SearchItem = { symbol: string; name: string; englishName: string; market: string; provider: string };

let snapshotCache: { expiresAt: number; value: unknown } | undefined;
let kisTokenCache: { token: string; expiresAt: number } | undefined;
let kisTokenRequest: Promise<string> | undefined;
let kisMinuteCandleCache: { key: string; fetchedAt: number; candles: Candle[] } | undefined;
let kisMinuteCandleRequest: Promise<Candle[]> | undefined;
const kisDailyCandleCache = new Map<string, { fetchedAt: number; candles: Candle[] }>();

class MarketApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

type KisRecord = Record<string, string | number | null | undefined>;
type KisResponse = { rt_cd?: string; msg_cd?: string; msg1?: string; output?: KisRecord | KisRecord[]; output1?: KisRecord | KisRecord[]; output2?: KisRecord | KisRecord[]; output3?: KisRecord | KisRecord[] };

function kisCredentials() {
  const appKey = process.env.KIS_APP_KEY?.trim();
  const appSecret = process.env.KIS_APP_SECRET?.trim();
  if (!appKey || !appSecret) throw new MarketApiError(503, "credentials_required", "KIS 시세 연결을 위해 APP KEY와 APP SECRET이 필요합니다.");
  return { appKey, appSecret, symbol: process.env.KIS_FUTURES_SYMBOL?.trim() || DEFAULT_KIS_FUTURES_SYMBOL };
}

function hasKisCredentials() {
  return Boolean(process.env.KIS_APP_KEY?.trim() && process.env.KIS_APP_SECRET?.trim());
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function edgeCache() {
  if (typeof caches === "undefined") return null;
  return (caches as CacheStorage & { default?: Cache }).default ?? null;
}

async function kisFingerprint(appKey: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(appKey));
  return [...new Uint8Array(digest).slice(0, 8)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function tokenCacheRequest(appKey: string) {
  return new Request(`https://mad-stock.internal/kis-token/${await kisFingerprint(appKey)}`);
}

async function persistentCacheKey(appKey: string, scope: string) {
  return `kis:${await kisFingerprint(appKey)}:${scope}`;
}

async function kisCacheRequest(appKey: string, scope: string) {
  return new Request(`https://mad-stock.internal/kis-cache/${await kisFingerprint(appKey)}/${encodeURIComponent(scope)}`);
}

async function cachedKisToken(appKey: string) {
  try {
    const persistent = await readMarketCache<{ token?: string; expiresAt?: number }>(await persistentCacheKey(appKey, "access-token"));
    if (persistent?.token && persistent.expiresAt && persistent.expiresAt > Date.now() + 60_000) {
      return { token: persistent.token, expiresAt: persistent.expiresAt };
    }
  } catch { /* Fall through to the regional edge cache. */ }
  try {
    const cache = edgeCache();
    if (!cache) return null;
    const response = await cache.match(await tokenCacheRequest(appKey));
    if (!response) return null;
    const value = await response.json() as { token?: string; expiresAt?: number };
    if (!value.token || !value.expiresAt || value.expiresAt <= Date.now() + 60_000) return null;
    return { token: value.token, expiresAt: value.expiresAt };
  } catch { return null; }
}

async function cacheKisToken(appKey: string, value: { token: string; expiresAt: number }) {
  try {
    await writeMarketCache(await persistentCacheKey(appKey, "access-token"), value, value.expiresAt);
  } catch { /* Regional cache remains available when D1 is unavailable. */ }
  try {
    const cache = edgeCache();
    if (!cache) return;
    const maxAge = Math.max(60, Math.floor((value.expiresAt - Date.now()) / 1000));
    await cache.put(await tokenCacheRequest(appKey), new Response(JSON.stringify(value), {
      headers: { "Cache-Control": `max-age=${maxAge}`, "Content-Type": "application/json" },
    }));
  } catch { /* Memory cache remains available when edge cache is unavailable. */ }
}

async function cachedKisCandles(appKey: string, scope: string) {
  try {
    const persistent = await readMarketCache<{ fetchedAt?: number; candles?: Candle[] }>(await persistentCacheKey(appKey, scope));
    if (persistent?.fetchedAt && Array.isArray(persistent.candles)) return { fetchedAt: persistent.fetchedAt, candles: persistent.candles };
  } catch { /* Fall through to the regional edge cache. */ }
  try {
    const cache = edgeCache();
    if (!cache) return null;
    const response = await cache.match(await kisCacheRequest(appKey, scope));
    if (!response) return null;
    const value = await response.json() as { fetchedAt?: number; candles?: Candle[] };
    if (!value.fetchedAt || !Array.isArray(value.candles)) return null;
    return { fetchedAt: value.fetchedAt, candles: value.candles };
  } catch { return null; }
}

async function cacheKisCandles(appKey: string, scope: string, value: { fetchedAt: number; candles: Candle[] }) {
  try {
    await writeMarketCache(await persistentCacheKey(appKey, scope), value, Date.now() + 25 * 60 * 60_000);
  } catch { /* Regional cache remains available when D1 is unavailable. */ }
  try {
    const cache = edgeCache();
    if (!cache) return;
    await cache.put(await kisCacheRequest(appKey, scope), new Response(JSON.stringify(value), {
      headers: { "Cache-Control": "max-age=90000", "Content-Type": "application/json" },
    }));
  } catch { /* Memory cache remains available when edge cache is unavailable. */ }
}

async function issueKisAccessToken() {
  const { appKey, appSecret } = kisCredentials();
  const edgeToken = await cachedKisToken(appKey);
  if (edgeToken) {
    kisTokenCache = edgeToken;
    return edgeToken.token;
  }
  if (kisTokenCache && kisTokenCache.expiresAt > Date.now() + 60_000) return kisTokenCache.token;
  const response = await fetch(`${KIS_API}/oauth2/tokenP`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", appkey: appKey, appsecret: appSecret }),
    signal: AbortSignal.timeout(7000),
  });
  const body = await response.json() as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !body.access_token) throw new MarketApiError(502, "kis_auth_failed", body.error_description ?? "KIS 시세 인증에 실패했습니다.");
  kisTokenCache = { token: body.access_token, expiresAt: Date.now() + Math.max(300, body.expires_in ?? 3600) * 1000 };
  await cacheKisToken(appKey, kisTokenCache);
  return body.access_token;
}

async function kisAccessToken() {
  if (kisTokenCache && kisTokenCache.expiresAt > Date.now() + 60_000) return kisTokenCache.token;
  if (!kisTokenRequest) kisTokenRequest = issueKisAccessToken();
  try { return await kisTokenRequest; }
  finally { kisTokenRequest = undefined; }
}

async function kisGet(path: string, trId: string, params: Record<string, string>) {
  const { appKey, appSecret } = kisCredentials();
  const token = await kisAccessToken();
  const query = new URLSearchParams(params);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(`${KIS_API}${path}?${query}`, {
      headers: { authorization: `Bearer ${token}`, appkey: appKey, appsecret: appSecret, tr_id: trId, custtype: "P", Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    const body = await response.json() as KisResponse;
    const rateLimited = body.msg_cd === "EGW00201" || /초당\s*거래건수/.test(body.msg1 ?? "");
    if ((!response.ok || (body.rt_cd != null && body.rt_cd !== "0")) && rateLimited && attempt === 0) {
      await wait(1100);
      continue;
    }
    if (!response.ok || (body.rt_cd != null && body.rt_cd !== "0")) throw new MarketApiError(response.status >= 400 ? response.status : 502, "kis_market_error", body.msg1 ?? `KIS 시세 응답 오류 (${body.msg_cd ?? response.status})`);
    return body;
  }
  throw new MarketApiError(502, "kis_market_error", "KIS 시세 호출 한도를 잠시 초과했습니다.");
}

function kisRows(value: KisRecord | KisRecord[] | undefined) {
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

function recordValue(row: KisRecord, keys: string[]) {
  for (const key of keys) if (row[key] != null && String(row[key]).trim() !== "") return row[key];
  return null;
}

function kstCursor(date = new Date()) {
  const shifted = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear(); const month = shifted.getUTCMonth(); const day = shifted.getUTCDate();
  let hour = shifted.getUTCHours(); const minute = shifted.getUTCMinutes(); const second = shifted.getUTCSeconds();
  if (hour >= 6 && hour < 18) hour = 6;
  const ymd = `${year}${String(month + 1).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  const hms = `${String(hour).padStart(2, "0")}${String(hour === 6 ? 0 : minute).padStart(2, "0")}${String(hour === 6 ? 0 : second).padStart(2, "0")}`;
  return { date: ymd, hour: hms };
}

function kisTimestamp(row: KisRecord, fallbackDate: string) {
  const date = String(recordValue(row, ["stck_bsop_date", "futs_bsop_date", "bsop_date", "date"]) ?? fallbackDate).replace(/[^0-9]/g, "").slice(0, 8);
  const time = String(recordValue(row, ["stck_cntg_hour", "futs_cntg_hour", "bsop_hour", "cntg_hour", "time"]) ?? "000000").replace(/[^0-9]/g, "").padEnd(6, "0").slice(0, 6);
  if (date.length !== 8) return null;
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T${time.slice(0, 2)}:${time.slice(2, 4)}:${time.slice(4, 6)}+09:00`;
}

function candlesFromKis(rows: KisRecord[], fallbackDate: string) {
  return rows.flatMap((row) => {
    const timestamp = kisTimestamp(row, fallbackDate);
    const close = parseNumber(recordValue(row, ["futs_prpr", "stck_prpr", "futs_clpr", "stck_clpr", "clpr", "close"]));
    if (!timestamp || close == null || close <= 0) return [];
    const open = parseNumber(recordValue(row, ["futs_oprc", "stck_oprc", "oprc", "open"])) ?? close;
    const high = parseNumber(recordValue(row, ["futs_hgpr", "stck_hgpr", "hgpr", "high"])) ?? close;
    const low = parseNumber(recordValue(row, ["futs_lwpr", "stck_lwpr", "lwpr", "low"])) ?? close;
    const volume = parseNumber(recordValue(row, ["cntg_vol", "acml_vol", "volume"])) ?? 0;
    return [{ timestamp, open, high, low, close, volume } satisfies Candle];
  });
}

async function kisMinuteHistory() {
  const { appKey, symbol } = kisCredentials();
  const key = `minute-${symbol}`;
  let cached = kisMinuteCandleCache?.key === key ? kisMinuteCandleCache : undefined;
  if (!cached || Date.now() - cached.fetchedAt >= KIS_MINUTE_REFRESH_MS) {
    const edgeValue = await cachedKisCandles(appKey, key);
    if (edgeValue && (!cached || edgeValue.fetchedAt > cached.fetchedAt)) cached = { key, ...edgeValue };
  }
  if (cached && Date.now() - cached.fetchedAt < KIS_MINUTE_REFRESH_MS) {
    kisMinuteCandleCache = cached;
    return cached.candles;
  }
  if (kisMinuteCandleRequest) return kisMinuteCandleRequest;
  kisMinuteCandleRequest = (async () => {
    try {
      let cursor = kstCursor(); const collected: Candle[] = [];
      const pageCount = cached?.candles.length ? 1 : 4;
      for (let page = 0; page < pageCount; page += 1) {
        if (page > 0) await wait(1100);
        const body = await kisGet("/uapi/domestic-futureoption/v1/quotations/inquire-time-fuopchartprice", "FHKIF03020200", {
          FID_COND_MRKT_DIV_CODE: "F", FID_INPUT_ISCD: symbol, FID_HOUR_CLS_CODE: "60", FID_PW_DATA_INCU_YN: "Y",
          FID_FAKE_TICK_INCU_YN: "N", FID_INPUT_DATE_1: cursor.date, FID_INPUT_HOUR_1: cursor.hour,
        });
        const candles = candlesFromKis(kisRows(body.output2), cursor.date);
        if (!candles.length) break;
        collected.push(...candles);
        const oldest = candles.reduce((a, b) => a.timestamp < b.timestamp ? a : b);
        const next = new Date(new Date(oldest.timestamp).getTime() - 60_000);
        if (!Number.isFinite(next.getTime())) break;
        cursor = kstCursor(next);
      }
      const merged = [...new Map([...(cached?.candles ?? []), ...collected].map((item) => [item.timestamp, item])).values()]
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp)).slice(-1200);
      if (!merged.length) throw new MarketApiError(502, "kis_chart_empty", "KIS 주간선물 차트 데이터가 비어 있습니다.");
      const value = { fetchedAt: Date.now(), candles: merged };
      kisMinuteCandleCache = { key, ...value };
      await cacheKisCandles(appKey, key, value);
      return merged;
    } catch (error) {
      if (cached?.candles.length) return cached.candles;
      throw error;
    }
  })();
  try { return await kisMinuteCandleRequest; }
  finally { kisMinuteCandleRequest = undefined; }
}

async function kisMinuteCandles(interval: MinuteInterval) {
  return aggregateMinuteCandles(await kisMinuteHistory(), interval);
}

async function kisDailyCandles(period: string) {
  const { appKey, symbol } = kisCredentials();
  const key = `daily-${symbol}-${period}`;
  let cached = kisDailyCandleCache.get(key);
  if (!cached || Date.now() - cached.fetchedAt >= KIS_DAILY_REFRESH_MS) {
    const edgeValue = await cachedKisCandles(appKey, key);
    if (edgeValue && (!cached || edgeValue.fetchedAt > cached.fetchedAt)) cached = edgeValue;
  }
  if (cached && Date.now() - cached.fetchedAt < KIS_DAILY_REFRESH_MS) {
    kisDailyCandleCache.set(key, cached);
    return cached.candles;
  }
  const now = new Date(); const end = kstCursor(now).date;
  const startDate = new Date(now); startDate.setUTCFullYear(startDate.getUTCFullYear() - (period === "month" ? 10 : period === "week" ? 5 : 1));
  const start = kstCursor(startDate).date; const code = period === "month" ? "M" : period === "week" ? "W" : "D";
  const body = await kisGet("/uapi/domestic-futureoption/v1/quotations/inquire-daily-fuopchartprice", "FHKIF03020100", {
    FID_COND_MRKT_DIV_CODE: "F", FID_INPUT_ISCD: symbol, FID_INPUT_DATE_1: start, FID_INPUT_DATE_2: end, FID_PERIOD_DIV_CODE: code,
  });
  const candles = candlesFromKis(kisRows(body.output2), end).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (!candles.length && cached?.candles.length) return cached.candles;
  const value = { fetchedAt: Date.now(), candles };
  kisDailyCandleCache.set(key, value);
  await cacheKisCandles(appKey, key, value);
  return candles;
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

function parseNumber(value: string | number | null | undefined) {
  const parsed = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function validateSymbol(value: string) {
  const symbol = value.trim().toUpperCase().replace(/\.(KS|KQ)$/i, "");
  if (!/^[A-Z0-9.-]{1,16}$/.test(symbol)) throw new MarketApiError(400, "invalid_symbol", "올바른 종목코드 또는 티커를 입력해 주세요.");
  return symbol;
}

async function providerGet<T>(url: string, timeout = 6000): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; MAD-STOCK-Market/1.0)" },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new MarketApiError(response.status, "provider_unavailable", `시세 공급자 응답 오류 (${response.status})`);
  return response.json() as Promise<T>;
}

function periodGroup(period: string) {
  return period === "week" ? "week" as const : period === "month" ? "month" as const : "none" as const;
}

function candleKey(timestamp: string, group: "none" | "week" | "month") {
  const date = new Date(timestamp);
  if (group === "month") return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  if (group === "week") {
    const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day = monday.getUTCDay() || 7;
    monday.setUTCDate(monday.getUTCDate() - day + 1);
    return monday.toISOString().slice(0, 10);
  }
  return timestamp;
}

function aggregateCandles(candles: Candle[], group: "none" | "week" | "month") {
  const ordered = [...candles].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (group === "none") return ordered;
  const groups = new Map<string, Candle>();
  for (const candle of ordered) {
    const key = candleKey(candle.timestamp, group);
    const current = groups.get(key);
    if (!current) groups.set(key, { ...candle, timestamp: key });
    else groups.set(key, { ...current, high: Math.max(current.high, candle.high), low: Math.min(current.low, candle.low), close: candle.close, volume: current.volume + candle.volume });
  }
  return [...groups.values()];
}

function dateFromNaver(value: string) {
  if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00+09:00`;
  return value;
}

function candlesFromNaver(body: NaverChart, group: "none" | "week" | "month") {
  const candles = (body.priceInfos ?? []).map((item) => ({
    timestamp: dateFromNaver(item.localDate), open: item.openPrice, high: item.highPrice, low: item.lowPrice,
    close: item.closePrice, volume: item.accumulatedTradingVolume ?? 0,
  })).filter((item) => [item.open, item.high, item.low, item.close].every(Number.isFinite));
  return aggregateCandles(candles, group);
}

function marketOf(symbol: string) {
  return directory.find(([item]) => item === symbol)?.[3] ?? (/^\d{6}$/.test(symbol) ? "KOSPI" : "NASDAQ");
}

function naverWorldCodes(symbol: string) {
  const pair = Object.values(adrPairs).find((item) => item.globalSymbol === symbol);
  if (pair) return [pair.globalNaver];
  return marketOf(symbol) === "NYSE" ? [symbol, `${symbol}.N`, `${symbol}.O`] : [`${symbol}.O`, symbol, `${symbol}.N`];
}

async function naverBasic(symbol: string): Promise<NaverBasic> {
  if (/^\d{6}$/.test(symbol)) return providerGet<NaverBasic>(`${NAVER_MOBILE}/stock/${symbol}/basic`);
  let lastError: unknown;
  for (const code of naverWorldCodes(symbol)) {
    try { return await providerGet<NaverBasic>(`${NAVER_API}/stock/${encodeURIComponent(code)}/basic`); }
    catch (error) { lastError = error; }
  }
  throw lastError ?? new MarketApiError(404, "stock_not_found", "종목을 찾지 못했습니다.");
}

async function publicBasic(symbol: string) {
  try { return { basic: await naverBasic(symbol), source: "Naver Finance" }; }
  catch {
    const result = await yahooRaw(yahooSymbols(symbol)[0], "minute", 1);
    const meta = result.meta;
    if (meta?.regularMarketPrice == null) throw new MarketApiError(404, "stock_not_found", "공개 시세에서 종목을 찾지 못했습니다.");
    return {
      source: "Yahoo Finance",
      basic: {
        symbolCode: symbol,
        stockName: directory.find(([item]) => item === symbol)?.[1] ?? meta.shortName ?? meta.longName ?? symbol,
        stockNameEng: meta.longName ?? meta.shortName ?? symbol,
        closePrice: String(meta.regularMarketPrice),
        fluctuationsRatio: meta.previousClose ? String((meta.regularMarketPrice / meta.previousClose - 1) * 100) : undefined,
        localTradedAt: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString(),
        delayTimeName: "거래소 정책에 따라 지연",
        stockExchangeType: { name: meta.fullExchangeName ?? meta.exchangeName ?? marketOf(symbol) },
        currencyType: { code: meta.currency ?? (/^\d{6}$/.test(symbol) ? "KRW" : "USD") },
      } satisfies NaverBasic,
    };
  }
}

async function naverCandles(symbol: string, period: string) {
  const group = periodGroup(period);
  if (/^\d{6}$/.test(symbol)) {
    const body = await providerGet<NaverChart>(`${NAVER_API}/chart/domestic/item/${symbol}?periodType=dayCandle`);
    return candlesFromNaver(body, group);
  }
  let lastError: unknown;
  for (const code of naverWorldCodes(symbol)) {
    try {
      const body = await providerGet<NaverChart>(`${NAVER_API}/chart/foreign/item/${encodeURIComponent(code)}?periodType=dayCandle`);
      const candles = candlesFromNaver(body, group);
      if (candles.length) return candles;
    } catch (error) { lastError = error; }
  }
  throw lastError ?? new MarketApiError(404, "chart_not_found", "차트 데이터를 찾지 못했습니다.");
}

function yahooSymbols(symbol: string) {
  if (!/^\d{6}$/.test(symbol)) return [symbol];
  return marketOf(symbol) === "KOSDAQ" ? [`${symbol}.KQ`, `${symbol}.KS`] : [`${symbol}.KS`, `${symbol}.KQ`];
}

function yahooConfig(period: string, minuteInterval: MinuteInterval) {
  if (period === "minute") {
    if (minuteInterval === 1) return { interval: "1m", range: "1d" };
    if (minuteInterval === 5 || minuteInterval === 10) return { interval: "5m", range: "5d" };
    if (minuteInterval === 30) return { interval: "30m", range: "1mo" };
    return { interval: "60m", range: "3mo" };
  }
  return { interval: "1d", range: period === "month" ? "10y" : period === "week" ? "5y" : "1y" };
}

async function yahooRaw(symbol: string, period: string, minuteInterval: MinuteInterval = 1): Promise<YahooResult> {
  const { interval, range } = yahooConfig(period, minuteInterval);
  let lastError: unknown;
  for (const base of YAHOO_CHARTS) {
    try {
      const body = await providerGet<{ chart?: { result?: YahooResult[]; error?: { description?: string } } }>(`${base}/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includePrePost=true`, 5500);
      const result = body.chart?.result?.[0];
      if (result) return result;
    } catch (error) { lastError = error; }
  }
  throw lastError ?? new MarketApiError(502, "yahoo_unavailable", "Yahoo Finance 차트 연결에 실패했습니다.");
}

function candlesFromYahoo(result: YahooResult, group: "none" | "week" | "month", multiplier = 1) {
  const quote = result.indicators?.quote?.[0];
  const timestamps = result.timestamp ?? [];
  if (!quote) return [];
  const candles = timestamps.flatMap((stamp, index) => {
    const close = quote.close?.[index]; const open = quote.open?.[index] ?? close;
    const high = quote.high?.[index] ?? close; const low = quote.low?.[index] ?? close;
    if ([open, high, low, close].some((value) => value == null || !Number.isFinite(value))) return [];
    return [{ timestamp: new Date(stamp * 1000).toISOString(), open: open! * multiplier, high: high! * multiplier, low: low! * multiplier, close: close! * multiplier, volume: quote.volume?.[index] ?? 0 }];
  });
  return aggregateCandles(candles, group);
}

function aggregateMinuteCandles(candles: Candle[], minutes: MinuteInterval) {
  if (minutes === 1) return candles;
  const width = minutes * 60_000;
  const groups = new Map<number, Candle>();
  for (const candle of [...candles].sort((a, b) => a.timestamp.localeCompare(b.timestamp))) {
    const stamp = new Date(candle.timestamp).getTime();
    if (!Number.isFinite(stamp)) continue;
    const key = Math.floor(stamp / width) * width;
    const current = groups.get(key);
    if (!current) groups.set(key, { ...candle, timestamp: new Date(key).toISOString() });
    else groups.set(key, { ...current, high: Math.max(current.high, candle.high), low: Math.min(current.low, candle.low), close: candle.close, volume: current.volume + candle.volume });
  }
  return [...groups.values()];
}

async function yahooCandles(symbol: string, period: string, minuteInterval: MinuteInterval = 1) {
  let lastError: unknown;
  for (const candidate of yahooSymbols(symbol)) {
    try {
      const result = await yahooRaw(candidate, period, minuteInterval);
      const rawCandles = candlesFromYahoo(result, periodGroup(period));
      const candles = period === "minute" ? aggregateMinuteCandles(rawCandles, minuteInterval) : rawCandles;
      if (candles.length) return { candles, meta: result.meta, resolvedSymbol: candidate };
    } catch (error) { lastError = error; }
  }
  throw lastError ?? new MarketApiError(404, "chart_not_found", "차트 데이터를 찾지 못했습니다.");
}

async function stockCandles(symbol: string, period: string, minuteInterval: MinuteInterval) {
  if (period === "minute") {
    try { return { ...(await yahooCandles(symbol, period, minuteInterval)), source: "Yahoo Finance", effectivePeriod: "minute", delayed: false }; }
    catch { /* daily fallback below */ }
  }
  try {
    return { candles: await naverCandles(symbol, period), source: "Naver Finance", effectivePeriod: period === "minute" ? "day" : period, delayed: period === "minute" };
  } catch {
    const yahoo = await yahooCandles(symbol, period === "minute" ? "day" : period, minuteInterval);
    return { ...yahoo, source: "Yahoo Finance", effectivePeriod: period === "minute" ? "day" : period, delayed: period === "minute" };
  }
}

function normalizedClose(candles: Candle[]) {
  const base = candles[0]?.close;
  if (!base) return [];
  return candles.map((item) => ({ timestamp: item.timestamp, close: item.close, value: Number((item.close / base * 100).toFixed(3)) }));
}

function alignPairCandles(krCandles: Candle[], globalCandles: Candle[], period: string) {
  const kr = [...krCandles].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const global = [...globalCandles].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (period !== "minute") {
    const krDates = new Set(kr.map((item) => item.timestamp.slice(0, 10)));
    const globalDates = new Set(global.map((item) => item.timestamp.slice(0, 10)));
    const commonDates = new Set([...krDates].filter((date) => globalDates.has(date)));
    if (commonDates.size >= 2) {
      return {
        kr: kr.filter((item) => commonDates.has(item.timestamp.slice(0, 10))),
        global: global.filter((item) => commonDates.has(item.timestamp.slice(0, 10))),
        comparisonMode: "same-market-dates",
      };
    }
  }
  const count = Math.min(kr.length, global.length);
  return { kr: kr.slice(-count), global: global.slice(-count), comparisonMode: period === "minute" ? "session-progress" : "latest-common-count" };
}

async function latestIndex(symbol: "KOSPI" | "KOSDAQ") {
  const prices = await providerGet<NaverPrice[]>(`${NAVER_MOBILE}/index/${symbol}/price?pageSize=1&page=1`);
  return prices[0];
}

async function latestExchange(code: "FX_USDKRW" | "FX_JPYKRW") {
  const prices = await providerGet<NaverPrice[]>(`${NAVER_API}/marketindex/exchange/${code}/prices?page=1&pageSize=1`);
  return prices[0];
}

async function yahooQuote(symbol: string) {
  try {
    const result = await yahooRaw(symbol, "minute");
    const value = result.meta?.regularMarketPrice ?? null;
    const previous = result.meta?.previousClose ?? result.meta?.chartPreviousClose ?? null;
    return { value, changeRate: value != null && previous ? (value / previous - 1) * 100 : null, timestamp: result.meta?.regularMarketTime ? new Date(result.meta.regularMarketTime * 1000).toISOString() : null };
  } catch { return { value: null, changeRate: null, timestamp: null }; }
}

async function buildSnapshot() {
  const [kospiResult, kosdaqResult, usdResult, jpyResult, majorsResult, es, nq, sp500, nasdaq, dow, nikkei, hangSeng, vix, gold, ...pairResults] = await Promise.all([
    latestIndex("KOSPI").then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    latestIndex("KOSDAQ").then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    latestExchange("FX_USDKRW").then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    latestExchange("FX_JPYKRW").then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    providerGet<{ majors?: NaverMajor[] }>(`${NAVER_API}/marketindex/majors/part1`).then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    yahooQuote("ES=F"), yahooQuote("NQ=F"),
    yahooQuote("^GSPC"), yahooQuote("^IXIC"), yahooQuote("^DJI"), yahooQuote("^N225"), yahooQuote("^HSI"), yahooQuote("^VIX"), yahooQuote("GC=F"),
    ...Object.values(adrPairs).flatMap((pair) => [
      naverBasic(pair.krSymbol).then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
      naverBasic(pair.globalSymbol).then((value) => ({ ok: true as const, value })).catch(() => ({ ok: false as const })),
    ]),
  ]);

  const majorList = majorsResult.ok ? majorsResult.value.majors ?? [] : [];
  const majorUsd = majorList.find((item) => item.reutersCode === "FX_USDKRW");
  const wti = majorList.find((item) => item.reutersCode === "CLcv1");
  const fxValue = parseNumber(majorUsd?.closePrice) ?? (usdResult.ok ? parseNumber(usdResult.value.closePrice) : null);
  const pairs = Object.entries(adrPairs).map(([id, pair], index) => {
    const krResult = pairResults[index * 2]; const globalResult = pairResults[index * 2 + 1];
    const krPrice = krResult?.ok ? parseNumber(krResult.value.closePrice) : null;
    const globalPrice = globalResult?.ok ? parseNumber(globalResult.value.closePrice) : null;
    const convertedPrice = globalPrice != null && fxValue != null ? globalPrice * fxValue / pair.underlyingPerDr : null;
    return { id, ...pair, krPrice, globalPrice, convertedPrice, gap: krPrice && convertedPrice ? (convertedPrice / krPrice - 1) * 100 : null, timestamp: globalResult?.ok ? globalResult.value.localTradedAt : krResult?.ok ? krResult.value.localTradedAt : null, source: "Naver Finance" };
  });
  const market = (symbol: string, label: string, value: number | null, changeRate: number | null, timestamp: string | null | undefined, source: string, delay: string) => ({ symbol, label, value, changeRate, timestamp, source, delay });
  const markets = [
    market("KOSPI", "코스피", kospiResult.ok ? parseNumber(kospiResult.value.closePrice) : null, kospiResult.ok ? parseNumber(kospiResult.value.fluctuationsRatio) : null, kospiResult.ok ? kospiResult.value.localTradedAt : null, "Naver Finance", "장중 실시간"),
    market("KOSDAQ", "코스닥", kosdaqResult.ok ? parseNumber(kosdaqResult.value.closePrice) : null, kosdaqResult.ok ? parseNumber(kosdaqResult.value.fluctuationsRatio) : null, kosdaqResult.ok ? kosdaqResult.value.localTradedAt : null, "Naver Finance", "장중 실시간"),
    market("USDKRW", "원/달러", fxValue, parseNumber(majorUsd?.fluctuationsRatio) ?? (usdResult.ok ? parseNumber(usdResult.value.fluctuationsRatio) : null), majorUsd?.localTradedAt ?? (usdResult.ok ? usdResult.value.localTradedAt : null), "Naver Finance", "은행 고시"),
    market("JPYKRW", "원/엔(100엔)", jpyResult.ok ? parseNumber(jpyResult.value.closePrice) : null, jpyResult.ok ? parseNumber(jpyResult.value.fluctuationsRatio) : null, jpyResult.ok ? jpyResult.value.localTradedAt : null, "Naver Finance", "은행 고시"),
    market("WTI", "WTI 국제유가", parseNumber(wti?.closePrice), parseNumber(wti?.fluctuationsRatio), wti?.localTradedAt, "Naver Finance", wti?.delayTimeName ?? "10분 지연"),
    market("ES", "미국 S&P 야간선물", es.value, es.changeRate, es.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("NQ", "미국 나스닥 야간선물", nq.value, nq.changeRate, nq.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("KS200", "코스피200 주간선물", null, null, null, "KIS OpenAPI", hasKisCredentials() ? "주간장 08:45–15:45" : "APP KEY 연결 대기"),
    market("SP500", "S&P 500", sp500.value, sp500.changeRate, sp500.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("NASDAQ", "나스닥 종합", nasdaq.value, nasdaq.changeRate, nasdaq.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("DOW", "다우존스", dow.value, dow.changeRate, dow.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("NIKKEI", "닛케이 225", nikkei.value, nikkei.changeRate, nikkei.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("HANGSENG", "항셍 지수", hangSeng.value, hangSeng.changeRate, hangSeng.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("VIX", "VIX 변동성", vix.value, vix.changeRate, vix.timestamp, "Yahoo Finance", "거래소별 지연"),
    market("GOLD", "금 선물", gold.value, gold.changeRate, gold.timestamp, "Yahoo Finance", "거래소별 지연"),
  ];
  return {
    status: "live", source: `Naver Finance + Yahoo Finance${hasKisCredentials() ? " + KIS OpenAPI" : ""}`, providerMode: "read-only-market-feeds", fetchedAt: new Date().toISOString(), pollIntervalMs: 60000,
    fx: { symbol: "USDKRW", label: "원/달러", value: fxValue, timestamp: majorUsd?.localTradedAt ?? (usdResult.ok ? usdResult.value.localTradedAt : null) },
    indicators: markets.slice(0, 2), markets, pairs,
    privacy: "public_market_data_only",
  };
}

async function getSnapshot() {
  if (snapshotCache && snapshotCache.expiresAt > Date.now()) return snapshotCache.value;
  const value = await buildSnapshot();
  snapshotCache = { value, expiresAt: Date.now() + 20_000 };
  return value;
}

async function getPairChart(pairId: PairId, period: string, minuteInterval: MinuteInterval) {
  const pair = adrPairs[pairId];
  const [kr, global] = await Promise.all([stockCandles(pair.krSymbol, period, minuteInterval), stockCandles(pair.globalSymbol, period, minuteInterval)]);
  const aligned = alignPairCandles(kr.candles, global.candles, period);
  return { status: "live", kind: "pair", pairId, period, minuteInterval, effectivePeriod: kr.effectivePeriod === "minute" && global.effectivePeriod === "minute" ? "minute" : period === "minute" ? "day" : period, comparisonMode: aligned.comparisonMode, source: `${kr.source} + ${global.source}`, delayed: kr.delayed || global.delayed, krSeries: normalizedClose(aligned.kr), globalSeries: normalizedClose(aligned.global), fetchedAt: new Date().toISOString() };
}

async function getStock(symbolValue: string, period: string, minuteInterval: MinuteInterval) {
  const symbol = validateSymbol(symbolValue);
  const [quote, chart] = await Promise.all([publicBasic(symbol), stockCandles(symbol, period, minuteInterval)]);
  const basic = quote.basic;
  const info = Object.fromEntries((basic.stockItemTotalInfos ?? []).map((item) => [item.key, item.value]));
  const currency = basic.currencyType?.code === "USD" || !/^\d{6}$/.test(symbol) ? "USD" as const : "KRW" as const;
  const lastPrice = parseNumber(basic.closePrice);
  if (lastPrice == null) throw new MarketApiError(404, "stock_not_found", "공개 시세에서 종목을 찾지 못했습니다.");
  return {
    status: "live", kind: "stock", period, minuteInterval, effectivePeriod: chart.effectivePeriod, delayed: chart.delayed, source: `${chart.source} · ${quote.source} quote`,
    stock: { symbol: basic.symbolCode ?? symbol, name: basic.stockName ?? symbol, englishName: basic.stockNameEng ?? basic.stockName ?? symbol, market: basic.stockExchangeType?.name ?? basic.stockExchangeType?.nameKor ?? marketOf(symbol), currency, securityType: info["상품유형"] ?? "주식", status: "ACTIVE", sharesOutstanding: info["상장주식수"]?.replace(/[^0-9]/g, "") || null, listDate: info["상장일"] ?? null },
    price: { symbol, lastPrice, currency, timestamp: basic.localTradedAt ?? new Date().toISOString(), changeRate: parseNumber(basic.fluctuationsRatio), delay: basic.delayTimeName ?? null },
    candles: chart.candles, fetchedAt: new Date().toISOString(),
  };
}

async function getIndicator(symbolValue: string, period: string, minuteInterval: MinuteInterval) {
  const symbol = symbolValue === "KOSDAQ" ? "KOSDAQ" : "KOSPI";
  try {
    const yahoo = await yahooCandles(symbol === "KOSPI" ? "^KS11" : "^KQ11", period, minuteInterval);
    return { status: "live", kind: "indicator", symbol, period, minuteInterval, effectivePeriod: period, source: "Yahoo Finance", delayed: false, candles: yahoo.candles, fetchedAt: new Date().toISOString() };
  } catch {
    const prices = await providerGet<NaverPrice[]>(`${NAVER_MOBILE}/index/${symbol}/price?pageSize=180&page=1`);
    const candles = prices.map((item) => ({ timestamp: dateFromNaver(item.localTradedAt), open: parseNumber(item.openPrice) ?? 0, high: parseNumber(item.highPrice) ?? 0, low: parseNumber(item.lowPrice) ?? 0, close: parseNumber(item.closePrice) ?? 0, volume: 0 })).filter((item) => item.close > 0);
    return { status: "live", kind: "indicator", symbol, period, effectivePeriod: period === "minute" ? "day" : period, source: "Naver Finance", delayed: period === "minute", candles: aggregateCandles(candles, periodGroup(period)), fetchedAt: new Date().toISOString() };
  }
}

const marketSymbols: Record<string, { yahoo: string; multiplier?: number }> = {
  KOSPI: { yahoo: "^KS11" }, KOSDAQ: { yahoo: "^KQ11" }, USDKRW: { yahoo: "KRW=X" }, JPYKRW: { yahoo: "JPYKRW=X", multiplier: 100 },
  WTI: { yahoo: "CL=F" }, ES: { yahoo: "ES=F" }, NQ: { yahoo: "NQ=F" },
  SP500: { yahoo: "^GSPC" }, NASDAQ: { yahoo: "^IXIC" }, DOW: { yahoo: "^DJI" }, NIKKEI: { yahoo: "^N225" },
  HANGSENG: { yahoo: "^HSI" }, VIX: { yahoo: "^VIX" }, GOLD: { yahoo: "GC=F" },
};

async function getMarketChart(symbolValue: string, period: string, minuteInterval: MinuteInterval) {
  const symbol = symbolValue.toUpperCase();
  if (symbol === "KS200") {
    const candles = period === "minute" ? await kisMinuteCandles(minuteInterval) : await kisDailyCandles(period);
    if (!candles.length) throw new MarketApiError(502, "kis_chart_empty", "KIS 주간선물 차트 데이터가 비어 있습니다.");
    return { status: "live", kind: "market", symbol, period, minuteInterval, effectivePeriod: period, source: "KIS OpenAPI · KRX 주간선물", delayed: false, candles, fetchedAt: new Date().toISOString() };
  }
  const config = marketSymbols[symbol];
  if (!config) throw new MarketApiError(404, "market_not_found", "지원하지 않는 시장 지표입니다.");
  const result = await yahooRaw(config.yahoo, period, minuteInterval);
  const rawCandles = candlesFromYahoo(result, periodGroup(period), config.multiplier ?? 1);
  const candles = period === "minute" ? aggregateMinuteCandles(rawCandles, minuteInterval) : rawCandles;
  if (!candles.length) throw new MarketApiError(502, "chart_not_found", "시장 차트를 불러오지 못했습니다.");
  return { status: "live", kind: "market", symbol, period, minuteInterval, effectivePeriod: period, source: "Yahoo Finance", delayed: symbol === "KS200", candles, fetchedAt: new Date().toISOString() };
}

async function yahooCandidates(query: string) {
  try {
    const body = await providerGet<{ quotes?: Array<{ symbol?: string; shortname?: string; longname?: string; exchange?: string; quoteType?: string }> }>(`${YAHOO_SEARCH}?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0`, 4000);
    return (body.quotes ?? []).flatMap((item) => {
      if (!item.symbol || !["EQUITY", "ETF"].includes(item.quoteType ?? "")) return [];
      let symbol = item.symbol.toUpperCase();
      if (symbol.endsWith(".KS") || symbol.endsWith(".KQ")) symbol = symbol.slice(0, -3);
      if (!/^[A-Z0-9.-]{1,16}$/.test(symbol)) return [];
      return [{ symbol, name: item.shortname ?? item.longname ?? symbol, englishName: item.longname ?? item.shortname ?? symbol, market: item.exchange ?? "GLOBAL", provider: "Yahoo Finance search" }];
    });
  } catch { return []; }
}

async function search(queryValue: string) {
  const query = queryValue.trim();
  if (!query) return { status: "live", results: [] };
  const lower = query.toLowerCase();
  const local = directory.filter(([symbol, name, englishName]) => `${symbol} ${name} ${englishName}`.toLowerCase().includes(lower)).map(([symbol, name, englishName, market]) => ({ symbol, name, englishName, market, provider: "MAD STOCK directory" }));
  const remote = query.length >= 2 ? await yahooCandidates(query) : [];
  const looksLikeTicker = /^\d{6}$/.test(query) || (/^[A-Z][A-Z0-9.-]{0,7}$/.test(query) && query === query.toUpperCase());
  const direct = looksLikeTicker ? [{ symbol: validateSymbol(query), name: query.toUpperCase(), englishName: "종목코드 직접 조회", market: "KRX / US", provider: "Direct lookup" }] : [];
  const unique = new Map<string, SearchItem>();
  [...direct, ...local, ...remote].forEach((item) => { if (!unique.has(item.symbol)) unique.set(item.symbol, item); });
  return { status: "live", query, results: [...unique.values()].slice(0, 14) };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url); const mode = url.searchParams.get("mode") ?? "snapshot"; const period = url.searchParams.get("period") ?? "day";
    const intervalValue = Number(url.searchParams.get("interval") ?? "1");
    if (![1, 5, 10, 30, 60].includes(intervalValue)) throw new MarketApiError(400, "invalid_interval", "지원하지 않는 분봉 간격입니다.");
    const minuteInterval = intervalValue as MinuteInterval;
    if (!["minute", "day", "week", "month"].includes(period)) throw new MarketApiError(400, "invalid_period", "지원하지 않는 차트 주기입니다.");
    if (mode === "pair-chart") {
      const pair = url.searchParams.get("pair") as PairId | null;
      if (!pair || !(pair in adrPairs)) throw new MarketApiError(404, "unsupported_pair", "지원하지 않는 ADR 페어입니다.");
      return json(await getPairChart(pair, period, minuteInterval));
    }
    if (mode === "stock") return json(await getStock(url.searchParams.get("symbol") ?? "", period, minuteInterval));
    if (mode === "indicator") return json(await getIndicator(url.searchParams.get("symbol") ?? "KOSPI", period, minuteInterval));
    if (mode === "market-chart") return json(await getMarketChart(url.searchParams.get("symbol") ?? "", period, minuteInterval));
    if (mode === "search") return json(await search(url.searchParams.get("q") ?? ""));
    return json(await getSnapshot());
  } catch (error) {
    if (error instanceof MarketApiError) return json({ status: "error", code: error.code, message: error.message }, error.status >= 400 && error.status < 600 ? error.status : 502);
    const code = error instanceof Error && error.name === "TimeoutError" ? "upstream_timeout" : "upstream_unavailable";
    return json({ status: "error", code, message: "공개 시장 데이터 공급자에 연결하지 못했습니다. 잠시 후 자동으로 재시도합니다." }, 502);
  }
}
