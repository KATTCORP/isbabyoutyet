/**
 * Test coaches seeded on local backends and Vercel previews, never on
 * production. Together they cover every state the app can show today: both
 * languages, more than one time zone, a verified and an unverified email,
 * and a long name with Swedish letters. The web login page lists them in its
 * test-account picker (`import.meta.env.DEV` or `VITE_HAS_DEMO_LOGIN`).
 *
 * They use `@example.com`, which can never receive mail, so previews log
 * their emails (password reset links) instead of sending them. Keep the
 * table in `projects/marvetta/README.md` in sync when changing them.
 */
import type { SupportedLocale } from "./i18n";

type DemoCoach = {
  email: string;
  /** Seeded as is: `true` as if the coach had completed a password reset. */
  emailVerified: boolean;
  /** What the login page's picker shows. */
  label: string;
  locale: SupportedLocale;
  name: string;
  password: string;
  timeZone: string;
};

/** Every test coach's password. */
export const DEMO_PASSWORD = "password";

export const DEMO_COACHES = [
  {
    email: "elin.andersson@example.com",
    emailVerified: true,
    label: "Elin Andersson: Swedish, Stockholm, verified email",
    locale: "sv",
    name: "Elin Andersson",
    password: DEMO_PASSWORD,
    timeZone: "Europe/Stockholm",
  },
  {
    email: "hannah.price@example.com",
    emailVerified: false,
    label: "Hannah Price: English, London, unverified email",
    locale: "en-GB",
    name: "Hannah Price",
    password: DEMO_PASSWORD,
    timeZone: "Europe/London",
  },
  {
    email: "asa.lindqvist-oberg@example.com",
    emailVerified: true,
    label: "Åsa Lindqvist-Öberg: English, Stockholm, long name",
    locale: "en-GB",
    name: "Åsa Lindqvist-Öberg",
    password: DEMO_PASSWORD,
    timeZone: "Europe/Stockholm",
  },
] as const satisfies ReadonlyArray<DemoCoach>;
