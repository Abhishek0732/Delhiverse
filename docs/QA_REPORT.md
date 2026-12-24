# DelhiVerse — Milestone 7 Independent QA, Performance & Cross-Device Report

**Milestone:** 7 (Independent QA & Final Integration — Visual Realism Upgrade)  
**Architecture:** Browser-only single-player React + Three.js (`@react-three/fiber` / `@react-three/rapier`) + Zustand + IndexedDB/LocalStorage  
**Verification Environment:** Docker (`node` / `vitest` / `vite`) + Headless Chromium (`mcr.microsoft.com/playwright:v1.50.0-noble`, ANGLE SwiftShader software WebGL)

---

## 1. Production Bundle Breakdown (`npm run build`)

Command: `docker compose run --rm frontend npm run build` (`tsc --noEmit && vite build`, `701` modules transformed in `19.20s`, `0` errors):

| Chunk | Raw Size | Gzip Size | Contents |
|---|---|---|---|
| `dist/index.html` | `1.21 kB` | `0.51 kB` | Entry HTML (`viewport-fit=cover`, manifest, icon) |
| `dist/assets/index-DSICT6vk.css` | `25.68 kB` | `5.70 kB` | Responsive HUD, menus, safe-area & touch styles |
| `dist/assets/react-D19yQ99S.js` | `3.59 kB` | `1.58 kB` | React / ReactDOM / Zustand |
| `dist/assets/r3f-Bm6d2ByU.js` | `342.48 kB` | `112.41 kB` | `@react-three/fiber` + `@react-three/drei` |
| `dist/assets/index-1vvALPTZ.js` | `524.54 kB` | `154.33 kB` | DelhiVerse gameplay, PBR/asset pipeline, HUD, menus, storage |
| `dist/assets/three-0xPNq_kC.js` | `684.20 kB` | `176.47 kB` | `three` (`0.169.0`) core + stdlib |
| `dist/assets/rapier-CKN00rLf.js` | `2,081.42 kB` | `768.98 kB` | `@dimforge/rapier3d-compat` + `@react-three/rapier` |

### Bundled External Asset Payload (`frontend/public/assets/`)
- **Total payload:** `11.8 MB` (budget `<= 25 MB`), verified by `pipelineIntegrity.test.ts` and `assetCatalog.test.ts`.
- **Textures:** `1024x1024` WebP albedo (`high`) and `512x512` WebP albedo/normal/roughness/AO/metalness (`medium`/`low`), strictly `<= 1024x1024`.
- **Licenses:** 100% open-licensed (`CC0-1.0` Poly Haven HDRIs, PBR textures & GLB props; `MIT / Apache-2.0` local Draco & Basis WASM decoders from `three@0.169.0`), fully attributed in `docs/ASSETS.md` with zero runtime CDN fetches.

---

## 2. Unit & Regression Test Suite (`npm test`)

Command: `docker compose run --rm frontend npm test` (`vitest run`):
- **Result:** **90 / 90 passed** across **19 test files** (`0` failures, `0` skips, duration `4.88s`).
- Covers: `atmosphereMath`, `pipelineIntegrity`, `worldArchitecture`, `gameStore`, `movementMath`, `qualityPresets`, `InputManager`, `assetCatalog`, `trafficSimulation`, `vehicleMath`, `saveStorage`, `lodHelpers`, `settingsStorage`, `vehicleCatalog`, `pedestrianSimulation`, `missionDefs`, `deviceCapabilities`, `obstacleGuard`, and `mobileDisplay`.

---

## 3. Before vs. After Performance Comparison (Milestone 0 vs. Milestone 7)

Measured in Docker Headless Chromium (ANGLE SwiftShader) against the production preview build (`vite preview`, `F3` Debug HUD & `performance.memory`):

| Profile / Scene | M0 Baseline | M7 Verified | Spec Target | Status |
|---|---|---|---|---|
| **Desktop High (`1280x720`, DPR `1`) — Spawn** | `904` calls · `67k` tris · `82.03 MB` heap | **`262` calls** · `222k` tris · **`45.92 MB`** heap | `<= 350` calls · `<= 450k` tris · `<= 260 MB` | **PASS** (`-71.0%` draw calls) |
| **Desktop High (`1280x720`, DPR `1`) — Driving Golden** | `903` calls · `67k` tris · `106.63 MB` heap | **`271` calls** · `219k` tris · **`42.60 MB`** heap | `<= 350` calls · `<= 450k` tris · `<= 260 MB` | **PASS** (`-70.0%` draw calls) |
| **Desktop High (`1280x720`, DPR `1`) — Dusk `[T]`** | — | **`248` calls** · `219k` tris · **`46.09 MB`** heap | `<= 350` calls · `<= 450k` tris · `<= 260 MB` | **PASS** |
| **Desktop High (`1280x720`, DPR `1`) — Night `[T]` + Rain `[V]`** | `997` calls · `69k` tris · `114.85 MB` heap | **`264` calls** · `231k` tris · **`55.06 MB`** heap | `<= 350` calls · `<= 450k` tris · `<= 260 MB` | **PASS** (`-73.5%` draw calls) |
| **Mobile Medium (`844x390`, DPR `2` -> `1.65`)** | `901` calls · `70k` tris · `98.31 MB` heap (`717x331` canvas) | **`199` calls** · `171k` tris · **`50.06 MB`** heap (**`1392x643`** canvas) | `<= 200` calls · `<= 180k` tris · `<= 160 MB` · DPR sync | **PASS** (`-77.9%` draw calls, DPR fixed) |
| **Mobile Low (`844x390`, DPR `2` -> `1.65`)** | — | **`133` calls** · `76k` tris · **`47.42 MB`** heap (`1392x643` canvas) | `<= 130` calls · `<= 95k` tris · `<= 160 MB` | **NOTE** (`76k <= 95k` PASS; `133` calls is `+3` over `130` target with `trafficDensity=medium`) |

