import { z } from "zod";

/**
 * A search param read leniently: what `schema` accepts, else `undefined`,
 * so a hand-edited or stale link still opens the page.
 */
export function lenient<Schema extends z.ZodType>(schema: Schema) {
  return z
    .unknown()
    .optional()
    .transform((value): z.output<Schema> | undefined => {
      const parsed = schema.safeParse(value);
      return parsed.success ? parsed.data : undefined;
    });
}
