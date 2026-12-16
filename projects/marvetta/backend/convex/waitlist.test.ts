import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";
import type { WaitlistErrorData } from "./waitlist";
import { ConvexError } from "convex/values";

type JoinArgs = FunctionArgs<typeof api.waitlist.join>;

const ada: JoinArgs = {
  city: "Göteborg",
  email: "ada.lindgren@example.com",
  locale: "sv",
  role: "coach",
  website: "",
};

function waitlistRows(t: ReturnType<typeof convexTest>) {
  return t.run(async (ctx) => await ctx.db.query("waitlist").collect());
}

describe("waitlist.join", () => {
  it("stores a new email with its role, city, locale and time", async () => {
    const t = convexTest(schema, modules);

    expect(await t.mutation(api.waitlist.join, ada)).toBe("joined");

    const rows = await waitlistRows(t);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      city: "Göteborg",
      email: "ada.lindgren@example.com",
      joinCount: 1,
      locale: "sv",
      role: "coach",
    });
    expect(rows[0]?.createdAt).toBe(rows[0]?.updatedAt);
  });

  it("normalizes the email and city, and dedupes on the email", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(api.waitlist.join, ada);

    const again = await t.mutation(api.waitlist.join, {
      ...ada,
      city: "  Malmö   C ",
      email: "  Ada.Lindgren@EXAMPLE.com ",
      locale: "en-GB",
      role: "client",
    });

    expect(again).toBe("alreadyJoined");
    const rows = await waitlistRows(t);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      city: "Malmö C",
      email: "ada.lindgren@example.com",
      joinCount: 2,
      locale: "en-GB",
      role: "client",
    });
  });

  it("answers a filled-in honeypot as if it worked and stores nothing", async () => {
    const t = convexTest(schema, modules);

    expect(await t.mutation(api.waitlist.join, { ...ada, website: "https://spam.example" })).toBe(
      "joined",
    );
    expect(await waitlistRows(t)).toStrictEqual([]);
  });

  it.each([
    ["email", { email: "not-an-email" }],
    ["email", { email: `${"a".repeat(250)}@example.com` }],
    ["city", { city: "   " }],
    ["city", { city: "Ö".repeat(121) }],
  ] as const)("rejects a bad %s and stores nothing", async (field, change) => {
    const t = convexTest(schema, modules);

    const data: WaitlistErrorData = { code: "INVALID_INPUT", field };
    const joining = t.mutation(api.waitlist.join, { ...ada, ...change });
    await expect(joining).rejects.toBeInstanceOf(ConvexError);
    await expect(joining).rejects.toMatchObject({ data });
    expect(await waitlistRows(t)).toStrictEqual([]);
  });
});
