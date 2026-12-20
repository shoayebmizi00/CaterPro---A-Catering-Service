"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      disabled={!mounted || !resolvedTheme}
      aria-label="Toggle light and dark theme"
      title={mounted ? `Switch to ${nextTheme} mode` : "Toggle color theme"}
      onClick={() => setTheme(nextTheme)}
    >
      <Sun aria-hidden="true" size={17} />
    </Button>
  );
}
