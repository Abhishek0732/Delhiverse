import * as THREE from 'three';
import { loadPbrTextureSet } from '../assets/assetLoader';
import type { TextureTier } from '../platform/qualityPresets';
import {
  getAsphaltTextures,
  getGlassFacadeTexture,
  getGrassTextures,
  getLampPoolTexture,
  getSandstoneTextures,
  getWaterNormalTexture,
  getWetPuddleRoughnessTexture
} from './proceduralTextures';

export type PbrSurfaceId =
  | 'asphalt-dry'
  | 'asphalt-wet'
  | 'sandstone-red'
  | 'sandstone-buff'
  | 'sandstone-cream'
  | 'marble-white'
  | 'grass-vista'
  | 'glass-curtain'
  | 'canal-water'
  | 'bark-tree'
  | 'metal-dark'
  | 'lamp-ground-pool';

export interface SharedPbrMaterialOptions {
  gl?: THREE.WebGLRenderer;
  repeat?: [number, number];
  anisotropy?: number;
  textureTier?: TextureTier;
  wetFactor?: number;
}

type PbrMaterialInstance = THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;

interface PbrMaterialCacheBucket {
  disposed: boolean;
  materials: Map<string, PbrMaterialInstance>;
  ownedTextures: Set<THREE.Texture>;
  pendingLoads: Set<string>;
}

const DEFAULT_REPEATS: Record<PbrSurfaceId, [number, number]> = {
  'asphalt-dry': [4, 34],
  'asphalt-wet': [4, 34],
  'sandstone-red': [4, 4],
  'sandstone-buff': [4, 4],
  'sandstone-cream': [4, 4],
  'marble-white': [2, 2],
  'grass-vista': [6, 18],
  'glass-curtain': [3, 6],
  'canal-water': [4, 16],
  'bark-tree': [2, 4],
  'metal-dark': [1, 1],
  'lamp-ground-pool': [1, 1]
};

const ASSET_BACKED_SURFACES: Partial<Record<PbrSurfaceId, string>> = {
  'asphalt-dry': 'asphalt',
  'asphalt-wet': 'asphalt',
  'sandstone-red': 'sandstone-red',
  'sandstone-buff': 'sandstone-buff',
  'sandstone-cream': 'sandstone-buff',
  'marble-white': 'concrete',
  'grass-vista': 'grass',
  'bark-tree': 'bark'
};

const rendererBuckets = new WeakMap<THREE.WebGLRenderer, PbrMaterialCacheBucket>();
const trackedRenderers = new Set<WeakRef<THREE.WebGLRenderer>>();

let unscopedBucket: PbrMaterialCacheBucket = createEmptyBucket();

function createEmptyBucket(): PbrMaterialCacheBucket {
  return {
    disposed: false,
    materials: new Map(),
    ownedTextures: new Set(),
    pendingLoads: new Set()
  };
}

function getBucket(gl?: THREE.WebGLRenderer): PbrMaterialCacheBucket {
  if (!gl) {
    if (unscopedBucket.disposed) {
      unscopedBucket = createEmptyBucket();
    }
    return unscopedBucket;
  }

  let bucket = rendererBuckets.get(gl);
  if (!bucket || bucket.disposed) {
    bucket = createEmptyBucket();
    rendererBuckets.set(gl, bucket);
    if (typeof WeakRef !== 'undefined') {
      trackedRenderers.add(new WeakRef(gl));
    }
  }
  return bucket;
}

function clampAnisotropy(requested: number | undefined, gl?: THREE.WebGLRenderer): number {
  const value = typeof requested === 'number' && Number.isFinite(requested) ? requested : 4;
  const maxAniso = gl?.capabilities?.getMaxAnisotropy?.() ?? 16;
  return Math.max(1, Math.min(value, Math.max(1, maxAniso)));
}

function cloneCanvasTextureForBucket(
  sourceTex: THREE.CanvasTexture | null | undefined,
  repeat: [number, number],
  anisotropy: number,
  isColor: boolean,
  bucket: PbrMaterialCacheBucket,
  clampEdge = false
): THREE.CanvasTexture | undefined {
  if (!sourceTex || !sourceTex.image) return undefined;
  const tex = new THREE.CanvasTexture(sourceTex.image);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clampEdge) {
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  bucket.ownedTextures.add(tex);
  return tex;
}

