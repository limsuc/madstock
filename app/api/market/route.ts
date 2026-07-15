export const dynamic = "force-dynamic";

const TOSS_API_BASE = "https://openapi.tossinvest.com";
const YAHOO_SEARCH_BASE = "https://query2.finance.yahoo.com/v1/finance/search";

const adrPairs = {
  skhynix: { company: "SK하이닉스", companyEn: "SK hynix", krSymbol: "000660", globalSymbol: "SKHY", venue: "NASDAQ", underlyingPerDr: 0.1, ratio: "10 ADR : 1 원주" },
  posco: { company: "POSCO홀딩스", companyEn: "POSCO Holdings", krSymbol: "005490", globalSymbol: "PKX", venue: "NYSE", underlyingPerDr: 0.25, ratio: "4 ADR : 1 원주" },
  kb: { company: "KB금융", companyEn: "KB Financial", krSymbol: "105560", globalSymbol: "KB", venue: "NYSE", underlyingPerDr: 1, ratio: "1 ADR : 1 원주" },
  shinhan: { company: "신한지주", companyEn: "Shinhan Financial", krSymbol: "055550", globalSymbol: "SHG", venue: "NYSE", underlyingPerDr: 2, ratio: "1 ADR : 2 원주" },
  skt: { company: "SK텔레콤", companyEn: "SK Telecom", krSymbol: "017670", globalSymbol: "SKM", venue: "NYSE", underlyingPerDr: 5 / 9, ratio: "9 ADR : 5 원주" },
  lgdisplay: { company: "LG디스플레이", companyEn: "LG Display", krSymbol: "034220", globalSymbol: "LPL", venue: "NYSE", underlyingPerDr: 0.5, ratio: "2 ADR : 1 원주" },
  kepco: { company: "한국전력", companyEn: "Korea Electric Power", krSymbol: "015760", globalSymbol: "KEP", venue: "NYSE", underlyingPerDr: 2, ratio: "1 ADR : 2 원주" },
} as const;

const directory = [
  ["005930", "삼성전자", "Samsung Electronics", "KOSPI"], ["000660", "SK하이닉스", "SK hynix", "KOSPI"],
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
  ["SKHY", "SK하이닉스 ADR", "SK hynix ADR", "NASDAQ"], ["PKX", "POSCO ADR", "POSCO Holdings ADR", "NYSE"],
  ["KB", "KB금융 ADR", "KB Financial ADR", "NYSE"], ["SHG", "신한지주 ADR", "Shinhan Financial ADR", "NYSE"],
] as const;

type PairId = keyof typeof adrPairs;
type TokenCache = { value: string; expiresAt: number };
type TossErrorBody = { error?: { code?: string; message?: string } | string; error_description?: string };
type RawCandle = { timestamp: string; openPrice: string; highPrice: string; lowPrice: string; closePrice: string; volume: string; currency?: string };
type Candle = { timestamp: string; open: number; high: number; low: number; close: number; volume: number };
type Price = { symbol: string; timestamp: string; lastPrice: string; currency: "KRW" | "USD" };
type StockInfo = { symbol: string; name: string; englishName: string; market: string; currency: "KRW" | "USD"; securityType: string; status: string; sharesOutstanding?: string | null; listDate?: string | null };

let tokenCache: TokenCache | undefined;
let pendingToken: Promise<string> | undefined;

class MarketApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
}

