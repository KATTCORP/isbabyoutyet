import { convexTest } from "convex-test";
import { validate } from "convex-helpers/validators";
import { describe, expect, it, vi } from "vitest";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { bookingFieldsValidator } from "./bookingValidators";
import { upgradeBooking, upgradeSettings } from "./migrations";
import type { WidenedBooking, WidenedSettings } from "./migrations";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { modules, registerComponents } from "./test.setup";

const RECEIPT: Extract<WidenedBooking["state"], { kind: "paid" }>["receipt"] = {
  amountSek: 1650,
  bookingReference: "Q2MXHP",
  buyerName: "Anna Andersson",
  creditsNumber: null,
  issuedAt: Date.UTC(2026, 11, 4, 11),
  item: {
    courseKind: "mammatraning",
    courseTitle: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    sessionCount: 12,
    sessions: [{ endTime: "11:00", startTime: "10:00", weekday: 2 }],
    sessionsPerWeek: 2,
    startDate: "2027-01-19",
    weeks: 6,
  },
  kind: "sale",
  number: "SBS-2026-0001",
  // As receipts were written before Swish payments: how the money came, as Sofie said.
  payment: { method: "bankgiro", paidOn: "2026-12-04" },
  seller: {
    addressLines: ["Exempelgatan 1", "211 00 Malmö"],
    approvedForFSkatt: true,
    name: "Sofie Exempelsson",
    organisationNumberEncrypted: "v1.sealed",
  },
  vat: { registered: false },
};

/** The old form's details: a note instead of health, and questions nothing reads. */
const OLD_DETAILS = {
  babyAge: "4 månader",
  experience: "some",
  instagramHandle: null,
  joinGroupChat: true,
  note: "Ont i ena handleden",
} as const satisfies WidenedBooking["details"];

/** A booking as production's first rows hold it: the old form's questions, one full name, an `emails` record. */
const OLDEST: WidenedBooking = {
  accessTokenEncrypted: "v1.token",
  accessTokenHash: "0".repeat(64),
  adminNoticeState: { at: Date.UTC(2026, 10, 2), kind: "sent" },
  amountSek: 1650,
  // SAFETY: an id only for the shape; nothing reads it.
  courseId: "k57course" as Id<"courses">,
  createdAt: Date.UTC(2026, 10, 2),
  details: OLD_DETAILS,
  emails: { confirmationSentAt: Date.UTC(2026, 10, 2), receiptSentAt: null },
  locale: "sv",
  participant: {
    address: { city: "Malmö", postalCode: "211 34", street: "Storgatan 1" },
    email: "anna@example.com",
    name: "Anna Andersson",
    personalNumberEncrypted: "v1.sealed",
    phone: "+46701740605",
  },
  reference: "Q2MXHP",
  sessionIds: ["tue", "thu"],
  sessionsPerWeek: 2,
  state: { kind: "reserved", since: Date.UTC(2026, 10, 2) },
  updatedAt: Date.UTC(2026, 10, 2),
};

