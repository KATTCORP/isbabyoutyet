import type { HelpArticle } from "@/content/help/types";

export const yourAddress: HelpArticle = {
  audience: "coach",
  category: "getting-started",
  related: ["getting-started", "choosing-a-theme"],
  slug: "your-address",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Every studio starts on a temporary address like marvetta.com/c-k7m2qp, so you can share your page from the first minute. Search engines don't list a temporary address. Claim your own name when you're ready.",
            },
            {
              items: [
                "Open Settings → Address.",
                "Type the name you want. We check it as you type and tell you if it's free.",
                "Press Claim. Your page moves to the new address at once.",
              ],
              kind: "steps",
            },
          ],
          heading: "Claim your address",
          id: "claim",
        },
        {
          blocks: [
            {
              items: [
                "3 to 30 characters: lowercase letters a–z, digits and single hyphens.",
                "It can't start with c- (that's how temporary addresses look).",
                "A few words are taken by Marvetta itself, like help, pricing and studio.",
                "Å, ä and ö become a and o: Åsa Öberg suggests asa-oberg.",
              ],
              kind: "list",
            },
          ],
          heading: "The rules for a name",
          id: "rules",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "You can rename whenever you like. Every name you have used stays yours and sends visitors to your current address, so links you shared on Instagram or printed on a flyer keep working. Nobody else can take an old name of yours.",
            },
            {
              kind: "tip",
              text: "Your temporary address also keeps working after you claim a name: it redirects too.",
            },
          ],
          heading: "Renaming later",
          id: "rename",
        },
      ],
      summary:
        "Move from a temporary address to marvetta.com/yourname, and rename without breaking links.",
      title: "Claiming and renaming your address",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Alla studior börjar på en tillfällig adress som marvetta.com/c-k7m2qp, så att du kan dela sidan från första minuten. Sökmotorer listar inte en tillfällig adress. Ta ditt eget namn när du är redo.",
            },
            {
              items: [
                "Öppna Inställningar → Adress.",
                "Skriv namnet du vill ha. Vi kollar medan du skriver och säger till om det är ledigt.",
                "Tryck på Ta adressen. Sidan flyttar till den nya adressen direkt.",
              ],
              kind: "steps",
            },
          ],
          heading: "Ta din adress",
          id: "ta-adressen",
        },
        {
          blocks: [
            {
              items: [
                "3 till 30 tecken: små bokstäver a–z, siffror och enstaka bindestreck.",
                "Den får inte börja med c- (så ser tillfälliga adresser ut).",
                "Några ord används av Marvetta självt, som help, pricing och studio.",
                "Å, ä och ö blir a och o: Åsa Öberg föreslås som asa-oberg.",
              ],
              kind: "list",
            },
          ],
          heading: "Reglerna för ett namn",
          id: "regler",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Du kan byta namn när du vill. Alla namn du har använt förblir dina och skickar besökare vidare till din nuvarande adress, så länkar du delat på Instagram eller tryckt på en flyer fortsätter att fungera. Ingen annan kan ta ett av dina gamla namn.",
            },
            {
              kind: "tip",
              text: "Din tillfälliga adress fortsätter också att fungera när du tagit ett namn: den skickar vidare.",
            },
          ],
          heading: "Byta namn senare",
          id: "byta",
        },
      ],
      summary:
        "Gå från en tillfällig adress till marvetta.com/dittnamn, och byt namn utan att länkar går sönder.",
      title: "Ta och byta din adress",
    },
  },
  updated: "2026-12-15",
};
