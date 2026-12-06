"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export type ColorMode = "dark" | "light" | "system";

const STORAGE_KEY = "terra-color-mode";
const MODES: readonly ColorMode[] = ["dark", "light", "system"];

const ColorModeContext = createContext<{ mode: ColorMode; cycle: () => void } | null>(null);

export function useColorMode() {
  const value = useContext(ColorModeContext);
  if (!value) throw new Error("useColorMode must be used inside <Providers>.");
  return value;
}

/**
 * App-wide Astryx theme (neutral) and Next.js links for every Astryx link.
 * Dark is the default, matching the operator's existing setup; the choice is a
 * per-browser convenience kept in localStorage (wrapped: storage can throw).
 */
export function Providers({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ColorMode>("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && (MODES as readonly string[]).includes(saved)) setMode(saved as ColorMode);
    } catch {
      // Storage unavailable (private mode, blocked): keep the default.
    }
  }, []);

  const cycle = useCallback(() => {
    setMode((current) => {
      const next = MODES[(MODES.indexOf(current) + 1) % MODES.length] ?? "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Not persisted; the in-memory choice still applies.
      }
      return next;
    });
  }, []);

  const context = useMemo(() => ({ mode, cycle }), [mode, cycle]);

  return (
    <ColorModeContext.Provider value={context}>
      <Theme theme={neutralTheme} mode={mode}>
        <LinkProvider component={Link}>{children}</LinkProvider>
      </Theme>
    </ColorModeContext.Provider>
  );
}
