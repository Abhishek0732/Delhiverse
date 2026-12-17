# DelhiVerse — Architecture (Frontend-Only Baseline)

**Scope:** Verified runtime architecture as of Phase 0 audit, plus target client-side persistence design for upcoming phases.

---

## 1. Architectural Principles

- **Client-side only:** All rendering, physics, AI traffic, pedestrian simulation, missions, audio, and UI execute inside the browser.
- **No application backend:** There is no API server, database server, user authentication, multiplayer, or cloud sync in scope for initial release.
- **Static distribution:** `npm run build` compiles TypeScript and bundles static assets into `frontend/dist/`, playable from any static web server.

---

## 2. Current Runtime Architecture

```text
Browser (Static Bundle from frontend/dist/)
└── src/main.tsx
    └── src/app/App.tsx (QueryClientProvider [currently unused] + app-shell)
        ├── AudioController (src/game/audio/AudioController.tsx)
        │   └── DelhiAudioManager (AudioManager.ts)
        │       ├── HTMLAudioElement -> /assets/audio/{dhaka,jalandhar,naraina}.mp3
        │       └── Web Audio API -> Synth fallback, vehicle horns, chimes
        ├── GameCanvas (src/components/GameCanvas/GameCanvas.tsx)
        │   ├── Pointer lock & Escape pause listener
        │   └── @react-three/fiber <Canvas> (shadows, ACESFilmic, dpr [1, 2])
        │       └── GameEngine (src/game/engine/GameEngine.tsx)
        │           ├── DelhiEnvironment (Sky, Environment/Lightformers, Fog, Sun)
        │           └── PhysicsWorld (@react-three/rapier, gravity -22, step 1/60)
        │               ├── KartavyaPathWorld + District Views
        │               │   ├── IndiaGateLandmark
        │               │   ├── RedFortView
        │               │   ├── CentralDelhiBuildings (also steps traffic signal clock)
        │               │   ├── DelhiMallView
        │               │   ├── DelhiMarketsView
        │               │   ├── MetroStationView (animated trains)
        │               │   └── YamunaNoidaView
        │               ├── PlayerController (Rapier Capsule + InputManager + Chase Cam)
        │               ├── PlayerVehicle (Mounted when mode === 'driving')
        │               ├── TrafficSystem (Parked + AI waypoint vehicles)
        │               ├── PedestrianSystem (Promenade & plaza walkers)
        │               ├── MarketCrowdSystem (Bazaar shoppers & vendors)
        │               └── MissionManager (Beacon mesh + checkpoint & timer checks)
        └── HUD (src/components/HUD/HUD.tsx)
            ├── Status cards (District, Mission, Wallet/XP/FPS, Radio, Speedometer)
            ├── Minimap (src/components/Map/Minimap.tsx, 2D canvas RAF loop)
            └── Pause modal
```

---

## 3. State Management Split

DelhiVerse uses a deliberate two-tier state model to keep `useFrame` (60 FPS) free of React re-render overhead:

1. **UI / Reactive State — Zustand (`src/stores/gameStore.ts`):**
   - Stores low-frequency UI and game-state fields: `isPaused`, `isPointerLocked`, `mode` (`'on-foot' | 'driving'`), `activeVehicleLabel`, `timeOfDay`, `currentDistrict`, `districtLabel`, `interactionPrompt`, `fps` (throttled every 0.5s), `isSprinting`, `isMuted`, `isAudioBlocked`, `radioTrackIndex`, `speedKmh` & `handbrakeActive` (throttled every ~80ms), `isHonking`, `wallet`, `xp`, `discoveredLocations`, `activeMission`, `completedMissionIds`, `missionBanner`.
2. **High-Frequency Simulation State — Mutable Singleton (`src/game/systems/worldRuntime.ts`):**
   - Updated directly inside R3F `useFrame` callbacks without triggering React renders:
     - `player` & `vehicle` transforms (`x, y, z, yaw`)
     - `vehicleSpeedMs`, `isVehicleOccupied`, `activeVehicleId`, `activeVehicleKind`, `activeVehiclePaintColor`
     - `vehicles` pool (`WorldVehicleRecord[]`) shared between `TrafficSystem`, `PlayerController` (entry), and `PlayerVehicle` (exit)
     - `trafficBlips` (read by `Minimap` in its `requestAnimationFrame` canvas draw loop)
     - `signalPhase` & `signalClock` (updated in `CentralDelhiBuildings`, read in `TrafficSystem`)
     - `hornActive` (updated in `AudioController`, read in `MarketCrowdSystem`)

---

## 4. Physics & Collision Model

- **Engine:** Rapier3D via `@react-three/rapier` (`PhysicsWorld.tsx`), paused automatically when `useGameStore.isPaused === true`.
- **Static World Colliders:** Fixed `RigidBody` cuboids and cylinders for the NCR ground plane, India Gate piers/plinth/bollards/Chhatri, Red Fort portals/towers, building blocks, mall/metro structures, bridge barriers, tree trunks, streetlamp poles, and gantry poles.
- **Player & Active Vehicle:** Dynamic Rapier bodies (`enabledRotations={[false, false, false]}`) driven via `setLinvel`, combined with multi-ray forward sweeps (`world.castRayAndGetNormal`) and `resolveObstacleVelocity` (`obstacleGuard.ts`) for head-on stopping vs. glancing wall slides.
- **Traffic & NPCs:** `kinematicPosition` Rapier bodies updated via `setNextKinematicTranslation` / `setNextKinematicRotation`.

---

## 5. Assets & Procedural Generation

- **Textures:** Generated client-side on `<canvas>` in `proceduralTextures.ts` (asphalt, red/buff/cream sandstone, grass, glass curtain walls, water bump, highway gantry signs, market shop signs) and cached in an in-memory `Map`.
- **3D Geometry:** Composed from Three.js primitives and `ExtrudeGeometry` profiles (`VehicleMesh.tsx`, `IndiaGateLandmark.tsx`, `RedFortView.tsx`, `HumanCharacter.tsx`). No external `.glb`/`.gltf` model files are fetched.
- **Audio:** 3 CC-BY 4.0 MP3 tracks bundled locally in `frontend/public/assets/audio/` (`dhaka.mp3`, `jalandhar.mp3`, `naraina.mp3`), served statically at `/assets/audio/*.mp3`, with Web Audio synthesis fallback if MP3 playback fails.

---

## 6. Local Persistence Approach (Target for Phase 8)

Currently, **no browser storage is implemented** (all state resets on refresh). When Phase 8 is implemented, persistence will remain strictly local in the browser:

- **`localStorage`** — Lightweight user preferences loaded synchronously at startup:
  - Audio volumes (master, music, effects) and mute toggle
  - Mouse/camera sensitivity
  - Graphics / reduced-effects preferences
- **`IndexedDB`** — Structured, schema-versioned save slots (`saveVersion`, `savedAt`):
  - Player transform (`x, y, z, yaw`) and active vehicle/unlocked garage items
  - `wallet`, `xp`, `discoveredLocations`, `completedMissionIds`, and mission best results
  - Validated on load with Zod (already in dependencies) with safe fallback/recovery on corrupt or outdated schemas and explicit user confirmation for New Game resets.

---

## 7. Build & Development Workflow

- **Docker Compose (`docker-compose.yml`):** Starts only the `frontend` Vite container (`http://localhost:5175`). No backend service exists.
- **Production static build:** `npm run build` (`tsc --noEmit && vite build`) outputs a self-contained static site to `frontend/dist/`.
