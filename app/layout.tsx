import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource-variable/gabarito/wght.css";
import "@fontsource-variable/literata/wght.css";
import "./globals.css";
import { LIGHT_BOOT } from "@/lib/light-boot";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://dwell-together.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Dwell — Pray and read the Bible together",
  description: "Small, invite-only rooms to pray for each other, read the Bible verse by verse and talk by voice, as your own character.",
  applicationName: "Dwell",
  appleWebApp: { capable: true, title: "Dwell", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }] },
  openGraph: { title: "Dwell", description: "Pray and read the Bible together, in small invite-only rooms.", images: ["/icons/og.png"] },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#F3E0CF", viewportFit: "cover" };

/** In production, the service worker that shows notifications and lets the installed app open quickly. */
const BOOT = process.env.NODE_ENV === "production"
  ? `if("serviceWorker" in navigator)window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})});`
  : "";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LIGHT_BOOT }} />{BOOT && <script dangerouslySetInnerHTML={{ __html: BOOT }} />}</head>
      <body>{children}</body>
    </html>
  );
}
