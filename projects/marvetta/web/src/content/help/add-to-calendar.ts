import type { HelpArticle } from "@/content/help/types";

export const addToCalendar: HelpArticle = {
  audience: "client",
  category: "clients",
  related: ["booking-as-a-client", "courses"],
  slug: "add-to-calendar",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Every booking can go straight into your calendar from your booking link, on iPhone, Android and desktop.",
            },
            {
              items: [
                "Add to calendar downloads a calendar file that Apple Calendar, Outlook and most phones open with one tap.",
                "Google Calendar opens Google with the session filled in: the time, the place and a link back to your booking.",
                "A course is one file with every date in it, so six Wednesdays go in at once.",
              ],
              kind: "list",
            },
          ],
          heading: "One tap from your booking link",
          id: "add",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "If the studio cancels a session, the calendar file marks it as cancelled. Download the file again from your booking link to update your calendar.",
            },
            {
              kind: "tip",
              text: "Times are in the studio's time zone. Booking from abroad? The studio page shows your own time beside the studio's.",
            },
          ],
          heading: "When something changes",
          id: "changes",
        },
      ],
      summary:
        "One tap from your booking link, and a course arrives as a single file with every date.",
      title: "Adding bookings to your calendar",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Varje bokning kan läggas direkt i din kalender från bokningslänken, i iPhone, Android och på datorn.",
            },
            {
              items: [
                "Lägg till i kalendern laddar ner en kalenderfil som Apple Kalender, Outlook och de flesta mobiler öppnar med ett tryck.",
                "Google Kalender öppnar Google med passet ifyllt: tiden, platsen och en länk tillbaka till bokningen.",
                "En kurs är en fil med alla datum, så sex onsdagar läggs in på en gång.",
              ],
              kind: "list",
            },
          ],
          heading: "Ett tryck från bokningslänken",
          id: "lagg-till",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Om studion ställer in ett pass markerar kalenderfilen det som inställt. Ladda ner filen igen från bokningslänken för att uppdatera kalendern.",
            },
            {
              kind: "tip",
              text: "Tiderna gäller studions tidszon. Bokar du från utlandet visar studiosidan din egen tid bredvid studions.",
            },
          ],
          heading: "När något ändras",
          id: "andringar",
        },
      ],
      summary: "Ett tryck från bokningslänken, och en kurs kommer som en enda fil med alla datum.",
      title: "Lägga bokningar i kalendern",
    },
  },
  updated: "2026-12-15",
};
