import { describe, expect, it } from 'vitest';
import { ASSET_CATALOG } from './assetCatalog';
import { resolveQualityPreset } from '../platform/qualityPresets';
import { OUTER_DISTRICT_ZONES, type DistrictZoneSpec } from '../world/worldData';
import { resolveLoadedDistrictZones } from '../world/worldStreaming';

interface NodeFsModule {
  existsSync(filePath: string): boolean;
  readdirSync(
    dirPath: string,
    options: { withFileTypes: true }
  ): Array<{ name: string; isDirectory(): boolean; isFile(): boolean }>;
  readFileSync(filePath: string, encoding: string): string;
  statSync(filePath: string): { size: number };
}

interface NodePathModule {
  dirname(p: string): string;
  join(...paths: string[]): string;
  relative(from: string, to: string): string;
  resolve(...paths: string[]): string;
}

interface NodeUrlModule {
  fileURLToPath(url: string): string;
}

async function getNodeBuiltins(): Promise<{
  fs: NodeFsModule;
  path: NodePathModule;
  fileURLToPath: (url: string) => string;
}> {
  const fsSpecifier = 'node:fs';
  const pathSpecifier = 'node:path';
  const urlSpecifier = 'node:url';
  const fs = (await import(/* @vite-ignore */ fsSpecifier)) as NodeFsModule;
  const path = (await import(/* @vite-ignore */ pathSpecifier)) as NodePathModule;
  const { fileURLToPath } = (await import(/* @vite-ignore */ urlSpecifier)) as NodeUrlModule;
  return { fs, path, fileURLToPath };
}

function collectFilesRecursive(
  fs: NodeFsModule,
  path: NodePathModule,
  dir: string
): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fs, path, full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

