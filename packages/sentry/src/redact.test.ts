import { captureEvent, flush, init } from "@sentry/tanstackstart-react";
import type { ErrorEvent } from "@sentry/tanstackstart-react";
import { expect, test } from "vitest";
import { redactPersonalData } from "./personal-data.js";
import { redactIntegration, redactStrings } from "./redact.js";

// One SDK per test file (a second `init` is skipped): it keeps what it would
// send and sends nothing, and redacts with one function for every test.
const sent: Array<ErrorEvent> = [];
init({
  beforeSend: (event) => {
    sent.push(event);
    return null;
  },
  dsn: "https://public@example.invalid/1",
  integrations: [
    redactIntegration((text) => redactPersonalData(text.replaceAll("SECRET", "[hidden]"))),
  ],
});

/** Captures `event` and answers what reached Sentry. */
async function send(event: Parameters<typeof captureEvent>[0]) {
  sent.length = 0;
  captureEvent(event);
  await flush(1000);
  return sent;
}

test("an event is redacted before it is sent: its message, its breadcrumbs and its URL", async () => {
  const events = await send({
    breadcrumbs: [{ data: { to: "/booking/SECRET" } }],
    message: "failed at /booking/SECRET",
    request: { url: "https://example.test/booking/SECRET" },
  });

  expect(events).toHaveLength(1);
  expect(JSON.stringify(events)).not.toContain("SECRET");
  expect(events[0]?.message).toBe("failed at /booking/[hidden]");
  expect(events[0]?.request?.url).toBe("https://example.test/booking/[hidden]");
});

test("text that would break JSON (a newline, quotes, a backslash) still reaches Sentry, redacted", async () => {
  const events = await send({
    extra: { m: 'line1\nanna@x.se said "hi" \\ 850709-9805' },
    message: "line1\nanna@x.se",
  });

  expect(events).toHaveLength(1);
  expect(events[0]?.message).toBe("line1\n[email]");
  expect(events[0]?.extra).toEqual({ m: 'line1\n[email] said "hi" \\ [personnummer]' });
  // Its trace and timestamps are untouched.
  expect(events[0]?.timestamp).toBeGreaterThan(0);
  expect(events[0]?.contexts?.trace?.trace_id).toMatch(/^[0-9a-f]{32}$/);
});

type Original = {
  "anna@x.se": boolean;
  list: Array<string | number | null | { note: string }>;
  nested: { deeper: { text: string }; timestamp: number };
  same: { note: string };
};

test("every string is redacted, keys too; numbers, booleans and the original stay as they were", () => {
  const shared: Original["same"] = { note: "anna@x.se" };
  const original: Original = {
    "anna@x.se": true,
    list: ["SECRET", 198_507_099_805, null, shared],
    nested: { deeper: { text: "a SECRET" }, timestamp: 1_765_958_400.5 },
    same: shared,
  };

  const redacted = redactStrings(original, (text) =>
    redactPersonalData(text.replaceAll("SECRET", "[hidden]")),
  );

  expect(redacted).toEqual({
    "[email]": true,
    list: ["[hidden]", 198_507_099_805, null, { note: "[email]" }],
    nested: { deeper: { text: "a [hidden]" }, timestamp: 1_765_958_400.5 },
    // One object in two places is copied twice, not taken for a cycle.
    same: { note: "[email]" },
  });
  expect(original.list[0]).toBe("SECRET");
  expect(shared.note).toBe("anna@x.se");
});

type SentAttributes = {
  "params._splat": { type: string; value: Array<string> };
  "params.page": number;
  "params.token": { type: string; value: string };
  span_id: string;
  "url.path.parameter.id": string;
  "web_vital.lcp.element": string;
};

test("a route's bare parameter and an element's text are cut out, a Sentry ID is left alone", () => {
  const attributes: SentAttributes = {
    "params._splat": { type: "array", value: ["astrid", "2027"] },
    "params.page": 850_709,
    "params.token": { type: "string", value: "q7Jc0mVb3xZk" },
    span_id: "00000000deadbeef",
    "url.path.parameter.id": "astrid-2027",
    "web_vital.lcp.element": 'main > img.cover[alt="Photo of "Astrid" [2027]"][title="Astrid"] > a',
  };

  expect(redactStrings(attributes, (text) => text.replaceAll("0", "x"))).toEqual({
    "params._splat": { type: "string", value: "[parameter]" },
    "params.page": "[parameter]",
    "params.token": { type: "string", value: "[parameter]" },
    span_id: "00000000deadbeef",
    "url.path.parameter.id": "[parameter]",
    "web_vital.lcp.element": "main > img.cover[alt][title] > a",
  });
});

type Cyclic = { name: string; self?: Cyclic };

