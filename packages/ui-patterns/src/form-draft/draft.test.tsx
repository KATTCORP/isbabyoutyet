import type { StandardSchemaV1 } from "@standard-schema/spec";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { useFormState } from "react-hook-form";
import { expect, test, vi } from "vitest";

import { Form, FormProvider, SubmitButton, useStandardForm } from "../form/form.js";
import type { FormUnsaved } from "../form/form.js";
import { clearFormDrafts, type FormDraftHandle } from "./draft.js";

/** How old a draft may be: 24 h, as `draft.ts` keeps it. */
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

type Fields = { name: string; password: string; tags: Array<string> };

const KEY = "signup:1";
/** Where the draft under `KEY` is kept. */
const STORED_KEY = `form-draft:${KEY}`;

/** A Standard Schema without a validation library: a required name. */
const schema: StandardSchemaV1<Fields, Fields> = {
  "~standard": {
    validate: (value) =>
      isPlainObject(value) && isString(value.name) && value.name.trim() !== ""
        ? {
            value: {
              name: value.name,
              password: isString(value.password) ? value.password : "",
              tags: [],
            },
          }
        : { issues: [{ message: "Name is required", path: ["name"] }] },
    vendor: "test",
    version: 1,
  },
};

/** The note a draft form shows, as an app would write it. */
function DraftNote(props: { draft: FormDraftHandle }) {
  return (
    <p role="status">
      We filled in what you wrote last time.
      <button onClick={props.draft.clear} type="button">
        Start over
      </button>
    </p>
  );
}

type DraftFormProps = {
  onSubmit: (values: Fields) => Promise<void>;
  unsaved: FormUnsaved<Fields>;
};

function DraftForm(props: DraftFormProps) {
  const form = useStandardForm({
    defaultValues: { name: "", password: "", tags: [] },
    schema,
    unsaved: props.unsaved,
  });
  return (
    <Form
      confirm={null}
      form={form}
      handleSubmit={async (values) => {
        // A refusal the handler expects and handles itself, as an app's would.
        if (values.name === "Taken") {
          form.setError("root", { message: "That name is taken" });
          return;
        }
        await props.onSubmit(values);
      }}
    >
      {form.draft?.restored ? <DraftNote draft={form.draft} /> : null}
      <input aria-label="Name" {...form.register("name")} />
      <input aria-label="Password" type="password" {...form.register("password")} />
      <SubmitButton>Save</SubmitButton>
    </Form>
  );
}

/**
 * The form on `/` of a real router on the browser history (which is what
 * handles `beforeunload`), with `/other` to leave for and come back from,
 * which unmounts and mounts the form again.
 */
async function renderDraftForm(ui: ReactElement): Promise<
  AsyncDisposable & {
    goBack: () => Promise<void>;
    leave: () => Promise<void>;
    /** What a handler does once saved: go to `/other`, resolving once it rendered. */
    navigateAway: () => Promise<void>;
    pathname: () => string;
  }
> {
  window.history.replaceState(null, "", "/");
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
        onError={vi.fn()}
      >
        <Outlet />
      </FormProvider>
    ),
  });
  const index = createRoute({
    component: () => ui,
    getParentRoute: () => root,
    path: "/",
  });
  const other = createRoute({
    component: () => <p>Elsewhere</p>,
    getParentRoute: () => root,
    path: "/other",
  });
  const history = createBrowserHistory();
  const router = createRouter({ history, routeTree: root.addChildren([index, other]) });
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Save" });
  return {
    goBack: async () => {
      await act(() => router.navigate({ to: "/" }));
      await screen.findByRole("button", { name: "Save" });
    },
    leave: async () => {
      await act(() => router.navigate({ to: "/other" }));
    },
    navigateAway: () => router.navigate({ to: "/other" }),
    pathname: () => router.state.location.pathname,
    [Symbol.asyncDispose]: async () => {
      cleanup();
      history.destroy();
      scrollTo.mockRestore();
      sessionStorage.clear();
    },
  };
}

const draftGuard: FormUnsaved<Fields> = { draft: KEY, omit: ["password"] };

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function nameValue() {
  return screen.getByLabelText<HTMLInputElement>("Name").value;
}

function stored() {
  const raw = sessionStorage.getItem(STORED_KEY);
  return raw === null ? null : JSON.parse(raw);
}

function submit() {
  const form = document.querySelector("form");
  if (form === null) {
    throw new Error("expected the form");
  }
  fireEvent.submit(form);
}

/** Whether closing the tab now would ask first. */
function beforeUnloadBlocks() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

