import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const metadataBase = new URL(`${protocol}://${host}`);

  return {
    metadataBase,
    title: "MAD STOCK — 실시간 글로벌 주식·ADR 괴리율 터미널",
    description: "국내·미국 주식, KOSPI·KOSDAQ, 환율·원유·야간선물과 ADR 괴리율을 분봉·일봉·주봉·월봉으로 확인하는 실시간 시장 터미널.",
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
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
