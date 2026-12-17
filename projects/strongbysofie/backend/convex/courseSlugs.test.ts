import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import type { FunctionArgs } from "convex/server";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { CourseRejection } from "./courses";
import schema from "./schema";
import { insertDefaultVenue, modules, registerComponents, signedInUser } from "./test.setup";

type NewCourse = FunctionArgs<typeof api.courses.create>["course"];

type Admin = Awaited<ReturnType<typeof signedInUser>>;

async function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  await insertDefaultVenue(t);
  return t;
}

/** "Mammaträning vår" starting 2027-01-19, a draft whose address the backend makes. */
function course(overrides: Partial<NewCourse>): NewCourse {
  return {
    kind: "mammatraning",
    prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 }],
    slug: null,
    spotsPerSession: 8,
    startDate: "2027-01-19",
    status: "draft",
    summary: { en: "Pads and babies.", sv: "Mittsar och bebisar." },
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    venueId: null,
    weeks: 6,
    ...overrides,
  };
}

async function adminOf(t: Awaited<ReturnType<typeof setup>>) {
  return await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
}

async function slugOf(admin: Admin, id: Id<"courses">) {
  return (await admin.query(api.courses.get, { id }))?.slug;
}

/** The course a public lookup found, and its current slug. */
type Resolved = { id: string; slug: string };

/** Which course and current slug the public lookup finds for `ref`. */
async function resolve(
  t: Awaited<ReturnType<typeof setup>>,
  ref: string,
): Promise<Resolved | null> {
  const found = await t.query(api.courses.getPublicByRef, { ref });
  return found === null ? null : { id: found.id, slug: found.slug };
}

async function historyOf(t: Awaited<ReturnType<typeof setup>>, id: Id<"courses">) {
  return await t.run(async (ctx) => {
    const rows = await ctx.db
      .query("courseSlugHistory")
      .withIndex("by_courseId", (q) => q.eq("courseId", id))
      .collect();
    return rows.map((row) => row.slug);
  });
}

async function rejectionOf(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new Error(`expected a ConvexError, got ${String(rejected)}`);
  }
  // SAFETY: courses.ts throws only `CourseRejection` data from these calls.
  return rejected.data as CourseRejection;
}

test("drafts hold no address: two with the same title share one, and each gets its own on publishing", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const first = await admin.mutation(api.courses.create, { course: course({}) });
  const second = await admin.mutation(api.courses.create, { course: course({}) });
  expect(await slugOf(admin, first)).toBe("mammatraning-var-2027");
  expect(await slugOf(admin, second)).toBe("mammatraning-var-2027");
  // Nobody reaches a draft, by slug or by id.
  expect(await resolve(t, "mammatraning-var-2027")).toBeNull();
  expect(await resolve(t, first)).toBeNull();

  await admin.mutation(api.courses.update, { id: second, patch: { status: "open" } });
  await admin.mutation(api.courses.update, { id: first, patch: { status: "open" } });

  expect(await slugOf(admin, second)).toBe("mammatraning-var-2027");
  expect(await slugOf(admin, first)).toBe("mammatraning-var-2027-2");
  expect(await resolve(t, "mammatraning-var-2027")).toEqual({
    id: second,
    slug: "mammatraning-var-2027",
  });
});

test("a draft's address follows its title and start year on every save", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const id = await admin.mutation(api.courses.create, { course: course({}) });

  await admin.mutation(api.courses.update, {
    id,
    patch: { startDate: "2028-01-18", title: { en: "Spring", sv: "Vårens mammapass" } },
  });

  expect(await slugOf(admin, id)).toBe("varens-mammapass-2028");
  // A draft's addresses were never public, so none is kept.
  expect(await historyOf(t, id)).toEqual([]);
});

test("a past round created as closed reserves its address right away", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const past = course({ startDate: "2020-01-14", status: "closed" });
  const first = await admin.mutation(api.courses.create, { course: past });
  const second = await admin.mutation(api.courses.create, { course: past });

  expect(await slugOf(admin, first)).toBe("mammatraning-var-2020");
  expect(await slugOf(admin, second)).toBe("mammatraning-var-2020-2");
});

