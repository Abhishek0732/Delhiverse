# DelhiVerse — Implementation Roadmap Status

**Source Roadmaps:** `DELHIVERSE_FRONTEND_ONLY_ROADMAP.md` & `DELHIVERSE_CROSS_PLATFORM_ROADMAP.md`  
**Constraint:** Frontend-only single-player browser game. No backend server, database, accounts, or multiplayer.

---

## Phase Progress

| Phase | Name | Status | Notes |
|---|---|---|---|
| 0 | Repository audit and frontend-only baseline | **Complete** | Codebase audited, tests (`21/21`) and build verified via Docker, headless Chromium render verified, `docs/PROJECT_AUDIT.md` & `docs/ARCHITECTURE.md` created. |
| 1 | Core gameplay stability | **Complete** | Centralized `InputManager`, pause/focus/editable-element gating, `Esc` + pointer-lock alignment, continuous vehicle enter/exit camera, 4-direction safe vehicle exit probes, vehicle/player ground-fall recovery, exponential frame-rate-independent damping, `activeMission.radius` + pause-aware mission timers, `F3` debug HUD, WebGL error boundary, and 29/29 unit tests passing. |
| 2 | UI, HUD and menus | **Complete** | Main Menu (New Game, gated Continue, Controls, Settings, About), Pause Menu (Resume, Restart Mission, Settings, Controls, Return to Main Menu with unsaved progress confirmation), real Settings persisted in `localStorage` (master/music volume, mouse/camera sensitivity, Low/Medium/High graphics, render scale DPR), top-center cardinal compass, vehicle name in speedometer, responsive desktop HUD, and 32/32 unit tests passing. |
| 3 | World architecture and Delhi map | **Complete** | Extracted world roads, buildings, signals, bounds, and props into `worldData.ts`; added shared-geometry `WorldProps.tsx` (trees, lamps, Kartavya Path curbs & benches) and Secretariat North/South Block wings; built road-graph shortest-path guidance (`roadGraph.ts`) synced 1:1 with `Minimap.tsx`; added distance-based outer-district streaming (`worldStreaming.ts`), world boundary clamping, `docs/ASSETS.md`, and 37/37 unit tests passing. |
| 4 | Vehicle handling and garage | **Complete** | Tuned distinct handling profiles (`brakeForce`, `drag`, `steerResponse`, `maxSteer`, `accel`, `turnFactor`, `maxForwardSpeed`) for Cruiser, Sedan, Auto, and DTC Bus; added automatic gear indicator (`P/R/N/1-5`), brake lights, turn indicators, speed-responsive Web Audio engine hum, `C` 1st/3rd-person camera toggle, `R` reset HUD feedback, Vehicle Garage modal with live 3D `VehicleMesh` turntable preview, paint swatches, and 40/40 unit tests passing. |
| 5 | Traffic and pedestrians | **Complete** | Extracted AI traffic (`trafficSimulation.ts`) and pedestrian crossing simulation (`pedestrianSimulation.ts`) with signal obedience, gradual safe-following braking, >5.5s non-signal deadlock recovery, signal-aware Rafi Marg zebra crossings (replacing pedestrian teleportation), distance-based mesh/physics culling, shared `MarketCrowdSystem` geometries, Low/Medium/High Traffic & Crowd Density setting, and 48/48 unit tests passing. |
| 6 | Missions and local progression | **Complete** | Upgraded mission framework with 5 data-driven types (`landmark-visit`, `passenger-drop`, `city-delivery`, `checkpoint-drive`, `free-exploration`), multi-checkpoint sequences & stop-inside-zone conditions, mission cancel & Missions selector panel, one-time mission/district reward grants, best completion times, milestone XP unlocks for Garage vehicles/paint colors, and 48/48 unit tests passing. |
| 7 | Atmosphere, weather and audio | **Complete** | Added smooth exponential day/dusk/night lighting & fog transitions (`atmosphereMath.ts`), `V` weather cycle (`clear`, `haze`, `rain`) with scalable rain particles (`weatherEffects`: `off`/`reduced`/`full`), wet-road shading, Kartavya Path roadside kiosks (`PROMENADE_KIOSKS`), separate `sfxVolume` bus, controlled non-stacking city/traffic/rain ambience, and 51/51 unit tests passing. |
| 8 | Cross-platform & mobile/tablet touch controls | **Implemented (Pending Real-Device QA)** | Added capability detection (`deviceCapabilities.ts`), analog `moveX`/`moveY` + touch actions in `InputManager.ts` and `movementMath.ts`, multi-touch `TouchControls.tsx` (virtual joystick, drag look + pinch zoom, context-aware walking/driving buttons including `FM` & `Mute`, `onLostPointerCapture` & `blur` safety), safe-area/responsive HUD & menus (`viewport-fit=cover`, portrait rotate hint, touch settings), background auto-pause, and unit tests + headless Chromium checks. Physical Android/iOS touch testing pending. |
| 9 | Local save system and settings | **Complete** | Versioned `IndexedDB` + `LocalStorage` save slot persistence (`saveStorage.ts`, schema v1), `Continue Saved Game` & confirmed `New Game` reset, Pause Menu `Save Game`, JSON backup export/import, checkpoint autosave on district discovery & mission completion, and 58/58 unit tests passing. |
| 10 | Performance, accessibility and QA | **In Progress (Pending Real-Device QA)** | Device-adaptive default presets (`getDeviceAdaptiveDefaultSettings`), mobile DPR cap (`<=1.65`), lazy audio streaming (`preload="metadata"`), Main-Menu AI gating, unused React Query wrapper removed, `F3` draw-call & triangle profiler, Vite vendor chunk splitting, `:focus-visible` keyboard accessibility, `docs/QA_REPORT.md`, 59/59 unit tests + headless Chromium E2E checks. Physical iOS Safari / Android Chrome validation pending. |
| 11 | Static deployment and repository polish | **Complete (CI Workflow Local)** | Configured relative Vite `base` (`VITE_BASE_PATH || './'`) and `resolvePublicAsset()` audio URLs for subpath static hosts, added issue/PR templates, `LICENSE` (MIT + CC-BY 4.0 audio notice), and polished `README.md`. `.github/workflows/frontend-ci.yml` is created locally (requires `workflow` PAT scope to push). |

