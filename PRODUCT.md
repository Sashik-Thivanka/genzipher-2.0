# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary users are undergraduates at any Sri Lankan university. They are deciding whether to enter GenZipher 2.0, and they need a team of three or four people to do it. Most of them open the page on a mid-range Android phone over mobile data.

Partners are the second audience. They want to know who they would reach and how to get in touch. Today they write to an organiser by email.

The organising team, the CSSL GenZ Chapter of UCSC, maintains the content. They edit one file and never touch components.

## Product Purpose

This repo is the public landing page for GenZipher 2.0, the second edition of the GenZipher hackathon run by the CSSL GenZ Chapter of UCSC. The page explains the format, the six milestones, the prizes, the partners and the organisers. It sends students to the registration form and sends partners to the organisers.

Success means teams register and partners get in touch. Until registration opens on 12 Dec 2026 at 10:00, every action button reads "Coming Soon" and a countdown runs to the opening.

## Positioning

GenZipher hides its development theme behind a cipher hunt. The 8-hour online initial round runs competitive programming (CP) and capture-the-flag (CTF) challenges side by side, and the combined score picks the Top 10 teams. In the 24-hour on-site final, at a venue to be announced, those teams first decipher clues to unlock the development theme, then design, build and pitch a working product with any tech stack, AI tools included. The name GenZipher refers to this decipherment.

## Operating Context

- **Milestones.** The event runs as six milestones, each shown as one door in the corridor: the Introductory Session (19 Dec 2026, online), Workshop 1 (2 Jan 2027, online), Registrations Close (5 Jan 2027, 20:00), Workshop 2 (9 Jan 2027, online), the Initial Round (16 Jan 2027, 8 hours, online) and the Final Round & Awarding Ceremony (30–31 Jan 2027, 24 hours, on-site at a venue to be announced).
- **Registration.** An external form handles registration. `registration.state` in `src/content/site.ts` moves from `"soon"` to `"open"` (with `registration.url`) on 12 Dec 2026 at 10:00, and to `"closed"` on 5 Jan 2027 at 20:00. The countdown, the Delegate Pack (23 Dec 2026) and partner reveals are also edits on the dates the content file gives; the comment at the top of `site.ts` lists them.
- **Content editing.** All copy, dates, prizes, partners and contacts live in `src/content/site.ts`, verbatim from the content team's file (`docs/content/genzipher-2.0-website-content.md`). The README explains each field.
- **Previous edition.** The first edition's site is at https://genzipher.lk. It used a Greek theme.
- **Planning.** The GenZipher 2.0 research doc is at https://claude.ai/artifact/KfpdcDjDwTMzopW4un1ANJ.

## Capabilities and Constraints

- **Landing page only.** Registration and scoring live outside this repo. The planning doc's leaderboard, judge sign-in, score entry and team pages are not part of this site.
- **Mid-range phones on mobile data.** First-view JavaScript stays under 300 KB gzipped. On phones, the 3D world renders at a device pixel ratio of 1.5 or lower. The low quality tier caps it at 1.25 today and the high tier at 1.75. The README records measured payload and timing figures.
- **Terminology.** The milestones keep the content file's names everywhere: "Introductory Session", "Workshop 1", "Registrations Close", "Workshop 2", "Initial Round" and "Final Round & Awarding Ceremony". In the 3D world each milestone is a "door". The prizes are "The Crown of Ra", "The Eye of Horus" and "The Scroll of Thoth" (Rs. 50,000, 30,000 and 20,000). Partners come in four categories: Title Partner, Knowledge Partner, Venue Sponsor and Media Partners. The contacts are the two Event Co-Chairs and the Event Secretary.
- **Footer claim.** The footer says the site uses no trackers or third-party scripts. If that stops being true, change the line.
- **Still to come.** Everything on the page is the content team's final copy. What remains are dated edits: the registration URL (12 Dec 2026), the Delegate Pack link (23 Dec 2026) and each partner's name as it is revealed. Until then the page says "Coming Soon", "To be revealed" or the reveal date.

## Brand Commitments

- The name is "GenZipher 2.0". The organiser is the CSSL GenZ Chapter of UCSC. CSSL is the Computer Society of Sri Lanka. UCSC, the University of Colombo School of Computing, established the chapter.
- The 2.0 edition uses an Egyptian mythology theme. The page is one walk through a temple at night: the visitor reads tablets on the avenue, passes six sealed doors that crumble to sand behind them, reads the two rounds beside Anubis, claims the prizes from three pillars and leaves through the east door at dawn. Much of the copy is carved into the stone, with the same words in the page's HTML.
- The hieroglyphs are real Unicode signs. Names in cartouches use the uniliteral "alphabet" as a transliteration aid. The site never presents them as translations.
- The copy uses British spelling, such as organising, colour and practise, and plain, specific sentences. It avoids hype words. Mythic framing belongs in headings and labels, and the facts stay literal.

## Evidence on Hand

- **Confirmed content.** The format, the phase structure, the CSSL and UCSC description, the address, the map link and the social accounts.
- **Assets.** The Noto Sans Egyptian Hieroglyphs subset in `src/fonts/`, the eye of Horus mark in `src/app/icon.svg`, Cagliostro, Cabin and Geist Mono loaded through `next/font`, in `public/brand/` the hero's chiselled bronze logo (AVIF and WebP at four widths) and the design system's mark and prize trophies as small SVGs, and in `public/textures/` four CC0 material photo sets from Poly Haven (sand, sandstone, granite, tablet stone). The site downloads no models. Its code generates the 3D world at runtime.
- **Absent.** There are no statistics from past editions, no participant counts, no testimonials, no event photos, no partner logos and no press coverage. The first edition's site published none of these either. Future work must not invent them.

## Product Principles

1. **Registration is the one action.** Every chapter leads to registering a team. Partners get one clear route to the organisers.
2. **Phones on mobile data come first.** A feature that breaks the phone budget gets cut or deferred.
3. **Unconfirmed facts stay visibly unconfirmed.** Show "To be revealed" or a reveal date rather than a guess. Never present first-edition details as 2.0 facts.
4. **The myth carries the facts.** A themed heading always comes with a plain fact the visitor can act on, such as a date, a duration, a team size or an amount.
5. **Organisers edit content without code.** New copy and facts go in `src/content/site.ts`, never inline in components.