function createMaterialForSurface(
  surfaceId: PbrSurfaceId,
  repeat: [number, number],
  anisotropy: number,
  wetFactor: number,
  bucket: PbrMaterialCacheBucket
): PbrMaterialInstance {
  const [rx, ry] = repeat;

  switch (surfaceId) {
    case 'asphalt-dry': {
      const proc = getAsphaltTextures(rx, ry);
      return new THREE.MeshStandardMaterial({
        color: '#d4d8de',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.025,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.88,
        metalness: 0.04,
        aoMapIntensity: 0.75,
        envMapIntensity: 0.48
      });
    }

    case 'asphalt-wet': {
      const proc = getAsphaltTextures(rx, ry);
      const puddleProc = getWetPuddleRoughnessTexture(rx, ry);
      const puddleMap = cloneCanvasTextureForBucket(puddleProc, repeat, anisotropy, false, bucket);
      const clampedWet = THREE.MathUtils.clamp(wetFactor, 0, 1);
      return new THREE.MeshPhysicalMaterial({
        color: '#9aa4b2',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.015,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughnessMap: puddleMap,
        roughness: THREE.MathUtils.lerp(0.62, 0.36, clampedWet),
        metalness: 0.12 * clampedWet,
        clearcoat: 0.65 * clampedWet,
        clearcoatRoughness: 0.24,
        reflectivity: 0.9,
        aoMapIntensity: 0.65,
        envMapIntensity: 1.35
      });
    }

    case 'sandstone-red': {
      const proc = getSandstoneTextures('red', rx, ry);
      return new THREE.MeshStandardMaterial({
        color: '#ecd4c8',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.03,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 0.86,
        metalness: 0.02,
        aoMapIntensity: 0.75,
        envMapIntensity: 0.5
      });
    }

    case 'sandstone-buff': {
      const proc = getSandstoneTextures('buff', rx, ry);
      return new THREE.MeshStandardMaterial({
        color: '#f2e4d3',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.03,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.84,
        metalness: 0.02,
        aoMapIntensity: 0.7,
        envMapIntensity: 0.55
      });
    }

    case 'sandstone-cream': {
      const proc = getSandstoneTextures('cream', rx, ry);
      return new THREE.MeshStandardMaterial({
        color: '#f6f0e4',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.022,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.8,
        metalness: 0.02,
        aoMapIntensity: 0.65,
        envMapIntensity: 0.58
      });
    }

    case 'marble-white': {
      return new THREE.MeshPhysicalMaterial({
        color: '#f4f0e8',
        roughness: 0.26,
        metalness: 0.04,
        clearcoat: 0.35,
        clearcoatRoughness: 0.22,
        normalScale: new THREE.Vector2(0.25, 0.25),
        aoMapIntensity: 0.45,
        envMapIntensity: 0.95
      });
    }

    case 'grass-vista': {
      const proc = getGrassTextures(rx, ry);
      return new THREE.MeshStandardMaterial({
        color: '#d9ebd1',
        map: cloneCanvasTextureForBucket(proc?.map, repeat, anisotropy, true, bucket),
        bumpMap: cloneCanvasTextureForBucket(proc?.bumpMap, repeat, anisotropy, false, bucket),
        bumpScale: 0.02,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.92,
        metalness: 0.0,
        aoMapIntensity: 0.65,
        envMapIntensity: 0.36
      });
    }

    case 'glass-curtain': {
      const proc = getGlassFacadeTexture(rx, ry);
      return new THREE.MeshPhysicalMaterial({
        color: '#9ec6e0',
        map: cloneCanvasTextureForBucket(proc, repeat, anisotropy, true, bucket),
        roughness: 0.12,
        metalness: 0.22,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        reflectivity: 0.95,
        envMapIntensity: 1.45
      });
    }

    case 'canal-water': {
      const waterNormal = getWaterNormalTexture(rx, ry);
      return new THREE.MeshPhysicalMaterial({
        color: '#2d6375',
        normalMap: cloneCanvasTextureForBucket(waterNormal, repeat, anisotropy, false, bucket),
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.08,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        ior: 1.333,
        reflectivity: 0.96,
        envMapIntensity: 1.65
      });
    }

    case 'bark-tree': {
      return new THREE.MeshStandardMaterial({
        color: '#8f725b',
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughness: 0.92,
        metalness: 0.0,
        aoMapIntensity: 0.8,
        envMapIntensity: 0.32
      });
    }

    case 'metal-dark': {
      return new THREE.MeshStandardMaterial({
        color: '#283038',
        roughness: 0.4,
        metalness: 0.78,
        envMapIntensity: 1.0
      });
    }

    case 'lamp-ground-pool': {
      const poolTex = cloneCanvasTextureForBucket(
        getLampPoolTexture(),
        [1, 1],
        1,
        true,
        bucket,
        true
      );
      return new THREE.MeshStandardMaterial({
        color: '#ffe1a1',
        map: poolTex,
        emissive: new THREE.Color('#ffcb74'),
        emissiveMap: poolTex,
        emissiveIntensity: 1.15,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        side: THREE.DoubleSide
      });
    }
  }
}

