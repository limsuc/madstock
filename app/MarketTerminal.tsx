"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import MatrixRain from "./components/MatrixRain";
import { MarketTicker } from "./components/MarketTicker";
import { useVisiblePolling } from "./hooks/useVisiblePolling";

type Period = "minute" | "day" | "week" | "month";
type MinuteInterval = 1 | 5 | 10 | 30 | 60;
type Candle = { timestamp: string; open: number; high: number; low: number; close: number; volume: number };
type PairPoint = { timestamp: string; close: number; value: number };
type Pair = {
  id: string; company: string; companyEn: string; krSymbol: string; globalSymbol: string; venue: string; ratio: string;
  krPrice: number | null; globalPrice: number | null; convertedPrice: number | null; gap: number | null; timestamp?: string; source?: string;
};
type MarketMetric = { symbol: string; label: string; value: number | null; changeRate: number | null; timestamp?: string | null; source: string; delay: string };
type Snapshot = {
  status: "live"; fetchedAt: string; source: string; providerMode: string;
  fx: { value: number | null; timestamp: string | null };
  indicators: MarketMetric[]; markets: MarketMetric[];
  pairs: Pair[];
};
type SearchResult = { symbol: string; name: string; englishName: string; market: string; provider: string };
type StockData = {
  stock: { symbol: string; name: string; englishName: string; market: string; currency: "KRW" | "USD"; securityType: string; sharesOutstanding?: string | null; listDate?: string | null };
  price: { lastPrice: number; currency: "KRW" | "USD"; timestamp: string };
  candles: Candle[]; source: string; effectivePeriod: Period; delayed: boolean;
};
type Selection =
  | { kind: "pair"; id: string }
  | { kind: "stock"; symbol: string; label: string }
  | { kind: "indicator"; symbol: "KOSPI" | "KOSDAQ"; label: string }
  | { kind: "market"; symbol: string; label: string; note: string };

const ESIGNAL_NIGHT_FUTURES_URL = "https://esignal.co.kr/kospi200-futures-night/";

const pairDirectory = [
  { id: "skhynix", company: "SK하이닉스", kr: "000660", global: "SKHY", venue: "NASDAQ" },
  { id: "posco", company: "POSCO홀딩스", kr: "005490", global: "PKX", venue: "NYSE" },
  { id: "kb", company: "KB금융", kr: "105560", global: "KB", venue: "NYSE" },
  { id: "shinhan", company: "신한지주", kr: "055550", global: "SHG", venue: "NYSE" },
  { id: "skt", company: "SK텔레콤", kr: "017670", global: "SKM", venue: "NYSE" },
  { id: "lgdisplay", company: "LG디스플레이", kr: "034220", global: "LPL", venue: "NYSE" },
  { id: "kepco", company: "한국전력", kr: "015760", global: "KEP", venue: "NYSE" },
];

const quickStocks = [
  ["005930", "삼성전자"], ["009150", "삼성전기"], ["000660", "SK하이닉스"], ["SKHY", "SK hynix(ADR) US"],
  ["005380", "현대차"], ["035420", "NAVER"], ["MU", "MU"], ["SNDK", "sandisk"], ["SPCX", "spaceX"],
];

const marketLabels: Record<string, string> = {
  KOSPI: "코스피", KOSDAQ: "코스닥", USDKRW: "원/달러", JPYKRW: "원/엔(100엔)", WTI: "WTI 국제유가",
  ES: "미국 S&P 야간선물", NQ: "미국 나스닥 야간선물", KS200: "코스피200 주간선물", SP500: "S&P 500",
  NASDAQ: "나스닥 종합", DOW: "다우존스", NIKKEI: "닛케이 225", HANGSENG: "항셍 지수", VIX: "VIX 변동성", GOLD: "금 선물",
};

function initialSelection(market?: string): Selection {
  const symbol = market?.toUpperCase();
  if (!symbol || !marketLabels[symbol]) return { kind: "pair", id: "skhynix" };
  if (symbol === "KOSPI" || symbol === "KOSDAQ") return { kind: "indicator", symbol, label: marketLabels[symbol] };
  return { kind: "market", symbol, label: marketLabels[symbol], note: "홈 주요 지수에서 선택" };
}

