import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { TextureTier } from '../platform/qualityPresets';
import { getAssetEntry, resolveAssetUrl, resolveDecoderAbsoluteUrl } from './assetCatalog';

export interface LoadedPbrTextures {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
}

export interface AssetLoaderStats {
  modelsCached: number;
  texturesCached: number;
  hdrisCached: number;
  activeLoads: number;
}

interface RendererResourceCache {
  configured: boolean;
  disposed: boolean;
  dracoLoader: DRACOLoader | null;
  ktx2Loader: KTX2Loader | null;
  ktx2Supported: boolean;
  pmremGenerator: THREE.PMREMGenerator | null;
  models: Map<string, Promise<GLTF | null>>;
  resolvedGltfs: Set<GLTF>;
  textures: Map<string, Promise<THREE.Texture | null>>;
  hdris: Map<string, Promise<THREE.Texture | null>>;
  resolvedTextures: Set<THREE.Texture>;
  resolvedRenderTargets: Set<THREE.WebGLRenderTarget>;
}

const rendererCaches = new WeakMap<THREE.WebGLRenderer, RendererResourceCache>();
const trackedRenderers = new Set<WeakRef<THREE.WebGLRenderer>>();

const unscopedModels = new Map<string, Promise<GLTF | null>>();
const unscopedResolvedGltfs = new Set<GLTF>();
const unscopedTextures = new Map<string, Promise<THREE.Texture | null>>();
const unscopedResolvedTextures = new Set<THREE.Texture>();
let unscopedDracoLoader: DRACOLoader | null = null;

let activeLoadCount = 0;
let totalRendererTexturesCached = 0;
let totalRendererHdrisCached = 0;
let totalRendererModelsCached = 0;
let meshoptReadyPromise: Promise<void> | null = null;

function ensureMeshoptReady(): Promise<void> {
  if (meshoptReadyPromise) return meshoptReadyPromise;
  const ready = (MeshoptDecoder as unknown as { ready?: Promise<void> })?.ready;
  meshoptReadyPromise = ready
    ? Promise.resolve(ready).catch(() => undefined)
    : Promise.resolve();
  return meshoptReadyPromise;
}

function getOrCreateRendererCache(gl: THREE.WebGLRenderer): RendererResourceCache {
  let cache = rendererCaches.get(gl);
  if (!cache || cache.disposed) {
    cache = {
      configured: false,
      disposed: false,
      dracoLoader: null,
      ktx2Loader: null,
      ktx2Supported: false,
      pmremGenerator: null,
      models: new Map(),
      resolvedGltfs: new Set(),
      textures: new Map(),
      hdris: new Map(),
      resolvedTextures: new Set(),
      resolvedRenderTargets: new Set()
    };
    rendererCaches.set(gl, cache);
    if (typeof WeakRef !== 'undefined') {
      trackedRenderers.add(new WeakRef(gl));
    }
  }
  return cache;
}

function clampAnisotropy(requested: number | undefined, gl?: THREE.WebGLRenderer): number {
  const value = typeof requested === 'number' && Number.isFinite(requested) ? requested : 1;
  const maxAniso = gl?.capabilities?.getMaxAnisotropy?.() ?? 16;
  return Math.max(1, Math.min(value, Math.max(1, maxAniso)));
}

function canUsePmremHalfFloat(gl: THREE.WebGLRenderer): boolean {
  try {
    const rawGl = gl.getContext?.();
    if (!rawGl || rawGl.isContextLost?.()) {
      return false;
    }
    if (gl.capabilities?.isWebGL2) {
      return true;
    }
    return Boolean(gl.extensions?.has?.('OES_texture_half_float_linear'));
  } catch {
    return false;
  }
}

function resolveTargetPath(idOrPath: string): { path: string; isKtx2: boolean } {
  const entry = getAssetEntry(idOrPath);
  const path = entry ? entry.path : idOrPath;
  const isKtx2 = entry?.kind === 'ktx2' || /\.ktx2($|\?)/i.test(path);
  return { path, isKtx2 };
}

