# DelhiVerse — Asset Pipeline & Conventions

**Scope:** Asset directories, naming conventions, context-isolated asset loading, texture/payload budgets, geometry/material reuse, and third-party license tracking.

---

## 1. Directory Structure & Naming Conventions

```text
frontend/
├── public/
│   └── assets/
│       ├── decoders/       # Local Three.js WebAssembly decoders (draco/, basis/) — zero CDN fetches
│       ├── hdri/           # Bundled 1k equirectangular HDRIs (.hdr) for PMREM IBL
│       ├── models/         # Bundled GLB/GLTF 3D models (lowercase kebab-case.glb)
│       └── textures/       # Bundled WebP PBR surface texture sets ({surface}/{albedo,albedo-512,normal,roughness,ao}.webp)
└── src/
    └── game/
        ├── assets/         # assetCatalog.ts, assetLoader.ts, lodHelpers.ts
        ├── audio/          # Procedural Web Audio synthesizer (AudioManager.ts)
        ├── environment/    # Procedural fallbacks, atmosphere math, context-scoped PBR materials
        ├── world/          # World config (worldData.ts), roadGraph.ts, WorldProps.tsx, landmarks
        ├── vehicles/       # Vehicle specs & vehicle meshes
        └── player/         # Character rig & procedural animation
```

### Naming & URL Resolution Rules
- Static filenames and directories under `frontend/public/assets/` use lowercase kebab-case (`golden-delhi-1k.hdr`, `sandstone-buff/albedo.webp`, `india-gate.glb`).
- React 3D landmark components use PascalCase ending in `Landmark` or `View` (`IndiaGateLandmark.tsx`, `RedFortView.tsx`).
- World configuration tables live in `src/game/world/worldData.ts` rather than inline inside scene components.
- All asset URLs are resolved via `resolveAssetUrl()` / `resolveDecoderAbsoluteUrl()` in `src/game/assets/assetCatalog.ts` using `import.meta.env.BASE_URL` and `document.baseURI` so subpath deployments (`VITE_BASE_PATH`) and Web Worker decoders (`DRACOLoader`, `KTX2Loader`) always resolve without 404s.
- Audio is synthesized purely via Web Audio (`AudioManager.ts`); no external MP3 assets are bundled.

---

## 2. Context-Isolated Loading, Reuse & Texture Budgets

- **Per-Renderer Context Isolation (`src/game/assets/assetLoader.ts`):**
  - GPU-bound resources (`THREE.Texture`, PMREM `WebGLRenderTarget`, `KTX2Loader`, `DRACOLoader`, `PMREMGenerator`) are cached in a `WeakMap<THREE.WebGLRenderer, RendererResourceCache>` so multi-canvas views (`GameCanvas` and `GarageModal`) never share WebGL context objects.
  - Both canvases call `configureAssetLoaders(gl)` on mount and `disposeRendererAssetCache(gl)` when that specific renderer unmounts.
  - `loadPbrTextureSet(baseId, tier, anisotropy, repeat?, gl?)` adapts maps and resolutions per quality tier:
    - `high`: `albedo.webp` (1024x1024) + `normal.webp` (512x512) + `roughness.webp` (512x512) + `ao.webp` (512x512, `aoMap.channel = 0`) + `metalness.webp` (512x512 when present)
    - `medium`: `albedo-512.webp` (512x512) + `normal.webp` (512x512) + `roughness.webp` (512x512) + `metalness.webp` (512x512 when present)
    - `low`: `albedo-512.webp` (512x512) + `roughness.webp` (512x512)
- **HDRI & Fallback Safety:**
  - `loadHdriEnvMap` guards against missing half-float linear filtering or lost contexts and returns `null` cleanly so procedural `<Lightformer>` / fallback materials render without console errors.
- **Texture & Payload Budgets:**
  - Bundled external raster textures stay `<= 1024x1024` (1024x1024 `albedo.webp` for `high` preset, 512x512 `albedo-512.webp` + 512x512 secondary maps for `low`/`medium` and mobile budgets).
  - Procedural signboards (`getRoadSignTexture`, `getMarketSignTexture`) and night lamp pool textures (`src/game/environment/proceduralTextures.ts`) are generated in memory and cached cleanly.
  - Total external asset payload cap: **`<= 25 MB`** total (`<= 8 MB` initial spawn download, `<= 15 MB` mobile concurrent payload). Current bundled payload (`du -sh /app/public/assets`) is **`11.8M`** on disk (`1.6M` decoders + `4.5M` HDRIs + `3.2M` WebP PBR maps + `2.4M` GLB prop models; only active scene HDRI and tier-appropriate maps/props are fetched at runtime).