const periods: Array<{ id: Period; label: string; hint: string }> = [
  { id: "minute", label: "분봉", hint: "간격 선택" }, { id: "day", label: "일봉", hint: "1일" },
  { id: "week", label: "주봉", hint: "주간" }, { id: "month", label: "월봉", hint: "월간" },
];
const minuteIntervals: MinuteInterval[] = [1, 5, 10, 30, 60];

function signed(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function number(value: number | null | undefined, digits = 2) {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: digits }).format(value);
}

function money(value: number | null | undefined, currency: "KRW" | "USD" = "KRW") {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${currency === "KRW" ? "₩" : "$"}${new Intl.NumberFormat("ko-KR", { maximumFractionDigits: currency === "KRW" ? 0 : 2 }).format(value)}`;
}

function timeLabel(value?: string | null) {
  if (!value) return "동기화 대기";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(value));
}

function chartTimeLabel(value?: string | null) {
  if (!value) return "시각 정보 없음";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

function chartAxisLabel(value: string, period: Period) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  if (period === "minute") return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
  if (period === "month") return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "2-digit", month: "2-digit" }).format(date);
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "2-digit", month: "2-digit", day: "2-digit" }).format(date);
}

function FinancialChart({ candles, krSeries, globalSeries, currency, loading, error, period }: { candles?: Candle[]; krSeries?: PairPoint[]; globalSeries?: PairPoint[]; currency?: "KRW" | "USD"; loading?: boolean; error?: string | null; period: Period }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const visibleCandles = useMemo(() => candles?.slice(-80) ?? [], [candles]);
  const visibleKr = useMemo(() => krSeries ?? [], [krSeries]);
  const visibleGlobal = useMemo(() => globalSeries ?? [], [globalSeries]);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * ratio; canvas.height = rect.height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const width = rect.width; const height = rect.height;
      ctx.clearRect(0, 0, width, height);
      const pad = { left: 58, right: 18, top: 22, bottom: 48 };
      ctx.strokeStyle = "rgba(88, 151, 105, .15)"; ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const y = pad.top + (i / 4) * (height - pad.top - pad.bottom);
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
      }
      const drawXAxis = (items: Array<{ timestamp: string }>, candleCenters = false) => {
        if (!items.length) return;
        const plotW = width - pad.left - pad.right;
        const labelCount = Math.min(width < 560 ? 3 : 5, items.length);
        const indices = Array.from(new Set(Array.from({ length: labelCount }, (_, index) => labelCount === 1 ? 0 : Math.round(index * (items.length - 1) / (labelCount - 1)))));
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.font = "10px var(--font-geist-mono), monospace";
        ctx.fillStyle = "#718278";
        ctx.strokeStyle = "rgba(88, 151, 105, .22)";
        ctx.textAlign = "center";
        indices.forEach((itemIndex) => {
          const x = candleCenters
            ? pad.left + (itemIndex + .5) / items.length * plotW
            : items.length === 1 ? pad.left + plotW / 2 : pad.left + itemIndex / (items.length - 1) * plotW;
          ctx.beginPath(); ctx.moveTo(x, height - pad.bottom); ctx.lineTo(x, height - pad.bottom + 5); ctx.stroke();
          ctx.fillText(chartAxisLabel(items[itemIndex].timestamp, period), x, height - 14);
        });
        ctx.restore();
      };

      if (visibleCandles.length) {
        const visible = visibleCandles;
        const min = Math.min(...visible.map((item) => item.low));
        const max = Math.max(...visible.map((item) => item.high));
        const range = max - min || 1;
        const plotW = width - pad.left - pad.right; const plotH = height - pad.top - pad.bottom;
        const y = (value: number) => pad.top + (max - value) / range * plotH;
        const step = plotW / Math.max(visible.length, 1); const body = Math.max(2, Math.min(step * .62, 10));
        ctx.font = "11px var(--font-geist-mono), monospace"; ctx.fillStyle = "#829588"; ctx.textAlign = "right";
        for (let i = 0; i < 5; i += 1) ctx.fillText(number(max - range * i / 4, 2), pad.left - 8, pad.top + plotH * i / 4 + 4);
        visible.forEach((item, index) => {
          const x = pad.left + step * index + step / 2; const up = item.close >= item.open;
          ctx.strokeStyle = up ? "#35ff7d" : "#ff647b"; ctx.fillStyle = up ? "rgba(53,255,125,.75)" : "rgba(255,100,123,.75)";
          ctx.beginPath(); ctx.moveTo(x, y(item.high)); ctx.lineTo(x, y(item.low)); ctx.stroke();
          const top = y(Math.max(item.open, item.close)); const bottom = y(Math.min(item.open, item.close));
          ctx.fillRect(x - body / 2, top, body, Math.max(bottom - top, 1));
        });
        drawXAxis(visible, true);
      } else if (visibleKr.length && visibleGlobal.length) {
        const series = [...visibleKr.map((item) => item.value), ...visibleGlobal.map((item) => item.value)];
        const min = Math.min(...series) - .5; const max = Math.max(...series) + .5; const range = max - min || 1;
        const plotW = width - pad.left - pad.right; const plotH = height - pad.top - pad.bottom;
        const line = (items: PairPoint[], color: string, glow: string) => {
          ctx.beginPath(); items.forEach((item, index) => {
            const x = items.length === 1 ? pad.left + plotW / 2 : pad.left + index / (items.length - 1) * plotW; const y = pad.top + (max - item.value) / range * plotH;
            if (!index) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.shadowBlur = 13; ctx.shadowColor = glow; ctx.stroke(); ctx.shadowBlur = 0;
          if (items.length === 1) {
            const y = pad.top + (max - items[0].value) / range * plotH;
            ctx.beginPath(); ctx.arc(pad.left + plotW / 2, y, 4, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
          }
        };
        line(visibleKr, "#35ff7d", "rgba(53,255,125,.55)"); line(visibleGlobal, "#e4ffea", "rgba(228,255,234,.28)");
        drawXAxis(visibleGlobal.length ? visibleGlobal : visibleKr);
      }
    };
    const observer = new ResizeObserver(draw); observer.observe(canvas); draw();
    return () => observer.disconnect();
  }, [period, visibleCandles, visibleGlobal, visibleKr]);

  const updateHover = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const plotWidth = Math.max(rect.width - 76, 1);
    setHoverRatio(Math.max(0, Math.min(1, (event.clientX - rect.left - 58) / plotWidth)));
  };
  const moveHoverWithKeys = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setHoverRatio((current) => Math.max(0, Math.min(1, (current ?? .5) + (event.key === "ArrowRight" ? .04 : -.04))));
  };
  const candlePoint = hoverRatio == null || !visibleCandles.length ? null : visibleCandles[Math.round(hoverRatio * (visibleCandles.length - 1))];
  const krPoint = hoverRatio == null || !visibleKr.length ? null : visibleKr[Math.round(hoverRatio * (visibleKr.length - 1))];
  const globalPoint = hoverRatio == null || !visibleGlobal.length ? null : visibleGlobal[Math.round(hoverRatio * (visibleGlobal.length - 1))];
  return <div className="chart-canvas-wrap" tabIndex={0} aria-label="차트 탐색 영역. 마우스나 터치, 좌우 방향키로 시세를 확인합니다." onKeyDown={moveHoverWithKeys} onPointerMove={updateHover} onPointerDown={updateHover} onPointerLeave={() => setHoverRatio(null)} onPointerCancel={() => setHoverRatio(null)}>
    <canvas ref={ref} className="financial-chart" role="img" aria-label="선택한 자산의 실시간 가격 차트. 마우스 또는 터치로 시세를 확인할 수 있습니다." />
    {hoverRatio != null && <>
      <div className="chart-crosshair" style={{ left: `calc(58px + ${hoverRatio} * (100% - 76px))` }} aria-hidden="true" />
      <div className={`chart-tooltip ${hoverRatio > .7 ? "align-left" : ""}`} style={{ left: `calc(58px + ${hoverRatio} * (100% - 76px))` }} role="status">
        {candlePoint && <><header>{chartTimeLabel(candlePoint.timestamp)}</header><div className="ohlc-grid"><span>시가 <b>{currency ? money(candlePoint.open, currency) : number(candlePoint.open)}</b></span><span>고가 <b>{currency ? money(candlePoint.high, currency) : number(candlePoint.high)}</b></span><span>저가 <b>{currency ? money(candlePoint.low, currency) : number(candlePoint.low)}</b></span><span>종가 <b>{currency ? money(candlePoint.close, currency) : number(candlePoint.close)}</b></span></div>{candlePoint.volume > 0 && <footer>거래량 <b>{number(candlePoint.volume, 0)}</b></footer>}</>}
        {krPoint && globalPoint && <><header>KRX ↔ ADR 비교 위치</header><div className="pair-tooltip-row"><i className="kr" /><span>KRX 원주<small>{chartTimeLabel(krPoint.timestamp)}</small></span><strong>{money(krPoint.close)}<small>기준가 {number(krPoint.value)}</small></strong></div><div className="pair-tooltip-row"><i className="adr" /><span>해외 ADR<small>{chartTimeLabel(globalPoint.timestamp)}</small></span><strong>{money(globalPoint.close, "USD")}<small>기준가 {number(globalPoint.value)}</small></strong></div></>}
      </div>
    </>}
    {!loading && hoverRatio == null && <div className="chart-interaction-hint">↔ 마우스·터치로 시세 확인</div>}
    {loading && <div className="chart-loading"><span />시세 행렬을 불러오는 중</div>}
    {!loading && error && <div className="chart-loading error">{error}</div>}
  </div>;
}

export default function MarketTerminal({ initialMarket }: { initialMarket?: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [feedStatus, setFeedStatus] = useState<"connecting" | "live" | "credentials_required" | "ip_not_allowed" | "error">("connecting");
  const [feedMessage, setFeedMessage] = useState("공개 시세 서버 연결 중");
  const [selection, setSelection] = useState<Selection>(() => initialSelection(initialMarket));
  const [period, setPeriod] = useState<Period>(() => initialMarket?.toUpperCase() === "KS200" ? "minute" : "day");
  const [minuteInterval, setMinuteInterval] = useState<MinuteInterval>(5);
  const [pairChart, setPairChart] = useState<{ krSeries: PairPoint[]; globalSeries: PairPoint[] } | null>(null);
  const [stockData, setStockData] = useState<StockData | null>(null);
  const [indicatorCandles, setIndicatorCandles] = useState<Candle[] | null>(null);
  const [chartMeta, setChartMeta] = useState<{ source: string; effectivePeriod: string; delayed: boolean } | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [nightEmbedOpen, setNightEmbedOpen] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const chartRef = useRef<HTMLElement>(null);

  useVisiblePolling(async (signal) => {
    try {
      const response = await fetch("/api/market", { cache: "no-store", signal });
      const data = await response.json();
      if (signal.aborted) return;
      if (!response.ok || data.status !== "live") {
        const code = data.code === "credentials_required" ? "credentials_required" : data.code === "ip_not_allowed" ? "ip_not_allowed" : "error";
        setFeedStatus(code); setFeedMessage(data.message ?? "시세 서버 재연결 중"); return;
      }
      setSnapshot(data); setFeedStatus("live"); setFeedMessage(`${data.source} · ${timeLabel(data.fetchedAt)} KST`);
    } catch { if (!signal.aborted) { setFeedStatus("error"); setFeedMessage("시세 서버 재연결 중"); } }
  }, "terminal-snapshot");

  useEffect(() => {
    const tick = () => setClock(new Date());
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); setSidebarOpen(true); }
      if (event.key === "Escape") { setQuery(""); setResults([]); searchRef.current?.blur(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!query.trim()) return;
    let active = true;
    queueMicrotask(() => { if (active) setSearching(true); });
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/market?mode=search&q=${encodeURIComponent(query)}`, { cache: "no-store" });
        const data = await response.json(); if (active) setResults(data.results ?? []);
      } catch { if (active) setResults([]); }
      finally { if (active) setSearching(false); }
    }, 320);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setChartLoading(true); setChartError(null); setPairChart(null); setStockData(null); setIndicatorCandles(null); setChartMeta(null);
    });
    const params = selection.kind === "pair"
      ? `mode=pair-chart&pair=${encodeURIComponent(selection.id)}`
      : selection.kind === "stock"
        ? `mode=stock&symbol=${encodeURIComponent(selection.symbol)}`
        : selection.kind === "indicator"
          ? `mode=indicator&symbol=${encodeURIComponent(selection.symbol)}`
          : `mode=market-chart&symbol=${encodeURIComponent(selection.symbol)}`;
    fetch(`/api/market?${params}&period=${period}&interval=${minuteInterval}`, { cache: "no-store" })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message ?? "차트 조회 실패"); return data; })
      .then((data) => {
        if (!active) return;
        setChartMeta({ source: data.source ?? "Public market feed", effectivePeriod: data.effectivePeriod ?? period, delayed: Boolean(data.delayed) });
        if (selection.kind === "pair") setPairChart({ krSeries: data.krSeries ?? [], globalSeries: data.globalSeries ?? [] });
        else if (selection.kind === "stock") setStockData(data);
        else setIndicatorCandles(data.candles ?? []);
      })
      .catch((error) => { if (active) { const message = error instanceof Error ? error.message : "차트 조회 실패"; setFeedMessage(message); setChartError(message); } })
      .finally(() => { if (active) setChartLoading(false); });
    return () => { active = false; };
  }, [minuteInterval, period, selection, snapshot?.fetchedAt]);

  const kstHour = clock ? Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(clock)) : 12;
  const nightMode = kstHour >= 20 || kstHour < 8;
  const selectedPair = selection.kind === "pair" ? snapshot?.pairs.find((item) => item.id === selection.id) ?? null : null;
  const selectedPairMeta = selection.kind === "pair" ? pairDirectory.find((item) => item.id === selection.id) ?? pairDirectory[0] : null;
  const selectedTitle = selection.kind === "pair" ? selectedPair?.company ?? selectedPairMeta?.company ?? "ADR 페어"
    : selection.kind === "stock" ? stockData?.stock.name ?? selection.label
      : selection.label;
  const selectedSubtitle = selection.kind === "pair" ? `${selectedPairMeta?.kr} KRX ↔ ${selectedPairMeta?.global} ${selectedPairMeta?.venue}`
    : selection.kind === "stock" ? `${selection.symbol} · ${stockData?.stock.market ?? "KRX / US"}`
      : selection.kind === "indicator" ? `${selection.symbol} · PUBLIC MARKET INDICATOR` : `${selection.symbol} · ${selection.note}`;

  const openSelection = (next: Selection) => {
    if (next.kind === "market" && next.symbol === "KS200") { setPeriod("minute"); setMinuteInterval(5); }
    if (next.kind !== "market" || next.symbol !== "KS200") setNightEmbedOpen(false);
    setSelection(next); setSidebarOpen(false); setQuery(""); setResults([]); setSearching(false);
    window.requestAnimationFrame(() => chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const primarySymbols = nightMode ? ["KOSPI", "KOSDAQ", "USDKRW", "JPYKRW", "WTI", "ES", "NQ", "KS200"] : ["KOSPI", "KOSDAQ", "USDKRW", "JPYKRW", "WTI"];
  const visibleMarkets = (snapshot?.markets ?? []).filter((item) => primarySymbols.includes(item.symbol));
  const isKospi200Futures = selection.kind === "market" && selection.symbol === "KS200";

  return (
    <div className="terminal-shell">
      <MatrixRain />
      <MarketTicker markets={snapshot?.markets} />
      <button className="mobile-menu" type="button" onClick={() => setSidebarOpen((value) => !value)} aria-label="종목 사이드바 열기">{sidebarOpen ? "×" : "☰"}</button>
      <aside className={sidebarOpen ? "sidebar open" : "sidebar"}>
        <div className="sidebar-brand"><span>M//S</span><div><b>MAD STOCK</b><small>GLOBAL PRICE MATRIX</small></div></div>
        <div className="sidebar-route-nav"><Link href="/"><span>⌂</span>홈</Link><Link className="active" href="/charts"><span>⌁</span>차트</Link></div>
        <label className="sidebar-search"><span>⌕</span><input ref={searchRef} value={query} onChange={(event) => { const value = event.target.value; setQuery(value); if (!value.trim()) { setResults([]); setSearching(false); } }} placeholder="종목명·코드·티커 검색" aria-label="전체 종목 검색" /><kbd>⌘K</kbd></label>
        {query && <div className="search-results">
          <div className="side-label">SEARCH MATRIX {searching && <i>SCANNING</i>}</div>
          {results.map((item) => <button type="button" key={`${item.symbol}-${item.market}`} onClick={() => openSelection({ kind: "stock", symbol: item.symbol, label: item.name })}><span><b>{item.name}</b><small>{item.englishName}</small></span><em>{item.symbol}<small>{item.market}</small></em></button>)}
          {!searching && results.length === 0 && <p>종목코드·미국 티커는 직접 입력해 조회할 수 있습니다.</p>}
        </div>}
        <nav className="sidebar-nav" aria-label="ADR 페어와 빠른 종목">
          <div className="side-label">KRX ↔ ADR PAIRS <i>{snapshot?.pairs.length ?? pairDirectory.length}</i></div>
          {pairDirectory.map((pair) => {
            const live = snapshot?.pairs.find((item) => item.id === pair.id);
            return <button type="button" key={pair.id} className={selection.kind === "pair" && selection.id === pair.id ? "active" : ""} onClick={() => openSelection({ kind: "pair", id: pair.id })}>
              <span><b>{pair.company}</b><small>{pair.kr} ↔ {pair.global}</small></span><em className={(live?.gap ?? 0) < 0 ? "negative" : ""}>{signed(live?.gap)}</em>
            </button>;
          })}
          <div className="side-label quick">QUICK STOCKS</div>
          {quickStocks.map(([symbol, label]) => <button type="button" key={symbol} className={selection.kind === "stock" && selection.symbol === symbol ? "active" : ""} onClick={() => openSelection({ kind: "stock", symbol, label })}><span><b>{label}</b><small>{symbol}</small></span><em>OPEN ↗</em></button>)}
        </nav>
        <div className="privacy-lock"><i>●</i><span><b>MARKET DATA ONLY</b><small>계좌·잔고·주문·개인데이터 호출 없음</small></span></div>
      </aside>

      <main className="main-console">
        <header className="console-header">
          <div><span className="breadcrumb">MAD STOCK / CHARTS / LIVE</span><h1>실시간 시장 터미널</h1></div>
          <div className={`feed-chip ${feedStatus}`}><i /><span><b>{feedStatus === "live" ? "PUBLIC LIVE FEED" : "CONNECTING"}</b><small>{feedMessage}</small></span></div>
        </header>

        <section className="market-overview" aria-label="주요 시장 지표">
          <div className="overview-head"><div><span>00</span><p>{nightMode ? "NIGHT SESSION" : "DAY SESSION"}</p><h2>주요 시장 지표</h2></div><small>{nightMode ? "20:00 이후 · 미국 선물 + 외부 야간선물 링크 제공" : "08:00–20:00 · 국내지수/환율/원유"}</small></div>
          <div className="market-card-grid">
            {visibleMarkets.map((item) => <button className="market-card toss" type="button" key={item.symbol} onClick={() => item.symbol === "KOSPI" || item.symbol === "KOSDAQ" ? openSelection({ kind: "indicator", symbol: item.symbol, label: item.label }) : openSelection({ kind: "market", symbol: item.symbol, label: item.label, note: `${item.source} · ${item.delay}` })}>
              <span className="card-source">{item.source.includes("KIS") ? "KIS" : item.source.includes("Yahoo") ? "YAHOO" : "NAVER"} · {item.delay}</span><small>{item.label}</small><strong>{number(item.value)}</strong><em className={(item.changeRate ?? 0) < 0 ? "negative" : ""}>{signed(item.changeRate)} · 차트 ↗</em>
            </button>)}
            {!snapshot && Array.from({ length: nightMode ? 8 : 5 }, (_, index) => <div className="market-card toss skeleton" key={index}><span className="card-source">CONNECTING</span><small>공개 시세 연결 중</small><strong>—</strong><em>자동 재시도</em></div>)}
          </div>
        </section>

        <section className="chart-workspace" ref={chartRef}>
          <article className="chart-panel">
            <div className="chart-head">
              <div className="asset-lockup"><span>{selectedTitle.slice(0, 1)}</span><div><small>{selectedSubtitle}</small><h2>{selectedTitle}</h2></div></div>
              {selectedPair && <div className={`gap-lockup ${(selectedPair.gap ?? 0) < 0 ? "negative" : ""}`}><small>ADR 괴리율</small><strong>{signed(selectedPair.gap)}</strong></div>}
              {stockData && <div className="price-lockup"><small>현재가</small><strong>{money(stockData.price.lastPrice, stockData.price.currency)}</strong></div>}
            </div>
            <div className="chart-toolbar">
              <div className="legend">{selection.kind === "pair" ? <><span className="kr">KRX 원주</span><span className="adr">해외 ADR</span><small>기준가=100 · 통화/전환비율 영향 제거</small></> : <span className="candles">OHLC 캔들</span>}</div>
              <div className="chart-controls">
                <div className="period-control">{periods.map((item) => <button type="button" key={item.id} className={period === item.id ? "active" : ""} onClick={() => setPeriod(item.id)}><b>{item.label}</b><small>{item.id === "minute" ? `${minuteInterval}분` : item.hint}</small></button>)}</div>
                {period === "minute" && <div className="minute-control" aria-label="분봉 간격 선택">{minuteIntervals.map((item) => <button type="button" key={item} className={minuteInterval === item ? "active" : ""} onClick={() => setMinuteInterval(item)}>{item}분</button>)}</div>}
              </div>
            </div>
            <FinancialChart candles={selection.kind === "stock" ? stockData?.candles : selection.kind === "indicator" || selection.kind === "market" ? indicatorCandles ?? undefined : undefined} krSeries={selection.kind === "pair" ? pairChart?.krSeries : undefined} globalSeries={selection.kind === "pair" ? pairChart?.globalSeries : undefined} currency={selection.kind === "stock" ? stockData?.price.currency : undefined} loading={chartLoading} error={chartError} period={period} />
            <div className="chart-foot"><span>UPDATED <b>{timeLabel(selection.kind === "stock" ? stockData?.price.timestamp : snapshot?.fetchedAt)}</b></span><span>SOURCE <b>{chartMeta?.source ?? snapshot?.source ?? "PUBLIC MARKET FEED"}</b></span><span>PERIOD <b>{chartMeta?.effectivePeriod === "minute" ? `${minuteInterval} MIN` : chartMeta?.effectivePeriod?.toUpperCase() ?? period.toUpperCase()}{chartMeta?.delayed ? selection.kind === "market" && selection.symbol === "KS200" ? " · KOSPI200 INDEX REFERENCE" : " · DAILY FALLBACK" : ""}</b></span><span>REFRESH <b>60 SEC</b></span></div>
          </article>

          <aside className="detail-panel">
            {selection.kind === "pair" && <>
              <div className="detail-kicker">PRICE GAP SIGNAL <i /></div><p>해외 ADR이 국내 원주 대비</p><strong className={(selectedPair?.gap ?? 0) < 0 ? "negative" : ""}>{selectedPair?.gap == null ? "—" : `${Math.abs(selectedPair.gap).toFixed(2)}%`}</strong><h3>{(selectedPair?.gap ?? 0) >= 0 ? "프리미엄" : "디스카운트"}</h3>
              <dl><div><dt>KRX 현재가</dt><dd>{money(selectedPair?.krPrice)}</dd></div><div><dt>ADR 현재가</dt><dd>{money(selectedPair?.globalPrice, "USD")}</dd></div><div><dt>ADR 환산가</dt><dd>{money(selectedPair?.convertedPrice)}</dd></div><div><dt>전환비율</dt><dd>{selectedPair?.ratio ?? "—"}</dd></div><div><dt>원/달러</dt><dd>{number(snapshot?.fx.value)}</dd></div></dl>
              <p className="formula">(ADR × 환율 ÷ ADR당 원주 수 ÷ 원주가 − 1) × 100</p>
            </>}
            {selection.kind === "stock" && <>
              <div className="detail-kicker">STOCK INFORMATION <i /></div><p>{stockData?.stock.englishName ?? selection.label}</p><strong className="stock-symbol">{stockData?.stock.symbol ?? selection.symbol}</strong><h3>{stockData?.stock.market ?? "조회 중"}</h3>
              <dl><div><dt>현재가</dt><dd>{stockData ? money(stockData.price.lastPrice, stockData.price.currency) : "—"}</dd></div><div><dt>통화</dt><dd>{stockData?.stock.currency ?? "—"}</dd></div><div><dt>상품 유형</dt><dd>{stockData?.stock.securityType ?? "—"}</dd></div><div><dt>상장일</dt><dd>{stockData?.stock.listDate ?? "—"}</dd></div><div><dt>발행주식수</dt><dd>{stockData?.stock.sharesOutstanding ? number(Number(stockData.stock.sharesOutstanding), 0) : "—"}</dd></div></dl>
            </>}
            {(selection.kind === "indicator" || selection.kind === "market") && <>
              <div className="detail-kicker">MARKET INDICATOR <i /></div><p>{selectedSubtitle}</p><strong className="stock-symbol">{selection.symbol}</strong><h3>{selection.label}</h3>
              <dl><div><dt>세션</dt><dd>{isKospi200Futures ? "DAY · 08:45–15:45" : nightMode ? "NIGHT" : "DAY"}</dd></div><div><dt>현재 KST</dt><dd>{clock ? timeLabel(clock.toISOString()) : "--:--:--"}</dd></div><div><dt>데이터</dt><dd>{chartMeta?.source ?? "공개 시세"}</dd></div><div><dt>차트 주기</dt><dd>{period === "minute" ? `${minuteInterval}분봉` : chartMeta?.effectivePeriod ?? period}</dd></div>{isKospi200Futures && <div><dt>KIS 근월물</dt><dd>A01609</dd></div>}</dl>
              {isKospi200Futures && <div className="night-futures-handoff"><span>KRX NIGHT MARKET</span><p>실시간 야간장 시세는 eSignal에서 확인합니다.</p><div><a href={ESIGNAL_NIGHT_FUTURES_URL} target="_blank" rel="noopener noreferrer">새 탭으로 보기 ↗</a><button type="button" onClick={() => setNightEmbedOpen((value) => !value)}>{nightEmbedOpen ? "내장 화면 닫기" : "사이트 안에서 보기"}</button></div></div>}
            </>}
          </aside>
        </section>

        {isKospi200Futures && nightEmbedOpen && <section className="night-embed-panel" aria-label="eSignal 코스피200 야간선물">
          <header><div><span>EXTERNAL LIVE FEED</span><h2>코스피200 야간선물 · eSignal</h2></div><div><a href={ESIGNAL_NIGHT_FUTURES_URL} target="_blank" rel="noopener noreferrer">새 탭 ↗</a><button type="button" onClick={() => setNightEmbedOpen(false)}>닫기 ×</button></div></header>
          <div className="night-embed-frame"><iframe src={ESIGNAL_NIGHT_FUTURES_URL} title="eSignal 코스피200 야간선물" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" /></div>
          <p>외부 제공 화면이며 시세와 서비스 가용성은 eSignal 정책을 따릅니다.</p>
        </section>}

        <footer><span>MAD STOCK 2026</span><p>시세는 정보 제공용이며 투자 권유가 아닙니다. 거래소·공급자별 지연, 환율, 세금, 유동성을 함께 확인하세요.</p><b>MARKET DATA ONLY</b></footer>
      </main>
    </div>
  );
}
