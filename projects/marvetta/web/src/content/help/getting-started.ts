import type { HelpArticle } from "@/content/help/types";

export const gettingStarted: HelpArticle = {
  audience: "coach",
  category: "getting-started",
  related: ["your-address", "choosing-a-theme", "weekly-classes"],
  slug: "getting-started",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Marvetta is invite-only while we open it to coaches one by one. Once you have an invite code from us, you can be up and running in about ten minutes.",
            },
            {
              items: [
                "Go to Coach sign in, choose Create an account, and enter your name, email, a password and your invite code.",
                "Name your studio. Use the name your clients already know you by.",
                "Pick your main language, your time zone and the currency you charge in. Your page shows times on your clock and prices in your currency.",
                "Press Create studio. Your page is live straight away on a temporary address, and you land on your overview.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "No invite code yet? Request an invite from the marketing site and we'll get back to you.",
            },
          ],
          heading: "Create your studio",
          id: "create",
        },
        {
          blocks: [
            {
              items: [
                "Claim your address, so your page lives at marvetta.com/yourname.",
                "Choose a theme and an accent colour that feel like you.",
                "Write your tagline, a short bio and the practical details: where you are and how to find the door.",
                "Add your first offering: a weekly class, a course or personal training.",
              ],
              kind: "list",
            },
          ],
          heading: "Your first four steps",
          id: "next",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "The overview is your home screen: today's sessions, what's coming up, who is on a waiting list, new clients, and a preview of your page. The sidebar (the tab bar on a phone) takes you to the schedule, your offerings, your clients and settings.",
            },
          ],
          heading: "Finding your way around",
          id: "overview",
        },
      ],
      summary: "From invite code to a live studio page in about ten minutes.",
      title: "Getting started: create your studio",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Marvetta kräver inbjudan medan vi släpper in coacher en i taget. När du har fått en inbjudningskod av oss är du igång på ungefär tio minuter.",
            },
            {
              items: [
                "Gå till Logga in som coach, välj Skapa konto och fyll i namn, e-post, ett lösenord och din inbjudningskod.",
                "Ge din studio ett namn. Använd det namn dina kunder redan känner dig under.",
                "Välj huvudspråk, tidszon och valutan du tar betalt i. Sidan visar tider enligt din klocka och priser i din valuta.",
                "Tryck på Skapa studio. Sidan är live direkt på en tillfällig adress och du hamnar på din översikt.",
              ],
              kind: "steps",
            },
            {
              kind: "tip",
              text: "Ingen kod än? Be om en inbjudan på vår webbplats så hör vi av oss.",
            },
          ],
          heading: "Skapa din studio",
          id: "skapa",
        },
        {
          blocks: [
            {
              items: [
                "Ta din adress, så att sidan ligger på marvetta.com/dittnamn.",
                "Välj ett tema och en accentfärg som känns som du.",
                "Skriv en tagline, en kort presentation och det praktiska: var du finns och hur man hittar dörren.",
                "Lägg upp ditt första erbjudande: en veckoklass, en kurs eller personlig träning.",
              ],
              kind: "list",
            },
          ],
          heading: "Dina fyra första steg",
          id: "nasta",
        },
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Översikten är din startsida: dagens pass, vad som är på gång, vilka som står i kö, nya kunder och en förhandsvisning av din sida. Sidomenyn (flikraden i mobilen) tar dig till schemat, dina erbjudanden, dina kunder och inställningar.",
            },
          ],
          heading: "Hitta rätt",
          id: "oversikt",
        },
      ],
      summary: "Från inbjudningskod till en studiosida som är live på ungefär tio minuter.",
      title: "Kom igång: skapa din studio",
    },
  },
  updated: "2026-12-15",
};
