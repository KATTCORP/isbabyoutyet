import type { HelpArticle } from "@/content/help/types";

export const attendance: HelpArticle = {
  audience: "coach",
  category: "running",
  related: ["managing-clients", "waiting-lists"],
  slug: "attendance",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Every session has a roster: who's booked, whether they've paid, and who is waiting. Open it from the schedule or from Today on your overview.",
            },
            {
              items: [
                "Open Schedule and tap the session.",
                "Mark each person Here or No-show. It saves as you tap, even with a patchy signal in the basement.",
                "Took payment at the door? Press Mark paid next to their name.",
              ],
              kind: "steps",
            },
          ],
          heading: "Mark attendance",
          id: "mark",
        },
        {
          blocks: [
            {
              items: [
                "Your overview shows your attendance rate over the last eight weeks.",
                "Each client's last visit and history come from what you mark.",
                "Past sessions stay in Schedule → Past, page by page.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Mark attendance at the end of class while names are fresh. It takes ten seconds and keeps your numbers honest.",
            },
          ],
          heading: "Why it's worth it",
          id: "why",
        },
      ],
      summary: "Tick who came on the session's roster, and mark payments taken at the door.",
      title: "Marking attendance",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Varje pass har en deltagarlista: vem som är bokad, om hen har betalat och vem som står i kö. Öppna den från schemat eller från Idag på översikten.",
            },
            {
              items: [
                "Öppna Schema och tryck på passet.",
                "Markera var och en som Här eller Uteblev. Det sparas direkt, även med svag täckning i källaren.",
                "Tog du betalt i dörren? Tryck på Markera betald vid namnet.",
              ],
              kind: "steps",
            },
          ],
          heading: "Markera närvaro",
          id: "markera",
        },
        {
          blocks: [
            {
              items: [
                "Översikten visar din närvaro de senaste åtta veckorna.",
                "Varje kunds senaste besök och historik kommer från det du markerar.",
                "Tidigare pass finns kvar under Schema → Tidigare, sida för sida.",
              ],
              kind: "list",
            },
            {
              kind: "tip",
              text: "Markera närvaron direkt efter passet medan namnen sitter. Det tar tio sekunder och håller siffrorna ärliga.",
            },
          ],
          heading: "Därför lönar det sig",
          id: "varfor",
        },
      ],
      summary: "Bocka av vilka som kom i passets deltagarlista, och markera betalningar i dörren.",
      title: "Markera närvaro",
    },
  },
  updated: "2026-12-15",
};