async function issueToken() {
  const clientId = process.env.TOSS_INVEST_CLIENT_ID;
  const clientSecret = process.env.TOSS_INVEST_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new MarketApiError(503, "credentials_required", "토스증권 Client ID와 Client Secret이 필요합니다.");

  const response = await fetch(`${TOSS_API_BASE}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(8000),
  });
  const body = await response.json().catch(() => ({})) as { access_token?: string; expires_in?: number } & TossErrorBody;
  if (!response.ok || !body.access_token) {
    const code = response.status === 403 ? "ip_not_allowed" : response.status === 401 ? "invalid_credentials" : "auth_failed";
    throw new MarketApiError(response.status || 502, code, body.error_description ?? "토스증권 인증에 실패했습니다.");
  }
  tokenCache = { value: body.access_token, expiresAt: Date.now() + Math.max((body.expires_in ?? 86400) - 120, 60) * 1000 };
  return body.access_token;
}

async function getToken() {
  if (tokenCache && tokenCache.expiresAt > Date.now()) return tokenCache.value;
  if (!pendingToken) pendingToken = issueToken().finally(() => { pendingToken = undefined; });
  return pendingToken;
}

async function tossGet<T>(path: string, retry = true): Promise<T> {
  const token = await getToken();
  const response = await fetch(`${TOSS_API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 401 && retry) { tokenCache = undefined; return tossGet<T>(path, false); }
  const body = await response.json().catch(() => ({})) as T & TossErrorBody;
  if (!response.ok) {
    const nested = typeof body.error === "object" ? body.error : undefined;
    const code = response.status === 403 ? "ip_not_allowed" : nested?.code ?? "upstream_error";
    throw new MarketApiError(response.status, code, nested?.message ?? "토스증권 공개 시세 조회에 실패했습니다.");
  }
  return body;
}

function validateSymbol(value: string) {
  const symbol = value.trim().toUpperCase();
  if (!/^[A-Z0-9.-]{1,16}$/.test(symbol)) throw new MarketApiError(400, "invalid_symbol", "올바른 종목코드 또는 티커를 입력해 주세요.");
  return symbol;
}

function periodConfig(period: string) {
  if (period === "minute") return { interval: "1m", count: 200, group: "none" as const };
  if (period === "week") return { interval: "1d", count: 200, group: "week" as const };
  if (period === "month") return { interval: "1d", count: 200, group: "month" as const };
  return { interval: "1d", count: 120, group: "none" as const };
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

function normalizeCandles(raw: RawCandle[], group: "none" | "week" | "month") {
  const ordered = [...raw].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const mapped: Candle[] = ordered.map((item) => ({
    timestamp: item.timestamp, open: Number(item.openPrice), high: Number(item.highPrice), low: Number(item.lowPrice), close: Number(item.closePrice), volume: Number(item.volume),
  })).filter((item) => [item.open, item.high, item.low, item.close].every(Number.isFinite));
  if (group === "none") return mapped;
  const groups = new Map<string, Candle>();
  for (const candle of mapped) {
    const key = candleKey(candle.timestamp, group);
    const current = groups.get(key);
    if (!current) groups.set(key, { ...candle, timestamp: key });
    else groups.set(key, { ...current, high: Math.max(current.high, candle.high), low: Math.min(current.low, candle.low), close: candle.close, volume: current.volume + candle.volume });
  }
  return [...groups.values()];
}

async function getCandles(symbol: string, period: string) {
  const config = periodConfig(period);
  const query = new URLSearchParams({ symbol, interval: config.interval, count: String(config.count), adjusted: "true" });
  const envelope = await tossGet<{ result: { candles: RawCandle[] } }>(`/api/v1/candles?${query}`);
  return normalizeCandles(envelope.result.candles, config.group);
}

function normalizedClose(candles: Candle[]) {
  const base = candles[0]?.close;
  if (!base) return [];
  return candles.map((item) => ({ timestamp: item.timestamp, value: Number((item.close / base * 100).toFixed(3)) }));
}

async function getSnapshot() {
  const symbols = [...new Set(Object.values(adrPairs).flatMap((pair) => [pair.krSymbol, pair.globalSymbol]))];
  const [priceEnvelope, fxEnvelope, indicatorEnvelope] = await Promise.all([
    tossGet<{ result: Price[] }>(`/api/v1/prices?symbols=${symbols.join(",")}`),
    tossGet<{ result: { rate: string; midRate: string; rateChangeType?: string; validFrom: string } }>("/api/v1/exchange-rate?baseCurrency=USD&quoteCurrency=KRW"),
    tossGet<{ result: Array<{ symbol: string; timestamp: string; lastPrice: string }> }>("/api/v1/market-indicators/prices?symbols=KOSPI,KOSDAQ"),
  ]);
  const prices = Object.fromEntries(priceEnvelope.result.map((price) => [price.symbol, price]));
  const fx = Number(fxEnvelope.result.midRate || fxEnvelope.result.rate);
  const pairs = Object.entries(adrPairs).map(([id, pair]) => {
    const kr = Number(prices[pair.krSymbol]?.lastPrice);
    const global = Number(prices[pair.globalSymbol]?.lastPrice);
    const converted = global * fx / pair.underlyingPerDr;
    return { id, ...pair, krPrice: kr, globalPrice: global, convertedPrice: converted, gap: kr && converted ? (converted / kr - 1) * 100 : null, timestamp: prices[pair.globalSymbol]?.timestamp ?? prices[pair.krSymbol]?.timestamp };
  });
  return {
    status: "live", source: "Toss Securities Open API", fetchedAt: new Date().toISOString(), pollIntervalMs: 30000,
    fx: { symbol: "USDKRW", label: "원/달러", value: fx, timestamp: fxEnvelope.result.validFrom, changeType: fxEnvelope.result.rateChangeType ?? null },
    indicators: indicatorEnvelope.result.map((item) => ({ symbol: item.symbol, label: item.symbol === "KOSPI" ? "코스피" : "코스닥", value: Number(item.lastPrice), timestamp: item.timestamp })),
    pairs,
  };
}

async function getPairChart(pairId: PairId, period: string) {
  const pair = adrPairs[pairId];
  const [krCandles, globalCandles] = await Promise.all([getCandles(pair.krSymbol, period), getCandles(pair.globalSymbol, period)]);
  return { status: "live", kind: "pair", pairId, period, krSeries: normalizedClose(krCandles), globalSeries: normalizedClose(globalCandles), fetchedAt: new Date().toISOString() };
}

async function getStock(symbolValue: string, period: string) {
  const symbol = validateSymbol(symbolValue);
  const [stockEnvelope, priceEnvelope, candles] = await Promise.all([
    tossGet<{ result: StockInfo[] }>(`/api/v1/stocks?symbols=${encodeURIComponent(symbol)}`),
    tossGet<{ result: Price[] }>(`/api/v1/prices?symbols=${encodeURIComponent(symbol)}`),
    getCandles(symbol, period),
  ]);
  const stock = stockEnvelope.result[0];
  const price = priceEnvelope.result[0];
  if (!stock || !price) throw new MarketApiError(404, "stock_not_found", "토스증권에서 지원하는 종목을 찾지 못했습니다.");
  return { status: "live", kind: "stock", period, stock, price: { ...price, lastPrice: Number(price.lastPrice) }, candles, fetchedAt: new Date().toISOString() };
}

async function getIndicator(symbolValue: string, period: string) {
  const symbol = symbolValue === "KOSDAQ" ? "KOSDAQ" : "KOSPI";
  const config = periodConfig(period);
  const query = new URLSearchParams({ interval: config.interval, count: String(config.count) });
  const envelope = await tossGet<{ result: { candles: RawCandle[] } }>(`/api/v1/market-indicators/${symbol}/candles?${query}`);
  return { status: "live", kind: "indicator", symbol, period, candles: normalizeCandles(envelope.result.candles, config.group), fetchedAt: new Date().toISOString() };
}

async function yahooCandidates(query: string) {
  try {
    const url = `${YAHOO_SEARCH_BASE}?q=${encodeURIComponent(query)}&quotesCount=8&newsCount=0`;
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" }, signal: AbortSignal.timeout(3500) });
    if (!response.ok) return [];
    const body = await response.json() as { quotes?: Array<{ symbol?: string; shortname?: string; longname?: string; exchange?: string; quoteType?: string }> };
    return (body.quotes ?? []).flatMap((item) => {
      if (!item.symbol || !["EQUITY", "ETF"].includes(item.quoteType ?? "")) return [];
      let symbol = item.symbol.toUpperCase();
      if (symbol.endsWith(".KS") || symbol.endsWith(".KQ")) symbol = symbol.slice(0, -3);
      if (!/^[A-Z0-9.-]{1,16}$/.test(symbol)) return [];
      return [{ symbol, name: item.shortname ?? item.longname ?? symbol, englishName: item.longname ?? item.shortname ?? symbol, market: item.exchange ?? "GLOBAL", provider: "Yahoo Search" }];
    });
  } catch { return []; }
}

async function search(queryValue: string) {
  const query = queryValue.trim();
  if (query.length < 1) return { status: "live", results: [] };
  const lower = query.toLowerCase();
  const local = directory.filter(([symbol, name, englishName]) => `${symbol} ${name} ${englishName}`.toLowerCase().includes(lower)).map(([symbol, name, englishName, market]) => ({ symbol, name, englishName, market, provider: "DUALIST directory" }));
  const remote = query.length >= 2 ? await yahooCandidates(query) : [];
  const direct = /^[A-Za-z0-9.-]{1,16}$/.test(query) ? [{ symbol: query.toUpperCase(), name: query.toUpperCase(), englishName: "종목코드 직접 조회", market: "KRX / US", provider: "Direct" }] : [];
  const unique = new Map<string, (typeof local)[number]>();
  [...direct, ...local, ...remote].forEach((item) => { if (!unique.has(item.symbol)) unique.set(item.symbol, item); });
  return { status: "live", query, results: [...unique.values()].slice(0, 12) };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const mode = url.searchParams.get("mode") ?? "snapshot";
    const period = url.searchParams.get("period") ?? "day";
    if (mode === "pair-chart") {
      const pair = url.searchParams.get("pair") as PairId | null;
      if (!pair || !(pair in adrPairs)) return json({ status: "error", code: "unsupported_pair" }, 404);
      return json(await getPairChart(pair, period));
    }
    if (mode === "stock") return json(await getStock(url.searchParams.get("symbol") ?? "", period));
    if (mode === "indicator") return json(await getIndicator(url.searchParams.get("symbol") ?? "KOSPI", period));
    if (mode === "search") return json(await search(url.searchParams.get("q") ?? ""));
    return json(await getSnapshot());
  } catch (error) {
    if (error instanceof MarketApiError) return json({ status: "error", code: error.code, message: error.message }, error.status >= 400 && error.status < 600 ? error.status : 502);
    const code = error instanceof Error && error.name === "TimeoutError" ? "upstream_timeout" : "upstream_unavailable";
    return json({ status: "error", code, message: "공개 시장 데이터 서버에 연결하지 못했습니다." }, 502);
  }
}