---

## 3. Third-Party Asset Attribution & Licenses

### 3.1 Local WebAssembly Decoders (`three@0.169.0` — MIT License)

| Asset | Source / Creator | License | Location | Size (bytes) |
|---|---|---|---|---|
| `draco_decoder.js` | Google Draco via `three@0.169.0` (`node_modules/three/examples/jsm/libs/draco/draco_decoder.js`) | MIT / Apache-2.0 | `frontend/public/assets/decoders/draco/draco_decoder.js` | 719,410 |
| `draco_decoder.wasm` | Google Draco via `three@0.169.0` (`node_modules/three/examples/jsm/libs/draco/draco_decoder.wasm`) | MIT / Apache-2.0 | `frontend/public/assets/decoders/draco/draco_decoder.wasm` | 285,747 |
| `draco_wasm_wrapper.js` | Google Draco via `three@0.169.0` (`node_modules/three/examples/jsm/libs/draco/draco_wasm_wrapper.js`) | MIT / Apache-2.0 | `frontend/public/assets/decoders/draco/draco_wasm_wrapper.js` | 58,763 |
| `basis_transcoder.js` | Binomial Basis Universal via `three@0.169.0` (`node_modules/three/examples/jsm/libs/basis/basis_transcoder.js`) | MIT / Apache-2.0 | `frontend/public/assets/decoders/basis/basis_transcoder.js` | 57,529 |
| `basis_transcoder.wasm` | Binomial Basis Universal via `three@0.169.0` (`node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm`) | MIT / Apache-2.0 | `frontend/public/assets/decoders/basis/basis_transcoder.wasm` | 527,333 |

### 3.2 Bundled 1k HDRIs (Poly Haven — CC0 1.0)

