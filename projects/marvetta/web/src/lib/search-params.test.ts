import { expect, test } from "vitest";
import { z } from "zod";

import { lenient } from "@/lib/search-params";

test("a lenient param keeps what parses and drops the rest", () => {
  const schema = z.object({ week: lenient(z.coerce.number().int()) });
  expect(schema.parse({ week: "3" })).toEqual({ week: 3 });
  expect(schema.parse({ week: "soon" })).toEqual({ week: undefined });
  expect(schema.parse({})).toEqual({ week: undefined });
});
