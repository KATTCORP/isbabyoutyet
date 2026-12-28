import { api, components, internal } from "@isbabyoutyet/backend/convex/_generated/api";
import type { Id } from "@isbabyoutyet/backend/convex/_generated/dataModel";
import { testPhotoBlob } from "@isbabyoutyet/backend/convex/test.setup";
import { isJsonObjectValue, parseOptionalString } from "@workspace/runtime/json";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { ConvexTestHarness } from "@/test/convexTestHarness";

export type SeededBaby = {
  babyId: Id<"baby">;
  publicId: string;
};

/** Creates a baby owned by the harness identity (must already be set). */
export async function seedOwnedBaby(
  harness: ConvexTestHarness,
  opts: {
    dueDate: string | null;
    name: string;
  },
): Promise<SeededBaby> {
  const created = await harness.client.mutation(api.baby.create, {
    birthJourney: "labor",
    dueDate: opts.dueDate,
    dueDateDisplayMode: opts.dueDate ? "exact" : "message",
    name: opts.name,
    publicDueDateText: null,
    theme: null,
  });
  return {
    // SAFETY: Seeded convex-test document id.
    babyId: created.babyId as Id<"baby">,
    publicId: created.publicId,
  };
}

/**
 * Stores the Better Auth user and profile a sign-up would and returns the
 * user's id, without going through Better Auth: each new backend's first
 * sign-up makes an RSA key and hashes a password, about 300 ms per test.
 * The user has no password; the backend's tests cover signing up and in.
 */
export async function createTestUser(
  harness: ConvexTestHarness,
  opts: {
    email: string;
    name: string;
  },
) {
  const now = Date.now();
  const created: unknown = await harness.t.mutation(components.betterAuth.adapter.create, {
    input: {
      data: {
        createdAt: now,
        email: opts.email,
        emailVerified: false,
        name: opts.name,
        updatedAt: now,
      },
      model: "user",
    },
  });
  const userId = isJsonObjectValue(created) ? parseOptionalString(created["_id"]) : null;
  if (userId === null) {
    throw new Error("expected the created user's id");
  }
  await harness.t.mutation(internal.profileBootstrap.ensureUserProfileForAuthUserMutation, {
    localeHint: null,
    timeZoneHint: null,
    userId,
  });
  return userId;
}

export async function storeTestBlob(harness: ConvexTestHarness) {
  return await harness.t.run(async (ctx) => {
    return await ctx.storage.store(testPhotoBlob());
  });
}

/**
 * Runs the photo-derivative actions a photo mutation scheduled. convex-test
 * rejects storage writes from overlapping actions, so seeds settle one photo
 * before the next.
 */
export async function settleScheduledFunctions(harness: ConvexTestHarness) {
  await harness.t.finishAllScheduledFunctions(() => {});
}

type SeededBabyWithPhoto = SeededBaby & {
  photoId: Id<"_storage">;
};

/** Creates a baby with a page photo stored in the in-memory Convex backend. */
export async function seedBabyWithPhoto(
  harness: ConvexTestHarness,
  opts: {
    dueDate: string | null;
    name: string;
  },
): Promise<SeededBabyWithPhoto> {
  const baby = await seedOwnedBaby(harness, opts);
  const photoId = await storeTestBlob(harness);
  await harness.client.mutation(api.baby.updatePhoto, {
    babyId: baby.babyId,
    photoId,
  });
  await settleScheduledFunctions(harness);
  return {
    ...baby,
    photoId,
  };
}

type SeededPhotoUpdate = {
  photoId: Id<"_storage">;
  updateId: FunctionReturnType<typeof api.updates.post>;
};

/** Posts a timeline update with a photo and returns the update id. */
export async function seedTimelineUpdateWithPhoto(
  harness: ConvexTestHarness,
  opts: {
    babyId: Id<"baby">;
    message: string;
  },
): Promise<SeededPhotoUpdate> {
  const photoId = await storeTestBlob(harness);
  const updateId = await harness.client.mutation(api.updates.post, {
    babyId: opts.babyId,
    message: opts.message,
    milestone: null,
    occurredAt: null,
    photoId,
  });
  await settleScheduledFunctions(harness);
  return { photoId, updateId };
}

/** Registers push subscriptions for a baby (manager-only count query). */
export async function seedPushSubscriptions(
  harness: ConvexTestHarness,
  opts: {
    babyId: Id<"baby">;
    count: number;
  },
) {
  for (let index = 0; index < opts.count; index += 1) {
    await harness.client.mutation(api.pushSubscriptions.subscribe, {
      auth: "private-auth-secret",
      babyId: opts.babyId,
      endpoint: `https://push.example/subscription-${index}`,
      p256dh: "public-key",
      userAgent: "vitest",
    });
  }
}

/** Posts a labor_started milestone so getScheduledNotifications returns a pending row. */
export async function seedPendingLaborNotification(
  harness: ConvexTestHarness,
  opts: {
    babyId: Id<"baby">;
  },
) {
  await harness.client.mutation(api.updates.post, {
    babyId: opts.babyId,
    message: null,
    milestone: "labor_started",
    occurredAt: null,
    photoId: null,
  });
}

/** Sparse test patch for `baby.update`; unspecified `patch` keys keep the stored values. */
export async function patchOwnedBaby(
  harness: ConvexTestHarness,
  args: FunctionArgs<typeof api.baby.update>,
) {
  await harness.client.mutation(api.baby.update, args);
}

/** Posts a timeline update with omitted fields as explicit `null`. */
export async function postTestUpdate(
  harness: ConvexTestHarness,
  opts: Pick<FunctionArgs<typeof api.updates.post>, "babyId"> &
    Partial<FunctionArgs<typeof api.updates.post>>,
) {
  return await harness.client.mutation(api.updates.post, {
    message: null,
    milestone: null,
    occurredAt: null,
    photoId: null,
    ...opts,
  });
}

/** Leaves a visitor encouragement on the baby timeline. */
export async function seedTimelineEncouragement(
  harness: ConvexTestHarness,
  opts: {
    authorName: string;
    babyId: Id<"baby">;
    message: string;
  },
) {
  await harness.client.mutation(api.encouragements.create, {
    authorName: opts.authorName,
    babyId: opts.babyId,
    locale: null,
    message: opts.message,
    timezone: null,
    userAgent: null,
    visitorId: "visitor-test",
  });
}
