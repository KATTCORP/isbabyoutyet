# mode-toggle

`@workspace/ui-patterns/mode-toggle`, part of [`ui-patterns`](../../README.md).

`ModeToggle` is a sun/moon icon button that opens a menu of Light, Dark and
System, with the current choice checked. It reads and sets the theme through
`next-themes`, so the app wraps it in a `<ThemeProvider>`. It started as the
example in shadcn's dark-mode guide (not a registry component).

```tsx
<ModeToggle />
<ModeToggle
  className="size-11"
  labels={{ toggle: m.theme_menu_label(), light: m.theme_light(), dark: m.theme_dark(), system: m.theme_system() }}
/>
```

- `labels` gives the trigger's name (also its tooltip) and the three choices in
  the page's language. Without it they are in English.
- The icon follows the theme in CSS, so it is right before hydration: `dark:`
  for apps that put `.dark` on `<html>`, `in-data-[theme=dark]:` for those that
  use `attribute="data-theme"` (Strong by Sofie).

## Source files

- `mode-toggle.tsx`: `ModeToggle` and its `ModeToggleLabels`
