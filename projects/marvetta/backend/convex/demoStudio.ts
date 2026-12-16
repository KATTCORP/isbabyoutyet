/**
 * The public demo studio (`src/seedStudios/demoStudio.ts`), seeded in every
 * environment, production included, like Is Baby Out Yet?'s homepage demo.
 * `seed:seedDemoStudio` creates it once and refreshes its copy on every
 * deploy; the cron keeps its classes and course dates in the future.
 */
import type { Doc } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { DEMO_OWNER_USER_ID, DEMO_STUDIO, DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import { DAY_MS, MINUTE_MS, zonedToUtc } from "../src/zonedTime";
import { expandWeeklyClass, insertSession } from "./sessionGeneration";
import { createSeedStudio, slotDate } from "./seedStudio";

/** Re-dates a demo course once it is about to start: the demo never shows a closed course. */
const COURSE_LEAD_MS = 7 * DAY_MS;

export async function refreshDemoCourses(
  db: DatabaseWriter,
  opts: { now: number; studio: Doc<"studios"> },
): Promise<void> {
  const offerings = await db
    .query("offerings")
    .withIndex("by_studioId_and_status", (q) =>
      q.eq("studioId", opts.studio._id).eq("status", "published"),
    )
    .take(50);
  for (const offering of offerings) {
    const seed = DEMO_STUDIO.offerings.find(
      (candidate) => candidate.kind === "course" && candidate.title.en === offering.title.en,
    );
    if (!seed) {
      continue;
    }
    const sessions = await db
      .query("sessions")
      .withIndex("by_studioId_and_offeringId_and_startsAt", (q) =>
        q.eq("studioId", opts.studio._id).eq("offeringId", offering._id),
      )
      .take(100);
    const first = sessions[0];
    if (first && first.startsAt > opts.now + COURSE_LEAD_MS) {
      continue;
    }
    // The demo has no bookings, so its sessions can simply be replaced.
    for (const session of sessions) {
      await db.delete("sessions", session._id);
    }
    for (const slot of seed.dated) {
      const localDate = slotDate({ now: opts.now, slot, timeZone: opts.studio.timeZone });
      const startsAt = zonedToUtc({
        date: localDate,
        time: slot.startLocal,
        timeZone: opts.studio.timeZone,
      });
      await insertSession(db, {
        endsAt: startsAt + offering.durationMinutes * MINUTE_MS,
        localDate,
        location: null,
        offering,
        startsAt,
        studio: opts.studio,
      });
    }
  }
}

/** Brings the demo's settings and page copy in line with the content module. */
async function refreshDemoCopy(
  db: DatabaseWriter,
  opts: { now: number; studio: Doc<"studios"> },
): Promise<void> {
  const content = DEMO_STUDIO;
  await db.patch("studios", opts.studio._id, {
    about: content.about,
    accent: content.accent,
    cancellationWindowHours: content.cancellationWindowHours,
    contact: content.contact,
    currency: content.currency,
    defaultLocale: content.defaultLocale,
    isShowcase: true,
    languages: [...content.languages],
    location: content.location,
    name: content.name,
    tagline: content.tagline,
    theme: content.theme,
  });
  // The demo is always made with its page.
  const page = (await db
    .query("studioPages")
    .withIndex("by_studioId", (q) => q.eq("studioId", opts.studio._id))
    .unique())!;
  await db.patch("studioPages", page._id, {
    bio: content.page.bio,
    faq: [...content.page.faq],
    highlights: [...content.page.highlights],
    testimonials: [...content.page.testimonials],
    updatedAt: opts.now,
  });
}

/**
 * Creates the demo studio once, then on every run refreshes its settings
 * and page copy from the content module and tops up its schedule. Run by
 * `seed:seedDemoStudio`.
 */
export async function ensureDemoStudio(
  db: DatabaseWriter,
  now: number,
): Promise<{ created: boolean; handle: string }> {
  const rows = await db
    .query("studioHandles")
    .withIndex("by_handle", (q) => q.eq("handle", DEMO_STUDIO_HANDLE))
    .take(10);
  const existing = rows[0] && (await db.get("studios", rows[0].studioId));
  if (existing && !existing.isDemo) {
    throw new Error(`Refusing to overwrite non-demo studio "${DEMO_STUDIO_HANDLE}".`);
  }
  const studio =
    existing ??
    (await createSeedStudio(db, {
      content: DEMO_STUDIO,
      isDemo: true,
      now,
      ownerUserId: DEMO_OWNER_USER_ID,
    }));
  if (existing) {
    await refreshDemoCopy(db, { now, studio: existing });
  }
  const offerings = await db
    .query("offerings")
    .withIndex("by_studioId_and_status", (q) =>
      q.eq("studioId", studio._id).eq("status", "published"),
    )
    .take(50);
  for (const offering of offerings) {
    await expandWeeklyClass(db, { now, offering, studio });
  }
  await refreshDemoCourses(db, { now, studio });
  return { created: !existing, handle: DEMO_STUDIO_HANDLE };
}
