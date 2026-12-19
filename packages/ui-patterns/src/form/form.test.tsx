/// <reference types="node" />
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { ProcessEventMap } from "node:process";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import { useFormState } from "react-hook-form";
import { expect, test, vi } from "vitest";

import { Form, SubmitButton, useStandardForm } from "./form.js";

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

function NameForm(props: {
  confirm: (() => Promise<boolean>) | null;
  defaultName: string;
  onSubmit: (values: { name: string }) => Promise<void>;
}) {
  const form = useStandardForm({ defaultValues: { name: props.defaultName }, schema: nameSchema });
  return (
    <Form confirm={props.confirm} form={form} handleSubmit={props.onSubmit}>
      <input aria-label="Name" {...form.register("name")} />
      <NameError />
      <SubmitButton>Save</SubmitButton>
    </Form>
  );
}

function renderForm(props: Parameters<typeof NameForm>[0]): Disposable {
  render(<NameForm {...props} />);
  return {
    [Symbol.dispose]: cleanup,
  };
}

function submit() {
  const form = document.querySelector("form");
  if (form === null) {
    throw new Error("expected the form");
  }
  fireEvent.submit(form);
}

/**
 * Collects unhandled promise rejections while it lives. In the browser they
 * reach `window`'s `unhandledrejection` (where Sentry listens); under Vitest
 * they reach Node's `process`, whose listeners (Vitest's own, which would fail
 * the run) are set aside until it is disposed.
 */
function captureUnhandledRejections(): Disposable & { reasons: Array<unknown> } {
  const reasons: Array<unknown> = [];
  const previous = process.listeners("unhandledRejection");
  process.removeAllListeners("unhandledRejection");
  const listener = (...[reason]: ProcessEventMap["unhandledRejection"]) => {
    reasons.push(reason);
  };
  process.on("unhandledRejection", listener);
  return {
    reasons,
    [Symbol.dispose]: () => {
      process.off("unhandledRejection", listener);
      for (const previousListener of previous) {
        process.on("unhandledRejection", previousListener);
      }
    },
  };
}

test("submits the schema's output", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  using _form = renderForm({ confirm: null, defaultName: "  Sofie ", onSubmit });
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ name: "Sofie" });
  });
});

test("shows the schema's issues and submits nothing", async () => {
  const onSubmit = vi.fn<(values: { name: string }) => Promise<void>>().mockResolvedValue();
  using _form = renderForm({ confirm: null, defaultName: "", onSubmit });
  submit();
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Name is required");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("submits once while a submit is in flight", async () => {
  const saved = Promise.withResolvers<void>();
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockReturnValue(saved.promise);
  using _form = renderForm({ confirm: null, defaultName: "Sofie", onSubmit });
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
  using _form = renderForm({ confirm, defaultName: "Sofie", onSubmit });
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
  using _form = renderForm({ confirm, defaultName: "", onSubmit });
  submit();
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Name is required");
  expect(confirm).not.toHaveBeenCalled();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("an unexpected error is not swallowed: it is an unhandled rejection", async () => {
  using rejections = captureUnhandledRejections();
  const failure = new Error("socket closed");
  const onSubmit = vi
    .fn<(values: { name: string }) => Promise<void>>()
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce();
  using _form = renderForm({ confirm: null, defaultName: "Sofie", onSubmit });
  submit();
  await waitFor(() => {
    expect(rejections.reasons).toEqual([failure]);
  });
  // The button is back, and the next submit goes through.
  expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", false);
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});