describe('pipelineIntegrity', () => {
  it('ensures every file under public/assets/{models,textures,hdri}/ is registered in ASSET_CATALOG with zero orphans', async () => {
    const { fs, path, fileURLToPath } = await getNodeBuiltins();
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.resolve(testDir, '../../../public');
    const assetsDir = path.join(publicDir, 'assets');

    const registeredPaths = new Set<string>();
    for (const entry of Object.values(ASSET_CATALOG)) {
      registeredPaths.add(entry.path.replace(/\\/g, '/'));
      if (entry.maps) {
        for (const mapPath of Object.values(entry.maps)) {
          if (mapPath) {
            registeredPaths.add(mapPath.replace(/\\/g, '/'));
          }
        }
      }
    }

    const assetSubdirs = ['models', 'textures', 'hdri'];
    const diskFiles: string[] = [];
    for (const sub of assetSubdirs) {
      diskFiles.push(...collectFilesRecursive(fs, path, path.join(assetsDir, sub)));
    }

    expect(diskFiles.length).toBeGreaterThan(0);

    const unattributed: string[] = [];
    for (const absPath of diskFiles) {
      const rel = path.relative(publicDir, absPath).replace(/\\/g, '/');
      if (!registeredPaths.has(rel)) {
        unattributed.push(rel);
      }
    }

    expect(unattributed, `Orphan unattributed assets on disk: ${unattributed.join(', ')}`).toEqual(
      []
    );
  });

  it('enforces the 25 MB total payload cap on public/assets/ and documents all assets in docs/ASSETS.md', async () => {
    const { fs, path, fileURLToPath } = await getNodeBuiltins();
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const publicAssetsDir = path.resolve(testDir, '../../../public/assets');
    const docsAssetsPath = path.resolve(testDir, '../../../../docs/ASSETS.md');

    const allAssetFiles = collectFilesRecursive(fs, path, publicAssetsDir);
    let totalBytes = 0;
    for (const file of allAssetFiles) {
      totalBytes += fs.statSync(file).size;
    }

    expect(totalBytes).toBeGreaterThan(0);
    expect(totalBytes).toBeLessThanOrEqual(25 * 1024 * 1024);

    if (fs.existsSync(docsAssetsPath)) {
      const docsContent = fs.readFileSync(docsAssetsPath, 'utf8');
      for (const entry of Object.values(ASSET_CATALOG)) {
        expect(docsContent).toContain(entry.path);
        expect(docsContent).toContain(entry.license);
      }
    }
  });

  it('contains zero external runtime URLs (http:// or https://) in assetLoader.ts or pbrMaterials.ts', async () => {
    const { fs, path, fileURLToPath } = await getNodeBuiltins();
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const assetLoaderPath = path.resolve(testDir, './assetLoader.ts');
    const pbrMaterialsPath = path.resolve(testDir, '../environment/pbrMaterials.ts');

    const assetLoaderSrc = fs.readFileSync(assetLoaderPath, 'utf8');
    const pbrMaterialsSrc = fs.readFileSync(pbrMaterialsPath, 'utf8');

    expect(assetLoaderSrc).not.toMatch(/https?:\/\//i);
    expect(pbrMaterialsSrc).not.toMatch(/https?:\/\//i);
  });

  it('keeps resolveQualityPreset within safe DPR and cap bounds under extreme or invalid inputs', () => {
    const mobileTouch = { isMobileOrTabletSize: true, hasTouch: true };
    const desktop = { isMobileOrTabletSize: false, hasTouch: false };

    const boundaryCases = [
      resolveQualityPreset('low', 0, desktop, 1),
      resolveQualityPreset('low', -2, mobileTouch, 2),
      resolveQualityPreset('medium', Number.NaN, mobileTouch, Number.NaN),
      resolveQualityPreset('medium', Number.POSITIVE_INFINITY, desktop, 4),
      resolveQualityPreset('high', 1, mobileTouch, 4),
      resolveQualityPreset('high', 1, desktop, 4),
      resolveQualityPreset('high', 0, mobileTouch, 0),
      resolveQualityPreset('high', 10, mobileTouch, 4),
      resolveQualityPreset('high', 1, desktop, -3)
    ];

    for (const preset of boundaryCases) {
      expect(Number.isFinite(preset.dpr)).toBe(true);
      expect(preset.dpr).toBeGreaterThanOrEqual(0.5);
      expect(preset.dpr).toBeLessThanOrEqual(preset.maxDpr);
      expect(preset.maxAiVehiclesCap).toBeGreaterThan(0);
      expect(preset.maxAiVehiclesCap).toBeLessThanOrEqual(16);
      expect(preset.maxPedestriansCap).toBeGreaterThan(0);
      expect(preset.maxPedestriansCap).toBeLessThanOrEqual(19);
      expect(preset.maxShoppersCap).toBeGreaterThan(0);
      expect(preset.maxShoppersCap).toBeLessThanOrEqual(38);
      expect(preset.maxInstancedTrees).toBeGreaterThan(0);
      expect(preset.maxInstancedTrees).toBeLessThanOrEqual(160);
      expect(preset.lodDistanceBias).toBeGreaterThan(0);
      expect(preset.lodDistanceBias).toBeLessThanOrEqual(1);
    }

    // Extreme DPR = 4 strictly respects device maxDpr ceiling
    expect(resolveQualityPreset('high', 1, mobileTouch, 4).dpr).toBe(1.65);
    expect(resolveQualityPreset('high', 1, mobileTouch, 4).maxDpr).toBe(1.65);
    expect(resolveQualityPreset('high', 1, desktop, 4).dpr).toBe(2.0);
    expect(resolveQualityPreset('high', 1, desktop, 4).maxDpr).toBe(2.0);

    // Zero renderScale or zero DPR clamps cleanly to floor 0.5 (never 0 or NaN)
    expect(resolveQualityPreset('medium', 0, desktop, 2).dpr).toBe(0.5);
    expect(resolveQualityPreset('medium', 1, mobileTouch, 0).dpr).toBe(1);
  });

  it('handles NaN coordinates and zero/negative/tiny radiusScale in resolveLoadedDistrictZones without crashing or breaking unloadRadius > loadRadius', () => {
    const preloaded = new Set(OUTER_DISTRICT_ZONES.map((z) => z.id));

    // NaN / Infinity player coordinates never throw and never falsely match zones
    const nanBoth = resolveLoadedDistrictZones(
      Number.NaN,
      Number.NaN,
      preloaded,
      OUTER_DISTRICT_ZONES,
      1
    );
    expect(nanBoth.size).toBe(0);

    const nanX = resolveLoadedDistrictZones(
      Number.NaN,
      24,
      preloaded,
      OUTER_DISTRICT_ZONES,
      0.5
    );
    expect(nanX.size).toBe(0);

    const infPos = resolveLoadedDistrictZones(
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      preloaded,
      OUTER_DISTRICT_ZONES,
      1
    );
    expect(infPos.size).toBe(0);

    // Zero, negative, and NaN radiusScale fall back safely to scale=1 without crashing
    for (const badScale of [0, -1, -0.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
      const atSpawn = resolveLoadedDistrictZones(
        0,
        24,
        new Set(),
        OUTER_DISTRICT_ZONES,
        badScale
      );
      const baseline = resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES, 1);
      expect(atSpawn).toEqual(baseline);
    }

    // Verify unloadRadius > loadRadius hysteresis invariant holds across tiny and preset scales
    const syntheticZone: DistrictZoneSpec = {
      id: 'test-zone',
      district: 'red-fort',
      center: [0, 0],
      loadRadius: 120,
      unloadRadius: 125
    };

    for (const scale of [0.01, 0.36, 0.48, 0.72, 1]) {
      const effectiveLoad = scale === 1 ? 120 : Math.max(100, 120 * scale);
      const effectiveUnload = scale === 1 ? 125 : Math.max(effectiveLoad + 15, 125 * scale);
      expect(effectiveUnload).toBeGreaterThan(effectiveLoad);

      // Probe midpoint strictly between loadRadius and unloadRadius
      const midDist = (effectiveLoad + effectiveUnload) / 2;
      const fromUnloaded = resolveLoadedDistrictZones(
        midDist,
        0,
        new Set(),
        [syntheticZone],
        scale
      );
      const fromLoaded = resolveLoadedDistrictZones(
        midDist,
        0,
        new Set(['test-zone']),
        [syntheticZone],
        scale
      );

      expect(fromUnloaded.has('test-zone')).toBe(false);
      expect(fromLoaded.has('test-zone')).toBe(true);
    }
  });
});
