import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ASSET_CATALOG,
  getAssetEntry,
  resolveAssetUrl,
  resolveDecoderAbsoluteUrl
} from './assetCatalog';

interface NodeFsModule {
  existsSync(filePath: string): boolean;
  statSync(filePath: string): { size: number };
}

interface NodePathModule {
  dirname(p: string): string;
  resolve(...paths: string[]): string;
  join(...paths: string[]): string;
}

interface NodeUrlModule {
  fileURLToPath(url: string): string;
}

const OPEN_LICENSE_ALLOWLIST = new Set(['CC0-1.0', 'CC-BY-4.0', 'MIT', 'Apache-2.0']);

describe('assetCatalog', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete (globalThis as { document?: unknown }).document;
  });

  it('resolves asset URLs cleanly for ./ and /delhiverse/ base paths', () => {
    vi.stubEnv('BASE_URL', './');
    expect(resolveAssetUrl('assets/models/auto.glb')).toBe('./assets/models/auto.glb');
    expect(resolveAssetUrl('./assets/models/auto.glb')).toBe('./assets/models/auto.glb');
    expect(resolveAssetUrl('/assets/models/auto.glb')).toBe('./assets/models/auto.glb');

    vi.stubEnv('BASE_URL', '/delhiverse/');
    expect(resolveAssetUrl('assets/hdri/golden-delhi-1k.hdr')).toBe(
      '/delhiverse/assets/hdri/golden-delhi-1k.hdr'
    );
    expect(resolveAssetUrl('/assets/hdri/golden-delhi-1k.hdr')).toBe(
      '/delhiverse/assets/hdri/golden-delhi-1k.hdr'
    );

    // Normalizes missing trailing slash
    vi.stubEnv('BASE_URL', '/delhiverse');
    expect(resolveAssetUrl('assets/textures/asphalt/albedo.jpg')).toBe(
      '/delhiverse/assets/textures/asphalt/albedo.jpg'
    );
  });

  it('resolves decoder absolute URLs against document.baseURI for Web Workers', () => {
    (globalThis as { document?: { baseURI: string } }).document = {
      baseURI: 'https://example.com/delhiverse/index.html'
    };
    vi.stubEnv('BASE_URL', './');
    expect(resolveDecoderAbsoluteUrl('assets/decoders/draco/')).toBe(
      'https://example.com/delhiverse/assets/decoders/draco/'
    );

    (globalThis as { document?: { baseURI: string } }).document = {
      baseURI: 'https://example.com/index.html'
    };
    vi.stubEnv('BASE_URL', '/delhiverse/');
    expect(resolveDecoderAbsoluteUrl('assets/decoders/basis/')).toBe(
      'https://example.com/delhiverse/assets/decoders/basis/'
    );
  });

  it('resolves direct IDs and aliases via getAssetEntry', () => {
    expect(getAssetEntry('hdri-golden')?.id).toBe('hdri-golden');
    expect(getAssetEntry('golden')?.id).toBe('hdri-golden');
    expect(getAssetEntry('golden-delhi')?.id).toBe('hdri-golden');
    expect(getAssetEntry('golden-delhi-1k')?.id).toBe('hdri-golden');

    expect(getAssetEntry('dusk')?.id).toBe('hdri-dusk');
    expect(getAssetEntry('dusk-delhi')?.id).toBe('hdri-dusk');
    expect(getAssetEntry('dusk-delhi-1k')?.id).toBe('hdri-dusk');

    expect(getAssetEntry('night')?.id).toBe('hdri-night');
    expect(getAssetEntry('night-delhi')?.id).toBe('hdri-night');
    expect(getAssetEntry('night-delhi-1k')?.id).toBe('hdri-night');

    expect(getAssetEntry('asphalt-dry')?.id).toBe('asphalt');
    expect(getAssetEntry('asphalt-wet')?.id).toBe('asphalt');
    expect(getAssetEntry('grass-vista')?.id).toBe('grass');
    expect(getAssetEntry('bark-tree')?.id).toBe('bark');

    expect(getAssetEntry('non-existent-asset')).toBeUndefined();
  });

  it('ensures every catalog entry has valid open license metadata and all referenced files exist under public/', async () => {
    const fsSpecifier = 'node:fs';
    const pathSpecifier = 'node:path';
    const urlSpecifier = 'node:url';
    const fs = (await import(/* @vite-ignore */ fsSpecifier)) as NodeFsModule;
    const path = (await import(/* @vite-ignore */ pathSpecifier)) as NodePathModule;
    const { fileURLToPath } = (await import(/* @vite-ignore */ urlSpecifier)) as NodeUrlModule;

    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const publicDir = path.resolve(testDir, '../../../public');

    const entries = Object.values(ASSET_CATALOG);
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      expect(entry.license.trim().length).toBeGreaterThan(0);
      expect(OPEN_LICENSE_ALLOWLIST.has(entry.license)).toBe(true);
      expect(entry.attribution.trim().length).toBeGreaterThan(0);
      expect(entry.sourceUrl).toMatch(/^https?:\/\//);

      const referencedPaths = [
        entry.path,
        ...(entry.maps ? Object.values(entry.maps).filter((p): p is string => Boolean(p)) : [])
      ];

      for (const relPath of referencedPaths) {
        const diskPath = path.join(publicDir, relPath);
        expect(fs.existsSync(diskPath), `Missing asset file on disk: ${diskPath}`).toBe(true);
        expect(fs.statSync(diskPath).size, `Empty asset file on disk: ${diskPath}`).toBeGreaterThan(0);
      }
    }
  });
});
