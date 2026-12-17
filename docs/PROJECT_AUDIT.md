# DelhiVerse — Phase 0 Project Audit

**Audit Date:** 2026-12-17  
**Repository:** `https://github.com/Abhishek0732/Delhiverse` (branch `main`)  
**Scope:** Phase 0 — Repository audit and frontend-only baseline (read-only audit; no gameplay code modified)

---

## 1. Executive Summary

DelhiVerse is already a **100% client-side, single-player browser 3D game** built with React 18, TypeScript, Three.js (`@react-three/fiber`, `@react-three/drei`), Rapier physics (`@react-three/rapier`), Zustand, Zod, and Vite.

- **Application backend:** None. `backend/` contains only `.gitkeep`.
- **Database / auth / multiplayer:** None.
- **Docker Compose:** Development convenience only (single `frontend` container running Vite dev server on container port `5173` mapped to host `5175`).
- **Runtime network requests:** Only local same-origin static MP3 fetches (`/assets/audio/naraina.mp3`, `/assets/audio/jalandhar.mp3`, `/assets/audio/dhaka.mp3`) triggered on user gesture. Zero external API calls.
- **Unit tests & production build:** Both pass cleanly via the documented Docker Compose workflow (`21/21` Vitest tests across 6 files; `tsc --noEmit && vite build` succeeds).

---

## 2. Repository Layout Audit

| Path | Current Contents | Purpose / Verdict |
|---|---|---|
| `frontend/` | React + Vite + Three.js + Rapier TypeScript app | Active game client (entire runtime application) |
| `backend/` | `.gitkeep` only | Empty placeholder directory; **not used** by dev workflow or runtime. Safe to keep empty or remove later once approved. |
| `tools/` | `.gitkeep` only | Empty placeholder directory; **not used** by build or asset pipeline. |
| `docs/` | `.gitkeep` (plus Phase 0 docs added in this audit) | Project documentation |
| `docker-compose.yml` | Single `frontend` service (`./frontend/Dockerfile`, `node:22-alpine`, port `5175:5173`, polling enabled) | Development convenience wrapper around Vite; **not** an API or database server. |
| `README.md` | Docker Compose commands, control table, CC-BY 4.0 audio attribution | Accurate high-level overview; host instructions assume Windows PowerShell (`D:\Game\delhiverse`). |
| `.gitignore` | Ignores `node_modules/`, `dist/`, `.env`, `.env.local`, `*.log`, `.DS_Store`, `Thumbs.db` | `.env.local` exists locally (git-ignored) for local git credentials; no secrets tracked in git. |

---

## 3. Technology Stack Verified

From `frontend/package.json`, `frontend/tsconfig.json`, and `frontend/vite.config.ts`:

