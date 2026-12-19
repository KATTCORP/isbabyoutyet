import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";
import type { Seller, SellerRejection } from "../src/seller";
import { api } from "./_generated/api";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents, signedInUser } from "./test.setup";

function setup() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

function seller(overrides: Partial<Seller> = {}): Seller {
  return {
    addressLines: ["Exempelgatan 1", "211 00 Malmö"],
    approvedForFSkatt: true,
    name: "Sofie Exempelsson",
    // From Skatteverket's published test numbers, as a sole trader would type it.
    organisationNumber: "18900101-9802",
    payment: { swishNumber: "123 467 93 04" },
    vat: { registered: false },
    ...overrides,
  };
}

async function rejectionOf(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new TypeError(`expected a ConvexError, got ${String(rejected)}`);
  }
  // SAFETY: settings.ts throws only `SellerRejection` data.
  return rejected.data as SellerRejection;
}

test("an admin saves the seller details and reads them back, the number sealed in between", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  expect(await admin.query(api.settings.getSeller, {})).toEqual({ seller: null });

  await admin.mutation(api.settings.saveSeller, { seller: seller() });

  expect(await admin.query(api.settings.getSeller, {})).toEqual({
    seller: seller({ organisationNumber: "900101-9802" }),
  });
  const rows = await t.run(async (ctx) => await ctx.db.query("settings").collect());
  expect(rows).toHaveLength(1);
  expect(rows[0]?.seller.organisationNumberEncrypted).toMatch(/^v1\./);
  // The Swish number as Swish takes it: its payee alias.
  expect(rows[0]?.payment).toEqual({ kind: "swish", swishNumber: "1234679304" });
  expect(JSON.stringify(rows)).not.toContain("9802");

  // Saving again replaces the one row.
  await admin.mutation(api.settings.saveSeller, {
    seller: seller({
      approvedForFSkatt: false,
      name: "Strong by Sofie AB",
      organisationNumber: "121212-1212",
      vat: { ratePercent: 6, registered: true },
    }),
  });
  expect(await admin.query(api.settings.getSeller, {})).toEqual({
    seller: {
      addressLines: ["Exempelgatan 1", "211 00 Malmö"],
      approvedForFSkatt: false,
      name: "Strong by Sofie AB",
      organisationNumber: "121212-1212",
      payment: { swishNumber: "123 467 93 04" },
      vat: { ratePercent: 6, registered: true },
    },
  });
  expect(await t.run(async (ctx) => await ctx.db.query("settings").collect())).toHaveLength(1);
});

test("seller details that break a rule are refused with every reason, and nothing is saved", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });

  expect(
    await rejectionOf(
      admin.mutation(api.settings.saveSeller, {
        seller: seller({
          addressLines: [],
          name: " ",
          organisationNumber: "900101-9803",
          vat: { ratePercent: 0, registered: true },
        }),
      }),
    ),
  ).toEqual({
    code: "SELLER_REJECTED",
    problems: [
      "NAME_MISSING",
      "ADDRESS_MISSING",
      "ORGANISATION_NUMBER_INVALID",
      "VAT_RATE_INVALID",
    ],
  });
  expect(
    await rejectionOf(
      admin.mutation(api.settings.saveSeller, {
        // A private Swish (a mobile) can't take payment requests: a Swish Handel number is needed.
        seller: seller({ payment: { swishNumber: "070-174 06 99" } }),
      }),
    ),
  ).toEqual({ code: "SELLER_REJECTED", problems: ["SWISH_INVALID"] });
  expect(await admin.query(api.settings.getSeller, {})).toEqual({ seller: null });
});

test("payment details saved before Swish payments (legacy) read as no Swish number, until one is saved", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await admin.mutation(api.settings.saveSeller, { seller: seller() });
  await t.run(async (ctx) => {
    const row = await ctx.db.query("settings").first();
    if (!row) {
      throw new Error("expected the settings row");
    }
    await ctx.db.patch("settings", row._id, {
      payment: {
        bankgiro: "5050-1055",
        kind: "legacyInvoice",
        swish: "070-174 06 99",
        termsDays: 14,
      },
    });
  });
  // Never shown again: the form asks for a Swish number.
  expect(await admin.query(api.settings.getSeller, {})).toMatchObject({
    seller: { payment: { swishNumber: "" } },
  });
  await admin.mutation(api.settings.saveSeller, { seller: seller() });
  expect((await t.run(async (ctx) => await ctx.db.query("settings").first()))?.payment).toEqual({
    kind: "swish",
    swishNumber: "1234679304",
  });
});

test("only admins read or save the seller details", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await admin.mutation(api.settings.saveSeller, { seller: seller() });
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });

  expect(await t.query(api.settings.getSeller, {})).toBeNull();
  expect(await visitor.query(api.settings.getSeller, {})).toBeNull();
  await expect(t.mutation(api.settings.saveSeller, { seller: seller() })).rejects.toThrow(
    "Not authenticated",
  );
  await expect(
    visitor.mutation(api.settings.saveSeller, { seller: seller({ name: "Någon annan" }) }),
  ).rejects.toThrow("Not authorized");
  expect(await admin.query(api.settings.getSeller, {})).toMatchObject({
    seller: { name: "Sofie Exempelsson" },
  });
});

test("an organisation number sealed with another key comes back empty, to be entered again", async () => {
  const t = setup();
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await admin.mutation(api.settings.saveSeller, { seller: seller() });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    error.mockRestore();
  });
  await t.run(async (ctx) => {
    const row = await ctx.db.query("settings").first();
    if (!row) {
      throw new Error("expected the settings row");
    }
    await ctx.db.patch("settings", row._id, {
      seller: {
        ...row.seller,
        organisationNumberEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
      },
    });
  });

  expect(await admin.query(api.settings.getSeller, {})).toEqual({
    seller: seller({ organisationNumber: "" }),
  });
  expect(error).toHaveBeenCalledWith("personal_data.unreadable", {
    what: "settings.seller.organisationNumber",
  });
});
