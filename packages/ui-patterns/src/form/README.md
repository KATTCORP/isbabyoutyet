# form

`@workspace/ui-patterns/form`, part of [`ui-patterns`](../../README.md).

The apps' form core: React Hook Form validated by any
[Standard Schema](https://standardschema.dev) (zod, valibot, arktype, Effect
Schema's `standardSchemaV1`), one submit at a time, an optional "are you
sure?" before a valid submit, either a leave-page prompt from the
[form-guard](../form-guard/README.md) or a draft kept in `sessionStorage`,
and one place for submit errors no form expected. **It renders UI:** the submit button and the prompt are
`@workspace/ui` components (`Button`, `Spinner`, `AlertDialog`). It needs
no validation library, toast library, Sentry or i18n: the app passes its
copy and error handling in.

```tsx
// Once, at the app's root (inside the router):
<FormProvider
  guard={{ title, description, keepEditing, discard }}
  onError={(error) => {
    toast.error(m.form_submit_failed());
    captureError(error);
  }}
>
  <Outlet />
</FormProvider>;

// Each form:
const form = useStandardForm({ defaultValues: { name: "" }, schema: nameSchema });

<Form confirm={null} form={form} guard="prompt" handleSubmit={save}>
  …<SubmitButton>Save</SubmitButton>
</Form>;
```

- `FormProvider({ guard, onError })`: both required. It is the form-guard's
  stack root for the whole app (a page guard, `useFormGuard(null)`): leaving
  a page (in-app navigation, a reload, closing the tab) while a `Form` with
  `guard="prompt"` has unsaved edits shows an `AlertDialog` with the `guard` copy (`title`,
  `description`, `keepEditing`, `discard`). `onError(cause: unknown)` gets
  whatever a `Form`'s `handleSubmit` throws. A `Form` outside it throws.
- `useStandardForm({ schema, defaultValues, …useFormProps })`: RHF's
  `useForm` with `standardSchemaResolver`, plus the `id` the `<form>` gets
  (a plain `<button form={form.id}>` can submit it from outside;
  `SubmitButton` only works inside `Form`). Fields hold the schema's
  input; `handleSubmit` gets its output.
- `Form`: `guard` is required, one of three:
  - `"off"`: a login, a sign-up, a one-field action. Never holds a page.
  - `"prompt"`: leaving the page with unsaved edits asks first.
  - `{ draft: key, omit: [...] }`: keeps a [draft](#drafts). Never asks. `confirm` is required, `null` or `() => Promise<boolean>`. It runs
    once the values are valid and before RHF submits; only `true` submits.
    Invalid values skip it, so their errors show. While it is open, and after
    "no", the form is neither submitting nor submitted, so the guard keeps the
    edits. A second submit while one runs is ignored. It posts natively
    (`method="post"`) if submitted before hydration, so fields never land in
    the address bar.
- `SubmitButton`: the app's `Button`, disabled with a spinner while the
  nearest `Form` submits.

An overlay that should also guard its own dismissal nests form-guard's
`FormGuardProvider` with its own `useFormGuard(...)` handle inside the
overlay. The `FormProvider` above stays the stack root, so its prompt
answers for the overlay too (a nested provider's `renderDiscardPrompt` is
never rendered).

## Choosing a guard

Drafts are the usual choice; the prompt is for two cases.

- **Draft** (`{ draft, omit }`) for a form that makes something new: a
  booking, a new course, a sign-up. Nothing on the server can be newer
  than what was typed. Omit passwords.
- **`"prompt"`** for a form that edits a saved record (a course, settings):
  a draft filled in over data saved since would be wrong. And for every
  form inside a modal, dialog or sheet, where a stray click can close it.
- **`"off"`** for tiny forms where a draft adds nothing and a prompt is
  noise: a login, a password reset, one field (a name, a publish button),
  unless it is in a dialog.

## Drafts

`guard={{ draft: key, omit }}` keeps what is typed in `sessionStorage`
under `key` and fills it back in when the form mounts again: after in-app
navigation or a reload, in the same tab. Closing the tab drops it. It is
one or the other: a draft form never prompts, not on navigation and not on
closing the tab.

```tsx
<Form
  confirm={null}
  form={form}
  guard={{ draft: `booking:${course.id}`, omit: ["password"] }}
  handleSubmit={book}
>
  <DraftNote />…
</Form>;

function DraftNote() {
  const draft = useFormDraft(); // { restored, clear }
  if (!draft.restored) return null;
  return (
    <p role="status">
      {m.form_draft_restored()}
      <button onClick={draft.clear} type="button">
        {m.form_draft_start_over()}
      </button>
    </p>
  );
}
```

- `key`: one per thing edited (`booking:<courseId>`, `course:<id>`).
- `omit`: top-level fields never written, always given (`[]` for none).
  Put passwords there, and anything that should be chosen again (a
  consent box).
- Written `DRAFT_SAVE_DELAY_MS` (500 ms) after the last change, and at
  unmount if a write is waiting. Stored as `{ savedAt, values }`.
- Values back at the defaults, or blank (empty text, unticked, empty
  lists), remove the draft. So does a successful submit, as RHF decides
  it (`isSubmitSuccessful`). A handler that throws keeps it; a handler that
  handles a refusal itself must also `setError` (a field or `"root"`), not
  only toast, or the draft is deleted with the refused values.
- Read back after mount, never during render: the server and the first
  client render show the defaults, so hydration matches, then the draft
  fills in (`reset(…, { keepDefaultValues: true })`, so the defaults stay
  the defaults). Anything malformed is ignored and removed: not JSON, not
  `{ savedAt, values }`, older than `DRAFT_MAX_AGE_MS` (24 h), or a field
  whose kind (text, list, object, …) differs from its default's. Unknown
  and omitted fields are skipped.
- `useFormDraft()` inside the form: `restored` is true once a draft was
  filled in, until it is cleared or submitted; `clear()` removes it and
  resets the form to its defaults. The app writes the note and its copy.
  Outside a draft form, `restored` is always false.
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

## Source files

- `form.tsx` — `FormProvider`, `useStandardForm`, `Form`, `SubmitButton`
- `draft.ts` — the draft: `FormGuard`, `useFormDraft`, and the storage
  `Form` uses (an audited `useState` / `useEffect` seam in `.oxlintrc.json`)
- `form.test.tsx` — submit, confirm, `onError` and the leave prompt, on a
  real memory router
- `draft.test.tsx` — drafts on a real browser-history router (the one that
  handles `beforeunload`): write, restore, omit, expiry, submit, "Start
  over", and that only `"prompt"` asks
