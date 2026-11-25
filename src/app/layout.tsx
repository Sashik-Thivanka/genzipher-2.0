import type { Metadata, Viewport } from "next";
import {
  Cinzel,
  Geist,
  Geist_Mono,
  Noto_Sans_Egyptian_Hieroglyphs,
} from "next/font/google";
import { site } from "@/content/site";
import "./globals.css";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
const hieroglyphs = Noto_Sans_Egyptian_Hieroglyphs({
  variable: "--font-hieroglyphs",
  subsets: ["egyptian-hieroglyphs"],
  weight: "400",
});

export const metadata: Metadata = {
  title: `${site.event.name} — ${site.event.tagline}`,
  description: site.event.description,
  openGraph: {
    title: site.event.name,
    description: site.event.description,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#050c1f",
  colorScheme: "dark",
};

/*
 * Runs before first paint: opt into motion styles only when the visitor
 * allows motion, so reduced-motion and no-JS visitors never see hidden text.
 */
const motionOptIn = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('js-motion')}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${geistSans.variable} ${geistMono.variable} ${hieroglyphs.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionOptIn }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
