# form

`@workspace/ui-patterns/form`, part of [`ui-patterns`](../../README.md).

The apps' form core: React Hook Form validated by any
[Standard Schema](https://standardschema.dev) (zod, valibot, arktype, Effect
Schema's `standardSchemaV1`), one submit at a time, an optional "are you
sure?" before a valid submit, an opt-in leave-page prompt from the
[form-guard](../form-guard/README.md), and one place for submit errors no
form expected. **It renders UI:** the submit button and the prompt are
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

<Form confirm={null} form={form} guard={true} handleSubmit={save}>
  …<SubmitButton>Save</SubmitButton>
</Form>;
```

- `FormProvider({ guard, onError })`: both required. It is the form-guard's
  stack root for the whole app (a page guard, `useFormGuard(null)`): leaving
  a page (in-app navigation, a reload, closing the tab) while a `Form` with
  `guard` has unsaved edits shows an `AlertDialog` with the `guard` copy (`title`,
  `description`, `keepEditing`, `discard`). `onError(cause: unknown)` gets
  whatever a `Form`'s `handleSubmit` throws. A `Form` outside it throws.
- `useStandardForm({ schema, defaultValues, …useFormProps })`: RHF's
  `useForm` with `standardSchemaResolver`, plus the `id` the `<form>` gets
  (a plain `<button form={form.id}>` can submit it from outside;
  `SubmitButton` only works inside `Form`). Fields hold the schema's
  input; `handleSubmit` gets its output.
- `Form`: `guard` is required: `true` for an editor whose edits are worth
  asking about, `false` for a login, a sign-up or a one-field action. An
  unguarded form never holds a page. `confirm` is required, `null` or `() => Promise<boolean>`. It runs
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
- `form.test.tsx` — submit, confirm, `onError` and the leave prompt, on a
  real memory router
