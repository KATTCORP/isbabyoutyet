# UI patterns

Headless React patterns shared by the web apps. The app renders the UI; each
pattern owns the state and wiring behind it. `form` is the exception: it
renders `@workspace/ui` components. No root export: import a pattern
by its subpath.

| Export                              | What                                                                                         | Docs                                          |
| ----------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `@workspace/ui-patterns/form-guard` | "May we leave this unsaved form?" for overlay dismissal and in-app navigation                | [`src/form-guard/`](src/form-guard/README.md) |
| `@workspace/ui-patterns/ask`        | `await` a yes/no modal: `const yes = await ask()` from a render prop                         | [`src/ask/`](src/ask/README.md)               |
| `@workspace/ui-patterns/form`       | React Hook Form + Standard Schema, submit button and discard prompt (the one export with UI) | [`src/form/`](src/form/README.md)             |

**Adding a pattern:** put it in `src/<name>/` with its tests and a `README.md`
(plus an `AGENTS.md` symlink), and export it as `./<name>` in `package.json`.

**Lint:** patterns may use `useState` / `useEffect` only as audited seams,
listed in the `ui-patterns` overrides in [`.oxlintrc.json`](../../.oxlintrc.json).
