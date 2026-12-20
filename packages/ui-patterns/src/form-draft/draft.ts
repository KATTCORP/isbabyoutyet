/**
 * Form drafts: what a react-hook-form form with `useFormDraft` holds is kept
 * as it is typed and filled back in when the form mounts again (after in-app
 * navigation or a reload). Kept in `sessionStorage`, or, under a
 * `FormDraftCookies` context, in cookies the server can read too (and in
 * `sessionStorage` when a draft is too big for one).
 *
 * Audited seam: it owns a debounce timer, the tab's `sessionStorage` and
 * the draft cookies. The timer and the "restored" flag live in a store made
 * once per form (`useState`), read with `useSyncExternalStore`. A render
 * fills the draft in as the form is made, so the fields never show the
 * defaults first: a client render that isn't hydrating from what is stored,
 * a server render (and its hydration) from the draft cookie, where the page
 * reads them. Otherwise, while hydrating, one effect fills it in after
 * mount. That effect also subscribes to the form's values.
 */
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import {
  isJsonObjectValue,
  parseJsonBoolean,
  parseJsonNumber,
  parseJsonString,
  type JsonObject,
  type JsonValue,
} from "@workspace/runtime/json";

import { documentSession, parseCookieHeader, type SessionStore } from "../session/index.js";

/** How long after the last change a draft is written. */
const DRAFT_SAVE_DELAY_MS = 500;

/**
 * A draft older than this is dropped instead of filled in; so is one saved
 * more than this ahead of now (a browser clock ahead of the server's is
 * fine: both sides must agree while hydrating).
 */
const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Which draft `useFormDraft` keeps. */
export type FormDraftOptions<TInput extends FieldValues> = {
  /** The `sessionStorage` key: one per thing being made, e.g. `booking:<courseId>`. */
  draft: string;
  /** Fields never written (a password, a consent box); `[]` for none. */
  omit: ReadonlyArray<keyof TInput & string>;
};

/**
 * A draft form's draft (`form.draft` from `useStandardForm`), for the note
 * the form shows once it filled a draft back in.
 */
export type FormDraftHandle = {
  /** Drop the draft and put the form back to its default values. */
  clear: () => void;
  /** The form was filled in from a draft (until it is cleared or submitted). */
  restored: boolean;
};

/** What `useFormDraft` gives `useStandardForm`. */
export type FormDraftStorage = {
  /** The draft's handle; `null` without a draft. */
  handle: FormDraftHandle | null;
  /** Deletes the draft after a successful submit, mounted or not. */
  submitted: () => void;
};

/**
 * Drafts in cookies, so the server renders them: `FormProvider`'s
 * `drafts`. Without it, drafts live in `sessionStorage` only.
 */
export type FormDraftCookies = {
  /**
   * Whether this page's server render read the draft cookies. Called while
   * the server renders and while the browser hydrates, so it must give the
   * same answer for the same page on both sides (an app decides it from the
   * path, and its server entry strips draft cookies from every other request).
   */
  readOnServer: () => boolean;
  /** The cookie store: `session` from `@workspace/ui-patterns/session`. */
  session: SessionStore;
};

/** `FormProvider`'s `drafts`, `null` without. */
export const FormDraftCookiesContext = createContext<FormDraftCookies | null>(null);

/** What is written: when, and the values less the omitted fields. */
type StoredDraft = { savedAt: number; values: JsonObject };

/** A value as JSON keeps it, which is all a draft keeps. */
function toJson<V>(value: V): JsonValue {
  return JSON.parse(JSON.stringify(value) ?? "null");
}

/** `null` without storage: on the server (no `window`), or where the browser refuses it. */
function draftStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Every draft's storage key starts with this, so {@link clearFormDrafts} finds them all. */
const KEY_PREFIX = "form-draft:";

/**
 * Removes every form draft in this browser: this tab's `sessionStorage`
 * and the draft cookies. On sign-out, so the next person signing in on
 * this browser never sees what the last one typed.
 */
