import type { HelpArticle } from "@/content/help/types";

export const cancellationsAndRefunds: HelpArticle = {
  audience: "coach",
  category: "bookings",
  related: ["waiting-lists", "booking-as-a-client", "payments-coming"],
  slug: "cancellations-and-refunds",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Your cancellation window is how many hours before a session clients can cancel by themselves and get everything back. The default is 24 hours.",
            },
            {
              items: [
                "Open Settings → Booking.",
                "Pick 0, 12, 24 or 48 hours, or type any whole number up to two weeks.",
                "Press Save changes. Your page and every booking link explain the rule in plain words.",
              ],
              kind: "steps",
            },
          ],
          heading: "Set your cancellation window",
          id: "window",
        },
        {
          blocks: [
            {
              items: [
                "Inside the window, a client cancels from their booking link in two taps, and their spot opens for the waiting list.",
                "After the window, the link tells them to contact you. You decide.",
                "A course follows the window before its first session.",
              ],
              kind: "list",
            },
          ],
          heading: "When a client cancels",
          id: "client",
        },
        {
          blocks: [
            {
              items: [
                "Cancel one booking from the session's roster and choose a full refund, part of it, or none (for a late cancellation).",
                "Cancel a whole session (you're ill, the hall is double-booked): everyone booked gets a full refund, sees your reason, and their calendar entry is cancelled.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: "Until online payments arrive, clients pay at the studio. A refund is then recorded on the booking so you know what you owe back, and nothing is charged or paid out automatically.",
            },
          ],
          heading: "When you cancel",
          id: "coach",
        },
      ],
      summary:
        "Choose how late clients can cancel themselves, and refund in one step when you cancel.",
      title: "Cancellation window and refunds",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Avbokningsfristen är hur många timmar före ett pass kunderna själva kan avboka och få tillbaka allt. Standard är 24 timmar.",
            },
            {
              items: [
                "Öppna Inställningar → Bokning.",
                "Välj 0, 12, 24 eller 48 timmar, eller skriv valfritt antal hela timmar upp till två veckor.",
                "Tryck på Spara ändringarna. Din sida och alla bokningslänkar förklarar regeln med vanliga ord.",
              ],
              kind: "steps",
            },
          ],
          heading: "Ställ in avbokningsfristen",
          id: "frist",
        },
        {
          blocks: [
            {
              items: [
                "Inom fristen avbokar kunden via sin bokningslänk med två tryck, och platsen blir ledig för kön.",
                "Efter fristen säger länken åt kunden att höra av sig till dig. Du bestämmer.",
                "För en kurs gäller fristen före det första passet.",
              ],
              kind: "list",
            },
          ],
          heading: "När en kund avbokar",
          id: "kund",
        },
        {
          blocks: [
            {
              items: [
                "Avboka en bokning från passets deltagarlista och välj hela beloppet, en del eller ingen återbetalning (vid sen avbokning).",
                "Ställ in ett helt pass (du är sjuk, lokalen är dubbelbokad): alla bokade får hela beloppet tillbaka, ser din förklaring och kalenderposten ställs in.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: "Tills betalning på nätet finns betalar kunderna på plats. En återbetalning noteras då på bokningen så att du vet vad du är skyldig, och inget dras eller betalas ut automatiskt.",
            },
          ],
          heading: "När du ställer in",
          id: "coach",
        },
      ],
      summary:
        "Välj hur sent kunderna själva får avboka, och återbetala i ett steg när du ställer in.",
      title: "Avbokningsfrist och återbetalning",
    },
  },
  updated: "2026-12-15",
};