- **Framework / Language:** React `18.3.1`, TypeScript `5.6.3` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`)
- **3D Engine:** Three.js `0.169.0` via `@react-three/fiber` `8.17.10` and `@react-three/drei` `9.114.3`
- **Physics Engine:** `@react-three/rapier` `1.5.0` (fixed timestep `1/60`, gravity `[0, -22, 0]`)
- **State & Validation:** `zustand` `4.5.5`, `zod` `3.23.8`
- **Bundler & Test Runner:** Vite `5.4.10`, Vitest `2.1.3` (`environment: 'node'`, `include: ['src/**/*.test.ts']`)
- **Unused / Overhead Dependency:** `@tanstack/react-query` `5.59.0` is installed and wraps `<App />` with `QueryClientProvider` in `frontend/src/app/App.tsx`, but no queries or mutations exist anywhere in `frontend/src/`.

---

## 4. Existing Features & Controls Inventory

Verified by code inspection across `frontend/src/`:

### World & Landmarks
- **Kartavya Path & Central Delhi (`KartavyaPathWorld.tsx`, `CentralDelhiBuildings.tsx`):** Solid ground collider (`1160 x 1040` plane), Kartavya Path, Janpath, Rafi Marg, outer ring avenues, C-Hexagon roundabout, zebra crossings, sandstone walkways, reflecting water channels, manicured lawns, trees with cylinder trunk colliders, streetlamps with pole colliders, directional gantry signs, Raisina Hill silhouette, Lutyens sandstone blocks, and animated 4-phase traffic signals (`ns-green`, `ns-amber`, `ew-green`, `ew-amber`).
- **India Gate (`IndiaGateLandmark.tsx`):** Stepped plinth, piers with colliders, curved arch spandrel, Amar Jawan Jyoti eternal flame (`pointLight`), stone bollards, and heritage Chhatri canopy.
- **Red Fort / Lal Qila (`RedFortView.tsx`):** Moat water, forecourt bridge, Lahori Gate portal with curved arch and octagonal flanking towers.
- **Markets (`DelhiMarketsView.tsx`):** Chandni Chowk and Janpath Market shops and stalls with procedural canvas signboards.
- **Delhi Mall (`DelhiMallView.tsx`):** Forecourt, mall building, glass atrium, canopy, rooftop signboard, and multiplex wing.
- **Metro Station (`MetroStationView.tsx`):** Elevated viaduct, support piers, station concourse, and two animated metro trains moving continuously along the corridor (paused when `isPaused` is true).
- **Yamuna & Noida (`YamunaNoidaView.tsx`):** Yamuna river plane, embankments, cable-stayed bridge with side barriers, and Noida Sector 18 skyline towers.
- **Atmosphere (`DelhiEnvironment.tsx`):** Procedural `Sky`, `Environment` with `Lightformer`s, directional sun shadows (`2048x2048`), exponential fog, and 3 time-of-day presets (`golden`, `dusk`, `night`) cycled via `T`.
- **Textures (`proceduralTextures.ts`):** All world/building/signboard textures are generated procedurally on 2D `<canvas>` elements at runtime (zero external texture downloads).

### Player, Vehicles, NPCs & Traffic
- **On-foot Movement (`PlayerController.tsx`, `HumanCharacter.tsx`, `movementMath.ts`):** Third-person camera-relative movement (`W/A/S/D` or Arrow keys), sprint (`Shift`), jump (`Space`), ground raycast check, multi-height forward obstacle raycast sweep (`resolveObstacleVelocity`), district discovery (`resolveCentralDelhiDistrict` across 10 `DistrictId` zones), and articulated procedural limb animation.
- **Vehicles (`PlayerVehicle.tsx`, `vehicleCatalog.ts`, `vehicleMath.ts`, `VehicleMesh.tsx`):** 4 distinct vehicle types (`cruiser` Delhi Cruiser, `sedan` City Sedan, `auto` Auto-Rickshaw, `bus` DTC City Bus) with differentiated `halfExtents`, `maxForwardSpeed`, `maxReverseSpeed`, `accel`, `turnFactor`, and chase camera framing. Players can enter (`E`) any nearby parked or AI traffic vehicle, drive, handbrake (`Space`), honk (`H`), reset (`R`), and exit (`E`) back onto the street. Headlights and a `spotLight` activate in `dusk` and `night` modes.
- **Traffic (`TrafficSystem.tsx`):** 7 parked vehicles + 16 AI vehicles on waypoint loops (roundabout, outer ring, cross avenues, Kartavya shuttle, Noida bridge, mall shuttle, Red Fort). AI vehicles yield to traffic signals, player/player vehicle, and vehicles ahead.
- **Pedestrians & Market Crowds (`PedestrianSystem.tsx`, `MarketCrowdSystem.tsx`):** 14 pedestrians (Kartavya Path promenade + India Gate plaza) + 38 animated shoppers (24 Chandni Chowk, 14 Janpath) + 13 animated stall vendors. Shoppers yield briefly when blocked by the player and speed up when the vehicle horn is active nearby.

### Missions, HUD & Audio
- **Missions (`missionDefs.ts`, `MissionManager.tsx`):** 8 Zod-validated missions spanning all districts. Auto-starts the first mission on load; `M` starts the next incomplete mission when idle. Renders rotating ground ring + vertical guide beacon at target coordinates.
- **HUD & Minimap (`HUD.tsx`, `Minimap.tsx`):** Displays time of day, active district, mission objective & countdown, wallet (`₹`), XP, discovered areas (`X/10`), FPS, mute toggle (`U`), mode badge, center interaction/pointer-lock hints, dynamic 2D `<canvas>` minimap with player arrow, vehicle blips, and mission marker, context-sensitive controls bar, Car FM radio card, speedometer (`KM/H`, `BRAKE`, `HONK`), and pause modal (`Esc`).
- **Audio (`AudioController.tsx`, `AudioManager.ts`, `musicTracks.ts`):** Uses 3 bundled CC-BY 4.0 MP3 files in `frontend/public/assets/audio/` (`dhaka.mp3` 9.5 MB, `jalandhar.mp3` 7.6 MB, `naraina.mp3` 6.5 MB — 24 MB total) with Web Audio API fallback synth, per-vehicle multi-tone horn oscillators, ignition chime, and mission complete chime.

---

## 5. Build, Test & Runtime Verification Results

### Commands Executed (2026-12-17)

1. **Unit tests:** `docker compose run --rm frontend npm test`
   - **Result:** Passed (`6` test files, `21` tests passed, duration `720ms` under Vitest `v2.1.9`).
   - Test coverage is currently unit tests on pure math/data modules (`movementMath.test.ts`, `vehicleMath.test.ts`, `vehicleCatalog.test.ts`, `musicTracks.test.ts`, `obstacleGuard.test.ts`, `missionDefs.test.ts`). No React component, Rapier integration, or browser E2E tests exist yet.

2. **Typecheck & production build:** `docker compose run --rm frontend npm run build`
   - **Result:** Passed (`tsc --noEmit && vite build`, `711` modules transformed, built in `6.25s`).
   - **Build output (`frontend/dist/`):**
     - `index.html`: `0.43 kB`
     - `assets/index-Be2A_Fg3.css`: `4.34 kB` (gzip `1.34 kB`)
     - `assets/index-bOoizgbi.js`: `3,311.19 kB` (gzip `1,110.84 kB`) — Vite warns about chunk size `> 500 kB` (Three.js + Rapier WASM + R3F bundled in one chunk).
     - `assets/audio/{dhaka,jalandhar,naraina}.mp3`: `24 MB` total copied from `public/assets/audio/`.

3. **Static hosting & headless browser verification:**
   - Served `frontend/dist/` via `python3 -m http.server 4175 --directory frontend/dist`.
   - Verified HTTP `200` for `/`, `/assets/audio/naraina.mp3`, `/assets/audio/jalandhar.mp3`, and `/assets/audio/dhaka.mp3`.
   - Loaded `http://127.0.0.1:4175/` in headless `chromium` with ANGLE SwiftShader WebGL (`--dump-dom`).
   - **Result:** Exit code `0`; Three.js r169 `<canvas>` initialized and React HUD rendered (`DELHIVERSE • GOLDEN HOUR [T]`, `Kartavya Path — Central Delhi`, `MISSION • INDIA GATE TOUR`) with **zero JS runtime errors** and **zero failed network requests**.

