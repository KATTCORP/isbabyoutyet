/**
 * The help centre's articles, one module each, in the order the index
 * lists them within a category. Add an article: write the module beside
 * this file, then list it here.
 */
import { addToCalendar } from "@/content/help/add-to-calendar";
import { attendance } from "@/content/help/attendance";
import { bookingAsAClient } from "@/content/help/booking-as-a-client";
import { cancellationsAndRefunds } from "@/content/help/cancellations-and-refunds";
import { choosingATheme } from "@/content/help/choosing-a-theme";
import { courses } from "@/content/help/courses";
import { gettingStarted } from "@/content/help/getting-started";
import { languages } from "@/content/help/languages";
import { managingClients } from "@/content/help/managing-clients";
import { pausingBookings } from "@/content/help/pausing-bookings";
import { paymentsComing } from "@/content/help/payments-coming";
import { personalTraining } from "@/content/help/personal-training";
import type { HelpArticle } from "@/content/help/types";
import { waitingLists } from "@/content/help/waiting-lists";
import { weeklyClasses } from "@/content/help/weekly-classes";
import { yourAddress } from "@/content/help/your-address";

export const HELP_ARTICLES: ReadonlyArray<HelpArticle> = [
  gettingStarted,
  yourAddress,
  choosingATheme,
  languages,
  weeklyClasses,
  courses,
  personalTraining,
  cancellationsAndRefunds,
  waitingLists,
  pausingBookings,
  attendance,
  managingClients,
  bookingAsAClient,
  addToCalendar,
  paymentsComing,
];

/** The article at `/help/{slug}`, or null. */
export function helpArticle(slug: string): HelpArticle | null {
  return HELP_ARTICLES.find((article) => article.slug === slug) ?? null;
}
