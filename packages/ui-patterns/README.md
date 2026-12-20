# UI patterns

The repo's own React UI, shared by the web apps: headless patterns, where
the app renders the UI and the pattern owns the state and wiring behind it,
and components built on the vanilla shadcn ones in
[`@workspace/ui`](../ui/README.md). Anything that isn't vanilla shadcn goes
here, not in `@workspace/ui`. No root export: import a pattern by its subpath.

| Export                                  | What                                                                                                                                                                                                                                                                              | Docs                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `@workspace/ui-patterns/ask`            | `await` a yes/no modal: `const yes = await ask()` from a render prop                                                                                                                                                                                                              | [`src/ask/`](src/ask/README.md)                       |
| `@workspace/ui-patterns/system-browser` | A link's `onClick` that leaves Instagram's (and other apps') in-app browser for the system browser                                                                                                                                                                                | [`src/system-browser/`](src/system-browser/README.md) |
| `@workspace/ui-patterns/mode-toggle`    | `ModeToggle`: the light / dark / system menu under a sun/moon button                                                                                                                                                                                                              | [`src/mode-toggle/`](src/mode-toggle/README.md)       |
| `@workspace/ui-patterns/overlays`       | shadcn's `DialogContent` / `AlertDialogContent` with backdrops that render when nested, translated close labels, `PopoverClose`                                                                                                                                                   | [`src/overlays/`](src/overlays/README.md)             |
| `@workspace/ui-patterns/form`           | React Hook Form + Standard Schema: `useStandardForm` (with `unsaved`: lose, prompt or a draft, in a cookie or `sessionStorage`), `Form`, `SubmitButton`, the app-root `FormProvider` (leave prompt, submit errors, draft cookies), `useFormGuard` + `FormGuardScope` for overlays | [`src/form/`](src/form/README.md)                     |
| `@workspace/ui-patterns/session`        | A `sessionStorage`-shaped store in cookies, read on the server too (Start's `createIsomorphicFn`)                                                                                                                                                                                 | [`src/session/`](src/session/README.md)               |

**Adding a pattern:** put it in `src/<name>/` with its tests and a `README.md`
(plus an `AGENTS.md` symlink), and export it as `./<name>` in `package.json`.

**Styles:** Tailwind finds the classes used here through the `@source` in
[`packages/ui/src/styles/globals.css`](../ui/src/styles/globals.css).

**Lint:** patterns may use `useState` / `useEffect` only as audited seams,
listed in the `ui-patterns` overrides in [`.oxlintrc.json`](../../.oxlintrc.json).
