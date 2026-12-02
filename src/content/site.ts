/**
 * Every word on the landing page lives here, so the organising team can update
 * GenZipher 2.0 details without touching components. In titles, `*word*`
 * marks the one Cabin Italic accent word the design system gives a headline.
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
    presenter: "CSSL GenZ Chapter of UCSC",
    /** Who it is for and who runs it, as the hero's two labelled facts. */
    facts: [
      { label: "For", value: "Undergraduates at any Sri Lankan university" },
      { label: "Run by", value: "CSSL GenZ Chapter of UCSC" },
    ],
    /** The hint under the hero that scrolling walks the camera in. */
    scrollCue: "Scroll to enter",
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
    title: "Read the riddle. Then *build* the answer.",
    lead: "GenZipher starts with a hunt. Teams decode mythic clues and digital riddles in capture-the-flag (CTF) challenges, and the clues reveal the development theme.",
    pillars: [
      {
        title: "Decode",
        text: "CTF and competitive programming challenges in an 8-hour online round.",
      },
      {
        title: "Build",
        text: "The top 10 teams build their answer in a 24-hour final, with any stack and any AI tools.",
      },
      {
        title: "Learn",
        text: "Two online workshops first: CTF methods and AI agents.",
      },
    ],
  },

  timeline: {
    title: "Five gates stand between you and the *dawn*",
    lead: "They open one at a time. Pass the online initial round to reach the final.",
    /** Shown once under the lead while every phase date is still unset. */
    datesPending: "Dates for 2.0 are still to be announced.",
    phases: [
      {
        numeral: "I",
        title: "Introductory session",
        date: null, // first edition: Dec 20
        mode: "Online",
        summary: "The format, the rules, and the basics of CTF and problem solving.",
      },
      {
        numeral: "II",
        title: "Workshop: capture the flag",
        date: null, // first edition: Dec 27
        mode: "Online",
        summary: "Hands-on CTF practice before the hunt.",
      },
      {
        numeral: "III",
        title: "Workshop: AI agents",
        date: null, // first edition: Jan 2
        mode: "Online",
        summary: "Building with AI agents.",
      },
      {
        numeral: "IV",
        title: "Initial round",
        date: null, // first edition: Jan 11
        mode: "Online",
        meta: "8 hours",
        summary: "Competitive programming and CTF challenges. The top 10 teams advance.",
      },
      {
        numeral: "V",
        title: "Final round and awards",
        date: null, // first edition: Feb 7–8 at OREL IT
        mode: "On-site",
        meta: "24 hours",
        summary: "Decode the theme, then build your answer with any stack and any AI tools.",
      },
    ] satisfies readonly Phase[],
  },


  prizes: {
    title: "Weighed against the *feather*",
    lead: "The judges weigh your work. The top three teams share the prize pool.",
    /** False while the amounts are the first edition's. */
    confirmed: false,
    provisional: "Provisional: the first edition's amounts.",
    items: [
      {
        place: 1,
        title: "The Gold of Ra",
        metal: "gold",
        amount: 50000,
      },
      {
        place: 2,
        title: "The Electrum of Thoth",
        metal: "electrum",
        amount: 30000,
      },
      {
        place: 3,
        title: "The Copper of Ptah",
        metal: "copper",
        amount: 20000,
      },
    ] satisfies readonly Prize[],
  },

  sponsors: {
    title: "Raise the temple *with us*",
    lead: "Meet undergraduate developers and security students, from the first workshop to the final.",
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
  },

  team: {
    title: "The people *behind* the gates",
    lead: "Questions about the rules or partnering? Write to the organisers.",
    /** False while these are the first edition's organisers. */
    confirmed: false,
    provisional: "The first edition's organisers. The 2.0 team is to be confirmed.",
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
    title: "The sun rises for those who *decode* it",
    lead: "Gather a team of three or four, pass the five gates and build your answer in 24 hours.",
    /** Shown for an essential whose value is `null`. */
    pending: "To be announced",
    /** What a team needs to know at the moment it decides. */
    essentials: [
      { label: "Who can enter", value: "Undergraduates at any Sri Lankan university" },
      { label: "Team size", value: "Three or four members" },
      { label: "Entry fee", value: null },
      { label: "The final", value: "24 hours, on-site" },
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
  { id: "timeline", label: "The gates" },
  { id: "prizes", label: "Prizes" },
  { id: "sponsors", label: "Patrons" },
  { id: "team", label: "Team" },
  { id: "register", label: site.registration.navLabels[site.registration.status] },
] as const;

export type ChapterId = (typeof chapters)[number]["id"];
