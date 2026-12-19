import { cn } from "@workspace/ui/lib/utils";

import { CAPS } from "@/components/site-ui";
import { THEME_CHOICES, setThemeChoice, useThemeChoice } from "@/lib/use-theme";
import type { ThemeChoice } from "@/lib/use-theme";
import { m } from "@/paraglide/messages";

const choiceLabels = {
  dark: () => m.theme_dark(),
  light: () => m.theme_light(),
  system: () => m.theme_system(),
} as const satisfies Record<ThemeChoice, () => string>;

/**
 * Light, dark or auto (the device's), as three tabs in a row: the picked one
 * blush, like the things you press. Radio buttons, so arrow keys move the
 * pick. See `lib/use-theme.ts` for where the pick is kept.
 */
export function ThemeSwitcher() {
  const current = useThemeChoice();

  return (
    <fieldset className="flex items-center gap-3">
      <legend className={cn(CAPS, "float-left text-muted-foreground")}>{m.theme_label()}</legend>
      <div className="flex border-[1.5px] border-current">
        {THEME_CHOICES.map((choice) => (
          <label
            className={cn(
              CAPS,
              "flex min-h-11 cursor-pointer touch-manipulation items-center px-3 font-semibold select-none [-webkit-tap-highlight-color:transparent] has-checked:bg-blush has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring hover:bg-muted has-checked:hover:bg-blush [&+&]:border-l-[1.5px] [&+&]:border-current",
            )}
            key={choice}
          >
            <input
              checked={current === choice}
              className="sr-only"
              name="theme"
              onChange={() => {
                setThemeChoice(choice);
              }}
              type="radio"
              value={choice}
            />
            {choiceLabels[choice]()}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
