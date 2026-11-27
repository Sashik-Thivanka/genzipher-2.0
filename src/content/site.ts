/**
 * Every word on the landing page lives here, so the organising team can update
 * GenZipher 2.0 details without touching components.
 *
 * Status of the facts below (checked against genzipher.lk on 2026-11-25):
 * - Format, team size, rounds and the CSSL/UCSC description match the first
 *   edition and are expected to carry over.
 * - Phase dates for 2.0 are not announced, so every date is `null` (renders as
 *   "Date TBA"). The first edition's dates are noted beside each phase.
 * - Prize amounts and the organising team are the first edition's. Confirm both.
 * - No sponsors are confirmed yet; the sponsors section shows open places.
 * - Set `registration.url` and `registration.status = "open"` to switch every
 *   call to action from "Follow for dates" to "Register your team".
 * - `confirmed: false` on prizes and the team shows them as provisional.
 *   Flip it once the 2.0 figures and organisers are announced.
 */

export type RegistrationStatus = "soon" | "open" | "closed";

export type Phase = {
  /** Gate numeral shown on the timeline and on the 3D gate. */
  numeral: string;
  title: string;
  /** ISO date or a short range label; `null` renders as "Date TBA". */
  date: string | null;
  mode: "Online" | "On-site";
  /** Duration or format note, e.g. "8 hours". */
  meta?: string;
  summary: string;
};

/** A fact a team needs before entering; `null` renders as "To be announced". */
export type Essential = {
  label: string;
  value: string | null;
};

export type Prize = {
  place: 1 | 2 | 3;
  title: string;
  metal: "gold" | "electrum" | "copper";
  amount: number;
  note: string;
};

export type SponsorTier = {
  name: string;
  /** Confirmed sponsors, listed by name. */
  sponsors: readonly { name: string; url?: string; logo?: string }[];
  /** Places still open in this tier. Lower it as sponsors sign. */
  openSlots: number;
};

export type Organiser = {
  name: string;
  role: string;
  email?: string;
};

