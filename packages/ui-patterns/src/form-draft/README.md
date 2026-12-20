# form-draft

Internal module of [`form`](../form/README.md), part of
[`ui-patterns`](../../README.md). Not a package export: apps choose a draft
with `useStandardForm({ unsaved: { draft, omit } })` and read
`form.draft`; [the form README](../form/README.md#drafts) says how drafts
behave.

`useFormDraft(form, options | null)` works on any React Hook Form form:
it fills a stored draft back in (in the first render, or after mount
when hydrating a page whose server could not see it), writes the values
500 ms after they last changed (and at unmount), and
deletes the draft once a submit ends successful (it watches `submitCount`,
then reads `isSubmitSuccessful`), when the values are blank or back at the
defaults, or when `clear()` is called. With `null` it keeps nothing and
returns `null`, so `useStandardForm` calls it for every form.
Alongside the handle it returns `submitted()`, which `Form` calls once a
submit ended successful: it deletes the draft even after the form
unmounted (a handler that navigated away) and wrote its waiting draft
then. Keys are stored under `form-draft:`, which `clearFormDrafts()`
uses to remove them all on sign-out.

**Where drafts live.** In `sessionStorage`, unless the app's
`FormProvider` has `drafts: FormDraftCookies` (`{ session, readOnServer }`,
in `FormDraftCookiesContext`). Then each draft is a cookie
([`session`](../session/README.md)), and a draft too big for one
(`QuotaExceededError`) goes to `sessionStorage` instead; the other copy is
removed, reads try the cookie first. `useSyncExternalStore`'s server
snapshot is the draft cookie when `readOnServer()` says this page's server
reads them, else `null`: the server render and the hydration of it make the
form with the draft in it, so a reload shows no flash. `readOnServer()`
must answer the same on both sides (apps decide it from the path).

The app keeps draft cookies away from every page the CDN may share:
`withoutFormDraftCookies(request)` strips them in its server entry, and
`hasFormDraftCookie(cookieHeader)` lets its caching step refuse to share a
response whose request still had one. A shared page renders the defaults
and fills the draft in after hydration, as with `sessionStorage`.

A draft saved up to 24 h in the future counts as fresh: a browser clock
ahead of the server's must not make the two sides disagree while
hydrating.

It is separate from [`form-guard`](../form-guard/README.md): a form either
keeps a draft or prompts, never both, and `useStandardForm` picks one.

## Source files

- `draft.ts` — `useFormDraft`, the stored draft's checks, where drafts
  live (cookies or `sessionStorage`), the request helpers, and a small
  store for the debounce timer and the "restored" flag (an audited
  `useState` / `useEffect` seam in `.oxlintrc.json`)
- `draft.test.tsx` — drafts on a real browser-history router (the one that
  handles `beforeunload`): write, restore, omit, expiry, every field kind,
  refusing storage, a refused submit, "Start over", and that only
  `"prompt"` asks
- `cookie-draft.test.tsx` — drafts in cookies: a server render (a
  read-only `Cookie` header) that shows the draft and a hydration that
  matches it, a page that must not read them, writes, the
  `sessionStorage` fallback for a big draft, `clearFormDrafts`, and
  stripping a request
