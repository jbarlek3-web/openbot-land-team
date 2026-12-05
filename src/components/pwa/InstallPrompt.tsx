"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Shows an install button when the browser offers the PWA install prompt. */
export function InstallPrompt() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (candidate: Event) => {
      candidate.preventDefault();
      setEvent(candidate as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!event) return null;

  return (
    <button
      type="button"
      className="w-full rounded-md border border-forest-700 px-3 py-2 text-left text-[11px] font-medium text-forest-100 hover:bg-forest-900"
      onClick={async () => {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === "accepted") setEvent(null);
      }}
    >
      Install Terra Agent on this device
    </button>
  );
}
