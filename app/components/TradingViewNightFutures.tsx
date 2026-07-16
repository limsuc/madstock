"use client";

import { useEffect, useRef } from "react";

export function TradingViewNightFutures({ resolution = "5", compact = false }: { resolution?: string; compact?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    widget.style.height = "100%";
    widget.style.width = "100%";
    container.appendChild(widget);

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: "KRX:K2I1!",
      interval: resolution,
      timezone: "Asia/Seoul",
      theme: "dark",
      backgroundColor: "#020704",
      gridColor: "rgba(57, 255, 120, 0.09)",
      style: "1",
      locale: "kr",
      hide_top_toolbar: compact,
      hide_side_toolbar: true,
      hide_legend: false,
      hide_volume: false,
      allow_symbol_change: false,
      save_image: false,
      withdateranges: !compact,
      calendar: false,
      support_host: "https://www.tradingview.com",
    });
    container.appendChild(script);

    return () => { container.replaceChildren(); };
  }, [compact, resolution]);

  return <div className="tradingview-widget-container mad-tradingview">
    <div className="tradingview-widget-host" ref={containerRef} />
    <div className="tradingview-widget-copyright"><a href="https://kr.tradingview.com/chart/?symbol=KRX%3AK2I1%21" rel="noopener nofollow" target="_blank">K2I1! 차트</a><span> by TradingView</span></div>
  </div>;
}
