import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/orbitron";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { Sidebar, MobileNav } from "@/components/shell/Sidebar";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { TerrainBackdrop } from "@/components/shell/TerrainBackdrop";

const appUrl = process.env.APP_URL ?? "https://land-forge.com";

// Every screen reads the live parcel database; never bake a build-time snapshot.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Terra Agent · Land Sourcing OS",
    template: "%s · Terra Agent",
  },
  description:
    "Internal operating system for Shadow Solutions, an independent Central Pennsylvania land sourcing company. 22 agents, a parcel-level pipeline, evidence labels and human approval gates.",
  applicationName: "Terra Agent",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Terra Agent", statusBarStyle: "black-translucent" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0A1622",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ServiceWorkerRegister />
        <TerrainBackdrop />
        <div className="relative z-10 lg:grid lg:min-h-screen lg:grid-cols-[236px_1fr]">
          <Sidebar />
          <div className="flex min-h-screen min-w-0 flex-col">
            <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
              <div className="flex items-center justify-between gap-4 px-5 py-3 lg:px-10">
                <div className="flex items-baseline gap-3">
                  <span className="eyebrow hidden sm:inline">Central Pennsylvania</span>
                  <span className="hidden text-xs text-ink-faint sm:inline">Working assumption — not a confirmed Mission Land footprint</span>
                  <span className="whitespace-nowrap font-display text-lg text-ink lg:hidden">Terra Agent</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-ochre-300 bg-ochre-50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-ochre-700">
                    <span className="sm:hidden">Sample · contact blocked</span>
                    <span className="hidden sm:inline">Sample records contact-blocked</span>
                  </span>
                </div>
              </div>
              <MobileNav />
            </header>
            <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-8 lg:px-10 lg:py-10">{children}</main>
            <footer className="border-t border-line px-5 py-5 text-xs text-ink-faint lg:px-10">
              Shadow Solutions is an independent land sourcing company and is never presented as Mission Land Company. Every external action requires J. Barlek&apos;s approval of the exact action.
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
