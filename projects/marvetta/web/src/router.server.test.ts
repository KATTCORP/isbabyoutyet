import { expect, test } from "vitest";

import { getRouter } from "./router";

test("on the server, every request gets its own query client", () => {
  const first = getRouter();
  const second = getRouter();

  expect(first.options.context.queryClient).not.toBe(second.options.context.queryClient);
});
