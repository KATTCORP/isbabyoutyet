# form-guard

Internal module of [`form`](../form/README.md), part of
[`ui-patterns`](../../README.md). Not a package export: apps import
`useFormGuard`, `FormGuardHandle`, `FormGuardScope` and
`shouldBlockOverlayDismiss` from `@workspace/ui-patterns/form`, whose
README shows how to use them.

Headless answer to one question — **"may we leave this unsaved form?"** — asked
by two different systems: overlay dismissal (Base UI `onOpenChange`) and in-app
navigation (TanStack Router `useBlocker` / `beforeunload`). The guard owns a
submit lock, a dirty registry, and a single discard prompt per overlay stack.
`form`'s `FormProvider` is the stack root and renders the prompt; its
`FormGuardScope` is a nested `FormGuardProvider` for an overlay, and its
`Form` registers a `"prompt"` form's state (`useRegisterFormState`). Drafts
are a separate module, [`form-draft`](../form-draft/README.md).

## Layers

```
dismiss.ts        pure decision: allow / block / confirm
guard-store.ts    framework-free store: dirty registry, submit lock, discard queue, stacking
use-form-guard.ts React bridge: one lazy store per guard, useSyncExternalStore for prompt state
router.ts         TanStack Router adapter: useBlocker + beforeunload on the store
```

The store is plain TypeScript with callbacks — no React, no form library. The
React layer never mutates during render: stacking is wired in effects, dirty
flags register in effects, and the only reactive output (prompt open) flows
through `useSyncExternalStore`.

## Stacking

`FormGuardProvider` figures out stacking by itself: the outermost provider is
the stack root, which mounts the navigation blocker and renders the single
discard prompt for the whole stack (`renderDiscardPrompt`); nested providers
only relay to it.

Forms register reactive state with
`useRegisterFormState({ isDirty, isSubmitting, isSubmitSuccessful })` — plain
booleans, a structural subset of React Hook Form's `formState`. There is no
imperative submit lock: `isSubmitting` blocks user dismissal while it holds,
and `isDirty && !isSubmitting && !isSubmitSuccessful` is the "unsaved edits"
signal — leaving is allowed mid-submit (success paths navigate before
resolving) and after a successful save, while a failed submit re-arms the
guard on its own.

Discard is tracked **per form**: confirming the prompt marks every form that
currently blocks as discarded, and it stays discarded while it keeps reporting
the same unsaved edits — re-registering on a re-render, or unmounting while the
overlay animates out, never re-arms the guard. Only a fresh edit session (the
form reporting clean, then dirty again) guards again. This is what lets the
overlay's own close navigation run after Discard without the router blocker
asking a second time.

## Router blocker and overlay closes

The stack root mounts a TanStack `useBlocker` for in-app navigation and
`beforeunload`. An overlay's _own_ close navigation (after its exit
transition) must pass `ignoreBlocker: true` — the guard already answered, and a
blocked replace / reverted `history.back()` would leave the URL on the overlay
route with nothing visible.
[`projects/isbabyoutyet/web/src/lib/overlay-nav.ts`](../../../../projects/isbabyoutyet/web/src/lib/overlay-nav.ts)
does this.

## Stacked overlays

Dirty state registers with every ancestor store, submit locks and leave
permission apply stack-wide, and a nested guard's `confirm` routes its discard
request to the stack root. One backdrop click that dismisses both a dialog and
a nested popover therefore yields **one** prompt whose Discard closes the whole
stack; "Keep editing" cancels both closes.

## Source files

- `dismiss.ts` — `overlayDismissDecision(...)`, `shouldBlockOverlayDismiss(...)`, native date-picker sniffing
- `guard-store.ts` — `createFormGuardStore()` and the `FormGuardStore` interface
- `use-form-guard.ts` — `useFormGuard(...)`, `FormGuardProvider`, `useRegisterFormState(...)`
- `index.ts` — what `form` uses and re-exports
- `router.ts` — the internal TanStack Router blocker the root provider mounts
