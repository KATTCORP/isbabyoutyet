/**
 * A coach's studios: create one, edit its settings and page, claim or
 * rename its handle, pause booking. Everything but `mine` and `create` runs
 * through `studioQuery` / `studioMutation`, so only the owner gets in.
 */
import { v } from "convex/values";
import {
  DEFAULT_CANCELLATION_WINDOW_HOURS,
  DEFAULT_FEE_BASIS_POINTS,
  DEFAULT_THEME,
} from "../src/studioOptions";
import { isStudioLanguages } from "../src/i18n";
import type { SupportedLocale } from "../src/i18n";
import { isValidTimeZone } from "../src/timeZone";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { refreshCustomerTotals } from "./bookingCore";
import { supportedLocaleValidator } from "./i18n";
import schema from "./schema";
import {
  coachMutation,
  coachQuery,
  studioError,
  studioMutation,
  studioQuery,
} from "./studioAccess";
import {
  claimStudioHandle,
  handleAvailability,
  studioSlug,
  suggestHandle,
  uniquePlaceholderId,
} from "./studioHandles";
import {
  accentValidator,
  bookingStateValidator,
  contactValidator,
  currencyValidator,
  localizedTextValidator,
  locationValidator,
  studioPageContentValidator,
  themeValidator,
} from "./validators";
import type { LocalizedText, StudioPageContent } from "./validators";

const MAX_NAME_LENGTH = 80;
const MAX_CANCELLATION_WINDOW_HOURS = 14 * 24;
const MAX_FAQ_ENTRIES = 20;
const MAX_HIGHLIGHTS = 8;
const MAX_TESTIMONIALS = 12;

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) {
    throw studioError("INVALID_INPUT", `A studio name is 1–${MAX_NAME_LENGTH} characters.`);
  }
  return trimmed;
}

function requireTimeZone(timeZone: string): void {
  if (!isValidTimeZone(timeZone)) {
    throw studioError("INVALID_INPUT", `Unknown time zone: ${timeZone}`);
  }
}

function requireLanguages(opts: {
  defaultLocale: SupportedLocale;
  languages: ReadonlyArray<SupportedLocale>;
}): void {
  if (!isStudioLanguages(opts)) {
    throw studioError(
      "INVALID_INPUT",
      "Pick one or both languages, with the main language among them.",
    );
  }
}

const studioDocValidator = schema.doc("studios");

/** The signed-in coach's studios, oldest first. */
export const mine = coachQuery({
  args: {},
  handler: async (ctx) => {
    const memberships = await ctx.db
      .query("studioMembers")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.coach.userId))
      .take(20);
    const studios = [];
    for (const membership of memberships) {
      const studio = await ctx.db.get("studios", membership.studioId);
      if (studio) {
        studios.push({ role: membership.role, slug: studioSlug(studio), studio });
      }
    }
    return studios;
  },
  returns: v.array(
    v.object({ role: v.literal("owner"), slug: v.string(), studio: studioDocValidator }),
  ),
});

/**
 * Creates a studio owned by the caller, at a fresh placeholder id, with
 * booking open and an empty page. Returns a handle suggested from the name
 * for the claim step.
 */
