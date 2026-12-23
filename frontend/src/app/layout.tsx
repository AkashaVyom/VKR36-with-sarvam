import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Telugu, Noto_Sans_Devanagari } from "next/font/google";
import { AppProviders } from "@/providers/AppProviders";
import "@/styles/globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });
const telugu = Noto_Sans_Telugu({ subsets: ["telugu"], weight: ["400", "500", "600"], variable: "--font-telugu" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600"], variable: "--font-devanagari" });

export const metadata: Metadata = {
  title: "VKR36 — Intelligence for Every Business | AkashaVyom Labs",
  description:
    "Multi-tenant Agentic AI-powered distribution management platform for pesticide, aquaculture, and Kirana/FMCG distributors.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${mono.variable} ${telugu.variable} ${devanagari.variable}`}
    >
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

