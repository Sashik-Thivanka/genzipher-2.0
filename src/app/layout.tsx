import type { Metadata, Viewport } from "next";
import { Cabin, Cagliostro, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { site } from "@/content/site";
import { PRELOADER_CAP_MS } from "@/lib/loading";
import "./globals.css";

/** Display, headings and scores: Cagliostro, a sans with flared, chiselled strokes. */
const cagliostro = Cagliostro({ variable: "--font-cagliostro", subsets: ["latin"], weight: "400" });
/** Body, labels and the italic accent word in headlines (Cabin, a variable font). */
const cabin = Cabin({ variable: "--font-cabin", subsets: ["latin"], style: ["normal", "italic"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
/** Noto Sans Egyptian Hieroglyphs (OFL), cut down to the signs the site uses: `bun run fonts`. */
const hieroglyphs = localFont({
  src: "../fonts/hieroglyphs-subset.woff2",
  variable: "--font-hieroglyphs",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  // Share images need absolute URLs. Vercel supplies the address itself; elsewhere set SITE_URL.
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title: `${site.event.name} · ${site.event.tagline}`,
  description: site.event.description,
  openGraph: {
    title: site.event.name,
    description: site.event.description,
    type: "website",
  },
  // The share image itself is src/app/opengraph-image.jpg (and twitter-image.jpg), a frame of the hero.
  twitter: {
    card: "summary_large_image",
    title: site.event.name,
    description: site.event.description,
  },
};

export const viewport: Viewport = {
  themeColor: "#1c1411",
  colorScheme: "dark",
};

/*
 * Runs before first paint: mark that JS runs, so the preloader shows (only
 * then, and only for what is left of its cap: PRELOADER_CAP_MS from
 * navigation start). No-JS visitors go straight to the page.
 *
 * First it drops whitespace-only text from <head>. Hosts inject markup there:
 * Netlify adds a comment plus a newline on *.netlify.app. React tolerates the
 * comment, but the stray text node fails hydration (#418), and the client
 * re-render that follows resets <html>, taking the .js class (and with it the
 * preloader) away.
 */
const jsOptIn = `for(var n=document.head.firstChild,x;n;n=x){x=n.nextSibling;if(n.nodeType===3&&!n.data.trim())n.remove()}var d=document.documentElement,l=${PRELOADER_CAP_MS}-performance.now();d.classList.add('js');if(l<1000)d.classList.add('js-late');d.style.setProperty('--preloader-left',Math.max(0,l)+'ms')`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${cagliostro.variable} ${cabin.variable} ${geistMono.variable} ${hieroglyphs.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsOptIn }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
