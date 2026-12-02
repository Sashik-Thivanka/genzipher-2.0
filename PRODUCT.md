# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary users are undergraduates at any Sri Lankan university. They are deciding whether to enter GenZipher 2.0, and they need a team of three or four people to do it. Most of them open the page on a mid-range Android phone over mobile data.

Sponsors are the second audience. They want to know who they would reach and how to get in touch. Today they write to an organiser by email.

The organising team, the CSSL GenZ Chapter of UCSC, maintains the content. They edit one file and never touch components.

## Product Purpose

This repo is the public landing page for GenZipher 2.0, the second edition of the GenZipher hackathon run by the CSSL GenZ Chapter of UCSC. The page explains the format, the five phases, the prizes and the organisers. It sends students to the registration form and sends sponsors to the organisers' email.

Success means teams register and sponsors get in touch. Until registration opens, every call to action reads "Get notified" and points to the chapter's Instagram.

## Positioning

GenZipher hides its development theme behind a cipher hunt. The online initial round tests teams with capture-the-flag (CTF) and competitive programming challenges. In the 24-hour on-site final, the top 10 teams decipher clues to uncover the theme. Then they build their answer to it with any stack and any AI tools. The name GenZipher refers to this decipherment.

## Operating Context

- **Phases.** The event runs as five phases, shown on the page as gates I to V: an introductory session, a CTF workshop, an AI agents workshop, the initial round and the final round with awards. The first four are online. The initial round lasts 8 hours and the final lasts 24 hours on-site. The first edition held its final at OREL IT.
- **Registration.** An external form handles registration. Setting `registration.url` and `registration.status = "open"` in `src/content/site.ts` switches every call to action to "Register your team". Setting `registration.closesAt` shows a countdown.
- **Content editing.** All copy, dates, prizes, sponsors and contacts live in `src/content/site.ts`. The README explains each field.
- **Previous edition.** The first edition's site is at https://genzipher.lk. It used a Greek theme.
- **Planning.** The GenZipher 2.0 research doc is at https://claude.ai/artifact/KfpdcDjDwTMzopW4un1ANJ.

## Capabilities and Constraints

- **Landing page only.** Registration and scoring live outside this repo. The planning doc's leaderboard, judge sign-in, score entry and team pages are not part of this site.
- **Mid-range phones on mobile data.** First-view JavaScript stays under 300 KB gzipped. On phones, the 3D world renders at a device pixel ratio of 1.5 or lower. The low quality tier caps it at 1.25 today and the high tier at 1.75. The README records measured payload and timing figures.
- **Terminology.** The five phases are the "introductory session", the "CTF workshop", the "AI agents workshop", the "initial round" and the "final round". Each one keeps that name everywhere. Themed names sit beside them: "the five gates", "patrons" for sponsors and "scribes" for the organisers.
- **Footer claim.** The footer says the site uses no trackers or third-party scripts. If that stops being true, change the line.
- **Unconfirmed for 2.0.** The items below are placeholders, mostly from the first edition, and the organisers have not confirmed them:
  - Phase dates are all unset and render as "Date TBA".
  - Prize amounts are the first edition's: Rs 50,000, Rs 30,000 and Rs 20,000.
  - The organising team is the first edition's four contacts.
  - No sponsors are confirmed. Each tier shows open slots.
  - The registration URL is empty.

## Brand Commitments

- The name is "GenZipher 2.0". The organiser is the CSSL GenZ Chapter of UCSC. CSSL is the Computer Society of Sri Lanka. UCSC, the University of Colombo School of Computing, established the chapter.
- The 2.0 edition uses an Egyptian mythology theme. The page follows a journey through the Duat, the underworld. The visitor passes five gates, reaches the Hall of Ma'at, where hearts were weighed against a feather, and leaves at sunrise.
- The hieroglyphs are real Unicode signs. Names in cartouches use the uniliteral "alphabet" as a transliteration aid. The site never presents them as translations.
- The copy uses British spelling, such as organising, colour and practise, and plain, specific sentences. It avoids hype words. Mythic framing belongs in headings and labels, and the facts stay literal.

## Evidence on Hand

- **Confirmed content.** The format, the phase structure, the CSSL and UCSC description, the address, the map link and the social accounts.
- **Assets.** The Noto Sans Egyptian Hieroglyphs subset in `src/fonts/`, the eye of Horus mark in `src/app/icon.svg`, Cagliostro, Cabin and Geist Mono loaded through `next/font`, and in `public/brand/` the hero's chiselled bronze logo (AVIF and WebP at four widths) and the design system's mark and prize trophies as small SVGs. The site downloads no photos or models. Its code generates the 3D world at runtime.
- **Absent.** There are no statistics from past editions, no participant counts, no testimonials, no photos, no sponsor logos and no press coverage. The first edition's site published none of these either. Future work must not invent them.

## Product Principles

1. **Registration is the one action.** Every chapter leads to registering a team. Sponsors get one clear route to the organisers.
2. **Phones on mobile data come first.** A feature that breaks the phone budget gets cut or deferred.
3. **Unconfirmed facts stay visibly unconfirmed.** Show "Date TBA" or an open slot rather than a guess. Never present first-edition details as 2.0 facts.
4. **The myth carries the facts.** A themed heading always comes with a plain fact the visitor can act on, such as a date, a duration, a team size or an amount.
5. **Organisers edit content without code.** New copy and facts go in `src/content/site.ts`, never inline in components.
