import type { HelpArticle } from "@/content/help/types";

export const paymentsComing: HelpArticle = {
  audience: "coach",
  category: "coming",
  related: ["cancellations-and-refunds", "getting-started"],
  slug: "payments-coming",
  text: {
    "en-GB": {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "Today, clients book online and pay you at the studio. Your rosters show who has paid, and you mark payments taken at the door.",
            },
          ],
          heading: "Today: pay at the studio",
          id: "today",
        },
        {
          blocks: [
            {
              items: [
                "Clients pay when they book, with Swish or card, through Stripe's secure checkout.",
                "You connect your own Stripe account. Money goes straight to you; Marvetta never holds it.",
                "Refunds go back automatically when a client cancels inside your window, or when you cancel a session.",
                "Stripe checks your business details during setup. You'll need a registered business, such as an enskild firma.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: "Online payments are coming soon. We'll tell every coach before they switch on, and nothing changes for bookings you already have.",
            },
          ],
          heading: "Coming soon: Swish and card",
          id: "soon",
        },
        {
          blocks: [
            {
              items: [
                "Confirmation and reminder emails in your theme, in each client's language.",
                "A private calendar feed of your own teaching schedule.",
                "Messages to everyone booked on a session, and newsletters to clients who said yes.",
              ],
              kind: "list",
            },
          ],
          heading: "Also on the way",
          id: "also",
        },
      ],
      summary: "Pay at the studio today; Swish and card through Stripe are coming soon.",
      title: "What's coming: payments",
    },
    sv: {
      sections: [
        {
          blocks: [
            {
              kind: "paragraph",
              text: "I dag bokar kunderna på nätet och betalar dig på plats. Deltagarlistorna visar vem som har betalat, och du markerar betalningar du tar i dörren.",
            },
          ],
          heading: "I dag: betalning på plats",
          id: "i-dag",
        },
        {
          blocks: [
            {
              items: [
                "Kunderna betalar när de bokar, med Swish eller kort, via Stripes säkra kassa.",
                "Du kopplar ditt eget Stripe-konto. Pengarna går direkt till dig; Marvetta håller aldrig i dem.",
                "Återbetalningar sker automatiskt när en kund avbokar inom fristen, eller när du ställer in ett pass.",
                "Stripe kontrollerar dina företagsuppgifter när du kopplar kontot. Du behöver ett registrerat företag, till exempel en enskild firma.",
              ],
              kind: "list",
            },
            {
              kind: "note",
              text: "Betalning på nätet kommer snart. Vi säger till alla coacher innan den slås på, och inget ändras för bokningar du redan har.",
            },
          ],
          heading: "Kommer snart: Swish och kort",
          id: "snart",
        },
        {
          blocks: [
            {
              items: [
                "Bekräftelser och påminnelser via e-post i ditt tema, på varje kunds språk.",
                "Ett privat kalenderflöde med ditt eget schema.",
                "Meddelanden till alla som är bokade på ett pass, och nyhetsbrev till kunder som sagt ja.",
              ],
              kind: "list",
            },
          ],
          heading: "Också på väg",
          id: "ocksa",
        },
      ],
      summary: "Betalning på plats i dag; Swish och kort via Stripe kommer snart.",
      title: "Det här kommer: betalningar",
    },
  },
  updated: "2026-12-15",
};
