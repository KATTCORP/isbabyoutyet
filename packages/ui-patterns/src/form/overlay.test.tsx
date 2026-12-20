import type { StandardSchemaV1 } from "@standard-schema/spec";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { Dialog } from "@workspace/ui/components/dialog";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";

import { useFormGuard, type FormGuardHandle } from "../form-guard/index.js";
import { DialogContent } from "../overlays/index.js";
import { Form, FormGuardScope, FormProvider, SubmitButton, useStandardForm } from "./form.js";

type Fields = { note: string };

/** A Standard Schema without a validation library: any text note. */
const noteSchema: StandardSchemaV1<Fields, Fields> = {
  "~standard": {
    validate: (value) => ({
      value: { note: isPlainObject(value) && isString(value.note) ? value.note : "" },
    }),
    vendor: "test",
    version: 1,
  },
};

/** A prompting form with one "Note" field, inside the nearest `FormGuardScope`. */
function NoteForm(props: { onSubmit: () => Promise<void> }) {
  const form = useStandardForm({
    defaultValues: { note: "hi" },
    schema: noteSchema,
    unsaved: "prompt",
  });
  return (
    <Form confirm={null} form={form} handleSubmit={props.onSubmit}>
      <input aria-label="Note" {...form.register("note")} />
      <SubmitButton>Send</SubmitButton>
    </Form>
  );
}

/** Calls the overlay's `onOpenChange` as Base UI would; shows whether it was cancelled. */
function DismissButton(props: { guard: FormGuardHandle; label: string; reason: string }) {
  return (
    <button
      onClick={(event) => {
        const cancel = vi.fn();
        props.guard.rootProps.onOpenChange(false, { cancel, reason: props.reason });
        event.currentTarget.dataset.cancelled = String(cancel.mock.calls.length > 0);
      }}
      type="button"
    >
      {props.label}
    </button>
  );
}

/**
 * A button by name, also while a prompt that is closing still hides the
 * page from assistive tech.
 */
function control(name: string) {
  return screen.getByRole<HTMLButtonElement>("button", { hidden: true, name: new RegExp(name) });
}

function cancelled(label: string) {
  return control(label).dataset.cancelled;
}

/** Renders `ui` under a `FormProvider` at the root of a real memory router. */
async function renderInProvider(ui: () => ReactNode): Promise<AsyncDisposable> {
  const root = createRootRoute({
    component: () => (
      <FormProvider
        drafts={null}
        guard={{
          description: "If you close now, your edits will be lost.",
          discard: "Discard",
          keepEditing: "Keep editing",
          title: "Discard unsaved changes?",
        }}
        onError={() => {}}
      >
        {ui()}
      </FormProvider>
    ),
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: root,
  });
  // Router scroll restoration calls it; jsdom only logs "not implemented".
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await router.load();
  render(<RouterProvider router={router} />);
  return {
    [Symbol.asyncDispose]: async () => {
      cleanup();
      scrollTo.mockRestore();
    },
  };
}

test("an overlay can't be dismissed while its form submits, but closes from code", async () => {
  const forwarded = vi.fn<(open: boolean) => void>();
  let release = () => {};
  const onSubmit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  function Overlay() {
    const guard = useFormGuard({ onOpenChange: forwarded, open: true });
    return (
      <FormGuardScope guard={guard}>
        <DismissButton guard={guard} label="Escape" reason="escape-key" />
        <DismissButton guard={guard} label="Imperative" reason="imperative-action" />
        <button onClick={guard.close} type="button">
          Close
        </button>
        <NoteForm onSubmit={onSubmit} />
      </FormGuardScope>
    );
  }
  await using _view = await renderInProvider(() => <Overlay />);

  fireEvent.click(control("Escape"));
  expect(cancelled("Escape")).toBe("false");
  expect(forwarded).toHaveBeenCalledWith(false);
  forwarded.mockClear();

  fireEvent.click(control("Send"));
  await waitFor(() => {
    expect(control("Send").disabled).toBe(true);
  });
  fireEvent.click(control("Escape"));
  expect(cancelled("Escape")).toBe("true");
  expect(forwarded).not.toHaveBeenCalled();

  fireEvent.click(control("Imperative"));
  expect(cancelled("Imperative")).toBe("false");
  expect(forwarded).toHaveBeenCalledWith(false);
  forwarded.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(forwarded).toHaveBeenCalledWith(false);

  release();
  await waitFor(() => {
    expect(control("Send").disabled).toBe(false);
  });
});

