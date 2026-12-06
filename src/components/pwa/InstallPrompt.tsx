"use client";

import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";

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
    <Button
      label="Install Terra Agent on this device"
      size="sm"
      width="100%"
      clickAction={async () => {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === "accepted") setEvent(null);
      }}
    />
  );
}
