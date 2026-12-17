# Elemental winner posters (podium and bands), 2026-12-17

[**Open the new top 3 poster**](top3.png) · 1080 × 1350 PNG

![Elemental Hackathon overall winners](top3.png)

The numbered cups sit above their teams. Primadon is centered under the gold cup, with second and third place below. Check all three project titles at phone size. These are drafts. Nothing has been posted.

## Earlier drafts

Three posters at 1080x1350, a different look from the per-winner set in web PR #724. All three use the
main poster's title and logo row, on a new photo of the Þórsmörk highlands.

| File | What it is | State |
|---|---|---|
| [pod-A.jpg](pod-A.jpg) | Top 3 on a podium, a different cup for each place | Angpao: "still stuck", asked for a redesign |
| [re-sheet.jpg](re-sheet.jpg) | Four redesigns of the top 3 poster, A to D ([A](re-A.jpg), [B](re-B.jpg), [C](re-C.jpg), [D](re-D.jpg)) | Earlier options |
| [elements-A.jpg](elements-A.jpg) | The five element winners, one band each on that element's artwork | Built from his sketch; not yet confirmed |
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

- Final top 3 layout and the spelling of the third-place team. See the [claim ledger](claim-ledger.md).
- "Winner" sits over all five teams on the Air top 5 poster, though only the first won Air by score.
- The element winners poster names Compul for Air while the Air top 5 poster puts Primadon first. Primadon took overall 1st, so Compul is the Air prize winner.
- "[ Each element ]" and "[ Air · Top 5 ]" above "Winner" are Claude's additions.
- Project names are shortened from the hand-in titles where those were full sentences.

## How these were made

`render-winners.mjs` supplies the existing names, project titles and branding. [awards.mjs](awards.mjs) draws the three numbered cups and the four highlights. Photos, logos and fonts are in [sources/](sources/).
It needs Playwright, which this repo doesn't depend on:

    PLAYWRIGHT=/path/to/playwright/index.mjs node output/marketing/2026-12-17/elemental-winner-podium/render-winners.mjs top3

To reproduce the earlier posters, replace `top3` with `re A B C D`, `pod A`, `elements A`, `air5 A`. Facts and credits: [claim-ledger.md](claim-ledger.md).
