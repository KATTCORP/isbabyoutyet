import type { Id, TableNames } from "@marvetta/backend/convex/_generated/dataModel";

const ID_PATTERN = /^[\w-]{1,64}$/;

/**
 * Whether a URL segment can be a document id, so route params can be typed
 * as `Id<…>`. The backend still checks it is one, and that it is the
 * coach's: this only keeps junk out of the cache keys.
 */
export function isConvexId<Table extends TableNames>(value: string): value is Id<Table> {
  return ID_PATTERN.test(value);
}
