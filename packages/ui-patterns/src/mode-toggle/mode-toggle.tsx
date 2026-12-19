import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";

/** The toggle's words: the trigger's name (and tooltip) and the three choices. */
export type ModeToggleLabels = {
  dark: string;
  light: string;
  system: string;
  toggle: string;
};

const ENGLISH = {
  dark: "Dark",
  light: "Light",
  system: "System",
  toggle: "Toggle theme",
} as const satisfies ModeToggleLabels;

/**
 * Light, dark or system, as a menu under a sun/moon icon button; the
 * current choice is the checked radio item. The icon follows the theme in
 * CSS, so it is right before hydration: `dark:` for apps that put `.dark`
 * on `<html>`, `in-data-[theme=dark]:` for those that use
 * `attribute="data-theme"` (Strong by Sofie).
 */
export function ModeToggle(props: { className?: string; labels?: ModeToggleLabels }) {
  const { setTheme, theme } = useTheme();
  const labels = props.labels ?? ENGLISH;

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button className={props.className} size="icon" variant="ghost" />}
            />
          }
        >
          <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all in-data-[theme=dark]:scale-0 in-data-[theme=dark]:-rotate-90 dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all in-data-[theme=dark]:scale-100 in-data-[theme=dark]:rotate-0 dark:scale-100 dark:rotate-0" />
          <span className="sr-only">{labels.toggle}</span>
        </TooltipTrigger>
        <TooltipContent>{labels.toggle}</TooltipContent>
      </Tooltip>
      {/* As wide as its longest label, not the icon button it opens from. */}
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuRadioGroup
          onValueChange={(value: string) => {
            setTheme(value);
          }}
          value={theme}
        >
          <DropdownMenuRadioItem closeOnClick value="light">
            <Sun />
            {labels.light}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem closeOnClick value="dark">
            <Moon />
            {labels.dark}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem closeOnClick value="system">
            <Monitor />
            {labels.system}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
