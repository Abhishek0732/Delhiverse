# DelhiVerse — Architecture (Frontend-Only Visual Realism & Simulation)

**Scope:** Verified runtime architecture following the Milestone 0–7 visual realism, PBR rendering, asset pipeline, and performance optimization upgrade.

---

## 1. Architectural Principles

- **Client-side only:** All rendering, physics, AI traffic, pedestrian simulation, missions, audio, and UI execute inside the browser.
- **No application backend:** There is no API server, database server, user authentication, multiplayer, or cloud sync.
- **Static distribution:** `npm run build` compiles TypeScript and bundles static assets (plus bundled GLB/WebP/HDRI/WASM assets under `public/assets/`) into `frontend/dist/`, playable from any static web server or subpath (`VITE_BASE_PATH || './'`).

---

## 2. Current Runtime Architecture

```text
Browser (Static Bundle from frontend/dist/)
└── src/main.tsx
    └── src/app/App.tsx (app-shell, error/loading overlays, UI menus)
        ├── AudioController (src/game/audio/AudioController.tsx)
        │   └── DelhiAudioManager (AudioManager.ts)
        │       └── Web Audio API -> Engine RPM, horn [H], tire slip, footsteps, rain/city/spatial traffic ambience, UI chimes (mute [U]; MP3/radio removed)
        ├── GameCanvas (src/components/GameCanvas/GameCanvas.tsx)
        │   ├── ViewportResizeSync + resolveQualityPreset (DPR cap <=1.65 mobile / <=2.0 desktop)
        │   ├── WebGL context-loss / context-restored recovery & CanvasErrorBoundary
        │   ├── Pointer lock & Escape pause listener
        │   └── @react-three/fiber <Canvas> (shadows, ACESFilmicToneMapping)
        │       └── GameEngine (src/game/engine/GameEngine.tsx)
        │           ├── DelhiEnvironment (Sky, conditional PMREM HDRI IBL / Lightformer fallback, Fog, Sun, velocity-stretched Rain & Delhi Dust)
        │           └── PhysicsWorld (@react-three/rapier, gravity -22, step 1/60)
        │               ├── KartavyaPathWorld + Distance-Streamed District Views (worldStreaming.ts)
        │               │   ├── IndiaGateLandmark (stepped plinths, Amar Jawan Jyoti, chhatri, colliders)
        │               │   ├── CentralDelhiBuildings (colonnades, chajjas, night lit windows)
        │               │   ├── WorldProps (instanced trees, streetlamps + ground pools, benches, bus stops, electric poles & wires)
        │               │   ├── RedFortView, DelhiMallView, DelhiMarketsView, MetroStationView, YamunaNoidaView
        │               ├── PlayerController (Rapier Capsule + InputManager + Chase Cam)
        │               ├── PlayerVehicle (Mounted when mode === 'driving')
        │               ├── TrafficSystem (Parked + AI waypoint vehicles, quality-preset capped)
        │               ├── PedestrianSystem (Promenade, plaza & crossing walkers, quality-preset capped)
        │               ├── MarketCrowdSystem (InstancedMesh bazaar shoppers & vendors)
        │               └── MissionManager (Beacon mesh + checkpoint & timer checks)
        └── HUD (src/components/HUD/HUD.tsx)
            ├── Status cards (District, Mission, Wallet/XP/FPS, Audio, Speedometer)
            ├── Minimap (src/components/Map/Minimap.tsx, 2D canvas RAF loop)
            └── Pause / Garage (isolated WebGL context) / World Map / Settings modals
```

---

## 3. State Management Split

DelhiVerse uses a deliberate two-tier state model to keep `useFrame` (60 FPS) free of React re-render overhead:

1. **UI / Reactive State — Zustand (`src/stores/gameStore.ts`):**
   - Stores low-frequency UI and game-state fields: `screen`, `menuSubpanel`, `settings`, `isPaused`, `isPointerLocked`, `mode` (`'on-foot' | 'driving'`), `activeVehicleLabel`, `timeOfDay`, `weather`, `currentDistrict`, `districtLabel`, `interactionPrompt`, `fps` (throttled every 0.5s), `isSprinting`, `speedKmh` & `handbrakeActive` (throttled every ~80ms), `isHonking`, `wallet`, `xp`, `discoveredLocations`, `activeMission`, `completedMissionIds`, `missionBanner`.
2. **High-Frequency Simulation State — Mutable Singleton (`src/game/systems/worldRuntime.ts`):**
   - Updated directly inside R3F `useFrame` callbacks without triggering React renders:
     - `player` & `vehicle` transforms (`x, y, z, yaw`)
     - `vehicleSpeedMs`, `isVehicleOccupied`, `activeVehicleId`, `activeVehicleKind`, `activeVehiclePaintColor`
     - `vehicles` pool (`WorldVehicleRecord[]`) shared between `TrafficSystem`, `PlayerController` (entry), and `PlayerVehicle` (exit)
     - `trafficBlips` (read by `Minimap` in its `requestAnimationFrame` canvas draw loop)
     - `signalPhase` & `signalClock` (updated in `CentralDelhiBuildings`, read in `TrafficSystem`)
     - `hornActive` (updated in `GameEngine`/`AudioController`/`gameStore`, read in `TrafficSystem`, `PedestrianSystem`, and `MarketCrowdSystem`)

