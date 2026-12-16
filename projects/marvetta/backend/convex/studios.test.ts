import { describe, expect, test, vi } from "vitest";
import type { FunctionArgs } from "convex/server";
import { api, internal } from "./_generated/api";
import type { StudioPageContent } from "./validators";
import { PLACEHOLDER_ALPHABET } from "../src/handles";
import { uniquePlaceholderId } from "./studioHandles";
import { coachWithStudio, errorCode, offeringInput, setupBackend } from "./test.setup";

const settingsForm: FunctionArgs<typeof api.studios.updateSettings>["settings"] = {
  about: { en: "About", sv: "Om oss" },
  accent: "ocean",
  cancellationWindowHours: 12,
  contact: { email: "hej@example.com", instagram: "@kraft", phone: null },
  currency: "SEK",
  defaultLocale: "en-GB",
  languages: ["en-GB", "sv"],
  location: null,
  name: "  Kraft Gym  ",
  tagline: { en: "Tag", sv: "Tagg" },
  theme: "fightnight",
  timeZone: "Europe/London",
};

describe("creating a studio", () => {
  test("gives it a placeholder page, an owner and a suggested handle", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft Muay Thai", subject: "elin" });

    expect(elin.placeholderId).toMatch(/^c-[a-z2-9]{6}$/);
    expect(elin.suggestedHandle).toBe("kraft-muay-thai");
    const mine = await elin.coach.query(api.studios.mine, {});
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ role: "owner", slug: elin.placeholderId });
    expect(mine[0]?.studio).toMatchObject({ feeBasisPoints: 300, handle: null, isDemo: false });

    const page = await t.query(api.publicStudio.page, { slug: elin.placeholderId });
    // A coach's own studio never takes `?theme=` overrides.
    expect(page).toMatchObject({
      kind: "studio",
      offerings: [],
      studio: { booking: "open", showcase: false },
    });
  });

  test("needs a signed-in coach, a name and a real time zone", async () => {
    const t = setupBackend();
    const args: FunctionArgs<typeof api.studios.create> = {
      currency: "SEK",
      defaultLocale: "sv",
      languages: ["sv"],
      name: "Studio",
      timeZone: "Europe/Stockholm",
    };
    expect(await errorCode(t.mutation(api.studios.create, args))).toBe("NOT_AUTHENTICATED");
    const coach = t.withIdentity({ subject: "coach" });
    expect(await errorCode(coach.mutation(api.studios.create, { ...args, name: "  " }))).toBe(
      "INVALID_INPUT",
    );
    expect(
      await errorCode(coach.mutation(api.studios.create, { ...args, timeZone: "Mars/Olympus" })),
    ).toBe("INVALID_INPUT");
    expect(await coach.query(api.studios.mine, {})).toStrictEqual([]);
  });

  test("its languages are one or both, with the main language among them", async () => {
    const t = setupBackend();
    const coach = t.withIdentity({ subject: "coach" });
    const args: FunctionArgs<typeof api.studios.create> = {
      currency: "NOK",
      defaultLocale: "en-GB",
      languages: ["en-GB"],
      name: "Fjord Yoga",
      timeZone: "Europe/Oslo",
    };
    for (const languages of [[], ["sv"], ["en-GB", "en-GB"]] as const) {
      expect(
        await errorCode(coach.mutation(api.studios.create, { ...args, languages: [...languages] })),
      ).toBe("INVALID_INPUT");
    }
    const created = await coach.mutation(api.studios.create, args);
    const page = await t.query(api.publicStudio.page, { slug: created.placeholderId });
    expect(page).toMatchObject({ studio: { currency: "NOK", languages: ["en-GB"] } });
  });

  test("a name without letters suggests no handle", async () => {
    const t = setupBackend();
    const created = await coachWithStudio(t, { name: "!!", subject: "coach" });
    expect(created.suggestedHandle).toBeNull();
  });
});

