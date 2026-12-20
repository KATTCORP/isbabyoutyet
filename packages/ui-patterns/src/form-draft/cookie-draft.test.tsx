import type { StandardSchemaV1 } from "@standard-schema/spec";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { isPlainObject, isString } from "@workspace/runtime/guards";
import type { Mock } from "vitest";
import type { ReactNode } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Controller } from "react-hook-form";
import { expect, test, vi } from "vitest";

import { useStandardForm } from "../form/form.js";
import {
  createCookieSession,
  documentSession,
  MAX_COOKIE_BYTES,
  type SessionStore,
} from "../session/index.js";
import {
  clearFormDrafts,
  FormDraftCookiesContext,
  hasFormDraftCookie,
  withoutFormDraftCookies,
  type FormDraftCookies,
} from "./draft.js";

type Fields = { message: string; name: string };

const KEY = "encouragement:1";
const STORED_KEY = `form-draft:${KEY}`;

const schema: StandardSchemaV1<Fields, Fields> = {
  "~standard": {
    validate: (value) =>
      isPlainObject(value) && isString(value.name) && isString(value.message)
        ? { value: { message: value.message, name: value.name } }
        : { issues: [{ message: "Not the form's values" }] },
    vendor: "test",
    version: 1,
  },
};

type Seen = { name: string; restored: boolean };

/** Controlled fields (as the apps' shadcn `FormField`s are), so the server's HTML carries the values. */
function CookieDraftForm(props: { onRender: (seen: Seen) => void }) {
  const form = useStandardForm({
    defaultValues: { message: "", name: "" },
    schema,
    unsaved: { draft: KEY, omit: [] },
  });
  props.onRender({ name: form.getValues("name"), restored: form.draft?.restored === true });
  return (
    <>
      <Controller
        control={form.control}
        name="name"
        render={({ field }) => <input aria-label="Name" {...field} />}
      />
      <Controller
        control={form.control}
        name="message"
        render={({ field }) => <textarea aria-label="Message" {...field} />}
      />
      <p>{form.draft?.restored ? "Restored" : "Fresh"}</p>
    </>
  );
}

function withDrafts(drafts: FormDraftCookies, children: ReactNode) {
  return <FormDraftCookiesContext value={drafts}>{children}</FormDraftCookiesContext>;
}

/** The request's side: a `Cookie` header, read-only, as `session` is on the server. */
function requestSession(cookie: string): SessionStore {
  return createCookieSession(() => ({ read: () => cookie, secure: true, write: null }));
}

function draftJson(values: Partial<Fields>) {
  return JSON.stringify({ savedAt: Date.now(), values });
}

/** A draft cookie in the browser, until disposed (which unmounts and clears every draft). */
function draftCookieOf(values: Partial<Fields>): Disposable {
  documentSession.setItem(STORED_KEY, draftJson(values));
  return {
    [Symbol.dispose]() {
      cleanup();
      clearFormDrafts();
      sessionStorage.clear();
    },
  };
}

/**
 * Renders the form on the "server" with `drafts.server`, then hydrates that
 * HTML in the browser with `drafts.client`: what the first client render
 * saw, the server's HTML, and any hydration error.
 */
type ServerRenderedPage = Disposable & {
  clientSeen: Array<Seen>;
  html: string;
  recoverable: Mock;
  serverSeen: Array<Seen>;
};

async function serverRenderThenHydrate(drafts: {
  client: FormDraftCookies;
  server: FormDraftCookies;
}): Promise<ServerRenderedPage> {
  const serverSeen: Array<Seen> = [];
  const html = renderToString(
    withDrafts(drafts.server, <CookieDraftForm onRender={(seen) => serverSeen.push(seen)} />),
  );
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const clientSeen: Array<Seen> = [];
  const recoverable = vi.fn();
  const root = await act(() =>
    hydrateRoot(
      container,
      withDrafts(drafts.client, <CookieDraftForm onRender={(seen) => clientSeen.push(seen)} />),
      { onRecoverableError: recoverable },
    ),
  );
  return {
    clientSeen,
    html,
    recoverable,
    serverSeen,
    [Symbol.dispose]() {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

test("a page whose server reads draft cookies renders the draft, and hydration matches: no flash", async () => {
  using _cookie = draftCookieOf({ message: "Vi längtar!", name: "Mormor" });
  // The request carries what the browser holds.
  const cookieHeader = document.cookie;
  using page = await serverRenderThenHydrate({
    client: { readOnServer: () => true, session: documentSession },
    server: { readOnServer: () => true, session: requestSession(cookieHeader) },
  });

  expect(page.serverSeen[0]).toEqual({ name: "Mormor", restored: true });
  expect(page.html).toContain('value="Mormor"');
  expect(page.html).toContain("Vi längtar!");
  expect(page.html).toContain("Restored");
  // The very first client render already has it: nothing to fill in after mount.
  expect(page.clientSeen[0]).toEqual({ name: "Mormor", restored: true });
  expect(page.recoverable).not.toHaveBeenCalled();
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Mormor");
});

test("a page whose server must not read them (one the CDN shares) renders the defaults, and the draft fills in after", async () => {
  using _cookie = draftCookieOf({ name: "Mormor" });
  // The server entry strips draft cookies from such a request, and the page says it doesn't read them.
  using page = await serverRenderThenHydrate({
    client: { readOnServer: () => false, session: documentSession },
    server: { readOnServer: () => false, session: requestSession("") },
  });

  expect(page.html).toContain('value=""');
  expect(page.html).toContain("Fresh");
  expect(page.clientSeen[0]).toEqual({ name: "", restored: false });
  await waitFor(() => {
    expect(screen.getByText("Restored")).toBeTruthy();
  });
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Mormor");
  expect(page.recoverable).not.toHaveBeenCalled();
});

test("a page that doesn't read them ignores a draft cookie the server got anyway", async () => {
  using _cookie = draftCookieOf({ name: "Mormor" });
  // The request carries what the browser holds.
  const cookieHeader = document.cookie;
  using page = await serverRenderThenHydrate({
    client: { readOnServer: () => false, session: documentSession },
    server: { readOnServer: () => false, session: requestSession(cookieHeader) },
  });

  expect(page.html).not.toContain("Mormor");
  expect(page.recoverable).not.toHaveBeenCalled();
});

test("typing writes the draft to a cookie, not sessionStorage", async () => {
  using _cookie = draftCookieOf({});
  documentSession.removeItem(STORED_KEY);
  render(
    withDrafts(
      { readOnServer: () => true, session: documentSession },
      <CookieDraftForm onRender={() => {}} />,
    ),
  );

  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Morfar" } });
  await waitFor(() => {
    expect(documentSession.getItem(STORED_KEY)).toContain("Morfar");
  });
  expect(sessionStorage.getItem(STORED_KEY)).toBeNull();

  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "" } });
  await waitFor(() => {
    expect(documentSession.getItem(STORED_KEY)).toBeNull();
  });
});

