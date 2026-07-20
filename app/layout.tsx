import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const metadataBase = new URL(`${protocol}://${host}`);

  return {
    metadataBase,
    title: "MAD STOCK — 실시간 글로벌 주식·ADR 괴리율 터미널",
    description: "국내·미국 주식, KOSPI·KOSDAQ, 환율·원유·주간선물과 외부 야간선물 링크, ADR 괴리율을 확인하는 실시간 시장 터미널.",
    openGraph: {
      title: "MAD STOCK — 같은 기업, 다른 시장.",
      description: "국내·미국 주식과 ADR 괴리율, 주요 시장 지표를 한눈에 읽는 실시간 터미널.",
      type: "website",
      images: [{ url: new URL("/og-v2.png", metadataBase).toString(), width: 1792, height: 921, alt: "MAD STOCK 실시간 글로벌 주식 및 ADR 가격 괴리 터미널" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "MAD STOCK — 같은 기업, 다른 시장.",
      description: "국내·미국 주식과 ADR 괴리율, 주요 시장 지표를 한눈에 읽는 실시간 터미널.",
      images: [new URL("/og-v2.png", metadataBase).toString()],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
