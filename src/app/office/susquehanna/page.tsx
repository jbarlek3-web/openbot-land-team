import { PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Susquehanna office site" };

/**
 * Owner-gated Armory walkthrough of the Susquehanna office site
 * (39.989192, -76.463430). The game build is decoded from
 * susquehanna-assets/ into public/susquehanna/ at build time
 * (scripts/decode-susquehanna.mjs) and served same-origin, so the
 * proxy owner gate covers the page and every game asset.
 */
export default function SusquehannaOfficePage() {
  return (
    <>
      <PageHeader
        eyebrow="Company"
        title="Susquehanna office site"
        description="Walkable Armory build of the glass office on real OpenTopography terrain overlooking the Susquehanna River, with the 22 Land Development agents inside. Click the view for mouse look; WASD moves, Shift runs, F toggles fly, E/Space rises, Q descends, and keys 1-4 jump to the river overlook, plaza, agent office and roof."
      />
      <iframe
        src="/susquehanna/index.html"
        title="Susquehanna office site walkthrough"
        className="aspect-video w-full rounded-xl border-0 bg-black"
        allow="pointer-lock; fullscreen"
        allowFullScreen
      />
    </>
  );
}
