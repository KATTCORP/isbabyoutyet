/**
 * Studio addresses: placeholder ids, claimed handles and their history.
 * Uniqueness is checked by index lookup inside the mutation that writes,
 * since Convex has no unique constraints.
 */
import type { Doc, Id } from "./_generated/dataModel";
import type { DatabaseReader, DatabaseWriter } from "./_generated/server";
import {
  HANDLE_MIN_LENGTH,
  checkHandle,
  generatePlaceholderId,
  isPlaceholderId,
  slugifyHandle,
} from "../src/handles";
import type { HandleProblem } from "../src/handles";
import { DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import { studioError } from "./studioAccess";

/** The address a studio's page lives at: its handle, or its placeholder id. */
export function studioSlug(studio: Pick<Doc<"studios">, "handle" | "placeholderId">): string {
  return studio.handle ?? studio.placeholderId;
}

export type SlugResolution =
  | { kind: "redirect"; slug: string }
  | { kind: "studio"; studio: Doc<"studios"> }
  | null;

/**
 * What `marvetta.com/{slug}` shows: the studio whose current handle it is;
 * a redirect for an old handle, or for the placeholder id once a handle is
 * claimed; or nothing.
 */
export async function resolveStudioSlug(
  db: DatabaseReader,
  input: string,
): Promise<SlugResolution> {
  const slug = input.trim().toLowerCase();
  if (isPlaceholderId(slug)) {
    const studio = await db
      .query("studios")
      .withIndex("by_placeholderId", (q) => q.eq("placeholderId", slug))
      .unique();
    if (!studio) {
      return null;
    }
    return studio.handle === null
      ? { kind: "studio", studio }
      : { kind: "redirect", slug: studio.handle };
  }
  const rows = await db
    .query("studioHandles")
    .withIndex("by_handle", (q) => q.eq("handle", slug))
    .take(10);
  const row = rows.find((candidate) => candidate.isCurrent) ?? rows[0];
  if (!row) {
    return null;
  }
  const studio = await db.get("studios", row.studioId);
  if (!studio) {
    return null;
  }
  if (studio.handle === slug) {
    return { kind: "studio", studio };
  }
  return { kind: "redirect", slug: studioSlug(studio) };
}

/** Whether `handle` is held by, or was ever used by, a studio other than `studioId`. */
export async function isHandleTaken(
  db: DatabaseReader,
  opts: { handle: string; studioId: Id<"studios"> | null },
): Promise<boolean> {
  const rows = await db
    .query("studioHandles")
    .withIndex("by_handle", (q) => q.eq("handle", opts.handle))
    .take(10);
  if (rows.some((row) => row.studioId !== opts.studioId)) {
    return true;
  }
  // The demo studio's handle stays reserved even before the demo is seeded.
  return opts.handle === DEMO_STUDIO_HANDLE && rows.length === 0;
}

export type HandleAvailability =
  | { available: true; handle: string }
  | { available: false; problem: HandleProblem | "taken" };

export async function handleAvailability(
  db: DatabaseReader,
  opts: { handle: string; studioId: Id<"studios"> | null },
): Promise<HandleAvailability> {
  const check = checkHandle(opts.handle);
  if (!check.ok) {
    return { available: false, problem: check.problem };
  }
  if (await isHandleTaken(db, { handle: check.handle, studioId: opts.studioId })) {
    return { available: false, problem: "taken" };
  }
  return { available: true, handle: check.handle };
}

/**
 * A free handle suggested from the studio's name (`kraft-muay-thai`, then
 * `kraft-muay-thai-2` …), or null when the name has too few letters.
 */
export async function suggestHandle(
  db: DatabaseReader,
  opts: { name: string; studioId: Id<"studios"> | null },
): Promise<string | null> {
  const base = slugifyHandle(opts.name);
  if (base.length < HANDLE_MIN_LENGTH) {
    return null;
  }
  for (let attempt = 1; attempt <= 20; attempt++) {
    const suffix = attempt === 1 ? "" : `-${attempt}`;
    const candidate = `${base.slice(0, 30 - suffix.length).replace(/-+$/, "")}${suffix}`;
    const availability = await handleAvailability(db, {
      handle: candidate,
      studioId: opts.studioId,
    });
    if (availability.available) {
      return availability.handle;
    }
  }
  return null;
}

/**
 * Makes `handle` the studio's current name. The previous name stays in
 * `studioHandles` (not current), so its links redirect and nobody else can
 * take it; reclaiming an old name of the same studio makes it current again.
 */
export async function claimStudioHandle(
  db: DatabaseWriter,
  opts: { handle: string; now: number; studio: Doc<"studios"> },
): Promise<string> {
  const availability = await handleAvailability(db, {
    handle: opts.handle,
    studioId: opts.studio._id,
  });
  if (!availability.available) {
    throw availability.problem === "taken"
      ? studioError("HANDLE_TAKEN", "That name is taken.")
      : studioError("HANDLE_INVALID", `That name can't be used (${availability.problem}).`);
  }
  const handle = availability.handle;
  const history = await db
    .query("studioHandles")
    .withIndex("by_studioId", (q) => q.eq("studioId", opts.studio._id))
    .take(100);
  let found = false;
  for (const row of history) {
    const isCurrent = row.handle === handle;
    found ||= isCurrent;
    if (row.isCurrent !== isCurrent) {
      await db.patch("studioHandles", row._id, { isCurrent });
    }
  }
  if (!found) {
    await db.insert("studioHandles", {
      createdAt: opts.now,
      handle,
      isCurrent: true,
      studioId: opts.studio._id,
    });
  }
  await db.patch("studios", opts.studio._id, { handle });
  return handle;
}

/** A placeholder id no studio has used. */
export async function uniquePlaceholderId(
  db: DatabaseReader,
  random: () => number,
): Promise<string> {
  for (;;) {
    const candidate = generatePlaceholderId(random);
    const existing = await db
      .query("studios")
      .withIndex("by_placeholderId", (q) => q.eq("placeholderId", candidate))
      .first();
    if (!existing) {
      return candidate;
    }
  }
}
