import MarketTerminal from "../MarketTerminal";

export default async function ChartsPage({ searchParams }: { searchParams: Promise<{ market?: string }> }) {
  const { market } = await searchParams;
  return <MarketTerminal initialMarket={market} />;
}