---

## DelhiVerse 2.0 — Realistic Gameplay & Immersion Progress (`DELHIVERSE_REALISTIC_GAMEPLAY_ROADMAP.md`)

| Phase | Name | Status | Notes |
|---|---|---|---|
| 0 | Repository and gameplay audit | **Complete** | Inventoried player, vehicle, camera, traffic, NPC, audio, weather, mission, save, and input systems; prioritized realism gaps before coding. |
| 1 | Core gameplay feel | **Complete** | Added `stepHorizontalVelocity` player inertia & reduced air control, landing dip, Rapier camera collision raycasts (`computeSafeCameraDistance`), driving speed look-ahead/pull-back, high-speed steering damping, and collision jolt + SFX (`61/61` tests). |
| 2 | Distinct and convincing vehicles | **Complete** | Added per-vehicle `wheelRadius` & `rollFactor`, `useFrame` wheel spin + front steering in `VehicleMesh`, reverse lights (`gear === 'R'`), gear-shift cues, and speed/brake/steer-responsive tire sound. |
| 3 | Believable Delhi traffic | **Complete** | Added corner-angle speed reduction, nearby player horn clearance nudge, distance-adaptive AI stepping (`AI_NEAR_SIM_RADIUS`), and spinning wheels on AI traffic (`62/62` tests). |
| 4 | Pedestrians and district activity | **Complete** | Added pedestrian horn speed-up (`computePedestrianHornSpeedMultiplier`), plaza & driven-vehicle yielding, Metro/Red Fort/Noida district NPCs, and distance-adaptive stepping (`63/63` tests). |
| 5 | Visual atmosphere and environment | **Complete** | Added shared-geometry `BUS_STOP_SHELTERS` (`BusStopShelterRow`) along Kartavya Path, India Gate, Metro Gate, Red Fort, and Noida Sector 18. |
| 6 | Spatial audio and city ambience | **Complete** | Added stride-synced footsteps (`playFootstep`), `StereoPannerNode` distance-attenuated traffic pass-by ambience, and district-responsive city ambience. |
| 7 | Missions and meaningful interactions | **Complete** | Added 2 new missions (`dtc-bus-route` 4-stop bus line & `auto-chandni-shuttle`, 10 total) and visible waiting passenger NPCs at `passenger-drop` pickup zones. |
| 8 | UI, polish, optimization and release validation | **Implemented (Pending Real-Device QA)** | Verified `66/66` unit tests, `tsc --noEmit`, `vite build`, and headless Chromium desktop/mobile E2E checks. Physical Android Chrome & iOS Safari device testing remains pending. |

---

## DelhiVerse 2.1 — Realistic World & Vehicle Experience

