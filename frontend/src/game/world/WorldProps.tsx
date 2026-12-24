import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TimeOfDay } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getMarketSignTexture } from '../environment/proceduralTextures';
import { clampCapByPreset, type TextureTier } from '../platform/qualityPresets';
import {
  PLAYER_SPAWN,
  type BusStopSpec,
  type KioskSpec,
  type ZebraCrossingSpec
} from './worldData';

function mergeNonIndexedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((geo) => {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!nonIdx.attributes.normal) {
      nonIdx.computeVertexNormals();
    }
    geo.dispose();
    return nonIdx;
  });

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  if (!merged) {
    return new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }
  return merged;
}

function displaceOrganicFoliage(geo: THREE.BufferGeometry, amplitude: number, seed: number): void {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.1 + seed) * Math.cos(z * 1.9 - seed * 0.5) +
      0.5 * Math.sin((y + x) * 2.7 + seed * 1.3);
    const factor = 1 + (n / 1.5) * amplitude;
    pos.setXYZ(i, x * factor, y * (1 + (n / 1.5) * amplitude * 0.65), z * factor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function createBevelledCurbGeometry(): THREE.BufferGeometry {
  // Unit 1x0.18x1 bevelled curb profile extruded along Z (-0.5..0.5)
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 0.12);
  shape.lineTo(0.38, 0.18);
  shape.lineTo(-0.38, 0.18);
  shape.lineTo(-0.5, 0.12);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    steps: 1
  });
  extrude.translate(0, 0, -0.5);
  extrude.computeVertexNormals();
  return extrude;
}

const TREE_FOLIAGE_PALETTE = ['#2f5d2e', '#3a6b35', '#46793c', '#294e28'] as const;
const TREE_UPPER_PALETTE = ['#3b7037', '#4a7f40', '#336131', '#42753a'] as const;

export interface TreeRowProps {
  positions: Array<[number, number, number]>;
  maxInstancedTrees?: number;
  anisotropy?: number;
  textureTier?: TextureTier;
}

/**
 * Instanced Delhi avenue trees (neem / jamun / ashoka silhouette):
 * 3 InstancedMesh draw calls total (bark trunk+limbs + 2 layered foliage crowns)
 * while preserving 1:1 per-tree Rapier CylinderColliders.
 */
