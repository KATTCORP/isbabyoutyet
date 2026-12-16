import type { HelpArticle } from "@/content/help/types";

export const bookingAsAClient: HelpArticle = {
  audience: "client",
  category: "clients",
  related: ["add-to-calendar", "cancellations-and-refunds", "waiting-lists"],
  slug: "booking-as-a-client",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "You don't need an account or a password to book with a coach on Marvetta. Your email is enough.",
            },
            {
              items: [
                "Open your coach's page (marvetta.com/their-name) and pick a session, a course or a PT slot.",
                "Press Book. Enter your name and email. Tick the box only if you'd like news from the studio.",
                "Press Book again. You land on your booking page: that's your booking link.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Bookmark your booking page or keep the tab. Anyone with the link can see and cancel the booking, so keep it to yourself.",
            },
          ],
          heading: "Book in under 30 seconds",
          id: "book",
        },
        {
          blocks: [
            {
              items: [
                "Your booking page shows when and where, with directions, and how you pay (at the studio, for now).",
                "Add the session, or every date of a course, to your calendar from there.",
                "It also says until when you can cancel and get your money back.",
              ],
              kind: "list",
            },
          ],
          heading: "Your booking link",
          id: "link",
        },
        {
          blocks: [
            {
              items: [
                "Open your booking link and press Cancel booking.",
                "The page shows what you get back. Confirm, and your spot goes to the next person in line.",
              ],
              kind: "steps",
            },
            {
              kind: "note",
              text: "After the studio's cancellation window has passed, the link asks you to contact the studio instead.",
            },
          ],
          heading: "Cancel a booking",
          id: "cancel",
        },
      ],
      summary:
        "No account, no password: book with your name and email, and cancel from your booking link.",
      title: "How clients book and cancel",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Du behöver inget konto eller lösenord för att boka hos en coach på Marvetta. Din e-post räcker.",
            },
            {
              items: [
                "Öppna coachens sida (marvetta.com/deras-namn) och välj ett pass, en kurs eller en PT-tid.",
                "Tryck på Boka. Fyll i namn och e-post. Kryssa bara i rutan om du vill ha nyheter från studion.",
                "Tryck på Boka igen. Du hamnar på din bokningssida: det är din bokningslänk.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Spara bokningssidan som bokmärke eller låt fliken vara öppen. Den som har länken kan se och avboka bokningen, så behåll den för dig själv.",
            },
          ],
          heading: "Boka på under 30 sekunder",
          id: "boka",
        },
        {
          blocks: [
            {
              items: [
                "Bokningssidan visar när och var, med vägbeskrivning, och hur du betalar (på plats, tills vidare).",
                "Därifrån lägger du passet, eller kursens alla datum, i din kalender.",
                "Där står också fram till när du kan avboka och få pengarna tillbaka.",
              ],
              kind: "list",
            },
          ],
          heading: "Din bokningslänk",
          id: "lank",
        },
        {
          blocks: [
            {
              items: [
                "Öppna bokningslänken och tryck på Avboka.",
                "Sidan visar vad du får tillbaka. Bekräfta, så går platsen till nästa i kön.",
              ],
              kind: "steps",
            },
            {
              kind: "note",
              text: "När studions avbokningsfrist har passerat ber länken dig att kontakta studion i stället.",
            },
          ],
          heading: "Avboka",
          id: "avboka",
        },
      ],
      summary:
        "Inget konto, inget lösenord: boka med namn och e-post, och avboka via din bokningslänk.",
      title: "Så bokar och avbokar kunder",
    },
  },
  updated: "2026-12-15",
};