export function configureAssetLoaders(gl: THREE.WebGLRenderer): void {
  const cache = getOrCreateRendererCache(gl);
  const rawGl = gl.getContext?.();
  if (rawGl?.isContextLost?.()) {
    return;
  }

  cache.disposed = false;
  if (cache.configured && cache.pmremGenerator && cache.ktx2Supported) {
    return;
  }

  try {
    if (!cache.dracoLoader) {
      const draco = new DRACOLoader();
      draco.setDecoderPath(resolveDecoderAbsoluteUrl('assets/decoders/draco/'));
      cache.dracoLoader = draco;
    }
  } catch {
    cache.dracoLoader = null;
  }

  try {
    if (!cache.ktx2Loader) {
      const ktx2 = new KTX2Loader();
      ktx2.setTranscoderPath(resolveDecoderAbsoluteUrl('assets/decoders/basis/'));
      cache.ktx2Loader = ktx2;
    }
    if (!cache.ktx2Supported) {
      cache.ktx2Loader.detectSupport(gl);
      cache.ktx2Supported = true;
    }
  } catch {
    cache.ktx2Supported = false;
  }

  try {
    if (!cache.pmremGenerator && canUsePmremHalfFloat(gl)) {
      cache.pmremGenerator = new THREE.PMREMGenerator(gl);
    }
  } catch {
    cache.pmremGenerator = null;
  }

  void ensureMeshoptReady();
  cache.configured = true;
}

function disposeMaterialTexturesAndMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'bumpMap',
    'alphaMap',
    'envMap'
  ]) {
    const val = record[key];
    if (val && typeof (val as THREE.Texture).dispose === 'function') {
      (val as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

function disposeGltfResources(gltf: GLTF): void {
  gltf.scene?.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    if (Array.isArray(mesh.material)) {
      for (const mat of mesh.material) {
        if (mat) disposeMaterialTexturesAndMaterial(mat);
      }
    } else if (mesh.material) {
      disposeMaterialTexturesAndMaterial(mesh.material);
    }
  });
}

export async function loadGltfAsset(
  idOrPath: string,
  gl?: THREE.WebGLRenderer
): Promise<GLTF | null> {
  const entry = getAssetEntry(idOrPath);
  const relativePath = entry ? entry.path : idOrPath;
  const url = resolveAssetUrl(relativePath);

  let cache: RendererResourceCache | null = null;
  let modelMap = unscopedModels;

  if (gl) {
    configureAssetLoaders(gl);
    cache = getOrCreateRendererCache(gl);
    modelMap = cache.models;
  }

  const existing = modelMap.get(relativePath);
  if (existing) {
    return existing;
  }

  const loadPromise = (async (): Promise<GLTF | null> => {
    activeLoadCount += 1;
    try {
      await ensureMeshoptReady();
      const loader = new GLTFLoader();

      if (cache) {
        if (cache.dracoLoader) loader.setDRACOLoader(cache.dracoLoader);
        if (cache.ktx2Loader && cache.ktx2Supported) loader.setKTX2Loader(cache.ktx2Loader);
      } else {
        if (!unscopedDracoLoader) {
          unscopedDracoLoader = new DRACOLoader();
          unscopedDracoLoader.setDecoderPath(resolveDecoderAbsoluteUrl('assets/decoders/draco/'));
        }
        loader.setDRACOLoader(unscopedDracoLoader);
      }

      if (MeshoptDecoder) {
        loader.setMeshoptDecoder(MeshoptDecoder as unknown as typeof MeshoptDecoder);
      }

      const gltf = await loader.loadAsync(url);
      if (cache && cache.disposed) {
        disposeGltfResources(gltf);
        return null;
      }
      if (cache) {
        cache.resolvedGltfs.add(gltf);
        totalRendererModelsCached += 1;
      } else {
        unscopedResolvedGltfs.add(gltf);
      }
      return gltf;
    } catch {
      modelMap.delete(relativePath);
      return null;
    } finally {
      activeLoadCount = Math.max(0, activeLoadCount - 1);
    }
  })();

  modelMap.set(relativePath, loadPromise);
  return loadPromise;
}

export function cloneGltfScene(
  gltf: GLTF,
  options?: {
    cloneMaterials?: boolean;
    skinned?: boolean;
    castShadow?: boolean;
    receiveShadow?: boolean;
  }
): THREE.Group {
  const root = (
    options?.skinned ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true)
  ) as THREE.Group;

  if (
    options?.cloneMaterials ||
    options?.castShadow !== undefined ||
    options?.receiveShadow !== undefined
  ) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (options?.castShadow !== undefined) {
        mesh.castShadow = options.castShadow;
      }
      if (options?.receiveShadow !== undefined) {
        mesh.receiveShadow = options.receiveShadow;
      }
      if (options?.cloneMaterials && mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((mat) => mat.clone());
        } else {
          mesh.material = mesh.material.clone();
        }
      }
    });
  }

  return root;
}

