# Shaashuai

Jewish-themed picture-book games for kids (roughly 6–10). English title gallery, wordless inside every game.

**Build a Sukkah** — a sunlit Jerusalem courtyard with materials scattered along the grass. Drag valid walls and natural schach onto the cedar frame. Kosher objects snap in with a green check, dust burst, and warm marimba chime; non-kosher items bounce back with a red X. A high balcony overhangs the patio on the right, and schach dropped in its shade gets the amber "not here" — schach has to be under open sky. Finishing brings twilight, string lights, swaying fruit garlands, and fireflies.

**Light the Menorah** — the Hanukkah game. A snowy twilight living room: two arched windows and an open door look out onto the falling snow, and the menorah has to go where passersby can see it — either windowsill, or outside on the porch stool by the door (with the mezuzah on the entrant's right jamb and the stool on their left). Interior spots — the table, the couch, the middle of the room — get the amber "not here", never red. Once placed, the scene zooms into closeup across all eight nights. Each night: drag colorful wax candles into the shamash and the *n* rightmost cups, strike a match to light the shamash, then lift the lit shamash itself across the placed candles left to right (with a glowing ember cue on the next wick and harmless smoke puffs on wrong order). Night eight completes with neighbors gathering warmly outside in the snow and a multi-voice Maoz Tzur finale.

**Find the Chametz** — the bedikas chametz game. Ten nocturnal rooms searched in order: a candle-and-feather pointer illuminates a soft searchlight circle across painted furniture. Lift cushions, slide drawers, open cabinet doors, peek under coats, and check car pockets. One hidden piece of chametz awaits in each room alongside empty spots and kosher-for-Pesach snacks, shuffled freshly every run. Finding chametz sweeps the crumbs and plays `src/assets/chametz.m4a`; after room ten, morning arrives with an outdoor biur chametz bonfire.

**Run to Shul** — a side-scrolling sunset street run at Erev Shabbat speed. Tap, swipe up, press `Space`/`ArrowUp`, or use the floating jump button to leap cleanly over muted slate-blue muktzeh items (wallets, phones, laptops, parked cars — raised non-car items rest atop garden-wall pedestals) while gathering radiant Shabbat items (challah, candles, kiddush cup, siddur). A bump is only a brief stumble; there are no lives and no game-over. As sunset deepens to twilight, arriving at the limestone shul opens its sanctuary doors in warm light beside a display table of collected rewards.

**Make Havdalah** — the wordless Havdalah ceremony on a twilight stone terrace. Tap the three twinkling stars to bring out Shabbat, then sort the shuffled shelf: drag the kosher grape wine, sweet besamim, and braided Havdalah candle onto the silver tray (water, onion, a single-wick candle, and a flashlight each answer with their own gentle refusal — droplets, stink ribbons, a wick ring, an electric flash). Then perform the five ordered steps: strike a match from the matchbox to light the braided candle, pour from the tilted grape bottle into the kiddush cup until it brims onto the saucer, lift the spice tower to sniff its swirling scent, inspect the flame through cupped hands, and dip the candle into the wine on the saucer to extinguish it with a wisp of steam. Lanterns glow, fireflies drift, and a shooting-star night finale plays the Eliyahu HaNavi melody.

**Road to Jerusalem** — the three Shalosh Regalim pilgrimage puzzle. Tap carved Jerusalem-stone road tiles and bridges to line up an unbroken sunlit path from the village to Jerusalem's Golden Gate across three escalating levels: **Pesach** (spring wildflowers, 4×3 easy grid, matzah & lamb procession), **Shavuot** (golden summer wheat & vineyards, 5×4 medium grid, flute player, crowned Bikkurim ox & fruit baskets), and **Sukkot** (autumn olive groves & roadside sukkot, 6×4 hard grid where two villages must both connect to Jerusalem, culminating in starry twilight festoon lights and fireflies).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

`npm run build` outputs static files to `dist/`. `npm run typecheck` checks TypeScript strictly (`tsc --noEmit`).

## How it is put together

All six games and the Home Hub run on a shared full-bleed responsive Canvas 2D engine (`WORLD_W = 1280`, `WORLD_H = 720` mirrored cleanly across portrait phones, tablets, and wide displays with zero letterboxing), pre-baked watercolor backdrops and WebP sprites under `src/assets/art/`, spring physics, dynamic half-res spotlight lighting, particle pools, synthesized WebAudio foley + ambient soundscapes, and the preserved `src/assets/chametz.m4a` cue.

| Module | What it does |
| --- | --- |
| `src/engine/viewport.ts` | Full-bleed viewport scaler, clamped DPR (`<= 2`), `reducedMotion` & low-power detection, world coordinate projection. |
| `src/engine/assets.ts` | Cached image loader, seamless backdrop edge extension (`drawBackdrop`), contact-shadowed sprite helper (`drawSprite`). |
| `src/engine/physics.ts` | `Spring1D`, `Spring2D`, `CameraShake`, `ParticlePool` (sparkles, leaves, dust, smoke, embers, snow, fireflies, crumbs, petals). |
| `src/engine/lighting.ts` | Additive radial sprite glows, animated flame tongues, swaying festoon lights, sunbeams, half-res `SpotlightMask`. |
| `src/engine/painter.ts` | Offscreen static canvas caches, paper grain overlay, vector shapes, wordless `✓` / `☝️` / `✗` feedback bursts. |
| `src/engine/input.ts` | Unified touch/pen/mouse pointer tracking with drag thresholds and hover updates. |
| `src/engine/audio.ts` | WebAudio synthesizer, looping room/night/street ambiences, multi-voice Maoz Tzur, Eliyahu HaNavi finale, safe `chametz.m4a` promise + teardown. |
| `src/components/GameHud.tsx` | Minimal wordless overlay HUD (Back, Mute, Restart, contextual slot badge, `sr-only` announcements). |
| `src/hub/*` | Full-bleed animated hillside hub backdrop, Alef-Bet atmosphere, live mini-Canvas previews for all six games. |
| `src/games/sukkah/*` | `items.ts`, `layout.ts`, `pavilion.ts`, `SukkahGame.tsx` — courtyard build, balcony overhang teaching, night lights finale. |
| `src/games/hanukkah/*` | `layout.ts`, `art.ts`, `HanukkahGame.tsx` — room placement, zoom transition, heirloom brass Hanukkiah, 8-night lighting, finale. |
| `src/games/pesach/*` | `layout.ts`, `covers.ts`, `PesachGame.tsx` — 10 rooms, 20 foods, spring covers, roving spotlight, morning bonfire finale. |
| `src/games/shabbat/*` | `model.ts`, `engine.ts`, `art.ts`, `ShabbatGame.tsx` — deterministic course, 100ms jump buffer, parallax twilight run, shul arrival. |
| `src/games/havdalah/*` | `layout.ts`, `art.ts`, `HavdalahGame.tsx` — three-star twilight transition, kosher tray sorting, five-step Havdalah ritual, lantern-and-shooting-star finale. |
| `src/games/regalim/*` | `model.ts`, `art.ts`, `RegalimGame.tsx` — 3 escalating Shalosh Regalim road-rotation puzzles (Pesach, Shavuot, Sukkot), live sunlit path connectivity, animated holiday pilgrim processions, twilight finale. |

## Design rules kept

- **No fail state.** No lives, no timer, no score to lose. Outside drops spring home quietly.
- **Three kinds of feedback.** Green `✓` = correct. Amber `☝️` = right idea, wrong place (hint, never rejection). Red `✗` = non-kosher material where applicable (Hanukkah uses zero red).
- **Wordless gameplay.** Zero explanatory text on canvas or game chrome; minimal numerical night counter on Hanukkah (`n / 8`), icon pips in Pesach, Shabbat, and Havdalah.
- **Tactile physics & dynamic atmosphere.** Spring-driven pickups, impact dust/leaves/crumbs, realtime flickering candle flames, half-resolution darkness mask, smooth day-to-night and sunset transitions, and clean audio teardown on every route change.

## Halachic review notes

Every content decision across all six games should be reviewed by a rav before public release:

- **Sukkah**: minimum wall count implied by 3 slots; whether a whole cut log clearly reads as valid detached plant growth (*psul* vs kosher schach); how the balcony overhang and cast shadow teach *under open sky*.
- **Menorah**: window vs outdoor porch stool placement (mezuzah on entrant's right jamb, stool/menorah on entrant's left, stool reading as raised off ground); *n* rightmost holders plus shamash; lighting shamash first and branch candles left to right without extinguishing between branches.
- **Find the Chametz**: 10-room single-piece search convention; omission of visible berachah/bittul text to keep gameplay wordless; 10 chametz & 10 non-kitniyot kosher foods (cheese-only pizza, braided challah); morning bonfire together without visible bittul step.
- **Run to Shul**: compact muktzeh set (phone, wallet, laptop, parked car); carrying/gathering Shabbat symbols treated purely as an arcade game convention ahead of sunset arrival; no penalty on stumble or missed items.
- **Havdalah**: kosher wine (grape bottle, not water), sweet besamim (spice tower or mint-cinnamon, not onion), and a braided multi-wick Havdalah candle (not a single-wick candle or flashlight) on the tray; wine poured to overflowing onto the saucer before the flame is dipped into the spilled wine to extinguish it; Eliyahu HaNavi sung as the closing melody.
- **Road to Jerusalem**: Shalosh Regalim pilgrimage (*Aliyah LaRegel*) across Pesach, Shavuot (*Bikkurim* with flute, olive-wreathed gilded-horn ox, and fruit baskets per *Mishnah Bikkurim* 3:3), and Sukkot (*lulav* & *etrog*, roadside sukkot, and evening *Simchas Beis HaShoeivah* glow); road-building inspired by *Mishnah Shekalim* 1:1 (*metaknim es hadrachim* before the festival).
