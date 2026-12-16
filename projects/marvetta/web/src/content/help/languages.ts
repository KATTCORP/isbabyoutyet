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
              text: "Marvetta speaks English and Swedish, everywhere: the manage app, your page, the booking step and the booking link. Every text you write has an English and a Swedish side.",
            },
            {
              items: [
                "Your main language is the one your page opens in. Set it under Settings → Studio.",
                "Visitors switch language with the EN / SV switch at the top of your page. Their choice is remembered.",
                "Each client's language is saved with their booking, for the messages and calendar entries they get.",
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
              text: "Write both sides, or just one. A side you leave empty shows the other language, so a Swedish-only studio still has a complete page in English mode. A small dot in the editor tells you which side is still empty.",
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
              text: "Your own language in the manage app follows the switch in your account menu. It doesn't change your page.",
            },
          ],
          heading: "The language you work in",
          id: "app",
        },
      ],
      summary:
        "English and Swedish on your page and in the app, and what happens to a side you leave empty.",
      title: "Languages: English and Swedish",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Marvetta pratar svenska och engelska överallt: i appen, på din sida, i bokningssteget och i bokningslänken. All text du skriver har en svensk och en engelsk sida.",
            },
            {
              items: [
                "Huvudspråket är det som sidan öppnas på. Du ställer in det under Inställningar → Studio.",
                "Besökare byter språk med SV / EN högst upp på din sida. Valet sparas.",
                "Varje kunds språk sparas med bokningen, för meddelanden och kalenderposter.",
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
              text: "Skriv båda sidorna, eller bara en. En sida du lämnar tom visar det andra språket, så en studio som bara skriver svenska har ändå en hel sida på engelska. En liten prick i redigeraren visar vilken sida som är tom.",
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
              text: "Ditt eget språk i appen följer valet i kontomenyn. Det ändrar inte din sida.",
            },
          ],
          heading: "Språket du jobbar på",
          id: "appen",
        },
      ],
      summary:
        "Svenska och engelska på din sida och i appen, och vad som händer med en sida du lämnar tom.",
      title: "Språk: svenska och engelska",
    },
  },
  updated: "2026-12-15",
};