export function clearFormDrafts() {
  try {
    const storage = draftStorage();
    const keys =
      storage === null
        ? []
        : Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (key?.startsWith(KEY_PREFIX)) {
        storage?.removeItem(key);
      }
    }
  } catch {
    // Storage that throws keeps no drafts.
  }
  try {
    for (const key of documentSession.keys()) {
      if (key.startsWith(KEY_PREFIX)) {
        documentSession.removeItem(key);
      }
    }
  } catch {
    // No `document` (the server): no cookies to remove.
  }
}

/** Whether a `Cookie` header carries a form draft. */
export function hasFormDraftCookie(cookie: string | null) {
  return parseCookieHeader(cookie ?? "").some(([name]) => name.startsWith(KEY_PREFIX));
}

/**
 * `request` without its form-draft cookies: what a server entry hands the
 * app for every page that must not read them (one the CDN may share, an
 * API call), so they can't end up in a shared response or a log.
 */
export function withoutFormDraftCookies(request: Request) {
  const cookie = request.headers.get("cookie");
  if (!hasFormDraftCookie(cookie)) {
    return request;
  }
  const kept = (cookie ?? "")
    .split(";")
    .map((pair) => pair.trim())
    .filter((pair) => !hasFormDraftCookie(pair));
  const headers = new Headers(request.headers);
  if (kept.length === 0) {
    headers.delete("cookie");
  } else {
    headers.set("cookie", kept.join("; "));
  }
  return new Request(request, { headers });
}

function removeDraft(key: string, cookies: FormDraftCookies | null) {
  try {
    draftStorage()?.removeItem(key);
  } catch {
    // Storage that throws keeps nothing to remove.
  }
  cookies?.session.removeItem(key);
}

function kindOf(value: JsonValue) {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  if (isJsonObjectValue(value)) {
    return "object";
  }
  if (parseJsonString(value) !== null) {
    return "string";
  }
  return parseJsonBoolean(value) === null ? "number" : "boolean";
}

function sameValue(a: JsonValue, b: JsonValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index] ?? null));
  }
  if (isJsonObjectValue(a) && isJsonObjectValue(b)) {
    const fields = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...fields].every((field) => sameValue(a[field] ?? null, b[field] ?? null));
  }
  return a === b;
}

/** Nothing typed: blank text, unticked, empty lists, all the way down. */
function isBlank(value: JsonValue): boolean {
  if (Array.isArray(value)) {
    return value.every(isBlank);
  }
  if (isJsonObjectValue(value)) {
    return Object.values(value).every(isBlank);
  }
  const text = parseJsonString(value);
  if (text !== null) {
    return text.trim() === "";
  }
  return value === null || parseJsonBoolean(value) === false;
}

/** The fields a draft keeps: every field the defaults have, less the omitted ones. */
type DraftFields = { defaults: JsonObject; omit: ReadonlyArray<string> };

function keptFields(values: JsonObject, fields: DraftFields): JsonObject {
  return Object.fromEntries(
    Object.keys(fields.defaults)
      .filter((field) => !fields.omit.includes(field))
      .flatMap((field) => {
        const value = values[field];
        return value === undefined ? [] : [[field, value]];
      }),
  );
}

/**
 * The stored draft's values over the defaults, or `null` when there is none
 * or it can't be trusted: not JSON, not `{ savedAt, values }`, older than
 * {@link DRAFT_MAX_AGE_MS} (either way: clocks differ), or a field whose kind (text,
 * list, …) differs from its default's. Omitted and unknown fields are ignored.
 */
function parseDraft(raw: string, fields: DraftFields): JsonObject | null {
  let stored: JsonValue = null;
  try {
    stored = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isJsonObjectValue(stored)) {
    return null;
  }
  const savedAt = parseJsonNumber(stored.savedAt ?? null);
  const values = stored.values ?? null;
  if (savedAt === null || !isJsonObjectValue(values)) {
    return null;
  }
  const age = Date.now() - savedAt;
  if (!(Math.abs(age) <= DRAFT_MAX_AGE_MS)) {
    return null;
  }
  const kept = keptFields(values, fields);
  const mismatched = Object.entries(kept).some(([field, value]) => {
    const fallback = fields.defaults[field] ?? null;
    return fallback !== null && kindOf(value) !== kindOf(fallback);
  });
  return mismatched ? null : { ...fields.defaults, ...kept };
}

