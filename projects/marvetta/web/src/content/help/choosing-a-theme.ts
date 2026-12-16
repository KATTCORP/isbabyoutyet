import type { HelpArticle } from "@/content/help/types";

export const choosingATheme: HelpArticle = {
  audience: "coach",
  category: "getting-started",
  related: ["your-address", "languages"],
  slug: "choosing-a-theme",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Your page has six designed themes instead of a page builder. Each one sets the fonts, corners, surfaces and the shape of the top of your page; you add your accent colour. Everything you write stays the same when you switch.",
            },
            {
              items: [
                "Classic: warm white and soft cards. A safe, friendly start.",
                "Bold: a fight poster in ink and paper, with a marquee of what's on.",
                "Editorial: a magazine cover with serif type and numbered sections.",
                "Soft: cream, blush and rounded shapes. Calm and welcoming.",
                "Midnight: an evening studio in blue-black with a glowing accent.",
                "Nordic: cool white, light type and a northern-lights panel.",
              ],
              kind: "list",
            },
          ],
          heading: "Six themes",
          id: "themes",
        },
        {
          blocks: [
            {
              items: [
                "Open Settings → Look.",
                "Pick a style. The live preview beside it shows your name and tagline in that theme.",
                "Pick a colour: it colours your buttons and highlights, and your corner of the manage app too.",
                "Press Save changes. Your page updates straight away.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Not sure? Open the demo studio and the theme gallery on the features page, then pick the one that sounds like the way you coach.",
            },
          ],
          heading: "Change your look",
          id: "change",
        },
      ],
      summary: "Six designed themes and nine accent colours, with a live preview.",
      title: "Choosing a theme and a colour",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Din sida har sex färdiga teman i stället för en sidbyggare. Varje tema bestämmer typsnitt, hörn, ytor och hur toppen av sidan ser ut; du lägger till din accentfärg. Allt du har skrivit är kvar när du byter.",
            },
            {
              items: [
                "Classic: varmt vitt och mjuka kort. En trygg och vänlig start.",
                "Bold: en fightaffisch i svart och papper, med ett rullande band av vad som är på gång.",
                "Editorial: ett tidningsomslag med seriffer och numrerade avsnitt.",
                "Soft: grädde, rosa och rundade former. Lugnt och välkomnande.",
                "Midnight: en kvällsstudio i blåsvart med en lysande accent.",
                "Nordic: svalt vitt, lätt typografi och en norrskenspanel.",
              ],
              kind: "list",
            },
          ],
          heading: "Sex teman",
          id: "teman",
        },
        {
          blocks: [
            {
              items: [
                "Öppna Inställningar → Utseende.",
                "Välj en stil. Förhandsvisningen bredvid visar ditt namn och din slogan i det temat.",
                "Välj en färg: den färgar dina knappar och markeringar, och din del av appen också.",
                "Tryck på Spara ändringarna. Sidan uppdateras direkt.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Osäker? Titta på demostudion och temagalleriet på funktionssidan och välj det som låter som du när du coachar.",
            },
          ],
          heading: "Byt utseende",
          id: "byt",
        },
      ],
      summary: "Sex färdiga teman och nio accentfärger, med förhandsvisning.",
      title: "Välja tema och färg",
    },
  },
  updated: "2026-12-15",
};
