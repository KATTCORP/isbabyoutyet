/**
 * Hannah Price Pilates: a London studio a few weeks old. No handle claimed
 * yet (it lives at its placeholder id), English-only copy with the Swedish
 * left blank, no testimonials, a couple of offerings and a handful of
 * bookings: the early state of a studio.
 */
import { DEFAULT_FEE_BASIS_POINTS } from "../studioOptions";
import type { SeedStudio } from "./types";
import { NO_SCENARIOS, weeklySlots } from "./types";

export const HANNAH_PRICE_PILATES: SeedStudio = {
  about: {
    en: "Small-group mat Pilates in Clerkenwell. Strong, slow and precise, with no reformer and no mirrors.",
    sv: "",
  },
  accent: "rose",
  bookingState: "open",
  cancellationWindowHours: 12,
  contact: { email: "hello@hannahpricepilates.example", instagram: null, phone: null },
  currency: "GBP",
  customers: [
    {
      email: "grace.okafor@example.com",
      groups: ["women"],
      joinedWeeksAgo: 2,
      locale: "en-GB",
      marketingConsent: true,
      name: "Grace Okafor",
      notes: "",
      regularity: 0.9,
    },
    {
      email: "megan.hughes@example.com",
      groups: ["women"],
      joinedWeeksAgo: 2,
      locale: "en-GB",
      marketingConsent: false,
      name: "Megan Hughes",
      notes: "Recovering from a lower-back strain; offer modifications.",
      regularity: 0.7,
    },
    {
      email: "rhys.morgan@example.com",
      groups: [],
      joinedWeeksAgo: 1,
      locale: "en-GB",
      marketingConsent: false,
      name: "Rhys Morgan",
      notes: "",
      regularity: 0.6,
    },
    {
      email: "ingrid.larsson@example.com",
      groups: ["women"],
      joinedWeeksAgo: 1,
      locale: "sv",
      marketingConsent: true,
      name: "Ingrid Larsson",
      notes: "",
      regularity: 0.5,
    },
  ],
  defaultLocale: "en-GB",
  feeBasisPoints: DEFAULT_FEE_BASIS_POINTS,
  handle: null,
  historyWeeks: 2,
  languages: ["en-GB"],
  location: {
    city: "London",
    directions: {
      en: "Use the side door on Central Street and take the lift to the second floor. Old Street and Angel are both ten minutes on foot.",
      sv: "",
    },
    postcode: "EC1V 8AJ",
    street: "90 Central Street",
    venueName: "St Luke's Community Hall",
  },
  name: "Hannah Price Pilates",
  offerings: [
    {
      audience: "everyone",
      capacity: 10,
      dated: [],
      description: {
        en: "Fifty-five minutes of classical mat Pilates: breath, control and a lot of core. Mats and props provided.",
        sv: "",
      },
      durationMinutes: 55,
      fill: { past: 0.3, upcoming: 0.25 },
      key: "mat",
      kind: "class",
      level: "allLevels",
      priceOre: 1800,
      status: "published",
      summary: { en: "Classical mat Pilates for every level.", sv: "" },
      tags: ["pilates", "drop-in"],
      title: { en: "Mat Pilates", sv: "" },
      weekly: { startLocal: "19:00", weekday: 3 },
    },
    {
      audience: "everyone",
      capacity: 8,
      dated: weeklySlots({ count: 4, firstWeek: 3, startLocal: "09:30", weekday: 6 }),
      description: {
        en: "Four Saturdays of hip, glute and foot strength for runners, with a take-home routine for the weeks in between.",
        sv: "",
      },
      durationMinutes: 60,
      fill: { past: 0, upcoming: 0.125 },
      key: "runners",
      kind: "course",
      level: "intermediate",
      priceOre: 6000,
      status: "published",
      summary: { en: "Four weeks of Pilates for stronger, steadier running.", sv: "" },
      tags: ["pilates", "running", "course"],
      title: { en: "Pilates for runners", sv: "" },
      weekly: null,
    },
    {
      audience: "everyone",
      capacity: 12,
      dated: [],
      description: { en: "", sv: "" },
      durationMinutes: 30,
      fill: { past: 0, upcoming: 0 },
      key: "lunch",
      kind: "class",
      level: "allLevels",
      priceOre: 1000,
      status: "draft",
      summary: { en: "", sv: "" },
      tags: [],
      title: { en: "Lunchtime stretch", sv: "" },
      weekly: { startLocal: "12:30", weekday: 5 },
    },
  ],
  page: {
    bio: {
      en: "I'm Hannah. I taught at two London studios for eight years before going independent this autumn. My classes are small on purpose: I want to see how you move.",
      sv: "",
    },
    faq: [
      {
        answer: { en: "Comfortable clothes and socks. Mats and props are provided.", sv: "" },
        question: { en: "What do I need?", sv: "" },
      },
      {
        answer: {
          en: "Up to 12 hours before the class, from the link in your confirmation.",
          sv: "",
        },
        question: { en: "Can I cancel?", sv: "" },
      },
    ],
    highlights: [
      {
        body: { en: "Never more than ten people on the mats.", sv: "" },
        title: { en: "Ten mats, no more", sv: "" },
      },
    ],
    testimonials: [],
  },
  previousHandles: [],
  scenarios: { ...NO_SCENARIOS, payOnSiteRate: 0.5 },
  tagline: { en: "Small-group mat Pilates in Clerkenwell.", sv: "" },
  theme: "sunrise",
  timeZone: "Europe/London",
};