---

## 6. Runtime Network & Backend Dependency Check

- **Network calls found in source (`frontend/src/`):**
  - `AudioManager.ts:83`: `fetch(t.audioUrl)` warms browser cache for `/assets/audio/*.mp3` on first user gesture.
  - `AudioManager.ts:212`: `HTMLAudioElement.src` loads `/assets/audio/*.mp3`.
- **External APIs / CDNs / Fonts:** None. `index.html` and `styles.css` reference no external stylesheets, fonts, or scripts.
- **Static deployability:** The built `frontend/dist/` directory is completely self-contained and runs with any static HTTP server (no backend required). Note that `vite.config.ts` uses the default `base: '/'` and `musicTracks.ts` uses leading-slash `/assets/audio/...` paths, so subpath hosting (e.g., GitHub Pages `/Delhiverse/`) will need `base` + `import.meta.env.BASE_URL` alignment in Phase 10.

---

## 7. Identified Bugs, Risks & Technical Debt (Observed in Audit)

1. **Scattered keyboard listeners & pause leaks (Phase 1 priority):**
   - Listeners are spread across `GameCanvas.tsx` (`Escape`), `GameEngine.tsx` (`KeyT`), `AudioController.tsx` (`KeyU`, `KeyN`, `KeyH`), `MissionManager.tsx` (`KeyM`), plus two separate `InputManager` instances (`PlayerController.tsx` and `PlayerVehicle.tsx`).
   - `KeyT` (`GameEngine.tsx`) and `KeyU` / `KeyN` (`AudioController.tsx`) do **not** check `!isPaused`, so time-of-day, mute, and radio track still trigger while paused.
   - Browser `Escape` behavior while pointer-locked can release pointer lock without consistently toggling pause on the first press in all browsers, and HUD buttons (`Resume`, `MUSIC ON [U]`, `Next Track [N]`) can retain focus so `Space` activates both a button and jump/handbrake.
   - `PlayerController`'s `InputManager` remains attached while driving, and `PlayerVehicle` mounts a second `InputManager` dynamically.

