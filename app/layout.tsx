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
    title: "DUALIST — 국내외 이중상장 괴리율 터미널",
    description: "KOSPI 원주와 해외 ADR·GDR의 가격 괴리, 환산가, 비교 차트를 한 화면에서 확인하는 글로벌 상장 페어 터미널.",
    openGraph: {
      title: "DUALIST — 같은 기업, 다른 시장.",
      description: "KOSPI 원주와 해외 ADR·GDR의 가격 차이를 한눈에 읽는 터미널.",
      type: "website",
      images: [{ url: new URL("/og.png", metadataBase).toString(), width: 1792, height: 921, alt: "DUALIST 국내외 상장 페어 가격 괴리 터미널" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "DUALIST — 같은 기업, 다른 시장.",
      description: "KOSPI 원주와 해외 ADR·GDR의 가격 차이를 한눈에 읽는 터미널.",
      images: [new URL("/og.png", metadataBase).toString()],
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
