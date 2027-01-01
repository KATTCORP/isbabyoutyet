import { CLIENT_IP_HEADER, readClientIp } from "@isbabyoutyet/backend/src/clientIp";
import { expect, test, vi } from "vitest";

import app from "./server";
import worker from "./server.workers";

test("the app learns the visitor's address, signed", async () => {
  using render = vi.spyOn(app, "fetch").mockImplementation(async () => new Response("ok"));

  await worker.fetch(
    new Request("https://isbabyoutyet.com/api/auth/sign-in/email", {
      headers: { "CF-Connecting-IP": "203.0.113.7" },
      method: "POST",
    }),
  );

  const header = render.mock.calls[0]?.[0].headers.get(CLIENT_IP_HEADER) ?? "";
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  expect(await readClientIp({ header, secret })).toBe("203.0.113.7");
});
