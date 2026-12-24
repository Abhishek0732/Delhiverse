import type { GraphicsQuality } from '../systems/settingsStorage';

export type AssetKind = 'glb' | 'ktx2' | 'webp' | 'jpg' | 'png' | 'hdri';

export interface PbrTextureMapPaths {
  albedo: string;
  albedoLow?: string;
  normal?: string;
  roughness?: string;
  ao?: string;
  metalness?: string;
}

export interface AssetCatalogEntry {
  id: string;
  kind: AssetKind;
  path: string;
  minQuality?: GraphicsQuality;
  draco?: boolean;
  meshopt?: boolean;
  license: string;
  attribution: string;
  sourceUrl: string;
  lodDistances?: [number, number, number];
  maps?: PbrTextureMapPaths;
}

const ASSET_ALIASES: Record<string, string> = {
  golden: 'hdri-golden',
  'golden-delhi': 'hdri-golden',
  'golden-delhi-1k': 'hdri-golden',
  dusk: 'hdri-dusk',
  'dusk-delhi': 'hdri-dusk',
  'dusk-delhi-1k': 'hdri-dusk',
  night: 'hdri-night',
  'night-delhi': 'hdri-night',
  'night-delhi-1k': 'hdri-night',
  'asphalt-dry': 'asphalt',
  'asphalt-wet': 'asphalt',
  'grass-vista': 'grass',
  'bark-tree': 'bark',
  'metal-dark': 'metal-plate',
  metal: 'metal-plate',
  rubber: 'rubber-tire',
  tire: 'rubber-tire',
  fabric: 'fabric-weave',
  marble: 'marble-white',
  'clay-planter': 'prop-clay-planter',
  'diya-lantern': 'prop-diya-lantern',
  'manhole-cover': 'prop-manhole-cover',
  'road-barrier': 'prop-road-barrier'
};

