import type { HelpArticle } from "@/content/help/types";

export const pausingBookings: HelpArticle = {
  audience: "coach",
  category: "bookings",
  related: ["cancellations-and-refunds", "weekly-classes"],
  slug: "pausing-bookings",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Going on holiday, or full for the season? Pause booking instead of taking your page down. Your page, schedule and offerings stay up with a Booking paused note, and nobody can book or join a waiting list.",
            },
            {
              items: [
                "Open Settings → Booking.",
                "Press Pause booking and confirm.",
                "When you're back, press Open booking, here or on the banner on your overview.",
              ],
              kind: "steps",
            },
          ],
          heading: "Pause and resume",
          id: "pause",
        },
        {
          blocks: [
            {
              items: [
                "Bookings already made are kept and still run.",
                "Clients can still cancel from their booking links inside your window.",
                "Your weekly classes keep their schedule, ready for when you open again.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Away for just one session? Cancel that session instead: everyone booked is told why and refunded.",
            },
          ],
          heading: "What stays the same",
          id: "same",
        },
      ],
      summary: "Stop new bookings for a while without taking your page down.",
      title: "Pausing bookings",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Ska du på semester, eller är du fullbokad för säsongen? Pausa bokningen i stället för att ta ner sidan. Sidan, schemat och utbudet ligger kvar med texten Bokning pausad, och ingen kan boka eller ställa sig i kö.",
            },
            {
              items: [
                "Öppna Inställningar → Bokning.",
                "Tryck på Pausa bokningen och bekräfta.",
                "När du är tillbaka trycker du på Öppna bokningen, här eller i bannern på översikten.",
              ],
              kind: "steps",
            },
          ],
          heading: "Pausa och öppna igen",
          id: "pausa",
        },
        {
          blocks: [
            {
              items: [
                "Bokningar som redan är gjorda finns kvar och blir av.",
                "Kunderna kan fortfarande avboka via sina bokningslänkar inom fristen.",
                "Veckoklasserna behåller sitt schema, redo för när du öppnar igen.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Borta bara ett pass? Ställ in det passet i stället: alla bokade får veta varför och får pengarna tillbaka.",
            },
          ],
          heading: "Det här är oförändrat",
          id: "samma",
        },
      ],
      summary: "Stoppa nya bokningar ett tag utan att ta ner sidan.",
      title: "Pausa bokningen",
    },
  },
  updated: "2026-12-15",
};
