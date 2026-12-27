import { expect, test } from "vitest";
import type { SentryRuntimeOptions } from "./initOptions.js";
import { redactPersonalData } from "./personal-data.js";
import { serverInitOptions } from "./server.js";

const runtime: SentryRuntimeOptions = {
  dsn: "https://public@example.invalid/1",
  environment: "production",
  release: "abc123",
};

test("without a DSN the server SDK stays off", () => {
  expect(
    serverInitOptions({
      consoleLogs: { redact: (json) => json },
      dsn: undefined,
      environment: undefined,
      release: undefined,
    }),
  ).toBeNull();
});

test("without console logs it starts with the shared options only", () => {
  const options = serverInitOptions({ ...runtime, consoleLogs: null });

  expect(options).toEqual({
    dsn: runtime.dsn,
    environment: "production",
    release: "abc123",
    tracesSampleRate: 1,
  });
});

test("with console logs it adds the console integration and redacts each log", () => {
  const options = serverInitOptions({
    ...runtime,
    consoleLogs: { redact: (json) => json.replaceAll("SECRET", "[hidden]") },
  });

  expect(Array.isArray(options?.integrations)).toBe(true);
  const integrations = Array.isArray(options?.integrations) ? options.integrations : [];
  expect(integrations.map((integration) => integration.name)).toEqual(["ConsoleLogs"]);
  expect(
    options?.beforeSendLog?.({
      attributes: { url: "/booking/SECRET" },
      level: "error",
      message: "failed at /booking/SECRET",
    }),
  ).toEqual({
    attributes: { url: "/booking/[hidden]" },
    level: "error",
    message: "failed at /booking/[hidden]",
  });
});

test("a log whose text would break JSON is still sent, its strings redacted one by one", () => {
  const options = serverInitOptions({ ...runtime, consoleLogs: { redact: redactPersonalData } });

  expect(
    options?.beforeSendLog?.({
      attributes: { count: 2, "sentry.message.parameter.0": "anna@x.se" },
      level: "warn",
      message: 'booking.failed { note: "line1\nanna@x.se \\" }',
    }),
  ).toEqual({
    attributes: { count: 2, "sentry.message.parameter.0": "[email]" },
    level: "warn",
    message: 'booking.failed { note: "line1\n[email] \\" }',
  });
});

test("Node's experimental warnings are dropped, other lines are still sent and redacted", () => {
  const options = serverInitOptions({ ...runtime, consoleLogs: { redact: redactPersonalData } });

  expect(
    options?.beforeSendLog?.({
      level: "error",
      message:
        "(node:8) ExperimentalWarning: vm.USE_MAIN_CONTEXT_DEFAULT_LOADER is an experimental feature and might change at any time\n(Use `node --trace-warnings ...` to show where the warning was created)",
    }),
  ).toBeNull();
  expect(
    options?.beforeSendLog?.({
      level: "error",
      message: "(node:8) [DEP0040] DeprecationWarning: The `punycode` module is deprecated.",
    }),
  ).toEqual({
    level: "error",
    message: "(node:8) [DEP0040] DeprecationWarning: The `punycode` module is deprecated.",
  });
  expect(
    options?.beforeSendLog?.({
      level: "error",
      message: "anna@x.se saw (node:8) ExperimentalWarning: vm",
    }),
  ).toEqual({ level: "error", message: "[email] saw (node:8) ExperimentalWarning: vm" });
});
