# Shaashuai

Jewish-themed games for kids (roughly 6–10). English only for now.

**Build a Sukkah** — a wordless backyard scene with objects scattered
around. Drag the right ones into the sukkah. Kosher objects snap in with a
green check and a chime; the wrong ones bounce back with a red X and a buzz. A
high balcony hangs over part of the yard, and schach dropped in its shade gets
the amber "not here" — schach has to be under open sky.

**Light the Menorah** — the Hanukkah game. A cutaway living room at dusk:
two windows and an open door show the street, and the menorah has to go where
the street can see it — a windowsill, or outside on the raised stool by the
door: the mezuzah is on the post to the right of those walking in, the
menorah on their left. Interior spots — the table, the couch, the middle
of the room — get the amber "not here", never red: the menorah is never the
wrong object. Once placed, the spot fills the screen and the eight nights
begin. Each night: drag whole candles out of the box into their holders (the
*n* rightmost on night *n* — nothing marks them, that is the puzzle), strike
the match on the shamash, then lift the **whole lit shamash** and touch its
flame to each candle, left to right — a touch is enough, no letting go, one
held sweep along the row. A wrong wick only puffs smoke; the next wick holds
a faint ember. Night eight lit, the view returns to the room: snow,
the street in the dark, neighbours stopping at the window, and a synthesised
Maoz Tzur.

**Find the Chametz** — the bedikas chametz game. Ten dark rooms at night:
a candle and feather follow the pointer and light a small circle around it.
Lift the cushion, open the drawer, look under the coat. One piece of chametz
is hidden in each room, among empty spots and kosher-for-Pesach food that is
only a snack. The hiding places are shuffled on every play. After the tenth
piece comes morning: the collected chametz is burned outside.

