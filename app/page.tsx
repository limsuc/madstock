"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Period = "minute" | "day" | "week" | "month";
type Candle = { timestamp: string; open: number; high: number; low: number; close: number; volume: number };
type PairPoint = { timestamp: string; value: number };
type Pair = {
  id: string; company: string; companyEn: string; krSymbol: string; globalSymbol: string; venue: string; ratio: string;
  krPrice: number; globalPrice: number; convertedPrice: number; gap: number | null; timestamp?: string;
};
type Snapshot = {
  status: "live"; fetchedAt: string;
  fx: { value: number; timestamp: string };
  indicators: Array<{ symbol: string; label: string; value: number; timestamp: string }>;
  pairs: Pair[];
};
type SearchResult = { symbol: string; name: string; englishName: string; market: string; provider: string };
type StockData = {
  stock: { symbol: string; name: string; englishName: string; market: string; currency: "KRW" | "USD"; securityType: string; sharesOutstanding?: string | null; listDate?: string | null };
  price: { lastPrice: number; currency: "KRW" | "USD"; timestamp: string };
  candles: Candle[];
};
type Selection =
  | { kind: "pair"; id: string }
  | { kind: "stock"; symbol: string; label: string }
  | { kind: "indicator"; symbol: "KOSPI" | "KOSDAQ"; label: string }
  | { kind: "tradingview"; symbol: string; label: string; note: string };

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
  ["005930", "삼성전자"], ["000660", "SK하이닉스"], ["035420", "NAVER"], ["035720", "카카오"],
  ["AAPL", "Apple"], ["NVDA", "NVIDIA"], ["MSFT", "Microsoft"], ["TSLA", "Tesla"],
];

const periods: Array<{ id: Period; label: string; hint: string }> = [
  { id: "minute", label: "분봉", hint: "1분" }, { id: "day", label: "일봉", hint: "1일" },
  { id: "week", label: "주봉", hint: "주간" }, { id: "month", label: "월봉", hint: "월간" },
];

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

function MatrixRain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const glyphs = "01가나다라마바사아자차카타파하株価率円₩$+-%";
    const size = 17;
    let drops: number[] = [];
    let frame = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drops = Array.from({ length: Math.ceil(window.innerWidth / size) }, (_, index) => (index * 19) % 64);
    };
    const draw = () => {
      ctx.fillStyle = "rgba(2, 7, 4, .105)";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = `${size}px var(--font-geist-mono), monospace`;
      drops.forEach((drop, index) => {
        ctx.fillStyle = index % 13 === 0 ? "rgba(210,255,222,.52)" : "rgba(35,255,112,.19)";
        ctx.fillText(glyphs[(Math.floor(drop) + index * 11) % glyphs.length], index * size, drop * size);
        drops[index] = drop * size > window.innerHeight && index % 17 === 0 ? 0 : drop + .16 + (index % 4) * .035;
      });
      if (!reduced) frame = requestAnimationFrame(draw);
    };
    resize(); draw();
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={ref} className="matrix-rain" aria-hidden="true" />;
}

function TradingViewMini({ symbol }: { symbol: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.replaceChildren();
    const host = document.createElement("div");
    host.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.async = true;
    script.textContent = JSON.stringify({ symbol, width: "100%", height: 112, locale: "kr", dateRange: "1D", colorTheme: "dark", isTransparent: true, autosize: true, largeChartUrl: "", chartOnly: false, noTimeScale: true });
    ref.current.append(host, script);
  }, [symbol]);
  return <div ref={ref} className="tv-mini" aria-label={`${symbol} 시장 차트`} />;
}

function TradingViewChart({ symbol, period }: { symbol: string; period: Period }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.replaceChildren();
    const host = document.createElement("div");
    host.className = "tradingview-widget-container__widget";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.textContent = JSON.stringify({ autosize: true, symbol, interval: period === "minute" ? "1" : period === "day" ? "D" : period === "week" ? "W" : "M", timezone: "Asia/Seoul", theme: "dark", style: "1", locale: "kr", backgroundColor: "rgba(4, 12, 7, 1)", gridColor: "rgba(61, 112, 75, .14)", hide_top_toolbar: true, allow_symbol_change: false, save_image: false, calendar: false, support_host: "https://www.tradingview.com" });
    ref.current.append(host, script);
  }, [period, symbol]);
  return <div ref={ref} className="tv-chart" aria-label={`${symbol} 상세 차트`} />;
}

