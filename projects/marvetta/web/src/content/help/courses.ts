import type { HelpArticle } from "@/content/help/types";

export const courses: HelpArticle = {
  audience: "coach",
  category: "offerings",
  related: ["weekly-classes", "waiting-lists", "add-to-calendar"],
  slug: "courses",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "A course is a set of dated sessions that clients book as one, like six Wednesday mornings of training with your baby. One booking, one price, every date in the client's calendar at once.",
            },
            {
              items: [
                "Open Offerings and choose New → New course.",
                "Write the title and description, and set the price for the whole course, the spots and the length of each session.",
                "Press Save draft. The course dates section appears.",
                "Add every date and start time. Use Another date to add several at once.",
                "Press Publish. The course shows on your page with its dates, from the first to the last.",
              ],
              kind: "steps",
            },
          ],
          heading: "Create a course",
          id: "create",
        },
        {
          blocks: [
            {
              items: [
                "A course can be booked until its first session starts.",
                "When it's full, clients can join the waiting list for the whole course. Promoting someone books every session that's left.",
                "Clients get one calendar file with every date in it.",
                "Cancelling the course up to the cancellation window before the first session gives the client everything back.",
              ],
              kind: "list",
            },
          ],
          heading: "How booking a course works",
          id: "booking",
        },
        {
          blocks: [
            {
              kind: "tip",
              text: "Running the same course again next term? Create a new course for it, so each group keeps its own roster and history.",
            },
          ],
          heading: "Running it again",
          id: "again",
        },
      ],
      summary: "Dated sessions sold as one: one booking, one price, every date in the calendar.",
      title: "Creating a course",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "En kurs är ett antal pass med datum som kunderna bokar tillsammans, som sex onsdagsförmiddagar med bebisen. En bokning, ett pris och alla datum i kundens kalender på en gång.",
            },
            {
              items: [
                "Öppna Utbud och välj Ny → Ny kurs.",
                "Skriv namn och beskrivning och ange pris för hela kursen, antal platser och hur långt varje pass är.",
                "Tryck på Spara utkast. Nu dyker delen för kursdatum upp.",
                "Lägg till alla datum och starttider. Med Ett datum till lägger du till flera på en gång.",
                "Tryck på Publicera. Kursen syns på din sida med alla datum, från första till sista.",
              ],
              kind: "steps",
            },
          ],
          heading: "Skapa en kurs",
          id: "skapa",
        },
        {
          blocks: [
            {
              items: [
                "En kurs går att boka fram till att första passet börjar.",
                "När den är full kan kunder ställa sig i kö för hela kursen. Flyttar du in någon bokas alla pass som är kvar.",
                "Kunden får en kalenderfil med alla datum.",
                "Avbokar kunden kursen innan avbokningsfristen före första passet får hen tillbaka allt.",
              ],
              kind: "list",
            },
          ],
          heading: "Så bokas en kurs",
          id: "bokning",
        },
        {
          blocks: [
            {
              kind: "tip",
              text: "Ska du köra samma kurs nästa termin? Skapa en ny kurs för den, så att varje grupp får sin egen deltagarlista och historik.",
            },
          ],
          heading: "Köra den igen",
          id: "igen",
        },
      ],
      summary:
        "Pass med datum som säljs tillsammans: en bokning, ett pris, alla datum i kalendern.",
      title: "Skapa en kurs",
    },
  },
  updated: "2026-12-15",
};
