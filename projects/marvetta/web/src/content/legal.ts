/**
 * The terms and the privacy policy: DRAFTS for the owner and a lawyer to
 * review before launch. The pages say so at the top. Company details
 * (KATTCORP AB) and the contact address are in `src/lib/site.ts`.
 */
import type { Bilingual, ContentDocument } from "@/content/types";

export type LegalDocument = Bilingual<ContentDocument> & { updated: string };

export const TERMS: LegalDocument = {
  "en-GB": {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: 'Marvetta is a booking service for independent coaches, run by KATTCORP AB, a company registered in Sweden ("we"). These terms apply to coaches who use Marvetta to run a studio page, and to anyone who books through one.',
          },
        ],
        heading: "Who we are",
        id: "who",
      },
      {
        blocks: [
          {
            items: [
              "Sign-up is by invite while Marvetta is in early access. You must be at least 18 and run your coaching as a business.",
              "Keep your password to yourself. You are responsible for what happens in your account.",
              "Tell the truth on your page: your name, prices, location and what clients get.",
            ],
            kind: "list",
          },
        ],
        heading: "Coach accounts",
        id: "accounts",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "A booking is an agreement between the client and the coach. The coach sets the price, the cancellation window and what happens after it, and is responsible for delivering the session and for their obligations to consumers. Marvetta provides the tools and is not a party to the booking.",
          },
          {
            kind: "paragraph",
            text: "Clients can cancel from their booking link until the coach's cancellation window closes and get back what they paid. Swedish consumer law gives no general right of withdrawal for leisure services booked for a specific date.",
          },
        ],
        heading: "Bookings",
        id: "bookings",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta has no monthly fee. Until online payments launch, clients pay coaches directly and we charge nothing. When payments launch, our fee per paid booking is shown on the pricing page and in the app before it applies to you, and payment processing is provided by Stripe under Stripe's own terms.",
          },
        ],
        heading: "Fees and payments",
        id: "fees",
      },
      {
        blocks: [
          {
            items: [
              "You keep the rights to what you publish. You give us the right to show it on your page and in the service.",
              "Don't publish anything unlawful, misleading or that you don't have the rights to.",
              "Don't try to break, overload or get around the service's security.",
            ],
            kind: "list",
          },
        ],
        heading: "Your content and fair use",
        id: "content",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta is in early access and provided as it is. We work to keep it running and your data safe, but we can't promise it will always be available or free of errors. To the extent the law allows, we are not liable for indirect losses, such as lost income, and our total liability is limited to the fees you paid us in the last twelve months.",
          },
        ],
        heading: "Availability and liability",
        id: "liability",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "You can close your account at any time by emailing us. We may suspend an account that breaks these terms. We may change these terms; we'll tell coaches by email at least 30 days before a change that affects them takes effect.",
          },
          {
            kind: "paragraph",
            text: "These terms are governed by Swedish law, and disputes are settled by Swedish courts. Consumers keep the protection of the law where they live.",
          },
        ],
        heading: "Changes, ending and law",
        id: "changes",
      },
    ],
    summary:
      "The rules for coaches who run a studio on Marvetta, and for anyone who books through one.",
    title: "Terms of service",
  },
  sv: {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: 'Marvetta är en bokningstjänst för fristående coacher som drivs av KATTCORP AB, ett bolag registrerat i Sverige ("vi"). Villkoren gäller coacher som använder Marvetta för en studiosida, och alla som bokar via en.',
          },
        ],
        heading: "Vilka vi är",
        id: "vilka",
      },
      {
        blocks: [
          {
            items: [
              "Registrering sker med inbjudan medan Marvetta är i tidig version. Du måste vara minst 18 år och bedriva din coachning som företag.",
              "Håll ditt lösenord för dig själv. Du ansvarar för det som händer i ditt konto.",
              "Var ärlig på din sida: ditt namn, dina priser, din plats och vad kunderna får.",
            ],
            kind: "list",
          },
        ],
        heading: "Coachkonton",
        id: "konton",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "En bokning är ett avtal mellan kunden och coachen. Coachen bestämmer pris, avbokningsfrist och vad som gäller efter den, och ansvarar för att passet blir av och för sina skyldigheter mot konsumenter. Marvetta tillhandahåller verktygen och är inte part i bokningen.",
          },
          {
            kind: "paragraph",
            text: "Kunder kan avboka via sin bokningslänk tills coachens avbokningsfrist går ut och få tillbaka det de betalat. Enligt svensk konsumentlag finns ingen allmän ångerrätt för fritidstjänster som bokas till ett bestämt datum.",
          },
        ],
        heading: "Bokningar",
        id: "bokningar",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta har ingen månadsavgift. Tills betalning på nätet lanseras betalar kunderna coachen direkt och vi tar inget betalt. När betalningar lanseras visas vår avgift per betald bokning på prissidan och i appen innan den gäller dig, och betalningarna hanteras av Stripe enligt Stripes egna villkor.",
          },
        ],
        heading: "Avgifter och betalning",
        id: "avgifter",
      },
      {
        blocks: [
          {
            items: [
              "Du behåller rättigheterna till det du publicerar. Du ger oss rätt att visa det på din sida och i tjänsten.",
              "Publicera inget olagligt, vilseledande eller som du inte har rätt till.",
              "Försök inte bryta, överbelasta eller kringgå tjänstens säkerhet.",
            ],
            kind: "list",
          },
        ],
        heading: "Ditt innehåll och schysst användning",
        id: "innehall",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Marvetta är i tidig version och tillhandahålls i befintligt skick. Vi jobbar för att tjänsten ska fungera och dina uppgifter vara säkra, men kan inte lova att den alltid är tillgänglig eller felfri. I den mån lagen tillåter ansvarar vi inte för indirekta förluster, som utebliven inkomst, och vårt sammanlagda ansvar är begränsat till de avgifter du betalat oss de senaste tolv månaderna.",
          },
        ],
        heading: "Tillgänglighet och ansvar",
        id: "ansvar",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Du kan avsluta ditt konto när du vill genom att mejla oss. Vi kan stänga av ett konto som bryter mot villkoren. Vi kan ändra villkoren; coacher får besked via e-post minst 30 dagar innan en ändring som påverkar dem börjar gälla.",
          },
          {
            kind: "paragraph",
            text: "Svensk lag gäller för villkoren, och tvister avgörs av svensk domstol. Konsumenter behåller skyddet i lagen där de bor.",
          },
        ],
        heading: "Ändringar, avslut och lag",
        id: "andringar",
      },
    ],
    summary:
      "Reglerna för coacher som driver en studio på Marvetta, och för alla som bokar via en.",
    title: "Användarvillkor",
  },
  updated: "2026-12-15",
};

