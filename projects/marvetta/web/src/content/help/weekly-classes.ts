import type { HelpArticle } from "@/content/help/types";

export const weeklyClasses: HelpArticle = {
  audience: "coach",
  category: "offerings",
  related: ["courses", "personal-training", "cancellations-and-refunds"],
  slug: "weekly-classes",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "A class is a drop-in session on the same day and time every week, like Women's training on Thursdays at 18:00. Clients book one session at a time.",
            },
            {
              items: [
                "Open Offerings and choose New → New class.",
                "Give it a title, a one-line summary and a description, in one language or both.",
                "Set the price per session, the number of spots, the length in minutes and the level.",
                "Choose the day and start time, then press Save draft.",
                "Check it over and press Publish. It appears on your page, with its sessions on your schedule.",
              ],
              kind: "steps",
            },
          ],
          heading: "Create a weekly class",
          id: "create",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Sessions are planned twelve weeks ahead and topped up automatically, so your schedule never runs out. Each session has its own spots, roster and waiting list.",
            },
            {
              kind: "note",
              text: "Changing the day or time moves only the sessions nobody has booked yet. Booked sessions stay where they are, so nobody is surprised.",
            },
            {
              kind: "tip",
              text: "Off for a week? Cancel just that session from the schedule. Everyone booked is refunded and sees your reason.",
            },
          ],
          heading: "Sessions, twelve weeks ahead",
          id: "sessions",
        },
      ],
      summary:
        "Set a day and a time once; Marvetta keeps twelve weeks of sessions on your schedule.",
      title: "Creating a weekly class",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "En klass är ett drop-in-pass samma dag och tid varje vecka, som Tjejträning på torsdagar kl. 18.00. Kunderna bokar ett pass i taget.",
            },
            {
              items: [
                "Öppna Utbud och välj Ny → Ny klass.",
                "Ge den ett namn, en kort beskrivning och en längre beskrivning, på ett språk eller båda.",
                "Ange pris per pass, antal platser, längd i minuter och nivå.",
                "Välj dag och starttid och tryck på Spara utkast.",
                "Titta igenom och tryck på Publicera. Klassen syns på din sida och passen hamnar i schemat.",
              ],
              kind: "steps",
            },
          ],
          heading: "Skapa en veckoklass",
          id: "skapa",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Passen planeras tolv veckor framåt och fylls på automatiskt, så schemat tar aldrig slut. Varje pass har egna platser, en egen deltagarlista och en egen kö.",
            },
            {
              kind: "note",
              text: "Byter du dag eller tid flyttas bara pass som ingen har bokat än. Bokade pass ligger kvar, så att ingen blir överraskad.",
            },
            {
              kind: "tip",
              text: "Ledig en vecka? Ställ in just det passet i schemat. Alla bokade får pengarna tillbaka och ser din förklaring.",
            },
          ],
          heading: "Pass tolv veckor framåt",
          id: "pass",
        },
      ],
      summary: "Ange dag och tid en gång, så håller Marvetta tolv veckors pass i ditt schema.",
      title: "Skapa en veckoklass",
    },
  },
  updated: "2026-12-15",
};
