const TRADING_VIEW_URL = "https://kr.tradingview.com/chart/?symbol=KRX%3AK2I1%21";

export function TradingViewNightFutures({ resolution = "5", compact = false }: { resolution?: string; compact?: boolean }) {
  const intervalLabel = resolution === "D" ? "일봉" : resolution === "W" ? "주봉" : resolution === "M" ? "월봉" : `${resolution}분봉`;

  return <div className={`night-futures-fallback ${compact ? "compact" : ""}`}>
    <div className="night-futures-grid" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
    <div className="night-futures-message">
      <span className="night-futures-kicker">KRX:K2I1! · LIVE ON TRADINGVIEW</span>
      <h3>코스피200 야간선물 원본 차트</h3>
      <p>TradingView 정책상 이 심볼은 외부 임베드에서 시세가 차단됩니다. 빈 차트 대신 TradingView 원본 실시간 화면으로 바로 연결합니다.</p>
      <div className="night-futures-status"><i />현재 선택 <b>{intervalLabel}</b><small>기본 5분봉</small></div>
      <a href={TRADING_VIEW_URL} rel="noopener noreferrer" target="_blank">원본 실시간 차트 열기 <b>↗</b></a>
      <small className="night-futures-help">원본 화면에서 1·5·10·30·60분봉과 일·주·월봉을 변경할 수 있습니다.</small>
    </div>
  </div>;
}