test("a draft too big for a cookie goes to sessionStorage instead, and still fills in", async () => {
  using _cookie = draftCookieOf({ name: "Mormor" });
  const drafts: FormDraftCookies = { readOnServer: () => true, session: documentSession };
  render(withDrafts(drafts, <CookieDraftForm onRender={() => {}} />));

  const letter = "Kära lilla du, vi längtar så efter dig. ".repeat(MAX_COOKIE_BYTES / 30);
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: letter } });
  await waitFor(() => {
    expect(sessionStorage.getItem(STORED_KEY)).toContain("Kära lilla du");
  });
  // The smaller cookie it had is gone, so an old version never wins.
  expect(documentSession.getItem(STORED_KEY)).toBeNull();

  cleanup();
  render(withDrafts(drafts, <CookieDraftForm onRender={() => {}} />));
  expect(screen.getByLabelText<HTMLTextAreaElement>("Message").value).toBe(letter);
});

test("clearFormDrafts removes draft cookies and keeps every other cookie", () => {
  using _cookie = draftCookieOf({ name: "Mormor" });
  documentSession.setItem("PARAGLIDE_LOCALE", "sv");

  clearFormDrafts();

  expect(documentSession.getItem(STORED_KEY)).toBeNull();
  expect(documentSession.getItem("PARAGLIDE_LOCALE")).toBe("sv");
  documentSession.removeItem("PARAGLIDE_LOCALE");
});

test("with sessionStorage refused, drafts still go to cookies, and clearFormDrafts still clears them", async () => {
  using _cookie = draftCookieOf({ name: "Mormor" });
  const refused = vi.spyOn(window, "sessionStorage", "get").mockImplementation(() => {
    throw new DOMException("Refused", "SecurityError");
  });
  using _refused = { [Symbol.dispose]: () => refused.mockRestore() } satisfies Disposable;
  const drafts: FormDraftCookies = { readOnServer: () => true, session: documentSession };
  render(withDrafts(drafts, <CookieDraftForm onRender={() => {}} />));
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Mormor");

  clearFormDrafts();
  expect(documentSession.getItem(STORED_KEY)).toBeNull();
});

test("without a draft cookie, one sessionStorage can't read is no draft", () => {
  using _cookie = draftCookieOf({});
  documentSession.removeItem(STORED_KEY);
  const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Refused", "SecurityError");
  });
  using _refused = { [Symbol.dispose]: () => getItem.mockRestore() } satisfies Disposable;
  render(
    withDrafts(
      { readOnServer: () => true, session: documentSession },
      <CookieDraftForm onRender={() => {}} />,
    ),
  );
  expect(screen.getByText("Fresh")).toBeTruthy();
});

test("withoutFormDraftCookies strips the draft cookies and nothing else", () => {
  const request = new Request("https://example.test/book/x", {
    headers: {
      cookie: "a=1; form-draft%3Abooking%3A1=eyJ9; better-auth.session=s; form-draft%3Asignup=e30",
    },
  });
  expect(hasFormDraftCookie(request.headers.get("cookie"))).toBe(true);

  const stripped = withoutFormDraftCookies(request);
  expect(stripped.headers.get("cookie")).toBe("a=1; better-auth.session=s");
  expect(hasFormDraftCookie(stripped.headers.get("cookie"))).toBe(false);
  expect(stripped.url).toBe(request.url);

  const onlyDrafts = new Request("https://example.test/", {
    headers: { cookie: "form-draft%3Asignup=e30" },
  });
  expect(withoutFormDraftCookies(onlyDrafts).headers.has("cookie")).toBe(false);
  const none = new Request("https://example.test/", { headers: { cookie: "a=1" } });
  expect(withoutFormDraftCookies(none)).toBe(none);
  const noCookies = new Request("https://example.test/");
  expect(withoutFormDraftCookies(noCookies)).toBe(noCookies);
  expect(hasFormDraftCookie(null)).toBe(false);
});
