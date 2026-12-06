import {
  Calculator,
  Database,
  Gauge,
  Map,
  Building2,
  MessageSquare,
  ScrollText,
  Stamp,
  Upload,
  Users,
  Waypoints,
} from "lucide-react";
import Image from "next/image";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { NavLink } from "./NavLink";

const SECTIONS = [
  {
    label: "Operate",
    items: [
      { href: "/", label: "Command", icon: Gauge },
      { href: "/pipeline", label: "Pipeline", icon: Waypoints },
      { href: "/messages", label: "Messages", icon: MessageSquare },
      { href: "/underwriting", label: "Underwriting", icon: Calculator },
      { href: "/approvals", label: "Approvals", icon: Stamp },
    ],
  },
  {
    label: "Company",
    items: [
      { href: "/office", label: "Office", icon: Building2 },
      { href: "/agents", label: "Agents", icon: Users },
      { href: "/markets", label: "Markets", icon: Map },
      { href: "/sources", label: "Sources", icon: Database },
    ],
  },
  {
    label: "Records",
    items: [
      { href: "/intake", label: "Intake", icon: Upload },
      { href: "/audit", label: "Audit log", icon: ScrollText },
    ],
  },
];

export function Sidebar() {
  return (
    <aside className="hidden border-r border-line bg-forest-950 text-ink lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
      <div className="border-b border-forest-800 px-5 py-6">
        <div className="flex items-center gap-3">
          <Image
            src="/brand/logo.png"
            alt=""
            width={44}
            height={44}
            className="size-11 shrink-0 rounded-md border border-forest-800 object-contain"
            priority
          />
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-ochre-300">Shadow Solutions</div>
            <div className="mt-1 font-display text-[20px] leading-tight text-ink">Terra Agent</div>
          </div>
        </div>
        <div className="mt-2 text-[11px] leading-4 text-forest-300">22 agents · parcel-level pipeline · approval gates</div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {SECTIONS.map((section) => (
          <div key={section.label}>
            <div className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-forest-400">
              {section.label}
            </div>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.href}>
                  <NavLink href={item.href} label={item.label} icon={<item.icon className="size-4" strokeWidth={1.75} />} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-forest-800 px-5 py-4 text-[11px] leading-5 text-forest-300">
        <div className="font-mono uppercase tracking-wider text-forest-400">Operating rule</div>
        No contact, price, signature, spend or publication without J. Barlek approving the exact action.
        <div className="mt-3">
          <InstallPrompt />
        </div>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const items = SECTIONS.flatMap((section) => section.items);
  return (
    <nav className="overflow-x-auto border-t border-line px-3 py-2 lg:hidden">
      <ul className="flex gap-1">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <NavLink href={item.href} label={item.label} icon={<item.icon className="size-3.5" strokeWidth={1.75} />} compact />
          </li>
        ))}
      </ul>
    </nav>
  );
}
