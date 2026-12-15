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

## Outfits

P'Seed is a crew, not one seed: other seeds wear outfits. Used by the Request for Winners launch page (pad crew, crowd, flight controllers, Demo Day audience).

![Every outfit's idle frame](outfits/lineup.png)

| Outfit | Look |
|---|---|
| `host` | The original P'Seed with the mic (the kit above, unchanged) |
| `crew` | White hard hat, orange hi-vis vest, no mic |
| `crew2` | Blue hard hat, lime hi-vis vest, no mic |
| `control` | Flight controller: headset with boom mic, white short-sleeve shirt, thin dark tie |
| `fan-a` | Red cap, teal T-shirt |
| `fan-b` | Violet beanie, green hoodie |
| `fan-c` | Round blue glasses, magenta T-shirt |

| File | Use |
|---|---|
| `outfits/pseed-<outfit>-sheet.png` | All six frames in a row, transparent, 512 px each (same layout as `pseed-sheet.png`). |
| `outfits/pseed-<outfit>-idle.png` | The idle frame, 512x512, transparent. |
| `outfits/lineup.png` | Every outfit's idle frame on the plum, 4x, for review. |

Rules:

- An outfit is an overlay painted on the unchanged frames, never a redrawn P'Seed. The same overlay goes on all six frames and never touches the eyes, mouth or flame tips, so the frames still line up pixel for pixel.
- Outfits keep a ring of flame around the eyes and leave the flame tips showing.
- No text and no logos on any outfit.
- To change an outfit, edit the overlays in `components/request-for-winners/rocket/pseedOutfits.ts`, then regenerate: `pnpm exec tsx scripts/rfw/pseed-outfits.ts` (it checks the overlays before writing).
