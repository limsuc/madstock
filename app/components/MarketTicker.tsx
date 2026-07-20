"use client";

import Link from "next/link";

type TickerMarket = {
  symbol: string;
  label: string;
  value: number | null;
  changeRate: number | null;
};

function tickerValue(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value);
}

function tickerChange(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function TickerGroup({ markets, duplicate = false }: { markets: TickerMarket[]; duplicate?: boolean }) {
  return <div className="market-ticker-group" aria-hidden={duplicate || undefined}>
    {markets.map((market) => {
      const negative = (market.changeRate ?? 0) < 0;
      return <Link href={`/charts?market=${encodeURIComponent(market.symbol)}`} className={negative ? "negative" : "positive"} key={market.symbol} tabIndex={duplicate ? -1 : undefined}>
        <span>{market.label}</span><strong>{tickerValue(market.value)}</strong><em>{tickerChange(market.changeRate)}</em>
      </Link>;
    })}
  </div>;
}

export function MarketTicker({ markets = [] }: { markets?: TickerMarket[] }) {
  const visible = markets.filter((market) => market.value != null || market.changeRate != null);
  if (!visible.length) return <div className="market-ticker market-ticker-loading" role="status"><span>● LIVE MARKET MATRIX CONNECTING</span></div>;
  return <nav className="market-ticker" aria-label="실시간 주요 지수 흐름">
    <div className="market-ticker-track">
      <TickerGroup markets={visible} />
      <TickerGroup markets={visible} duplicate />
    </div>
  </nav>;
}
