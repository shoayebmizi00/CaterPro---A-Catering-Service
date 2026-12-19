import type { Metadata } from "next";
import {
  DM_Sans,
  DM_Serif_Display,
  Geist_Mono,
  Noto_Sans_Bengali,
} from "next/font/google";
import type { ReactNode } from "react";
import { publicSiteUrl } from "@/lib/site-config";
import { Providers } from "./providers";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-noto-bengali",
  subsets: ["bengali", "latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: publicSiteUrl ? new URL(publicSiteUrl) : undefined,
  title: {
    default: "CaterPro | Gather beautifully",
    template: "%s | CaterPro",
  },
  description:
    "Thoughtful catering for gatherings worth remembering. Discover a more considered way to plan your next event.",
  openGraph: {
    type: "website",
    title: "CaterPro | Gather beautifully",
    description:
      "Thoughtful catering for gatherings worth remembering. Discover a more considered way to plan your next event.",
    images: [
      {
        url: "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1200&h=630&q=85",
        alt: "A beautifully set table ready for a gathering",
      },
    ],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${dmSerif.variable} ${notoBengali.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main-content"
          className="bg-background text-foreground shadow-lifted focus:ring-ring sr-only rounded-xl px-4 py-3 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:ring-3 focus:outline-none"
        >
          Skip to main content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