describe("upgradeBooking", () => {
  it("writes a booking from before Swish payments in today's shape, its legacy fields left behind", () => {
    const upgraded = upgradeBooking(OLDEST);
    expect(validate(bookingFieldsValidator, upgraded)).toBe(true);
    expect(upgraded.participant).toEqual({
      address: OLDEST.participant.address,
      contact: { email: "anna@example.com", kind: "email" },
      name: "Anna Andersson",
      // Never split by guessing.
      nameParts: { kind: "fullOnly" },
      personalNumberEncrypted: "v1.sealed",
    });
    expect(upgraded.details).toEqual({
      babyAge: "4 månader",
      health: "Ont i ena handleden",
      instagramHandle: null,
    });
    expect(upgraded).not.toHaveProperty("emails");
    // Still invoiced by hand: an admin marks it paid or cancels it, as before.
    expect(upgraded.state).toEqual({ kind: "reserved", since: Date.UTC(2026, 10, 2) });
  });

  it("keeps a newer row's name parts and health, and marks a receipt paid by hand as legacy", () => {
    const newer: WidenedBooking = {
      ...OLDEST,
      details: { babyAge: null, health: "Diastas", instagramHandle: "anna", note: "Gammalt" },
      participant: {
        address: OLDEST.participant.address,
        email: "anna@example.com",
        firstName: "Anna",
        lastName: "Andersson",
        name: "Anna Andersson",
        personalNumberEncrypted: "v1.sealed",
      },
      state: { at: Date.UTC(2026, 11, 4), kind: "paid", receipt: RECEIPT },
    };
    const upgraded = upgradeBooking(newer);
    expect(validate(bookingFieldsValidator, upgraded)).toBe(true);
    expect(upgraded.participant.nameParts).toEqual({
      firstName: "Anna",
      kind: "firstAndLast",
      lastName: "Andersson",
    });
    expect(upgraded.details.health).toBe("Diastas");
    expect(upgraded.state).toEqual({
      at: Date.UTC(2026, 11, 4),
      kind: "paid",
      receipt: {
        ...RECEIPT,
        payment: { method: "legacyManual", paidOn: "2026-12-04", via: "bankgiro" },
      },
    });
  });

  it("leaves a row already in today's shape as it is: running it again changes nothing", () => {
    const once = upgradeBooking(OLDEST);
    expect(upgradeBooking(once)).toEqual(once);
    const paid = upgradeBooking({
      ...OLDEST,
      state: { at: 1, kind: "paid", receipt: RECEIPT },
    });
    expect(upgradeBooking(paid)).toEqual(paid);
  });

  it("an old row without any health or note reads as empty", () => {
    const { note: _note, ...withoutNote } = OLD_DETAILS;
    expect(upgradeBooking({ ...OLDEST, details: withoutNote }).details.health).toBe("");
  });
});

describe("upgradeSettings", () => {
  const seller: WidenedSettings["seller"] = {
    addressLines: ["Exempelgatan 1"],
    approvedForFSkatt: true,
    name: "Sofie",
    organisationNumberEncrypted: "v1.sealed",
    vat: { registered: false },
  };

  it("keeps payment details from before Swish payments as they were, tagged legacy", () => {
    expect(
      upgradeSettings({
        payment: { bankgiro: "5050-1055", swish: "070-174 06 99", termsDays: 14 },
        seller,
        updatedAt: 1,
      }).payment,
    ).toEqual({
      bankgiro: "5050-1055",
      kind: "legacyInvoice",
      swish: "070-174 06 99",
      termsDays: 14,
    });
    // A row saved before there were payment details: none, ten days.
    expect(upgradeSettings({ seller, updatedAt: 1 }).payment).toEqual({
      bankgiro: null,
      kind: "legacyInvoice",
      swish: null,
      termsDays: 10,
    });
  });

  it("leaves a row with a Swish number as it is", () => {
    const current: WidenedSettings = {
      payment: { kind: "swish", swishNumber: "1234679304" },
      seller,
      updatedAt: 1,
    };
    expect(upgradeSettings(current)).toEqual(current);
  });
});

it("runAll walks every table, leaves rows in today's shape alone, and reports done", async () => {
  vi.useFakeTimers();
  vi.stubEnv("VERCEL_ENV", "preview");
  await using env = makeResource({ t: convexTest(schema, modules) }, () => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
  const t = env.t;
  registerComponents(t);
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const before = await t.run(async (ctx) => ({
    bookings: await ctx.db.query("bookings").collect(),
    settings: await ctx.db.query("settings").collect(),
  }));

  await t.mutation(internal.migrations.runAll, {});
  // Each migration schedules its next batch, and the next migration, at once.
  for (let round = 0; round < 10; round += 1) {
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
  }

  expect(await t.query(internal.migrations.deploymentStatus, {})).toEqual({
    failed: [],
    isDone: true,
  });
  expect(
    await t.run(async (ctx) => ({
      bookings: await ctx.db.query("bookings").collect(),
      settings: await ctx.db.query("settings").collect(),
    })),
  ).toEqual(before);
});
