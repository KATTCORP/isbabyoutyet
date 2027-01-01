/// <reference types="vite/client" />
import { cdnPurgeToken } from "@workspace/cdn-purge";
import { convexTest } from "convex-test";
import { expect, test, vi } from "vitest";
import { CDN_PURGE_APP } from "../src/cacheTags";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import schema from "./schema";
import { makeAsyncResource } from "./test.resource";
import { modules, registerComponents, createBabyArgs, createEncouragementArgs } from "./test.setup";

test("baby and related writes leave a durable targeted purge job", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  const asAlice = t.withIdentity({ subject: "alice" });

  const created = await asAlice.mutation(
    api.baby.create,
    createBabyArgs({
      dueDate: "2026-09-01",
      name: "Baby Smith",
    }),
  );
  await asAlice.mutation(api.baby.update, {
    id: created.babyId,
    patch: {
      name: "Baby Jones",
    },
  });
  await t.mutation(
    api.encouragements.create,
    createEncouragementArgs({
      authorName: "Grandma",
      babyId: created.babyId,
      message: "We cannot wait!",
      visitorId: "visitor-1",
    }),
  );

  const jobs = await t.run(async (ctx) => {
    return await ctx.db.query("cacheInvalidationJobs").collect();
  });

  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({
    attempts: 0,
    key: `baby:${created.babyId}`,
    tags: [`baby:${created.babyId}`],
  });
  // One job, however many writes: each one after the first asks for a purge
  // after the one in flight.
  expect(jobs[0]?.version).toBeGreaterThan(1);
});

test("a profile's language or time zone change purges the babies its owner's pages inherit from", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  const asAlice = t.withIdentity({ subject: "alice" });
  const asBob = t.withIdentity({ subject: "bob" });
  const pendingKeys = async () => {
    return await t.run(async (ctx) => {
      const jobs = await ctx.db.query("cacheInvalidationJobs").collect();
      return jobs.map((job) => job.key).toSorted();
    });
  };
  const clearJobs = async () => {
    await t.run(async (ctx) => {
      for (const job of await ctx.db.query("cacheInvalidationJobs").collect()) {
        await ctx.db.delete(job._id);
      }
    });
  };

  const first = await asAlice.mutation(
    api.baby.create,
    createBabyArgs({ dueDate: "2026-09-01", name: "Baby Smith" }),
  );
  const second = await asAlice.mutation(
    api.baby.create,
    createBabyArgs({ dueDate: "2027-01-01", name: "Baby Jones" }),
  );
  await asBob.mutation(api.baby.create, createBabyArgs({ dueDate: "2026-09-01", name: "Bobby" }));
  const aliceBabies = [`baby:${first.babyId}`, `baby:${second.babyId}`].toSorted();

  await clearJobs();
  await asAlice.mutation(api.profile.updateLocale, { locale: "sv" });
  expect(await pendingKeys()).toEqual(aliceBabies);

  await clearJobs();
  await asAlice.mutation(api.profile.updateTimeZone, { timeZone: "Asia/Tokyo" });
  expect(await pendingKeys()).toEqual(aliceBabies);

  // Saving the same values changes no page.
  await clearJobs();
  await asAlice.mutation(api.profile.updateLocale, { locale: "sv" });
  await asAlice.mutation(api.profile.updateTimeZone, { timeZone: "Asia/Tokyo" });
  expect(await pendingKeys()).toEqual([]);
});

test("a job purges twice: at once, and again when its watchdog first runs", async () => {
  const t = convexTest(schema, modules);
  registerComponents(t);
  const asAlice = t.withIdentity({ subject: "alice" });
  await asAlice.mutation(
    api.baby.create,
    createBabyArgs({ dueDate: "2026-09-01", name: "Baby Smith" }),
  );
  const pendingJob = async () => {
    return await t.run(async (ctx) => await ctx.db.query("cacheInvalidationJobs").first());
  };
  const job = await pendingJob();
  if (!job) {
    throw new Error("Expected a purge job");
  }

  // The first purge leaves the job for the watchdog.
  await t.mutation(internal.cacheInvalidation.complete, {
    jobId: job._id,
    version: job.version,
  });
  expect(await pendingJob()).toMatchObject({ attempts: 0 });

  await t.mutation(internal.cacheInvalidation.retryPending, { jobId: job._id });
  expect(await pendingJob()).toMatchObject({ attempts: 1 });

  await t.mutation(internal.cacheInvalidation.complete, {
    jobId: job._id,
    version: job.version,
  });
  expect(await pendingJob()).toBeNull();
});

/** A deployed backend whose web app answers each purge with `status`. */
function deployedSite(status: number) {
  vi.stubEnv("SITE_URL", "https://isbabyoutyet.example");
  const purges = vi.fn<typeof fetch>(async () => new Response("answer", { status }));
  vi.stubGlobal("fetch", purges);
  return makeAsyncResource({ purges }, async () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
}

type BabyWithJob = {
  job: Doc<"cacheInvalidationJobs">;
  t: ReturnType<typeof convexTest>;
};

async function babyWithJob(): Promise<BabyWithJob> {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await t
    .withIdentity({ subject: "alice" })
    .mutation(api.baby.create, createBabyArgs({ dueDate: "2026-09-01", name: "Baby Smith" }));
  const job = await t.run(async (ctx) => await ctx.db.query("cacheInvalidationJobs").first());
  if (!job) {
    throw new Error("Expected a purge job");
  }
  return { job, t };
}

test("a job asks the web app to purge its tags, signed with the token both derive", async () => {
  await using site = deployedSite(200);
  const { job, t } = await babyWithJob();

  await t.action(internal.cacheInvalidation.purge, { jobId: job._id });

  const [url, init] = site.purges.mock.calls[0] ?? [];
  expect(String(url)).toBe("https://isbabyoutyet.example/api/cache/purge");
  expect(init?.body).toBe(JSON.stringify({ tags: job.tags }));
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  expect(new Headers(init?.headers).get("authorization")).toBe(
    `Bearer ${await cdnPurgeToken({ app: CDN_PURGE_APP, secret })}`,
  );
});

test("WEB_BACKEND_SECRET signs a purge instead, once it is set", async () => {
  await using site = deployedSite(200);
  vi.stubEnv("WEB_BACKEND_SECRET", "purge-secret");
  const { job, t } = await babyWithJob();

  await t.action(internal.cacheInvalidation.purge, { jobId: job._id });

  const [, init] = site.purges.mock.calls[0] ?? [];
  expect(new Headers(init?.headers).get("authorization")).toBe(
    `Bearer ${await cdnPurgeToken({ app: CDN_PURGE_APP, secret: "purge-secret" })}`,
  );
});

test("a purge the web app refuses fails, and the job stays for the watchdog", async () => {
  await using _site = deployedSite(503);
  const { job, t } = await babyWithJob();

  await expect(t.action(internal.cacheInvalidation.purge, { jobId: job._id })).rejects.toThrow(
    /answered 503: answer/,
  );
  expect(
    await t.run(async (ctx) => await ctx.db.get("cacheInvalidationJobs", job._id)),
  ).not.toBeNull();
});
