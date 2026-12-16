/**
 * The public demo studio (`src/seedStudios/demoStudio.ts`), seeded in every
 * environment, production included, like Is Baby Out Yet?'s homepage demo.
 * `seed:seedDemoStudio` makes it once and registers its seed; the reset
 * (`demoReset.ts`) fills it, on that deploy and every night after.
 */
import type { Id } from "./_generated/dataModel";
import type { DatabaseWriter } from "./_generated/server";
import { DEMO_OWNER_USER_ID, DEMO_STUDIO, DEMO_STUDIO_HANDLE } from "../src/seedStudios/demoStudio";
import { registerDemoSeed } from "./demoReset";
import { createSeedStudio } from "./seedStudio";

/**
 * Finds the demo studio by its reserved handle, or makes it, and registers
 * its seed. Refuses a handle that belongs to a studio that isn't a demo.
 */
export async function ensureDemoStudio(
  db: DatabaseWriter,
  now: number,
): Promise<{ created: boolean; handle: string; studioId: Id<"studios"> }> {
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
    (await createSeedStudio(db, { content: DEMO_STUDIO, now, ownerUserId: DEMO_OWNER_USER_ID }));
  await registerDemoSeed(db, { seed: "norrskenStudio", studioId: studio._id });
  return { created: !existing, handle: DEMO_STUDIO_HANDLE, studioId: studio._id };
}