test("writes the draft once typing pauses, and fills it back in on the next mount", async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  type("Name", "Sofie");
  expect(stored()).toBeNull();
  await waitFor(() => {
    expect(stored()?.values).toEqual({ name: "Sofie", tags: [] });
  });
  expect(screen.queryByRole("status")).toBeNull();

  await form.leave();
  await form.goBack();
  await waitFor(() => {
    expect(nameValue()).toBe("Sofie");
  });
  expect(screen.getByRole("status").textContent).toContain("We filled in what you wrote");
});

test("a draft still waiting for the delay is written when the form unmounts", async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  type("Name", "Sofie");
  await form.leave();
  expect(stored()?.values.name).toBe("Sofie");
});

test("omitted fields are never written or filled back in", async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  type("Name", "Sofie");
  type("Password", "hunter2");
  await form.leave();
  expect(sessionStorage.getItem(STORED_KEY)).not.toContain("hunter2");
  expect(stored()?.values).not.toHaveProperty("password");

  await form.goBack();
  await waitFor(() => {
    expect(nameValue()).toBe("Sofie");
  });
  expect(screen.getByLabelText<HTMLInputElement>("Password").value).toBe("");
});

test("a form back at its defaults removes the draft", async () => {
  await using _form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  type("Name", "Sofie");
  await waitFor(() => {
    expect(stored()).not.toBeNull();
  });
  type("Name", "  ");
  await waitFor(() => {
    expect(stored()).toBeNull();
  });
});

test("a successful submit deletes the draft", async () => {
  const onSubmit = vi.fn<(values: Fields) => Promise<void>>().mockResolvedValue();
  await using _form = await renderDraftForm(<DraftForm onSubmit={onSubmit} unsaved={draftGuard} />);
  type("Name", "Sofie");
  await waitFor(() => {
    expect(stored()).not.toBeNull();
  });
  type("Name", "Sofie K");
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  // Past the delay: the edit just before the submit is not written after it.
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(stored()).toBeNull();
});

test("a successful submit whose handler navigates away deletes the draft", async () => {
  // Navigation resolves after `/other` rendered: the form unmounted first,
  // writing its draft at unmount, before the handler returned.
  const onSubmit = vi.fn<(values: Fields) => Promise<void>>();
  await using form = await renderDraftForm(<DraftForm onSubmit={onSubmit} unsaved={draftGuard} />);
  onSubmit.mockImplementation(() => form.navigateAway());
  type("Name", "Sofie");
  await waitFor(() => {
    expect(stored()).not.toBeNull();
  });
  submit();
  await screen.findByText("Elsewhere");
  await waitFor(() => {
    expect(stored()).toBeNull();
  });
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(stored()).toBeNull();
});

test("an edit just before a submit that navigates away is not kept either", async () => {
  const onSubmit = vi.fn<(values: Fields) => Promise<void>>();
  await using form = await renderDraftForm(<DraftForm onSubmit={onSubmit} unsaved={draftGuard} />);
  onSubmit.mockImplementation(() => form.navigateAway());
  // Under the delay: the write is still waiting when the form unmounts.
  type("Name", "Sofie");
  submit();
  await screen.findByText("Elsewhere");
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(stored()).toBeNull();
  await form.goBack();
  expect(nameValue()).toBe("");
});

test("clearFormDrafts removes every draft and nothing else", async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  sessionStorage.setItem("other", "kept");
  type("Name", "Sofie");
  await form.leave();
  expect(stored()).not.toBeNull();

  clearFormDrafts();

  expect(stored()).toBeNull();
  expect(sessionStorage.getItem("other")).toBe("kept");
});

test("a submit that failed keeps the draft", async () => {
  const onSubmit = vi
    .fn<(values: Fields) => Promise<void>>()
    .mockRejectedValue(new Error("socket closed"));
  await using form = await renderDraftForm(<DraftForm onSubmit={onSubmit} unsaved={draftGuard} />);
  type("Name", "Sofie");
  submit();
  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledOnce();
  });
  await form.leave();
  expect(stored()?.values.name).toBe("Sofie");
});

test("a refusal the handler handles (it sets an error) keeps the draft", async () => {
  const onSubmit = vi.fn<(values: Fields) => Promise<void>>().mockResolvedValue();
  await using _form = await renderDraftForm(<DraftForm onSubmit={onSubmit} unsaved={draftGuard} />);
  type("Name", "Taken");
  await waitFor(() => {
    expect(stored()?.values.name).toBe("Taken");
  });
  submit();
  // Past the delay: the refused submit removed nothing.
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(stored()?.values.name).toBe("Taken");
  expect(onSubmit).not.toHaveBeenCalled();
});

