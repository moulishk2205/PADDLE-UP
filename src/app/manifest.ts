import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Paddle Up", short_name: "Paddle Up", description: "Play IPL auctions with friends or bots.", start_url: "/", display: "standalone", background_color: "#04170f", theme_color: "#04170f", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
