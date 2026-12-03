import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
const base = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3210";
export const metadata: Metadata = { metadataBase: new URL(base), title: "Paddle Up", description: "Sit at an IPL auction table and bid against friends or bots. Real player lists, purses and rules from 2021 to 2026.", openGraph: { title: "Paddle Up", description: "Bid against friends or bots in real IPL auctions from 2021 to 2026.", type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "An IPL auction hall with a stage, a big screen and team tables" }] }, twitter: { card: "summary_large_image", images: ["/share.png"] } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#04170f" };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
