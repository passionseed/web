# Elemental Hackathon winner posts, 2026-12-17

Use the numbered PNGs in **each folder as a separate post**, starting with 01. All slides are 1080 × 1350. The JPEGs are review sheets. Nothing has been posted.

## Post 1 · [Top three](posts/01-top-three/)

The podium cover is followed by the projects in first, second and third place.

[![Four slides in posting order](posts/01-top-three.jpg)](posts/01-top-three/)

## Post 2 · [Element winners](posts/02-elements/)

The white header and five landscapes introduce Fire, Water, Air, Earth and Aether. Each project follows in the same order.

[![Six slides in posting order](posts/02-elements.jpg)](posts/02-elements/)

Each project slide shows the submitted artwork or, for Compul, photos of the app and sensor. Scan “สแกนดูผลงาน” at the bottom right to open the team’s [gallery submission](claim-ledger.md#winner-carousel). The Thai highlights are editorial summaries. The judges’ private comments and scores stay out of the posts.

## Earlier drafts

The [earlier combined carousel](carousel.jpg) has been split into the two posts above. The earlier layouts below use the main poster’s title and logo row.

| File | What it is | State |
|---|---|---|
| [pod-A.jpg](pod-A.jpg) | Top 3 on a podium, a different cup for each place | Angpao: "still stuck", asked for a redesign |
| [re-sheet.jpg](re-sheet.jpg) | Four redesigns of the top 3 poster, A to D ([A](re-A.jpg), [B](re-B.jpg), [C](re-C.jpg), [D](re-D.jpg)) | Earlier options |
| [elements-A.jpg](elements-A.jpg) | First layout with one band per element | Superseded by [the five-element poster](element-winners.png) |
| [air5-A.jpg](air5-A.jpg) | Air top 5 | Not yet confirmed |

## What Angpao has decided (11 to 17 Dec)

- The title is the main poster's "Elemental Hackathon", with The Next Decade, PassionSeed and CSII logos in their own colours.
- The heading is "Winner" only, no "ผู้ชนะ".
- No element tags on the top 3 poster.
- Every top 3 team gets a cup, each a different design, the 1st the grandest.
- No pixel-filled podium steps ("that's look so ai"). Gold, silver and bronze are flat colour only.
- The earlier drafts use photo 220. The latest top 3 draft tries the requested yellow flower field at Namtok Mae Surin with simpler, larger pixels.
- The element winners poster is one poster: "Winner" on top, then a band per element with that element's background.

## Still open

- Review the project highlights and the QR codes in Primadon’s original artwork before posting. The [claim ledger](claim-ledger.md) records the third-place spelling and the Fire team name.
- "Winner" sits over all five teams on the Air top 5 poster, though only the first won Air by score.
- The element winners poster names Compul for Air while the Air top 5 poster puts Primadon first. Primadon took overall 1st, so Compul is the Air prize winner.
- The earlier Air draft includes “[ Air · Top 5 ]” above “Winner”.
- Project names are shortened from the hand-in titles where those were full sentences.

## How these were made

[prizes.mjs](prizes.mjs) lists each award, team, project, Thai copy and gallery images. [awards.mjs](awards.mjs) draws the three numbered cups and the four highlights. The background photo, event logos and fonts are in [sources/](sources/). The footer uses the [sponsor logos](../../../../public/hackathon/elemental/sponsor/) in the web checkout.
Run from the web checkout with its dependencies installed and a separate Playwright installation with Chromium. Rendering the project slides needs network access for the approved images. The exported PNGs work offline.

    PLAYWRIGHT=/path/to/playwright/index.mjs node output/marketing/2026-12-17/elemental-winner-podium/render-winners.mjs posts

Use `element-winners` for the standalone five-element poster or `top3` for the carousel cover alone. Earlier drafts use `carousel`, `re A B C D`, `pod A`, `elements A` or `air5 A`. See the [claim ledger](claim-ledger.md) for sources and credits.