export const site = {
  event: {
    name: "GenZipher 2.0",
    wordmark: "GenZipher",
    edition: "2.0",
    tagline: "Decoding the future of innovation",
    description:
      "GenZipher 2.0 is a hackathon for undergraduates at any Sri Lankan university, run by the CSSL GenZ Chapter of UCSC. A cipher hunt hides the theme, and a 24-hour build answers it.",
    /** The hero's one-line offer, after the tagline. */
    pitch: "A cipher hunt hides the theme; a 24-hour build answers it.",
    /** Who it is for and who runs it, under the offer. */
    audience: "A hackathon for undergraduates at any Sri Lankan university, run by the CSSL GenZ Chapter of UCSC.",
    presenter: "CSSL GenZ Chapter of UCSC",
    facts: ["Any Sri Lankan university", "Teams of 3–4", "Online initial round", "24-hour final"],
  },

  registration: {
    status: "soon" as RegistrationStatus,
    /** Registration form URL. Empty while registration is not open. */
    url: "",
    /** ISO date-time; when set, a countdown appears in the hero. */
    closesAt: null as string | null,
    /** Where the call to action points while registration is not open. */
    notifyUrl: "https://www.instagram.com/cssl_ucsc",
    /** Button label for each status. */
    labels: { soon: "Follow for dates", open: "Register your team", closed: "Follow the final" },
    /** The visible line beside the button, so nobody has to guess what it does. */
    statuses: {
      soon: "Registration opens soon. Dates go out on Instagram.",
      open: "Registration is open.",
      closed: "Registration has closed. Follow the final on Instagram.",
    },
    /** Screen-reader note on where the button goes. */
    destinations: { soon: "opens Instagram", open: "opens the registration form", closed: "opens Instagram" },
    /** What the journey's last chapter is called in the menu and rail. */
    navLabels: { soon: "Updates", open: "Register", closed: "Finale" },
  },

  intro: {
    title: "Read the riddle. Then build the answer.",
    lead: "GenZipher starts with a hunt. Teams decode mythic clues and digital riddles in capture-the-flag (CTF) challenges, and the clues reveal the development theme.",
    body: "Then the build begins. In a single round, your team solves a real-world problem with any stack you like. Use AI tools, and think about security as you build.",
    pillars: [
      {
        glyph: "𓂀",
        title: "Decode",
        text: "Capture-the-flag challenges and competitive programming test how your team thinks under pressure.",
      },
      {
        glyph: "𓋹",
        title: "Build",
        text: "The top 10 teams take a real problem through a full product cycle in a 24-hour final.",
      },
      {
        glyph: "𓆣",
        title: "Learn",
        text: "Two online workshops, one on CTF methods and one on AI agents, get every team ready for the initial round.",
      },
    ],
  },

  cssl: {
    title: "The CSSL GenZ Chapter of UCSC",
    lead: "The Computer Society of Sri Lanka (CSSL) is the professional body for IT professionals in Sri Lanka.",
    body: "Its GenZ Chapter, established by the University of Colombo School of Computing (UCSC), brings CSSL to undergraduates. Members learn and build alongside industry experts.",
  },

  timeline: {
    title: "Five gates stand between you and the dawn",
    lead: "The gates open one at a time. Pass the online initial round and your team walks into the final.",
    /** Shown once under the lead while every phase date is still unset. */
    datesPending: "Dates for 2.0 are still to be announced.",
    phases: [
      {
        numeral: "I",
        title: "Introductory session",
        date: null, // first edition: Dec 20
        mode: "Online",
        summary:
          "Learn the format, the rules and what we expect of teams. Then cover cybersecurity basics, CTF methods and problem-solving strategy.",
      },
      {
        numeral: "II",
        title: "Workshop: capture the flag",
        date: null, // first edition: Dec 27
        mode: "Online",
        summary: "Practise CTF techniques hands-on before the hunt begins.",
      },
      {
        numeral: "III",
        title: "Workshop: AI agents",
        date: null, // first edition: Jan 2
        mode: "Online",
        summary: "Learn to build with AI agents before the final round.",
      },
      {
        numeral: "IV",
        title: "Initial round",
        date: null, // first edition: Jan 11
        mode: "Online",
        meta: "8 hours",
        summary:
          "Teams of 3–4 take on competitive programming and CTF challenges. Only the top 10 teams advance.",
      },
      {
        numeral: "V",
        title: "Final round and awards",
        date: null, // first edition: Feb 7–8 at OREL IT
        mode: "On-site",
        meta: "24 hours",
        summary:
          "Decipher the clues to uncover the theme. Then take a real-world problem through a full product cycle, with any stack and any AI tools.",
      },
    ] satisfies readonly Phase[],
  },


  prizes: {
    title: "Weighed against the feather",
    lead: "In the Hall of Ma'at, Anubis weighed each heart against the feather of truth. Here, the judges weigh your work, and the top three teams share the prize pool.",
    /** False while the amounts are the first edition's. */
    confirmed: false,
    provisional: "Provisional: these are the first edition's amounts. 2.0 prizes are still to be confirmed.",
    items: [
      {
        place: 1,
        title: "The Gold of Ra",
        metal: "gold",
        amount: 50000,
        note: "Champions",
      },
      {
        place: 2,
        title: "The Electrum of Thoth",
        metal: "electrum",
        amount: 30000,
        note: "First runners-up",
      },
      {
        place: 3,
        title: "The Copper of Ptah",
        metal: "copper",
        amount: 20000,
        note: "Second runners-up",
      },
    ] satisfies readonly Prize[],
  },

  sponsors: {
    title: "Raise the temple with us",
    lead: "Sponsor GenZipher 2.0 to meet undergraduate developers and security students, from the first workshop to the final.",
    tiers: [
      { name: "Title patron", sponsors: [], openSlots: 1 },
      { name: "Gold patrons", sponsors: [], openSlots: 3 },
      { name: "Partners", sponsors: [], openSlots: 4 },
    ] satisfies readonly SponsorTier[],
    cta: {
      label: "Become a patron",
      email: "hansaja.dev101@gmail.com",
      subject: "GenZipher 2.0 sponsorship",
    },
    /** Shown beside the button with the address, for desktops without a mail app. */
    packages: "Ask for the title, gold and partner packages at",
  },

  team: {
    title: "The people behind the gates",
    lead: "Questions about the rules, the rounds or partnering with us? Write to the organising team.",
    /** False while these are the first edition's organisers. */
    confirmed: false,
    provisional: "These are the first edition's organisers. The 2.0 team is still to be confirmed.",
    members: [
      {
        name: "Hansaja Kithmal Damsara",
        role: "Event Co-Chair",
        email: "hansaja.dev101@gmail.com",
      },
      {
        name: "Lehan Munasinghe",
        role: "Event Co-Chair",
        email: "lehanselaka@gmail.com",
      },
      {
        name: "Kaveesha Perera",
        role: "Delegates Lead",
        email: "kaveeshanirmal02@gmail.com",
      },
      {
        name: "Ranuga Lecamwasam",
        role: "Events Lead",
        email: "ranugalecamwasam2002@gmail.com",
      },
    ] satisfies readonly Organiser[],
  },

  finale: {
    title: "The sun rises for those who decode it",
    lead: "Gather a team of three or four, pass the five gates and build your answer in 24 hours.",
    /** Shown for an essential whose value is `null`. */
    pending: "To be announced",
    /** What a team needs to know at the moment it decides. */
    essentials: [
      { label: "Who can enter", value: "Undergraduates at any Sri Lankan university" },
      { label: "Team size", value: "Three or four members" },
      { label: "Entry fee", value: null },
      { label: "The final", value: "24 hours on-site. The first edition's final was at OREL IT." },
    ] satisfies readonly Essential[],
  },

  contact: {
    address: "UCSC Building Complex, 35 Reid Ave, Colombo 00700",
    mapUrl: "https://maps.app.goo.gl/qRjYcgDzwLcFreSz9",
    socials: [
      {
        name: "LinkedIn",
        url: "https://www.linkedin.com/company/cssl-genz-chapter-of-ucsc",
      },
      { name: "Instagram", url: "https://www.instagram.com/cssl_ucsc" },
      { name: "Facebook", url: "https://www.facebook.com/cssl.ucsc" },
    ],
  },
} as const;

/** Chapters in page order. Each one is a section and a composed camera shot (see CHAPTER_SHOTS). */
export const chapters = [
  { id: "top", label: "GenZipher" },
  { id: "hackathon", label: "The hackathon" },
  { id: "cssl", label: "Who we are" },
  { id: "timeline", label: "The gates" },
  { id: "prizes", label: "Prizes" },
  { id: "sponsors", label: "Patrons" },
  { id: "team", label: "Team" },
  { id: "register", label: site.registration.navLabels[site.registration.status] },
] as const;

export type ChapterId = (typeof chapters)[number]["id"];