---

## 4. Physics & Collision Model

- **Engine:** Rapier3D via `@react-three/rapier` (`PhysicsWorld.tsx`), paused automatically when `useGameStore.isPaused === true`.
- **Static World Colliders:** Fixed `RigidBody` cuboids and cylinders for the NCR ground plane, India Gate piers/plinth/bollards/Chhatri, Red Fort portals/towers, building blocks, mall/metro structures, bridge barriers, tree trunks, streetlamp poles, and gantry poles.
- **Player & Active Vehicle:** Dynamic Rapier bodies (`enabledRotations={[false, false, false]}`) driven via `setLinvel`, combined with multi-ray forward sweeps (`world.castRayAndGetNormal`) and `resolveObstacleVelocity` (`obstacleGuard.ts`) for head-on stopping vs. glancing wall slides.
- **Traffic & NPCs:** `kinematicPosition` Rapier bodies updated via `setNextKinematicTranslation` / `setNextKinematicRotation`.

---

## 5. Assets, PBR Materials & Procedural Generation

- **Asset Catalog & Context-Isolated Loader (`src/game/assets/assetCatalog.ts`, `assetLoader.ts`, `lodHelpers.ts`):**
  - Resolves all paths via `import.meta.env.BASE_URL` and `document.baseURI` for subpath safety.
  - Caches GPU-bound `THREE.Texture`, PMREM `WebGLRenderTarget`, `KTX2Loader`, `DRACOLoader`, and `PMREMGenerator` instances per `THREE.WebGLRenderer` via `WeakMap` so `GameCanvas` and `GarageModal` never share WebGL context objects.
- **Bundled External Assets (`frontend/public/assets/` — CC0-1.0 / MIT, documented in `docs/ASSETS.md`):**
  - **HDRIs (`hdri/`):** 1k equirectangular HDRIs for Golden Hour, Dusk, and Night (`golden-delhi-1k.hdr`, `dusk-delhi-1k.hdr`, `night-delhi-1k.hdr`).
  - **PBR WebP Texture Sets (`textures/`):** Tiered `albedo.webp` (1024) / `albedo-512.webp` (512) plus `normal`, `roughness`, `ao`, and `metalness` maps (`asphalt`, `sandstone-buff`, `sandstone-red`, `concrete`, `bark`, `grass`, `metal-plate`, `metal-painted`, `rubber-tire`, `fabric-weave`, `marble-white`).
  - **GLB Prop Models (`models/`):** `clay-planter.glb`, `diya-lantern.glb`, `manhole-cover.glb`, `road-barrier.glb`.
  - **Local Decoders (`decoders/`):** `three@0.169.0` Draco and Basis/KTX2 WASM decoders (zero runtime CDN fetches).
- **Procedural Fallbacks & Signboards (`src/game/environment/proceduralTextures.ts`, `pbrMaterials.ts`):**
  - `pbrMaterials.ts` provides context-scoped `MeshStandardMaterial`/`MeshPhysicalMaterial` instances initialized immediately with procedural fallback maps and upgraded smoothly when bundled WebP PBR maps resolve.
  - `proceduralTextures.ts` generates dynamic road gantry signs, market shop signs, water bump maps, and night streetlamp ground pools in memory.
- **Audio (`src/game/audio/AudioManager.ts`):** Pure Web Audio API synthesis (engine RPM, vehicle horns, tire slip, footsteps, rain/city/spatial traffic ambience, UI chimes; mute `U`). No external MP3 tracks are bundled or fetched.

---

## 6. Local Persistence Approach (Implemented)

Persistence remains strictly local in the browser:

- **`localStorage` (`src/game/systems/settingsStorage.ts`):** Synchronous user preferences validated with Zod (`GameSettingsSchema`), including `graphicsQuality` (`low`/`medium`/`high`), `renderScale`, `trafficDensity`, `weatherEffects`, audio volumes (`masterVolume`, `sfxVolume`, `isMuted`), and mouse/touch sensitivity.
- **`IndexedDB` (`src/game/storage/saveStorage.ts`):** Schema-versioned save slots (`saveVersion`, `savedAt`) storing player transform, active/unlocked garage vehicles and paint colors, `wallet`, `xp`, `discoveredLocations`, `completedMissionIds`, and best mission times, with JSON backup export/import and safe recovery on corrupt schemas.

---

## 7. Build & Development Workflow

- **Docker Compose (`docker-compose.yml`):** Starts only the `frontend` Vite container (`http://localhost:5175`). No backend service exists.
- **Production static build:** `npm run build` (`tsc --noEmit && vite build`) outputs a self-contained static site to `frontend/dist/`.