test("renaming a published course moves its address; the old one and the id still find it", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const id = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });

  // Edits that make the same address change nothing.
  await admin.mutation(api.courses.update, {
    id,
    patch: { startDate: "2027-01-26", title: { en: "Spring!", sv: "Mammaträning vår" } },
  });
  expect(await slugOf(admin, id)).toBe("mammatraning-var-2027");
  expect(await historyOf(t, id)).toEqual([]);

  await admin.mutation(api.courses.update, {
    id,
    patch: { title: { en: "Postnatal, spring", sv: "Mammapass vår" } },
  });
  await admin.mutation(api.courses.update, { id, patch: { startDate: "2028-01-18" } });

  const current: Resolved = { id, slug: "mammapass-var-2028" };
  expect(await slugOf(admin, id)).toBe("mammapass-var-2028");
  expect(await historyOf(t, id)).toEqual(["mammatraning-var-2027", "mammapass-var-2027"]);
  expect(await resolve(t, "mammatraning-var-2027")).toEqual(current);
  expect(await resolve(t, "mammapass-var-2027")).toEqual(current);
  expect(await resolve(t, "mammapass-var-2028")).toEqual(current);
  expect(await resolve(t, id)).toEqual(current);
});

test("an old address stays its course's own: another course is numbered past it", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const renamed = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });
  await admin.mutation(api.courses.update, {
    id: renamed,
    patch: { title: { en: "Other", sv: "Annat" } },
  });

  const next = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });

  expect(await slugOf(admin, next)).toBe("mammatraning-var-2027-2");
  expect(
    await rejectionOf(
      admin.mutation(api.courses.update, { id: next, patch: { slug: "mammatraning-var-2027" } }),
    ),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SLUG_TAKEN"] });
  expect(await resolve(t, "mammatraning-var-2027")).toEqual({ id: renamed, slug: "annat-2027" });
});

test("renaming back takes the old address back out of the history", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const id = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });
  const original = course({}).title;
  await admin.mutation(api.courses.update, { id, patch: { title: { en: "B", sv: "Bebis" } } });

  await admin.mutation(api.courses.update, { id, patch: { title: original } });

  expect(await slugOf(admin, id)).toBe("mammatraning-var-2027");
  expect(await historyOf(t, id)).toEqual(["bebis-2027"]);
  expect(await resolve(t, "bebis-2027")).toEqual({ id, slug: "mammatraning-var-2027" });
});

test("a published course back to draft keeps its address its own, and takes it again when published", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const id = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });

  await admin.mutation(api.courses.update, { id, patch: { status: "draft" } });
  expect(await resolve(t, "mammatraning-var-2027")).toBeNull();
  expect(await historyOf(t, id)).toEqual(["mammatraning-var-2027"]);
  const other = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });
  expect(await slugOf(admin, other)).toBe("mammatraning-var-2027-2");

  await admin.mutation(api.courses.update, { id, patch: { status: "open" } });

  expect(await slugOf(admin, id)).toBe("mammatraning-var-2027");
  expect(await historyOf(t, id)).toEqual([]);
});

test("a deleted course releases its address and its old ones", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const gone = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });
  await admin.mutation(api.courses.update, {
    id: gone,
    patch: { title: { en: "B", sv: "Bebis" } },
  });
  await admin.mutation(api.courses.remove, { id: gone });

  expect(await resolve(t, "mammatraning-var-2027")).toBeNull();
  expect(await resolve(t, "bebis-2027")).toBeNull();
  expect(await resolve(t, gone)).toBeNull();

  const first = await admin.mutation(api.courses.create, { course: course({ status: "open" }) });
  const second = await admin.mutation(api.courses.create, {
    course: course({ status: "open", title: { en: "B", sv: "Bebis" } }),
  });
  expect(await slugOf(admin, first)).toBe("mammatraning-var-2027");
  expect(await slugOf(admin, second)).toBe("bebis-2027");
});

test("a named address is used as it is, held once published, and the one before it is kept", async () => {
  const t = await setup();
  const admin = await adminOf(t);
  const held = await admin.mutation(api.courses.create, {
    course: course({ slug: "vardagspass", status: "open" }),
  });
  // A draft may name an address someone holds: it holds nothing yet.
  const draft = await admin.mutation(api.courses.create, {
    course: course({ slug: "vardagspass" }),
  });
  expect(await slugOf(admin, draft)).toBe("vardagspass");
  expect(
    await rejectionOf(
      admin.mutation(api.courses.create, {
        course: course({ slug: "vardagspass", status: "open" }),
      }),
    ),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SLUG_TAKEN"] });
  expect(
    await rejectionOf(
      admin.mutation(api.courses.update, {
        id: draft,
        patch: { slug: "vardagspass", status: "open" },
      }),
    ),
  ).toEqual({ code: "COURSE_REJECTED", problems: ["SLUG_TAKEN"] });

  await admin.mutation(api.courses.update, { id: held, patch: { slug: "morgonpass" } });

  expect(await slugOf(admin, held)).toBe("morgonpass");
  expect(await resolve(t, "vardagspass")).toEqual({ id: held, slug: "morgonpass" });
});
