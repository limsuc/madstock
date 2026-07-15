"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Pair = {
  id: string;
  company: string;
  companyEn: string;
  sector: string;
  krTicker: string;
  globalTicker: string;
  venue: string;
  instrument: "ADR" | "GDR";
  ratio: string;
  krPrice: number;
  globalPrice: number;
  fx: number;
  fairKr: number;
  gap: number;
  changeKr: number;
  changeGlobal: number;
  marketCap: string;
  volume: string;
  updated: string;
  krSeries: number[];
  globalSeries: number[];
  live?: boolean;
};

type FeedStatus = "connecting" | "live" | "credentials_required" | "ip_not_allowed" | "error";
type MarketSnapshot = {
  status: "live" | "error";
  code?: string;
  fetchedAt?: string;
  fx?: number;
  prices?: Record<string, { lastPrice: number; currency: "KRW" | "USD"; timestamp: string }>;
};

const livePairConfig: Record<string, { krSymbol: string; globalSymbol: string; underlyingPerDr: number }> = {
  skhynix: { krSymbol: "000660", globalSymbol: "SKHY", underlyingPerDr: 0.1 },
  posco: { krSymbol: "005490", globalSymbol: "PKX", underlyingPerDr: 0.25 },
  kb: { krSymbol: "105560", globalSymbol: "KB", underlyingPerDr: 1 },
  shinhan: { krSymbol: "055550", globalSymbol: "SHG", underlyingPerDr: 2 },
  skt: { krSymbol: "017670", globalSymbol: "SKM", underlyingPerDr: 5 / 9 },
  lgdisplay: { krSymbol: "034220", globalSymbol: "LPL", underlyingPerDr: 0.5 },
  kepco: { krSymbol: "015760", globalSymbol: "KEP", underlyingPerDr: 2 },
};