export const ASSET_CATALOG: Record<string, AssetCatalogEntry> = {
  'hdri-golden': {
    id: 'hdri-golden',
    kind: 'hdri',
    path: 'assets/hdri/golden-delhi-1k.hdr',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Greg Zaal, Jarod Guest (Poly Haven: Kloofendal 48d Partly Cloudy Pure Sky)',
    sourceUrl: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky'
  },
  'hdri-dusk': {
    id: 'hdri-dusk',
    kind: 'hdri',
    path: 'assets/hdri/dusk-delhi-1k.hdr',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Greg Zaal, Dimitrios Savva (Poly Haven: Joburg Central Sunset)',
    sourceUrl: 'https://polyhaven.com/a/sunset_jhbcentral'
  },
  'hdri-night': {
    id: 'hdri-night',
    kind: 'hdri',
    path: 'assets/hdri/night-delhi-1k.hdr',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Greg Zaal (Poly Haven: Dikhololo Night)',
    sourceUrl: 'https://polyhaven.com/a/dikhololo_night'
  },
  asphalt: {
    id: 'asphalt',
    kind: 'webp',
    path: 'assets/textures/asphalt/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Asphalt 02)',
    sourceUrl: 'https://polyhaven.com/a/asphalt_02',
    maps: {
      albedo: 'assets/textures/asphalt/albedo.webp',
      albedoLow: 'assets/textures/asphalt/albedo-512.webp',
      normal: 'assets/textures/asphalt/normal.webp',
      roughness: 'assets/textures/asphalt/roughness.webp',
      ao: 'assets/textures/asphalt/ao.webp'
    }
  },
  'sandstone-buff': {
    id: 'sandstone-buff',
    kind: 'webp',
    path: 'assets/textures/sandstone-buff/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Large Sandstone Blocks 01)',
    sourceUrl: 'https://polyhaven.com/a/large_sandstone_blocks_01',
    maps: {
      albedo: 'assets/textures/sandstone-buff/albedo.webp',
      albedoLow: 'assets/textures/sandstone-buff/albedo-512.webp',
      normal: 'assets/textures/sandstone-buff/normal.webp',
      roughness: 'assets/textures/sandstone-buff/roughness.webp',
      ao: 'assets/textures/sandstone-buff/ao.webp'
    }
  },
  'sandstone-red': {
    id: 'sandstone-red',
    kind: 'webp',
    path: 'assets/textures/sandstone-red/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Amal Kumar (Poly Haven: Red Brick Pavers)',
    sourceUrl: 'https://polyhaven.com/a/red_brick_pavers',
    maps: {
      albedo: 'assets/textures/sandstone-red/albedo.webp',
      albedoLow: 'assets/textures/sandstone-red/albedo-512.webp',
      normal: 'assets/textures/sandstone-red/normal.webp',
      roughness: 'assets/textures/sandstone-red/roughness.webp',
      ao: 'assets/textures/sandstone-red/ao.webp'
    }
  },
  concrete: {
    id: 'concrete',
    kind: 'webp',
    path: 'assets/textures/concrete/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Charlotte Baglioni (Poly Haven: Concrete Pavement 02)',
    sourceUrl: 'https://polyhaven.com/a/concrete_pavement_02',
    maps: {
      albedo: 'assets/textures/concrete/albedo.webp',
      albedoLow: 'assets/textures/concrete/albedo-512.webp',
      normal: 'assets/textures/concrete/normal.webp',
      roughness: 'assets/textures/concrete/roughness.webp',
      ao: 'assets/textures/concrete/ao.webp'
    }
  },
  bark: {
    id: 'bark',
    kind: 'webp',
    path: 'assets/textures/bark/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Bark Brown 02)',
    sourceUrl: 'https://polyhaven.com/a/bark_brown_02',
    maps: {
      albedo: 'assets/textures/bark/albedo.webp',
      albedoLow: 'assets/textures/bark/albedo-512.webp',
      normal: 'assets/textures/bark/normal.webp',
      roughness: 'assets/textures/bark/roughness.webp',
      ao: 'assets/textures/bark/ao.webp'
    }
  },
  grass: {
    id: 'grass',
    kind: 'webp',
    path: 'assets/textures/grass/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Charlotte Baglioni (Poly Haven: Leafy Grass)',
    sourceUrl: 'https://polyhaven.com/a/leafy_grass',
    maps: {
      albedo: 'assets/textures/grass/albedo.webp',
      albedoLow: 'assets/textures/grass/albedo-512.webp',
      normal: 'assets/textures/grass/normal.webp',
      roughness: 'assets/textures/grass/roughness.webp',
      ao: 'assets/textures/grass/ao.webp'
    }
  },
  'metal-plate': {
    id: 'metal-plate',
    kind: 'webp',
    path: 'assets/textures/metal-plate/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Metal Plate 02)',
    sourceUrl: 'https://polyhaven.com/a/metal_plate_02',
    maps: {
      albedo: 'assets/textures/metal-plate/albedo.webp',
      albedoLow: 'assets/textures/metal-plate/albedo-512.webp',
      normal: 'assets/textures/metal-plate/normal.webp',
      roughness: 'assets/textures/metal-plate/roughness.webp',
      ao: 'assets/textures/metal-plate/ao.webp',
      metalness: 'assets/textures/metal-plate/metalness.webp'
    }
  },
  'metal-painted': {
    id: 'metal-painted',
    kind: 'webp',
    path: 'assets/textures/metal-painted/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Blue Metal Plate)',
    sourceUrl: 'https://polyhaven.com/a/blue_metal_plate',
    maps: {
      albedo: 'assets/textures/metal-painted/albedo.webp',
      albedoLow: 'assets/textures/metal-painted/albedo-512.webp',
      normal: 'assets/textures/metal-painted/normal.webp',
      roughness: 'assets/textures/metal-painted/roughness.webp',
      ao: 'assets/textures/metal-painted/ao.webp'
    }
  },
  'rubber-tire': {
    id: 'rubber-tire',
    kind: 'webp',
    path: 'assets/textures/rubber-tire/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Amal Kumar (Poly Haven: Rubber Tiles)',
    sourceUrl: 'https://polyhaven.com/a/rubber_tiles',
    maps: {
      albedo: 'assets/textures/rubber-tire/albedo.webp',
      albedoLow: 'assets/textures/rubber-tire/albedo-512.webp',
      normal: 'assets/textures/rubber-tire/normal.webp',
      roughness: 'assets/textures/rubber-tire/roughness.webp',
      ao: 'assets/textures/rubber-tire/ao.webp'
    }
  },
  'fabric-weave': {
    id: 'fabric-weave',
    kind: 'webp',
    path: 'assets/textures/fabric-weave/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'colormass, Rico Cilliers (Poly Haven: Cotton Jersey)',
    sourceUrl: 'https://polyhaven.com/a/cotton_jersey',
    maps: {
      albedo: 'assets/textures/fabric-weave/albedo.webp',
      albedoLow: 'assets/textures/fabric-weave/albedo-512.webp',
      normal: 'assets/textures/fabric-weave/normal.webp',
      roughness: 'assets/textures/fabric-weave/roughness.webp',
      ao: 'assets/textures/fabric-weave/ao.webp'
    }
  },
  'marble-white': {
    id: 'marble-white',
    kind: 'webp',
    path: 'assets/textures/marble-white/albedo.webp',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Rob Tuytel (Poly Haven: Marble 01)',
    sourceUrl: 'https://polyhaven.com/a/marble_01',
    maps: {
      albedo: 'assets/textures/marble-white/albedo.webp',
      albedoLow: 'assets/textures/marble-white/albedo-512.webp',
      normal: 'assets/textures/marble-white/normal.webp',
      roughness: 'assets/textures/marble-white/roughness.webp',
      ao: 'assets/textures/marble-white/ao.webp'
    }
  },
  'prop-clay-planter': {
    id: 'prop-clay-planter',
    kind: 'glb',
    path: 'assets/models/clay-planter.glb',
    minQuality: 'low',
    license: 'CC0-1.0',
    attribution: 'Amal Kumar (Poly Haven: Planter Pot Clay)',
    sourceUrl: 'https://polyhaven.com/a/planter_pot_clay',
    lodDistances: [28, 65, 110]
  },
  'prop-diya-lantern': {
    id: 'prop-diya-lantern',
    kind: 'glb',
    path: 'assets/models/diya-lantern.glb',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Bhargav Kubal (Poly Haven: Brass Diya Lantern)',
    sourceUrl: 'https://polyhaven.com/a/brass_diya_lantern',
    lodDistances: [24, 55, 95]
  },
  'prop-manhole-cover': {
    id: 'prop-manhole-cover',
    kind: 'glb',
    path: 'assets/models/manhole-cover.glb',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Raunox (Poly Haven: Water Manhole Cover)',
    sourceUrl: 'https://polyhaven.com/a/water_manhole_cover',
    lodDistances: [26, 60, 100]
  },
  'prop-road-barrier': {
    id: 'prop-road-barrier',
    kind: 'glb',
    path: 'assets/models/road-barrier.glb',
    minQuality: 'medium',
    license: 'CC0-1.0',
    attribution: 'Amal Kumar (Poly Haven: Concrete Road Barrier)',
    sourceUrl: 'https://polyhaven.com/a/concrete_road_barrier',
    lodDistances: [45, 110, 180]
  }
};

export function resolveAssetUrl(relativePath: string): string {
  const meta = import.meta as ImportMeta & { env?: { BASE_URL?: string } };
  const rawBase = meta.env?.BASE_URL || './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanPath = relativePath.replace(/^(?:\.\/)+/, '').replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}

export function resolveDecoderAbsoluteUrl(relativePath: string): string {
  const assetUrl = resolveAssetUrl(relativePath);
  const baseUri = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return new URL(assetUrl, baseUri).href;
}

export function getAssetEntry(id: string): AssetCatalogEntry | undefined {
  const resolvedId = ASSET_ALIASES[id] ?? id;
  return ASSET_CATALOG[resolvedId];
}
