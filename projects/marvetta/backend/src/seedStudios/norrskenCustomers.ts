/**
 * Norrsken Studio's clients: Majorna neighbours, office workers on their
 * lunch break and a few English speakers. All made up; `@example.com` never
 * receives mail, so the demo can be seeded in every environment.
 */
import type { SeedCustomer } from "./types";

type Regular = { email: string; name: string; regularity: number };

/** A Swedish-speaking client who joined `joinedWeeksAgo` weeks before the seed. */
function client(opts: Regular & { joinedWeeksAgo: number }): SeedCustomer {
  return {
    email: opts.email,
    groups: [],
    joinedWeeksAgo: opts.joinedWeeksAgo,
    locale: "sv",
    marketingConsent: opts.regularity > 0.5,
    name: opts.name,
    notes: "",
    regularity: opts.regularity,
  };
}

export const norrskenCustomers: ReadonlyArray<SeedCustomer> = [
  client({
    email: "petra.lund@example.com",
    joinedWeeksAgo: 40,
    name: "Petra Lund",
    regularity: 0.9,
  }),
  client({
    email: "samir.aziz@example.com",
    joinedWeeksAgo: 36,
    name: "Samir Aziz",
    regularity: 0.85,
  }),
  {
    ...client({
      email: "karin.holmgren@example.com",
      joinedWeeksAgo: 30,
      name: "Karin Holmgren",
      regularity: 0.8,
    }),
    notes: "Ont i vänster knä, kör lättare variant på hopp.",
  },
  client({
    email: "oskar.berg@example.com",
    joinedWeeksAgo: 28,
    name: "Oskar Berg",
    regularity: 0.75,
  }),
  client({
    email: "linnea.sjoberg@example.com",
    joinedWeeksAgo: 26,
    name: "Linnéa Sjöberg",
    regularity: 0.7,
  }),
  client({
    email: "johan.wikstrom@example.com",
    joinedWeeksAgo: 24,
    name: "Johan Wikström",
    regularity: 0.65,
  }),
  client({
    email: "ebba.forsberg@example.com",
    joinedWeeksAgo: 22,
    name: "Ebba Forsberg",
    regularity: 0.6,
  }),
  client({
    email: "ali.hassan@example.com",
    joinedWeeksAgo: 20,
    name: "Ali Hassan",
    regularity: 0.6,
  }),
  client({
    email: "frida.nilsson@example.com",
    joinedWeeksAgo: 18,
    name: "Frida Nilsson",
    regularity: 0.55,
  }),
  client({
    email: "erik.dahl@example.com",
    joinedWeeksAgo: 16,
    name: "Erik Dahl",
    regularity: 0.5,
  }),
  client({
    email: "matilda.ek@example.com",
    joinedWeeksAgo: 14,
    name: "Matilda Ek",
    regularity: 0.5,
  }),
  client({
    email: "viktor.lindqvist@example.com",
    joinedWeeksAgo: 12,
    name: "Viktor Lindqvist",
    regularity: 0.45,
  }),
  client({
    email: "hanna.olsson@example.com",
    joinedWeeksAgo: 10,
    name: "Hanna Olsson",
    regularity: 0.4,
  }),
  client({
    email: "david.strand@example.com",
    joinedWeeksAgo: 9,
    name: "David Strand",
    regularity: 0.4,
  }),
  client({
    email: "sofia.engstrom@example.com",
    joinedWeeksAgo: 8,
    name: "Sofia Engström",
    regularity: 0.35,
  }),
  client({
    email: "anton.persson@example.com",
    joinedWeeksAgo: 6,
    name: "Anton Persson",
    regularity: 0.3,
  }),
  client({
    email: "nora.isaksson@example.com",
    joinedWeeksAgo: 5,
    name: "Nora Isaksson",
    regularity: 0.3,
  }),
  client({
    email: "elias.bjork@example.com",
    joinedWeeksAgo: 3,
    name: "Elias Björk",
    regularity: 0.25,
  }),
  client({
    email: "ida.magnusson@example.com",
    joinedWeeksAgo: 2,
    name: "Ida Magnusson",
    regularity: 0.2,
  }),
  {
    email: "tom.hughes@example.com",
    groups: [],
    joinedWeeksAgo: 20,
    locale: "en-GB",
    marketingConsent: true,
    name: "Tom Hughes",
    notes: "Prefers coaching in English.",
    regularity: 0.6,
  },
  {
    email: "aoife.byrne@example.com",
    groups: [],
    joinedWeeksAgo: 11,
    locale: "en-GB",
    marketingConsent: false,
    name: "Aoife Byrne",
    notes: "",
    regularity: 0.45,
  },
  {
    email: "lucia.romero@example.com",
    groups: [],
    joinedWeeksAgo: 4,
    locale: "en-GB",
    marketingConsent: false,
    name: "Lucía Romero",
    notes: "Training for her first half marathon.",
    regularity: 0.3,
  },
];
