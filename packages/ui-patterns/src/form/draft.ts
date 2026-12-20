/**
 * Form drafts: what a `Form` with `guard={{ draft, omit }}` holds is kept in
 * `sessionStorage` as it is typed and filled back in when the form mounts
 * again (after in-app navigation or a reload; closing the tab drops it).
 *
 * Audited seam: it owns a debounce timer and the tab's `sessionStorage`.
 * The timer and the "restored" flag live in a store made once per form
 * (`useState`), read with `useSyncExternalStore`; one effect restores the
 * draft after mount (never during render, so server and client render the
 * same defaults) and subscribes to the form's values.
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

/** How long after the last change a draft is written. */
export const DRAFT_SAVE_DELAY_MS = 500;

/** A draft older than this is dropped instead of filled in. */
export const DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** `Form`'s `guard` for a form that keeps a draft instead of asking before leaving. */
export type FormDraft<TInput extends FieldValues> = {
  /** The `sessionStorage` key: one per thing being edited, e.g. `booking:<courseId>`. */
  draft: string;
  /** Fields never written (a password, a consent box); `[]` for none. */
  omit: ReadonlyArray<keyof TInput & string>;
};

/**
 * What a `Form` does about unsaved edits: nothing (`"off"`), ask before the
 * page is left (`"prompt"`), or keep a draft that comes back (`{ draft, omit }`).
 */
export type FormGuard<TInput extends FieldValues> = "off" | "prompt" | FormDraft<TInput>;

/** For the note a draft form shows once it filled a draft back in. */
export type FormDraftState = {
  /** Drop the draft and put the form back to its default values. */
  clear: () => void;
  /** The form was filled in from a draft (until it is cleared or submitted). */
  restored: boolean;
};

/** What is written: when, and the values less the omitted fields. */
type StoredDraft = { savedAt: number; values: JsonObject };

/** A value as JSON keeps it, which is all a draft keeps. */
function toJson<V>(value: V): JsonValue {
  return JSON.parse(JSON.stringify(value) ?? "null");
}

/** `null` without storage: on the server, or where the browser refuses it. */
function draftStorage(): Storage | null {
  try {
    return globalThis.window === undefined ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function removeDraft(key: string) {
  try {
    draftStorage()?.removeItem(key);
  } catch {
    // Storage that throws keeps nothing to remove.
  }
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
 * {@link DRAFT_MAX_AGE_MS} (or from the future), or a field whose kind (text,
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
  if (!(age >= 0 && age <= DRAFT_MAX_AGE_MS)) {
    return null;
  }
  const kept = keptFields(values, fields);
  const mismatched = Object.entries(kept).some(([field, value]) => {
    const fallback = fields.defaults[field] ?? null;
    return fallback !== null && kindOf(value) !== kindOf(fallback);
  });
  return mismatched ? null : { ...fields.defaults, ...kept };
}

/** The draft under `key`; a draft that can't be used is removed. */
function readDraft(key: string, fields: DraftFields) {
  try {
    const raw = draftStorage()?.getItem(key) ?? null;
    if (raw === null) {
      return null;
    }
    const values = parseDraft(raw, fields);
    if (values === null) {
      removeDraft(key);
    }
    return values;
  } catch {
    return null;
  }
}

/** Writes the values as the draft, or removes it when they are blank or the defaults. */
function writeDraft(key: string, draft: DraftFields & { values: JsonObject }) {
  const kept = keptFields(draft.values, draft);
  if (isBlank(kept) || sameValue(kept, keptFields(draft.defaults, draft))) {
    removeDraft(key);
    return;
  }
  const stored: StoredDraft = { savedAt: Date.now(), values: kept };
  try {
    draftStorage()?.setItem(key, JSON.stringify(stored));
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
 * A `Form`'s draft: with `draft` `null` (`"off"`, `"prompt"`), nothing.
 * Otherwise fills a stored draft back in after mount and writes the values
 * {@link DRAFT_SAVE_DELAY_MS} after they last changed (and at unmount).
 */
export function useFormDraftStorage<TInput extends FieldValues, TContext, TOutput>(props: {
  draft: FormDraft<TInput> | null;
  form: UseFormReturn<TInput, TContext, TOutput>;
}): FormDraftState {
  const [store] = useState(createDraftStore);
  const restored = useSyncExternalStore(store.subscribe, store.isRestored, () => false);
  const key = props.draft?.draft ?? null;
  const { form } = props;
  const { subscribe } = form;

  const fields = (): DraftFields => {
    const defaults = toJson(form.formState.defaultValues);
    return {
      defaults: isJsonObjectValue(defaults) ? defaults : {},
      omit: props.draft?.omit ?? [],
    };
  };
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
    restore(key);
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
          removeDraft(key);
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
  }, [key, store, subscribe]);

  return {
    clear: () => {
      store.cancel();
      if (key !== null) {
        removeDraft(key);
      }
      form.reset();
      store.setRestored(false);
    },
    restored,
  };
}

const noDraft: FormDraftState = { clear: () => {}, restored: false };

/** The nearest `Form`'s draft, set by {@link useFormDraftStorage}. */
export const FormDraftContext = createContext<FormDraftState>(noDraft);

/**
 * The nearest `Form`'s draft, for the note it shows once it filled a draft
 * back in ("We filled in what you wrote last time" and a "Start over"
 * button that calls `clear`). A form without a draft is never `restored`.
 */
export function useFormDraft(): FormDraftState {
  return useContext(FormDraftContext);
}
