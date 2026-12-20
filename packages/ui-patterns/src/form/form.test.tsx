import type { StandardSchemaV1 } from "@standard-schema/spec";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import { useFormState } from "react-hook-form";
import { expect, test, vi } from "vitest";

import { Form, FormProvider, SubmitButton, useStandardForm } from "./form.js";

type Fields = { name: string };

/** A Standard Schema without a validation library: a trimmed, required name. */
const nameSchema: StandardSchemaV1<Fields, { name: string }> = {
  "~standard": {
    validate: (value) => {
      const name = isPlainObject(value) && isString(value.name) ? value.name.trim() : "";
      return name.length > 0
        ? { value: { name } }
        : { issues: [{ message: "Name is required", path: ["name"] }] };
    },
    vendor: "test",
    version: 1,
  },
};

function NameError() {
  const { errors } = useFormState<Fields>();
  return errors.name ? <p role="alert">{errors.name.message}</p> : null;
}

function RootError() {
  const { errors } = useFormState<Fields>();
  return errors.root ? <p>{errors.root.message}</p> : null;
}

type NameFormProps = {
  confirm: (() => Promise<boolean>) | null;
  defaultName: string;
  onSubmit: (values: { name: string }) => Promise<void>;
  unsaved: "lose" | "prompt";
};

function NameForm(props: NameFormProps) {
  const form = useStandardForm({
    defaultValues: { name: props.defaultName },
    schema: nameSchema,
    unsaved: props.unsaved,
  });
  return (
    <Form
      confirm={props.confirm}
      form={form}
      handleSubmit={async (values) => {
        // What a handler expects it handles itself: a form-level error.
        await props.onSubmit(values).catch((error) => {
          if (!(error instanceof RangeError)) {
            throw error;
          }
          form.setError("root", { message: error.message });
        });
      }}
    >
      <input aria-label="Name" {...form.register("name")} />
      <NameError />
      <RootError />
      <SubmitButton>Save</SubmitButton>
      <button
        onClick={() => {
          form.requestSubmit();
        }}
        type="button"
      >
        Save from code
      </button>
    </Form>
  );
}

/**
 * Renders the form under a `FormProvider` in the root of a real memory
 * router (the leave-page guard blocks its navigations), on `/`, with a
 * second page, `/other`, to leave for. The blocker only guards a page that
 * matches a route, so `/` is one too.
 */
async function renderForm(
  props: NameFormProps & { onError: (cause: unknown) => void },
): Promise<AsyncDisposable & { navigate: (to: "/" | "/other") => void; pathname: () => string }> {
  const root = createRootRoute({
    component: () => (
      <FormProvider
        drafts={null}
        guard={{
          description: "What you typed is lost.",
          discard: "Discard",
          keepEditing: "Keep editing",
          title: "Discard your edits?",
        }}
        onError={props.onError}
      >
        <NameForm {...props} />
      </FormProvider>
    ),
  });
  const index = createRoute({ getParentRoute: () => root, path: "/" });
  const other = createRoute({ getParentRoute: () => root, path: "/other" });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: root.addChildren([index, other]),
  });
  // Router scroll restoration calls it; jsdom only logs "not implemented".
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Save" });
  return {
    navigate: (to) => {
      void router.navigate({ to });
    },
    pathname: () => router.state.location.pathname,
    [Symbol.asyncDispose]: async () => {
      cleanup();
      scrollTo.mockRestore();
    },
  };
}

function submit() {
  const form = document.querySelector("form");
  if (form === null) {
    throw new Error("expected the form");
  }
  fireEvent.submit(form);
}

function leavePrompt() {
  return screen
    .queryAllByRole("alertdialog")
    .find((dialog) => dialog.textContent?.includes("Discard your edits?"));
}

function typeName(value: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value } });
}

/** Waits for the leave prompt, then presses its `button`. */
async function answerLeavePrompt(button: "Discard" | "Keep editing") {
  const prompt = await waitFor(() => {
    const found = leavePrompt();
    if (found === undefined) {
      throw new Error("expected the leave prompt");
    }
    return found;
  });
  fireEvent.click(within(prompt).getByRole("button", { name: button }));
}

test("submits the schema's output", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using _form = await renderForm({
    confirm: null,
    defaultName: "  Sofie ",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ name: "Sofie" });
  });
});

test("requestSubmit submits like the submit button: valid values go, invalid ones show", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using _form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  fireEvent.click(screen.getByRole("button", { name: "Save from code" }));
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Name is required");
  expect(onSubmit).not.toHaveBeenCalled();

  typeName("Sofie");
  fireEvent.click(screen.getByRole("button", { name: "Save from code" }));
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ name: "Sofie" });
  });
});

