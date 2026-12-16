/** The story on `/about`, per language. */
import type { Bilingual, ContentDocument } from "@/content/types";

export const ABOUT: Bilingual<ContentDocument> = {
  "en-GB": {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta started with one coach: a Muay Thai coach in Stockholm running classes for new mums and for women. Her bookings lived in a spreadsheet, a group chat and a pile of Swish screenshots. Big booking systems were built for salons and gyms with front desks, not for someone who coaches, sells and answers messages all by herself.",
          },
          {
            kind: "paragraph",
            text: "So we built the booking page we wished she had: one that looks like her, takes thirty seconds to book, and runs her week from one place.",
          },
        ],
        heading: "Why we're building it",
        id: "why",
      },
      {
        blocks: [
          {
            items: [
              "Your brand, not ours. Your page should look like your studio, not like booking software.",
              "Thirty seconds to book. A name and an email, no account, no password, and the dates in the calendar.",
              "Honest about what's ready. If something is coming soon, we say so.",
              "Two languages from day one. The app speaks English and Swedish; your page, one or both.",
            ],
            kind: "list",
          },
        ],
        heading: "What we care about",
        id: "values",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta is made by KATTCORP AB, a small Swedish company. We're opening it to coaches one at a time so every studio gets our attention. Want in? Request an invite, or just write to us at hello@marvetta.com.",
          },
        ],
        heading: "Who we are",
        id: "who",
      },
    ],
    summary: "A booking page for coaches who do everything themselves, made in Sweden.",
    title: "Made for coaches who run the whole show",
  },
  sv: {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta började med en coach: en thaiboxningscoach i Stockholm med klasser för nyblivna mammor och för tjejer. Bokningarna låg i ett kalkylark, en gruppchatt och en hög Swish-skärmdumpar. De stora bokningssystemen var byggda för salonger och gym med reception, inte för någon som coachar, säljer och svarar på meddelanden helt själv.",
          },
          {
            kind: "paragraph",
            text: "Så vi byggde bokningssidan vi önskade att hon hade: en som ser ut som hon, där det tar trettio sekunder att boka, och där hela veckan sköts från ett ställe.",
          },
        ],
        heading: "Därför bygger vi det",
        id: "varfor",
      },
      {
        blocks: [
          {
            items: [
              "Ditt varumärke, inte vårt. Din sida ska se ut som din studio, inte som ett bokningssystem.",
              "Trettio sekunder att boka. Namn och e-post, inget konto, inget lösenord, och datumen i kalendern.",
              "Ärliga med vad som är klart. Kommer något snart så säger vi det.",
              "Två språk från dag ett. Appen pratar svenska och engelska; din sida ett eller båda.",
            ],
            kind: "list",
          },
        ],
        heading: "Det här bryr vi oss om",
        id: "varden",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta görs av KATTCORP AB, ett litet svenskt bolag. Vi släpper in coacher en i taget så att varje studio får vår uppmärksamhet. Vill du vara med? Be om en inbjudan, eller skriv till oss på hello@marvetta.com.",
          },
        ],
        heading: "Vilka vi är",
        id: "vilka",
      },
    ],
    summary: "En bokningssida för coacher som gör allt själva, gjord i Sverige.",
    title: "Gjord för coacher som sköter allt själva",
  },
};
