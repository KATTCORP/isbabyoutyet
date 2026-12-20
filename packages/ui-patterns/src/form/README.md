# form

`@workspace/ui-patterns/form`, part of [`ui-patterns`](../../README.md).

The apps' form core: React Hook Form validated by any
[Standard Schema](https://standardschema.dev) (zod, valibot, arktype, Effect
Schema's `standardSchemaV1`), one submit at a time, an optional "are you
sure?" before a valid submit, one choice of what happens to unsaved edits
(lost, a leave prompt, or a draft kept in `sessionStorage`), and one place
for submit errors no form expected. **It renders UI:** the submit button
and the prompt are `@workspace/ui` components (`Button`, `Spinner`,
`AlertDialog`). It needs no validation library, toast library, Sentry or
i18n: the app passes its copy and error handling in.

It is the package's one public form import. Two internal modules sit
beside it: [`form-guard`](../form-guard/README.md) (the leave prompt and
overlay dismissal) and [`form-draft`](../form-draft/README.md) (drafts).

```tsx
// Once, at the app's root (inside the router):
<FormProvider
  drafts={formDraftCookies} // or null: drafts in sessionStorage
  guard={{ title, description, keepEditing, discard }}
  onError={(error) => {
    toast.error(m.form_submit_failed());
    captureError(error);
  }}
>
  <Outlet />
</FormProvider>;

// Each form:
const form = useStandardForm({
  defaultValues,
  schema,
  unsaved: { draft: `booking:${course.id}`, omit: ["acceptedTerms"] },
  // or "prompt" (edits, overlays) | "lose" (tiny forms)
});

<Form confirm={null} form={form} handleSubmit={book}>
  {form.draft?.restored ? <DraftNote onStartOver={form.draft.clear} /> : null}…
  <SubmitButton>Book</SubmitButton>
</Form>;
```

- `FormProvider({ drafts, guard, onError })`: all required. `drafts` is
  where drafts live ([Drafts](#drafts)). It is the leave
  guard's stack root for the whole app: leaving a page (in-app navigation,
  a reload, closing the tab) while a `"prompt"` form has unsaved edits
  shows an `AlertDialog` with the `guard` copy (`title`, `description`,
  `keepEditing`, `discard`). `onError(cause: unknown)` gets whatever a
  `Form`'s `handleSubmit` throws. A `Form` outside it throws.
- `useStandardForm({ schema, defaultValues, unsaved, …useFormProps })`:
  RHF's `useForm` with `standardSchemaResolver`. Fields hold the schema's
  input; `handleSubmit` gets its output. It also returns:
  - `id`, which the `<form>` gets (a plain `<button form={form.id}>` can
    submit it from outside; `SubmitButton` only works inside `Form`);
  - `requestSubmit()`, which submits the form as its submit button would
    (validation, `confirm`, the guard), e.g. from a select that saves as it
    changes. Call it from an event handler: it reads the `<form>` that
    `Form` attached, never during render, and does nothing before that;
  - `draft`: `FormDraftHandle` (`{ restored, clear }`) for a draft form,
    else `null`;
  - `unsaved`: `"lose"`, `"prompt"` or `"draft"`, which `Form` reads.

  Call it in the component that renders the `Form`: a draft lives as long
  as the calling component (written at its unmount, restored at its mount).

- `unsaved`, required, one of three (see [Choosing a mode](#choosing-a-mode)):
  - `"lose"`: nothing. Never holds a page.
  - `"prompt"`: leaving the page, or closing the overlay the `Form` is in,
    with unsaved edits asks first.
  - `{ draft: key, omit: [...] }`: keeps a [draft](#drafts). Never asks.
- `Form({ form, confirm, handleSubmit })`. `confirm` is required, `null`
  or `() => Promise<boolean>`. It runs once the values are valid and before
  RHF submits; only `true` submits. Invalid values skip it, so their errors
  show. While it is open, and after "no", the form is neither submitting
  nor submitted, so the guard keeps the edits. A second submit while one
  runs is ignored. It posts natively (`method="post"`) if submitted before
  hydration, so fields never land in the address bar. A `"prompt"` form
  registers its unsaved edits from `Form`, so it counts for the
  `FormGuardScope` the `Form` sits in, even when the hook is called
  outside it. After a successful submit, a `"prompt"` form resets to the
  values it sent, so edits made after it ask again; a field edited while
  it saved keeps that edit, still unsaved.
- `SubmitButton`: the app's `Button`, disabled with a spinner while the
  nearest `Form` submits.

## Choosing a mode

- **Draft** for a form that makes something new: a booking, a new course,
  a sign-up. Nothing on the server can be newer than what was typed. Omit
  passwords and anything to choose again (a consent box).
- **`"prompt"`** for a form that edits a saved record (a course,
  settings): a draft filled in over data saved since would be wrong. And
  for every form inside a modal, dialog, sheet or popover, where a stray
  click can close it.
- **`"lose"`** for tiny forms where a draft adds nothing and a prompt is
  noise, and for password forms: a login, a password reset, one field or
  one button, unless it is in a dialog.

## Overlays

A dialog, sheet or popover with forms in it also guards its own closing:
`useFormGuard(...)` owns its open state, its `rootProps` go on the
overlay's root, and `FormGuardScope` wraps its forms. Closing it (Esc, a
backdrop click) while a `unsaved: "prompt"` form inside has unsaved edits asks with
the `FormProvider`'s prompt, and is refused while one submits.

```tsx
function Editor() {
  const guard = useFormGuard({ defaultOpen: false });
  return (
    <Popover {...guard.rootProps}>
      <PopoverTrigger … />
      <PopoverContent>
        <FormGuardScope guard={guard}>
          <NoteForm onSaved={guard.close} />
        </FormGuardScope>
      </PopoverContent>
    </Popover>
  );
}

function NoteForm(props: { onSaved: () => void }) {
  const form = useStandardForm({ defaultValues, schema, unsaved: "prompt" });
  return (
    <Form confirm={null} form={form} handleSubmit={async (values) => {
      await save(values);
      props.onSaved();
    }}>…</Form>
  );
}
```

- `useFormGuard({ defaultOpen })`: the guard owns `open` (an editor opened
  from a trigger). `useFormGuard({ open, onOpenChange })`: the caller owns
  it (a route-backed overlay); every allowed close arrives as
  `onOpenChange(false)`.
- `guard.close()` closes unconditionally (after a save, a Cancel button);
  `guard.requestClose()` behaves like a user dismissal, for close controls
  outside the overlay (a nav toggle).
- `FormGuardScope({ guard })` needs a `FormProvider` above it. Scopes nest
  (a popover in a sheet): one Esc that closes both asks once, and Discard
  closes the whole stack.
- `shouldBlockOverlayDismiss(...)`: whether an overlay's dismiss event
  should be ignored outright (a native date picker closing).
- A route-backed overlay's own close navigation passes
  `ignoreBlocker: true`: the guard already answered, and a blocked
  navigation would leave the URL on an overlay that is gone. The apps'
  `lib/overlay-nav.ts` does this.

## Drafts

`unsaved: { draft: key, omit }` keeps what is typed under `key` and fills
it back in when the form mounts again: after in-app navigation or a
reload. A draft form never prompts, not on navigation and not on closing
the tab.

Where it is kept depends on `FormProvider`'s `drafts`:

- `null`: `sessionStorage`, in this tab only. Closing the tab drops it.
- `FormDraftCookies` (`{ session, readOnServer }`, what both web apps
  pass): a session cookie per draft, shared by every tab of the browser
  and dropped when the browser closes (unless it restores its session).
  On a page whose server reads them (`readOnServer()`), the server renders
  the draft, so a reload shows it at once. A draft over 4000 bytes as a
  cookie, or one that would take every cookie over 8000, is kept in
  `sessionStorage` instead, and fills in after hydration. The app keeps
  draft cookies from pages the CDN may share: see
  [`form-draft`](../form-draft/README.md) and the apps' `lib/form-drafts.ts`.

- `key`: one per thing made (`booking:<courseId>`, `course:new`).
- `omit`: top-level fields never written, always given (`[]` for none).
  Put passwords there, and anything that should be chosen again (a
  consent box).
- Written 500 ms after the last change, and at
  unmount if a write is waiting. Stored as `{ savedAt, values }`.
- Values back at the defaults, or blank (empty text, unticked, empty
  lists), remove the draft. So does a successful submit, as RHF decides
  it (`isSubmitSuccessful`). A handler that throws keeps it; a handler that
  handles a refusal itself must also `setError` (a field or `"root"`), not
  only toast, or the draft is deleted with the refused values.
- Filled in as the form is made on a client render that isn't hydrating
  (in-app navigation to the form), and on a server render that read the
  draft cookie (and its hydration), so its first render already shows the
  draft and the note. Otherwise, while hydrating (a first load or a
  reload), the server can't see the draft: the page renders the defaults
  so hydration matches, and the draft fills in just after. That brief
  flash of the defaults is the one limit. Either way it is
  `reset(…, { keepDefaultValues: true })`, so the defaults stay the
  defaults (for "back to defaults" and `clear()`). Hydration is told apart
  by `useSyncExternalStore`, whose server snapshot React uses only then. Anything malformed is ignored and removed: not JSON, not
  `{ savedAt, values }`, older than 24 h (or more than 24 h ahead), or a field
  whose kind (text, list, object, …) differs from its default's. Unknown
  and omitted fields are skipped.
- `form.draft`: `{ restored, clear }` for a draft form, `null`
  otherwise. `restored` is true once a draft was filled in, until it is
  cleared or submitted; `clear()` removes it and resets the form to its
  defaults. The app writes the note and its copy.
- Stored under `form-draft:<key>`. `clearFormDrafts()` removes every
  draft in the tab and every draft cookie: call it on sign-out, and where a signed-in page turns
  away a visitor whose session ended, so the next person on the browser
  never sees what the last one typed.
- A successful submit deletes the draft even when the handler navigated
  away first (TanStack's `navigate` resolves after the next page
  rendered, so the form unmounted, and wrote its waiting draft, before the
  handler returned): `Form` deletes it once the submit ended.
- Storage that is missing or throws (the server, a refusing browser)
  keeps no draft and breaks nothing.

## Errors

Each `handleSubmit` handles the problems it expects itself: a toast,
`form.setError(field, …)`, or a form-level `form.setError("root", …)`.
Anything else it throws (a lost connection, a bug) fails the submit and goes
to the provider's `onError`, which shows a generic message and reports it.
`Form` never imports a toast or Sentry itself.

```tsx
handleSubmit={async (values) => {
  await signIn(values).catch((error) => {
    if (!(error instanceof AuthError)) throw error; // unexpected: onError
    toast.error(error.message);
  });
}}
```

RHF's `handleSubmit` marks a throwing handler's submit unsuccessful
(`isSubmitSuccessful: false`) before it rethrows, and `Form` catches the
rethrow, so after an error the guard still keeps the edits. A handler that
handles an error and returns normally counts as a successful submit unless
it set an error (`setError`), which keeps `isSubmitSuccessful` false.
**So a handler that handles a refusal must call `setError`** (a field or
`"root"`), not only toast: otherwise the submit counts as successful and a
draft is deleted with the refused values.

## Source files

- `form.tsx` — `FormProvider`, `FormGuardScope`, `useStandardForm`, `Form`, `SubmitButton`
- `index.ts` — the public API, including `useFormGuard`, `FormGuardHandle`,
  `shouldBlockOverlayDismiss` and `FormDraftHandle` from the internal modules
- [`../form-guard/`](../form-guard/README.md) — the leave prompt and
  overlay dismissal (internal)
- [`../form-draft/`](../form-draft/README.md) — drafts (internal)
- `overlay.test.tsx` — `FormGuardScope` and `useFormGuard`: dismissal
  while submitting or dirty, Keep editing / Discard, nested scopes
- `form.test.tsx` — submit, confirm, `onError` and the leave prompt, on a
  real memory router