const pairs: Pair[] = [
  {
    id: "skhynix",
    company: "SK하이닉스",
    companyEn: "SK hynix",
    sector: "반도체",
    krTicker: "000660 · KRX",
    globalTicker: "SKHY · NASDAQ",
    venue: "Nasdaq",
    instrument: "ADR",
    ratio: "10 ADR : 1 보통주",
    krPrice: 2186000,
    globalPrice: 168.01,
    fx: 1538.05,
    fairKr: 2584082,
    gap: 18.21,
    changeKr: 0,
    changeGlobal: 12.8,
    marketCap: "KRX · NASDAQ",
    volume: "실시간 연결 대기",
    updated: "공식 상장 기준 샘플",
    krSeries: [100, 101, 99.8, 102.4, 104.2, 103.3, 105.8, 107.2, 108.1, 109.8, 111.4, 113.2],
    globalSeries: [100, 100.7, 100.3, 103.1, 104.8, 104.1, 106.6, 107.9, 109.2, 110.4, 112.1, 113.5],
  },
  {
    id: "skhynix-lux",
    company: "SK하이닉스",
    companyEn: "SK hynix · Luxembourg GDR",
    sector: "반도체",
    krTicker: "000660 · KRX",
    globalTicker: "HYXS · LuxSE",
    venue: "Luxembourg",
    instrument: "GDR",
    ratio: "1 GDR : 1 보통주",
    krPrice: 2186000,
    globalPrice: 1421.28,
    fx: 1538.05,
    fairKr: 2186005,
    gap: 0,
    changeKr: 0,
    changeGlobal: 0,
    marketCap: "보조 비교 페어",
    volume: "토스 API 미지원 시장",
    updated: "GDR 지연 샘플",
    krSeries: [100, 101, 99.8, 102.4, 104.2, 103.3, 105.8, 107.2, 108.1, 109.8, 111.4, 113.2],
    globalSeries: [100, 100.7, 100.3, 103.1, 104.8, 104.1, 106.6, 107.9, 109.2, 110.4, 112.1, 113.5],
  },
  {
    id: "samsung",
    company: "삼성전자",
    companyEn: "Samsung Electronics",
    sector: "반도체",
    krTicker: "005930 · KRX",
    globalTicker: "SMSN · LSE",
    venue: "London",
    instrument: "GDR",
    ratio: "1 GDR : 25 보통주",
    krPrice: 238500,
    globalPrice: 5740,
    fx: 1457.2,
    fairKr: 334588,
    gap: 40.29,
    changeKr: -1.04,
    changeGlobal: -4.49,
    marketCap: "₩1,423조",
    volume: "KR 1,842만 · GDR 4.4만",
    updated: "샘플 · 시장 지연",
    krSeries: [100, 101.5, 103.2, 102.6, 104.4, 105.9, 107.8, 108.4, 109.7, 111.5, 112.1, 110.9],
    globalSeries: [100, 102.4, 105.3, 104.8, 108.5, 111.2, 114.9, 118.3, 121.4, 126.8, 132.1, 128.7],
  },
  {
    id: "posco",
    company: "POSCO홀딩스",
    companyEn: "POSCO Holdings",
    sector: "소재",
    krTicker: "005490 · KRX",
    globalTicker: "PKX · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "1 ADR : 1/4 보통주",
    krPrice: 426000,
    globalPrice: 75.2,
    fx: 1457.2,
    fairKr: 438341,
    gap: 2.90,
    changeKr: 0.83,
    changeGlobal: 1.31,
    marketCap: "₩35.2조",
    volume: "KR 64만 · ADR 18만",
    updated: "샘플 · 4분 전",
    krSeries: [100, 99.1, 98.4, 99.7, 101.3, 100.6, 102.2, 103.4, 102.8, 104.7, 105.2, 106.8],
    globalSeries: [100, 99.4, 98.8, 100.2, 101.7, 101.4, 102.9, 104.3, 103.5, 105.3, 106.1, 108.1],
  },
  {
    id: "kb",
    company: "KB금융",
    companyEn: "KB Financial",
    sector: "금융",
    krTicker: "105560 · KRX",
    globalTicker: "KB · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "1 ADR : 1 보통주",
    krPrice: 126800,
    globalPrice: 89.3,
    fx: 1457.2,
    fairKr: 130128,
    gap: 2.62,
    changeKr: 1.36,
    changeGlobal: 1.04,
    marketCap: "₩48.9조",
    volume: "KR 112만 · ADR 14만",
    updated: "샘플 · 3분 전",
    krSeries: [100, 100.8, 101.5, 100.9, 102.1, 103.8, 104.6, 105.9, 105.2, 106.7, 107.4, 108.6],
    globalSeries: [100, 100.5, 101.1, 100.7, 102.6, 103.4, 104.1, 105.3, 105.8, 106.1, 107.1, 108.2],
  },
  {
    id: "shinhan",
    company: "신한지주",
    companyEn: "Shinhan Financial",
    sector: "금융",
    krTicker: "055550 · KRX",
    globalTicker: "SHG · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "1 ADR : 2 보통주",
    krPrice: 74200,
    globalPrice: 103.3,
    fx: 1457.2,
    fairKr: 75267,
    gap: 1.44,
    changeKr: -0.27,
    changeGlobal: 0.18,
    marketCap: "₩35.8조",
    volume: "KR 83만 · ADR 9.7만",
    updated: "샘플 · 3분 전",
    krSeries: [100, 100.2, 99.8, 100.7, 101.4, 102.1, 101.8, 102.7, 103.1, 103.8, 104.4, 104.1],
    globalSeries: [100, 100.4, 100.1, 100.9, 101.2, 102.5, 102.1, 103.4, 103.8, 104.5, 105.1, 105.6],
  },
  {
    id: "skt",
    company: "SK텔레콤",
    companyEn: "SK Telecom",
    sector: "통신",
    krTicker: "017670 · KRX",
    globalTicker: "SKM · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "9 ADR : 5 보통주",
    krPrice: 68400,
    globalPrice: 42.1,
    fx: 1457.2,
    fairKr: 68158,
    gap: -0.35,
    changeKr: 0.15,
    changeGlobal: -0.08,
    marketCap: "₩14.7조",
    volume: "KR 51만 · ADR 21만",
    updated: "샘플 · 5분 전",
    krSeries: [100, 100.3, 100.1, 100.6, 101.2, 101, 101.7, 102.1, 102.4, 102.2, 102.8, 103.1],
    globalSeries: [100, 100.2, 100.4, 100.7, 101, 101.3, 101.5, 101.8, 102.1, 102.5, 102.6, 102.7],
  },
  {
    id: "lgdisplay",
    company: "LG디스플레이",
    companyEn: "LG Display",
    sector: "디스플레이",
    krTicker: "034220 · KRX",
    globalTicker: "LPL · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "1 ADR : 1/2 보통주",
    krPrice: 14870,
    globalPrice: 5.27,
    fx: 1457.2,
    fairKr: 15357,
    gap: 3.28,
    changeKr: -1.91,
    changeGlobal: -1.28,
    marketCap: "₩7.4조",
    volume: "KR 186만 · ADR 31만",
    updated: "샘플 · 5분 전",
    krSeries: [100, 98.7, 99.2, 97.9, 98.4, 99.5, 98.8, 100.1, 99.6, 100.8, 101.1, 100.4],
    globalSeries: [100, 99.2, 99.7, 98.3, 98.9, 99.8, 99.1, 100.8, 100.2, 101.4, 101.9, 101.1],
  },
  {
    id: "kepco",
    company: "한국전력",
    companyEn: "Korea Electric Power",
    sector: "유틸리티",
    krTicker: "015760 · KRX",
    globalTicker: "KEP · NYSE",
    venue: "New York",
    instrument: "ADR",
    ratio: "1 ADR : 2 보통주",
    krPrice: 35850,
    globalPrice: 50.1,
    fx: 1457.2,
    fairKr: 36504,
    gap: 1.82,
    changeKr: 1.99,
    changeGlobal: 2.22,
    marketCap: "₩23.0조",
    volume: "KR 224만 · ADR 36만",
    updated: "샘플 · 4분 전",
    krSeries: [100, 100.6, 101.2, 102.4, 101.9, 103.5, 104.1, 105.8, 106.2, 107.9, 108.7, 109.9],
    globalSeries: [100, 100.8, 101.6, 102.9, 102.4, 103.9, 104.8, 106.3, 106.7, 108.4, 109.5, 110.6],
  },
];