| Catalog ID | Creator / Author | Poly Haven Asset | Exact Source URL | License | Location | Size (bytes) |
|---|---|---|---|---|---|---|
| `hdri-golden` | Greg Zaal, Jarod Guest | `kloofendal_48d_partly_cloudy_puresky` ([page](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)) | `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr` | CC0-1.0 | `frontend/public/assets/hdri/golden-delhi-1k.hdr` | 1,435,119 |
| `hdri-dusk` | Greg Zaal, Dimitrios Savva | `sunset_jhbcentral` ([page](https://polyhaven.com/a/sunset_jhbcentral)) | `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/sunset_jhbcentral_1k.hdr` | CC0-1.0 | `frontend/public/assets/hdri/dusk-delhi-1k.hdr` | 1,573,705 |
| `hdri-night` | Greg Zaal | `dikhololo_night` ([page](https://polyhaven.com/a/dikhololo_night)) | `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr` | CC0-1.0 | `frontend/public/assets/hdri/night-delhi-1k.hdr` | 1,745,132 |

### 3.3 Bundled WebP PBR Texture Sets (Poly Haven — CC0 1.0)

Source maps downloaded at 1k from Poly Haven and transcoded to `.webp` (`1024x1024` `albedo.webp` q82; `512x512` `albedo-512.webp` q80, `normal.webp` q86, `roughness.webp` q80, `ao.webp` q80).

| Surface / Catalog ID | Creator / Author | Poly Haven Asset | Map | Exact Source URL | License | Location | Size (bytes) |
|---|---|---|---|---|---|---|---|
| `asphalt` | Rob Tuytel | `asphalt_02` ([page](https://polyhaven.com/a/asphalt_02)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/asphalt/albedo.webp` | 382,402 |
| `asphalt` | Rob Tuytel | `asphalt_02` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/asphalt/albedo-512.webp` | 79,046 |
| `asphalt` | Rob Tuytel | `asphalt_02` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/asphalt/normal.webp` | 77,396 |
| `asphalt` | Rob Tuytel | `asphalt_02` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/asphalt/roughness.webp` | 67,396 |
| `asphalt` | Rob Tuytel | `asphalt_02` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/asphalt/ao.webp` | 73,586 |
| `sandstone-buff` | Rob Tuytel | `large_sandstone_blocks_01` ([page](https://polyhaven.com/a/large_sandstone_blocks_01)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/large_sandstone_blocks_01/large_sandstone_blocks_01_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-buff/albedo.webp` | 223,654 |
| `sandstone-buff` | Rob Tuytel | `large_sandstone_blocks_01` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/large_sandstone_blocks_01/large_sandstone_blocks_01_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-buff/albedo-512.webp` | 61,550 |
| `sandstone-buff` | Rob Tuytel | `large_sandstone_blocks_01` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/large_sandstone_blocks_01/large_sandstone_blocks_01_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-buff/normal.webp` | 86,014 |
| `sandstone-buff` | Rob Tuytel | `large_sandstone_blocks_01` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/large_sandstone_blocks_01/large_sandstone_blocks_01_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-buff/roughness.webp` | 26,676 |
| `sandstone-buff` | Rob Tuytel | `large_sandstone_blocks_01` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/large_sandstone_blocks_01/large_sandstone_blocks_01_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-buff/ao.webp` | 61,700 |
| `sandstone-red` | Amal Kumar | `red_brick_pavers` ([page](https://polyhaven.com/a/red_brick_pavers)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/red_brick_pavers/red_brick_pavers_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-red/albedo.webp` | 23,834 |
| `sandstone-red` | Amal Kumar | `red_brick_pavers` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/red_brick_pavers/red_brick_pavers_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-red/albedo-512.webp` | 4,332 |
| `sandstone-red` | Amal Kumar | `red_brick_pavers` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/red_brick_pavers/red_brick_pavers_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-red/normal.webp` | 24,544 |
| `sandstone-red` | Amal Kumar | `red_brick_pavers` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/red_brick_pavers/red_brick_pavers_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-red/roughness.webp` | 4,792 |
| `sandstone-red` | Amal Kumar | `red_brick_pavers` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/red_brick_pavers/red_brick_pavers_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/sandstone-red/ao.webp` | 12,918 |
| `concrete` | Charlotte Baglioni | `concrete_pavement_02` ([page](https://polyhaven.com/a/concrete_pavement_02)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement_02/concrete_pavement_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/concrete/albedo.webp` | 294,590 |
| `concrete` | Charlotte Baglioni | `concrete_pavement_02` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement_02/concrete_pavement_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/concrete/albedo-512.webp` | 56,064 |
| `concrete` | Charlotte Baglioni | `concrete_pavement_02` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement_02/concrete_pavement_02_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/concrete/normal.webp` | 57,032 |
| `concrete` | Charlotte Baglioni | `concrete_pavement_02` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement_02/concrete_pavement_02_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/concrete/roughness.webp` | 6,522 |
| `concrete` | Charlotte Baglioni | `concrete_pavement_02` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_pavement_02/concrete_pavement_02_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/concrete/ao.webp` | 16,450 |
| `bark` | Rob Tuytel | `bark_brown_02` ([page](https://polyhaven.com/a/bark_brown_02)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/bark/albedo.webp` | 264,590 |
| `bark` | Rob Tuytel | `bark_brown_02` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/bark/albedo-512.webp` | 73,548 |
| `bark` | Rob Tuytel | `bark_brown_02` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/bark/normal.webp` | 106,086 |
| `bark` | Rob Tuytel | `bark_brown_02` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/bark/roughness.webp` | 27,934 |
| `bark` | Rob Tuytel | `bark_brown_02` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/bark/ao.webp` | 79,492 |
| `grass` | Charlotte Baglioni | `leafy_grass` ([page](https://polyhaven.com/a/leafy_grass)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/grass/albedo.webp` | 344,234 |
| `grass` | Charlotte Baglioni | `leafy_grass` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/grass/albedo-512.webp` | 78,970 |
| `grass` | Charlotte Baglioni | `leafy_grass` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/grass/normal.webp` | 121,488 |
| `grass` | Charlotte Baglioni | `leafy_grass` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/grass/roughness.webp` | 6,290 |
| `grass` | Charlotte Baglioni | `leafy_grass` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/grass/ao.webp` | 89,892 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` ([page](https://polyhaven.com/a/metal_plate_02)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/albedo.webp` | 80,652 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/albedo-512.webp` | 18,570 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/normal.webp` | 4,854 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/roughness.webp` | 69,482 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/ao.webp` | 4,164 |
| `metal-plate` | Rob Tuytel | `metal_plate_02` | Metalness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_plate_02/metal_plate_02_metal_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-plate/metalness.webp` | 34,898 |
| `metal-painted` | Rob Tuytel | `blue_metal_plate` ([page](https://polyhaven.com/a/blue_metal_plate)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-painted/albedo.webp` | 22,020 |
| `metal-painted` | Rob Tuytel | `blue_metal_plate` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-painted/albedo-512.webp` | 5,940 |
| `metal-painted` | Rob Tuytel | `blue_metal_plate` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-painted/normal.webp` | 2,890 |
| `metal-painted` | Rob Tuytel | `blue_metal_plate` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-painted/roughness.webp` | 8,562 |
| `metal-painted` | Rob Tuytel | `blue_metal_plate` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/metal-painted/ao.webp` | 852 |
| `rubber-tire` | Amal Kumar | `rubber_tiles` ([page](https://polyhaven.com/a/rubber_tiles)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/rubber-tire/albedo.webp` | 5,918 |
| `rubber-tire` | Amal Kumar | `rubber_tiles` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/rubber-tire/albedo-512.webp` | 1,524 |
| `rubber-tire` | Amal Kumar | `rubber_tiles` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/rubber-tire/normal.webp` | 5,184 |
| `rubber-tire` | Amal Kumar | `rubber_tiles` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/rubber-tire/roughness.webp` | 9,094 |
| `rubber-tire` | Amal Kumar | `rubber_tiles` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rubber_tiles/rubber_tiles_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/rubber-tire/ao.webp` | 2,558 |
| `fabric-weave` | colormass, Rico Cilliers | `cotton_jersey` ([page](https://polyhaven.com/a/cotton_jersey)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cotton_jersey/cotton_jersey_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/fabric-weave/albedo.webp` | 44,966 |
| `fabric-weave` | colormass, Rico Cilliers | `cotton_jersey` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cotton_jersey/cotton_jersey_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/fabric-weave/albedo-512.webp` | 1,044 |
| `fabric-weave` | colormass, Rico Cilliers | `cotton_jersey` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cotton_jersey/cotton_jersey_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/fabric-weave/normal.webp` | 2,704 |
| `fabric-weave` | colormass, Rico Cilliers | `cotton_jersey` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cotton_jersey/cotton_jersey_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/fabric-weave/roughness.webp` | 34,910 |
| `fabric-weave` | colormass, Rico Cilliers | `cotton_jersey` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cotton_jersey/cotton_jersey_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/fabric-weave/ao.webp` | 7,798 |
| `marble-white` | Rob Tuytel | `marble_01` ([page](https://polyhaven.com/a/marble_01)) | Albedo (1k) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/marble_01/marble_01_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/marble-white/albedo.webp` | 53,464 |
| `marble-white` | Rob Tuytel | `marble_01` | Albedo (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/marble_01/marble_01_diff_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/marble-white/albedo-512.webp` | 9,856 |
| `marble-white` | Rob Tuytel | `marble_01` | Normal (GL, 512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/marble_01/marble_01_nor_gl_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/marble-white/normal.webp` | 1,920 |
| `marble-white` | Rob Tuytel | `marble_01` | Roughness (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/marble_01/marble_01_rough_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/marble-white/roughness.webp` | 4,860 |
| `marble-white` | Rob Tuytel | `marble_01` | AO (512) | `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/marble_01/marble_01_ao_1k.jpg` | CC0-1.0 | `frontend/public/assets/textures/marble-white/ao.webp` | 2,630 |

### 3.4 Bundled GLB Prop Models (Poly Haven — CC0 1.0)

Source 1k glTF models downloaded from Poly Haven and packed into self-contained `.glb` binaries with `512x512` embedded JPEG textures (q78) for browser compatibility and payload efficiency.

| Catalog ID | Creator / Author | Poly Haven Asset | Exact Source URL | License | Location | Size (bytes) |
|---|---|---|---|---|---|---|
| `prop-clay-planter` | Amal Kumar | `planter_pot_clay` ([page](https://polyhaven.com/a/planter_pot_clay)) | `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/planter_pot_clay/planter_pot_clay_1k.gltf` | CC0-1.0 | `frontend/public/assets/models/clay-planter.glb` | 164,184 |
| `prop-diya-lantern` | Bhargav Kubal | `brass_diya_lantern` ([page](https://polyhaven.com/a/brass_diya_lantern)) | `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/brass_diya_lantern/brass_diya_lantern_1k.gltf` | CC0-1.0 | `frontend/public/assets/models/diya-lantern.glb` | 574,872 |
| `prop-manhole-cover` | Raunox | `water_manhole_cover` ([page](https://polyhaven.com/a/water_manhole_cover)) | `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/water_manhole_cover/water_manhole_cover_1k.gltf` | CC0-1.0 | `frontend/public/assets/models/manhole-cover.glb` | 324,496 |
| `prop-road-barrier` | Amal Kumar | `concrete_road_barrier` ([page](https://polyhaven.com/a/concrete_road_barrier)) | `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/concrete_road_barrier/concrete_road_barrier_1k.gltf` | CC0-1.0 | `frontend/public/assets/models/road-barrier.glb` | 1,481,892 |

Any future external `.glb`, HDRI, or texture file added to `frontend/public/assets/` must be recorded in this document with its exact source URL, creator, license, and size before integration.
