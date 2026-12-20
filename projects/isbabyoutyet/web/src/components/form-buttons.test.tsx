import { CheckIcon } from "@phosphor-icons/react";
import { fireEvent } from "@testing-library/react";
import { Form, useStandardForm } from "@workspace/ui-patterns/form";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { makeResource } from "@isbabyoutyet/backend/convex/test.resource";
import { FormCancelButton, SubmitButton } from "@/components/form-buttons";
import { LocaleProvider } from "@/lib/i18n";
import { htmlButton } from "@/test/htmlElement";
import { renderResource } from "@/test/renderResource";
import { renderWithTestRouter } from "@/test/renderWithTestRouter";

function ContextSubmitForm(props: {
  disabled: boolean | undefined;
  onSubmit: (values: { note: string }) => Promise<void>;
}) {
  const form = useStandardForm({
    defaultValues: { note: "hi" },
    schema: z.object({ note: z.string() }),
    unsaved: "lose",
  });
  return (
    <Form confirm={null} form={form} handleSubmit={props.onSubmit}>
      <FormCancelButton form="context">Cancel</FormCancelButton>
      <SubmitButton
        disabled={props.disabled}
        form="context"
        IconComponent={CheckIcon}
        iconPosition="start"
      >
        Send
      </SubmitButton>
    </Form>
  );
}

function ExplicitSubmitForm(props: { onSubmit: (values: { note: string }) => Promise<void> }) {
  const form = useStandardForm({
    defaultValues: { note: "hi" },
    schema: z.object({ note: z.string() }),
    unsaved: "lose",
  });
  return (
    <div>
      <Form confirm={null} form={form} handleSubmit={props.onSubmit}>
        <span>fields</span>
      </Form>
      <SubmitButton form={form} IconComponent={CheckIcon} iconPosition="end">
        Send
      </SubmitButton>
    </div>
  );
}

test("SubmitButton keeps its label and swaps the icon for a spinner while submitting", async () => {
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  vi.useFakeTimers();

  let releaseSubmit: (() => void) | undefined;
  const onSubmit = vi.fn(async () => {
    await new Promise<void>((resolve) => {
      releaseSubmit = resolve;
    });
  });

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <ContextSubmitForm disabled={undefined} onSubmit={onSubmit} />
    </LocaleProvider>,
  );

  const button = htmlButton(view.getByRole("button", { name: "Send" }));
  expect(view.queryByRole("status")).toBeNull();
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-busy")).toBe("false");

  fireEvent.click(button);

  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(button.disabled).toBe(true);
  });
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.querySelector('[data-slot="spinner"]')).toBeTruthy();
  expect(button.textContent).toContain("Send");
  expect(onSubmit).toHaveBeenCalledWith({ note: "hi" });

  releaseSubmit?.();
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  expect(button.querySelector('[data-slot="spinner"]')).toBeNull();
  expect(button.getAttribute("aria-busy")).toBe("false");
});
test("SubmitButton can target an explicit form outside the <form> element", async () => {
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  vi.useFakeTimers();

  const onSubmit = vi.fn(async () => undefined);

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <ExplicitSubmitForm onSubmit={onSubmit} />
    </LocaleProvider>,
  );

  const button = view.getByRole("button", { name: "Send" });
  const formId = button.getAttribute("form");
  expect(formId).toBeTruthy();
  expect(document.getElementById(formId ?? "")).toBeTruthy();

  fireEvent.click(button);
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ note: "hi" });
  });
});

test("SubmitButton honors an extra disabled prop while idle", async () => {
  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <ContextSubmitForm disabled={true} onSubmit={vi.fn(async () => undefined)} />
    </LocaleProvider>,
  );

  expect(htmlButton(view.getByRole("button", { name: "Send" })).disabled).toBe(true);
});

