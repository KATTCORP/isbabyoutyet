# form-draft

Internal module of [`form`](../form/README.md), part of
[`ui-patterns`](../../README.md). Not a package export: apps choose a draft
with `useStandardForm({ unsaved: { draft, omit } })` and read
`form.draft`; [the form README](../form/README.md#drafts) says how drafts
behave.

`useFormDraft(form, options | null)` works on any React Hook Form form:
it fills a stored draft back in (in the first render, or after mount
when hydrating, since the server has no `sessionStorage`), writes the values to
`sessionStorage` 500 ms after they last changed (and at unmount), and
deletes the draft once a submit ends successful (it watches `submitCount`,
then reads `isSubmitSuccessful`), when the values are blank or back at the
defaults, or when `clear()` is called. With `null` it keeps nothing and
returns `null`, so `useStandardForm` calls it for every form.
Alongside the handle it returns `submitted()`, which `Form` calls once a
submit ended successful: it deletes the draft even after the form
unmounted (a handler that navigated away) and wrote its waiting draft
then. Keys are stored under `form-draft:`, which `clearFormDrafts()`
uses to remove them all on sign-out.

It is separate from [`form-guard`](../form-guard/README.md): a form either
keeps a draft or prompts, never both, and `useStandardForm` picks one.

## Source files

- `draft.ts` — `useFormDraft`, the stored draft's checks, and a small
  store for the debounce timer and the "restored" flag (an audited
  `useState` / `useEffect` seam in `.oxlintrc.json`)
- `draft.test.tsx` — drafts on a real browser-history router (the one that
  handles `beforeunload`): write, restore, omit, expiry, every field kind,
  refusing storage, a refused submit, "Start over", and that only
  `"prompt"` asks
