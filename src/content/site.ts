/**
 * Every word on the landing page lives here, so the organising team can update
 * GenZipher 2.0 without touching components. The copy is the content team's,
 * verbatim (docs/content/genzipher-2.0-website-content.md). `**words**` in a
 * paragraph are set bold on the page and carved in gilt in the 3D world.
 *
 * The page shows its state before registration opens. Later states are edits
 * to this file, made by hand on the dates the content file gives:
 * - Registration opens (12 Dec 2026, 10:00): `registration.state = "open"` and
 *   `registration.url` = the form. Every action button then reads "Register Now".
 * - Registration closes (5 Jan 2027, 20:00): `registration.state = "closed"`.
 * - Countdown: change `countdown.label` and `countdown.target` to the next row of
 *   the content file's countdown table.
 * - Delegate Pack (23 Dec 2026, 18:00): `hero.delegatePack.live = true` and its `url`.
 * - Partners: add `{ name, url }` to a category's `partners` as each is revealed.
 */

export type RegistrationState = "soon" | "open" | "closed";

export type Milestone = {
  title: string;
  /** The workshop's name, set bold before the copy. */
  heading?: string;
  /** Start, ISO with the Sri Lanka offset. */
  at: string;
  /** The date, time and mode line, verbatim. */
  when: string;
  copy: string;
};

export type Round = {
  name: string;
  facts: readonly { label: string; value: string }[];
  criteria: readonly { name: string; text: string }[];
};

export type Prize = {
  place: 1 | 2 | 3;
  placement: string;
  title: string;
  prize: string;
  metal: "gold" | "electrum" | "copper";
};

export type PartnerCategory = {
  name: string;
  /** "Revealing …" line, or null to read "To be revealed". */
  reveal: string | null;
  partners: readonly { name: string; url?: string }[];
};

export type Contact = { name: string; role: string; email?: string; phone?: string };

/** Chapters in page order. Each one is a section and a composed camera shot (see CHAPTER_SHOTS). */
export const chapters = [
  { id: "top", label: "Home" },
  { id: "about", label: "About" },
  { id: "chapter", label: "CSSL GenZ" },
  { id: "call", label: "Register" },
  { id: "journey", label: "Journey" },
  { id: "format", label: "Format" },
  { id: "prizes", label: "Prizes" },
  { id: "partners", label: "Partners" },
  { id: "faq", label: "FAQ" },
  { id: "contact", label: "Contact" },
] as const;

export type ChapterId = (typeof chapters)[number]["id"];