test("SubmitButton throws when used outside a Form without an explicit form", () => {
  expect(() => {
    renderResource(
      <LocaleProvider locale="en-GB">
        <SubmitButton form="context" IconComponent={CheckIcon} iconPosition="start">
          Send
        </SubmitButton>
      </LocaleProvider>,
    );
  }).toThrow("SubmitButton must be used within a Form or have a form prop");
});

test("SubmitButton supports an emoji glyph at the end of the label", async () => {
  function EmojiSubmitForm() {
    const form = useStandardForm({
      defaultValues: { note: "hi" },
      schema: z.object({ note: z.string() }),
      unsaved: "lose",
    });
    return (
      <Form confirm={null} form={form} handleSubmit={async () => undefined}>
        <SubmitButton form="context" IconComponent="🍼" iconPosition="end">
          Add Baby
        </SubmitButton>
      </Form>
    );
  }

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <EmojiSubmitForm />
    </LocaleProvider>,
  );

  const button = view.getByRole("button", { name: "Add Baby" });
  expect(button.textContent).toContain("🍼");
  expect(button.textContent?.endsWith("🍼")).toBe(true);
});

test("SubmitButton accepts IconComponent={null} for label-only actions", async () => {
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  vi.useFakeTimers();

  let releaseSubmit: (() => void) | undefined;
  const onSubmit = vi.fn(async () => {
    await new Promise<void>((resolve) => {
      releaseSubmit = resolve;
    });
  });

  function NullIconForm() {
    const form = useStandardForm({
      defaultValues: { note: "hi" },
      schema: z.object({ note: z.string() }),
      unsaved: "lose",
    });
    return (
      <Form confirm={null} form={form} handleSubmit={onSubmit}>
        <SubmitButton form="context" IconComponent={null} iconPosition="start">
          Confirm
        </SubmitButton>
      </Form>
    );
  }

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <NullIconForm />
    </LocaleProvider>,
  );

  const button = htmlButton(view.getByRole("button", { name: "Confirm" }));
  expect(button.querySelector("svg")).toBeNull();
  expect(button.querySelector('[data-slot="spinner"]')).toBeNull();

  fireEvent.click(button);
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(button.disabled).toBe(true);
  });
  expect(button.querySelector('[data-slot="spinner"]')).toBeTruthy();

  releaseSubmit?.();
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  expect(button.querySelector('[data-slot="spinner"]')).toBeNull();
});

test("FormCancelButton honors an extra disabled prop while idle", async () => {
  function DisabledCancelForm() {
    const form = useStandardForm({
      defaultValues: { note: "hi" },
      schema: z.object({ note: z.string() }),
      unsaved: "lose",
    });
    return (
      <Form confirm={null} form={form} handleSubmit={async () => undefined}>
        <FormCancelButton disabled={true} form="context" variant="secondary">
          Cancel
        </FormCancelButton>
      </Form>
    );
  }

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <DisabledCancelForm />
    </LocaleProvider>,
  );

  expect(htmlButton(view.getByRole("button", { name: "Cancel" })).disabled).toBe(true);
});

test("FormCancelButton disables while its form is submitting", async () => {
  await using _timers = makeResource({}, () => {
    vi.useRealTimers();
  });
  vi.useFakeTimers();

  let releaseSubmit: (() => void) | undefined;
  const onSubmit = vi.fn(async () => {
    await new Promise<void>((resolve) => {
      releaseSubmit = resolve;
    });
  });

  await using view = await renderWithTestRouter(
    <LocaleProvider locale="en-GB">
      <ContextSubmitForm disabled={undefined} onSubmit={onSubmit} />
    </LocaleProvider>,
  );

  const cancel = htmlButton(view.getByRole("button", { name: "Cancel" }));
  expect(cancel.disabled).toBe(false);

  fireEvent.click(view.getByRole("button", { name: "Send" }));
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(cancel.disabled).toBe(true);
  });

  releaseSubmit?.();
  await vi.advanceTimersByTimeAsync(0);

  await vi.waitFor(() => {
    expect(cancel.disabled).toBe(false);
  });
});