2. **Vehicle exit & reset edge cases (Phase 1 priority):**
   - `ActiveVehicleBody` in `PlayerVehicle.tsx` checks left-side exit clearance via `world.castRay(leftRay, 1.5, true)`, but if blocked, falls back to the right side (`+sideOffset`) **without** raycasting the right side—risking exiting inside walls/barriers when parked in tight spaces.
   - `KeyR` vehicle reset (`PlayerVehicle.tsx:102-106`) only sets `y = 1.0` at the current `(x, z)` without checking obstacle overlap or safe road recovery.
   - Camera yaw/pitch/distance state resets when entering/exiting vehicles because `ActiveVehicleBody` unmounts on exit and `PlayerController` snaps `cameraYawRef.current = worldRuntime.player.yaw`.

3. **Mission logic discrepancies (Phase 1 / Phase 6):**
   - `MissionManager.tsx:66` passes hardcoded radius `10` to `isWithinCheckpoint(...)` instead of `activeMission.radius` (which varies from `10` to `13` in `missionDefs.ts`; `ActiveMissionState` in `gameStore.ts` omits `radius`).
   - Mission countdown uses wall-clock `Date.now() - activeMission.startedAtMs`, so pausing the game does **not** pause timed missions (`MissionManager.tsx:54`, `HUD.tsx:60`).
   - `completeActiveMission()` awards `rewardRupees` and `rewardXp` even when repeating an already-completed mission (`alreadyDone` only guards `completedMissionIds`).

4. **Local persistence & host dev environment:**
   - No `localStorage` or `IndexedDB` persistence exists; progress, wallet, XP, time of day, and mute state reset on page reload.
   - Host `frontend/node_modules/` is an empty `root`-owned directory created by Docker volume mounting, so running `npm` directly on Linux host fails unless using `docker compose` or fixing local `node_modules`.
   - `frontend/dist/` bundle size (`3.3 MB` JS + `24 MB` MP3s) and lack of distance culling on 51 NPCs + 16 AI vehicles should be profiled in Phase 9 before major map expansion.

---

## 8. Smallest Recommended Phase 1 Task

Begin **Phase 1 — Core gameplay stability** with a tightly scoped, non-breaking stabilization pass:
1. Centralize or gate keyboard/focus handling so `isPaused` reliably pauses all gameplay hotkeys (`T`, `N`, `M`, `H`, movement, driving), blur/focus-loss clears held keys across active input managers, and HUD button focus doesn't hijack `Space`.
2. Make `Esc` / pointer-lock release transitions consistent with the pause modal, and smooth vehicle enter/exit camera + safe right-side exit raycast fallback.
