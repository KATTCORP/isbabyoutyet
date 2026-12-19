# overlays

`@workspace/ui-patterns/overlays`, part of [`ui-patterns`](../../README.md).

The repo's versions of a few shadcn overlay parts. Import these from here and
the rest (`Dialog`, `DialogTitle`, `AlertDialogAction`, …) from
`@workspace/ui/components/*`:

| Export               | Instead of shadcn's         | Why                                                                     |
| -------------------- | --------------------------- | ----------------------------------------------------------------------- |
| `DialogContent`      | `DialogContent`             | Backdrop still renders when nested; `closeLabel` names the close button |
| `AlertDialogContent` | `AlertDialogContent`        | Backdrop still renders when nested                                      |
| `SheetContent`       | `SheetContent`              | `closeLabel` (required) names the close button                          |
| `PopoverClose`       | (dropped from the registry) | Base UI's `Popover.Close`, with `data-slot="popover-close"`             |

```tsx
import { DialogContent } from "@workspace/ui-patterns/overlays";
import { Dialog, DialogTitle } from "@workspace/ui/components/dialog";

<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent closeLabel={m.close()}>
    <DialogTitle>…</DialogTitle>
  </DialogContent>
</Dialog>;
```

## Nested backdrops

Base UI doesn't render a nested dialog's backdrop unless `forceRender` is set.
Without one, a dialog or discard prompt opened from inside another dialog left
the parent dialog clickable behind it. shadcn's `DialogContent` and
`AlertDialogContent` render their overlay with no props, so these two rebuild
them from shadcn's `*Portal` and `*Overlay` (passing `forceRender`) and Base
UI's `Popup`. The popup class strings are copied from shadcn. When a shadcn
reinstall changes them, `overlays.test.tsx` fails. Copy the new classes here
to fix it.

`closeLabel` defaults to English "Close" on `DialogContent`.

## Source files

- `overlays.tsx`: all four
