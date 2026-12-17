# DelhiVerse — Asset Pipeline & Conventions

**Scope:** Asset directories, naming conventions, procedural texture budgets, geometry/material reuse, placeholder policy, and third-party license tracking.

---

## 1. Directory Structure & Naming Conventions

```text
frontend/
├── public/
│   └── assets/
│       ├── audio/          # Bundled static MP3/OGG tracks (lowercase kebab-case.mp3)
│       ├── models/         # Future GLB/GLTF 3D models (lowercase kebab-case.glb)
│       └── textures/       # Future compressed textures (lowercase kebab-case_{albedo,normal}.webp)
└── src/
    └── game/
        ├── environment/    # Procedural CanvasTexture generators & cache
        ├── world/          # World config (worldData.ts), roadGraph.ts, WorldProps.tsx, landmarks
        ├── vehicles/       # Vehicle specs & procedural vehicle meshes
        └── player/         # Character rig & procedural animation
```

### Naming rules
- Static filenames under `frontend/public/assets/` use lowercase kebab-case (`naraina.mp3`, `india-gate.glb`).
- React 3D landmark components use PascalCase ending in `Landmark` or `View` (`IndiaGateLandmark.tsx`, `RedFortView.tsx`).
- World configuration tables live in `src/game/world/worldData.ts` rather than inline inside scene components.

---

## 2. Geometry, Material & Texture Reuse

- **Shared geometries & materials (`src/game/world/WorldProps.tsx`):** Repeated props (trees, streetlamps, sandstone benches) allocate `THREE.*Geometry` and `THREE.MeshStandardMaterial` once via `useMemo` and dispose them on unmount, avoiding per-instance GPU buffer duplication.
- **Procedural texture cache (`src/game/environment/proceduralTextures.ts`):**
  - Surface maps (asphalt, red/buff/cream sandstone, grass, glass curtain wall, water bump) are generated at **`256x256`** power-of-two resolution with `anisotropy = 4` and cached in an in-memory `Map`.
  - Signboards (`getRoadSignTexture`, `getMarketSignTexture`) are **`512x192`** and **`512x160`** and cached by label key.
  - Future external raster textures should stay `<= 1024x1024` (`.webp` or `.ktx2` / Basis) to protect browser GPU memory and initial load times.

---

## 3. Placeholders vs. Production Assets

All 3D structures, vehicles, trees, and human characters are currently **procedural Three.js primitives / `ExtrudeGeometry` placeholders** with procedural canvas textures. This keeps initial bundle downloads small while keeping each landmark (`IndiaGateLandmark`, `RedFortView`, `DelhiMallView`, `MetroStationView`, `YamunaNoidaView`) isolated and replaceable with `.glb` assets in later passes without changing `worldData.ts`, `roadGraph.ts`, or Rapier physics bounds.

---

## 4. Third-Party Asset Attribution & Licenses

| Asset | Creator / Source | License | Location | Notes |
|---|---|---|---|---|
| `naraina.mp3` | Kevin MacLeod (`incompetech.com`) | CC-BY 4.0 | `frontend/public/assets/audio/naraina.mp3` | Credited in `README.md` and About menu |
| `jalandhar.mp3` | Kevin MacLeod (`incompetech.com`) | CC-BY 4.0 | `frontend/public/assets/audio/jalandhar.mp3` | Credited in `README.md` and About menu |
| `dhaka.mp3` | Kevin MacLeod (`incompetech.com`) | CC-BY 4.0 | `frontend/public/assets/audio/dhaka.mp3` | Credited in `README.md` and About menu |

Any future external `.glb`, HDRI, texture, or audio file added to `frontend/public/assets/` must be recorded in this table with its exact source URL and license before committing.
