/**
 * Every word on the landing page lives here, so the organising team can update
 * GenZipher 2.0 details without touching components.
 *
 * Status of the facts below (checked against genzipher.lk on 2026-11-25):
 * - Format, team size, rounds and the CSSL/UCSC description match the first
 *   edition and are expected to carry over.
 * - Phase dates for 2.0 are not announced, so every date is `null` (renders as
 *   "TBA"). The first edition's dates are noted beside each phase.
 * - Prize amounts and the organising team are the first edition's. Confirm both.
 * - No sponsors are confirmed yet; the sponsors section shows open slots.
 * - Set `registration.url` and `registration.status = "open"` to switch every
 *   call to action from "Get notified" to "Register your team".
 */

export type RegistrationStatus = "soon" | "open" | "closed";

export type Phase = {
  /** Gate numeral shown on the timeline and on the 3D gate. */
  numeral: string;
  title: string;
  /** ISO date or a short range label; `null` renders as "TBA". */
  date: string | null;
  mode: "Online" | "On-site";
  /** Duration or format note, e.g. "8 hours". */
  meta?: string;
  summary: string;
};

export type Stat = {
  /** Numeric part animates on scroll; keep it a plain number. */
  value: number;
  prefix?: string;
  suffix?: string;
  /** Shown instead of the number when set (e.g. "3–4"). */
  display?: string;
  label: string;
  note: string;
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
  /** Confirmed sponsors; an empty list renders open slots. */
  sponsors: readonly { name: string; url?: string; logo?: string }[];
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
      "GenZipher 2.0 is the signature hackathon of the CSSL GenZ Chapter of UCSC: a cipher hunt that hides the theme, then a build sprint to answer it.",
    presenter: "CSSL GenZ Chapter of UCSC",
    facts: ["Teams of 3–4", "Online qualifier", "24-hour final"],
  },

  registration: {
    status: "soon" as RegistrationStatus,
    /** Registration form URL. Empty while registration is not open. */
    url: "",
    /** ISO date-time; when set, a countdown appears in the hero. */
    closesAt: null as string | null,
    /** Where "Get notified" points while registration is not open. */
    notifyUrl: "https://www.instagram.com/cssl_ucsc",
    notifyLabel: "on Instagram",
  },

  intro: {
    kicker: "The hackathon",
    title: "Read the riddle. Then build the answer.",
    lead: "GenZipher starts as a knowledge hunt. Teams decode mythic clues and digital riddles in CTF-style challenges, and the clues reveal the real development theme.",
    body: "Then the build begins: AI-assisted development, security thinking and a real-world problem, solved in a single round with any stack you like.",
    pillars: [
      {
        glyph: "𓂀",
        title: "Decode",
        text: "Capture-the-flag challenges and competitive programming test how your team thinks under pressure.",
      },
      {
        glyph: "𓋹",
        title: "Build",
        text: "The top teams take a real problem through a full product cycle in a 24-hour final.",
      },
      {
        glyph: "𓆣",
        title: "Learn",
        text: "Online workshops on CTF methods and AI agents get every team ready before the first gate.",
      },
    ],
  },

  cssl: {
    kicker: "Who we are",
    title: "The CSSL GenZ Chapter of UCSC",
    lead: "The Computer Society of Sri Lanka (CSSL) is the professional body for IT professionals in Sri Lanka.",
    body: "Its GenZ Chapter, established by the University of Colombo School of Computing (UCSC), extends CSSL to undergraduates: a place to learn continuously, build boldly and work directly with industry experts.",
    marks: [
      { label: "Organised by", value: "CSSL GenZ Chapter" },
      { label: "Established by", value: "UCSC" },
      { label: "Parent body", value: "Computer Society of Sri Lanka" },
    ],
  },

  timeline: {
    kicker: "The five gates",
    title: "Five gates stand between you and the dawn",
    lead: "Each gate opens in turn. Pass the online rounds and your team walks into the final.",
    phases: [
      {
        numeral: "I",
        title: "Introductory session",
        date: null, // first edition: Dec 20
        mode: "Online",
        summary:
          "Structure, rules and expectations, plus cybersecurity fundamentals, CTF methodology and problem-solving strategy.",
      },
      {
        numeral: "II",
        title: "Workshop: capture the flag",
        date: null, // first edition: Dec 27
        mode: "Online",
        summary: "Hands-on CTF techniques before the hunt begins.",
      },
      {
        numeral: "III",
        title: "Workshop: AI agents",
        date: null, // first edition: Jan 2
        mode: "Online",
        summary: "Building with AI agents, ready for the build round.",
      },
      {
        numeral: "IV",
        title: "Initial round",
        date: null, // first edition: Jan 11
        mode: "Online",
        meta: "8 hours",
        summary:
          "Competitive programming and CTF challenges for teams of 3–4. Only the top 10 teams advance.",
      },
      {
        numeral: "V",
        title: "Final round and awards",
        date: null, // first edition: Feb 7–8 at OREL IT
        mode: "On-site",
        meta: "24 hours",
        summary:
          "Decipher the clues to uncover the theme, then take a real-world problem through a full product cycle. Any stack, AI tools included.",
      },
    ] satisfies readonly Phase[],
  },

  stats: {
    kicker: "By the numbers",
    title: "The measure of the hunt",
    items: [
      {
        value: 100000,
        prefix: "Rs ",
        label: "Prize pool",
        note: "Shared by the top three teams",
      },
      {
        value: 24,
        suffix: " h",
        label: "Final round",
        note: "One continuous build, on-site",
      },
      {
        value: 10,
        prefix: "Top ",
        label: "Finalist teams",
        note: "Advance from the initial round",
      },
      {
        value: 4,
        display: "3–4",
        label: "Members per team",
        note: "Small enough to move fast",
      },
      {
        value: 8,
        suffix: " h",
        label: "Initial round",
        note: "Online, CTF and programming",
      },
      {
        value: 2,
        label: "Workshops",
        note: "CTF and AI agents, online",
      },
    ] satisfies readonly Stat[],
  },

  prizes: {
    kicker: "The weighing of the heart",
    title: "Weighed against the feather",
    lead: "In the Hall of Ma'at, every heart meets the scale. Here, the work does. The top three teams take the treasury.",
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
    kicker: "Patrons of the temple",
    title: "Raise the temple with us",
    lead: "Partner with GenZipher 2.0 to meet Sri Lanka's sharpest undergraduate builders and security minds.",
    tiers: [
      { name: "Title patron", sponsors: [], openSlots: 1 },
      { name: "Gold patrons", sponsors: [], openSlots: 3 },
      { name: "Partners", sponsors: [], openSlots: 4 },
    ] satisfies readonly SponsorTier[],
    cta: {
      label: "Become a patron",
      href: "mailto:hansaja.dev101@gmail.com?subject=GenZipher%202.0%20sponsorship",
    },
  },

  team: {
    kicker: "The scribes",
    title: "The people behind the gates",
    lead: "Questions about the rules, the rounds or partnering with us? Write to the organising team.",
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
    kicker: "Sunrise",
    title: "The sun rises for those who decode it",
    lead: "Gather your team of three or four, pass the five gates and build something that lasts.",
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

/** Chapters in page order. Each one is a section and a camera shot. */
export const chapters = [
  { id: "top", label: "GenZipher" },
  { id: "hackathon", label: "The hackathon" },
  { id: "cssl", label: "Who we are" },
  { id: "timeline", label: "The gates" },
  { id: "numbers", label: "Numbers" },
  { id: "prizes", label: "Prizes" },
  { id: "sponsors", label: "Patrons" },
  { id: "team", label: "Team" },
  { id: "register", label: "Register" },
] as const;

export type ChapterId = (typeof chapters)[number]["id"];