describe("tenant isolation", () => {
  test("another coach can't read or write my studio", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const hannah = await coachWithStudio(t, { name: "Pilates", subject: "hannah" });

    expect(
      await errorCode(hannah.coach.query(api.studios.settings, { studioId: elin.studioId })),
    ).toBe("FORBIDDEN");
    expect(
      await errorCode(
        hannah.coach.mutation(api.studios.setBookingState, {
          bookingState: "paused",
          studioId: elin.studioId,
        }),
      ),
    ).toBe("FORBIDDEN");
    expect(
      await errorCode(
        hannah.coach.mutation(api.studios.setLive, { live: true, studioId: elin.studioId }),
      ),
    ).toBe("FORBIDDEN");
    expect(await errorCode(t.query(api.studios.settings, { studioId: elin.studioId }))).toBe(
      "NOT_AUTHENTICATED",
    );
  });

  test("my studio's functions refuse another studio's rows", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const hannah = await coachWithStudio(t, { name: "Pilates", subject: "hannah" });
    const elinsOffering = await elin.coach.mutation(api.offerings.create, {
      kind: "pt",
      offering: offeringInput({ capacity: 1 }),
      studioId: elin.studioId,
    });

    // Hannah passes her own studio id, but Elin's offering: it reads as missing.
    expect(
      await errorCode(
        hannah.coach.query(api.offerings.get, {
          now: 0,
          offeringId: elinsOffering,
          studioId: hannah.studioId,
        }),
      ),
    ).toBe("NOT_FOUND");
    expect(
      await errorCode(
        hannah.coach.mutation(api.offerings.publish, {
          offeringId: elinsOffering,
          studioId: hannah.studioId,
        }),
      ),
    ).toBe("NOT_FOUND");
    expect(
      await hannah.coach.query(api.offerings.list, { now: 0, studioId: hannah.studioId }),
    ).toStrictEqual([]);
  });

  test("a studio id that doesn't exist", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await t.run(async (ctx) => {
      await ctx.db.delete("studios", elin.studioId);
    });
    expect(
      await errorCode(elin.coach.query(api.studios.settings, { studioId: elin.studioId })),
    ).toBe("NOT_FOUND");
    expect(await elin.coach.query(api.studios.mine, {})).toStrictEqual([]);
  });
});