function FinancialChart({ candles, krSeries, globalSeries, loading }: { candles?: Candle[]; krSeries?: PairPoint[]; globalSeries?: PairPoint[]; loading?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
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
      const pad = { left: 58, right: 18, top: 22, bottom: 34 };
      ctx.strokeStyle = "rgba(88, 151, 105, .15)"; ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const y = pad.top + (i / 4) * (height - pad.top - pad.bottom);
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
      }

      if (candles?.length) {
        const visible = candles.slice(-80);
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
      } else if (krSeries?.length && globalSeries?.length) {
        const series = [...krSeries.map((item) => item.value), ...globalSeries.map((item) => item.value)];
        const min = Math.min(...series) - .5; const max = Math.max(...series) + .5; const range = max - min || 1;
        const plotW = width - pad.left - pad.right; const plotH = height - pad.top - pad.bottom;
        const line = (items: PairPoint[], color: string, glow: string) => {
          ctx.beginPath(); items.forEach((item, index) => {
            const x = pad.left + index / Math.max(items.length - 1, 1) * plotW; const y = pad.top + (max - item.value) / range * plotH;
            if (!index) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.shadowBlur = 13; ctx.shadowColor = glow; ctx.stroke(); ctx.shadowBlur = 0;
        };
        line(krSeries, "#35ff7d", "rgba(53,255,125,.55)"); line(globalSeries, "#e4ffea", "rgba(228,255,234,.28)");
      }
    };
    const observer = new ResizeObserver(draw); observer.observe(canvas); draw();
    return () => observer.disconnect();
  }, [candles, globalSeries, krSeries]);
  return <div className="chart-canvas-wrap"><canvas ref={ref} className="financial-chart" role="img" aria-label="선택한 자산의 실시간 가격 차트" />{loading && <div className="chart-loading"><span />시세 행렬을 불러오는 중</div>}</div>;
}

