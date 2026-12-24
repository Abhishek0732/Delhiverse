import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  populateInstancedMatrices,
  scaleLodDistances,
  selectLodTier
} from './lodHelpers';

describe('lodHelpers', () => {
  it('scales LOD distances by bias while preserving monotonicity and safe defaults', () => {
    const base = { near: 20, mid: 60, far: 120 };

    expect(scaleLodDistances(base, 0.6)).toEqual({ near: 12, mid: 36, far: 72 });
    expect(scaleLodDistances(base, 1.0)).toEqual(base);
    expect(scaleLodDistances(base, -0.5)).toEqual({ near: 0, mid: 0, far: 0 });
    expect(scaleLodDistances(base, Number.NaN)).toEqual(base);

    // Enforces near <= mid <= far even for inverted input thresholds
    expect(scaleLodDistances({ near: 50, mid: 30, far: 20 }, 1.0)).toEqual({
      near: 50,
      mid: 50,
      far: 50
    });
  });

  it('selects LOD tier 0, 1, 2, or 3 (culled) across distance boundaries', () => {
    const thresholds = { near: 25, mid: 70, far: 140 };

    expect(selectLodTier(0, thresholds)).toBe(0);
    expect(selectLodTier(24.99, thresholds)).toBe(0);
    expect(selectLodTier(25, thresholds)).toBe(1);
    expect(selectLodTier(69.99, thresholds)).toBe(1);
    expect(selectLodTier(70, thresholds)).toBe(2);
    expect(selectLodTier(139.99, thresholds)).toBe(2);
    expect(selectLodTier(140, thresholds)).toBe(3);
    expect(selectLodTier(Number.POSITIVE_INFINITY, thresholds)).toBe(3);
    expect(selectLodTier(Number.NaN, thresholds)).toBe(3);
  });

  it('populates instanced matrices, compacts mesh.count, updates colors, and computes boundingSphere', () => {
    const geometry = new THREE.BoxGeometry(2, 2, 2);
    const material = new THREE.MeshStandardMaterial();
    const mesh = new THREE.InstancedMesh(geometry, material, 5);
    const initialMatrixVersion = mesh.instanceMatrix.version;

    populateInstancedMatrices(mesh, [
      { position: [10, 0, -20], rotation: [0, Math.PI / 2, 0], scale: [1, 2, 1], color: '#ff5500' },
      { position: [-15, 3, 40], color: '#00aaff' }
    ]);

    expect(mesh.count).toBe(2);
    expect(mesh.instanceMatrix.version).toBeGreaterThan(initialMatrixVersion);
    expect(mesh.instanceColor).not.toBeNull();
    expect(mesh.instanceColor!.version).toBeGreaterThan(0);

    const matrix = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    mesh.getMatrixAt(0, matrix);
    matrix.decompose(pos, quat, scale);
    expect(pos.x).toBeCloseTo(10, 5);
    expect(pos.y).toBeCloseTo(0, 5);
    expect(pos.z).toBeCloseTo(-20, 5);
    expect(scale.y).toBeCloseTo(2, 5);

    const color = new THREE.Color();
    mesh.getColorAt(1, color);
    expect(color.getHexString()).toBe('00aaff');

    expect(mesh.boundingSphere).not.toBeNull();
    expect(mesh.boundingSphere!.radius).toBeGreaterThan(20);

    // Clamps to capacity when transforms exceed InstancedMesh capacity
    const overflowTransforms = Array.from({ length: 8 }, (_, idx) => ({
      position: [idx * 5, 0, 0] as [number, number, number]
    }));
    populateInstancedMatrices(mesh, overflowTransforms);
    expect(mesh.count).toBe(5);

    geometry.dispose();
    material.dispose();
  });
});