export const create = coachMutation({
  args: {
    currency: currencyValidator,
    defaultLocale: supportedLocaleValidator,
    /** The page's languages: by default just the coach's own. */
    languages: v.array(supportedLocaleValidator),
    name: v.string(),
    timeZone: v.string(),
  },
  handler: async (ctx, args) => {
    const name = cleanName(args.name);
    requireTimeZone(args.timeZone);
    requireLanguages(args);
    const now = Date.now();
    const placeholderId = await uniquePlaceholderId(ctx.db, Math.random);
    const empty: LocalizedText = { en: "", sv: "" };
    const studioId = await ctx.db.insert("studios", {
      about: empty,
      accent: "clay",
      bookingState: "open",
      cancellationWindowHours: DEFAULT_CANCELLATION_WINDOW_HOURS,
      contact: { email: null, instagram: null, phone: null },
      createdAt: now,
      currency: args.currency,
      defaultLocale: args.defaultLocale,
      feeBasisPoints: DEFAULT_FEE_BASIS_POINTS,
      handle: null,
      isDemo: false,
      isShowcase: false,
      languages: args.languages,
      live: false,
      location: null,
      name,
      placeholderId,
      tagline: empty,
      theme: DEFAULT_THEME,
      timeZone: args.timeZone,
    });
    await ctx.db.insert("studioPages", {
      bio: empty,
      faq: [],
      highlights: [],
      studioId,
      testimonials: [],
      updatedAt: now,
    });
    await ctx.db.insert("studioMembers", {
      createdAt: now,
      role: "owner",
      studioId,
      userId: ctx.coach.userId,
    });
    return {
      placeholderId,
      studioId,
      suggestedHandle: await suggestHandle(ctx.db, { name, studioId }),
    };
  },
  returns: v.object({
    placeholderId: v.string(),
    studioId: v.id("studios"),
    suggestedHandle: v.union(v.string(), v.null()),
  }),
});

/** Everything the settings screens edit, plus the handle history. */
export const settings = studioQuery({
  args: {},
  handler: async (ctx) => {
    const [page, handles] = await Promise.all([
      ctx.db
        .query("studioPages")
        .withIndex("by_studioId", (q) => q.eq("studioId", ctx.studio._id))
        .unique(),
      ctx.db
        .query("studioHandles")
        .withIndex("by_studioId", (q) => q.eq("studioId", ctx.studio._id))
        .take(100),
    ]);
    const content: StudioPageContent = page ?? {
      bio: { en: "", sv: "" },
      faq: [],
      highlights: [],
      testimonials: [],
    };
    return {
      handles: handles.map((row) => ({
        createdAt: row.createdAt,
        handle: row.handle,
        isCurrent: row.isCurrent,
      })),
      page: {
        bio: content.bio,
        faq: content.faq,
        highlights: content.highlights,
        testimonials: content.testimonials,
      },
      slug: studioSlug(ctx.studio),
      studio: ctx.studio,
      suggestedHandle:
        ctx.studio.handle === null
          ? await suggestHandle(ctx.db, { name: ctx.studio.name, studioId: ctx.studio._id })
          : null,
    };
  },
  returns: v.object({
    /** Every name the studio has had; old ones redirect to the current one. */
    handles: v.array(
      v.object({ createdAt: v.number(), handle: v.string(), isCurrent: v.boolean() }),
    ),
    page: studioPageContentValidator,
    slug: v.string(),
    studio: studioDocValidator,
    /** Only while no handle is claimed. */
    suggestedHandle: v.union(v.string(), v.null()),
  }),
});

