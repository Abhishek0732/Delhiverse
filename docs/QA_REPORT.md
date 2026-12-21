# DelhiVerse — Performance, Accessibility & Cross-Device QA Report

**Phase:** 10 (Performance, accessibility and cross-device QA)  
**Architecture:** Frontend-only single-player React + Three.js (`@react-three/fiber` / `@react-three/rapier`) + Zustand + IndexedDB/LocalStorage

---

## 1. Production Bundle Breakdown (`vite build`)

Manual vendor chunking in `frontend/vite.config.ts` splits application code from heavy 3D/physics dependencies for browser caching:

| Chunk | Raw Size | Gzip Size | Contents |
|---|---|---|---|
| `index.html` | `0.75 kB` | `0.37 kB` | Entry HTML (`viewport-fit=cover`) |
| `index-*.css` | `15.02 kB` | `3.67 kB` | Responsive HUD, menus, safe-area & touch styles |
| `react-*.js` | `3.59 kB` | `1.57 kB` | React / ReactDOM / Zustand |
| `index-*.js` | `280.26 kB` | `72.60 kB` | DelhiVerse gameplay, HUD, menus, storage |
| `r3f-*.js` | `342.36 kB` | `112.35 kB` | `@react-three/fiber` + `@react-three/drei` |
| `three-*.js` | `683.59 kB` | `176.18 kB` | `three` core + stdlib |
| `rapier-*.js` | `2,081.41 kB` | `768.97 kB` | `@dimforge/rapier3d-compat` + `@react-three/rapier` |

---

## 2. Device-Adaptive Performance & Profiling

- **First-run device-adaptive presets** (`getDeviceAdaptiveDefaultSettings` in `settingsStorage.ts`):
  - **Mobile / Tablet Touch:** `graphicsQuality: 'medium'`, `renderScale: 0.85`, `trafficDensity: 'medium'`, `weatherEffects: 'reduced'`.
  - **Desktop:** `graphicsQuality: 'high'`, `renderScale: 1.0`, `trafficDensity: 'high'`, `weatherEffects: 'full'`.
  - Player overrides in **Settings** are always preserved in `localStorage`.
- **DPR Capping (`DprSync` in `GameCanvas.tsx`):**
  - Mobile/tablet touch devices are capped at `1.65` effective DPR; desktop is capped at `2.0`.
- **In-Game Profiling (`F3` Debug HUD):**
  - Displays live `FPS`, world coordinates, yaw, speed/grounded state, current district, `gl.info.render.calls` (draw calls), triangle count, and active vehicle count.
- **Lazy Audio & Main-Menu Gating:**
  - `AudioManager` uses `preload = 'metadata'` and streams only the active track on demand (avoiding a 24 MB eager `fetch()` burst on first tap).
  - `TrafficSystem`, `PedestrianSystem`, `MarketCrowdSystem`, and `MissionManager` mount only when `screen === 'playing'`.
  - Unused `@tanstack/react-query` provider removed from `App.tsx`.
- **Target Budgets:**
  - Desktop (`1280x720`, High preset): 60 FPS target.
  - Mobile / Tablet (`390x844` / `844x390`, Medium preset, DPR <= 1.65): 30–60 FPS target with reduced rain particles and distance-culled traffic/pedestrians/outer districts.

---

## 3. Accessibility & Usability

- High-contrast `:focus-visible` keyboard focus outlines across all buttons, sliders, and interactive elements (`#f59e0b`).
- Dialogs use `role="dialog"` and `aria-label`; error fallback uses `role="alert"`.
- Mission status, checkpoint progress, and audio/control states communicate with text labels in addition to color.
- Separate Master, Music, and Effects/Engine volume sliders + `U` / quick-bar mute toggle.
- `weatherEffects` (`off` / `reduced` / `full`) supports reduced visual motion/particles.
- Safe-area insets (`env(safe-area-inset-*)`), `touch-action: none` on gameplay canvas/touch controls, and portrait orientation recommendation banner with dismiss option.

---

## 4. QA Verification Matrix

| Check | Status | Environment / Method |
|---|---|---|
| TypeScript check (`tsc --noEmit`) | **Pass** | Docker `frontend` container |
| Production Vite build (`vite build`) | **Pass** | Docker `frontend` container |
| Unit test suite (`vitest run`) | **Pass (63/63 across 15 files)** | Docker `frontend` container (Node environment) |
| Desktop static render (`1280x720`) | **Pass** | Headless Chromium (`<canvas>` + Main Menu, 0 JS errors) |
| Mobile portrait static render (`390x844`) | **Pass** | Headless Chromium (`<canvas>` + Main Menu, 0 JS errors) |
| Mobile landscape static render (`844x390`) | **Pass** | Headless Chromium (`<canvas>` + Main Menu, 0 JS errors) |
| Headless Chromium interactive E2E (`New Game`, Touch Controls, `noTopOverlap`, `10` Missions, `Pause/Save/Continue`) | **Pass** | Headless Chromium (`1280x720`, `390x844`, `844x390` via CDP) |
| Physical Android Chrome & iOS Safari real-device touch playtest | **Pending Real-Device Testing** | Not yet tested on physical phone/tablet hardware |
