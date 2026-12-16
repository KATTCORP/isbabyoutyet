/**
 * The FAQ at `/faq` (the landing page shows its first few): questions in
 * groups, per language. Answers are plain text; link to help articles by
 * slug with `help`.
 */
import type { Bilingual } from "@/content/types";

type FaqItem = {
  answer: string;
  /** A help article that goes deeper, by slug. */
  help: string | null;
  id: string;
  question: string;
};

export type FaqGroup = { id: string; items: ReadonlyArray<FaqItem>; title: string };

export const FAQ: Bilingual<ReadonlyArray<FaqGroup>> = {
  "en-GB": [
    {
      id: "coaches",
      items: [
        {
          answer:
            "Independent coaches and small studios: Muay Thai and boxing, yoga, pilates, strength, mammaträning and postnatal classes, and personal trainers. If you run classes, courses or one-to-one sessions, it's built for you.",
          help: null,
          id: "who",
          question: "Who is Marvetta for?",
        },
        {
          answer:
            "We're opening Marvetta to coaches one by one, so every new studio gets our full attention. Request an invite and we'll send you a code to sign up.",
          help: "getting-started",
          id: "invite",
          question: "Why is it invite-only?",
        },
        {
          answer:
            "About ten minutes. Name your studio, pick a theme, add your first class, and share your link. Your page is live from the first minute.",
          help: "getting-started",
          id: "how-long",
          question: "How long does it take to get started?",
        },
        {
          answer:
            "Weekly drop-in classes, courses (a set of dated sessions booked as one) and personal training slots. Each has its own price, spots and length.",
          help: "weekly-classes",
          id: "what",
          question: "What can clients book?",
        },
        {
          answer:
            "Yes. marvetta.com/yourname is yours, and you can rename it whenever you like. Old links keep working.",
          help: "your-address",
          id: "address",
          question: "Can I have my own address?",
        },
        {
          answer:
            "Not yet. Every studio lives at marvetta.com/yourname for now. Custom domains are on the list if coaches ask for them.",
          help: null,
          id: "domain",
          question: "Can I use my own domain?",
        },
      ],
      title: "For coaches",
    },
    {
      id: "clients",
      items: [
        {
          answer:
            "No. Clients book with their name and email, and get a private booking link to see, add to their calendar or cancel the booking.",
          help: "booking-as-a-client",
          id: "account",
          question: "Do my clients need an account?",
        },
        {
          answer:
            "From their booking link, until your cancellation window closes, and they get their money back. After that, they contact you.",
          help: "cancellations-and-refunds",
          id: "cancel",
          question: "How do clients cancel?",
        },
        {
          answer:
            "They join the waiting list and see their place in the queue. When a spot frees up, you promote someone with one tap.",
          help: "waiting-lists",
          id: "full",
          question: "What happens when a class is full?",
        },
        {
          answer:
            "Yes: one tap adds a session to Apple Calendar, Google Calendar, Outlook or their phone. A course comes as one file with every date.",
          help: "add-to-calendar",
          id: "calendar",
          question: "Can bookings go into a calendar?",
        },
      ],
      title: "For clients",
    },
    {
      id: "payments",
      items: [
        {
          answer:
            "For now, clients pay you at the studio and you mark them as paid. Swish and card payments through Stripe are coming soon.",
          help: "payments-coming",
          id: "how",
          question: "How do clients pay?",
        },
        {
          answer:
            "No monthly fee. When online payments launch, we take a small share of each paid booking, plus Stripe's own processing fee. Founding coaches pay no Marvetta fee. See the pricing page for details.",
          help: null,
          id: "cost",
          question: "What does it cost?",
        },
        {
          answer:
            "Into your own Stripe account. Marvetta never holds your money; Stripe pays out to your bank account on its usual schedule.",
          help: "payments-coming",
          id: "where",
          question: "Where does the money go?",
        },
      ],
      title: "Payments",
    },
    {
      id: "privacy",
      items: [
        {
          answer:
            "You do: your clients are your clients. Marvetta processes their details on your behalf to run your bookings, and never sells them or uses them for anything else.",
          help: null,
          id: "data",
          question: "Who owns my clients' data?",
        },
        {
          answer:
            "Only if they tick the box when they book. It's never pre-ticked, and their choice is stored with the time they made it.",
          help: "managing-clients",
          id: "consent",
          question: "Can I send newsletters to my clients?",
        },
        {
          answer:
            "With a few trusted services that run Marvetta for us: our database, hosting, email and error reports. The privacy policy names each one, where it runs and how data is protected.",
          help: null,
          id: "where",
          question: "Where is the data kept?",
        },
      ],
      title: "Privacy and GDPR",
    },
    {
      id: "languages",
      items: [
        {
          answer:
            "The coach's app and the booking speak English and Swedish. Your page is in the language you write in, or both if you turn both on.",
          help: "languages",
          id: "which",
          question: "Which languages does Marvetta speak?",
        },
        {
          answer:
            "No. Your page can be in just one language: then there's one field for everything and no language switch. Turn the second language on under Settings → Studio when you want it.",
          help: "languages",
          id: "one",
          question: "Do I have to write everything twice?",
        },
      ],
      title: "Languages",
    },
  ],
  sv: [
    {
      id: "coacher",
      items: [
        {
          answer:
            "Fristående coacher och små studior: thaiboxning och boxning, yoga, pilates, styrketräning, mammaträning och personliga tränare. Har du klasser, kurser eller pass på tu man hand är det byggt för dig.",
          help: null,
          id: "vem",
          question: "Vem är Marvetta till för?",
        },
        {
          answer:
            "Vi släpper in coacher en i taget, så att varje ny studio får all vår uppmärksamhet. Be om en inbjudan så skickar vi en kod du registrerar dig med.",
          help: "getting-started",
          id: "inbjudan",
          question: "Varför krävs en inbjudan?",
        },
        {
          answer:
            "Ungefär tio minuter. Namnge din studio, välj ett tema, lägg upp din första klass och dela länken. Sidan är live från första minuten.",
          help: "getting-started",
          id: "hur-lang-tid",
          question: "Hur lång tid tar det att komma igång?",
        },
        {
          answer:
            "Drop-in-klasser varje vecka, kurser (ett antal pass med datum som bokas tillsammans) och PT-tider. Varje erbjudande har eget pris, antal platser och längd.",
          help: "weekly-classes",
          id: "vad",
          question: "Vad kan kunderna boka?",
        },
        {
          answer:
            "Ja. marvetta.com/dittnamn är ditt, och du kan byta när du vill. Gamla länkar fortsätter att fungera.",
          help: "your-address",
          id: "adress",
          question: "Kan jag få en egen adress?",
        },
        {
          answer:
            "Inte än. Alla studior ligger på marvetta.com/dittnamn tills vidare. Egna domäner står på listan om coacherna vill ha det.",
          help: null,
          id: "doman",
          question: "Kan jag använda en egen domän?",
        },
      ],
      title: "För coacher",
    },
    {
      id: "kunder",
      items: [
        {
          answer:
            "Nej. Kunderna bokar med namn och e-post och får en privat bokningslänk där de kan se bokningen, lägga den i kalendern eller avboka.",
          help: "booking-as-a-client",
          id: "konto",
          question: "Behöver mina kunder ett konto?",
        },
        {
          answer:
            "Via sin bokningslänk, fram till att din avbokningsfrist går ut, och då får de pengarna tillbaka. Efter det hör de av sig till dig.",
          help: "cancellations-and-refunds",
          id: "avboka",
          question: "Hur avbokar kunderna?",
        },
        {
          answer:
            "De ställer sig i kö och ser sin plats. När en plats blir ledig flyttar du in någon med ett tryck.",
          help: "waiting-lists",
          id: "fullt",
          question: "Vad händer när en klass är full?",
        },
        {
          answer:
            "Ja: ett tryck lägger passet i Apple Kalender, Google Kalender, Outlook eller mobilen. En kurs kommer som en fil med alla datum.",
          help: "add-to-calendar",
          id: "kalender",
          question: "Kan bokningar läggas i kalendern?",
        },
      ],
      title: "För kunder",
    },
    {
      id: "betalning",
      items: [
        {
          answer:
            "Just nu betalar kunderna på plats och du markerar dem som betalda. Swish och kort via Stripe kommer snart.",
          help: "payments-coming",
          id: "hur",
          question: "Hur betalar kunderna?",
        },
        {
          answer:
            "Ingen månadsavgift. När betalning på nätet lanseras tar vi en liten andel av varje betald bokning, plus Stripes egen avgift. Grundande coacher betalar ingen avgift till Marvetta. Mer på prissidan.",
          help: null,
          id: "kostnad",
          question: "Vad kostar det?",
        },
        {
          answer:
            "Till ditt eget Stripe-konto. Marvetta håller aldrig i dina pengar; Stripe betalar ut till ditt bankkonto enligt sitt vanliga schema.",
          help: "payments-coming",
          id: "vart",
          question: "Vart går pengarna?",
        },
      ],
      title: "Betalning",
    },
    {
      id: "integritet",
      items: [
        {
          answer:
            "Det gör du: dina kunder är dina kunder. Marvetta behandlar deras uppgifter för din räkning för att sköta bokningarna, och säljer dem aldrig eller använder dem till något annat.",
          help: null,
          id: "data",
          question: "Vem äger mina kunders uppgifter?",
        },
        {
          answer:
            "Bara om de kryssar i rutan när de bokar. Den är aldrig förkryssad, och valet sparas med tidpunkten.",
          help: "managing-clients",
          id: "samtycke",
          question: "Får jag skicka nyhetsbrev till mina kunder?",
        },
        {
          answer:
            "Hos några få betrodda tjänster som driver Marvetta åt oss: databas, drift, e-post och felrapporter. Integritetspolicyn nämner var och en, var de körs och hur uppgifterna skyddas.",
          help: null,
          id: "var",
          question: "Var finns uppgifterna?",
        },
      ],
      title: "Integritet och GDPR",
    },
    {
      id: "sprak",
      items: [
        {
          answer:
            "Coachens app och bokningen pratar svenska och engelska. Din sida är på språket du skriver på, eller på båda om du slår på båda.",
          help: "languages",
          id: "vilka",
          question: "Vilka språk pratar Marvetta?",
        },
        {
          answer:
            "Nej. Din sida kan vara på bara ett språk: då finns ett fält för allt och ingen språkknapp. Slå på det andra språket under Inställningar → Studio när du vill.",
          help: "languages",
          id: "en-gang",
          question: "Måste jag skriva allt två gånger?",
        },
      ],
      title: "Språk",
    },
  ],
};
