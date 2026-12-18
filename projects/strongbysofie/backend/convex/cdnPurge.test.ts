import { cdnPurgeToken } from "@workspace/cdn-purge";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { CDN_PURGE_APP } from "../src/cacheTags";
import { DEMO_SELLER } from "../src/demoData";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { makeAsyncResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

/**
 * Course writes purge the web app's CDN through `/api/cache/purge`, a
 * stubbed `fetch` here: coalesced, twice, retried, given up, and never
 * locally.
 */

type NewCourse = FunctionArgs<typeof api.courses.create>["course"];

function course(overrides: Partial<NewCourse>): NewCourse {
  return {
    kind: "tjejtraning",
    prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
    slug: null,
    spotsPerSession: 8,
    startDate: "2027-01-19",
    status: "open",
    summary: { en: "Six weeks.", sv: "Sex veckor." },
    title: { en: "Women's muay thai", sv: "Tjejpasset" },
    venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
    weeks: 6,
    ...overrides,
  };
}

/**
 * A backend for `siteUrl` on 12 January 2027 whose web app answers each
 * purge with `reply`, with fake timers and the logs captured.
 */
function setup(siteUrl: string, reply: () => Response = () => Response.json({})) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("SITE_URL", siteUrl);
  const purges = vi.fn<typeof fetch>(async () => reply());
  vi.stubGlobal("fetch", purges);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeAsyncResource({ errors, purges, t }, async () => {
    errors.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

async function marks(t: TestConvex) {
  return await t.run(async (ctx) => await ctx.db.query("cdnPurgeTags").collect());
}

/**
 * Lets `ms` pass, then runs what came due and what that scheduled at once
 * (a flush, its send, the send's acknowledgement).
 */
async function pass(t: TestConvex, ms: number) {
  vi.advanceTimersByTime(ms);
  for (let step = 0; step < 3; step += 1) {
    await t.finishInProgressScheduledFunctions();
    vi.advanceTimersByTime(1);
  }
}

/** Two seconds for a flush, then a minute for each further pass, and one more to see it stop. */
async function passAll(t: TestConvex) {
  await pass(t, 2000);
  for (let minute = 0; minute < 3; minute += 1) {
    await pass(t, 60_000);
  }
}

/** The tags each purge asked for. */
function sentTags(purges: ReturnType<typeof setup>["purges"]) {
  return purges.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).tags);
}

test("a public course's write purges `courses` twice, a minute apart, with the derived token", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  await admin.mutation(api.courses.create, { course: course({}) });
  expect(await marks(backend.t)).toMatchObject([{ acks: 0, tag: "courses", version: 1 }]);

  await pass(backend.t, 2000);
  expect(sentTags(backend.purges)).toEqual([["courses"]]);
  expect(await marks(backend.t)).toMatchObject([{ acks: 1, tag: "courses", version: 1 }]);

  await pass(backend.t, 60_000);
  await pass(backend.t, 60_000);
  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"]]);
  const [url, init] = backend.purges.mock.calls[0] ?? [];
  expect(String(url)).toBe("https://strongbysofie.se/api/cache/purge");
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  expect(new Headers(init?.headers).get("authorization")).toBe(
    `Bearer ${await cdnPurgeToken({ app: CDN_PURGE_APP, secret })}`,
  );
  expect(await marks(backend.t)).toEqual([]);
  expect(await backend.t.run(async (ctx) => await ctx.db.query("cdnPurgeFlush").collect())).toEqual(
    [],
  );
});

test("a burst of writes shares one purge", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  const id = await admin.mutation(api.courses.create, { course: course({}) });
  await admin.mutation(api.courses.create, {
    course: course({ title: { en: "Mums", sv: "Mammaträning" } }),
  });
  await admin.mutation(api.courses.update, { id, patch: { spotsPerSession: 10 } });
  await admin.mutation(api.courses.remove, { id });
  await passAll(backend.t);

  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"]]);
});

test("every course page says whether its prices include VAT: saving another VAT purges `courses`", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  // The first save puts the note on the pages.
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  expect(await marks(backend.t)).toMatchObject([{ tag: "courses", version: 1 }]);
  // Other details aren't on them.
  await admin.mutation(api.settings.saveSeller, { seller: { ...DEMO_SELLER, name: "Sofie AB" } });
  expect(await marks(backend.t)).toMatchObject([{ tag: "courses", version: 1 }]);

  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { ratePercent: 6, registered: true } },
  });
  expect(await marks(backend.t)).toMatchObject([{ tag: "courses", version: 2 }]);
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { ratePercent: 25, registered: true } },
  });
  expect(await marks(backend.t)).toMatchObject([{ tag: "courses", version: 3 }]);
});