test("a cycle, a parameterized message and a `__proto__` key are copied safely", () => {
  const cyclic: Cyclic = { name: "anna@x.se" };
  cyclic.self = cyclic;
  // What `logger.fmt` makes: a `String` with its template on it.
  const message = Object.assign(Object("hello anna@x.se"), {
    __sentry_template_string__: "hello %s",
  });
  const withProto = JSON.parse('{"__proto__": {"polluted": "anna@x.se"}}');

  const redacted = redactStrings({ cyclic, message, withProto }, redactPersonalData);

  expect(redacted.cyclic).toEqual({ name: "[email]", self: "[Circular]" });
  expect(redacted.message).toBe("hello [email]");
  expect(Object.getOwnPropertyDescriptor(redacted.withProto, "__proto__")?.value).toEqual({
    polluted: "[email]",
  });
  expect(Object.prototype).not.toHaveProperty("polluted");
});

test("errors, maps, sets and big integers are copied with what they hold, redacted", () => {
  const error = Object.assign(new Error("no account anna@x.se"), { code: "E_ANNA" });

  const redacted = redactStrings(
    {
      big: 12n,
      error,
      map: new Map([["anna@x.se", "8507099805"]]),
      set: new Set(["b@y.se"]),
    },
    redactPersonalData,
  );

  expect(redacted).toEqual({
    big: "12n",
    error: {
      code: "E_ANNA",
      message: "no account [email]",
      name: "Error",
      stack: expect.stringContaining("Error: no account [email]"),
    },
    map: [["[email]", "[personnummer]"]],
    set: ["[email]"],
  });
});

test("two keys that redact alike stay two", () => {
  expect(redactStrings({ "a@x.se": 1, "b@y.se": 2, "c@z.se": 3 }, redactPersonalData)).toEqual({
    "[email]": 1,
    "[email] (2)": 2,
    "[email] (3)": 3,
  });
});

type Looping = { id: number; toJSON?: () => { back: Looping } };
type Hostile = { readonly broken: unknown; readonly fine: string };

test("what can't be copied (a getter that throws, a toJSON that never ends) never throws: only that part is lost", () => {
  const looping: Looping = { id: 1 };
  looping.toJSON = () => ({ back: looping });
  const hostile: Hostile = {
    broken: {
      get boom() {
        throw new Error("anna@x.se");
      },
      looping,
      ok: "anna@x.se",
    },
    fine: "anna@x.se",
  };

  expect(redactStrings(hostile, redactPersonalData)).toEqual({
    broken: { boom: "[unserializable]", looping: { back: "[Circular]" }, ok: "[email]" },
    fine: "[email]",
  });
});

type FanOut = { [key: string]: FanOut };
type TreeNode = { children: Array<{ parent: TreeNode }> };
type Huge = { bad: string | undefined; huge: Array<{ email: string }> };

test("an object that refers to itself many times and has a getter that throws is copied in one pass", () => {
  const fanOut: FanOut = {};
  for (let i = 0; i < 8; i++) {
    fanOut[`k${i}`] = fanOut;
  }
  Object.defineProperty(fanOut, "bad", {
    enumerable: true,
    get() {
      throw new Error("anna@x.se");
    },
  });
  // A tree whose nodes point back at their parents, with one bad leaf.
  const root: TreeNode = { children: [] };
  const children = Array.from({ length: 50 }, () => ({ parent: root }));
  root.children = children;
  Object.defineProperty(children[0], "bad", {
    enumerable: true,
    get() {
      throw new Error("x");
    },
  });

  const started = performance.now();
  const copied = redactStrings({ fanOut, root }, redactPersonalData);

  expect(performance.now() - started).toBeLessThan(250);
  expect(copied.fanOut).toEqual({
    bad: "[unserializable]",
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`k${i}`, "[Circular]"])),
  });
  expect(JSON.stringify(copied.root)).toContain('"parent":"[Circular]","bad":"[unserializable]"');
});

test("an error's cause is copied, and a value too large to copy is cut short, not dropped", () => {
  const error = new Error("outer", { cause: new Error("inner anna@x.se") });
  const huge = Array.from({ length: 30_000 }, (_, i) => ({ email: `u${i}@x.se` }));
  const huger: Huge = { bad: undefined, huge };
  Object.defineProperty(huger, "bad", {
    enumerable: true,
    get() {
      throw new Error("x");
    },
  });

  expect(redactStrings({ error }, redactPersonalData).error).toMatchObject({
    cause: { message: "inner [email]" },
    message: "outer",
  });
  const copied = JSON.stringify(redactStrings({ huger }, redactPersonalData));
  expect(copied).toContain("[truncated]");
  expect(copied).not.toContain("@x.se");
});
