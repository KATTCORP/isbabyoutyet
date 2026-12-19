import { useHydrated } from "@tanstack/react-router";
import { Button } from "@workspace/ui/components/button";
import { ContrastIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { m } from "@/paraglide/messages";

/** Light, dark, or the device's: what `next-themes` keeps in `localStorage`. */
type ThemeChoice = "light" | "dark" | "system";

/** Each press moves one on: auto, light, dark, and back to auto. */
const nextChoice = {
  dark: "system",
  light: "dark",
  system: "light",
} as const satisfies Record<ThemeChoice, ThemeChoice>;

const choiceLabels = {
  dark: () => m.theme_dark(),
  light: () => m.theme_light(),
  system: () => m.theme_system(),
} as const satisfies Record<ThemeChoice, () => string>;

const choiceIcons = {
  dark: MoonIcon,
  light: SunIcon,
  system: ContrastIcon,
} as const satisfies Record<ThemeChoice, typeof SunIcon>;

/**
 * Light, dark or auto (the device's), as one icon button beside the
 * language one in the header: the sun, the moon, or a half-filled circle
 * for auto. `next-themes` keeps the pick and puts it on `<html>` (the
 * `ThemeProvider` in `routes/__root.tsx`). The server can't know it, so the
 * button shows auto until hydrated, then the visitor's pick.
 */
export function ThemeSwitcher() {
  const { setTheme, theme } = useTheme();
  const hydrated = useHydrated();
  const current: ThemeChoice =
    hydrated && (theme === "light" || theme === "dark") ? theme : "system";
  const next = nextChoice[current];
  const Icon = choiceIcons[current];
  const label = m.theme_switch_label({
    current: choiceLabels[current](),
    next: choiceLabels[next](),
  });

  return (
    <Button
      aria-label={label}
      className="size-10 touch-manipulation sm:size-9"
      data-theme-choice={current}
      onClick={() => {
        setTheme(next);
      }}
      size="icon-sm"
      title={label}
      type="button"
      variant="ghost"
    >
      <Icon
        aria-hidden="true"
        className="size-5 drop-shadow-[0_1px_6px_rgb(32_19_17/0.55)]"
        strokeWidth={1.75}
      />
    </Button>
  );
}