test.each([
  [
    "older than a day",
    JSON.stringify({ savedAt: Date.now() - DRAFT_MAX_AGE_MS - 1, values: { name: "Old" } }),
  ],
  ["not JSON", "{name: Old"],
  ["without savedAt", JSON.stringify({ values: { name: "Old" } })],
  ["a field of the wrong kind", JSON.stringify({ savedAt: Date.now(), values: { name: ["Old"] } })],
])("a draft %s is ignored and removed", async (_label, raw) => {
  sessionStorage.setItem(STORED_KEY, raw);
  await using _form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  await waitFor(() => {
    expect(sessionStorage.getItem(STORED_KEY)).toBeNull();
  });
  expect(nameValue()).toBe("");
  expect(screen.queryByRole("status")).toBeNull();
});

test("Start over drops the draft and puts the defaults back", async () => {
  sessionStorage.setItem(
    STORED_KEY,
    JSON.stringify({ savedAt: Date.now(), values: { name: "Sofie" } }),
  );
  await using _form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  await waitFor(() => {
    expect(nameValue()).toBe("Sofie");
  });
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  await waitFor(() => {
    expect(nameValue()).toBe("");
  });
  expect(screen.queryByRole("status")).toBeNull();
  expect(stored()).toBeNull();
});

test("a draft form never asks: not when navigating, not when the tab closes", async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved={draftGuard} />);
  type("Name", "Sofie");
  expect(beforeUnloadBlocks()).toBe(false);
  await form.leave();
  expect(form.pathname()).toBe("/other");
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test('"prompt" asks before the tab closes with edits, and keeps no draft', async () => {
  await using _form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved="prompt" />);
  expect(beforeUnloadBlocks()).toBe(false);
  type("Name", "Sofie");
  await waitFor(() => {
    expect(beforeUnloadBlocks()).toBe(true);
  });
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(sessionStorage.length).toBe(0);
});

test('"lose" neither asks nor keeps a draft', async () => {
  await using form = await renderDraftForm(<DraftForm onSubmit={vi.fn()} unsaved="lose" />);
  type("Name", "Sofie");
  expect(beforeUnloadBlocks()).toBe(false);
  await form.leave();
  expect(form.pathname()).toBe("/other");
  expect(sessionStorage.length).toBe(0);
});

/** Every kind of field a draft checks: a box, a number, a nullable, a list of rows. */
type RichFields = {
  agreed: boolean;
  count: number;
  note: string | null;
  rows: Array<{ label: string }>;
};

const RICH_KEY = "rich:1";
const STORED_RICH_KEY = `form-draft:${RICH_KEY}`;

const richSchema: StandardSchemaV1<RichFields, RichFields> = {
  "~standard": {
    validate: () => ({ issues: [{ message: "Never submitted", path: ["count"] }] }),
    vendor: "test",
    version: 1,
  },
};

function RichDirty() {
  const { isDirty } = useFormState<RichFields>();
  return <p>{isDirty ? "dirty" : "clean"}</p>;
}

function RichForm() {
  const form = useStandardForm({
    defaultValues: { agreed: false, count: 1, note: null, rows: [{ label: "" }] },
    schema: richSchema,
    unsaved: { draft: RICH_KEY, omit: [] },
  });
  return (
    <Form confirm={null} form={form} handleSubmit={vi.fn()}>
      {form.draft?.restored ? <DraftNote draft={form.draft} /> : null}
      <input aria-label="Agreed" type="checkbox" {...form.register("agreed")} />
      <input
        aria-label="Count"
        type="number"
        {...form.register("count", { valueAsNumber: true })}
      />
      <input aria-label="Row" {...form.register("rows.0.label")} />
      <RichDirty />
      <SubmitButton>Save</SubmitButton>
    </Form>
  );
}

function richStored() {
  const raw = sessionStorage.getItem(STORED_RICH_KEY);
  return raw === null ? null : JSON.parse(raw);
}

test("a draft fills in every kind of field, and the defaults stay the defaults", async () => {
  sessionStorage.setItem(
    STORED_RICH_KEY,
    JSON.stringify({
      savedAt: Date.now(),
      values: { agreed: true, count: 3, note: "Hi", rows: [{ label: "First" }] },
    }),
  );
  await using _form = await renderDraftForm(<RichForm />);
  await waitFor(() => {
    expect(screen.getByLabelText<HTMLInputElement>("Row").value).toBe("First");
  });
  expect(screen.getByLabelText<HTMLInputElement>("Agreed").checked).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>("Count").value).toBe("3");
  expect(screen.getByText("dirty")).toBeTruthy();
});