const sectors = ["전체", "반도체", "금융", "소재", "통신", "디스플레이", "유틸리티"];
const periods = ["1D", "1W", "1M", "3M", "1Y"];

function signed(value: number) {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function krw(value: number) {
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 }).format(value);
}

function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const glyphs = "01가나다라마사아자차카타파하株価率円₩$+-%";
    const fontSize = 15;
    let columns = 0;
    let drops: number[] = [];
    let animation = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Math.ceil(window.innerWidth / fontSize);
      drops = Array.from({ length: columns }, (_, index) => (index * 17) % 48);
    };

    const draw = () => {
      ctx.fillStyle = "rgba(3, 8, 5, 0.085)";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.font = `${fontSize}px var(--font-geist-mono), monospace`;
      drops.forEach((drop, index) => {
        const char = glyphs[(index * 13 + Math.floor(drop)) % glyphs.length];
        ctx.fillStyle = index % 9 === 0 ? "rgba(184,255,208,.58)" : "rgba(21,255,111,.22)";
        ctx.fillText(char, index * fontSize, drop * fontSize);
        if (drop * fontSize > window.innerHeight && (index * 7) % 19 === 0) drops[index] = 0;
        drops[index] += 0.22 + (index % 4) * 0.055;
      });
      if (!reduced) animation = requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animation);
    };
  }, []);

  return <canvas ref={canvasRef} className="matrix-rain" aria-hidden="true" />;
}

