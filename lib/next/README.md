# /next: the platform preview

One made-up canal town where young people make things for real people. Dev and PR previews only
(`demoPagesAllowed` in `app/next/layout.tsx`). Nothing here reads an account or a database.

## Use it

```tsx
const { world, me, ready, become } = useWorld();  // lib/next/world/store
const act = useAct();                              // components/next/ui/useAct: act() that also says why not
const outcome = act("decide", { projectId, choice: "keep", whyId, why });
if (outcome.ok) router.push(...);
```

- Never pass who is doing it: the store knows. `who` and `by` lists on evidence are the makers who really did the thing.
- Never read the real clock. `world.now` is the town's time; helpers are in `lib/next/world/dates.ts`.
- Work out, don't store: `stageOf`, `trustOf`, `opensFor`, `waitingFor`, `turnOf`.
- Words typed for the other side are `Words`: show them with `readable(words, world, me.id)`.
- An action refuses with `refuse("Thai line")`. Add one: put its input in your `Actions` interface and its handler
  below it, in your own file under `lib/next/world/actions/`. Handlers change the world they're given.
- `WORLD_VERSION` in `seed.ts`: raise it when a type or the seed changes, so old saved towns start fresh.

## Who owns what

| Folder | Lead |
|---|---|
| `lib/next/types.ts`, `lib/next/world/`, `components/next/{ui,town,maker,tools}`, `app/next/{page,layout,team,tool,me}` | platform |
| `lib/next/problems`, `components/next/{problems,partner}`, `app/next/{problems,partner}`, `world/actions/partner.ts` + `staff.ts`, `world/waiting/partner.ts` + `mentor.ts` | partner |
| `lib/next/proof`, `components/next/proof`, `app/next/{proof,people,parent}`, `world/actions/proof.ts`, `world/waiting/parent.ts` + `visitor.ts` | proof |

A change to `types.ts` or `seed.ts`: small ones, just do it and say so in the commit. Bigger ones, message the platform lead.

## Look

Classes are in `components/next/next.css`: `nx-page`, `nx-stack`, `nx-btn` (one main button a screen; `--quiet`, `--plain`,
`--ink` on paper, `--wide`), `nx-choice` (with `aria-pressed`), `nx-input`, `nx-paper` (only things a person wrote or made),
`nx-hand` (handwriting), `nx-rise` (entrance; `--i` staggers). Pieces: `Page`, `PlaceView`, `Sheet`, `Avatar`, `useAct`, `useSay`.

`Page` leaves room for the bar and the "one thing waiting" line at the bottom, so don't add your own fixed bars.

## Checks

```bash
pnpm exec jest --no-watchman --coverage=false lib/next components/next
pnpm exec tsc -p lib/next/tsconfig.check.json   # only /next; the whole repo runs out of memory
```