export const site = {
  /** Names and the share description (page metadata, header and footer). */
  event: {
    name: "GenZipher 2.0",
    wordmark: "GenZipher",
    edition: "2.0",
    presenter: "CSSL GenZ Chapter of UCSC",
    tagline: "Decode the Ancient Cipher. Harness AI. Build the Future.",
    description:
      "Sri Lanka’s premier inter-university hackathon bringing together Competitive Programming, Capture the Flag (CTF) cybersecurity challenges, and AI-assisted full-stack development.",
  },

  nav: [
    // In the order the walk meets them.
    { label: "Home", href: "#top" },
    { label: "About", href: "#about" },
    { label: "Register", href: "#call" },
    { label: "Journey", href: "#journey" },
    { label: "Format", href: "#format" },
    { label: "Prizes", href: "#prizes" },
    { label: "Partners", href: "#partners" },
    { label: "FAQ", href: "#faq" },
    { label: "Contact", href: "#contact" },
  ] satisfies readonly { label: string; href: `#${ChapterId}` }[],

  registration: {
    state: "soon" as RegistrationState,
    labels: { soon: "Coming Soon", open: "Register Now", closed: "Registrations Closed" },
    /** The registration form. Empty until registration opens. */
    url: "",
    /** Read to screen readers on a button that is not active yet. */
    note: "Registration opens 12 Dec, 10:00",
  },

  hero: {
    preTitle: "CSSL GenZ Chapter of UCSC Presents",
    title: "GENZIPHER 2.0",
    tagline: "Decode the Ancient Cipher. Harness AI. Build the Future.",
    intro:
      "Sri Lanka’s premier inter-university hackathon bringing together Competitive Programming, Capture the Flag (CTF) cybersecurity challenges, and AI-assisted full-stack development.",
    highlights: [
      "Teams of 3-4 Undergraduates",
      "Online Selection: Jan 16, 2027",
      "24-Hour On-Site Finale: Jan 30–31, 2027 at UCSC",
    ],
    /** The primary button's text once registration opens. */
    primary: "Register Your Team",
    delegatePack: { label: "Delegate Pack", live: false, url: "", note: "23 Dec" },
    /** The hint under the hero that scrolling walks the camera in (decorative, not from the content file). */
    scrollCue: "Scroll to enter",
  },

  countdown: {
    label: "Registrations open in:",
    target: "2026-12-12T10:00:00+05:30",
    units: ["DAYS", "HOURS", "MINUTES", "SECONDS"] as const,
  },

  about: {
    heading: "UNLOCK THE ANCIENT CIPHER",
    paragraphs: [
      "Step into the timeless sands of ancient Egypt with **GenZipher 2.0**, the signature hackathon by the **CSSL GenZ Chapter of UCSC**. This year, we bring together the mysteries of the Pharaohs and the watchful gaze of Anubis with modern tech innovation - challenging undergraduates across Sri Lanka to push the limits of problem-solving, security, and engineering.",
      "GenZipher 2.0 blends AI-assisted development, cybersecurity challenges, and real-world product building into one unforgettable experience. Competitors kick off their journey with a CTF-style knowledge hunt, deciphering hidden hieroglyphs and digital riddles to uncover the sealed development theme. Once the chamber opens, teams build practical, technically sound solutions for the real world. More than just a hackathon, GenZipher 2.0 is a digital expedition built to inspire Sri Lanka’s next generation of tech innovators.",
    ],
  },

  chapter: {
    heading: "CSSL GENZ CHAPTER OF UCSC",
    paragraphs: [
      "The Computer Society of Sri Lanka (CSSL) is the leading professional body representing IT professionals in the country. To guide and empower the next wave of tech talent, the CSSL GenZ Chapter was founded as a youth-focused initiative connecting undergraduates directly with industry experts, leadership opportunities, and hands-on innovation.",
      "Established at the University of Colombo School of Computing (UCSC), the CSSL GenZ Chapter of UCSC serves as a launchpad for continuous learning and collaboration. As a proud extension of CSSL, we bridge the gap between university life and the tech industry - giving students the platform, skills, and network to make a lasting mark in computing.",
    ],
  },

  call: {
    heading: "ANSWER THE CALL OF ANUBIS",
    copy: "Don’t miss your chance to carve your name into digital history! Enter the sacred arena of GenZipher 2.0, the flagship hackathon adventure of the CSSL GenZ Chapter of UCSC. Gather your team, decipher the ancient clues, and build solutions that leave a real impact. Claim your spot in this legendary expedition today!",
    /** The button's text once registration opens. */
    button: "Assemble Your Team",
  },

  journey: {
    preTitle: "THE JOURNEY",
    heading: "Follow the Sacred Path to the Finale",
    subtext: "Track every milestone from the introductory briefing to the 24-hour Grand Finale.",
    milestones: [
      {
        title: "Introductory Session",
        at: "2026-12-19T19:00:00+05:30",
        when: "DEC 19, 2026 | 7:00 PM | ONLINE",
        copy: "The gateway to GenZipher 2.0. Get a clear breakdown of the competition format, rules, judging criteria, and practical tips on cybersecurity fundamentals and CTF strategies so your team walks in ready.",
      },
      {
        title: "Workshop 1",
        heading: "Mastering the Cipher (CTF & Cybersecurity):",
        at: "2027-01-02T19:00:00+05:30",
        when: "JAN 02, 2027 | 7:00 PM | ONLINE",
        copy: "A hands-on workshop diving into Capture the Flag challenges, cryptography, web exploitation, and pwning techniques to prepare you for the selection gauntlet.",
      },
      {
        title: "Registrations Close",
        at: "2027-01-05T20:00:00+05:30",
        when: "JAN 05, 2027 | 8:00 PM | ONLINE",
        copy: "The gates seal. Final deadline to submit your team of 3 - 4 undergraduates and complete university verification before Round 1 begins.",
      },
      {
        title: "Workshop 2",
        heading: "AI Agents & Rapid Engineering:",
        at: "2027-01-09T19:00:00+05:30",
        when: "JAN 09, 2027 | 7:00 PM | ONLINE",
        copy: "Learn how to leverage modern AI workflows, intelligent agents, and smart architecture to build and ship functional prototypes under 24-hour hackathon pressure.",
      },
      {
        title: "Initial Round",
        at: "2027-01-16T10:00:00+05:30",
        when: "JAN 16, 2027 | 10:00 AM (8 HOURS) | ONLINE",
        copy: "Teams of 3 - 4 members enter an 8-hour online trial where Competitive Programming and CTF challenges run side by side. Only the Top 10 teams on the combined leaderboard advance to the Grand Finale.",
      },
      {
        title: "Final Round & Awarding Ceremony",
        at: "2027-01-30T08:00:00+05:30",
        when: "JAN 30 & 31, 2027 | 8:00 AM (24 HOURS) | UCSC (ON-SITE)",
        copy: "The Top 10 teams step into the ultimate chamber at UCSC. The 24-hour finale kicks off with a high-stakes \"pwning phase\" where teams decipher cryptic clues to unlock the real-world development theme - then race to design, build, and pitch a working product using any tech stack, including AI tools.",
      },
    ] satisfies readonly Milestone[],
  },

  format: {
    heading: "TWO TRIALS. ONE CHAMPION.",
    criteriaLabel: "Evaluation Criteria",
    rounds: [
      {
        name: "Round 1: Online Selection Round",
        facts: [
          { label: "Date & Duration", value: "January 16, 2027 | 8 Hours (Starts at 10:00 AM)" },
          { label: "Mode", value: "Online" },
          { label: "Format", value: "Competitive Programming (CP) and Capture the Flag (CTF) challenges run in parallel." },
          {
            label: "Advancement",
            value: "Combined CP and CTF scores decide the rankings. Only the Top 10 teams qualify for the Grand Finale.",
          },
        ],
        criteria: [
          { name: "Competitive Programming (CP) Score", text: "Accuracy and efficiency in solving algorithmic problems." },
          { name: "CTF / Flag Score", text: "Points earned for each captured cybersecurity flag." },
          { name: "Overall Ranking", text: "Combined CP and CTF score determines the Top 10 finalists." },
        ],
      },
      {
        name: "Round 2: On-Site Grand Finale",
        facts: [
          { label: "Date & Duration", value: "January 30 - 31, 2027 | 24 Hours (Starts at 8:00 AM)" },
          {
            label: "Mode & Venue",
            value: "Physical (On-site) at the University of Colombo School of Computing (UCSC)",
          },
          {
            label: "Format",
            value:
              "The Top 10 teams begin with a CTF-style \"pwning phase,\" deciphering hidden clues to unlock the real-world development theme. Once uncovered, teams go through the full product development cycle to build and pitch a working solution using any tech stack, including AI tools.",
          },
        ],
        criteria: [
          { name: "Pwning / Flag Score", text: "Points for solved clues/flags (early completion earns higher marks)." },
          { name: "Product Architecture & Tech Stack", text: "System design quality and suitability of chosen technologies." },
          { name: "Innovativeness & Creativity", text: "Originality in approaching the problem." },
          { name: "Theme Alignment", text: "How effectively the solution addresses the unlocked theme." },
          { name: "Judges' Assessment", text: "Overall product execution, feasibility, and final presentation." },
        ],
      },
    ] as const satisfies readonly [Round, Round],
  },

  prizes: {
    heading: "PRIZE POOL",
    subheading: "STEP INTO THE CHAMBER AND CLAIM WHAT’S YOURS.",
    items: [
      {
        place: 1,
        placement: "Champions (1st Place)",
        title: "THE CROWN OF RA",
        prize: "Rs. 50,000 + Trophy & Certificates",
        metal: "gold",
      },
      {
        place: 2,
        placement: "1st Runners-Up (2nd Place)",
        title: "THE EYE OF HORUS",
        prize: "Rs. 30,000 + Plaques & Certificates",
        metal: "electrum",
      },
      {
        place: 3,
        placement: "2nd Runners-Up (3rd Place)",
        title: "THE SCROLL OF THOTH",
        prize: "Rs. 20,000 + Plaques & Certificates",
        metal: "copper",
      },
    ] satisfies readonly Prize[],
    footnote:
      "All registered participants will receive official e-Certificates of Participation from the CSSL GenZ Chapter of UCSC, and all Top 10 finalists will receive exclusive GenZipher 2.0 Delegate Packs.",
  },

  partners: {
    heading: "OUR PARTNERS",
    categories: [
      { name: "Title Partner", reveal: null, partners: [] },
      { name: "Knowledge Partner", reveal: "Revealing Dec 18, 2026", partners: [] },
      { name: "Venue Sponsor", reveal: "Revealing Dec 23, 2026", partners: [] },
      { name: "Media Partners", reveal: null, partners: [] },
    ] as readonly PartnerCategory[],
    /** Shown for a category with no reveal date and no partners yet. */
    pending: "To be revealed",
    preReveal:
      "Interested in partnering with GenZipher 2.0 to support Sri Lanka’s next generation of tech builders? Get in touch with our organizing committee.",
    contactLabel: "Get in touch",
  },

  faq: {
    heading: "DECODING YOUR QUESTIONS",
    items: [
      {
        q: "Who can participate in GenZipher 2.0?",
        a: "Any undergraduate student currently enrolled in a state or private university or higher education institute in Sri Lanka.",
      },
      {
        q: "How many members can be in a team?",
        a: "Each team must have 3 to 4 members. Individual registrations are not allowed.",
      },
      {
        q: "Are AI tools allowed during the hackathon?",
        a: "Yes. In the Round 2 Grand Finale, teams are free to use any tech stack - including AI coding assistants, LLMs, and APIs - once the development theme is unlocked. Standard fair-play rules apply during the Round 1 online selection round.",
      },
      {
        q: "Do we need prior CTF or cybersecurity experience?",
        a: "Not at all. Our Introductory Session on December 19 and Workshop 1 on January 2 are designed to walk you through CTF basics and strategies before the selection round.",
      },
      {
        q: "Is there a registration fee?",
        a: "No, registration is completely free. Meals, refreshments, and workspace facilities will also be provided for all Top 10 finalist teams during the 24-hour physical finale at UCSC.",
      },
    ],
  },

  contact: {
    heading: "CONTACT US",
    people: [
      { name: "Dinal Sanjula", role: "Event Co-Chair", email: "dinalsanjula5@gmail.com", phone: "+94 77 513 5370" },
      {
        name: "Vimukthi Kaushalya",
        role: "Event Co-Chair",
        email: "vimukthikaushalya2114@gmail.com",
        phone: "+94 72 339 0705",
      },
      { name: "Hasna Mass", role: "Event Secretary" },
    ] satisfies readonly Contact[],
    address: "UCSC Building Complex, 35 Reid Ave, Colombo 00700",
    mapUrl: "https://maps.app.goo.gl/qRjYcgDzwLcFreSz9",
    socials: [
      {
        name: "LinkedIn",
        handle: "@cssl-genz-chapter-of-ucsc",
        url: "https://www.linkedin.com/company/cssl-genz-chapter-of-ucsc",
      },
      { name: "Instagram", handle: "@cssl_ucsc", url: "https://www.instagram.com/cssl_ucsc" },
      { name: "Facebook", handle: "@cssl.ucsc", url: "https://www.facebook.com/cssl.ucsc" },
    ],
  },

  footer: {
    quickLinks: [
      { label: "Home", href: "#top" },
      { label: "About", href: "#about" },
      { label: "Timeline", href: "#journey" },
      { label: "Register", href: "#call" },
      { label: "Contact", href: "#contact" },
    ],
    copyright: "© 2026–2027 CSSL GenZ Chapter of UCSC. All Rights Reserved.",
  },
} as const;

/** A prize line's cash amount ("Rs. 50,000" of "Rs. 50,000 + Trophy & Certificates"). */
export const prizeAmount = (prize: string) => prize.split(" + ")[0];