function ComparisonChart({ pair, period }: { pair: Pair; period: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * ratio;
      canvas.height = rect.height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const width = rect.width;
      const height = rect.height;
      const padding = { top: 22, right: 16, bottom: 28, left: 22 };
      const all = [...pair.krSeries, ...pair.globalSeries];
      const min = Math.min(...all) - 1.5;
      const max = Math.max(...all) + 1.5;
      const x = (index: number) => padding.left + (index / (pair.krSeries.length - 1)) * (width - padding.left - padding.right);
      const y = (value: number) => padding.top + ((max - value) / (max - min)) * (height - padding.top - padding.bottom);

      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(124, 160, 137, .14)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const gy = padding.top + (i / 4) * (height - padding.top - padding.bottom);
        ctx.beginPath();
        ctx.moveTo(padding.left, gy);
        ctx.lineTo(width - padding.right, gy);
        ctx.stroke();
      }

      const line = (series: number[], color: string, shadow: string) => {
        ctx.beginPath();
        series.forEach((value, index) => {
          if (index === 0) ctx.moveTo(x(index), y(value));
          else ctx.lineTo(x(index), y(value));
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.shadowBlur = 12;
        ctx.shadowColor = shadow;
        ctx.stroke();
        ctx.shadowBlur = 0;
      };

      line(pair.krSeries, "#2eff78", "rgba(46,255,120,.46)");
      line(pair.globalSeries, "#d7ffe3", "rgba(215,255,227,.25)");

      ctx.fillStyle = "rgba(180, 202, 189, .58)";
      ctx.font = "10px var(--font-geist-mono), monospace";
      ctx.fillText(period === "1D" ? "09:00" : period === "1Y" ? "JUL 25" : "START", padding.left, height - 8);
      ctx.textAlign = "right";
      ctx.fillText(period === "1D" ? "NOW" : period === "1Y" ? "JUL 26" : "LATEST", width - padding.right, height - 8);
      ctx.textAlign = "left";
    };

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [pair, period]);

  return <canvas ref={canvasRef} className="comparison-chart" aria-label={`${pair.company} 국내 주가와 해외 DR 환산가 비교 차트`} />;
}