export async function loadTextureAsset(
  relativePath: string,
  options?: {
    srgb?: boolean;
    repeat?: [number, number];
    anisotropy?: number;
    gl?: THREE.WebGLRenderer;
  }
): Promise<THREE.Texture | null> {
  const { path, isKtx2 } = resolveTargetPath(relativePath);
  const srgb = options?.srgb ?? true;
  const repeatX = options?.repeat?.[0] ?? 1;
  const repeatY = options?.repeat?.[1] ?? 1;
  const anisotropy = clampAnisotropy(options?.anisotropy, options?.gl);
  const cacheKey = `${path}|${srgb ? 'srgb' : 'lin'}|${repeatX}x${repeatY}`;

  let cache: RendererResourceCache | null = null;
  let texMap = unscopedTextures;

  if (options?.gl) {
    configureAssetLoaders(options.gl);
    cache = getOrCreateRendererCache(options.gl);
    texMap = cache.textures;
  } else if (isKtx2) {
    // KTX2Loader requires a WebGLRenderer for format support detection.
    return null;
  }

  const existing = texMap.get(cacheKey);
  if (existing) {
    const tex = await existing;
    if (tex && anisotropy > tex.anisotropy) {
      tex.anisotropy = anisotropy;
      tex.needsUpdate = true;
    }
    return tex;
  }

  const url = resolveAssetUrl(path);
  const loadPromise = (async (): Promise<THREE.Texture | null> => {
    activeLoadCount += 1;
    try {
      let texture: THREE.Texture;
      if (isKtx2) {
        if (!cache?.ktx2Loader || !cache.ktx2Supported) {
          return null;
        }
        texture = await cache.ktx2Loader.loadAsync(url);
      } else {
        const loader = new THREE.TextureLoader();
        texture = await loader.loadAsync(url);
      }

      if (cache && cache.disposed) {
        texture.dispose();
        return null;
      }

      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;

      if (cache) {
        cache.resolvedTextures.add(texture);
        totalRendererTexturesCached += 1;
      } else {
        unscopedResolvedTextures.add(texture);
      }

      return texture;
    } catch {
      texMap.delete(cacheKey);
      return null;
    } finally {
      activeLoadCount = Math.max(0, activeLoadCount - 1);
    }
  })();

  texMap.set(cacheKey, loadPromise);
  return loadPromise;
}

export async function loadHdriEnvMap(
  idOrPath: string,
  gl: THREE.WebGLRenderer
): Promise<THREE.Texture | null> {
  if (!gl || !canUsePmremHalfFloat(gl)) {
    return null;
  }

  configureAssetLoaders(gl);
  const cache = getOrCreateRendererCache(gl);
  if (!cache.pmremGenerator) {
    return null;
  }

  const entry = getAssetEntry(idOrPath);
  const relativePath = entry ? entry.path : idOrPath;
  const existing = cache.hdris.get(relativePath);
  if (existing) {
    return existing;
  }

  const url = resolveAssetUrl(relativePath);
  const loadPromise = (async (): Promise<THREE.Texture | null> => {
    activeLoadCount += 1;
    let equirect: THREE.DataTexture | null = null;
    try {
      const rgbeLoader = new RGBELoader();
      equirect = await rgbeLoader.loadAsync(url);

      if (cache.disposed || !cache.pmremGenerator || !canUsePmremHalfFloat(gl)) {
        equirect.dispose();
        return null;
      }

      const renderTarget = cache.pmremGenerator.fromEquirectangular(equirect);
      equirect.dispose();
      equirect = null;

      if (cache.disposed) {
        renderTarget.dispose();
        return null;
      }

      cache.resolvedRenderTargets.add(renderTarget);
      totalRendererHdrisCached += 1;
      return renderTarget.texture;
    } catch {
      if (equirect) {
        equirect.dispose();
      }
      cache.hdris.delete(relativePath);
      return null;
    } finally {
      activeLoadCount = Math.max(0, activeLoadCount - 1);
    }
  })();

  cache.hdris.set(relativePath, loadPromise);
  return loadPromise;
}

