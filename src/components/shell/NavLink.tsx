"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function NavLink({
  href,
  label,
  icon,
  compact = false,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  compact?: boolean;
}) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-md text-[13px] transition-colors",
        compact ? "border border-line px-2.5 py-1.5" : "px-2.5 py-2",
        active
          ? compact
            ? "border-forest-700 bg-forest-800 text-paper"
            : "bg-forest-800 text-paper"
          : compact
            ? "border-line bg-white/50 text-ink-soft hover:bg-white"
            : "text-forest-200 hover:bg-forest-900 hover:text-paper",
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