test("dismissing an overlay with edits asks; Keep editing stays, Discard closes", async () => {
  const forwarded = vi.fn<(open: boolean) => void>();
  function Overlay() {
    const guard = useFormGuard({ onOpenChange: forwarded, open: true });
    return (
      <FormGuardScope guard={guard}>
        <DismissButton guard={guard} label="Escape" reason="escape-key" />
        <NoteForm onSubmit={async () => {}} />
      </FormGuardScope>
    );
  }
  await using _view = await renderInProvider(() => <Overlay />);

  fireEvent.click(control("Escape"));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(forwarded).toHaveBeenCalledWith(false);
  forwarded.mockClear();

  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "hello" } });
  fireEvent.click(control("Escape"));
  expect(cancelled("Escape")).toBe("true");
  expect(forwarded).not.toHaveBeenCalled();
  // The FormProvider's prompt, with its copy, answers for the overlay.
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(screen.getByText("If you close now, your edits will be lost.")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(forwarded).not.toHaveBeenCalled();
  expect(screen.getByLabelText<HTMLInputElement>("Note").value).toBe("hello");

  fireEvent.click(control("Escape"));
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(forwarded).toHaveBeenCalledWith(false);
});

test("with edits, closing from code still closes and a native date picker's dismiss is ignored", async () => {
  const forwarded = vi.fn<(open: boolean) => void>();
  function Overlay() {
    const guard = useFormGuard({ onOpenChange: forwarded, open: true });
    return (
      <FormGuardScope guard={guard}>
        <DismissButton guard={guard} label="Imperative" reason="imperative-action" />
        <DismissButton guard={guard} label="Outside" reason="outside-press" />
        <NoteForm onSubmit={async () => {}} />
      </FormGuardScope>
    );
  }
  await using _view = await renderInProvider(() => <Overlay />);
  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "hello" } });

  fireEvent.click(control("Imperative"));
  expect(cancelled("Imperative")).toBe("false");
  expect(forwarded).toHaveBeenCalledWith(false);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  forwarded.mockClear();

  const dateInput = document.createElement("input");
  dateInput.type = "date";
  document.body.append(dateInput);
  dateInput.focus();
  fireEvent.click(control("Outside"));
  expect(cancelled("Outside")).toBe("true");
  expect(forwarded).not.toHaveBeenCalled();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  dateInput.remove();
});

test("a nested scope's edits make dismissing the outer overlay ask once", async () => {
  const outerForwarded = vi.fn<(open: boolean) => void>();
  function Overlays() {
    const outer = useFormGuard({ onOpenChange: outerForwarded, open: true });
    const inner = useFormGuard({ defaultOpen: true });
    return (
      <FormGuardScope guard={outer}>
        <DismissButton guard={outer} label="Dismiss outer" reason="outside-press" />
        <FormGuardScope guard={inner}>
          <NoteForm onSubmit={async () => {}} />
        </FormGuardScope>
      </FormGuardScope>
    );
  }
  await using _view = await renderInProvider(() => <Overlays />);

  fireEvent.click(control("Dismiss outer"));
  expect(outerForwarded).toHaveBeenCalledWith(false);
  outerForwarded.mockClear();

  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "hello" } });
  fireEvent.click(control("Dismiss outer"));
  expect(cancelled("Dismiss outer")).toBe("true");
  expect(screen.getAllByRole("alertdialog")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(outerForwarded).not.toHaveBeenCalled();

  fireEvent.click(control("Dismiss outer"));
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(outerForwarded).toHaveBeenCalledWith(false);
});

test("the prompt blocks clicks on the dialog behind it", async () => {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  function DialogForm() {
    const guard = useFormGuard({ onOpenChange, open: true });
    return (
      <Dialog {...guard.rootProps}>
        <DialogContent>
          <FormGuardScope guard={guard}>
            <NoteForm onSubmit={async () => {}} />
          </FormGuardScope>
        </DialogContent>
      </Dialog>
    );
  }
  await using _view = await renderInProvider(() => <DialogForm />);

  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "hello" } });
  const close = screen.getByRole("button", { name: "Close" });
  fireEvent.click(close);
  await waitFor(() => {
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });
  fireEvent.click(close);
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(screen.getByLabelText<HTMLInputElement>("Note").value).toBe("hello");
});

test("a form that doesn't prompt never makes its overlay ask", async () => {
  const forwarded = vi.fn<(open: boolean) => void>();
  function Overlay() {
    const guard = useFormGuard({ onOpenChange: forwarded, open: true });
    const form = useStandardForm({
      defaultValues: { note: "" },
      schema: noteSchema,
      unsaved: "lose",
    });
    return (
      <FormGuardScope guard={guard}>
        <DismissButton guard={guard} label="Escape" reason="escape-key" />
        <Form confirm={null} form={form} handleSubmit={async () => {}}>
          <input aria-label="Note" {...form.register("note")} />
        </Form>
      </FormGuardScope>
    );
  }
  await using _view = await renderInProvider(() => <Overlay />);

  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "hello" } });
  fireEvent.click(control("Escape"));
  expect(forwarded).toHaveBeenCalledWith(false);
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("FormGuardScope needs a FormProvider above it", () => {
  function Orphan() {
    const guard = useFormGuard({ defaultOpen: true });
    return <FormGuardScope guard={guard}>{null}</FormGuardScope>;
  }
  // React logs the render error it rethrows.
  using _consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<Orphan />)).toThrow("FormGuardScope needs a FormProvider above it");
  cleanup();
});
