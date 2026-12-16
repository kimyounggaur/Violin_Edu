# Violin Edu (운지 마스터)

Mobile-first violin fingering practice web app built with React, Vite, TypeScript, Tailwind CSS, Framer Motion, and Tone.js.

## Features

- Interactive violin fingerboard for G, D, A, and E strings (touch targets never overlap: centres ≥ 52px apart on every screen size)
- Solfege, quiz, and song practice modes (on phones the current task sits above the fingerboard)
- Chromatic fingering toggle for L1, L2, and H3 positions
- Tap-to-hear pitch playback with optional haptics (hidden where the browser cannot vibrate)
- Treble-staff preview of the selected note
- Offline-ready PWA: the service worker is generated at build time
- Reference learning images from `01 Source`
- Online manual ("매뉴얼" button in the header): 13 chapters with 80 explanatory illustrations, deep links such as `#manual/quiz`, readable offline

## Development

Node 22 or 24 is recommended (Vitest 5 supports `^22.12 || ^24 || >=26`).

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Checks

```bash
npm run typecheck   # tsc -b (writes no files)
npm test            # unit tests (Vitest, src/**/*.test.ts(x))
npm run build       # tsc -b → vite build → copy public-safe → generate dist/sw.js
npx playwright install chromium   # once, for browser tests
npm run test:e2e    # browser tests (Playwright) on 360×640, 390×844, 768×1024, 1440×900
npm run check       # all of the above in order
```

If Chromium cannot be downloaded, use an installed Chrome: `PW_CHANNEL=chrome npm run test:e2e`.

### Known-defect tests

`e2e/known-defects.json` lists browser tests that are *expected to fail* because the defect is not fixed yet.
A PR that fixes a defect must delete its line; otherwise the run fails with "Expected to fail, but passed".

## Offline and updates

- `scripts/generate-sw.mjs` scans `dist/`, computes a build id from the file contents, writes `dist/sw.js`
  with the full precache list, and adds `<meta name="app-build">` to `index.html`.
- Pages are network-first (4 s timeout, then the saved copy), files are cache-first. Opening the app online always shows the newest deployment.
- The previous build's cache is kept for one more release so a page that was already open keeps working.
- If a new version is installed while the app is open, a "새 버전이 준비됐어요" bar offers to reload.
- The first release with this worker replaces the 0.1.0 cache-first worker: returning visitors see the new version from their second visit.

## Online manual

The header's **매뉴얼** button opens a full-screen manual (`src/components/manual/`): 13 chapters, 80 illustrations drawn as SVG or as replicas of the app's own screens (no image files).
It is a separate lazy chunk (`ManualDialog-*.js`), so the first screen does not load it; the service worker precaches it, so it also opens offline.
Deep links: `/#manual`, `/#manual/<chapter>`, `/#manual/<chapter>/<figure>`.
See [`docs/manual.md`](docs/manual.md) for how to write chapters and illustrations and which rules the tests enforce (text ≥ 11 in a 320-wide viewBox, contrast ≥ 4.5:1 in light and dark, nothing outside the figure).

## Deploy (Vercel)

`vercel.json` uses `npm ci` and `npm run build`, serves `dist`, sends `no-cache` for `/sw.js` and long-lived immutable caching for `/assets/*` (all hashed files).
Protect `main` on GitHub so that only pull requests with a green `verify` check can be merged; Vercel then only deploys tested code.

## Licences

The treble clef and accidentals use **Noto Music** (`@fontsource/noto-music`, SIL Open Font License 1.1).
