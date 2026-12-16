import type { HelpArticle } from "@/content/help/types";

export const personalTraining: HelpArticle = {
  audience: "coach",
  category: "offerings",
  related: ["weekly-classes", "managing-clients", "cancellations-and-refunds"],
  slug: "personal-training",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Personal training is one-to-one. You publish the slots you want to sell, and a client books one slot at a time. Each slot has a single spot.",
            },
            {
              items: [
                "Open Offerings and choose New → New PT.",
                "Write what the session is, and set the price and the length.",
                "Press Save draft, then add slots: a date and a start time each.",
                "Press Publish. Free slots show on your page and in your schedule.",
              ],
              kind: "steps",
            },
          ],
          heading: "Set up PT slots",
          id: "create",
        },
        {
          blocks: [
            {
              items: [
                "Add new slots whenever your week opens up; remove a slot nobody has booked.",
                "A booked slot works like any session: you see who's coming and can mark attendance.",
                "If a client can't make it, they cancel from their booking link inside your cancellation window.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Offer a first session at a lower price as its own PT offering, so new clients can try you out.",
            },
          ],
          heading: "Running your slots",
          id: "running",
        },
      ],
      summary: "Publish one-to-one slots by date; clients book the one that suits them.",
      title: "Personal training slots",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Personlig träning är en mot en. Du publicerar de tider du vill sälja och kunden bokar en tid i taget. Varje tid har en plats.",
            },
            {
              items: [
                "Öppna Utbud och välj Ny → Ny PT.",
                "Beskriv passet och ange pris och längd.",
                "Tryck på Spara utkast och lägg sedan till tider: ett datum och en starttid för varje.",
                "Tryck på Publicera. Lediga tider syns på din sida och i schemat.",
              ],
              kind: "steps",
            },
          ],
          heading: "Lägg upp PT-tider",
          id: "skapa",
        },
        {
          blocks: [
            {
              items: [
                "Lägg till nya tider när veckan öppnar sig, och ta bort en tid som ingen har bokat.",
                "En bokad tid fungerar som vilket pass som helst: du ser vem som kommer och kan markera närvaro.",
                "Kan kunden inte komma avbokar hen via sin bokningslänk inom din avbokningsfrist.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Erbjud ett första pass till lägre pris som ett eget PT-erbjudande, så kan nya kunder prova på.",
            },
          ],
          heading: "Sköta dina tider",
          id: "skota",
        },
      ],
      summary: "Publicera tider på tu man hand per datum, så bokar kunden den som passar.",
      title: "PT-tider",
    },
  },
  updated: "2026-12-15",
};