export async function loadPbrTextureSet(
  baseId: string,
  tier: TextureTier,
  anisotropy: number,
  repeat?: [number, number],
  gl?: THREE.WebGLRenderer
): Promise<LoadedPbrTextures | null> {
  const entry = getAssetEntry(baseId);
  const maps = entry?.maps ?? {
    albedo: `assets/textures/${baseId}/albedo.webp`,
    albedoLow: `assets/textures/${baseId}/albedo-512.webp`,
    normal: `assets/textures/${baseId}/normal.webp`,
    roughness: `assets/textures/${baseId}/roughness.webp`,
    ao: `assets/textures/${baseId}/ao.webp`
  };

  const wantNormal = tier === 'high' || tier === 'medium';
  const wantRoughness = true;
  const wantAo = tier === 'high';
  const wantMetalness = (tier === 'high' || tier === 'medium') && Boolean(maps.metalness);
  const albedoPath =
    (tier === 'low' || tier === 'medium') && maps.albedoLow ? maps.albedoLow : maps.albedo;

  const [map, normalMap, roughnessMap, aoMap, metalnessMap] = await Promise.all([
    loadTextureAsset(albedoPath, { srgb: true, repeat, anisotropy, gl }),
    wantNormal && maps.normal
      ? loadTextureAsset(maps.normal, { srgb: false, repeat, anisotropy, gl })
      : Promise.resolve(null),
    wantRoughness && maps.roughness
      ? loadTextureAsset(maps.roughness, { srgb: false, repeat, anisotropy, gl })
      : Promise.resolve(null),
    wantAo && maps.ao
      ? loadTextureAsset(maps.ao, { srgb: false, repeat, anisotropy, gl })
      : Promise.resolve(null),
    wantMetalness && maps.metalness
      ? loadTextureAsset(maps.metalness, { srgb: false, repeat, anisotropy, gl })
      : Promise.resolve(null)
  ]);

  if (!map && !normalMap && !roughnessMap && !aoMap && !metalnessMap) {
    return null;
  }

  const result: LoadedPbrTextures = {};
  if (map) result.map = map;
  if (normalMap) result.normalMap = normalMap;
  if (roughnessMap) result.roughnessMap = roughnessMap;
  if (metalnessMap) result.metalnessMap = metalnessMap;
  if (aoMap) {
    aoMap.channel = 0;
    result.aoMap = aoMap;
  }
  return result;
}

export function disposeRendererAssetCache(gl: THREE.WebGLRenderer): void {
  const cache = rendererCaches.get(gl);
  if (!cache || cache.disposed) return;

  cache.disposed = true;
  cache.configured = false;

  totalRendererModelsCached = Math.max(
    0,
    totalRendererModelsCached - cache.resolvedGltfs.size
  );
  for (const gltf of cache.resolvedGltfs) {
    disposeGltfResources(gltf);
  }
  cache.resolvedGltfs.clear();
  totalRendererTexturesCached = Math.max(
    0,
    totalRendererTexturesCached - cache.resolvedTextures.size
  );
  totalRendererHdrisCached = Math.max(
    0,
    totalRendererHdrisCached - cache.resolvedRenderTargets.size
  );

  for (const tex of cache.resolvedTextures) {
    tex.dispose();
  }
  cache.resolvedTextures.clear();

  for (const rt of cache.resolvedRenderTargets) {
    rt.dispose();
  }
  cache.resolvedRenderTargets.clear();

  cache.pmremGenerator?.dispose();
  cache.pmremGenerator = null;

  cache.dracoLoader?.dispose();
  cache.dracoLoader = null;

  cache.ktx2Loader?.dispose();
  cache.ktx2Loader = null;

  cache.models.clear();
  cache.textures.clear();
  cache.hdris.clear();
  rendererCaches.delete(gl);
}

export function disposeAssetCache(): void {
  for (const ref of trackedRenderers) {
    const gl = ref.deref();
    if (gl) {
      disposeRendererAssetCache(gl);
    }
  }
  trackedRenderers.clear();

  for (const gltf of unscopedResolvedGltfs) {
    disposeGltfResources(gltf);
  }
  unscopedResolvedGltfs.clear();
  for (const tex of unscopedResolvedTextures) {
    tex.dispose();
  }
  unscopedResolvedTextures.clear();
  unscopedTextures.clear();
  unscopedModels.clear();

  unscopedDracoLoader?.dispose();
  unscopedDracoLoader = null;
}

export function getAssetLoaderStats(): AssetLoaderStats {
  // Prune any garbage-collected renderer WeakRefs
  for (const ref of trackedRenderers) {
    if (!ref.deref()) {
      trackedRenderers.delete(ref);
    }
  }

  return {
    modelsCached: totalRendererModelsCached + unscopedModels.size,
    texturesCached: totalRendererTexturesCached + unscopedResolvedTextures.size,
    hdrisCached: totalRendererHdrisCached,
    activeLoads: activeLoadCount
  };
}