test("a draft is on no page: its writes purge nothing until it is published", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  const id = await admin.mutation(api.courses.create, { course: course({ status: "draft" }) });
  await admin.mutation(api.courses.update, { id, patch: { weeks: 8 } });
  expect(await marks(backend.t)).toEqual([]);

  await admin.mutation(api.courses.update, { id, patch: { status: "open" } });
  await passAll(backend.t);
  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"]]);
});

test("a purge sent before another write doesn't count for it", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  const id = await admin.mutation(api.courses.create, { course: course({}) });
  await admin.mutation(api.courses.update, { id, patch: { weeks: 8 } });
  await backend.t.mutation(internal.cdnPurge.acknowledge, {
    marks: [{ tag: "courses", version: 1 }],
  });

  expect(await marks(backend.t)).toMatchObject([{ acks: 0, tag: "courses", version: 2 }]);
});

test("a failed purge is reported and tried again until it works", async () => {
  let answers = 0;
  await using backend = setup("https://strongbysofie.se", () => {
    answers += 1;
    return answers === 1 ? new Response("down", { status: 503 }) : Response.json({});
  });
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  await admin.mutation(api.courses.create, { course: course({}) });
  await passAll(backend.t);

  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"], ["courses"]]);
  expect(await marks(backend.t)).toEqual([]);
});

test("a tag nobody could purge is retried less often, and given up after a day, with an error", async () => {
  const sentAt: Array<number> = [];
  await using backend = setup("https://strongbysofie.se", () => {
    sentAt.push(Date.now());
    return new Response("down", { status: 503 });
  });
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  const written = Date.now();
  await admin.mutation(api.courses.create, { course: course({}) });
  // Each scheduled function as it comes due, so the clock reads its time.
  for (let step = 0; step < 1000 && (await marks(backend.t)).length > 0; step += 1) {
    vi.advanceTimersToNextTimer();
    await backend.t.finishInProgressScheduledFunctions();
  }

  const gaps = sentAt.slice(1).map((at, index) => at - (sentAt[index] ?? at));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(60_000);
  expect(Math.max(...gaps)).toBeLessThanOrEqual(30 * 60_000);
  expect(sentAt.length).toBeLessThan(120);
  // Longer than a course page can be served from the CDN: five minutes fresh, a day stale.
  expect((sentAt.at(-1) ?? 0) - written).toBeGreaterThan(24 * 60 * 60_000 + 5 * 60_000);
  expect(await marks(backend.t)).toEqual([]);
  expect(backend.errors).toHaveBeenCalledWith("cdn_purge.given_up", { tag: "courses" });
});

test("a flush that was cancelled (or failed) doesn't hold later purges up", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });
  await backend.t.run(async (ctx) => {
    const scheduledId = await ctx.scheduler.runAfter(0, internal.cdnPurge.flush, {});
    await ctx.scheduler.cancel(scheduledId);
    await ctx.db.insert("cdnPurgeFlush", { at: Date.now(), scheduledId });
  });

  await admin.mutation(api.courses.create, { course: course({}) });
  await pass(backend.t, 2000);

  expect(sentTags(backend.purges)).toEqual([["courses"]]);
});

test("marks a failed flush left behind are picked up by the cron, which leaves a waiting flush alone", async () => {
  await using backend = setup("https://strongbysofie.se");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  await admin.mutation(api.courses.create, { course: course({}) });
  // The flush fails (here: is cancelled), so its marks have none to come.
  await backend.t.run(async (ctx) => {
    for (const scheduled of await ctx.db.query("cdnPurgeFlush").collect()) {
      await ctx.scheduler.cancel(scheduled.scheduledId);
    }
  });
  await pass(backend.t, 2000);
  expect(backend.purges).not.toHaveBeenCalled();

  await backend.t.mutation(internal.cdnPurge.resume, {});
  await pass(backend.t, 2000);
  expect(sentTags(backend.purges)).toEqual([["courses"]]);

  // The second purge is a minute away; the cron doesn't bring it forward.
  await backend.t.mutation(internal.cdnPurge.resume, {});
  await pass(backend.t, 2000);
  expect(sentTags(backend.purges)).toEqual([["courses"]]);
  await pass(backend.t, 60_000);
  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"]]);

  await backend.t.mutation(internal.cdnPurge.resume, {});
  await pass(backend.t, 60_000);
  expect(sentTags(backend.purges)).toEqual([["courses"], ["courses"]]);
});

test("a developer's machine has no CDN: nothing is marked or sent", async () => {
  await using backend = setup("http://localhost:3004");
  const admin = await signedInUser(backend.t, { email: "sofie@example.com", isAdmin: true });

  await admin.mutation(api.courses.create, { course: course({}) });
  await passAll(backend.t);

  expect(await marks(backend.t)).toEqual([]);
  expect(backend.purges).not.toHaveBeenCalled();
});