**Run to Shul** — a Dino-like side-scrolling storybook street at sunset. The
boy runs automatically past scrolling homes; tap, swipe up or press Space to
jump over phones, wallets, laptops and parked cars. Low Shabbat rewards can be
collected on the run, while high ones need a jump: a siddur, Shabbat candles,
challah and a kiddush cup. Low and raised obstacles need different jump
timing. A collision is only a brief stumble: there are no lives and no
game-over. The short journey ends at shul, where the rewards gathered along
the way appear in the warm arrival scene.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` → static files in `dist/`. `npm run typecheck` for TypeScript.

## How it is put together

All four games share one skeleton: a fixed 1200×760 stage scaled as a whole
to the viewport (layout and hit-testing math live in one coordinate space), a
wordless feedback vocabulary, synthesised WebAudio effects, and one recorded
cue for finding chametz.

### Build a Sukkah

| File | What it does |
| --- | --- |
| `src/game/items.ts` | Every yard object: accessible name, role, kosher or not. **This is the content.** |
| `src/game/layout.ts` | Scene geometry in a fixed 1200×760 coordinate space: wall and roof slots, house, balcony, where objects start. |
| `src/components/SukkahScene.tsx` | The drawing: sky, fenced yard, trees, house and balcony shadow; the timber sukkah, two-tone drop guides, filled materials, and warm festoon-lit night finale. |
| `src/art/ItemArt.tsx` | The ten hand-drawn SVG objects (one switch, 112×84 viewBox, 3D-shaded to read clearly at game size). |
| `src/art/patterns.tsx` | SVG patterns for placed materials (wood, stone, bricks, palm, bamboo, pine, log) and scenery gradients. |
| `src/components/YardItem.tsx` | One draggable object: pointer capture, per-finger tracking, an intentional-drag threshold, and object-centre drops on mouse, pen and touch. Valid drags light only the matching wall or roof guides. |
| `src/App.tsx` | Game state, hit-testing on drop, SVG feedback bursts, touch-sized HUD controls, screen-reader progress, celebration. |

### Light the Menorah

| File | What it does |
| --- | --- |
| `src/hanukkah/layout.ts` | Both scenes' geometry: room walls and openings, drop zones for the three valid spots, close-up cup and wick coordinates, the candle palette. **The content is here too:** which cups take candles on night *n*. |
| `src/hanukkah/RoomScene.tsx` | The cutaway room, the street beyond each opening (dusk and night versions, snow, neighbours), the placement cue (street light on the floor). |
| `src/hanukkah/MenorahArt.tsx` | The hanukkiah itself, drawn once in close-up coordinates and transform-placed at room scale and close-up scale. |
| `src/hanukkah/CloseupScene.tsx` | The zoomed-in spot: the candle box, the match, the whole lit shamash whose flame lights each wick on touch, generous drag zones, the ghost-candle rejection and the smoke puff. |
| `src/hanukkah/HanukkahGame.tsx` | The state machine: place → zoom → eight nights of candles → finale. Restart returns the whole game to the opening room at night one. |

### Find the Chametz

| File | What it does |
| --- | --- |
| `src/pesach/layout.ts` | Ten rooms in a fixed 1200×760 space: spot geometry, cover and lift per hiding place, palettes. **The content is here too:** the twenty foods (ten chametz, ten kosher) and which ones each room can deal. |
| `src/pesach/RoomArt.tsx` | The shared room shell and furniture for nine rooms. |
| `src/pesach/CarRoom.tsx` | The cutaway side view of the car, the last room. |
| `src/pesach/FoodArt.tsx` | One 100×100 drawing per food. Chametz and non-chametz share the style; the difference is knowledge. |
| `src/pesach/Covers.tsx` | Every movable cover: cushions, drawers, cabinet doors, fridge, oven, bins, rugs, clothes, food containers. |
| `src/pesach/CandleCursor.tsx` | The candle-and-feather pointer. The ring is the exact hit point, with the tools balanced below it and the light centred on the search. |
| `src/pesach/PesachGame.tsx` | The state machine: deal a room, lift covers, reveal food, sweep up the chametz, hold the room for its recording, blackout to the next room, finale. |
| `src/pesach/Finale.tsx` | Morning: the ten collected pieces on the biur chametz fire. |
| `src/home/PesachPreview.tsx` | The living-room-at-night preview on the home card. |

### Run to Shul

| File | What it does |
| --- | --- |
| `src/shabbat/model.ts` | Shared side-scroller types, geometry and jump arc. |
| `src/shabbat/engine.ts` | Seeded fair course, elevation-specific jump timing, collisions, reward collection and the finite route. |
| `src/shabbat/ShabbatArt.tsx` | The side-profile boy and hand-drawn SVG muktzeh obstacles and Shabbat rewards. |
| `src/shabbat/ShabbatScene.tsx` | Sunset homes, parallax side-scrolling street and the arrival-at-shul finale; scrolling layers move imperatively so React does not re-render each frame. |
| `src/shabbat/ShabbatGame.tsx` | Animation loop, keyboard/swipe/touch controls, sound and restart, with an automatic low-power mode for older touch devices. |
| `src/home/ShabbatPreview.tsx` | The sunset-street home card. |

`src/lib/sound.ts` serves all four games; the Pesach additions are the cover
knock, the empty-spot tap, the feather sweep and the fire whoosh. Finding a
piece also plays the supplied recording in `src/assets/chametz.m4a`, and the
room waits for it before the blackout; muted or failed playback moves on at
once, so the game never stalls.

## Design rules we are deliberately keeping

- **No fail state.** No lives, no timer, no score to lose. Dropping something
  into a place that does nothing at all is quiet — the grass in the sukkah
  game, the ceiling strip here.
- **Three kinds of feedback.** Green ✓ = correct. Amber ☝️ = right idea,
  wrong place (a hint, not a rejection). Red ✗ = not kosher — the menorah
  game has no red at all, because the menorah is never the wrong object,
  only the place can be.
- **No words at all.** No title, counters, labels, tooltips or explanations.
  In the menorah game even the empty candle holders show no dashed outline:
  which holders take candles is part of the game, discovered by trying.
- **One idea per game, visible in the scene.** The sukkah teaches by the
  balcony's shadow — schach under it is wrong. The menorah teaches by street
  light — the openings glow, and what glows is where it belongs. In the
  finale the lesson closes its own loop: the neighbours stand exactly where
  the child put the light. The chametz game teaches by the candle: the dark
  is the search, and the morning fire is the ending. The runner leaves cool,
  inert weekday objects behind and runs toward the warm shul lights.
- **The ritual is the reward.** No stars, no stickers. Night eight ends with
  the room going dark, the street outside, and the melody. The tenth piece
  of chametz ends with the quiet morning and the fire. The runner ends with
  arrival at shul, whatever was or was not gathered along the way.

## Known gaps in these prototypes

- All four games' art is hand-drawn placeholder SVG, good enough to test
  with kids but not final commissioned illustration.
- With no words there is nothing that explains *why* something is wrong. If
  that teaching turns out to be needed, the right place for it is
  voice-over, not text on screen.
- No tap-to-place fallback yet (drag only) in the sukkah game. The menorah
  game is now drag throughout too — candle, match, shamash — which finally
  feels right, but kids with fine-motor difficulty will want a tap fallback
  everywhere before this ships. The chametz game is click/tap throughout,
  but its small covers and the moving candle still ask for some pointer
  precision.
- The runner keeps the shared landscape stage on portrait phones, so its
  playfield is letterboxed; the controls retain their real-world touch size,
  but a portrait camera would be worth exploring before release.
- The chametz game deals a fresh shuffle on every play but does not save a
  half-finished run; closing the tab starts the ten rooms again.
- The menorah game's session is always all eight nights in a row — the
  corner counter just says which night it is, *n* + 1 for the candles plus
  the shamash — but there is no way to jump to a night, no "just tonight"
  single-night mode, and no persistence of where you got to.
- No Hebrew, no RTL, no voice-over.

## Halachic review still needed

Every content decision in all four games should be checked by a rav before
this goes anywhere public. For the sukkah game, in particular:

- minimum wall count and how the slot count implies it
- whether a whole log is the right example of kosher schach
- whether a balcony may overhang part of the sukkah

And for the menorah game:

- the two valid placements (windowsill, doorway) as the game presents them
  — the doorway spot stands outside on a raised stool, beside the doorpost
  to the left of those walking in, opposite the mezuzah drawn high on the
  other post (the entrant's right); worth confirming the stool's height
  reads as the required three tefachim off the ground, and that a window
  drawn street-facing without eye-level nuance is acceptable for the age
- which holders take candles on night *n* (the game enforces the *n*
  rightmost, including the shamash as a free choice)
- the lighting order the game teaches (match on the shamash first, then
  lifting the whole lit shamash to the candles left to right) — and whether
  a child carrying that to a real menorah needs any caveat the game does
  not model

And for the chametz game:

- the search is ten rooms with one piece in each, which is a game convention
  rather than a model of a real bedikah; make sure that simplification and
  the single candle-and-feather search read correctly for the age group
- no berachah or bittul formula is shown or spoken. That is deliberate
  wordlessness, but it is a content decision worth confirming.
- the food set is ten clear chametz foods and ten clear kosher-for-Pesach
  foods with no kitniyot; confirm the choices
- the morning is a bonfire of the ten collected pieces. Check that burning
  them together, without a bittul step, is an acceptable simplification for
  children

And for the Shabbat runner:

- the deliberately small, clear muktzeh set (phone, wallet, laptop and parked
  car) and whether jumping over a muktzeh object could read as touching it
- collecting and carrying a siddur, candles, challah and a kiddush cup is a
  game convention, not guidance about carrying to shul on Shabbat; confirm
  that the pre-sunset journey and symbolic arrival display make that clear
- the arrival is always successful and missing rewards do not punish the
  child or prevent him from reaching shul
