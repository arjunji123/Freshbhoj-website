import "./globals.css";
import { Figtree, Bricolage_Grotesque, Instrument_Serif, Tiro_Devanagari_Hindi, Hind, Paytone_One, Mochiy_Pop_One, Poppins, Barlow_Condensed } from "next/font/google";
import { SplashScreen } from "./Components";
import LazyBhoju from "./Components/LazyBhoju";
import { CustomerAuthProvider } from "../lib/CustomerAuthProvider";
export { metadata } from "./metadata";

const paytone = Paytone_One({ subsets: ["latin"], weight: "400", variable: "--font-paytone", display: "swap", preload: false });
const mochiy = Mochiy_Pop_One({ subsets: ["latin"], weight: "400", variable: "--font-mochiy", display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: "800", variable: "--font-poppins", display: "swap", preload: false });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: "800", style: "italic", variable: "--font-barlow", display: "swap", preload: false });
const jakarta = Figtree({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });

// Devanagari: Tiro for display accents (pairs with Instrument Serif italic), Hind as the readable body fallback for Hindi text
const deva = Tiro_Devanagari_Hindi({ subsets: ["devanagari", "latin"], weight: "400", style: ["normal", "italic"], variable: "--font-deva", display: "swap", preload: false });
const hind = Hind({ subsets: ["devanagari", "latin"], weight: ["500", "600", "700"], variable: "--font-hind", display: "swap", preload: false });

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${bricolage.variable} ${instrument.variable} ${deva.variable} ${hind.variable} ${paytone.variable} ${mochiy.variable} ${poppins.variable} ${barlow.variable}`}>
      <head>
        {/* Returning visitors never see the splash: hide it before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("fb_splash_seen"))document.documentElement.setAttribute("data-no-splash","")}catch(e){}` }} />
        <style dangerouslySetInnerHTML={{ __html: `[data-no-splash] [data-fb-splash]{display:none!important}` }} />
      </head>
      <body className="font-sans antialiased">

        {/* ✅ Schema Markup */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "FreshBhoj",
              url: "https://freshbhoj.com",
            }),
          }}
        />

        <SplashScreen />
        <CustomerAuthProvider>{children}</CustomerAuthProvider>
        <LazyBhoju />
      </body>
    </html>
  );
}