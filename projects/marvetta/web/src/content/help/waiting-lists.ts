import type { HelpArticle } from "@/content/help/types";

export const waitingLists: HelpArticle = {
  audience: "coach",
  category: "bookings",
  related: ["cancellations-and-refunds", "attendance", "courses"],
  slug: "waiting-lists",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "When a session is full, its Book button becomes Join the waiting list. The client gives their name and email as usual and is told their place in the queue. A full course has one queue for the whole course.",
            },
          ],
          heading: "How clients queue",
          id: "queue",
        },
        {
          blocks: [
            {
              items: [
                "Your overview lists every session with people waiting.",
                "Open the session. The waiting list sits under the roster, first in line at the top.",
                "When a spot frees up (someone cancels, or you add a spot), press Promote next to the person you want in.",
                "They're booked, and pay at the studio as usual.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Promoting is your call: skip ahead to a regular, or let the queue decide. The order is there to help, not to bind you.",
            },
          ],
          heading: "Fill the spot",
          id: "promote",
        },
        {
          blocks: [
            {
              kind: "note",
              text: "Automatic offers by email (the next in line gets a link to claim the spot) are on our list for a later release.",
            },
          ],
          heading: "Coming later",
          id: "later",
        },
      ],
      summary: "Full sessions take a queue, and you promote people in one tap when a spot opens.",
      title: "Waiting lists",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "När ett pass är fullt blir Boka-knappen Ställ dig i kö. Kunden fyller i namn och e-post som vanligt och får veta sin plats i kön. En full kurs har en kö för hela kursen.",
            },
          ],
          heading: "Så ställer sig kunder i kö",
          id: "ko",
        },
        {
          blocks: [
            {
              items: [
                "Översikten visar alla pass där någon står i kö.",
                "Öppna passet. Kön ligger under deltagarlistan, med den som stått längst överst.",
                "När en plats blir ledig (någon avbokar, eller du lägger till en plats) trycker du på Flytta in vid den du vill ha in.",
                "Hen är bokad och betalar på plats som vanligt.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Det är du som flyttar in: ta in en stammis före kön, eller låt ordningen avgöra. Ordningen finns för att hjälpa dig, inte binda dig.",
            },
          ],
          heading: "Fyll platsen",
          id: "flytta-in",
        },
        {
          blocks: [
            {
              kind: "note",
              text: "Automatiska erbjudanden via e-post (nästa i kön får en länk för att ta platsen) står på vår lista till en senare version.",
            },
          ],
          heading: "Kommer senare",
          id: "senare",
        },
      ],
      summary:
        "Fulla pass får en kö, och du flyttar in någon med ett tryck när en plats blir ledig.",
      title: "Köer",
    },
  },
  updated: "2026-12-15",
};