test("shows the schema's issues and submits nothing", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using _form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Name is required");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("submits once while a submit is in flight", async () => {
  const saved = Promise.withResolvers<void>();
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockReturnValue(saved.promise);
  await using _form = await renderForm({
    confirm: null,
    defaultName: "Sofie",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  await act(async () => {
    saved.resolve();
    await saved.promise;
  });
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});

test("confirm gates a valid submit: no submits nothing, yes submits", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  const confirm = vi.fn<() => Promise<boolean>>().mockResolvedValueOnce(false);
  await using _form = await renderForm({
    confirm,
    defaultName: "Sofie",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  await waitFor(() => {
    expect(confirm).toHaveBeenCalledOnce();
  });
  await act(async () => {
    await Promise.resolve();
  });
  expect(onSubmit).not.toHaveBeenCalled();

  confirm.mockResolvedValueOnce(true);
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ name: "Sofie" });
  });
  expect(confirm).toHaveBeenCalledTimes(2);
});

test("invalid values skip confirm and show their issues", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  const confirm = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
  await using _form = await renderForm({
    confirm,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Name is required");
  expect(confirm).not.toHaveBeenCalled();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a successful submit calls no onError", async () => {
  const onError = vi.fn<(cause: unknown) => void>();
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using _form = await renderForm({
    confirm: null,
    defaultName: "Sofie",
    onError,
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  await act(async () => {
    await Promise.resolve();
  });
  expect(onError).not.toHaveBeenCalled();
});

test("an error handleSubmit throws goes to onError, and the next submit goes through", async () => {
  const onError = vi.fn<(cause: unknown) => void>();
  const failure = new Error("socket closed");
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce();
  await using _form = await renderForm({
    confirm: null,
    defaultName: "Sofie",
    onError,
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  await waitFor(() => {
    expect(onError).toHaveBeenCalledWith(failure);
  });
  expect(onError).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", false);
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
  expect(onError).toHaveBeenCalledOnce();
});

test("an error handleSubmit handles itself does not reach onError", async () => {
  const onError = vi.fn<(cause: unknown) => void>();
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockRejectedValue(new RangeError("That name is taken"));
  await using _form = await renderForm({
    confirm: null,
    defaultName: "Sofie",
    onError,
    onSubmit,
    unsaved: "prompt",
  });
  submit();
  expect(await screen.findByText("That name is taken")).toBeTruthy();
  expect(onError).not.toHaveBeenCalled();
});

test("after a submit that threw, leaving the page still asks before dropping the edits", async () => {
  const onError = vi.fn<(cause: unknown) => void>();
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockRejectedValue(new Error("socket closed"));
  await using form = await renderForm({
    confirm: null,
    defaultName: "",
    onError,
    onSubmit,
    unsaved: "prompt",
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
    target: { value: "Sofie" },
  });
  submit();
  await waitFor(() => {
    expect(onError).toHaveBeenCalledOnce();
  });

  form.navigate("/other");
  await waitFor(() => {
    expect(leavePrompt()).toBeTruthy();
  });
  expect(form.pathname()).toBe("/");

  const prompt = leavePrompt();
  if (prompt === undefined) {
    throw new Error("expected the leave prompt");
  }
  fireEvent.click(within(prompt).getByRole("button", { name: "Discard" }));
  await waitFor(() => {
    expect(form.pathname()).toBe("/other");
  });
});

test("after a save that stays on the page, leaving asks only about later edits", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  typeName("Sofie");
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  // Saved: what was saved is no unsaved edit.
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("aria-busy")).toBe("false");
  });
  typeName("Sofie K");

  form.navigate("/other");
  await answerLeavePrompt("Keep editing");
  expect(form.pathname()).toBe("/");

  // Back to what was saved: nothing unsaved, so leaving doesn't ask.
  await waitFor(() => {
    typeName("Sofie");
  });
  form.navigate("/other");
  await waitFor(() => {
    expect(form.pathname()).toBe("/other");
  });
  expect(leavePrompt()).toBeUndefined();
});

test("an edit made while the form saved stays, and still counts as unsaved", async () => {
  const saved = Promise.withResolvers<void>();
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockReturnValue(saved.promise);
  await using form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "prompt",
  });
  typeName("Sofie");
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ name: "Sofie" });
  });
  typeName("Sofie K");
  await act(async () => {
    saved.resolve();
    await saved.promise;
  });
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("aria-busy")).toBe("false");
  });
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Sofie K");

  form.navigate("/other");
  await answerLeavePrompt("Keep editing");
  expect(form.pathname()).toBe("/");
});

test("without guard, leaving the page with edits does not ask", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  await using form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit,
    unsaved: "lose",
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
    target: { value: "Sofie" },
  });

  form.navigate("/other");
  await waitFor(() => {
    expect(form.pathname()).toBe("/other");
  });
  expect(leavePrompt()).toBeUndefined();
});

test("after one Discard, the next leave prompt still closes on Keep editing", async () => {
  await using form = await renderForm({
    confirm: null,
    defaultName: "",
    onError: vi.fn(),
    onSubmit: vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue(),
    unsaved: "prompt",
  });
  typeName("Sofie");
  form.navigate("/other");
  await answerLeavePrompt("Discard");
  await waitFor(() => {
    expect(form.pathname()).toBe("/other");
  });

  // A fresh edit session (clean, then dirty) guards again.
  typeName("");
  typeName("Ada");
  form.navigate("/");
  await answerLeavePrompt("Keep editing");
  await waitFor(() => {
    expect(leavePrompt()).toBeUndefined();
  });
  expect(form.pathname()).toBe("/other");
});