export default function Home() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [feedStatus, setFeedStatus] = useState<"connecting" | "live" | "credentials_required" | "ip_not_allowed" | "error">("connecting");
  const [feedMessage, setFeedMessage] = useState("공개 시세 서버 연결 중");
  const [selection, setSelection] = useState<Selection>({ kind: "pair", id: "skhynix" });
  const [period, setPeriod] = useState<Period>("day");
  const [pairChart, setPairChart] = useState<{ krSeries: PairPoint[]; globalSeries: PairPoint[] } | null>(null);
  const [stockData, setStockData] = useState<StockData | null>(null);
  const [indicatorCandles, setIndicatorCandles] = useState<Candle[] | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock] = useState(new Date());
  const searchRef = useRef<HTMLInputElement>(null);
  const chartRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/market", { cache: "no-store" });
        const data = await response.json();
        if (!active) return;
        if (!response.ok || data.status !== "live") {
          const code = data.code === "credentials_required" ? "credentials_required" : data.code === "ip_not_allowed" ? "ip_not_allowed" : "error";
          setFeedStatus(code); setFeedMessage(data.message ?? "시세 서버 재연결 중"); return;
        }
        setSnapshot(data); setFeedStatus("live"); setFeedMessage(`토스증권 · ${timeLabel(data.fetchedAt)} KST`);
      } catch { if (active) { setFeedStatus("error"); setFeedMessage("시세 서버 재연결 중"); } }
    };
    refresh(); const timer = window.setInterval(refresh, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 60000);
    return () => window.clearInterval(timer);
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
    if (selection.kind === "tradingview") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setChartLoading(true); setPairChart(null); setStockData(null); setIndicatorCandles(null);
    });
    const params = selection.kind === "pair"
      ? `mode=pair-chart&pair=${encodeURIComponent(selection.id)}`
      : selection.kind === "stock"
        ? `mode=stock&symbol=${encodeURIComponent(selection.symbol)}`
        : `mode=indicator&symbol=${encodeURIComponent(selection.symbol)}`;
    fetch(`/api/market?${params}&period=${period}`, { cache: "no-store" })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message ?? "차트 조회 실패"); return data; })
      .then((data) => {
        if (!active) return;
        if (selection.kind === "pair") setPairChart({ krSeries: data.krSeries ?? [], globalSeries: data.globalSeries ?? [] });
        else if (selection.kind === "stock") setStockData(data);
        else setIndicatorCandles(data.candles ?? []);
      })
      .catch((error) => { if (active) setFeedMessage(error instanceof Error ? error.message : "차트 조회 실패"); })
      .finally(() => { if (active) setChartLoading(false); });
    return () => { active = false; };
  }, [period, selection]);

  const kstHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(clock));
  const nightMode = kstHour >= 20 || kstHour < 8;
  const selectedPair = selection.kind === "pair" ? snapshot?.pairs.find((item) => item.id === selection.id) ?? null : null;
  const selectedPairMeta = selection.kind === "pair" ? pairDirectory.find((item) => item.id === selection.id) ?? pairDirectory[0] : null;
  const selectedTitle = selection.kind === "pair" ? selectedPair?.company ?? selectedPairMeta?.company ?? "ADR 페어"
    : selection.kind === "stock" ? stockData?.stock.name ?? selection.label
      : selection.label;
  const selectedSubtitle = selection.kind === "pair" ? `${selectedPairMeta?.kr} KRX ↔ ${selectedPairMeta?.global} ${selectedPairMeta?.venue}`
    : selection.kind === "stock" ? `${selection.symbol} · ${stockData?.stock.market ?? "KRX / US"}`
      : selection.kind === "indicator" ? `${selection.symbol} · TOSS MARKET INDICATOR` : `${selection.symbol} · ${selection.note}`;

  const openSelection = (next: Selection) => {
    setSelection(next); setSidebarOpen(false); setQuery(""); setResults([]); setSearching(false);
    window.requestAnimationFrame(() => chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const indicators = useMemo(() => Object.fromEntries((snapshot?.indicators ?? []).map((item) => [item.symbol, item])), [snapshot]);
  const visibleExternal = [
    { symbol: "FX_IDC:JPYKRW", label: "원/엔(100엔)", note: "TradingView FX · 지연 가능" },
    { symbol: "TVC:USOIL", label: "WTI 국제유가", note: "TradingView · 지연 가능" },
    ...(nightMode ? [
      { symbol: "CME_MINI:ES1!", label: "미국 S&P 야간선물", note: "CME · 거래소 지연 가능" },
      { symbol: "CME_MINI:NQ1!", label: "미국 나스닥 야간선물", note: "CME · 거래소 지연 가능" },
      { symbol: "EUREX:FBK2", label: "코스피200 야간선물", note: "Eurex/KRX Link · 구독 필요 가능" },
    ] : []),
  ];

  return (
    <div className="terminal-shell">
      <MatrixRain />
      <button className="mobile-menu" type="button" onClick={() => setSidebarOpen((value) => !value)} aria-label="종목 사이드바 열기">{sidebarOpen ? "×" : "☰"}</button>
      <aside className={sidebarOpen ? "sidebar open" : "sidebar"}>
        <div className="sidebar-brand"><span>D//L</span><div><b>DUALIST</b><small>GLOBAL PRICE MATRIX</small></div></div>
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
          <div><span className="breadcrumb">MARKET / LIVE / SEOUL</span><h1>실시간 시장 터미널</h1></div>
          <div className={`feed-chip ${feedStatus}`}><i /><span><b>{feedStatus === "live" ? "LIVE FEED" : feedStatus === "credentials_required" ? "KEY REQUIRED" : feedStatus === "ip_not_allowed" ? "IP BLOCKED" : "CONNECTING"}</b><small>{feedMessage}</small></span></div>
        </header>

        <section className="market-overview" aria-label="주요 시장 지표">
          <div className="overview-head"><div><span>00</span><p>{nightMode ? "NIGHT SESSION" : "DAY SESSION"}</p><h2>주요 시장 지표</h2></div><small>{nightMode ? "20:00 이후 · 미국/코스피 야간선물 포함" : "08:00–20:00 · 국내지수/환율/원유"}</small></div>
          <div className="market-card-grid">
            {(["KOSPI", "KOSDAQ"] as const).map((symbol) => <button className="market-card toss" type="button" key={symbol} onClick={() => openSelection({ kind: "indicator", symbol, label: symbol === "KOSPI" ? "코스피" : "코스닥" })}><span className="card-source">TOSS LIVE</span><small>{symbol === "KOSPI" ? "코스피" : "코스닥"}</small><strong>{number(indicators[symbol]?.value)}</strong><em>차트 열기 ↗</em></button>)}
            <button className="market-card toss" type="button" onClick={() => openSelection({ kind: "tradingview", symbol: "FX_IDC:USDKRW", label: "원/달러 환율", note: "토스 현재가 · TradingView 차트" })}><span className="card-source">TOSS 1MIN</span><small>원/달러 환율</small><strong>{number(snapshot?.fx.value)}</strong><em>USD / KRW ↗</em></button>
            {visibleExternal.map((item) => <div className="market-card external" key={item.symbol}><button className="external-open" type="button" onClick={() => openSelection({ kind: "tradingview", ...item })} aria-label={`${item.label} 상세 차트 열기`} /><span className="external-label">{item.label}<small>{item.note}</small></span><TradingViewMini symbol={item.symbol} /></div>)}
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
              <div className="legend">{selection.kind === "pair" ? <><span className="kr">KRX 원주</span><span className="adr">해외 ADR</span><small>기준가=100</small></> : <span className="candles">OHLC 캔들</span>}</div>
              <div className="period-control">{periods.map((item) => <button type="button" key={item.id} className={period === item.id ? "active" : ""} onClick={() => setPeriod(item.id)}><b>{item.label}</b><small>{item.hint}</small></button>)}</div>
            </div>
            {selection.kind === "tradingview"
              ? <TradingViewChart symbol={selection.symbol} period={period} />
              : <FinancialChart candles={selection.kind === "stock" ? stockData?.candles : selection.kind === "indicator" ? indicatorCandles ?? undefined : undefined} krSeries={selection.kind === "pair" ? pairChart?.krSeries : undefined} globalSeries={selection.kind === "pair" ? pairChart?.globalSeries : undefined} loading={chartLoading} />}
            <div className="chart-foot"><span>UPDATED <b>{timeLabel(selection.kind === "stock" ? stockData?.price.timestamp : snapshot?.fetchedAt)}</b></span><span>SOURCE <b>{selection.kind === "tradingview" ? selection.note : "TOSS SECURITIES OPEN API"}</b></span><span>REFRESH <b>{selection.kind === "tradingview" ? "PROVIDER" : "30 SEC"}</b></span></div>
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
            {(selection.kind === "indicator" || selection.kind === "tradingview") && <>
              <div className="detail-kicker">MARKET INDICATOR <i /></div><p>{selectedSubtitle}</p><strong className="stock-symbol">{selection.symbol}</strong><h3>{selection.label}</h3>
              <dl><div><dt>세션</dt><dd>{nightMode ? "NIGHT" : "DAY"}</dd></div><div><dt>현재 KST</dt><dd>{timeLabel(clock.toISOString())}</dd></div><div><dt>데이터</dt><dd>{selection.kind === "indicator" ? "토스증권" : "TradingView"}</dd></div><div><dt>지연 여부</dt><dd>{selection.kind === "indicator" ? "실시간성 시세" : "거래소별 상이"}</dd></div></dl>
            </>}
            <div className="privacy-note"><b>PRIVACY LOCK</b><p>이 화면은 공개 시장 시세만 사용합니다. 계좌번호, 잔고, 보유종목, 주문·체결 개인정보 API는 코드에서 차단되어 있습니다.</p></div>
          </aside>
        </section>

        <footer><span>D//L 2026</span><p>시세는 정보 제공용이며 투자 권유가 아닙니다. 거래소·공급자별 지연, 환율, 세금, 유동성을 함께 확인하세요.</p><b>MARKET DATA ONLY</b></footer>
      </main>
    </div>
  );
}