export function TreeRow({
  positions,
  maxInstancedTrees,
  anisotropy = 4,
  textureTier = 'medium'
}: TreeRowProps) {
  const gl = useThree((s) => s.gl);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownMainRef = useRef<THREE.InstancedMesh>(null);
  const crownTopRef = useRef<THREE.InstancedMesh>(null);

  const activePositions = useMemo(() => {
    const cap =
      maxInstancedTrees !== undefined
        ? clampCapByPreset(positions.length, maxInstancedTrees)
        : positions.length;
    if (cap >= positions.length) return positions;
    return [...positions]
      .sort((a, b) => {
        const da = (a[0] - PLAYER_SPAWN.x) ** 2 + (a[2] - PLAYER_SPAWN.z) ** 2;
        const db = (b[0] - PLAYER_SPAWN.x) ** 2 + (b[2] - PLAYER_SPAWN.z) ** 2;
        return da - db;
      })
      .slice(0, cap);
  }, [positions, maxInstancedTrees]);

  const barkMat = useMemo(
    () => getSharedPbrMaterial('bark-tree', { gl, anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  const localAssets = useMemo(() => {
    // Tapered trunk with root flare + 3 lower diverging branch stubs
    const rootFlare = new THREE.CylinderGeometry(0.36, 0.56, 0.7, 8);
    rootFlare.translate(0, 0.35, 0);

    const trunkMain = new THREE.CylinderGeometry(0.22, 0.38, 4.0, 8);
    trunkMain.translate(0, 2.25, 0);

    const branchAngles = [0.2, 2.25, 4.35];
    const branchParts = branchAngles.map((ang, idx) => {
      const b = new THREE.CylinderGeometry(0.1, 0.18, 1.85, 6);
      b.translate(0, 0.9, 0);
      b.rotateZ(0.52 + idx * 0.04);
      b.rotateY(ang);
      b.translate(0, 3.45, 0);
      return b;
    });

    const trunkGeo = mergeNonIndexedParts([rootFlare, trunkMain, ...branchParts]);

    // Primary broad organic foliage crown
    const mainLobe = new THREE.IcosahedronGeometry(2.35, 1);
    mainLobe.translate(0, 5.15, 0);
    const leftLobe = new THREE.IcosahedronGeometry(1.55, 1);
    leftLobe.translate(-1.15, 4.75, 0.55);
    const rightLobe = new THREE.IcosahedronGeometry(1.6, 1);
    rightLobe.translate(1.1, 4.85, -0.55);
    const crownMainGeo = mergeNonIndexedParts([mainLobe, leftLobe, rightLobe]);
    displaceOrganicFoliage(crownMainGeo, 0.16, 1.7);

    // Secondary upper layered crown
    const topCenter = new THREE.IcosahedronGeometry(1.65, 1);
    topCenter.translate(0.15, 6.45, 0.15);
    const topSide = new THREE.IcosahedronGeometry(1.28, 1);
    topSide.translate(-0.7, 5.95, -0.45);
    const crownTopGeo = mergeNonIndexedParts([topCenter, topSide]);
    displaceOrganicFoliage(crownTopGeo, 0.18, 4.3);

    const crownMainMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.0
    });
    const crownTopMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.0
    });

    return { trunkGeo, crownMainGeo, crownTopGeo, crownMainMat, crownTopMat };
  }, []);

  useEffect(() => {
    return () => {
      localAssets.trunkGeo.dispose();
      localAssets.crownMainGeo.dispose();
      localAssets.crownTopGeo.dispose();
      localAssets.crownMainMat.dispose();
      localAssets.crownTopMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    const trunkTransforms: InstancedTransform[] = [];
    const mainTransforms: InstancedTransform[] = [];
    const topTransforms: InstancedTransform[] = [];

    for (let i = 0; i < activePositions.length; i++) {
      const [x, y, z] = activePositions[i];
      const yaw = ((i * 1.6180339) % 1) * Math.PI * 2;
      const scaleXZ = 0.9 + ((i * 37) % 11) * 0.022;
      const scaleY = 0.92 + ((i * 53) % 9) * 0.025;

      trunkTransforms.push({
        position: [x, y, z],
        rotation: [0, yaw, 0],
        scale: [scaleXZ, scaleY, scaleXZ]
      });
      mainTransforms.push({
        position: [x, y, z],
        rotation: [0, yaw, 0],
        scale: [scaleXZ, scaleY, scaleXZ],
        color: TREE_FOLIAGE_PALETTE[i % TREE_FOLIAGE_PALETTE.length]
      });
      topTransforms.push({
        position: [x, y, z],
        rotation: [0, yaw + 0.7, 0],
        scale: [scaleXZ * 0.98, scaleY * 1.02, scaleXZ * 0.98],
        color: TREE_UPPER_PALETTE[(i + 1) % TREE_UPPER_PALETTE.length]
      });
    }

    if (trunkRef.current) {
      populateInstancedMatrices(trunkRef.current, trunkTransforms);
    }
    if (crownMainRef.current) {
      populateInstancedMatrices(crownMainRef.current, mainTransforms);
    }
    if (crownTopRef.current) {
      populateInstancedMatrices(crownTopRef.current, topTransforms);
    }
  }, [activePositions, textureTier]);

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[localAssets.trunkGeo, barkMat, Math.max(1, activePositions.length)]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={crownMainRef}
        args={[localAssets.crownMainGeo, localAssets.crownMainMat, Math.max(1, activePositions.length)]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      {textureTier !== 'low' && (
        <instancedMesh
          ref={crownTopRef}
          args={[localAssets.crownTopGeo, localAssets.crownTopMat, Math.max(1, activePositions.length)]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      )}

      {activePositions.map(([x, y, z], index) => (
        <RigidBody key={index} type="fixed" colliders={false} position={[x, y, z]}>
          <CylinderCollider args={[2.2, 0.45]} position={[0, 2.2, 0]} />
        </RigidBody>
      ))}
    </group>
  );
}

export interface StreetLampRowProps {
  positions: Array<[number, number, number]>;
  lampIntensity: number;
  timeOfDay?: TimeOfDay;
  enableStreetlightPools?: boolean;
  anisotropy?: number;
  textureTier?: TextureTier;
}

/**
 * Heritage Lutyens Delhi streetlamps + night ground pools (4 InstancedMesh draw calls total,
 * zero per-lamp PointLights) with 1:1 per-lamp Rapier CylinderColliders.
 */
export function StreetLampRow({
  positions,
  lampIntensity,
  timeOfDay = 'golden',
  enableStreetlightPools = true,
  anisotropy = 4,
  textureTier = 'medium'
}: StreetLampRowProps) {
  const gl = useThree((s) => s.gl);
  const postRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const globeRef = useRef<THREE.InstancedMesh>(null);
  const poolRef = useRef<THREE.InstancedMesh>(null);

  const showPools =
    enableStreetlightPools && (timeOfDay === 'dusk' || timeOfDay === 'night');

  const metalMat = useMemo(
    () => getSharedPbrMaterial('metal-dark', { gl, anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );
  const poolMat = useMemo(
    () => getSharedPbrMaterial('lamp-ground-pool', { gl }),
    [gl]
  );

  const localAssets = useMemo(() => {
    // 1) Cast-iron fluted pedestal base + tapered post
    const plinth = new THREE.CylinderGeometry(0.28, 0.36, 0.45, 10);
    plinth.translate(0, 0.225, 0);
    const flutedBase = new THREE.CylinderGeometry(0.2, 0.28, 0.75, 10);
    flutedBase.translate(0, 0.825, 0);
    const collar = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10);
    collar.translate(0, 1.25, 0);
    const post = new THREE.CylinderGeometry(0.09, 0.16, 5.25, 8);
    post.translate(0, 3.92, 0);
    const postGeo = mergeNonIndexedParts([plinth, flutedBase, collar, post]);

    // 2) Curved heritage bracket arm + lantern housing cap (pointing +X in local space)
    const bracketStem = new THREE.BoxGeometry(0.95, 0.1, 0.1);
    bracketStem.rotateZ(0.24);
    bracketStem.translate(0.45, 6.52, 0);
    const scrollBrace = new THREE.BoxGeometry(0.62, 0.07, 0.07);
    scrollBrace.rotateZ(0.62);
    scrollBrace.translate(0.26, 6.18, 0);
    const lanternCap = new THREE.ConeGeometry(0.32, 0.28, 8);
    lanternCap.translate(0.88, 6.62, 0);
    const lanternRim = new THREE.CylinderGeometry(0.25, 0.28, 0.08, 8);
    lanternRim.translate(0.88, 6.46, 0);
    const armGeo = mergeNonIndexedParts([bracketStem, scrollBrace, lanternCap, lanternRim]);

    // 3) Warm glowing glass lantern globe
    const globeCyl = new THREE.CylinderGeometry(0.19, 0.14, 0.34, 10);
    globeCyl.translate(0.88, 6.26, 0);
    const globeTip = new THREE.SphereGeometry(0.15, 8, 6);
    globeTip.translate(0.88, 6.08, 0);
    const globeGeo = mergeNonIndexedParts([globeCyl, globeTip]);

    // 4) Ground light pool decal plane
    const poolGeo = new THREE.PlaneGeometry(6.8, 6.8);

    const globeMat = new THREE.MeshStandardMaterial({
      color: '#fff3cf',
      emissive: '#ffd080',
      emissiveIntensity: lampIntensity,
      roughness: 0.22,
      metalness: 0.05
    });

    return { postGeo, armGeo, globeGeo, poolGeo, globeMat };
  }, []);

  useEffect(() => {
    localAssets.globeMat.emissiveIntensity = lampIntensity;
  }, [localAssets.globeMat, lampIntensity]);

  useEffect(() => {
    return () => {
      localAssets.postGeo.dispose();
      localAssets.armGeo.dispose();
      localAssets.globeGeo.dispose();
      localAssets.poolGeo.dispose();
      localAssets.globeMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    const postTransforms: InstancedTransform[] = [];
    const armTransforms: InstancedTransform[] = [];
    const poolTransforms: InstancedTransform[] = [];

    for (const [x, y, z] of positions) {
      // Point lantern arm inward toward Kartavya Path center (x = 0)
      const rotY = x < 0 ? 0 : Math.PI;
      const inwardOffset = x < 0 ? 0.88 : -0.88;

      postTransforms.push({ position: [x, y, z], rotation: [0, rotY, 0] });
      armTransforms.push({ position: [x, y, z], rotation: [0, rotY, 0] });
      poolTransforms.push({
        position: [x + inwardOffset, y + 0.048, z],
        rotation: [-Math.PI / 2, 0, 0]
      });
    }

    if (postRef.current) populateInstancedMatrices(postRef.current, postTransforms);
    if (armRef.current) populateInstancedMatrices(armRef.current, armTransforms);
    if (globeRef.current) populateInstancedMatrices(globeRef.current, armTransforms);
    if (poolRef.current && showPools) {
      populateInstancedMatrices(poolRef.current, poolTransforms);
    }
  }, [positions, showPools]);

  return (
    <group>
      <instancedMesh
        ref={postRef}
        args={[localAssets.postGeo, metalMat, Math.max(1, positions.length)]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={armRef}
        args={[localAssets.armGeo, metalMat, Math.max(1, positions.length)]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={globeRef}
        args={[localAssets.globeGeo, localAssets.globeMat, Math.max(1, positions.length)]}
        frustumCulled={false}
      />
      {showPools && (
        <instancedMesh
          ref={poolRef}
          args={[localAssets.poolGeo, poolMat, Math.max(1, positions.length)]}
          frustumCulled={false}
        />
      )}

      {positions.map(([x, y, z], index) => (
        <RigidBody key={index} type="fixed" colliders={false} position={[x, y, z]}>
          <CylinderCollider args={[3.2, 0.22]} position={[0, 3.2, 0]} />
        </RigidBody>
      ))}
    </group>
  );
}

/**
 * Instanced heritage teakwood & sandstone promenade benches (2 draw calls total,
 * preserving per-bench CuboidColliders 1:1).
 */
export function PromenadeBenchRow({
  benches,
  anisotropy = 4,
  textureTier = 'medium'
}: {
  benches: Array<{ pos: [number, number, number]; rotY: number }>;
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  const gl = useThree((s) => s.gl);
  const woodRef = useRef<THREE.InstancedMesh>(null);
  const legsRef = useRef<THREE.InstancedMesh>(null);

  const stoneMat = useMemo(
    () => getSharedPbrMaterial('sandstone-red', { gl, repeat: [1, 1], anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  const localAssets = useMemo(() => {
    const slatFront = new THREE.BoxGeometry(2.2, 0.06, 0.18);
    slatFront.translate(0, 0.45, 0.2);
    const slatMid = new THREE.BoxGeometry(2.2, 0.06, 0.18);
    slatMid.translate(0, 0.45, 0);
    const slatRear = new THREE.BoxGeometry(2.2, 0.06, 0.18);
    slatRear.translate(0, 0.45, -0.2);
    const backLow = new THREE.BoxGeometry(2.2, 0.18, 0.07);
    backLow.translate(0, 0.65, -0.27);
    const backHigh = new THREE.BoxGeometry(2.2, 0.18, 0.07);
    backHigh.translate(0, 0.87, -0.27);
    const woodGeo = mergeNonIndexedParts([slatFront, slatMid, slatRear, backLow, backHigh]);

    const legL = new THREE.BoxGeometry(0.24, 0.44, 0.58);
    legL.translate(-0.85, 0.22, 0);
    const legR = new THREE.BoxGeometry(0.24, 0.44, 0.58);
    legR.translate(0.85, 0.22, 0);
    const legsGeo = mergeNonIndexedParts([legL, legR]);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#8b5a3c', roughness: 0.78 });
    return { woodGeo, legsGeo, woodMat };
  }, []);

  useEffect(() => {
    return () => {
      localAssets.woodGeo.dispose();
      localAssets.legsGeo.dispose();
      localAssets.woodMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    const transforms: InstancedTransform[] = benches.map((b) => ({
      position: b.pos,
      rotation: [0, b.rotY, 0]
    }));
    if (woodRef.current) populateInstancedMatrices(woodRef.current, transforms);
    if (legsRef.current) populateInstancedMatrices(legsRef.current, transforms);
  }, [benches, textureTier]);

  return (
    <group>
      {textureTier !== 'low' && (
        <>
          <instancedMesh
            ref={woodRef}
            args={[localAssets.woodGeo, localAssets.woodMat, Math.max(1, benches.length)]}
            castShadow
            receiveShadow
            frustumCulled={false}
          />
          <instancedMesh
            ref={legsRef}
            args={[localAssets.legsGeo, stoneMat, Math.max(1, benches.length)]}
            castShadow
            receiveShadow
            frustumCulled={false}
          />
        </>
      )}

      {benches.map((b, idx) => (
        <RigidBody
          key={idx}
          type="fixed"
          colliders={false}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
        >
          <CuboidCollider args={[1.1, 0.45, 0.35]} position={[0, 0.45, 0]} />
        </RigidBody>
      ))}
    </group>
  );
}

/**
 * Instanced bevelled granite/sandstone curb borders flanking Kartavya Path
 * plus subtle central boulevard divider kerbs on outer avenues (1 InstancedMesh draw call).
 */
export function KartavyaCurbBorders({
  anisotropy = 4,
  textureTier = 'medium'
}: {
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  const gl = useThree((s) => s.gl);
  const curbRef = useRef<THREE.InstancedMesh>(null);

  const stoneMat = useMemo(
    () => getSharedPbrMaterial('sandstone-buff', { gl, repeat: [1, 10], anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  const curbGeo = useMemo(() => createBevelledCurbGeometry(), []);

  useEffect(() => {
    return () => {
      curbGeo.dispose();
    };
  }, [curbGeo]);

  const segments = useMemo<InstancedTransform[]>(
    () => [
      // Kartavya Path bevelled walkway curbs (clear of intersections z=-15, 65, -95, 149)
      { position: [-12.18, 0, 25], scale: [0.42, 1, 60] },
      { position: [12.18, 0, 25], scale: [0.42, 1, 60] },
      { position: [-12.18, 0, 107], scale: [0.42, 1, 64] },
      { position: [12.18, 0, 107], scale: [0.42, 1, 64] },
      { position: [-12.18, 0, -31.5], scale: [0.42, 1, 14] },
      { position: [12.18, 0, -31.5], scale: [0.42, 1, 14] },
      // Subtle central boulevard divider kerbs on outer avenues (x = ±99),
      // clear of intersections z=-15, 65, -95, -156, 149 and clear of spawn (0,24) & vehicle (7,14)
      { position: [-99, 0, -85.5], scale: [0.44, 0.72, 110] },
      { position: [99, 0, -85.5], scale: [0.44, 0.72, 110] },
      { position: [-99, 0, 25], scale: [0.44, 0.72, 50] },
      { position: [99, 0, 25], scale: [0.44, 0.72, 50] },
      { position: [-99, 0, 107], scale: [0.44, 0.72, 54] },
      { position: [99, 0, 107], scale: [0.44, 0.72, 54] }
    ],
    []
  );

  useEffect(() => {
    if (curbRef.current) {
      populateInstancedMatrices(curbRef.current, segments);
    }
  }, [segments]);

  return (
    <instancedMesh
      ref={curbRef}
      args={[curbGeo, stoneMat, segments.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
    />
  );
}

function KioskUnit({
  kiosk,
  glow,
  textureTier = 'medium'
}: {
  kiosk: KioskSpec;
  glow: number;
  textureTier?: TextureTier;
}) {
  const signTex = useMemo(
    () => getMarketSignTexture(kiosk.title, kiosk.subtitle, kiosk.signBg),
    [kiosk.title, kiosk.subtitle, kiosk.signBg]
  );

  return (
    <group position={kiosk.pos} rotation={[0, kiosk.rotY, 0]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 2.9, 2.4]} />
          <meshStandardMaterial color="#e7dfd5" roughness={0.82} />
        </mesh>
      </RigidBody>
      {textureTier !== 'low' && (
        <>
          <mesh position={[0, 3.05, 0.35]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[3.8, 0.18, 1.9]} />
            <meshStandardMaterial color={kiosk.awningColor} roughness={0.65} />
          </mesh>
          <mesh position={[0, 1.45, 1.24]}>
            <planeGeometry args={[2.5, 1.1]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={glow}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 2.55, 1.24]}>
            <planeGeometry args={[2.8, 0.72]} />
            <meshStandardMaterial
              map={signTex ?? undefined}
              color="#ffffff"
              emissive="#fef08a"
              emissiveIntensity={glow * 0.35}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

export function PromenadeKioskRow({
  kiosks,
  glow,
  textureTier = 'medium'
}: {
  kiosks: KioskSpec[];
  glow: number;
  textureTier?: TextureTier;
}) {
  return (
    <group>
      {kiosks.map((kiosk) => (
        <KioskUnit key={kiosk.id} kiosk={kiosk} glow={glow} textureTier={textureTier} />
      ))}
    </group>
  );
}

/**
 * Instanced DTC bus stop shelters positioned along key Delhi NCR transit corridors
 * (5 InstancedMesh draw calls total, preserving 1:1 per-stop CuboidColliders).
 */
export function BusStopShelterRow({
  stops,
  glow,
  anisotropy = 4,
  textureTier = 'medium'
}: {
  stops: BusStopSpec[];
  glow: number;
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  const gl = useThree((s) => s.gl);
  const postRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const benchRef = useRef<THREE.InstancedMesh>(null);
  const headerRef = useRef<THREE.InstancedMesh>(null);

  const metalMat = useMemo(
    () => getSharedPbrMaterial('metal-dark', { gl, anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  const localAssets = useMemo(() => {
    const postL = new THREE.CylinderGeometry(0.06, 0.07, 2.52, 8);
    postL.translate(-1.95, 1.26, -0.72);
    const postR = new THREE.CylinderGeometry(0.06, 0.07, 2.52, 8);
    postR.translate(1.95, 1.26, -0.72);
    const postGeo = mergeNonIndexedParts([postL, postR]);

    const roofGeo = new THREE.BoxGeometry(4.4, 0.14, 1.8);
    roofGeo.translate(0, 2.58, 0);

    const glassGeo = new THREE.BoxGeometry(4.1, 1.6, 0.08);
    glassGeo.translate(0, 1.25, -0.75);

    const benchGeo = new THREE.BoxGeometry(3.2, 0.12, 0.48);
    benchGeo.translate(0, 0.48, -0.35);

    const headerGeo = new THREE.BoxGeometry(1.6, 0.36, 0.1);
    headerGeo.translate(0, 2.86, 0.1);

    const roofMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.42,
      metalness: 0.12
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      roughness: 0.2,
      transparent: true,
      opacity: 0.5
    });
    const benchMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.48,
      metalness: 0.4
    });
    const headerMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 0.45 + glow * 0.7,
      roughness: 0.35
    });

    return {
      postGeo,
      roofGeo,
      glassGeo,
      benchGeo,
      headerGeo,
      roofMat,
      glassMat,
      benchMat,
      headerMat
    };
  }, []);

  useEffect(() => {
    localAssets.headerMat.emissiveIntensity = 0.45 + glow * 0.7;
  }, [localAssets.headerMat, glow]);

  useEffect(() => {
    return () => {
      localAssets.postGeo.dispose();
      localAssets.roofGeo.dispose();
      localAssets.glassGeo.dispose();
      localAssets.benchGeo.dispose();
      localAssets.headerGeo.dispose();
      localAssets.roofMat.dispose();
      localAssets.glassMat.dispose();
      localAssets.benchMat.dispose();
      localAssets.headerMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    const transforms: InstancedTransform[] = stops.map((s) => ({
      position: s.pos,
      rotation: [0, s.rotY, 0]
    }));
    if (postRef.current) populateInstancedMatrices(postRef.current, transforms);
    if (roofRef.current) populateInstancedMatrices(roofRef.current, transforms);
    if (glassRef.current) populateInstancedMatrices(glassRef.current, transforms);
    if (benchRef.current) populateInstancedMatrices(benchRef.current, transforms);
    if (headerRef.current) populateInstancedMatrices(headerRef.current, transforms);
  }, [stops, textureTier]);

  return (
    <group>
      <instancedMesh
        ref={postRef}
        args={[localAssets.postGeo, metalMat, Math.max(1, stops.length)]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={roofRef}
        args={[localAssets.roofGeo, localAssets.roofMat, Math.max(1, stops.length)]}
        castShadow
        frustumCulled={false}
      />
      {textureTier !== 'low' && (
        <instancedMesh
          ref={glassRef}
          args={[localAssets.glassGeo, localAssets.glassMat, Math.max(1, stops.length)]}
          frustumCulled={false}
        />
      )}
      <instancedMesh
        ref={benchRef}
        args={[localAssets.benchGeo, localAssets.benchMat, Math.max(1, stops.length)]}
        frustumCulled={false}
      />
      {textureTier !== 'low' && (
        <instancedMesh
          ref={headerRef}
          args={[localAssets.headerGeo, localAssets.headerMat, Math.max(1, stops.length)]}
          frustumCulled={false}
        />
      )}

      {stops.map((stop) => (
        <RigidBody
          key={stop.id}
          type="fixed"
          colliders={false}
          position={stop.pos}
          rotation={[0, stop.rotY, 0]}
        >
          <CuboidCollider args={[2.05, 0.8, 0.04]} position={[0, 1.25, -0.75]} />
        </RigidBody>
      ))}
    </group>
  );
}

const ZEBRA_OFFSETS = [-9, -6, -3, 0, 3, 6, 9];

/**
 * Renders road centerline dashes, zebra crossings, shoulder edge lines,
 * and storm drain grates in 4 InstancedMesh draw calls total.
 */
export function InstancedRoadMarkings({
  zebraCrossings
}: {
  zebraCrossings: ZebraCrossingSpec[];
}) {
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const zebraRef = useRef<THREE.InstancedMesh>(null);
  const edgeLineRef = useRef<THREE.InstancedMesh>(null);
  const grateRef = useRef<THREE.InstancedMesh>(null);

  const dashTransforms = useMemo<InstancedTransform[]>(() => {
    const list: InstancedTransform[] = [];
    for (let idx = 0; idx < 42; idx++) {
      const z = -270 + idx * 10;
      if ((z > -150 && z < -44) || (z > -24 && z < -6) || (z > 56 && z < 74)) continue;
      list.push({ position: [0, 0.03, z], rotation: [-Math.PI / 2, 0, 0] });
    }
    return list;
  }, []);

  const zebraTransforms = useMemo<InstancedTransform[]>(() => {
    const list: InstancedTransform[] = [];
    for (const zc of zebraCrossings) {
      const cosY = Math.cos(zc.rotY);
      const sinY = Math.sin(zc.rotY);
      for (const offset of ZEBRA_OFFSETS) {
        list.push({
          position: [zc.pos[0] + offset * cosY, zc.pos[1], zc.pos[2] - offset * sinY],
          rotation: [-Math.PI / 2, 0, zc.rotY]
        });
      }
    }
    return list;
  }, [zebraCrossings]);

  const edgeLineTransforms = useMemo<InstancedTransform[]>(() => {
    const lines: Array<[number, number, number]> = [
      // Kartavya Path continuous shoulder edge lines (x = ±11.55)
      [-11.55, 25, 58],
      [11.55, 25, 58],
      [-11.55, 107, 62],
      [11.55, 107, 62],
      [-11.55, -31.5, 13],
      [11.55, -31.5, 13],
      [-11.55, -214, 96],
      [11.55, -214, 96],
      // Outer West & East Avenues shoulder edge lines (x = ±90.5, ±107.5)
      [-90.5, -85.5, 110],
      [-107.5, -85.5, 110],
      [90.5, -85.5, 110],
      [107.5, -85.5, 110],
      [-90.5, 25, 50],
      [-107.5, 25, 50],
      [90.5, 25, 50],
      [107.5, 25, 50],
      [-90.5, 107, 54],
      [-107.5, 107, 54],
      [90.5, 107, 54],
      [107.5, 107, 54]
    ];
    return lines.map(([x, z, len]) => ({
      position: [x, 0.031, z],
      rotation: [-Math.PI / 2, 0, 0],
      scale: [1, len, 1]
    }));
  }, []);

  const grateTransforms = useMemo<InstancedTransform[]>(() => {
    const zCoords = [-34, 4, 28, 48, 84, 108, 132, -180, -210, -240];
    const list: InstancedTransform[] = [];
    for (const z of zCoords) {
      list.push(
        { position: [-11.15, 0.025, z] },
        { position: [11.15, 0.025, z] }
      );
    }
    return list;
  }, []);

  const shared = useMemo(
    () => ({
      dashGeo: new THREE.PlaneGeometry(0.35, 4.5),
      dashMat: new THREE.MeshStandardMaterial({ color: '#e8d8b0', roughness: 0.75 }),
      zebraGeo: new THREE.PlaneGeometry(1.3, 3.4),
      zebraMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78 }),
      edgeGeo: new THREE.PlaneGeometry(0.18, 1),
      edgeMat: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75 }),
      grateGeo: new THREE.BoxGeometry(0.58, 0.025, 1.08),
      grateMat: new THREE.MeshStandardMaterial({
        color: '#20262e',
        metalness: 0.72,
        roughness: 0.55
      })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.dashGeo.dispose();
      shared.dashMat.dispose();
      shared.zebraGeo.dispose();
      shared.zebraMat.dispose();
      shared.edgeGeo.dispose();
      shared.edgeMat.dispose();
      shared.grateGeo.dispose();
      shared.grateMat.dispose();
    };
  }, [shared]);

  useEffect(() => {
    if (dashRef.current) populateInstancedMatrices(dashRef.current, dashTransforms);
    if (zebraRef.current) populateInstancedMatrices(zebraRef.current, zebraTransforms);
    if (edgeLineRef.current) populateInstancedMatrices(edgeLineRef.current, edgeLineTransforms);
    if (grateRef.current) populateInstancedMatrices(grateRef.current, grateTransforms);
  }, [dashTransforms, zebraTransforms, edgeLineTransforms, grateTransforms]);

  return (
    <group>
      <instancedMesh
        ref={dashRef}
        args={[shared.dashGeo, shared.dashMat, dashTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={zebraRef}
        args={[shared.zebraGeo, shared.zebraMat, zebraTransforms.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={edgeLineRef}
        args={[shared.edgeGeo, shared.edgeMat, edgeLineTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={grateRef}
        args={[shared.grateGeo, shared.grateMat, grateTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}

/**
 * Instanced outer-avenue electric utility poles (x = ±110.5, clear of roads/spawn/bus stops)
 * with T-crossarms, ceramic insulators, and a single merged LineSegments geometry of
 * sagged catenary overhead power lines spanning pole-to-pole at y >= 7.2m (3 draw calls total).
 */
export function UtilityPoleRow({
  anisotropy = 4,
  textureTier = 'medium'
}: {
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  if (textureTier === 'low') {
    return null;
  }
  return <UtilityPoleRowContent anisotropy={anisotropy} textureTier={textureTier} />;
}

function UtilityPoleRowContent({
  anisotropy = 4,
  textureTier = 'medium'
}: {
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  const gl = useThree((s) => s.gl);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const insulatorRef = useRef<THREE.InstancedMesh>(null);

  const metalMat = useMemo(
    () => getSharedPbrMaterial('metal-dark', { gl, anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  // Pole rows along outer avenues (outside x = ±108 road edge, skipping intersections & bus stops)
  const poleCorridors = useMemo(() => {
    const zBands = [
      [-136, -110, -84, -58, -38],
      [6, 26, 46],
      [84, 108, 132]
    ];
    const poles: Array<{ x: number; z: number; bandIdx: number }> = [];
    for (const x of [-110.5, 110.5]) {
      zBands.forEach((band, bandIdx) => {
        for (const z of band) {
          poles.push({ x, z, bandIdx });
        }
      });
    }
    return { poles, zBands };
  }, []);

  const localAssets = useMemo(() => {
    // Tapered steel/concrete pole + 2 T-crossarms + diagonal braces
    const mast = new THREE.CylinderGeometry(0.11, 0.17, 8.5, 8);
    mast.translate(0, 4.25, 0);
    const upperArm = new THREE.BoxGeometry(2.3, 0.1, 0.12);
    upperArm.translate(0, 8.2, 0);
    const lowerArm = new THREE.BoxGeometry(1.7, 0.09, 0.1);
    lowerArm.translate(0, 7.62, 0);
    const braceL = new THREE.BoxGeometry(0.75, 0.05, 0.05);
    braceL.rotateZ(0.65);
    braceL.translate(-0.42, 7.95, 0);
    const braceR = new THREE.BoxGeometry(0.75, 0.05, 0.05);
    braceR.rotateZ(-0.65);
    braceR.translate(0.42, 7.95, 0);
    const poleGeo = mergeNonIndexedParts([mast, upperArm, lowerArm, braceL, braceR]);

    // Ceramic insulators mounted atop crossarms
    const insOffsets: Array<[number, number]> = [
      [-1.0, 8.32],
      [0, 8.32],
      [1.0, 8.32],
      [-0.72, 7.73],
      [0.72, 7.73]
    ];
    const insParts = insOffsets.map(([ix, iy]) => {
      const ins = new THREE.CylinderGeometry(0.05, 0.07, 0.16, 6);
      ins.translate(ix, iy, 0);
      return ins;
    });
    const insulatorGeo = mergeNonIndexedParts(insParts);
    const insulatorMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.25,
      metalness: 0.1
    });

    // Single merged BufferGeometry of sagged catenary overhead wires (y >= 7.2m)
    const wireVertices: number[] = [];
    const wireAnchors: Array<[number, number]> = [
      [-1.0, 8.38],
      [0, 8.38],
      [1.0, 8.38],
      [-0.72, 7.79],
      [0.72, 7.79]
    ];
    const segmentsPerSpan = 8;

    for (const x of [-110.5, 110.5]) {
      const zAll = poleCorridors.zBands.flat();
      for (let i = 0; i < zAll.length - 1; i++) {
        const z0 = zAll[i];
        const z1 = zAll[i + 1];
        const spanLen = Math.abs(z1 - z0);
        // Parabolic sag capped so lowest point stays >= 7.25m above ground
        const sag = Math.min(0.45, spanLen * 0.011);

        for (const [ax, ay] of wireAnchors) {
          for (let s = 0; s < segmentsPerSpan; s++) {
            const t0 = s / segmentsPerSpan;
            const t1 = (s + 1) / segmentsPerSpan;
            const p0z = z0 + (z1 - z0) * t0;
            const p1z = z0 + (z1 - z0) * t1;
            const p0y = ay - 4 * sag * t0 * (1 - t0);
            const p1y = ay - 4 * sag * t1 * (1 - t1);

            wireVertices.push(x + ax, p0y, p0z, x + ax, p1y, p1z);
          }
        }
      }
    }

    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVertices, 3));
    wireGeo.computeBoundingSphere();

    const wireMat = new THREE.LineBasicMaterial({ color: '#1e293b' });

    return { poleGeo, insulatorGeo, insulatorMat, wireGeo, wireMat };
  }, [poleCorridors]);

  useEffect(() => {
    return () => {
      localAssets.poleGeo.dispose();
      localAssets.insulatorGeo.dispose();
      localAssets.insulatorMat.dispose();
      localAssets.wireGeo.dispose();
      localAssets.wireMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    const transforms: InstancedTransform[] = poleCorridors.poles.map((p) => ({
      position: [p.x, 0, p.z]
    }));
    if (poleRef.current) populateInstancedMatrices(poleRef.current, transforms);
    if (insulatorRef.current) populateInstancedMatrices(insulatorRef.current, transforms);
  }, [poleCorridors]);

  return (
    <group>
      <instancedMesh
        ref={poleRef}
        args={[localAssets.poleGeo, metalMat, poleCorridors.poles.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={insulatorRef}
        args={[localAssets.insulatorGeo, localAssets.insulatorMat, poleCorridors.poles.length]}
        frustumCulled={false}
      />
      <lineSegments geometry={localAssets.wireGeo} material={localAssets.wireMat} />
    </group>
  );
}

/**
 * Instanced heritage sandstone bollards & terracotta/stone planters along
 * Kartavya Path promenade edges (3 InstancedMesh draw calls total, clear of lanes).
 */
export function PromenadeFurnitureRow({
  anisotropy = 4,
  textureTier = 'medium'
}: {
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  if (textureTier === 'low') {
    return null;
  }
  return <PromenadeFurnitureRowContent anisotropy={anisotropy} textureTier={textureTier} />;
}

function PromenadeFurnitureRowContent({
  anisotropy = 4,
  textureTier = 'medium'
}: {
  anisotropy?: number;
  textureTier?: TextureTier;
}) {
  const gl = useThree((s) => s.gl);
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const planterRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);

  const stoneMat = useMemo(
    () => getSharedPbrMaterial('sandstone-red', { gl, repeat: [1, 1], anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );

  const bollardTransforms = useMemo<InstancedTransform[]>(() => {
    const zCoords = [-36, -30, 0, 16, 26, 44, 51, 82, 98, 114, 130];
    const list: InstancedTransform[] = [];
    for (const z of zCoords) {
      list.push({ position: [-12.6, 0, z] }, { position: [12.6, 0, z] });
    }
    return list;
  }, []);

  const planterTransforms = useMemo<InstancedTransform[]>(() => {
    const zCoords = [2, 22, 42, 84, 106, 128];
    const list: InstancedTransform[] = [];
    for (const z of zCoords) {
      list.push({ position: [-15.2, 0, z] }, { position: [15.2, 0, z] });
    }
    return list;
  }, []);

  const localAssets = useMemo(() => {
    // Turned sandstone bollard with hemispherical cap
    const base = new THREE.CylinderGeometry(0.16, 0.2, 0.16, 10);
    base.translate(0, 0.08, 0);
    const shaft = new THREE.CylinderGeometry(0.13, 0.15, 0.62, 10);
    shaft.translate(0, 0.47, 0);
    const cap = new THREE.SphereGeometry(0.14, 10, 6);
    cap.translate(0, 0.78, 0);
    const bollardGeo = mergeNonIndexedParts([base, shaft, cap]);

    // Flared terracotta/stone planter basin + soil bed
    const potBody = new THREE.CylinderGeometry(0.68, 0.5, 0.62, 8);
    potBody.translate(0, 0.31, 0);
    const potRim = new THREE.CylinderGeometry(0.74, 0.72, 0.1, 8);
    potRim.translate(0, 0.65, 0);
    const planterGeo = mergeNonIndexedParts([potBody, potRim]);
    const planterMat = new THREE.MeshStandardMaterial({
      color: '#b45d42',
      roughness: 0.84
    });

    // Ornamental shrub cluster
    const shrubMain = new THREE.IcosahedronGeometry(0.56, 1);
    shrubMain.translate(0, 0.98, 0);
    const shrubSide = new THREE.IcosahedronGeometry(0.36, 1);
    shrubSide.translate(0.26, 0.92, 0.18);
    const shrubGeo = mergeNonIndexedParts([shrubMain, shrubSide]);
    displaceOrganicFoliage(shrubGeo, 0.14, 2.9);

    const shrubMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.86,
      metalness: 0.0
    });

    return { bollardGeo, planterGeo, planterMat, shrubGeo, shrubMat };
  }, []);

  useEffect(() => {
    return () => {
      localAssets.bollardGeo.dispose();
      localAssets.planterGeo.dispose();
      localAssets.planterMat.dispose();
      localAssets.shrubGeo.dispose();
      localAssets.shrubMat.dispose();
    };
  }, [localAssets]);

  useEffect(() => {
    if (bollardRef.current) populateInstancedMatrices(bollardRef.current, bollardTransforms);
    if (planterRef.current) populateInstancedMatrices(planterRef.current, planterTransforms);
    if (shrubRef.current) {
      const shrubColored: InstancedTransform[] = planterTransforms.map((t, i) => ({
        ...t,
        rotation: [0, (i * 1.1) % (Math.PI * 2), 0],
        color: TREE_FOLIAGE_PALETTE[i % TREE_FOLIAGE_PALETTE.length]
      }));
      populateInstancedMatrices(shrubRef.current, shrubColored);
    }
  }, [bollardTransforms, planterTransforms]);

  return (
    <group>
      <instancedMesh
        ref={bollardRef}
        args={[localAssets.bollardGeo, stoneMat, bollardTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={planterRef}
        args={[localAssets.planterGeo, localAssets.planterMat, planterTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={shrubRef}
        args={[localAssets.shrubGeo, localAssets.shrubMat, planterTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}
