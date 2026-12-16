import type { HelpArticle } from "@/content/help/types";

export const managingClients: HelpArticle = {
  audience: "coach",
  category: "running",
  related: ["attendance", "booking-as-a-client"],
  slug: "managing-clients",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Everyone who books with you becomes a client the first time they book, once per email address. Nobody has to make an account: a client who books again with the same email lands on the same record.",
            },
            {
              items: [
                "Clients lists everyone with their lifetime value, number of bookings and last visit.",
                "Search by name or email, and sort by name, newest, value, bookings or last visit.",
                "At the top: how many clients you have, what they've spent in total, the average, and how many are open to news.",
              ],
              kind: "list",
            },
          ],
          heading: "Your client list",
          id: "list",
        },
        {
          blocks: [
            {
              items: [
                "Their history: every session, with attendance, linking back to the roster.",
                "Their orders and what was refunded.",
                "Any waiting lists they're on, and their place.",
                "Private notes that only you see: an injury, a due date, a goal.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: '"Open to news" means the client ticked the box to hear from you when they booked. The box is never pre-ticked. Only send marketing to clients who said yes.',
            },
          ],
          heading: "One client, everything in one place",
          id: "client",
        },
      ],
      summary:
        "Every client once, with their history, value, waiting lists and your private notes.",
      title: "Managing your clients",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Alla som bokar hos dig blir kunder första gången de bokar, en gång per e-postadress. Ingen behöver skapa konto: en kund som bokar igen med samma e-post hamnar på samma kort.",
            },
            {
              items: [
                "Kunder visar alla med totalt värde, antal bokningar och senaste besök.",
                "Sök på namn eller e-post och sortera på namn, nyast, värde, bokningar eller senaste besök.",
                "Överst: hur många kunder du har, vad de handlat för totalt, snittet och hur många som vill ha nyheter.",
              ],
              kind: "list",
            },
          ],
          heading: "Din kundlista",
          id: "lista",
        },
        {
          blocks: [
            {
              items: [
                "Historiken: varje pass, med närvaro, och länk tillbaka till deltagarlistan.",
                "Köpen och vad som återbetalats.",
                "Köer hen står i, och på vilken plats.",
                "Privata anteckningar som bara du ser: en skada, ett beräknat förlossningsdatum, ett mål.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: '"Vill ha nyheter" betyder att kunden kryssade i rutan för att höra av dig när hen bokade. Rutan är aldrig förkryssad. Skicka bara marknadsföring till kunder som sagt ja.',
            },
          ],
          heading: "En kund, allt på ett ställe",
          id: "kund",
        },
      ],
      summary: "Varje kund en gång, med historik, värde, köer och dina privata anteckningar.",
      title: "Hantera dina kunder",
    },
  },
  updated: "2026-12-15",
};
