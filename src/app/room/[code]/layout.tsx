import type { Metadata } from "next";
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = (await params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5); const title = `Join my IPL auction, room ${code}`; const description = "Pick a team, raise your paddle, build a squad. Opens in the browser, nothing to install.";
  return { title, description, openGraph: { title, description, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "An IPL auction hall with a stage, a big screen and team tables" }] }, twitter: { card: "summary_large_image", title, description, images: ["/share.png"] } };
}
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
