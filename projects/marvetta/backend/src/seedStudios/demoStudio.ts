/**
 * Norrsken Studio: the public demo the marketing site links to. It is seeded
 * in every environment, production included (`seed:seedDemoStudio`), owned
 * by a sentinel user nobody can sign in as, and booking is switched off with
 * a "this is a demo" state. It has no clients: its sessions show plausible
 * spots left from `demoBookedCount` instead of real bookings.
 */
import type { SeedStudio } from "./types";
import { NO_SCENARIOS, weeklySlots } from "./types";

/** `studioMembers.userId` of the demo; not a Better Auth user. */
export const DEMO_OWNER_USER_ID = "marvetta-demo-owner";

/** Reserved for the demo; no coach can claim it. */
export const DEMO_STUDIO_HANDLE = "norrsken-studio";

export const DEMO_STUDIO: SeedStudio = {
  about: {
    en: "Norrsken is a light, calm studio in Majorna for strength, yoga and mobility. Classes are small, coaching is personal, and there is always tea afterwards.",
    sv: "Norrsken är en ljus och lugn studio i Majorna för styrka, yoga och rörlighet. Klasserna är små, coachningen personlig och det finns alltid te efteråt.",
  },
  accent: "forest",
  bookingState: "open",
  cancellationWindowHours: 12,
  contact: { email: "hej@norrsken.example", instagram: "norrskenstudio", phone: null },
  currency: "SEK",
  customers: [],
  defaultLocale: "sv",
  feeBasisPoints: 0,
  handle: DEMO_STUDIO_HANDLE,
  historyWeeks: 0,
  languages: ["sv", "en-GB"],
  location: {
    city: "Göteborg",
    directions: {
      en: "Above the bike shop, second floor. Tram 3, 9 or 11 to Mariaplan, then two minutes on foot.",
      sv: "Ovanför cykelaffären, andra våningen. Spårvagn 3, 9 eller 11 till Mariaplan, sedan två minuter till fots.",
    },
    postcode: "414 63",
    street: "Allmänna vägen 12",
    venueName: "Norrsken Studio",
  },
  name: "Norrsken Studio",
  offerings: [
    {
      audience: "everyone",
      capacity: 14,
      dated: [],
      description: {
        en: "A slow, strong vinyasa flow to wake up the body before work. Mats, blocks and blankets provided.",
        sv: "Ett lugnt men starkt vinyasaflöde som väcker kroppen före jobbet. Mattor, block och filtar finns på plats.",
      },
      durationMinutes: 60,
      fill: { past: 0, upcoming: 0 },
      key: "yoga",
      kind: "class",
      level: "allLevels",
      priceOre: 18_000,
      status: "published",
      summary: {
        en: "Wake up with a strong, slow flow.",
        sv: "Vakna med ett lugnt, starkt flöde.",
      },
      tags: ["yoga", "drop-in"],
      title: { en: "Morning yoga flow", sv: "Morgonyoga" },
      weekly: { startLocal: "07:00", weekday: 1 },
    },
    {
      audience: "everyone",
      capacity: 12,
      dated: [],
      description: {
        en: "Swings, presses and carries in small groups, with technique coached rep by rep. Bells from 6 to 32 kg.",
        sv: "Svingar, press och bärövningar i små grupper, med teknikcoachning för varje repetition. Klockor från 6 till 32 kg.",
      },
      durationMinutes: 50,
      fill: { past: 0, upcoming: 0 },
      key: "kettlebell",
      kind: "class",
      level: "intermediate",
      priceOre: 20_000,
      status: "published",
      summary: { en: "Coached kettlebell strength.", sv: "Kettlebellstyrka med coachning." },
      tags: ["strength", "drop-in"],
      title: { en: "Kettlebell strength", sv: "Kettlebellstyrka" },
      weekly: { startLocal: "18:00", weekday: 3 },
    },
    {
      audience: "everyone",
      capacity: 16,
      dated: [],
      description: {
        en: "Forty minutes for hips, shoulders and back: the antidote to a morning at a desk.",
        sv: "Fyrtio minuter för höfter, axlar och rygg: motgiftet mot en förmiddag vid skrivbordet.",
      },
      durationMinutes: 40,
      fill: { past: 0, upcoming: 0 },
      key: "mobility",
      kind: "class",
      level: "allLevels",
      priceOre: 14_000,
      status: "published",
      summary: {
        en: "A lunchtime reset for desk bodies.",
        sv: "Lunchpaus för stela skrivbordskroppar.",
      },
      tags: ["mobility", "drop-in"],
      title: { en: "Lunchtime mobility", sv: "Lunchrörlighet" },
      weekly: { startLocal: "12:00", weekday: 5 },
    },
    {
      audience: "everyone",
      capacity: 18,
      dated: [],
      description: {
        en: "A full-body circuit to music, scaled for everyone. The busiest hour of our week.",
        sv: "Helkroppscirkel till musik, anpassad för alla. Veckans mest välbesökta timme.",
      },
      durationMinutes: 60,
      fill: { past: 0, upcoming: 0 },
      key: "saturday",
      kind: "class",
      level: "allLevels",
      priceOre: 18_000,
      status: "published",
      summary: { en: "Full-body circuit to music.", sv: "Helkroppscirkel till musik." },
      tags: ["conditioning", "drop-in"],
      title: { en: "Saturday sweat", sv: "Lördagssvett" },
      weekly: { startLocal: "10:00", weekday: 6 },
    },
    {
      audience: "everyone",
      capacity: 12,
      dated: weeklySlots({ count: 6, firstWeek: 2, startLocal: "18:30", weekday: 2 }),
      description: {
        en: "Six Tuesdays of strength work for runners: single-leg strength, hip stability and calf capacity, with a programme to take home.",
        sv: "Sex tisdagar med styrketräning för löpare: enbensstyrka, höftstabilitet och vader, med ett program att ta med hem.",
      },
      durationMinutes: 60,
      fill: { past: 0, upcoming: 0 },
      key: "runners",
      kind: "course",
      level: "intermediate",
      priceOre: 120_000,
      status: "published",
      summary: { en: "Six weeks of strength for runners.", sv: "Sex veckors styrka för löpare." },
      tags: ["strength", "running", "course"],
      title: { en: "Strength for runners", sv: "Styrka för löpare" },
      weekly: null,
    },
  ],
  page: {
    bio: {
      en: "Norrsken is run by Maja and Jonas, a yoga teacher and a strength coach who got tired of choosing between the two.",
      sv: "Norrsken drivs av Maja och Jonas, en yogalärare och en styrketränare som tröttnade på att välja mellan de två.",
    },
    faq: [
      {
        answer: {
          en: "No. Every class is scaled, and the coaches will show you the easier and harder version of each exercise.",
          sv: "Nej. Alla pass anpassas, och tränarna visar en lättare och en tuffare variant av varje övning.",
        },
        question: { en: "Do I need experience?", sv: "Behöver jag ha tränat förut?" },
      },
      {
        answer: {
          en: "Up to 12 hours before the start, from the link in your confirmation email.",
          sv: "Fram till 12 timmar före start, via länken i bekräftelsemejlet.",
        },
        question: { en: "How do I cancel?", sv: "Hur avbokar jag?" },
      },
      {
        answer: {
          en: "Yes, changing rooms with showers on the same floor.",
          sv: "Ja, omklädningsrum med dusch på samma våning.",
        },
        question: { en: "Are there showers?", sv: "Finns det dusch?" },
      },
    ],
    highlights: [
      {
        body: {
          en: "Never more than eighteen people in a class.",
          sv: "Aldrig fler än arton personer på ett pass.",
        },
        title: { en: "Small classes", sv: "Små grupper" },
      },
      {
        body: { en: "Strength and yoga under one roof.", sv: "Styrka och yoga under samma tak." },
        title: { en: "Both sides of training", sv: "Båda sidor av träningen" },
      },
    ],
    testimonials: [
      {
        context: { en: "Kettlebell strength", sv: "Kettlebellstyrka" },
        name: "Petra L.",
        quote: {
          en: "The first gym where I've felt coached, not just counted.",
          sv: "Det första gymmet där jag känt mig coachad, inte bara räknad.",
        },
      },
      {
        context: { en: "Morning yoga", sv: "Morgonyoga" },
        name: "Samir A.",
        quote: {
          en: "Monday mornings went from dreaded to my favourite hour of the week.",
          sv: "Måndagsmorgnarna gick från fasa till veckans bästa timme.",
        },
      },
    ],
  },
  previousHandles: [],
  scenarios: NO_SCENARIOS,
  tagline: {
    en: "Strength, yoga and mobility in Majorna, Göteborg.",
    sv: "Styrka, yoga och rörlighet i Majorna, Göteborg.",
  },
  theme: "botanical",
  timeZone: "Europe/Stockholm",
};

/**
 * Seats the demo shows as taken, so its schedule looks lived in without
 * any client rows: a stable 45–100 % of capacity per session.
 */
export function demoBookedCount(opts: { capacity: number; startsAt: number }): number {
  const hash = Math.abs(Math.sin(opts.startsAt / 3_600_000) * 10_000) % 1;
  return Math.min(opts.capacity, Math.round(opts.capacity * (0.45 + hash * 0.55)));
}
