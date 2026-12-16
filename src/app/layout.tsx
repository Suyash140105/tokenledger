import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import { getPublicEnv } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-jetbrains",
  display: "swap",
});

const publicEnv = getPublicEnv();

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "TokenLedger by Meterline — Deterministic LLM Cost Optimizer",
    template: "%s | TokenLedger",
  },
  description:
    "Audit multi-line LLM API workloads across six providers. Calculate deterministic savings from model downgrades, prompt caching, batch pricing, and smart routing.",
  openGraph: {
    title: "TokenLedger by Meterline — Deterministic LLM Cost Optimizer",
    description:
      "Stop paying frontier prices for routine LLM calls. Audit workloads across six providers with zero login required.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
