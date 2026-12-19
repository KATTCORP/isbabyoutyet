# form

`@workspace/ui-patterns/form`, part of [`ui-patterns`](../../README.md).

The apps' form core: React Hook Form validated by any
[Standard Schema](https://standardschema.dev) (zod, valibot, arktype, Effect
Schema's `standardSchemaV1`), one submit at a time, an optional "are you
sure?" before a valid submit, and wired to the
[form-guard](../form-guard/README.md). **The one export with UI:** the submit
button and the discard prompt are `@workspace/ui` components (`Button`,
`Spinner`, `AlertDialog`). It needs no validation library, toast library or
i18n: the app passes its copy in.

```tsx
const form = useStandardForm({ defaultValues: { name: "" }, schema: nameSchema });

<Form confirm={null} form={form} handleSubmit={save}>
  …<SubmitButton>Save</SubmitButton>
</Form>;
```

- `useStandardForm({ schema, defaultValues, …useFormProps })`: RHF's
  `useForm` with `standardSchemaResolver`, plus the `id` the `<form>` gets
  (`SubmitButton form={form.id}` outside it). Fields hold the schema's
  input; `handleSubmit` gets its output.
- `Form`: `confirm` is required, `null` or `() => Promise<boolean>`. It runs
  once the values are valid and before RHF submits; only `true` submits.
  Invalid values skip it, so their errors show. While it is open, and after
  "no", the form is neither submitting nor submitted, so the guard keeps the
  edits. A second submit while one runs is ignored. It posts natively
  (`method="post"`) if submitted before hydration, so fields never land in
  the address bar.
- `SubmitButton`: the app's `Button`, disabled with a spinner while the
  nearest `Form` submits.
- `FormGuardProvider({ guard, messages })`: form-guard's provider with an
  `AlertDialog` as the discard prompt; `messages` is its copy
  (`title`, `description`, `keepEditing`, `discard`). `useFormGuard` is
  re-exported.

## Errors

`Form` catches nothing. Each `handleSubmit` handles the problems it
expects itself: a toast, `form.setError(field, …)`, or a form-level
`form.setError("root", …)`. Anything else it throws fails the submit
(`isSubmitSuccessful` stays false, so the guard re-arms) and surfaces as an
unhandled promise rejection, which the browser Sentry SDK reports (its
default `GlobalHandlers` integration). Don't catch everything to show a
generic message: that hides bugs from Sentry.

```tsx
handleSubmit={async (values) => {
  await signIn(values).catch((error) => {
    if (!(error instanceof AuthError)) throw error; // unexpected: Sentry
    toast.error(error.message);
  });
}}
```

## Source files

- `form.tsx` — `useStandardForm`, `Form`, `SubmitButton`, `FormGuardProvider`
