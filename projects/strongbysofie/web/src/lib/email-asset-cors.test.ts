import { readFileSync } from "node:fs";

import { expect, it, vi } from "vitest";
import { z } from "zod";

import { allowEmailAssetsAnyOrigin } from "@/lib/email-asset-cors";

it("lets any origin, the preview's sandboxed frame included, read the email fonts and logos", () => {
  for (const url of [
    "/email/fonts/jost-latin-400-normal.woff2",
    "/email/fonts/barlow-condensed-latin-700-normal.woff2",
    "/email/logo-white@2x.png",
  ]) {
    const setHeader = vi.fn();
    allowEmailAssetsAnyOrigin(url, { setHeader });
    expect(setHeader).toHaveBeenCalledExactlyOnceWith("Access-Control-Allow-Origin", "*");
  }
});

it("leaves every other path alone", () => {
  for (const url of ["/", "/admin/emails/receipt", "/emails", "/photos/sofie.jpg", undefined]) {
    const setHeader = vi.fn();
    allowEmailAssetsAnyOrigin(url, { setHeader });
    expect(setHeader).not.toHaveBeenCalled();
  }
});

it("matches what vercel.json sends on /email/* when deployed", () => {
  const vercel = z
    .object({
      headers: z.array(
        z.object({
          headers: z.array(z.object({ key: z.string(), value: z.string() })),
          source: z.string(),
        }),
      ),
    })
    .parse(JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")));
  const rule = vercel.headers.find((entry) => entry.source === "/email/(.*)");
  expect(rule?.headers).toContainEqual({ key: "Access-Control-Allow-Origin", value: "*" });
});
