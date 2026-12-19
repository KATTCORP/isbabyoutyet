import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  AlertDialog,
  AlertDialogContent as ShadcnAlertDialogContent,
} from "@workspace/ui/components/alert-dialog";
import { Dialog, DialogContent as ShadcnDialogContent } from "@workspace/ui/components/dialog";
import { Popover, PopoverContent } from "@workspace/ui/components/popover";
import { Sheet } from "@workspace/ui/components/sheet";
import type { ReactNode } from "react";
import { expect, test } from "vitest";

import { AlertDialogContent, DialogContent, PopoverClose, SheetContent } from "./overlays.js";

function renderOpen(element: ReactNode): Disposable & { baseElement: HTMLElement } {
  const view = render(element);
  return {
    baseElement: view.baseElement,
    [Symbol.dispose]() {
      cleanup();
    },
  };
}

/** The `className` of the one element with `data-slot={slot}`. */
function classOf(view: { baseElement: HTMLElement }, slot: string) {
  const elements = view.baseElement.querySelectorAll(`[data-slot="${slot}"]`);
  expect(elements).toHaveLength(1);
  return elements[0]?.className;
}

test("DialogContent keeps shadcn's styles (copy them here after a reinstall changes them)", () => {
  let shadcn: Array<string | undefined>;
  {
    using view = renderOpen(
      <Dialog open>
        <ShadcnDialogContent>Hi</ShadcnDialogContent>
      </Dialog>,
    );
    shadcn = [classOf(view, "dialog-content"), classOf(view, "dialog-overlay")];
  }
  using view = renderOpen(
    <Dialog open>
      <DialogContent>Hi</DialogContent>
    </Dialog>,
  );
  expect([classOf(view, "dialog-content"), classOf(view, "dialog-overlay")]).toEqual(shadcn);
});

test("AlertDialogContent keeps shadcn's styles (copy them here after a reinstall changes them)", () => {
  let shadcn: Array<string | undefined>;
  {
    using view = renderOpen(
      <AlertDialog open>
        <ShadcnAlertDialogContent>Sure?</ShadcnAlertDialogContent>
      </AlertDialog>,
    );
    shadcn = [classOf(view, "alert-dialog-content"), classOf(view, "alert-dialog-overlay")];
  }
  using view = renderOpen(
    <AlertDialog open>
      <AlertDialogContent>Sure?</AlertDialogContent>
    </AlertDialog>,
  );
  expect([classOf(view, "alert-dialog-content"), classOf(view, "alert-dialog-overlay")]).toEqual(
    shadcn,
  );
});

test("a nested dialog still renders its backdrop, so the parent can't be clicked", () => {
  using view = renderOpen(
    <Dialog open>
      <DialogContent>
        <Dialog open>
          <DialogContent>Inner</DialogContent>
        </Dialog>
        <AlertDialog open>
          <AlertDialogContent>Discard?</AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>,
  );
  expect(view.baseElement.querySelectorAll('[data-slot="dialog-overlay"]')).toHaveLength(2);
  expect(view.baseElement.querySelectorAll('[data-slot="alert-dialog-overlay"]')).toHaveLength(1);
});

test("close buttons are named in the page's language", () => {
  using view = renderOpen(
    <>
      <Dialog open>
        <DialogContent closeLabel="Stäng dialog">Hej</DialogContent>
      </Dialog>
      <Sheet open>
        <SheetContent closeLabel="Stäng panel">Hej</SheetContent>
      </Sheet>
    </>,
  );
  const names = [...view.baseElement.querySelectorAll("button")].map((b) => b.textContent);
  expect(names).toContain("Stäng dialog");
  expect(names).toContain("Stäng panel");
  // Only ours: shadcn's own English close button is off.
  expect(names).not.toContain("Close");
});

test("PopoverClose closes its popover", async () => {
  using view = renderOpen(
    <Popover defaultOpen>
      <PopoverContent>
        <PopoverClose>Cancel</PopoverClose>
      </PopoverContent>
    </Popover>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => {
    expect(view.baseElement.querySelector('[data-slot="popover-content"]')).toBeNull();
  });
});
