import { notFound } from "@tanstack/react-router";

import { z } from "zod";

import { studioErrorCode } from "@/lib/studio-errors";

const wrappedSchema = z.object({ cause: z.unknown() });

/** The backend's error, whether thrown as is or wrapped by the query reader (`cause`). */
function backendCode(cause: unknown) {
  const direct = studioErrorCode(cause);
  if (direct) {
    return direct;
  }
  const wrapped = wrappedSchema.safeParse(cause);
  return wrapped.success ? studioErrorCode(wrapped.data.cause) : null;
}

/**
 * For a loader's `catch`: a row that is gone (`NOT_FOUND`: deleted, or
 * another studio's) becomes the router's 404; anything else is rethrown.
 */
export function notFoundIfMissing(cause: unknown): never {
  if (backendCode(cause) === "NOT_FOUND") {
    throw notFound();
  }
  throw cause;
}