test.each([
  ["a list as a row object", { rows: { label: "First" } }],
  ["null for a box", { agreed: null }],
  ["text for a number", { count: "3" }],
  ["a number for a box", { agreed: 1 }],
])("a draft with %s is ignored and removed", async (_label, values) => {
  sessionStorage.setItem(STORED_RICH_KEY, JSON.stringify({ savedAt: Date.now(), values }));
  await using _form = await renderDraftForm(<RichForm />);
  await waitFor(() => {
    expect(sessionStorage.getItem(STORED_RICH_KEY)).toBeNull();
  });
  expect(screen.queryByRole("status")).toBeNull();
});

test.each([
  ["a list, not an object", "[1, 2]"],
  [
    "saved more than a day ahead (a clock ahead of the server's by less is fine)",
    JSON.stringify({ savedAt: Date.now() + DRAFT_MAX_AGE_MS + 60_000, values: { count: 3 } }),
  ],
  ["with values that aren't an object", JSON.stringify({ savedAt: Date.now(), values: [3] })],
])("a stored draft %s is ignored and removed", async (_label, raw) => {
  sessionStorage.setItem(STORED_RICH_KEY, raw);
  await using _form = await renderDraftForm(<RichForm />);
  await waitFor(() => {
    expect(sessionStorage.getItem(STORED_RICH_KEY)).toBeNull();
  });
});

test("editing a row or a box writes a draft, and undoing it removes the draft", async () => {
  await using _form = await renderDraftForm(<RichForm />);
  fireEvent.click(screen.getByLabelText("Agreed"));
  await waitFor(() => {
    expect(richStored()?.values.agreed).toBe(true);
  });
  fireEvent.click(screen.getByLabelText("Agreed"));
  await waitFor(() => {
    expect(richStored()).toBeNull();
  });
  type("Row", "First");
  await waitFor(() => {
    expect(richStored()?.values.rows).toEqual([{ label: "First" }]);
  });
  type("Row", "");
  await waitFor(() => {
    expect(richStored()).toBeNull();
  });
});

test("storage that refuses to write keeps no draft and breaks nothing", async () => {
  const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Quota exceeded", "QuotaExceededError");
  });
  await using _form = await renderDraftForm(<RichForm />);
  type("Row", "First");
  await waitFor(() => {
    expect(setItem).toHaveBeenCalled();
  });
  expect(screen.getByLabelText<HTMLInputElement>("Row").value).toBe("First");
  setItem.mockRestore();
});

/** What a form showed on each of its renders. */
type Seen = { defaultName: string; name: string; restored: boolean };

/** A draft form's fields, outside `Form`: what each render saw goes to `onRender`. */
function DraftFields(props: { onRender: (seen: Seen) => void }) {
  const form = useStandardForm({
    defaultValues: { name: "", password: "", tags: [] },
    schema,
    unsaved: draftGuard,
  });
  props.onRender({
    defaultName: form.formState.defaultValues?.name ?? "",
    name: form.getValues("name"),
    restored: form.draft?.restored === true,
  });
  return (
    <>
      <input aria-label="Name" {...form.register("name")} />
      <p>{form.draft?.restored ? "Restored" : "Fresh"}</p>
    </>
  );
}

/** A stored draft of `name`, until disposed (which also unmounts what was rendered). */
function storedDraftOf(name: string): Disposable {
  sessionStorage.setItem(STORED_KEY, JSON.stringify({ savedAt: Date.now(), values: { name } }));
  return {
    [Symbol.dispose]() {
      cleanup();
      sessionStorage.clear();
    },
  };
}

test("mounted on the client (not hydrating), the first render already shows the draft", () => {
  using _draft = storedDraftOf("Sofie");
  const seen: Array<Seen> = [];
  render(<DraftFields onRender={(next) => seen.push(next)} />);

  expect(seen[0]).toEqual({ defaultName: "", name: "Sofie", restored: true });
  expect(nameValue()).toBe("Sofie");
});

test("hydrating, the page matches the server's and the draft fills in after", async () => {
  using _draft = storedDraftOf("Sofie");
  const seen: Array<Seen> = [];
  const ui = <DraftFields onRender={(next) => seen.push(next)} />;
  // The server has no draft: it renders the defaults.
  const container = document.createElement("div");
  container.innerHTML = renderToString(ui);
  document.body.append(container);
  const recoverable = vi.fn();
  const root = await act(() => hydrateRoot(container, ui, { onRecoverableError: recoverable }));
  using _root = {
    [Symbol.dispose]() {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  } satisfies Disposable;

  expect(seen[0]).toEqual({ defaultName: "", name: "", restored: false });
  await waitFor(() => {
    expect(screen.getByText("Restored")).toBeTruthy();
  });
  expect(nameValue()).toBe("Sofie");
  expect(recoverable).not.toHaveBeenCalled();
});
