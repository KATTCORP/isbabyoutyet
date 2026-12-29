import { expect, test, vi } from "vitest";
import { redactPersonalData } from "./personal-data.js";
import { initServerSentry, wrapFetchWithSentry } from "./server.workerd.js";
import { settleWaitUntil } from "./test/cloudflareWorkers.js";

const request = new Request("https://sous-vide.test/");

test("without a DSN requests are answered and nothing is sent", async () => {
  const send = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", send);
  using _restore: Disposable = { [Symbol.dispose]: () => vi.unstubAllGlobals() };
  initServerSentry({
    consoleLogs: false,
    dsn: undefined,
    environment: undefined,
    redact: redactPersonalData,
    release: undefined,
  });

  const app = wrapFetchWithSentry({ fetch: () => new Response("page") });

  expect(await (await app.fetch(request)).text()).toBe("page");
  await settleWaitUntil();
  expect(send).not.toHaveBeenCalled();
});

test("a request's error and console lines are sent in waitUntil, redacted", async () => {
  const sent: Array<string> = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(await new Response(init.body).text());
    return new Response("{}");
  });
  vi.spyOn(console, "warn").mockReturnValue();
  using _restore: Disposable = {
    [Symbol.dispose]: () => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    },
  };
  initServerSentry({
    consoleLogs: true,
    dsn: "https://public@example.invalid/1",
    environment: "preview",
    redact: redactPersonalData,
    release: "abc123",
  });
  const app = wrapFetchWithSentry({
    fetch: () => {
      console.warn("mail to anna@x.se bounced");
      throw new Error("render failed for anna@x.se");
    },
  });

  await expect(app.fetch(request)).rejects.toThrow("render failed for");
  await settleWaitUntil();

  const envelopes = sent.join("\n");
  expect(envelopes).toContain('"value":"render failed for [email]"');
  expect(envelopes).toContain('"environment":"preview"');
  expect(envelopes).toContain('"release":"abc123"');
  expect(envelopes).toContain("mail to [email] bounced");
  expect(envelopes).not.toContain("anna@x.se");
});