export default function Home() {
  const [selectedId, setSelectedId] = useState("skhynix");
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("전체");
  const [period, setPeriod] = useState("1M");
  const [sort, setSort] = useState<"gap" | "name">("gap");
  const [highContrast, setHighContrast] = useState(false);
  const [marketPairs, setMarketPairs] = useState(pairs);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>("connecting");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [liveFx, setLiveFx] = useState<number | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [chartSeries, setChartSeries] = useState<{ pairId: string; period: string; krSeries: number[]; globalSeries: number[] } | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/market", { cache: "no-store" });
        const data = await response.json() as MarketSnapshot;
        if (!active) return;
        if (!response.ok || data.status !== "live" || !data.prices || !data.fx) {
          setFeedStatus(data.code === "credentials_required" ? "credentials_required" : data.code === "ip_not_allowed" ? "ip_not_allowed" : "error");
          return;
        }

        const formatter = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
        setMarketPairs(pairs.map((pair) => {
          const config = livePairConfig[pair.id];
          if (!config) return pair;
          const krPrice = data.prices?.[config.krSymbol]?.lastPrice;
          const globalPrice = data.prices?.[config.globalSymbol]?.lastPrice;
          if (!krPrice || !globalPrice) return { ...pair, updated: "심볼 조회 대기" };
          const fairKr = globalPrice * data.fx! / config.underlyingPerDr;
          return {
            ...pair,
            krPrice,
            globalPrice,
            fx: data.fx!,
            fairKr,
            gap: (fairKr / krPrice - 1) * 100,
            changeKr: Number.NaN,
            changeGlobal: Number.NaN,
            updated: `LIVE · ${formatter.format(new Date(data.fetchedAt ?? Date.now()))}`,
            live: true,
          };
        }));
        setLiveFx(data.fx);
        setLastUpdated(formatter.format(new Date(data.fetchedAt ?? Date.now())));
        setFeedStatus("live");
      } catch {
        if (active) setFeedStatus("error");
      }
    };

    setFeedStatus((current) => current === "live" ? current : "connecting");
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [refreshNonce]);

  useEffect(() => {
    if (feedStatus !== "live" || !livePairConfig[selectedId]) {
      setChartSeries(null);
      return;
    }
    let active = true;
    fetch(`/api/market?mode=chart&pair=${encodeURIComponent(selectedId)}&period=${encodeURIComponent(period)}`, { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { pairId: string; period: string; krSeries: number[]; globalSeries: number[] }) => {
        if (active && data.krSeries?.length > 1 && data.globalSeries?.length > 1) setChartSeries(data);
      })
      .catch(() => { if (active) setChartSeries(null); });
    return () => { active = false; };
  }, [feedStatus, period, selectedId]);

  const selectedBase = marketPairs.find((pair) => pair.id === selectedId) ?? marketPairs[0];
  const selected = chartSeries?.pairId === selectedId && chartSeries.period === period
    ? { ...selectedBase, krSeries: chartSeries.krSeries, globalSeries: chartSeries.globalSeries }
    : selectedBase;
  const averageGap = useMemo(() => {
    const source = marketPairs.filter((pair) => pair.live);
    const candidates = source.length ? source : marketPairs;
    return candidates.reduce((sum, pair) => sum + Math.abs(pair.gap), 0) / candidates.length;
  }, [marketPairs]);
  const feedCopy = feedStatus === "live"
    ? { label: "LIVE FEED", detail: `토스증권 · ${lastUpdated ?? "동기화 중"}` }
    : feedStatus === "credentials_required"
      ? { label: "KEY REQUIRED", detail: "Client ID / Secret 설정 필요" }
      : feedStatus === "ip_not_allowed"
        ? { label: "IP BLOCKED", detail: "토스 허용 IP 설정 필요" }
        : feedStatus === "error"
          ? { label: "RETRYING", detail: "실시간 서버 재연결 중" }
          : { label: "CONNECTING", detail: "토스증권 시세 연결 중" };
  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return marketPairs
      .filter((pair) => sector === "전체" || pair.sector === sector)
      .filter((pair) => !value || `${pair.company} ${pair.companyEn} ${pair.krTicker} ${pair.globalTicker}`.toLowerCase().includes(value))
      .sort((a, b) => (sort === "gap" ? Math.abs(b.gap) - Math.abs(a.gap) : a.company.localeCompare(b.company, "ko")));
  }, [marketPairs, query, sector, sort]);

  return (
    <div className={highContrast ? "site-shell high-contrast" : "site-shell"}>
      <MatrixRain />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="듀얼리스트 홈">
          <span className="brand-mark">D//L</span>
          <span>DUALIST</span>
          <em>BETA</em>
        </a>
        <nav aria-label="주요 메뉴">
          <a className="active" href="#terminal">터미널</a>
          <a href="#pairs">상장 페어</a>
          <a href="#method">산식</a>
        </nav>
        <button className="signal-button" type="button" onClick={() => setHighContrast((current) => !current)} aria-pressed={highContrast}>
          <span /> SIGNAL {highContrast ? "MAX" : "ON"}
        </button>
      </header>

      <main id="top">
        <section className="hero" id="terminal">
          <div className="hero-copy">
            <div className="eyebrow"><span>LIVE MATRIX</span> KOREA ↔ GLOBAL PRICE INTELLIGENCE</div>
            <h1>같은 기업,<br /><strong>다른 시장.</strong></h1>
            <p>한국 원주와 해외 ADR·GDR을 환율과 전환비율로 맞춰, 시장이 만든 가격의 틈을 한눈에 읽습니다.</p>
            <div className="hero-actions">
              <a className="primary-action" href="#pairs">괴리율 스캔 시작 <span>↘</span></a>
              <div className={`data-status ${feedStatus}`}><i /> <span><b>{feedCopy.label}</b>{feedCopy.detail}</span><button type="button" onClick={() => setRefreshNonce((value) => value + 1)} aria-label="실시간 시세 새로고침">↻</button></div>
            </div>
          </div>

          <div className="hero-terminal" aria-label="핵심 시장 지표">
            <div className="terminal-head"><span>MARKET_NODE / SEOUL-01</span><span>{lastUpdated ? `${lastUpdated} KST` : "SYNCING..."}</span></div>
            <div className="terminal-main">
              <div>
                <small>추적 페어</small>
                <strong>{marketPairs.length.toString().padStart(2, "0")}</strong>
                <span>KRX ↔ GLOBAL</span>
              </div>
              <div>
                <small>평균 절대 괴리</small>
                <strong>{averageGap.toFixed(2)}<sup>%</sup></strong>
                <span className={feedStatus === "live" ? "up" : ""}>{feedStatus === "live" ? "● TOSS LIVE" : "○ SAMPLE FALLBACK"}</span>
              </div>
            </div>
            <div className="terminal-stream">
              {marketPairs.slice(0, 4).map((pair) => (
                <button type="button" key={pair.id} onClick={() => setSelectedId(pair.id)}>
                  <span>{pair.company}</span><em>{pair.globalTicker.split(" · ")[0]}</em><b className={pair.gap < 0 ? "down" : "up"}>{signed(pair.gap)}</b>
                </button>
              ))}
            </div>
            <div className="terminal-command"><span>root@dualist:~$</span> scan --market=global --normalize=fx<span className="cursor" /></div>
          </div>
        </section>

        <div className="market-tape" aria-label="시장 상태">
          <span>KRX <b>MARKET</b></span><span>NASDAQ <b className="live">SKHY</b></span><span>USD/KRW <strong>{(liveFx ?? selected.fx).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span><span>REFRESH <strong>30 SEC</strong></span><span>SOURCE <strong>{feedStatus === "live" ? "TOSS" : "FALLBACK"}</strong></span>
          <small>{feedStatus === "live" ? "현재가·환율 실시간 연동" : "API 연결 전에는 샘플값 표시"}</small>
        </div>

        <section className="workspace" id="pairs">
          <div className="section-heading">
            <div><span className="section-index">01</span><p>PRICE GAP SCANNER</p><h2>상장 페어 스캐너</h2></div>
            <p>환율·DR 전환비율을 반영한 해외가격과 KRX 원주를 동일 단위로 비교합니다.</p>
          </div>

          <div className="control-deck">
            <label className="search-box">
              <span>⌕</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="회사명, KRX 또는 해외 티커 검색" aria-label="종목 검색" />
              <kbd>⌘ K</kbd>
            </label>
            <div className="sector-tabs" aria-label="섹터 필터">
              {sectors.map((item) => <button key={item} type="button" className={sector === item ? "active" : ""} onClick={() => setSector(item)}>{item}</button>)}
            </div>
            <button className="sort-button" type="button" onClick={() => setSort((current) => current === "gap" ? "name" : "gap")}>정렬: {sort === "gap" ? "괴리율↓" : "이름순"}</button>
          </div>

          <div className="dashboard-grid">
            <article className="chart-panel">
              <div className="panel-head">
                <div className="company-lockup">
                  <span>{selected.company.slice(0, 1)}</span>
                  <div><small>{selected.companyEn}</small><h3>{selected.company}</h3><p>{selected.krTicker} ↔ {selected.globalTicker}</p></div>
                </div>
                <div className={selected.gap < 0 ? "gap-badge negative" : "gap-badge"}><small>현재 괴리율</small><strong>{signed(selected.gap)}</strong></div>
              </div>
              <div className="chart-tools">
                <div className="legend"><span className="kr-line">KRX 원주</span><span className="global-line">해외 DR 환산가</span></div>
                <div className="period-tabs">{periods.map((item) => <button type="button" key={item} onClick={() => setPeriod(item)} className={period === item ? "active" : ""}>{item}</button>)}</div>
              </div>
              <ComparisonChart pair={selected} period={period} />
              <div className="chart-stats">
                <div><span>KRX 종가</span><strong>₩{krw(selected.krPrice)}</strong><em className={selected.changeKr < 0 ? "down" : "up"}>{signed(selected.changeKr)}</em></div>
                <div><span>{selected.venue} DR</span><strong>${selected.globalPrice.toLocaleString()}</strong><em className={selected.changeGlobal < 0 ? "down" : "up"}>{signed(selected.changeGlobal)}</em></div>
                <div><span>DR 환산가</span><strong>₩{krw(selected.fairKr)}</strong><em>{selected.ratio}</em></div>
              </div>
            </article>

            <aside className="insight-panel">
              <div className="insight-head"><span>GAP SIGNAL</span><i /></div>
              <p className="signal-label">해외 DR이 원주 대비</p>
              <strong className={selected.gap < 0 ? "negative" : ""}>{Math.abs(selected.gap).toFixed(2)}%</strong>
              <h3>{selected.gap >= 0 ? "프리미엄" : "디스카운트"} 상태</h3>
              <div className="signal-meter"><span style={{ width: `${Math.min(Math.abs(selected.gap) * 2.1 + 18, 100)}%` }} /></div>
              <p className="insight-copy">현재 환율과 전환비율로 정규화한 단순 비교입니다. 시장 시간차, 세금, 거래비용, 유동성을 함께 확인하세요.</p>
              <dl>
                <div><dt>기준 환율</dt><dd>₩{selected.fx.toLocaleString()}</dd></div>
                <div><dt>DR 전환비율</dt><dd>{selected.ratio.replace("보통주", "주")}</dd></div>
                <div><dt>상장 시장</dt><dd>{selected.venue}</dd></div>
                <div><dt>데이터 상태</dt><dd className={selected.live ? "live-data" : "demo"}>{selected.live ? "TOSS LIVE" : "DELAYED"}</dd></div>
              </dl>
            </aside>
          </div>

          <div className="pair-table-wrap">
            <div className="table-head"><div><span>{filtered.length.toString().padStart(2, "0")}</span> LISTED PAIRS</div><p>행을 선택하면 비교 차트가 전환됩니다</p></div>
            <div className="pair-table" role="table" aria-label="국내외 상장 페어 목록">
              <div className="pair-row header" role="row"><span>기업 / 섹터</span><span>KRX 원주</span><span>해외 DR</span><span>환산가</span><span>괴리율</span><span>상태</span></div>
              {filtered.map((pair) => (
                <button className={selected.id === pair.id ? "pair-row selected" : "pair-row"} role="row" type="button" key={pair.id} onClick={() => setSelectedId(pair.id)}>
                  <span className="company-cell"><i>{pair.company.slice(0, 1)}</i><span><b>{pair.company}</b><small>{pair.sector} · {pair.instrument}</small></span></span>
                  <span><b>₩{krw(pair.krPrice)}</b><small className={pair.changeKr < 0 ? "down" : "up"}>{signed(pair.changeKr)}</small></span>
                  <span><b>${pair.globalPrice.toLocaleString()}</b><small>{pair.globalTicker}</small></span>
                  <span><b>₩{krw(pair.fairKr)}</b><small>{pair.venue}</small></span>
                  <span className={pair.gap < 0 ? "gap-value down" : "gap-value up"}>{signed(pair.gap)}</span>
                  <span className={pair.live ? "row-status live" : "row-status"}><i /> {pair.updated}</span>
                </button>
              ))}
              {filtered.length === 0 && <div className="empty-state">검색 조건과 일치하는 페어가 없습니다.</div>}
            </div>
          </div>
        </section>

        <section className="method-section" id="method">
          <div className="method-copy"><span className="section-index">02</span><p>HOW IT WORKS</p><h2>괴리율은 이렇게 계산합니다.</h2><p>해외 DR 가격을 원화로 바꾸고 전환비율을 적용한 뒤, 한국 원주 가격과의 차이를 백분율로 표시합니다.</p></div>
          <div className="formula-card"><small>NORMALIZATION FORMULA</small><div><span>(</span><b>DR 가격 × 원/달러 환율</b><em>DR 1개당 원주 수</em><span>÷ 원주 가격 − 1 ) × 100</span></div><p>※ 실제 판단에는 환전·예탁·세금·시장별 거래시간과 유동성 차이를 추가로 반영해야 합니다.</p></div>
        </section>

        <section className="api-section">
          <div><small>TOSS SECURITIES LIVE FEED</small><h2>현재가·환율은 30초마다,<br />비교 차트는 종목 선택 때 갱신됩니다.</h2><p>SK하이닉스 000660과 Nasdaq SKHY를 10 ADR 대 원주 1주의 공식 전환비율로 정규화합니다.</p></div>
          <div className="api-terminal"><span>$ feed connect toss-securities</span><span>→ auth: {feedStatus === "live" ? "oauth2_connected" : feedStatus}</span><span>→ primary: 000660 ↔ SKHY</span><span>→ ratio: 10 ADR = 1 KRX share</span><span className="ready">→ ui: {feedStatus === "live" ? "STREAMING_" : "READY_FOR_KEY_"}</span></div>
        </section>
      </main>

      <footer>
        <div className="brand footer-brand"><span className="brand-mark">D//L</span><span>DUALIST</span></div>
        <p>국내외 이중상장 가격 비교 터미널 · 토스증권 시세 연동</p>
        <p className="disclaimer">실시간 표시는 토스증권 API가 지원하는 KRX·미국 종목에 한합니다. 런던·룩셈부르크 GDR은 지연 샘플이며, 모든 정보는 투자 권유가 아닙니다.</p>
        <span>© 2026 DUALIST LAB</span>
      </footer>
    </div>
  );
}
