import type { Metadata } from "next";
import { OfficeViewer } from "@/components/office/OfficeViewer";

export const metadata: Metadata = { title: "Office" };

export default function OfficePage() {
  return (
    <div className="space-y-5">
      <div>
        <div className="eyebrow">Shadow Solutions</div>
        <h1 className="mt-1 font-display text-3xl text-ink">AI Agent Land Development Office</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-faint">
          The 22-agent land team at work. Robots type at their desks, meet in the
          conference rooms, and walk the aisles. Tap a robot to select it.
        </p>
      </div>
      <OfficeViewer />
    </div>
  );
}