export const PRIVACY: LegalDocument = {
  "en-GB": {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: "KATTCORP AB, Sweden, runs Marvetta. For coach accounts, invite requests and this website, we decide how personal data is used (we are the controller). For the clients who book with a coach, the coach is the controller, and we process their data on the coach's behalf (we are the processor).",
          },
        ],
        heading: "Who is responsible",
        id: "who",
      },
      {
        blocks: [
          {
            items: [
              "Coaches: name, email, password (stored hashed, never readable), language and time zone, and what you publish about your studio.",
              "Clients: name, email, language, bookings and attendance, whether you agreed to news from the studio (and when), and notes the coach writes.",
              "Invite requests: name, email, your studio or discipline and your message.",
              "Technical: a sign-in cookie for coaches, a cookie for your language choice, and error reports when something breaks.",
            ],
            kind: "list",
          },
          {
            kind: "paragraph",
            text: "We don't use advertising or tracking cookies, and we don't sell personal data.",
          },
        ],
        heading: "What we collect",
        id: "what",
      },
      {
        blocks: [
          {
            items: [
              "To run your account and your studio page (our agreement with you).",
              "To handle bookings for coaches (the coach's agreement with their client).",
              "To answer invite requests and messages (our legitimate interest in replying).",
              "To keep the service secure and fix errors (our legitimate interest).",
            ],
            kind: "list",
          },
        ],
        heading: "Why we use it",
        id: "why",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "We use a few services to run Marvetta. Each processes data only on our instructions, under a data processing agreement:",
          },
          {
            items: [
              "Convex: our database and backend.",
              "Vercel: hosting for the website.",
              "Resend: sending email.",
              "Sentry: error reports.",
              "Stripe: payments, once online payments launch.",
            ],
            kind: "list",
          },
          {
            kind: "paragraph",
            text: "Some of these companies are based in the United States. Where data leaves the EU/EEA, the transfer is covered by the EU–US Data Privacy Framework or the EU's standard contractual clauses.",
          },
        ],
        heading: "Who helps us",
        id: "processors",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "We keep coach data while the account is open, and delete it within 90 days after it is closed, apart from what accounting law requires us to keep. Client data is kept for as long as the coach keeps their studio, unless the coach deletes it sooner. Invite requests are deleted within a year if nothing comes of them.",
          },
        ],
        heading: "How long we keep it",
        id: "retention",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "You can ask to see the data we hold about you, correct it, have it deleted or moved, or object to how we use it. Email hello@marvetta.com. If you booked with a coach, you can also ask them directly. If you're unhappy with how we handle your data, you can complain to the Swedish Authority for Privacy Protection (IMY).",
          },
        ],
        heading: "Your rights",
        id: "rights",
      },
    ],
    summary: "What personal data Marvetta handles, why, who helps us, and your rights.",
    title: "Privacy policy",
  },
  sv: {
    sections: [
      {
        blocks: [
          {
            kind: "paragraph",
            text: "KATTCORP AB, Sverige, driver Marvetta. För coachkonton, inbjudningsförfrågningar och den här webbplatsen bestämmer vi hur personuppgifter används (vi är personuppgiftsansvariga). För kunder som bokar hos en coach är coachen personuppgiftsansvarig, och vi behandlar deras uppgifter för coachens räkning (vi är personuppgiftsbiträde).",
          },
        ],
        heading: "Vem som ansvarar",
        id: "vem",
      },
      {
        blocks: [
          {
            items: [
              "Coacher: namn, e-post, lösenord (sparat krypterat, aldrig läsbart), språk och tidszon, och det du publicerar om din studio.",
              "Kunder: namn, e-post, språk, bokningar och närvaro, om du sagt ja till nyheter från studion (och när), och anteckningar som coachen skriver.",
              "Inbjudningsförfrågningar: namn, e-post, din studio eller inriktning och ditt meddelande.",
              "Tekniskt: en inloggningscookie för coacher, en cookie för ditt språkval och felrapporter när något går sönder.",
            ],
            kind: "list",
          },
          {
            kind: "paragraph",
            text: "Vi använder inga cookies för annonser eller spårning, och vi säljer aldrig personuppgifter.",
          },
        ],
        heading: "Vad vi samlar in",
        id: "vad",
      },
      {
        blocks: [
          {
            items: [
              "För att driva ditt konto och din studiosida (vårt avtal med dig).",
              "För att hantera bokningar åt coacher (coachens avtal med sin kund).",
              "För att svara på inbjudningsförfrågningar och meddelanden (vårt berättigade intresse av att svara).",
              "För att hålla tjänsten säker och rätta fel (vårt berättigade intresse).",
            ],
            kind: "list",
          },
        ],
        heading: "Varför vi använder dem",
        id: "varfor",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Vi använder några tjänster för att driva Marvetta. Var och en behandlar uppgifter bara enligt våra instruktioner, med ett personuppgiftsbiträdesavtal:",
          },
          {
            items: [
              "Convex: vår databas och backend.",
              "Vercel: drift av webbplatsen.",
              "Resend: utskick av e-post.",
              "Sentry: felrapporter.",
              "Stripe: betalningar, när betalning på nätet lanseras.",
            ],
            kind: "list",
          },
          {
            kind: "paragraph",
            text: "Några av bolagen finns i USA. När uppgifter lämnar EU/EES omfattas överföringen av EU–US Data Privacy Framework eller EU:s standardavtalsklausuler.",
          },
        ],
        heading: "Vilka som hjälper oss",
        id: "bitraden",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Vi sparar coachens uppgifter så länge kontot är öppet och raderar dem inom 90 dagar efter att det stängts, utom det som bokföringslagen kräver att vi sparar. Kunduppgifter sparas så länge coachen har kvar sin studio, om inte coachen raderar dem tidigare. Inbjudningsförfrågningar raderas inom ett år om inget blir av.",
          },
        ],
        heading: "Hur länge vi sparar dem",
        id: "lagring",
      },
      {
        blocks: [
          {
            kind: "paragraph",
            text: "Du kan be att få se uppgifterna vi har om dig, rätta dem, få dem raderade eller flyttade, eller invända mot hur vi använder dem. Mejla hello@marvetta.com. Har du bokat hos en coach kan du också fråga coachen direkt. Är du missnöjd med hur vi hanterar dina uppgifter kan du klaga hos Integritetsskyddsmyndigheten (IMY).",
          },
        ],
        heading: "Dina rättigheter",
        id: "rattigheter",
      },
    ],
    summary:
      "Vilka personuppgifter Marvetta hanterar, varför, vilka som hjälper oss och dina rättigheter.",
    title: "Integritetspolicy",
  },
  updated: "2026-12-15",
};
