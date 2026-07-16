"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import MatrixRain from "./components/MatrixRain";

type MarketMetric = {
  symbol: string;
  label: string;
  value: number | null;
  changeRate: number | null;
  timestamp?: string | null;
  source: string;
  delay: string;
};

type Snapshot = {
  status: "live";
  fetchedAt: string;
  source: string;
  markets: MarketMetric[];
};

const marketGroups = [
  { id: "korea", index: "01", eyebrow: "SEOUL", title: "한국 시장", symbols: ["KOSPI", "KOSDAQ", "KS200"] },
  { id: "usa", index: "02", eyebrow: "NEW YORK / CHICAGO", title: "미국 시장", symbols: ["SP500", "NASDAQ", "DOW", "ES", "NQ", "VIX"] },
  { id: "asia", index: "03", eyebrow: "ASIA", title: "아시아 시장", symbols: ["NIKKEI", "HANGSENG"] },
  { id: "macro", index: "04", eyebrow: "FX / COMMODITY", title: "환율·원자재", symbols: ["USDKRW", "JPYKRW", "WTI", "GOLD"] },
];

function formatNumber(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value);
}

function signed(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function timeLabel(value?: string | null) {
  if (!value) return "동기화 대기";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "시각 확인 불가";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(date);
}

export default function MarketHome() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState("공개 시세 연결 중");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/market", { cache: "no-store" });
        const data = await response.json();
        if (!active) return;
        if (!response.ok || data.status !== "live") throw new Error(data.message ?? "시세 연결 실패");
        setSnapshot(data);
        setMessage(`${data.source} · ${timeLabel(data.fetchedAt)} KST`);
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "시세 서버 재연결 중");
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const marketMap = useMemo(() => new Map((snapshot?.markets ?? []).map((item) => [item.symbol, item])), [snapshot]);

  return (
    <div className="terminal-shell home-terminal">
      <MatrixRain />
      <button className="mobile-menu" type="button" onClick={() => setSidebarOpen((value) => !value)} aria-label="메뉴 열기">{sidebarOpen ? "×" : "☰"}</button>
      <aside className={sidebarOpen ? "sidebar home-sidebar open" : "sidebar home-sidebar"}>
        <div className="sidebar-brand"><span>M//S</span><div><b>MAD STOCK</b><small>GLOBAL PRICE MATRIX</small></div></div>
        <div className="sidebar-route-nav"><Link className="active" href="/" onClick={() => setSidebarOpen(false)}><span>⌂</span>홈</Link><Link href="/charts" onClick={() => setSidebarOpen(false)}><span>⌁</span>차트</Link></div>
        <nav className="home-index-nav" aria-label="주요 지수 그룹">
          <div className="side-label">MARKET MAP <i>04</i></div>
          {marketGroups.map((group) => <a key={group.id} href={`#${group.id}`} onClick={() => setSidebarOpen(false)}><span><b>{group.title}</b><small>{group.eyebrow}</small></span><em>{group.index}</em></a>)}
        </nav>
        <Link className="sidebar-primary-action" href="/charts?market=KOSPI"><span>전체 차트 열기</span><b>OPEN ↗</b></Link>
        <div className="privacy-lock"><i>●</i><span><b>MARKET DATA ONLY</b><small>계좌·잔고·주문·개인데이터 호출 없음</small></span></div>
      </aside>

      <main className="main-console home-console">
        <header className="console-header home-header">
          <div><span className="breadcrumb">MAD STOCK / MARKET PULSE / SEOUL</span><h1>글로벌 시장 한눈에 보기</h1></div>
          <div className={`feed-chip ${snapshot ? "live" : "connecting"}`}><i /><span><b>{snapshot ? "PUBLIC LIVE FEED" : "CONNECTING"}</b><small>{message}</small></span></div>
        </header>

        <section className="home-hero">
          <div className="home-hero-copy"><span>REAL-TIME MARKET MATRIX</span><h2>흩어진 시장 신호를<br />한 화면에서 읽습니다.</h2><p>한국·미국·아시아 지수와 환율·원자재를 30초마다 갱신합니다. 원하는 카드를 누르면 분봉·일봉·주봉·월봉 차트로 바로 이동합니다.</p></div>
          <Link className="hero-chart-link" href="/charts?market=KOSPI"><small>OPEN TERMINAL</small><strong>실시간 차트 보기</strong><span>↗</span></Link>
        </section>

        <div className="home-market-sections">
          {marketGroups.map((group) => (
            <section className="home-market-group" id={group.id} key={group.id}>
              <div className="home-group-head"><span>{group.index}</span><div><p>{group.eyebrow}</p><h2>{group.title}</h2></div><small>{group.symbols.length} SIGNALS</small></div>
              <div className="home-index-grid">
                {group.symbols.map((symbol) => {
                  const item = marketMap.get(symbol);
                  const negative = (item?.changeRate ?? 0) < 0;
                  return <Link className={`home-index-card ${negative ? "negative" : ""} ${!item ? "loading" : ""}`} href={`/charts?market=${symbol}`} key={symbol}>
                    <div className="index-card-top"><span>{symbol}</span><small>{item?.source.includes("Naver") ? "NAVER" : "YAHOO"}</small></div>
                    <h3>{item?.label ?? "시세 연결 중"}</h3>
                    <strong>{formatNumber(item?.value)}</strong>
                    <div className="index-card-change"><b>{signed(item?.changeRate)}</b><i aria-hidden="true">{negative ? "↓" : "↑"}</i></div>
                    <div className="index-card-foot"><span>{item?.delay ?? "CONNECTING"}</span><time>{timeLabel(item?.timestamp)}</time><b>차트 ↗</b></div>
                  </Link>;
                })}
              </div>
            </section>
          ))}
        </div>

        <footer><span>MAD STOCK 2026</span><p>공개 시장 시세만 표시하며 개인 계좌·잔고·주문 정보는 요청하지 않습니다. 시세는 공급자와 거래소 정책에 따라 지연될 수 있습니다.</p><b>30 SEC REFRESH</b></footer>
      </main>
    </div>
  );
}
