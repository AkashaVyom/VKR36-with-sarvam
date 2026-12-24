import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppProviders } from "@/providers/AppProviders";
import { THEME_STORAGE_KEY } from "@/config/theme";
import "@/styles/globals.css";

// The font files live in the project, so a build never waits for Google's font server.
const inter = localFont({
  src: "../fonts/inter.woff2",
  weight: "100 900",
  variable: "--font-inter",
  adjustFontFallback: false,
});
const interExt = localFont({
  src: "../fonts/inter-ext.woff2",
  weight: "100 900",
  variable: "--font-inter-ext",
  adjustFontFallback: false,
  preload: false,
  // The rupee sign and accented letters.
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0" }],
});
const display = localFont({
  src: "../fonts/space-grotesk.woff2",
  weight: "300 700",
  variable: "--font-display",
  adjustFontFallback: false,
});
const mono = localFont({
  src: "../fonts/jetbrains-mono.woff2",
  weight: "100 800",
  variable: "--font-mono",
  adjustFontFallback: false,
  preload: false,
});
const telugu = localFont({
  src: "../fonts/noto-telugu.woff2",
  weight: "100 900",
  variable: "--font-telugu",
  declarations: [{ prop: "unicode-range", value: "U+0951-0952, U+0964-0965, U+0C00-0C7F, U+200C-200D, U+25CC" }],
  adjustFontFallback: false,
  preload: false,
});
const devanagari = localFont({
  src: "../fonts/noto-devanagari.woff2",
  weight: "100 900",
  variable: "--font-devanagari",
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+200C-200D, U+25CC, U+A8E0-A8FF" }],
  adjustFontFallback: false,
  preload: false,
});

export const metadata: Metadata = {
  title: "VKR36 — Intelligence for Every Business | AkashaVyom Labs",
  description:
    "Stock, batches, bills, customer dues and an AI agent for pesticide, aqua feed and kirana distributors. By AkashaVyom Labs.",
};
export const viewport: Viewport = { themeColor: "#050a18" };

// Sets the saved theme before the first paint, so a dark page never flashes white.
const themeScript = `try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={[inter, interExt, display, mono, telugu, devanagari].map((f) => f.variable).join(" ")}
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