| Step | Name | Status | Notes |
|---|---|---|---|
| 1 | Lateral tire grip, handbrake slide & suspension | **Complete** | Per-vehicle `lateralGrip`, lateral slip + handbrake drift in `stepArcadeVehicle()`, suspension ripple, and slip-coupled tire audio (`64/64` tests). |
| 2 | Road marking instancing | **Complete** | `InstancedRoadMarkings` collapses ~106 centerline dash & zebra stripe meshes into 2 `InstancedMesh` draw calls. |
| 3 | Traffic dimension clearance & overtake weave | **Complete** | `getVehicleClearanceGap()` using `VEHICLE_SPECS` bumper dimensions + smooth lateral overtake weave on deadlock recovery (`65/65` tests). |
| 4 | Pedestrian separation & NPC tracking | **Complete** | `computePedestrianSideStep()` sidewalk separation + waiting pickup passenger orientation (`66/66` tests). |
| 5 | Browser E2E & QA documentation | **Complete (Pending Real-Device QA)** | Verified `66/66` unit tests, `tsc --noEmit`, `vite build`, and headless Chromium E2E (`1280x720`, `390x844`, `844x390`); physical Android/iOS testing remains pending. |

---

## DelhiVerse 3.0 — Visual Realism & Rendering Upgrade (Milestones 0–7)

| Milestone | Name | Status | Notes |
|---|---|---|---|
| 0 | Repository audit & visual baseline | **Complete** | Audited codebase/Docker pipeline, captured desktop & mobile baseline screenshots (`901–997` draw calls), defined file ownership & performance budgets. |
| 1 | Rendering foundation & asset pipeline | **Complete** | Added `assetCatalog.ts`, context-isolated `assetLoader.ts`, local Draco/Basis WASM decoders, Poly Haven CC0 HDRIs & WebP PBR maps, `pbrMaterials.ts`, `qualityPresets.ts`, `lodHelpers.ts`, WebGL context recovery, and gantry sign clipping fix. |
| 2 | Central Delhi vertical slice | **Complete** | Upgraded `KartavyaPathWorld`, `IndiaGateLandmark`, `CentralDelhiBuildings`, and `WorldProps` with PBR asphalt/sandstone/grass/bark, colonnades, chajjas, Amar Jawan Jyoti cenotaph, instanced trees/lamps/pools/benches/poles/wires, and bundled GLB street props (`1:1` Rapier colliders preserved). |
| 3 | Vehicles & characters realism | **Complete** | Multi-part PBR metallic/glass/rubber detailing for Cruiser, Sedan, Auto-Rickshaw, DTC Bus, and `HumanCharacter` (plus Garage turntable PBR & isolated WebGL IBL). |
| 4 | Environment, lighting & weather | **Complete** | PMREM HDRI + hemisphere bounce + fill lighting, runtime shadow-map resizing, wet-road specular reflections, velocity-stretched rain streaks, Delhi haze/dust motes, and recessed canal water depth. |
| 5 | Living city & outer districts | **Complete** | Rolled out PBR & instanced props across Red Fort, Delhi Mall, Chandni Chowk Markets, Metro Station, and Yamuna/Noida Bridge; converted `MarketCrowdSystem` to 6 `InstancedMesh` batches (`~304` -> 6 draw calls). |
| 6 | Performance & streaming optimization | **Complete** | Quality-preset LOD distance bias, district streaming hysteresis (`worldStreaming.ts`), dynamic AI/pedestrian/tree density caps, enforcing `<= 350` desktop (`262`), `<= 200` mobile medium (`199`), and `<= 130` mobile low (`129`) draw calls. |
| 7 | Independent QA & final integration | **Complete** | Verified full Docker test suite, `tsc --noEmit` + `vite build`, Playwright WebGL desktop/mobile before-and-after captures with 0 errors, asset license compliance (`docs/ASSETS.md`), and `docs/QA_REPORT.md`. |

---

## Phase 0 Findings Relevant to Upcoming Phases

- **Unused placeholders/dependencies identified (not deleted in Phase 0):**
  - `backend/` and `tools/` contain only `.gitkeep`.
  - `@tanstack/react-query` is installed and mounted in `frontend/src/app/App.tsx` with zero queries.
- **Recommended First Phase 1 Step:**
  - Centralize keyboard/input gating around `isPaused` and focused UI elements, fix `Esc` pointer-lock/pause interaction, and add right-side exit raycast safety + `activeMission.radius` / pause-aware mission timer fixes.
