import "./layers.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { AppFrame } from "@/components/shell/AppFrame";
import { Providers } from "@/components/shell/Providers";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";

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
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#141414" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ServiceWorkerRegister />
        <Providers>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  );
}
