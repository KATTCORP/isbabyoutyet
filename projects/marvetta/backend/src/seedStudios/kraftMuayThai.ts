/**
 * Kraft Muay Thai: Elin Andersson's studio on Södermalm, the flagship seed.
 * A busy, real-looking week: drop-in classes, a baby-friendly course running
 * now and the next one booking, a sold-out intro course with a queue, PT,
 * a draft and an archived offering, ten weeks of history and a coach's sick
 * day. Swedish first, with English for international members.
 */
import { kraftCustomers } from "./kraftCustomers";
import type { SeedOffering, SeedStudio } from "./types";
import { weeklySlots } from "./types";

const offerings: ReadonlyArray<SeedOffering> = [
  {
    audience: "everyone",
    capacity: 16,
    dated: [],
    description: {
      en: "Your first steps in Thai boxing: stance, guard, the basic kicks, knees and elbows, and how to hold pads for a partner. Every session starts with a proper warm-up and ends with stretching. No experience or fitness level needed; borrow gloves and shin guards from us.",
      sv: "Dina första steg i thaiboxning: grundställning, gard, de vanligaste sparkarna, knän och armbågar, och hur du håller mitts åt en partner. Varje pass börjar med en ordentlig uppvärmning och slutar med stretch. Du behöver ingen erfarenhet eller kondition, och handskar och benskydd lånar du av oss.",
    },
    durationMinutes: 60,
    fill: { past: 0.8, upcoming: 0.7 },
    key: "beginners",
    kind: "class",
    level: "beginner",
    priceOre: 20_000,
    status: "published",
    summary: {
      en: "Technique from scratch in a friendly group. Gear to borrow.",
      sv: "Teknik från grunden i en schysst grupp. Utrustning finns att låna.",
    },
    tags: ["muay-thai", "drop-in"],
    title: { en: "Muay Thai for beginners", sv: "Muay Thai nybörjare" },
    weekly: { startLocal: "18:30", weekday: 2 },
  },
  {
    audience: "everyone",
    capacity: 16,
    dated: [],
    description: {
      en: "For those who know the basics. Combinations, timing and clinch, with light technical sparring in the last twenty minutes for those who want it. Bring your own gloves, shin guards and a mouthguard.",
      sv: "För dig som kan grunderna. Kombinationer, timing och clinch, med lätt teknisk sparring de sista tjugo minuterna för den som vill. Ta med egna handskar, benskydd och tandskydd.",
    },
    durationMinutes: 75,
    fill: { past: 0.75, upcoming: 0.6 },
    key: "intermediate",
    kind: "class",
    level: "intermediate",
    priceOre: 22_000,
    status: "published",
    summary: {
      en: "Combinations, clinch and light sparring for those past the basics.",
      sv: "Kombinationer, clinch och lätt sparring för dig som kan grunderna.",
    },
    tags: ["muay-thai", "sparring", "drop-in"],
    title: { en: "Muay Thai intermediate", sv: "Muay Thai fortsättning" },
    weekly: { startLocal: "19:00", weekday: 1 },
  },
  {
    audience: "women",
    capacity: 14,
    dated: [],
    description: {
      en: "Muay Thai and strength for women, whatever your background. Pads, bag work and bodyweight conditioning in a group where everyone pushes and nobody judges. Many come straight from work: there are showers and lockers.",
      sv: "Muay Thai och styrka för tjejer, oavsett bakgrund. Mitts, säck och kroppsviktsträning i en grupp där alla peppar och ingen dömer. Många kommer direkt från jobbet: det finns dusch och skåp.",
    },
    durationMinutes: 60,
    fill: { past: 0.9, upcoming: 0.85 },
    key: "women",
    kind: "class",
    level: "allLevels",
    priceOre: 20_000,
    status: "published",
    summary: {
      en: "Pads, bag work and strength in a women-only group.",
      sv: "Mitts, säck och styrka i en grupp bara för tjejer.",
    },
    tags: ["muay-thai", "women", "drop-in"],
    title: { en: "Women's training", sv: "Tjejträning" },
    weekly: { startLocal: "18:00", weekday: 4 },
  },
  {
    audience: "everyone",
    capacity: 12,
    dated: [],
    description: {
      en: "Forty-five minutes of intervals: skipping, kettlebells, bag rounds and core. Scaled for everyone, done before the weekend crowds reach Hornstull. Coffee afterwards is optional but popular.",
      sv: "Fyrtiofem minuter intervaller: hopprep, kettlebells, säckronder och bål. Anpassas för alla, och du är klar innan helgrusningen når Hornstull. Fikat efteråt är frivilligt men populärt.",
    },
    durationMinutes: 45,
    fill: { past: 0.7, upcoming: 0.55 },
    key: "conditioning",
    kind: "class",
    level: "allLevels",
    priceOre: 16_000,
    status: "published",
    summary: {
      en: "Saturday intervals with skipping, kettlebells and bag rounds.",
      sv: "Lördagsintervaller med hopprep, kettlebells och säckronder.",
    },
    tags: ["conditioning", "drop-in"],
    title: { en: "Morning conditioning", sv: "Morgonkondition" },
    weekly: { startLocal: "09:00", weekday: 6 },
  },
  {
    audience: "everyone",
    capacity: 20,
    dated: [],
    description: {
      en: "The gym is yours: drill what you learnt this week, work a bag or find a partner for light sparring. A coach is on the floor to answer questions, but there's no set programme.",
      sv: "Gymmet är ditt: nöt det du lärde dig i veckan, kör på säcken eller hitta en partner för lätt sparring. En tränare finns på plats för frågor, men det finns inget upplägg.",
    },
    durationMinutes: 90,
    fill: { past: 0.45, upcoming: 0.35 },
    key: "openMat",
    kind: "class",
    level: "allLevels",
    priceOre: 12_000,
    status: "published",
    summary: {
      en: "Free training with a coach on the floor.",
      sv: "Fri träning med tränare på plats.",
    },
    tags: ["open-mat", "drop-in"],
    title: { en: "Open mat", sv: "Open mat" },
    weekly: { startLocal: "11:00", weekday: 7 },
  },
  {
    audience: "newParents",
    capacity: 10,
    dated: weeklySlots({ count: 8, firstWeek: -4, startLocal: "10:00", weekday: 3 }),
    description: {
      en: "Eight Wednesdays of strength and fitness with your baby next to you on the mat. We rebuild the core and pelvic floor step by step and finish with light pad work. From about eight weeks after birth (twelve after a caesarean), once your midwife has given the go-ahead. Prams fit in the hall.",
      sv: "Åtta onsdagar med styrka och kondition, med bebisen bredvid dig på mattan. Vi bygger upp bål och bäckenbotten steg för steg och avslutar med lätt mittsträning. Från ungefär åtta veckor efter förlossningen (tolv efter kejsarsnitt) och när barnmorskan har gett klartecken. Vagnar får plats i hallen.",
    },
    durationMinutes: 60,
    fill: { past: 0.8, upcoming: 0.8 },
    key: "mumsWednesday",
    kind: "course",
    level: "beginner",
    priceOre: 160_000,
    status: "published",
    summary: {
      en: "Eight weeks of postnatal strength, baby on the mat beside you.",
      sv: "Åtta veckors träning efter förlossningen, med bebisen på mattan bredvid.",
    },
    tags: ["new-parents", "course", "strength"],
    title: { en: "Mums' training with baby (Wednesdays)", sv: "Mammaträning med bebis (onsdagar)" },
    weekly: null,
  },
  {
    audience: "newParents",
    capacity: 10,
    dated: weeklySlots({ count: 8, firstWeek: 4, startLocal: "10:00", weekday: 1 }),
    description: {
      en: "The next group of our most popular course: eight Mondays of postnatal strength and fitness with your baby next to you. From about eight weeks after birth (twelve after a caesarean), once your midwife has given the go-ahead.",
      sv: "Nästa grupp i vår populäraste kurs: åtta måndagar med styrka och kondition efter förlossningen, med bebisen bredvid dig. Från ungefär åtta veckor efter förlossningen (tolv efter kejsarsnitt) och när barnmorskan har gett klartecken.",
    },
    durationMinutes: 60,
    fill: { past: 0, upcoming: 0.4 },
    key: "mumsMonday",
    kind: "course",
    level: "beginner",
    priceOre: 160_000,
    status: "published",
    summary: {
      en: "The next eight-week group starts soon. Book a place now.",
      sv: "Nästa åttaveckorsgrupp startar snart. Boka din plats nu.",
    },
    tags: ["new-parents", "course", "strength"],
    title: { en: "Mums' training with baby (Mondays)", sv: "Mammaträning med bebis (måndagar)" },
    weekly: null,
  },
  {
    audience: "women",
    capacity: 12,
    dated: weeklySlots({ count: 6, firstWeek: 2, startLocal: "13:00", weekday: 7 }),
    description: {
      en: "Six Sundays that take you from never having worn gloves to your first technical sparring. Small group, the same faces every week, and a certificate of completion that gets you into the intermediate class.",
      sv: "Sex söndagar som tar dig från att aldrig ha haft handskar på dig till din första tekniska sparring. Liten grupp, samma ansikten varje vecka, och ett kursintyg som tar dig vidare till fortsättningsklassen.",
    },
    durationMinutes: 90,
    fill: { past: 1, upcoming: 1 },
    key: "womenIntro",
    kind: "course",
    level: "beginner",
    priceOre: 140_000,
    status: "published",
    summary: {
      en: "Six Sundays from zero to your first sparring. Sold out; join the waiting list.",
      sv: "Sex söndagar från noll till din första sparring. Fullbokad, ställ dig i kö.",
    },
    tags: ["muay-thai", "women", "course"],
    title: { en: "Muay Thai for women: intro course", sv: "Muay Thai för tjejer – introkurs" },
    weekly: null,
  },
  {
    audience: "everyone",
    capacity: 1,
    dated: [
      { startLocal: "07:00", week: -3, weekday: 1 },
      { startLocal: "12:00", week: -3, weekday: 3 },
      { startLocal: "07:00", week: -2, weekday: 1 },
      { startLocal: "12:00", week: -2, weekday: 5 },
      { startLocal: "07:00", week: -1, weekday: 1 },
      { startLocal: "12:00", week: -1, weekday: 3 },
      { startLocal: "07:00", week: 0, weekday: 3 },
      { startLocal: "12:00", week: 0, weekday: 5 },
      { startLocal: "07:00", week: 1, weekday: 1 },
      { startLocal: "12:00", week: 1, weekday: 3 },
      { startLocal: "07:00", week: 1, weekday: 5 },
      { startLocal: "07:00", week: 2, weekday: 1 },
      { startLocal: "12:00", week: 2, weekday: 3 },
    ],
    description: {
      en: "One hour, one coach, your goals: technique, a fight camp, getting back after an injury or a pregnancy. We start with a short chat about where you are and plan from there.",
      sv: "En timme, en tränare, dina mål: teknik, inför match, comeback efter skada eller graviditet. Vi börjar med ett kort samtal om var du är och planerar utifrån det.",
    },
    durationMinutes: 60,
    fill: { past: 1, upcoming: 0.45 },
    key: "pt",
    kind: "pt",
    level: "allLevels",
    priceOre: 85_000,
    status: "published",
    summary: {
      en: "Personal training with Elin, planned around your goals.",
      sv: "Personlig träning med Elin, upplagd efter dina mål.",
    },
    tags: ["pt"],
    title: { en: "PT 60 min", sv: "PT 60 min" },
    weekly: null,
  },
  {
    audience: "everyone",
    capacity: 14,
    dated: [],
    description: {
      en: "Playful Muay Thai for ages 8 to 12: coordination, footwork and respect, with no contact to the head. Parents wait in the café corner.",
      sv: "Lekfull Muay Thai för 8–12 år: koordination, fotarbete och respekt, utan kontakt mot huvudet. Föräldrar väntar i kafféhörnan.",
    },
    durationMinutes: 50,
    fill: { past: 0, upcoming: 0 },
    key: "kids",
    kind: "class",
    level: "beginner",
    priceOre: 15_000,
    status: "draft",
    summary: { en: "Muay Thai for ages 8–12.", sv: "Muay Thai för 8–12 år." },
    tags: ["kids", "drop-in"],
    title: { en: "Kids' Muay Thai (8–12)", sv: "Kids Muay Thai (8–12 år)" },
    weekly: { startLocal: "11:00", weekday: 6 },
  },
  {
    audience: "everyone",
    capacity: 16,
    dated: weeklySlots({ count: 4, firstWeek: -10, startLocal: "10:00", weekday: 6 }),
    description: {
      en: "Four autumn Saturdays of pad work and conditioning outdoors in Tantolunden, whatever the weather.",
      sv: "Fyra höstlördagar med mitts och kondition utomhus i Tantolunden, oavsett väder.",
    },
    durationMinutes: 60,
    fill: { past: 0.85, upcoming: 0 },
    key: "outdoor",
    kind: "course",
    level: "allLevels",
    priceOre: 60_000,
    status: "archived",
    summary: {
      en: "Outdoor pads and conditioning in Tantolunden.",
      sv: "Mitts och kondition utomhus i Tantolunden.",
    },
    tags: ["outdoor", "course"],
    title: { en: "Outdoor boxing in Tantolunden", sv: "Utomhusboxning i Tantolunden" },
    weekly: null,
  },
];

