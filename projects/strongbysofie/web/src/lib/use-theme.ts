import { useSyncExternalStore } from "react";

/**
 * Light, dark, or whatever the device is set to: the visitor's pick from the
 * footer (`ThemeSwitcher`). A seam over two things outside React: the
 * `theme` cookie that keeps the pick, and `<html data-theme>`, which
 * `styles/app.css` reads (the `theme-dark:` variant).
 *
 * "System" is no cookie and no attribute, so the page follows
 * `prefers-color-scheme` in CSS alone, live. A pick is written to both; on
 * the next page load {@link THEME_SCRIPT}, inline in `<head>`, copies the
 * cookie onto `<html>` before the first paint. The server never reads the
 * cookie: the HTML is the same for every theme, so the CDN keeps sharing one
 * copy per locale (see the README's Caching).
 */
export const THEME_CHOICES = ["light", "dark", "system"] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

const COOKIE = "theme";

/**
 * Runs in `<head>` before the page paints: `light` or `dark` from the cookie
 * onto `<html data-theme>`; anything else leaves it to the media query.
 */
export const THEME_SCRIPT = `try{var t=/(?:^|;\\s*)${COOKIE}=(light|dark)(?:;|$)/.exec(document.cookie);if(t)document.documentElement.dataset.theme=t[1]}catch(e){}`;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readChoice(): ThemeChoice {
  const theme = document.documentElement.dataset["theme"];
  return theme === "light" || theme === "dark" ? theme : "system";
}

/** The pick the page shows now; `system` in the server render (and the hydration that matches it). */
export function useThemeChoice() {
  return useSyncExternalStore(subscribe, readChoice, () => "system" as const);
}

/** A year: long enough that a visitor never picks twice. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Shows `choice` at once and keeps it for the next visit; `system` forgets the pick. */
export function setThemeChoice(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") {
    delete root.dataset["theme"];
    document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  } else {
    root.dataset["theme"] = choice;
    document.cookie = `${COOKIE}=${choice}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax`;
  }
  for (const listener of listeners) {
    listener();
  }
}