> **SwiftShader note:** Software WebGL (`ANGLE SwiftShader`) reports `0–2` RAF FPS across both Milestone 0 and Milestone 7 due to CPU rasterization overhead; draw calls dropped by `70%–78%` and JS heap dropped by `44%–52%` despite rich PBR textures, HDRI IBL, sculpted foliage, colonnade architecture, and rain/dust particle systems.

---

## 4. Gameplay, Audio & Browser Verification

- **Audio Architecture (Web Audio Only):** Verified pure Web Audio API synthesis (`AudioManager.ts`: engine RPM, vehicle horns `H`, tire slip, footsteps, rain/city/spatial traffic ambience, UI chimes, and mute `U`). Background music, Car FM radio, and MP3 assets were removed prior to M7; zero audio network fetches occur.
- **Interactive Smoke Checks (Desktop `1280x720` & Mobile `844x390`):**
  - **Garage 3D Turntable (`G`):** Isolated second `<Canvas>` (`331x238`) renders Delhi Cruiser with ACESFilmic lighting and `Drive Delhi Cruiser` spawn integration.
  - **Vehicle Entry/Exit (`E`), Horn (`H`), Camera (`C`):** `Press E to enter` prompt, vehicle boarding/exiting, active horn (`HONK ♪`), and `1ST CAM` / `3RD CAM` toggle all verified.
  - **Missions (`M` & Pause Modal) & World Map Modal:** `M` starts mission HUD card cleanly, Missions modal lists all `10` missions, and World Map modal renders the `760x440` interactive map canvas.
  - **Audio Mute (`U`):** Verified HUD toggle (`SOUND ON [U]` <-> `MUTED [U]`).
  - **Settings & Save Persistence:** Verified `localStorage` persistence for `delhiverse.settings.v1` (`graphicsQuality: "low"`) and `delhiverse.save.v1` (`Save Game`).
- **Browser Error & Network Gate:** **0** `console.error`, **0** `pageerror`, and **0** failed network requests across Desktop High, Mobile Landscape Medium, Mobile Landscape Low, and Mobile Portrait sessions.

---

## 5. Screenshot & Accessibility Verification

All 9 Milestone 7 screenshots were captured in Docker Playwright and visually inspected:
- `01_main_menu_desktop.png` (`1280x720`): Clean editorial menu rail over live blurred Kartavya Path backdrop.
- `02_spawn_kartavya_desktop.png` (`1280x720`): PBR cracked asphalt, sculpted avenue trees, terracotta planters, Lutyens colonnade facades, non-clipped road gantry sign, `F3` HUD (`285` calls in-frame).
- `03_garage_turntable_desktop.png` (`1280x720`): Isolated Garage 3D turntable modal with paint swatches and telemetry bars.
- `04_india_gate_golden_desktop.png` (`1280x720`): Driving Delhi Cruiser north down Kartavya Path toward India Gate in Golden Hour (`271` calls, `219k` tris).
- `05_india_gate_dusk_desktop.png` (`1280x720`): Warm dusk sky/fog transition, headlight beam, and glowing Lutyens windows (`273` calls in-frame).
- `06_night_rain_desktop.png` (`1280x720`): Night HDRI atmosphere, wet-road specular reflections, streetlamp ground pools, taillights, and velocity-stretched rain streaks (`250` calls in-frame, `264` sampled).
- `07_mobile_landscape_gameplay.png` (`844x390` @ DPR `2`, `1688x780` PNG): Touch joystick, `Enter`/`Sprint`/`Jump` buttons, `199` calls, `171k` tris, `1392x643` canvas backing store.
- `07b_mobile_low_preset_gameplay.png` (`844x390` @ DPR `2`, `1688x780` PNG): Low preset visual degradation (shadows off, reduced props), `133` calls, `76k` tris.
- `08_mobile_portrait_menu.png` (`390x844`): Clean responsive portrait menu rail and footer links.

### Minor Non-Blocking Visual/Budget Observations
1. **Mobile Landscape (`844x390`) Top Quick-Bar:** In `07` and `07b`, the top-right touch quick-bar (`Exit Full | Mute | Time | Weather | Map | Garage | Missions | Pause`) slightly overlaps the top-center compass pill (`N 0°`) on narrow `844px`-wide landscape phones.
2. **Mobile Low Draw Calls:** Switching only `Graphics Quality` to `Low` (while `Traffic & Crowd Density` remains at mobile default `medium`) measured `133` draw calls (`+3` over the `<= 130` target in `SPEC.md`), while triangles (`76k <= 95k`) and memory (`47.42 MB <= 160 MB`) pass comfortably.

---

## 6. QA Verification Matrix

| Check | Status | Environment / Method |
|---|---|---|
| TypeScript check (`tsc --noEmit`) | **Pass** | Docker `frontend` container |
| Production Vite build (`vite build`) | **Pass** | Docker `frontend` container (`701` modules, `19.20s`) |
| Unit & regression test suite (`vitest run`) | **Pass (90/90 across 19 files)** | Docker `frontend` container |
| Asset payload & license audit (`docs/ASSETS.md`) | **Pass (`11.8 MB <= 25 MB`)** | Docker `vitest` + file audit |
| Playwright WebGL E2E (`1280x720`, `844x390` Med/Low, `390x844`) | **Pass (0 console/page/network errors)** | Docker Playwright + ANGLE SwiftShader |
| Physical Android Chrome & iOS Safari real-device touch playtest | **Pending Real-Device Testing** | Not yet tested on physical phone/tablet hardware |
