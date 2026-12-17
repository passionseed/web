# Elemental Hackathon winner carousel, 2026-12-17

[**Five element winners**](element-winners.png) · [Preview the carousel](carousel.jpg) · [Full-size cover](top3.png) · [Prize slides](carousel/)

The [standalone poster](element-winners.png) shows all five element winners. Each band pairs the element icon and landscape with the project and team from the corresponding prize slide. The Fire team is เมนิเฟส and its project is RAI-SHARE.

![Cover and one slide per prize, in posting order](carousel.jpg)

Use [top3.png](top3.png) first, then the numbered PNGs in [carousel/](carousel/) from 02 through 09. All are 1080 × 1350. The JPEG above is a review sheet. Nothing has been posted.

The cover uses the main poster’s full-color title, a smaller first-place cup, and the prompt “เลื่อนเพื่อดูว่าทำไมชนะ”. Each prize slide shows the team’s submitted cover or, for Compul, photos of the app and sensor. The sponsor strip follows the Q&A posts.

On slides 02–09, scan the code marked “สแกนดูผลงาน” at the bottom right to open that team’s [gallery submission](claim-ledger.md#winner-carousel). The Thai highlights are editorial summaries. The judges’ private comments and scores stay out of the carousel.

## Earlier drafts

Three posters at 1080x1350, a different look from the per-winner set in web PR #724. All three use the
main poster's title and logo row, on a new photo of the Þórsmörk highlands.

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
Run from the web checkout with its dependencies installed and a separate Playwright installation with Chromium. Rendering the carousel needs network access for the approved images. The exported PNGs work offline.

    PLAYWRIGHT=/path/to/playwright/index.mjs node output/marketing/2026-12-17/elemental-winner-podium/render-winners.mjs carousel

Use `element-winners` for the standalone five-element poster or `top3` for the carousel cover alone. Earlier drafts use `re A B C D`, `pod A`, `elements A` or `air5 A`. See the [claim ledger](claim-ledger.md) for sources and credits.
