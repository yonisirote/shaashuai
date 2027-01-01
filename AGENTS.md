# Shaashuai

## Stack and checks

- React + TypeScript + Vite, with gameplay rendered through the shared Canvas 2D engine. Use npm and `package-lock.json`; CI uses Node 24.
- Install with `npm ci`. Start the dev server with `npm run dev` on port 5173.
- Run both `npm run typecheck` and `npm run build` for CI-equivalent validation. The build script runs Vite only and does not replace the separate TypeScript check.
- There is no automated test script in `package.json`. Validate changed gameplay in the browser at its hash route, including pointer interaction and relevant mobile/reduced-motion behavior.
- `vite.config.ts` intentionally uses `base: './'` so the static build works under the GitHub Pages subpath. Preserve this unless deployment requirements change.

## Source map

- `src/main.tsx`: route selection and global audio cleanup on every route change.
- `src/navigation.ts`: supported hash routes and browser-history handling.
- `src/engine/`: shared viewport, assets, input, physics, lighting, painting, and audio helpers. Reuse these instead of adding parallel engine implementations.
- `src/games/<game>/`: game-specific model, layout, art, audio, and React entry point.
- `src/hub/`: home screen and live game previews.
- `src/components/GameHud.tsx`: shared wordless game HUD and accessibility announcements.

When adding a game or route, update navigation, route rendering, its hub entry, and route-change audio cleanup together. `stopAllGameAudio()` in `src/main.tsx` is the central cleanup path.

## Design contract

- Read the relevant game section and design rules in `README.md` before changing gameplay. Halachic behavior is product logic; the README explicitly calls for review by a rav before public release.
- Keep gameplay wordless and free of fail states, lives, timers, or lost scores.
- Preserve the established feedback language: green check for correct, amber gesture for a right idea in the wrong place, and red X only for invalid materials where applicable. Hanukkah intentionally uses no red feedback.
- Keep audio teardown working on every route change.
