/**
 * Copy for studio pages that depends on data: kinds, levels, prices, the
 * weekly rule and course dates, always in the page's language (`locale`),
 * which may differ from the app's.
 */
import type { PublicOffering, PublicStudio } from "@marvetta/backend/convex/publicDto";
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import type { OfferingLevel } from "@marvetta/backend/src/studioOptions";
import { DAY_MS } from "@marvetta/backend/src/zonedTime";

import { formatLocalDateIn, formatMoneyIn } from "@/lib/format";
import type { BookAction } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type Message = (inputs: Record<string, never>, options: { locale: Locale }) => string;

const kindTitles = {
  class: m.site_kind_class,
  course: m.site_kind_course,
  pt: m.site_kind_pt,
} satisfies Record<OfferingKind, Message>;

const kindNames = {
  class: m.site_kind_class_one,
  course: m.site_kind_course_one,
  pt: m.site_kind_pt_one,
} satisfies Record<OfferingKind, Message>;

const levels = {
  advanced: m.site_level_advanced,
  allLevels: m.site_level_all,
  beginner: m.site_level_beginner,
  intermediate: m.site_level_intermediate,
} satisfies Record<OfferingLevel, Message>;

/** "Courses": a group's heading. */
export function kindTitle(kind: OfferingKind, locale: Locale): string {
  return kindTitles[kind]({}, { locale });
}

/** "Course": one offering's kind. */
export function kindName(kind: OfferingKind, locale: Locale): string {
  return kindNames[kind]({}, { locale });
}

export function levelName(level: OfferingLevel, locale: Locale): string {
  return levels[level]({}, { locale });
}

/** Money in the studio's currency, written the visitor's way ("1 600 kr", "SEK 1,600", "£18"). */
export function studioMoney(opts: {
  locale: Locale;
  ore: number;
  studio: Pick<PublicStudio, "currency">;
}): string {
  return formatMoneyIn({ currency: opts.studio.currency, locale: opts.locale, ore: opts.ore });
}

/** "200 kr per session", "1 200 kr for the course". */
export function offeringPrice(opts: {
  locale: Locale;
  offering: Pick<PublicOffering, "kind" | "priceOre">;
  studio: Pick<PublicStudio, "currency">;
}): string {
  const price = studioMoney({
    locale: opts.locale,
    ore: opts.offering.priceOre,
    studio: opts.studio,
  });
  return opts.offering.kind === "course"
    ? m.site_price_course({ price }, { locale: opts.locale })
    : m.site_price_session({ price }, { locale: opts.locale });
}

/** ISO weekday (1 = Monday) in `locale` ("Tuesday", "tisdag"). */
function weekdayIn(weekday: number, locale: Locale): string {
  // 1 January 2024 was a Monday.
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "long" }).format(
    Date.UTC(2024, 0, weekday),
  );
}

/**
 * When an offering happens, in a line: "Every Tuesday at 18:30" for a
 * class, "8 sessions from 14 January" for a course, null for PT.
 */
export function offeringWhen(opts: {
  locale: Locale;
  offering: Pick<PublicOffering, "course" | "weekly">;
  timeZone: string;
}): string | null {
  const locale = opts.locale;
  if (opts.offering.weekly) {
    return m.site_weekly(
      {
        time: opts.offering.weekly.startLocal,
        weekday: weekdayIn(opts.offering.weekly.weekday, locale),
      },
      { locale },
    );
  }
  const course = opts.offering.course;
  if (course) {
    const first = new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      timeZone: opts.timeZone,
    }).format(course.firstStartsAt);
    return m.site_course_dates({ count: course.sessionCount, date: first }, { locale });
  }
  return null;
}

/** "60 min". */
export function minutesText(minutes: number, locale: Locale): string {
  return m.site_minutes({ minutes }, { locale });
}

/** "Today", "Tomorrow" or "Thursday 17 December" for a local date. */
export function dayHeading(opts: { date: string; locale: Locale; today: string }): string {
  const locale = opts.locale;
  if (opts.date === opts.today) {
    return m.site_today({}, { locale });
  }
  const tomorrow = new Date(Date.parse(`${opts.today}T12:00:00Z`) + DAY_MS)
    .toISOString()
    .slice(0, 10);
  if (opts.date === tomorrow) {
    return m.site_tomorrow({}, { locale });
  }
  return formatLocalDateIn({ date: opts.date, locale, style: "long" });
}

/** "3 spots left", "Full", "Cancelled": a session's state in a few words. */
export function spotsText(opts: {
  locale: Locale;
  session: { availability: string; spotsLeft: number };
}): string {
  const locale = opts.locale;
  switch (opts.session.availability) {
    case "cancelled": {
      return m.site_cancelled({}, { locale });
    }
    case "started": {
      return m.site_started({}, { locale });
    }
    case "full": {
      return m.site_full({}, { locale });
    }
    default: {
      return opts.session.spotsLeft === 1
        ? m.site_spots_left_one({}, { locale })
        : m.site_spots_left({ count: opts.session.spotsLeft }, { locale });
    }
  }
}

/** What the button on a session or course says. */
export function actionLabel(action: BookAction, locale: Locale): string {
  switch (action) {
    case "book": {
      return m.site_book({}, { locale });
    }
    case "waitlist": {
      return m.site_join_waitlist({}, { locale });
    }
    case "paused": {
      return m.site_booking_paused({}, { locale });
    }
    case "cancelled": {
      return m.site_cancelled({}, { locale });
    }
    case "closed": {
      return m.site_closed({}, { locale });
    }
  }
}
