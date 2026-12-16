import type { HelpArticle } from "@/content/help/types";

export const languages: HelpArticle = {
  audience: "coach",
  category: "getting-started",
  related: ["getting-started", "choosing-a-theme", "booking-as-a-client"],
  slug: "languages",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Marvetta itself speaks English and Swedish: the manage app, the booking step and the booking link. Your page is in the languages you choose: just yours, or both.",
            },
            {
              items: [
                "Pick your page's languages under Settings → Studio → Languages. A new studio starts with the language you write in.",
                "With one language, your whole page is in it, buttons and dates included, and there is no language switch.",
                "With both, your page opens in your main language and visitors switch with the EN / SV buttons at the top. Their choice is remembered.",
                "Booking links and calendar files follow the client's language when your page has it, and your main language otherwise.",
              ],
              kind: "list",
            },
          ],
          heading: "How languages work",
          id: "how",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "With one language, every text has one field. With both, each text has an English and a Swedish side. Write both sides, or just one: a side you leave empty shows the other language. A small dot in the offering editor tells you which side is still empty.",
            },
            {
              kind: "tip",
              text: 'Many coaches write class names in one language for both sides ("Muay Thai" is Muay Thai in Swedish too) and translate only the descriptions.',
            },
          ],
          heading: "Writing in two languages",
          id: "writing",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Turning a language off hides it from your page and from the editors. Nothing you wrote in it is deleted: turn it back on and it's all there again.",
            },
            {
              kind: "note",
              text: "A class, course or PT needs its name in one of your page's languages to be published. A name written only in a language you've turned off doesn't count.",
            },
          ],
          heading: "Turning a language off",
          id: "off",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Your own language in the manage app follows the switch in your account menu. It doesn't change your page.",
            },
          ],
          heading: "The language you work in",
          id: "app",
        },
      ],
      summary:
        "Your page in one language or both, what visitors see, and what happens when you turn one off.",
      title: "Languages: one or both",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Marvetta pratar själv svenska och engelska: i appen, i bokningssteget och i bokningslänken. Din sida är på de språk du väljer: bara ditt, eller båda.",
            },
            {
              items: [
                "Välj sidans språk under Inställningar → Studio → Språk. En ny studio börjar med språket du skriver på.",
                "Med ett språk är hela sidan på det, knappar och datum också, och det finns ingen språkknapp.",
                "Med båda öppnas sidan på ditt huvudspråk, och besökarna byter med SV / EN högst upp. Valet sparas.",
                "Bokningslänkar och kalenderfiler följer kundens språk om din sida har det, och annars ditt huvudspråk.",
              ],
              kind: "list",
            },
          ],
          heading: "Så fungerar språken",
          id: "sa-funkar-det",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Med ett språk har varje text ett fält. Med båda har varje text en svensk och en engelsk sida. Skriv båda sidorna, eller bara en: en sida du lämnar tom visar det andra språket. En liten prick i redigeraren för pass visar vilken sida som är tom.",
            },
            {
              kind: "tip",
              text: 'Många coacher skriver klassnamnen på ett språk för båda sidorna ("Muay Thai" heter Muay Thai på svenska också) och översätter bara beskrivningarna.',
            },
          ],
          heading: "Skriva på två språk",
          id: "skriva",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Stänger du av ett språk döljs det på din sida och i redigeringen. Inget du skrivit på det raderas: slå på det igen så finns allt kvar.",
            },
            {
              kind: "note",
              text: "En klass, kurs eller PT behöver ett namn på ett av sidans språk för att publiceras. Ett namn som bara finns på ett avstängt språk räknas inte.",
            },
          ],
          heading: "Stänga av ett språk",
          id: "av",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Ditt eget språk i appen följer valet i kontomenyn. Det ändrar inte din sida.",
            },
          ],
          heading: "Språket du jobbar på",
          id: "appen",
        },
      ],
      summary:
        "Din sida på ett språk eller båda, vad besökarna ser, och vad som händer när du stänger av ett.",
      title: "Språk: ett eller båda",
    },
  },
  updated: "2026-12-15",
};