/**
 * The stored draft under `key` as written, or `null`: a string, so a stable
 * snapshot. The cookie first, then `sessionStorage` (a draft too big for a
 * cookie, or one kept before drafts moved to cookies).
 */
function storedDraft(key: string, cookies: FormDraftCookies | null) {
  const cookie = cookies?.session.getItem(key) ?? null;
  if (cookie !== null) {
    return cookie;
  }
  try {
    return draftStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** The draft the server rendered: its cookie, where the page reads them; else `null`. */
function serverDraft(key: string, cookies: FormDraftCookies | null) {
  return cookies !== null && cookies.readOnServer() ? cookies.session.getItem(key) : null;
}

/** Where a draft is, besides its key. */
type DraftStorageOptions = DraftFields & { cookies: FormDraftCookies | null };

/** The draft `raw` over the defaults; a draft that can't be used is removed. */
function usableDraft(key: string, draft: DraftStorageOptions & { raw: string | null }) {
  if (draft.raw === null) {
    return null;
  }
  const values = parseDraft(draft.raw, draft);
  if (values === null) {
    removeDraft(key, draft.cookies);
  }
  return values;
}

function readDraft(key: string, draft: DraftStorageOptions) {
  return usableDraft(key, { ...draft, raw: storedDraft(key, draft.cookies) });
}

/** Storage has no events for this tab's own writes; the snapshot is read on each render. */
function noSubscription() {
  return () => {};
}

/**
 * Writes `raw` into its cookie, or removes the cookie and says no when it
 * is too big for one: then the server can't render it.
 */
function fitsCookie(cookies: FormDraftCookies, draft: { key: string; raw: string }) {
  try {
    cookies.session.setItem(draft.key, draft.raw);
    return true;
  } catch {
    cookies.session.removeItem(draft.key);
    return false;
  }
}

/**
 * Writes the values as the draft, or removes it when they are blank or the
 * defaults. Into its cookie when there is one and it fits, else into
 * `sessionStorage`; the other copy goes.
 */
function writeDraft(key: string, draft: DraftStorageOptions & { values: JsonObject }) {
  const kept = keptFields(draft.values, draft);
  if (isBlank(kept) || sameValue(kept, keptFields(draft.defaults, draft))) {
    removeDraft(key, draft.cookies);
    return;
  }
  const stored: StoredDraft = { savedAt: Date.now(), values: kept };
  const raw = JSON.stringify(stored);
  if (draft.cookies !== null && fitsCookie(draft.cookies, { key, raw })) {
    try {
      draftStorage()?.removeItem(key);
    } catch {
      // Storage that throws keeps no older copy.
    }
    return;
  }
  try {
    draftStorage()?.setItem(key, raw);
  } catch {
    // Best effort: a full or refused storage keeps no draft.
  }
}

/** One form's debounce timer and "restored" flag, outside React. */
type DraftStore = {
  cancel: () => void;
  flush: () => void;
  isRestored: () => boolean;
  schedule: (write: () => void) => void;
  setRestored: (next: boolean) => void;
  subscribe: (listener: () => void) => () => void;
};

function createDraftStore(): DraftStore {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: (() => void) | null = null;
  let restored = false;
  const listeners = new Set<() => void>();
  const cancel = () => {
    clearTimeout(timer);
    pending = null;
  };
  return {
    cancel,
    /** Runs a write that is still waiting for the delay now. */
    flush: () => {
      const write = pending;
      cancel();
      write?.();
    },
    isRestored: () => restored,
    /** Runs `write` once nothing changed for {@link DRAFT_SAVE_DELAY_MS}. */
    schedule: (write: () => void) => {
      cancel();
      pending = write;
      timer = setTimeout(() => {
        pending = null;
        write();
      }, DRAFT_SAVE_DELAY_MS);
    },
    setRestored: (next: boolean) => {
      restored = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Keeps what `form` holds as a draft under `options.draft` (in
 * `sessionStorage`, or a cookie under {@link FormDraftCookiesContext}):
 * fills it back in (on the first render, or after mount when hydrating a
 * page whose server could not read it), writes it
 * {@link DRAFT_SAVE_DELAY_MS} after the values last changed (and at
 * unmount), and deletes it after a successful submit (no error thrown, none
 * set with `setError`). With `options` `null`, keeps nothing and returns
 * `null`. `useStandardForm` calls it.
 */
export function useFormDraft<TInput extends FieldValues, TContext, TOutput>(
  form: UseFormReturn<TInput, TContext, TOutput>,
  options: FormDraftOptions<TInput> | null,
): FormDraftStorage {
  const key = options === null ? null : KEY_PREFIX + options.draft;
  const { subscribe } = form;
  const cookies = useContext(FormDraftCookiesContext);

  const fields = (): DraftStorageOptions => {
    const defaults = toJson(form.formState.defaultValues);
    return {
      cookies,
      defaults: isJsonObjectValue(defaults) ? defaults : {},
      omit: options?.omit ?? [],
    };
  };
  // The stored draft, read during render. While the server renders and
  // while hydrating, React takes the server's snapshot: the draft cookie on
  // a page whose server reads them, else nothing (the server has no
  // `sessionStorage`), so the HTML matches and the effect below fills the
  // draft in instead.
  const stored = useSyncExternalStore(
    noSubscription,
    () => (key === null ? null : storedDraft(key, cookies)),
    () => (key === null ? null : serverDraft(key, cookies)),
  );
  // The draft goes into the values before the first render of the fields,
  // so they never show the defaults first: on a client render that isn't
  // hydrating (in-app navigation to the form), and on a server render that
  // read the draft cookie (and the hydration of it). The defaults stay the
  // defaults. Once, when the form is made: nothing subscribes to it yet.
  const [store] = useState(() => {
    const created = createDraftStore();
    const draft = key === null ? null : usableDraft(key, { ...fields(), raw: stored });
    if (draft !== null) {
      form.reset((current) => ({ ...current, ...draft }), { keepDefaultValues: true });
      created.setRestored(true);
    }
    return created;
  });
  // The server's render filled it in too when it read the cookie.
  const restored = useSyncExternalStore(store.subscribe, store.isRestored, store.isRestored);
  const restore = useEffectEvent((draftKey: string) => {
    const draft = readDraft(draftKey, fields());
    if (draft === null) {
      return;
    }
    // Each stored field was checked against its default's kind (text, list, …).
    form.reset((current) => ({ ...current, ...draft }), { keepDefaultValues: true });
    store.setRestored(true);
  });
  const write = useEffectEvent((draftKey: string) => {
    const values = toJson(form.getValues());
    writeDraft(draftKey, { ...fields(), values: isJsonObjectValue(values) ? values : {} });
  });

  useEffect(() => {
    if (key === null) {
      return;
    }
    // After hydration; a non-hydrating render filled it in already.
    if (!store.isRestored()) {
      restore(key);
    }
    const stopWriting = subscribe({
      callback: () => {
        store.schedule(() => {
          write(key);
        });
      },
      formState: { values: true },
    });
    // A submit that ends successful, as RHF decides it (no error thrown, none
    // set by the handler: a refused save sets one), deletes the draft.
    // RHF counts a submit once it ends (0 at mount); a reset puts it back to 0.
    let submits = 0;
    const stopWatchingSubmits = subscribe({
      callback: (state) => {
        const count = state.submitCount ?? 0;
        const ended = count > submits;
        submits = count;
        if (ended && state.isSubmitSuccessful === true) {
          store.cancel();
          removeDraft(key, cookies);
          store.setRestored(false);
        }
      },
      formState: { submitCount: true },
    });
    return () => {
      stopWriting();
      stopWatchingSubmits();
      store.flush();
    };
  }, [cookies, key, store, subscribe]);

  if (key === null) {
    return { handle: null, submitted: () => {} };
  }
  return {
    handle: {
      clear: () => {
        store.cancel();
        removeDraft(key, cookies);
        form.reset();
        store.setRestored(false);
      },
      restored,
    },
    // Also after the form unmounted (a handler that navigated away), and
    // after the unmount wrote a waiting draft back: this removes it last.
    submitted: () => {
      store.cancel();
      removeDraft(key, cookies);
      store.setRestored(false);
    },
  };
}
