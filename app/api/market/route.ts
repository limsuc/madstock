export const dynamic = "force-dynamic";

const TOSS_API_BASE = "https://openapi.tossinvest.com";

const livePairs = {
  skhynix: { krSymbol: "000660", globalSymbol: "SKHY" },
  posco: { krSymbol: "005490", globalSymbol: "PKX" },
  kb: { krSymbol: "105560", globalSymbol: "KB" },
  shinhan: { krSymbol: "055550", globalSymbol: "SHG" },
  skt: { krSymbol: "017670", globalSymbol: "SKM" },
  lgdisplay: { krSymbol: "034220", globalSymbol: "LPL" },
  kepco: { krSymbol: "015760", globalSymbol: "KEP" },
} as const;

type LivePairId = keyof typeof livePairs;
type TokenCache = { value: string; expiresAt: number };
type TossErrorBody = { error?: { code?: string; message?: string } | string; error_description?: string };

let tokenCache: TokenCache | undefined;
let pendingToken: Promise<string> | undefined;

class MarketApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

async function issueToken() {
  const clientId = process.env.TOSS_INVEST_CLIENT_ID;
  const clientSecret = process.env.TOSS_INVEST_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new MarketApiError(503, "credentials_required", "토스증권 API 자격정보가 설정되지 않았습니다.");
  }

  const response = await fetch(`${TOSS_API_BASE}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(8000),
  });
  const body = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number } & TossErrorBody;

  if (!response.ok || !body.access_token) {
    const code = response.status === 403 ? "ip_not_allowed" : response.status === 401 ? "invalid_credentials" : "auth_failed";
    throw new MarketApiError(response.status || 502, code, body.error_description ?? "토스증권 인증에 실패했습니다.");
  }

  tokenCache = {
    value: body.access_token,
    expiresAt: Date.now() + Math.max((body.expires_in ?? 86400) - 120, 60) * 1000,
  };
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

  if (response.status === 401 && retry) {
    tokenCache = undefined;
    return tossGet<T>(path, false);
  }

  const body = (await response.json().catch(() => ({}))) as T & TossErrorBody;
  if (!response.ok) {
    const nestedError = typeof body.error === "object" ? body.error : undefined;
    const code = response.status === 403 ? "ip_not_allowed" : nestedError?.code ?? "upstream_error";
    throw new MarketApiError(response.status, code, nestedError?.message ?? "토스증권 시세 조회에 실패했습니다.");
  }
  return body;
}

function normalizeCandles(candles: Array<{ timestamp: string; closePrice: string }>) {
  const ordered = [...candles].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const base = Number(ordered[0]?.closePrice);
  if (!Number.isFinite(base) || base <= 0) return [];
  return ordered.map((candle) => Number(((Number(candle.closePrice) / base) * 100).toFixed(3)));
}

async function getSnapshot() {
  const symbols = [...new Set(Object.values(livePairs).flatMap((pair) => [pair.krSymbol, pair.globalSymbol]))];
  const [priceEnvelope, fxEnvelope] = await Promise.all([
    tossGet<{ result: Array<{ symbol: string; timestamp: string; lastPrice: string; currency: "KRW" | "USD" }> }>(`/api/v1/prices?symbols=${symbols.join(",")}`),
    tossGet<{ result: { rate: string; midRate: string; validFrom: string; validUntil: string } }>("/api/v1/exchange-rate?baseCurrency=USD&quoteCurrency=KRW"),
  ]);

  return {
    status: "live",
    source: "Toss Securities Open API",
    pollIntervalMs: 30000,
    fetchedAt: new Date().toISOString(),
    fx: Number(fxEnvelope.result.midRate || fxEnvelope.result.rate),
    fxValidFrom: fxEnvelope.result.validFrom,
    prices: Object.fromEntries(priceEnvelope.result.map((price) => [price.symbol, {
      lastPrice: Number(price.lastPrice),
      currency: price.currency,
      timestamp: price.timestamp,
    }])),
  };
}

async function getChart(pairId: LivePairId, period: string) {
  const pair = livePairs[pairId];
  const periodMap: Record<string, { interval: "1m" | "1d"; count: number }> = {
    "1D": { interval: "1m", count: 200 },
    "1W": { interval: "1d", count: 7 },
    "1M": { interval: "1d", count: 22 },
    "3M": { interval: "1d", count: 66 },
    "1Y": { interval: "1d", count: 200 },
  };
  const range = periodMap[period] ?? periodMap["1M"];
  const query = `interval=${range.interval}&count=${range.count}&adjusted=true`;
  const [krEnvelope, globalEnvelope] = await Promise.all([
    tossGet<{ result: { candles: Array<{ timestamp: string; closePrice: string }> } }>(`/api/v1/candles?symbol=${pair.krSymbol}&${query}`),
    tossGet<{ result: { candles: Array<{ timestamp: string; closePrice: string }> } }>(`/api/v1/candles?symbol=${pair.globalSymbol}&${query}`),
  ]);

  return {
    status: "live",
    pairId,
    period,
    fetchedAt: new Date().toISOString(),
    krSeries: normalizeCandles(krEnvelope.result.candles),
    globalSeries: normalizeCandles(globalEnvelope.result.candles),
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("mode") === "chart") {
      const pairId = url.searchParams.get("pair") as LivePairId | null;
      if (!pairId || !(pairId in livePairs)) return json({ status: "unavailable", code: "unsupported_pair" }, 404);
      return json(await getChart(pairId, url.searchParams.get("period") ?? "1M"));
    }
    return json(await getSnapshot());
  } catch (error) {
    if (error instanceof MarketApiError) {
      return json({ status: "error", code: error.code, message: error.message }, error.status >= 400 && error.status < 600 ? error.status : 502);
    }
    const code = error instanceof Error && error.name === "TimeoutError" ? "upstream_timeout" : "upstream_unavailable";
    return json({ status: "error", code, message: "실시간 시세 서버에 연결하지 못했습니다." }, 502);
  }
}