/** Saves the settings form as a whole. */
export const updateSettings = studioMutation({
  args: {
    settings: v.object({
      about: localizedTextValidator,
      accent: accentValidator,
      cancellationWindowHours: v.number(),
      contact: contactValidator,
      /** Prices aren't converted; past orders keep the currency they were paid in. */
      currency: currencyValidator,
      defaultLocale: supportedLocaleValidator,
      languages: v.array(supportedLocaleValidator),
      location: v.union(locationValidator, v.null()),
      name: v.string(),
      tagline: localizedTextValidator,
      theme: themeValidator,
      timeZone: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    const form = args.settings;
    requireTimeZone(form.timeZone);
    requireLanguages(form);
    const hours = form.cancellationWindowHours;
    if (!Number.isInteger(hours) || hours < 0 || hours > MAX_CANCELLATION_WINDOW_HOURS) {
      throw studioError(
        "INVALID_INPUT",
        `The cancellation window is 0–${MAX_CANCELLATION_WINDOW_HOURS} whole hours.`,
      );
    }
    const instagram = form.contact.instagram?.trim().replace(/^@/, "") || null;
    await ctx.db.patch("studios", ctx.studio._id, {
      ...form,
      contact: { ...form.contact, instagram },
      name: cleanName(form.name),
    });
    if (form.currency !== ctx.studio.currency) {
      // Lifetime values count the studio's currency: recount them in the new one.
      await ctx.scheduler.runAfter(0, internal.studios.refreshTotalsPage, {
        cursor: null,
        studioId: ctx.studio._id,
      });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Recounts the clients' totals a page at a time, after a currency change:
 * a client's lifetime value only adds up orders in the studio's currency.
 */
export const refreshTotalsPage = internalMutation({
  args: { cursor: v.union(v.string(), v.null()), studioId: v.id("studios") },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("customers")
      .withIndex("by_studioId_and_createdAt", (q) => q.eq("studioId", args.studioId))
      .paginate({ cursor: args.cursor, numItems: 50 });
    for (const customer of page.page) {
      await refreshCustomerTotals(ctx.db, customer);
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.studios.refreshTotalsPage, {
        cursor: page.continueCursor,
        studioId: args.studioId,
      });
    }
    return null;
  },
  returns: v.null(),
});

/** Saves the page content (bio, highlights, FAQ, testimonials) as a whole. */
export const updatePage = studioMutation({
  args: { page: studioPageContentValidator },
  handler: async (ctx, args) => {
    const page = args.page;
    if (
      page.faq.length > MAX_FAQ_ENTRIES ||
      page.highlights.length > MAX_HIGHLIGHTS ||
      page.testimonials.length > MAX_TESTIMONIALS
    ) {
      throw studioError(
        "INVALID_INPUT",
        `At most ${MAX_FAQ_ENTRIES} questions, ${MAX_HIGHLIGHTS} highlights and ${MAX_TESTIMONIALS} testimonials.`,
      );
    }
    const existing = await ctx.db
      .query("studioPages")
      .withIndex("by_studioId", (q) => q.eq("studioId", ctx.studio._id))
      .unique();
    const updatedAt = Date.now();
    if (existing) {
      await ctx.db.patch("studioPages", existing._id, { ...page, updatedAt });
    } else {
      await ctx.db.insert("studioPages", { ...page, studioId: ctx.studio._id, updatedAt });
    }
    return null;
  },
  returns: v.null(),
});

/** Live check for the handle field: normalized, and why not if it can't be used. */
export const checkHandle = studioQuery({
  args: { handle: v.string() },
  handler: async (ctx, args) => {
    return await handleAvailability(ctx.db, { handle: args.handle, studioId: ctx.studio._id });
  },
  returns: v.union(
    v.object({ available: v.literal(true), handle: v.string() }),
    v.object({
      available: v.literal(false),
      problem: v.union(
        v.literal("length"),
        v.literal("characters"),
        v.literal("hyphens"),
        v.literal("placeholder"),
        v.literal("reserved"),
        v.literal("taken"),
      ),
    }),
  ),
});

/**
 * Claims a handle, or renames the studio to a new one. The old handle and
 * the placeholder id keep working as redirects.
 */
export const claimHandle = studioMutation({
  args: { handle: v.string() },
  handler: async (ctx, args) => {
    const handle = await claimStudioHandle(ctx.db, {
      handle: args.handle,
      now: Date.now(),
      studio: ctx.studio,
    });
    return { handle };
  },
  returns: v.object({ handle: v.string() }),
});

/**
 * Opens the studio's public pages to everyone while marvetta.com is still
 * gated (`live: true`), or hides them again behind the launch gate.
 */
export const setLive = studioMutation({
  args: { live: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch("studios", ctx.studio._id, { live: args.live });
    return null;
  },
  returns: v.null(),
});

/** Pauses or reopens booking; the page stays up either way. */
export const setBookingState = studioMutation({
  args: { bookingState: bookingStateValidator },
  handler: async (ctx, args) => {
    await ctx.db.patch("studios", ctx.studio._id, { bookingState: args.bookingState });
    return null;
  },
  returns: v.null(),
});