export const KRAFT_MUAY_THAI: SeedStudio = {
  about: {
    en: "Kraft is a small Muay Thai gym on Södermalm, run by Elin Andersson since 2019. We train hard but kindly: beginners and fighters on the same mat, a women's class that fills up every week, and courses for new mums with the babies along. Come as you are.",
    sv: "Kraft är ett litet Muay Thai-gym på Södermalm som Elin Andersson har drivit sedan 2019. Vi tränar hårt men snällt: nybörjare och fightare på samma matta, en tjejklass som blir full varje vecka och kurser för nyblivna mammor med bebisarna på plats. Kom som du är.",
  },
  accent: "clay",
  bookingState: "open",
  cancellationWindowHours: 24,
  contact: {
    email: "hej@kraftmuaythai.example",
    instagram: "kraftmuaythai",
    phone: "+46 70 174 06 05",
  },
  currency: "SEK",
  customers: kraftCustomers,
  defaultLocale: "sv",
  feeBasisPoints: 0,
  handle: "kraftmuaythai",
  historyWeeks: 10,
  languages: ["sv", "en-GB"],
  location: {
    city: "Stockholm",
    directions: {
      en: "The entrance is in the courtyard: go through the gate next to the bakery and down one flight of stairs. Zinkensdamm underground station is a three-minute walk; buses 4 and 66 stop outside.",
      sv: "Ingången är från gården: gå genom porten bredvid bageriet och en trappa ner. Tre minuter från T-bana Zinkensdamm, och buss 4 och 66 stannar utanför.",
    },
    postcode: "117 26",
    street: "Hornsgatan 98",
    venueName: "Kraft gym",
  },
  name: "Kraft Muay Thai",
  offerings,
  page: {
    bio: {
      en: "I'm Elin. I fought for twelve years, with two Swedish titles, before opening Kraft. Since becoming a mum myself I've built courses for training after pregnancy, because I couldn't find any that took both the training and the baby seriously. I coach most classes myself, and I learn everyone's name.",
      sv: "Jag heter Elin. Jag gick matcher i tolv år, med två SM-guld, innan jag öppnade Kraft. Sedan jag själv blev mamma har jag byggt kurser för träning efter graviditet, eftersom jag inte hittade några som tog både träningen och bebisen på allvar. Jag håller i de flesta passen själv, och jag lär mig allas namn.",
    },
    faq: [
      {
        answer: {
          en: "Not at all. Most people start in the beginners' class without any experience, and everything is scaled to you.",
          sv: "Inte alls. De flesta börjar i nybörjarklassen utan någon erfarenhet, och allt anpassas efter dig.",
        },
        question: {
          en: "Do I need to be fit to start?",
          sv: "Måste jag ha bra kondition för att börja?",
        },
      },
      {
        answer: {
          en: "Gym clothes, a water bottle and a towel. Gloves and shin guards can be borrowed for your first sessions; after that we recommend your own.",
          sv: "Träningskläder, vattenflaska och handduk. Handskar och benskydd kan du låna de första gångerna, sedan rekommenderar vi egna.",
        },
        question: { en: "What should I bring?", sv: "Vad ska jag ta med mig?" },
      },
      {
        answer: {
          en: "Up to 24 hours before the start you can cancel from the link in your confirmation email and get your money back. After that the place is yours, but let us know so someone on the waiting list can take it.",
          sv: "Fram till 24 timmar före start kan du avboka via länken i bekräftelsemejlet och få pengarna tillbaka. Därefter är platsen din, men hör av dig så att någon i kön kan ta den.",
        },
        question: { en: "Can I cancel?", sv: "Kan jag avboka?" },
      },
      {
        answer: {
          en: "Yes. From about eight weeks after birth (twelve after a caesarean) and once your midwife has given the go-ahead. Babies stay on the mat beside you; feeding and nappy breaks are part of the plan.",
          sv: "Ja. Från ungefär åtta veckor efter förlossningen (tolv efter kejsarsnitt) och när barnmorskan har gett klartecken. Bebisen ligger på mattan bredvid dig, och amning och blöjbyten är en del av planen.",
        },
        question: {
          en: "Can I join the mums' course soon after giving birth?",
          sv: "Kan jag gå mammaträningen strax efter förlossningen?",
        },
      },
      {
        answer: {
          en: "Only in the intermediate class, only light and technical, and only if you want to. Nobody is ever pushed into sparring.",
          sv: "Bara i fortsättningsklassen, bara lätt och tekniskt, och bara om du vill. Ingen tvingas någonsin att sparra.",
        },
        question: { en: "Is there sparring?", sv: "Blir det sparring?" },
      },
      {
        answer: {
          en: "Yes, separate changing rooms with showers and lockers. Bring a padlock or borrow one at the desk.",
          sv: "Ja, separata omklädningsrum med dusch och skåp. Ta med ett hänglås eller låna ett i receptionen.",
        },
        question: { en: "Are there showers?", sv: "Finns det dusch?" },
      },
      {
        answer: {
          en: "Many employers' wellness allowances (friskvårdsbidrag) cover our classes and courses. Ask us for a receipt with the company name.",
          sv: "Många arbetsgivares friskvårdsbidrag täcker våra klasser och kurser. Be om ett kvitto med företagets namn.",
        },
        question: {
          en: "Can I use my wellness allowance?",
          sv: "Kan jag använda friskvårdsbidraget?",
        },
      },
    ],
    highlights: [
      {
        body: {
          en: "Every class starts with technique you can use the same evening, whatever your level.",
          sv: "Varje pass börjar med teknik du kan använda samma kväll, oavsett nivå.",
        },
        title: { en: "Technique first", sv: "Teknik först" },
      },
      {
        body: {
          en: "Groups of 10 to 16, so the coach sees everyone and corrects as you go.",
          sv: "Grupper på 10–16 personer, så att tränaren ser alla och rättar under passet.",
        },
        title: { en: "Small groups", sv: "Små grupper" },
      },
      {
        body: {
          en: "Prams in the hall, changing table in the bathroom, and a coach who has done it herself.",
          sv: "Vagnparkering i hallen, skötbord på toaletten och en tränare som har gjort det själv.",
        },
        title: { en: "Babies welcome", sv: "Bebisar välkomna" },
      },
      {
        body: {
          en: "Hard training, zero ego. Everyone helps the next person on the pads.",
          sv: "Hård träning, noll prestige. Alla hjälper nästa person med mittsen.",
        },
        title: { en: "Kind and tough", sv: "Snällt och tufft" },
      },
    ],
    testimonials: [
      {
        context: { en: "Mums' training, spring 2026", sv: "Mammaträning, våren 2026" },
        name: "Johanna E.",
        quote: {
          en: "The first thing I did for myself after my son was born. Eight weeks later I could carry him and the shopping up four floors.",
          sv: "Det första jag gjorde för mig själv efter att sonen föddes. Åtta veckor senare bar jag både honom och matkassarna upp fyra trappor.",
        },
      },
      {
        context: { en: "Women's training, since 2024", sv: "Tjejträning, sedan 2024" },
        name: "Fatima H.",
        quote: {
          en: "I came for the fitness and stayed for the people. Thursday is the best evening of my week.",
          sv: "Jag kom för konditionen och stannade för gänget. Torsdagen är veckans bästa kväll.",
        },
      },
      {
        context: { en: "Beginner, autumn 2026", sv: "Nybörjare, hösten 2026" },
        name: "Oskar N.",
        quote: {
          en: "I was nervous walking in. Elin had me throwing a decent roundhouse kick within twenty minutes.",
          sv: "Jag var nervös när jag kom. Inom tjugo minuter hade Elin fått mig att slå en riktigt bra rundspark.",
        },
      },
      {
        context: { en: "PT before my first fight", sv: "PT inför min första match" },
        name: "Linnea B.",
        quote: {
          en: "Six PT sessions that were worth more than a year on my own. I won on points.",
          sv: "Sex PT-pass som var värda mer än ett år på egen hand. Jag vann på poäng.",
        },
      },
      {
        context: { en: "Open mat regular", sv: "Stammis på open mat" },
        name: "Charlotte E.",
        quote: {
          en: "Moved here from Leeds and found a second home. Coaching in English whenever I need it.",
          sv: "Flyttade hit från Leeds och hittade ett andra hem. Instruktioner på engelska när jag behöver det.",
        },
      },
    ],
  },
  previousHandles: ["elin-muaythai"],
  scenarios: {
    cancelledSession: {
      offeringKey: "beginners",
      reason:
        "Elin är sjuk – förlåt! Pengarna är tillbaka på ditt konto. / Elin is ill – sorry! You've been refunded.",
      weeksAgo: 3,
    },
    clientCancellationRate: 0.08,
    fullSessionWaitlist: { offeringKey: "women", waiting: 3 },
    noShowRate: 0.06,
    partialBookingRefunds: 2,
    partialCourseRefund: { offeringKey: "mumsWednesday" },
    payOnSiteRate: 0.1,
    soldOutCourseWaitlist: { offeringKey: "womenIntro", waiting: 3 },
  },
  tagline: {
    en: "Muay Thai on Södermalm for beginners, women and new mums.",
    sv: "Muay Thai på Södermalm för nybörjare, tjejer och nyblivna mammor.",
  },
  theme: "fightnight",
  timeZone: "Europe/Stockholm",
};