export function getSharedPbrMaterial(
  surfaceId: PbrSurfaceId,
  options?: SharedPbrMaterialOptions
): PbrMaterialInstance {
  const gl = options?.gl;
  const bucket = getBucket(gl);
  const repeat = options?.repeat ?? DEFAULT_REPEATS[surfaceId];
  const textureTier: TextureTier = options?.textureTier ?? 'medium';
  const anisotropy = clampAnisotropy(options?.anisotropy, gl);
  const wetFactor = options?.wetFactor ?? 1;
  const wetKey = surfaceId === 'asphalt-wet' ? `|w${wetFactor.toFixed(2)}` : '';
  const cacheKey = `${surfaceId}|${textureTier}|${repeat[0]}x${repeat[1]}${wetKey}`;

  const existing = bucket.materials.get(cacheKey);
  if (existing) {
    return existing;
  }

  const material = createMaterialForSurface(surfaceId, repeat, anisotropy, wetFactor, bucket);
  bucket.materials.set(cacheKey, material);

  const assetBaseId = ASSET_BACKED_SURFACES[surfaceId];
  if (assetBaseId && !bucket.pendingLoads.has(cacheKey)) {
    bucket.pendingLoads.add(cacheKey);
    void loadPbrTextureSet(assetBaseId, textureTier, anisotropy, repeat, gl)
      .then((loaded) => {
        bucket.pendingLoads.delete(cacheKey);
        if (!loaded || bucket.disposed) return;

        // Avoid replacing a subtle white marble color with raw grey concrete albedo
        if (loaded.map && surfaceId !== 'marble-white') {
          material.map = loaded.map;
          if (surfaceId === 'bark-tree') {
            material.color.set('#d8cbbd');
          }
        }
        if (loaded.normalMap) {
          material.normalMap = loaded.normalMap;
          material.bumpMap = null;
        }
        if (loaded.roughnessMap && surfaceId !== 'asphalt-wet') {
          material.roughnessMap = loaded.roughnessMap;
        }
        if (loaded.aoMap) {
          material.aoMap = loaded.aoMap;
        }
        if (loaded.metalnessMap) {
          material.metalnessMap = loaded.metalnessMap;
        }

        material.needsUpdate = true;
      })
      .catch(() => {
        bucket.pendingLoads.delete(cacheKey);
      });
  }

  return material;
}

function disposeBucket(bucket: PbrMaterialCacheBucket): void {
  if (bucket.disposed) return;
  bucket.disposed = true;
  bucket.pendingLoads.clear();

  for (const mat of bucket.materials.values()) {
    mat.dispose();
  }
  bucket.materials.clear();

  for (const tex of bucket.ownedTextures) {
    tex.dispose();
  }
  bucket.ownedTextures.clear();
}

export function disposeSharedPbrMaterials(gl?: THREE.WebGLRenderer): void {
  if (gl) {
    const bucket = rendererBuckets.get(gl);
    if (bucket) {
      disposeBucket(bucket);
      rendererBuckets.delete(gl);
    }
    return;
  }

  for (const ref of trackedRenderers) {
    const renderer = ref.deref();
    if (renderer) {
      const bucket = rendererBuckets.get(renderer);
      if (bucket) {
        disposeBucket(bucket);
        rendererBuckets.delete(renderer);
      }
    }
  }
  trackedRenderers.clear();
  disposeBucket(unscopedBucket);
}
