# ask

`@workspace/ui-patterns/ask`, part of [`ui-patterns`](../../README.md).

`Ask` lets code `await` a yes/no question shown in a modal ("are you sure?")
without lifting open state and a pending callback into the caller. `children`
gets `ask()`, which opens `renderModal` and resolves `true` or `false`, as the
modal passes to `answer`. It owns no UI: the app renders any controlled dialog from
`question.open` and `question.answer`.

```tsx
<Ask
  renderModal={(question) => (
    <AlertDialog
      open={question.open}
      onOpenChange={(open) => {
        if (!open) question.answer(false); // Esc, backdrop, Cancel
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle>The course is live</AlertDialogTitle>
        <AlertDialogAction onClick={() => question.answer(true)}>Save</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  )}
>
  {(ask) => <Button onClick={async () => (await ask()) && publish()}>Publish</Button>}
</Ask>
```

## Asking before a form submits

Validate first, then `await ask()`, then submit. Invalid input submits as
usual so its errors show, and "no" submits nothing:

```tsx
async function onSubmit(event: FormEvent) {
  event.preventDefault();
  // Invalid input skips the question; handleSubmit then shows the errors.
  if ((await form.trigger()) && isLive && !(await ask())) return;
  await form.handleSubmit(save)();
}
```

**Don't `await ask()` inside the submit handler** (React Hook Form's
`handleSubmit(...)`). While the question is open the form counts as submitting,
and after "no" as submitted successfully, so the
[form's leave guard](../form/README.md) stops protecting the unsaved edits:
leaving the page drops them without a prompt.

## Behaviour

- `ask()` resolves `false` when the question ends without an answer: a newer
  `ask()` replaces it, or `Ask`'s effects disconnect (unmounting, even before
  the question rendered, or an `<Activity>` hiding it). Asked while unmounted,
  it resolves `false` at once. An awaited `ask()` never hangs.
- One question at a time; answering after it ended does nothing.

## Source files

- `ask.tsx` — `Ask` and the `Question` it hands `renderModal`
