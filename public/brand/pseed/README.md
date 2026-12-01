# P'Seed character kit

P'Seed is the PassionSeed flame (our logo) holding a mic. It is the guide in Career Radar and the host of the story reels.

![P'Seed, all six frames](pseed-card.png)

| File | Use |
|---|---|
| `pseed-<frame>.svg` | Any size, crisp. Best for web and print. |
| `pseed-<frame>.png` | 512x512, transparent. Decks, posters, thumbnails. |
| `pseed-sheet.png` | All six frames in a row, transparent (512 px each). |
| `pseed-card.png` | All six frames on the Dusk City plum `#1a0e14`. |
| `palette.json` | Grid letter to colour. |

Frames, left to right: `idle`, `talk` (mouth open), `blink`, `flick` (flame tips sway), `wink`, `cheer`.
Talking flaps `idle` and `talk`. The idle loop alternates `idle` and `flick` with a `blink`.

Rules:

- Scale by whole numbers only (2x, 3x, 16x) with `image-rendering: pixelated`, or use the SVG. Never smooth it.
- Don't redraw or AI-generate new frames. Frames must line up pixel for pixel, or the mouth flap jumps.
- No text and no other logos on the character.
- To change P'Seed, edit `HOST_GRIDS` in `components/radar/guide/story/pixel-art.ts`, then regenerate:
  `pnpm exec tsx scripts/radar-guide/pseed-kit.ts` (this kit) and `pnpm radar:art <slug>` (the 64x64 webps in `public/radar/guides/host/`).
