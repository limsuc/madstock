"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useVisiblePolling } from "../hooks/useVisiblePolling";

type MinuteInterval = 1 | 5 | 10 | 30 | 60;
type Candle = { timestamp: string; open: number; high: number; low: number; close: number; volume: number };
type Metric = { value: number | null; changeRate: number | null };

export const featuredCharts = [
  { symbol: "KS200", label: "코스피200 주간선물", eyebrow: "KIS OPENAPI · KRX DAY", note: "주간장 08:45–15:45 · 기본 5분봉" },
  { symbol: "NQ", label: "나스닥100 선물", eyebrow: "CME FUTURES", note: "Yahoo Finance · 거래소 정책에 따라 지연" },
  { symbol: "KOSPI", label: "코스피", eyebrow: "SEOUL INDEX", note: "Yahoo Finance · 장중 데이터" },
] as const;

const minuteIntervals: MinuteInterval[] = [1, 5, 10, 30, 60];

function formatNumber(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value);
}

function signed(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function axisLabel(value?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}

export function HomeMarketChart({ chart, metric }: { chart: (typeof featuredCharts)[number]; metric?: Metric }) {
  const [interval, setInterval] = useState<MinuteInterval>(5);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);

  useVisiblePolling(async (signal) => {
    try {
      const response = await fetch(`/api/market?mode=market-chart&symbol=${chart.symbol}&period=minute&interval=${interval}`, { cache: "no-store", signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "차트 조회 실패");
      if (!signal.aborted) { setCandles((data.candles ?? []).slice(-72)); setErrorMessage(null); }
    } catch (error) {
      if (!signal.aborted) { setCandles([]); setErrorMessage(error instanceof Error ? error.message : "차트 조회 실패"); }
    } finally { if (!signal.aborted) setLoading(false); }
  }, `${chart.symbol}-${interval}`);

  const values = candles.flatMap((item) => [item.low, item.high]);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const range = max - min || 1;
  const plotWidth = 600; const plotHeight = 210; const baseline = 220;
  const step = candles.length ? plotWidth / candles.length : 1;
  const y = (value: number) => 10 + (max - value) / range * plotHeight;
  const hovered = hoverIndex == null ? null : candles[hoverIndex];
  const latest = candles[candles.length - 1];
  const chartChangeRate = candles.length > 1 && candles[0].close ? (latest.close / candles[0].close - 1) * 100 : null;
  const updateHover = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || !candles.length) return;
    setHoverIndex(Math.max(0, Math.min(candles.length - 1, Math.floor((event.clientX - rect.left) / rect.width * candles.length))));
  };

  return <article className="home-live-chart">
    <header><div><span>{chart.eyebrow}</span><h2>{chart.label}</h2></div><div className={`home-chart-change ${(chartChangeRate ?? metric?.changeRate ?? 0) < 0 ? "negative" : ""}`}><strong>{formatNumber(hovered?.close ?? latest?.close ?? metric?.value)}</strong><small>{hovered ? axisLabel(hovered.timestamp) : signed(chartChangeRate ?? metric?.changeRate)}</small></div></header>
    <div className="home-minute-control" aria-label={`${chart.label} 분봉 간격`}>
      {minuteIntervals.map((item) => <button type="button" key={item} className={interval === item ? "active" : ""} onClick={() => { setLoading(true); setInterval(item); }}>{item}분</button>)}
    </div>
    <div className="home-chart-plot" ref={plotRef} onPointerMove={updateHover} onPointerDown={updateHover} onPointerLeave={() => setHoverIndex(null)}>
      <svg viewBox="0 0 600 250" preserveAspectRatio="none" role="img" aria-label={`${chart.label} ${interval}분봉 차트`}>
        {[0, 1, 2, 3, 4].map((item) => <line key={item} x1="0" x2="600" y1={10 + item * 52.5} y2={10 + item * 52.5} className="home-chart-gridline" />)}
        {candles.map((item, index) => { const x = index * step + step / 2; const up = item.close >= item.open; return <g key={item.timestamp} className={up ? "candle-up" : "candle-down"}><line x1={x} x2={x} y1={y(item.high)} y2={y(item.low)} /><rect x={x - Math.max(1.5, step * .28)} y={y(Math.max(item.open, item.close))} width={Math.max(3, step * .56)} height={Math.max(1.5, Math.abs(y(item.open) - y(item.close)))} /></g>; })}
        {hoverIndex != null && <line x1={hoverIndex * step + step / 2} x2={hoverIndex * step + step / 2} y1="8" y2={baseline} className="home-chart-crosshair" />}
      </svg>
      {loading && <div className="home-chart-loading">LIVE DATA CONNECTING</div>}
      {!loading && !candles.length && <div className="home-chart-loading">{errorMessage ?? "시세 제공 시간에 다시 연결합니다"}</div>}
      <div className="home-chart-axis"><span>{axisLabel(candles[0]?.timestamp)}</span><span>{axisLabel(candles[Math.floor(candles.length / 2)]?.timestamp)}</span><span>{axisLabel(candles[candles.length - 1]?.timestamp)}</span></div>
    </div>
    <footer><span>{chart.note}</span><div className="home-chart-links"><Link href={`/charts?market=${chart.symbol}`}>상세 차트 ↗</Link>{chart.symbol === "KS200" && <a href="https://esignal.co.kr/kospi200-futures-night/" target="_blank" rel="noopener noreferrer">야간선물 ↗</a>}</div></footer>
  </article>;
}
