"use client";

import {
  Building2,
  Calculator,
  Database,
  Eye,
  Gauge,
  Map,
  MessageSquare,
  Monitor,
  Moon,
  ScrollText,
  Stamp,
  Sun,
  Upload,
  Users,
  Waypoints,
  Waves,
} from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { isPublicPath } from "@/features/visitors/visitors.rules";
import { useColorMode } from "./Providers";

const SECTIONS = [
  {
    title: "Operate",
    items: [
      { href: "/", label: "Command", icon: Gauge },
      { href: "/pipeline", label: "Pipeline", icon: Waypoints },
      { href: "/messages", label: "Messages", icon: MessageSquare },
      { href: "/underwriting", label: "Underwriting", icon: Calculator },
      { href: "/approvals", label: "Approvals", icon: Stamp },
    ],
  },
  {
    title: "Company",
    items: [
      { href: "/office", label: "Office", icon: Building2 },
      { href: "/office/susquehanna", label: "Susquehanna site", icon: Waves },
      { href: "/agents", label: "Agents", icon: Users },
      { href: "/markets", label: "Markets", icon: Map },
      { href: "/sources", label: "Sources", icon: Database },
    ],
  },
  {
    title: "Records",
    items: [
      { href: "/intake", label: "Intake", icon: Upload },
      { href: "/visitors", label: "Visitors", icon: Eye },
      { href: "/audit", label: "Audit log", icon: ScrollText },
    ],
  },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const MODE_META = {
  dark: { icon: Moon, next: "light" },
  light: { icon: Sun, next: "system" },
  system: { icon: Monitor, next: "dark" },
} as const;

function ColorModeButton() {
  const { mode, cycle } = useColorMode();
  const meta = MODE_META[mode];
  return (
    <IconButton
      label={`Colour mode: ${mode}. Switch to ${meta.next}`}
      tooltip={`Colour mode: ${mode}`}
      variant="ghost"
      size="sm"
      icon={<Icon icon={meta.icon} />}
      onClick={cycle}
    />
  );
}

/**
 * The persistent Astryx frame: SideNav for the 11 destinations (the AppShell
 * turns it into a drawer on phones), TopNav for context and the colour-mode
 * switch. Every page renders inside the AppShell's <main>.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Public visitor pages get a bare frame: no app navigation, no owner context.
  if (isPublicPath(pathname)) {
    return (
      <AppShell
        topNav={<TopNav label="Shadow Solutions" startContent={<Text weight="semibold">Shadow Solutions</Text>} endContent={<ColorModeButton />} />}
        contentPadding={6}
        variant="elevated"
        mobileNav={false}
      >
        {children}
      </AppShell>
    );
  }

  const sideNav = (
    <SideNav
      header={
        <SideNavHeading
          heading="Terra Agent"
          superheading="Shadow Solutions"
          subheading="22 agents · approval gates"
          headingHref="/"
          icon={<Image src="/brand/logo.png" alt="" width={28} height={28} unoptimized />}
        />
      }
      footer={
        <VStack gap={2} padding={3}>
          <Text type="supporting" color="secondary">
            No contact, price, signature, spend or publication without J. Barlek approving the exact action.
          </Text>
          <InstallPrompt />
        </VStack>
      }
    >
      {SECTIONS.map((section) => (
        <SideNavSection key={section.title} title={section.title}>
          {section.items.map((item) => (
            <SideNavItem
              key={item.href}
              label={item.label}
              href={item.href}
              icon={item.icon}
              isSelected={isActive(pathname, item.href)}
            />
          ))}
        </SideNavSection>
      ))}
    </SideNav>
  );

  const topNav = (
    <TopNav
      label="Context"
      startContent={
        <Text type="supporting" color="secondary">
          Central Pennsylvania · working assumption, not a confirmed client footprint
        </Text>
      }
      endContent={
        <HStack gap={2} vAlign="center">
          <Badge variant="warning" label="Sample records contact-blocked" />
          <ColorModeButton />
        </HStack>
      }
    />
  );

  return (
    <AppShell topNav={topNav} sideNav={sideNav} contentPadding={6} variant="elevated">
      {children}
      <VStack paddingBlockStart={8}>
        <Text type="supporting" color="secondary">
          Shadow Solutions is an independent land sourcing company and is never presented as another company. Every external
          action requires J. Barlek&apos;s approval of the exact action.
        </Text>
      </VStack>
    </AppShell>
  );
}