describe("settings", () => {
  test("saves the form and the page content", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const studioId = elin.studioId;

    await elin.coach.mutation(api.studios.updateSettings, {
      settings: { ...settingsForm, contact: { email: null, instagram: null, phone: null } },
      studioId,
    });
    expect(
      (await elin.coach.query(api.studios.settings, { studioId })).studio.contact.instagram,
    ).toBeNull();
    await elin.coach.mutation(api.studios.updateSettings, { settings: settingsForm, studioId });
    await elin.coach.mutation(api.studios.updatePage, {
      page: {
        bio: { en: "Bio", sv: "Bio" },
        faq: [{ answer: { en: "A", sv: "S" }, question: { en: "Q", sv: "F" } }],
        highlights: [],
        testimonials: [
          { context: { en: "", sv: "" }, name: "Sara", quote: { en: "Great", sv: "Bra" } },
        ],
      },
      studioId,
    });

    const settings = await elin.coach.query(api.studios.settings, { studioId });
    expect(settings.studio).toMatchObject({
      accent: "ocean",
      cancellationWindowHours: 12,
      contact: { instagram: "kraft" },
      name: "Kraft Gym",
      timeZone: "Europe/London",
    });
    expect(settings.page.faq).toHaveLength(1);
    expect(settings.suggestedHandle).toBe("kraft-gym");
    expect(settings.handles).toStrictEqual([]);

    expect(
      await errorCode(
        elin.coach.mutation(api.studios.updateSettings, {
          settings: { ...settingsForm, cancellationWindowHours: 1.5 },
          studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
    expect(
      await errorCode(
        elin.coach.mutation(api.studios.updatePage, {
          page: {
            ...settings.page,
            faq: Array.from({ length: 21 }, () => ({
              answer: { en: "", sv: "" },
              question: { en: "", sv: "" },
            })),
          },
          studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
  });

  test("a studio without a page row gets one on first save", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await t.run(async (ctx) => {
      const page = await ctx.db
        .query("studioPages")
        .withIndex("by_studioId", (q) => q.eq("studioId", elin.studioId))
        .unique();
      await ctx.db.delete("studioPages", page!._id);
    });
    expect(
      (await elin.coach.query(api.studios.settings, { studioId: elin.studioId })).page.faq,
    ).toStrictEqual([]);
    expect(await t.query(api.publicStudio.page, { slug: elin.placeholderId })).toMatchObject({
      page: { bio: { en: "", sv: "" } },
    });
    const page: StudioPageContent = {
      bio: { en: "Hi", sv: "Hej" },
      faq: [],
      highlights: [],
      testimonials: [],
    };
    await elin.coach.mutation(api.studios.updatePage, { page, studioId: elin.studioId });
    expect(
      (await elin.coach.query(api.studios.settings, { studioId: elin.studioId })).page.bio.sv,
    ).toBe("Hej");
  });

  test("a new studio isn't live until its coach makes it so", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const settings = () => elin.coach.query(api.studios.settings, { studioId: elin.studioId });

    expect((await settings()).studio.live).toBe(false);
    await elin.coach.mutation(api.studios.setLive, { live: true, studioId: elin.studioId });
    expect((await settings()).studio.live).toBe(true);
    await elin.coach.mutation(api.studios.setLive, { live: false, studioId: elin.studioId });
    expect((await settings()).studio.live).toBe(false);
  });

  test("pausing booking shows on the public page", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await elin.coach.mutation(api.studios.setBookingState, {
      bookingState: "paused",
      studioId: elin.studioId,
    });
    expect(await t.query(api.publicStudio.page, { slug: elin.placeholderId })).toMatchObject({
      studio: { booking: "paused" },
    });
  });
});

describe("handles", () => {
  test("claiming makes the placeholder id redirect", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });

    expect(
      await elin.coach.mutation(api.studios.claimHandle, {
        handle: " Elin-MuayThai ",
        studioId: elin.studioId,
      }),
    ).toStrictEqual({ handle: "elin-muaythai" });

    expect(await t.query(api.publicStudio.page, { slug: elin.placeholderId })).toStrictEqual({
      handle: "elin-muaythai",
      kind: "redirect",
    });
    expect(await t.query(api.publicStudio.page, { slug: "ELIN-MUAYTHAI" })).toMatchObject({
      kind: "studio",
      studio: { handle: "elin-muaythai", slug: "elin-muaythai" },
    });
  });

  test("renaming keeps the old handle as a redirect, reserved for the studio", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const hannah = await coachWithStudio(t, { name: "Pilates", subject: "hannah" });
    const studioId = elin.studioId;
    await elin.coach.mutation(api.studios.claimHandle, { handle: "elin-muaythai", studioId });
    await elin.coach.mutation(api.studios.claimHandle, { handle: "kraftmuaythai", studioId });

    expect(await t.query(api.publicStudio.page, { slug: "elin-muaythai" })).toStrictEqual({
      handle: "kraftmuaythai",
      kind: "redirect",
    });
    expect(await t.query(api.publicStudio.page, { slug: elin.placeholderId })).toStrictEqual({
      handle: "kraftmuaythai",
      kind: "redirect",
    });
    const settings = await elin.coach.query(api.studios.settings, { studioId });
    expect(settings.handles.map((row) => [row.handle, row.isCurrent])).toStrictEqual([
      ["elin-muaythai", false],
      ["kraftmuaythai", true],
    ]);
    expect(settings.suggestedHandle).toBeNull();

    // Nobody else can take either name.
    for (const handle of ["elin-muaythai", "kraftmuaythai"]) {
      expect(
        await errorCode(
          hannah.coach.mutation(api.studios.claimHandle, { handle, studioId: hannah.studioId }),
        ),
      ).toBe("HANDLE_TAKEN");
      expect(
        await hannah.coach.query(api.studios.checkHandle, { handle, studioId: hannah.studioId }),
      ).toStrictEqual({
        available: false,
        problem: "taken",
      });
    }

    // A third name: both earlier ones stay as redirects.
    await elin.coach.mutation(api.studios.claimHandle, { handle: "kraft-sodermalm", studioId });
    expect(await t.query(api.publicStudio.page, { slug: "elin-muaythai" })).toStrictEqual({
      handle: "kraft-sodermalm",
      kind: "redirect",
    });

    // Elin can go back to her old name.
    await elin.coach.mutation(api.studios.claimHandle, { handle: "elin-muaythai", studioId });
    expect(await t.query(api.publicStudio.page, { slug: "kraftmuaythai" })).toStrictEqual({
      handle: "elin-muaythai",
      kind: "redirect",
    });
    expect(
      await elin.coach.query(api.studios.checkHandle, { handle: "kraftmuaythai", studioId }),
    ).toStrictEqual({
      available: true,
      handle: "kraftmuaythai",
    });
  });

  test("the sitemap lists each studio's current handle, never old ones or placeholder ids", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await coachWithStudio(t, { name: "Pilates", subject: "hannah" });
    const studioId = elin.studioId;
    await elin.coach.mutation(api.studios.claimHandle, { handle: "elin-muaythai", studioId });
    await elin.coach.mutation(api.studios.claimHandle, { handle: "kraftmuaythai", studioId });

    expect(await t.query(api.publicStudio.sitemapHandles, {})).toStrictEqual(["kraftmuaythai"]);
  });

  test("the rules: length, characters, placeholder prefix, reserved words, the demo", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const studioId = elin.studioId;
    for (const handle of ["ab", "kraft_gym", "c-kraft", "pricing", "-kraft"]) {
      expect(
        await errorCode(elin.coach.mutation(api.studios.claimHandle, { handle, studioId })),
      ).toBe("HANDLE_INVALID");
    }
    expect(
      await errorCode(
        elin.coach.mutation(api.studios.claimHandle, { handle: "norrsken-studio", studioId }),
      ),
    ).toBe("HANDLE_TAKEN");
    expect(
      await elin.coach.query(api.studios.checkHandle, { handle: "studio", studioId }),
    ).toStrictEqual({
      available: false,
      problem: "reserved",
    });
  });

  test("a suggestion skips names that are taken", async () => {
    const t = setupBackend();
    const first = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await first.coach.mutation(api.studios.claimHandle, {
      handle: "yoga-house",
      studioId: first.studioId,
    });
    const second = await coachWithStudio(t, { name: "Yoga House", subject: "hannah" });
    expect(second.suggestedHandle).toBe("yoga-house-2");
  });

  test("no suggestion once twenty variants of the name are taken", async () => {
    const t = setupBackend();
    const first = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await t.run(async (ctx) => {
      for (let attempt = 1; attempt <= 20; attempt++) {
        await ctx.db.insert("studioHandles", {
          createdAt: attempt,
          handle: attempt === 1 ? "yoga-house" : `yoga-house-${attempt}`,
          isCurrent: false,
          studioId: first.studioId,
        });
      }
    });
    const second = await coachWithStudio(t, { name: "Yoga House", subject: "hannah" });
    expect(second.suggestedHandle).toBeNull();
  });

  test("unknown slugs and dangling handles resolve to nothing", async () => {
    const t = setupBackend();
    expect(await t.query(api.publicStudio.page, { slug: "nobody-here" })).toBeNull();
    expect(await t.query(api.publicStudio.page, { slug: "c-abcdef" })).toBeNull();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await elin.coach.mutation(api.studios.claimHandle, {
      handle: "kraft",
      studioId: elin.studioId,
    });
    await t.run(async (ctx) => {
      await ctx.db.delete("studios", elin.studioId);
    });
    expect(await t.query(api.publicStudio.page, { slug: "kraft" })).toBeNull();
  });

  test("placeholder ids are never reused", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    const values = Array.from(
      elin.placeholderId.slice(2),
      (char) => (PLACEHOLDER_ALPHABET.indexOf(char) + 0.5) / PLACEHOLDER_ALPHABET.length,
    );
    // The first six draws spell Elin's id, the next six a new one.
    const draws = [...values, ...Array.from({ length: 6 }, () => 0)];
    const fresh = await t.run(
      async (ctx) => await uniquePlaceholderId(ctx.db, () => draws.shift()!),
    );
    expect(fresh).toBe("c-222222");
  });
});

describe("recounting totals after a currency change", () => {
  test("goes through a big client list a page at a time", async () => {
    const t = setupBackend();
    const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
    await t.run(async (ctx) => {
      for (let index = 0; index < 51; index++) {
        await ctx.db.insert("customers", {
          bookingCount: 0,
          createdAt: index,
          email: `client${index}@example.com`,
          lastVisitAt: null,
          lifetimeValueOre: 999,
          locale: "sv",
          marketingConsentAt: null,
          name: `Client ${index}`,
          notes: "",
          studioId: elin.studioId,
          userId: null,
        });
      }
    });

    await t.mutation(internal.studios.refreshTotalsPage, { cursor: null, studioId: elin.studioId });

    // The first page is recounted at once; the rest follows in the next run.
    await vi.waitFor(async () => {
      const values = await t.run(async (ctx) =>
        (await ctx.db.query("customers").collect()).map((customer) => customer.lifetimeValueOre),
      );
      expect(values.every((value) => value === 0)).toBe(true);
    });
  });
});
