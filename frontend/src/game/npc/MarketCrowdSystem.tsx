import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../../stores/gameStore';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { clampCapByPreset, resolveQualityPreset } from '../platform/qualityPresets';
import { worldRuntime } from '../systems/worldRuntime';
import { NPC_ACTIVE_RADIUS, SHOPPER_CAPS } from './pedestrianSimulation';

interface CrowdShopper {
  id: string;
  x: number;
  z: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
  speed: number;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  accentColor: string;
  hasAccent: boolean;
  phase: number;
}

interface CrowdVendor {
  id: string;
  x: number;
  z: number;
  rotY: number;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  accentColor: string;
  hasAccent: boolean;
  phase: number;
}

const SHIRT_COLORS = [
  '#e11d48',
  '#f59e0b',
  '#2563eb',
  '#059669',
  '#7c3aed',
  '#ea580c',
  '#0284c7',
  '#db2777',
  '#eab308',
  '#f8fafc',
  '#0f766e',
  '#9f1239'
];
const PANTS_COLORS = ['#1e293b', '#334155', '#3f3f46', '#292524', '#172554'];
const SKIN_COLORS = ['#c68b59', '#b97b4b', '#d49a6a', '#9c663b'];
const HAIR_COLORS = ['#1c1917', '#292524', '#0f172a', '#27272a'];
const ACCENT_COLORS = ['#fbbf24', '#f43f5e', '#14b8a6', '#a855f7', '#fb923c', '#38bdf8'];

function createCrowdShoppers(): CrowdShopper[] {
  const shoppers: CrowdShopper[] = [];

  // 24 dense Chandni Chowk bazaar shoppers weaving along z in [-262, -250]
  for (let i = 0; i < 24; i++) {
    const laneZ = -261.5 + (i % 6) * 2.2 + ((i * 7) % 3) * 0.25;
    const startX = -134 + ((i * 19) % 108);
    shoppers.push({
      id: `cc-shopper-${i}`,
      x: startX,
      z: laneZ,
      minX: -138,
      maxX: -22,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 1.2 + (i % 4) * 0.25,
      shirtColor: SHIRT_COLORS[i % SHIRT_COLORS.length],
      pantsColor: PANTS_COLORS[i % PANTS_COLORS.length],
      skinColor: SKIN_COLORS[i % SKIN_COLORS.length],
      hairColor: HAIR_COLORS[i % HAIR_COLORS.length],
      accentColor: ACCENT_COLORS[i % ACCENT_COLORS.length],
      hasAccent: i % 2 === 0,
      phase: i * 0.75
    });
  }

  // 14 Janpath / Sarojini Flea Market shoppers weaving along z in [-22, -8]
  for (let i = 0; i < 14; i++) {
    const laneZ = -22 + (i % 5) * 3.4;
    const startX = -164 + ((i * 13) % 48);
    shoppers.push({
      id: `jp-shopper-${i}`,
      x: startX,
      z: laneZ,
      minX: -166,
      maxX: -114,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 1.15 + (i % 3) * 0.25,
      shirtColor: SHIRT_COLORS[(i + 3) % SHIRT_COLORS.length],
      pantsColor: PANTS_COLORS[(i + 2) % PANTS_COLORS.length],
      skinColor: SKIN_COLORS[(i + 1) % SKIN_COLORS.length],
      hairColor: HAIR_COLORS[(i + 1) % HAIR_COLORS.length],
      accentColor: ACCENT_COLORS[(i + 2) % ACCENT_COLORS.length],
      hasAccent: i % 2 === 1,
      phase: i * 0.9
    });
  }

  return shoppers;
}

function createVendors(): CrowdVendor[] {
  const vendors: CrowdVendor[] = [];
  const ccXs = [-38, -64, -92, -120, -40, -68, -96, -124];
  ccXs.forEach((x, idx) => {
    const northRow = idx < 4;
    vendors.push({
      id: `cc-vendor-${idx}`,
      x: x + (idx % 2 === 0 ? -1.5 : 1.5),
      z: northRow ? -247.4 : -264.6,
      rotY: northRow ? Math.PI : 0,
      shirtColor: SHIRT_COLORS[(idx + 4) % SHIRT_COLORS.length],
      pantsColor: PANTS_COLORS[idx % PANTS_COLORS.length],
      skinColor: SKIN_COLORS[idx % SKIN_COLORS.length],
      hairColor: HAIR_COLORS[idx % HAIR_COLORS.length],
      accentColor: ACCENT_COLORS[idx % ACCENT_COLORS.length],
      hasAccent: idx % 2 === 0,
      phase: idx * 1.3
    });
  });

  const jpXs = [-124, -140, -156, -132, -150];
  jpXs.forEach((x, idx) => {
    const northStall = idx < 3;
    vendors.push({
      id: `jp-vendor-${idx}`,
      x,
      z: northStall ? -25.4 : -5.6,
      rotY: northStall ? 0 : Math.PI,
      shirtColor: SHIRT_COLORS[(idx + 1) % SHIRT_COLORS.length],
      pantsColor: PANTS_COLORS[(idx + 1) % PANTS_COLORS.length],
      skinColor: SKIN_COLORS[idx % SKIN_COLORS.length],
      hairColor: HAIR_COLORS[(idx + 2) % HAIR_COLORS.length],
      accentColor: ACCENT_COLORS[(idx + 3) % ACCENT_COLORS.length],
      hasAccent: true,
      phase: idx * 1.1
    });
  });

  return vendors;
}

function mergeCrowdParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((geo) => {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(nonIdx.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIdx.deleteAttribute(key);
      }
    }
    geo.dispose();
    return nonIdx;
  });
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  return merged ?? new THREE.BoxGeometry(0.1, 0.1, 0.1);
}

function placeGeo(
  geo: THREE.BufferGeometry,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  if (scale) geo.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    if (rot[0]) geo.rotateX(rot[0]);
    if (rot[1]) geo.rotateY(rot[1]);
    if (rot[2]) geo.rotateZ(rot[2]);
  }
  if (pos) geo.translate(pos[0], pos[1], pos[2]);
  return geo;
}

const MAX_CROWD_PEOPLE = 51; // 38 shoppers + 13 vendors
const MAX_CROWD_LIMBS = MAX_CROWD_PEOPLE * 2;

// Preallocated math scratch objects for zero-GC useFrame matrix updates
const _rootMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _worldMat = new THREE.Matrix4();
const _tmpColor = new THREE.Color();

/**
 * Crowded animated shoppers and stall vendors across Chandni Chowk and Janpath Market.
 * Uses 6 batched InstancedMesh body-part pools (~6 draw calls total instead of ~357)
 * while preserving kinematic Rapier colliders and gentle yielding behavior 1:1.
 */
export function MarketCrowdSystem() {
  const shoppers = useMemo(() => createCrowdShoppers(), []);
  const vendors = useMemo(() => createVendors(), []);

  const crowdResources = useMemo(() => {
    // Tapered torso with shoulders & collar (origin at [0, 0, 0] = torso center)
    const torso = mergeCrowdParts([
      placeGeo(new THREE.CylinderGeometry(0.19, 0.16, 0.44, 8), [0, 0, 0], undefined, [1.0, 1, 0.62]),
      placeGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.42, 8), [0, 0.17, 0], [0, 0, Math.PI / 2], [1, 1, 1.25]),
      placeGeo(new THREE.BoxGeometry(0.13, 0.045, 0.1), [0, 0.23, 0.01])
    ]);

    // Contoured head + neck + nose (origin at [0, 0, 0] = head center)
    const head = mergeCrowdParts([
      placeGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8), [0, -0.15, 0]),
      placeGeo(new THREE.SphereGeometry(0.135, 10, 10), [0, 0, 0], undefined, [0.92, 1.06, 0.98]),
      placeGeo(new THREE.BoxGeometry(0.024, 0.044, 0.03), [0, -0.02, 0.132], [-0.15, 0, 0])
    ]);

    // Hair cap + back hair (relative to head origin [0, 0, 0])
    const hair = mergeCrowdParts([
      placeGeo(
        new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        [0, 0.035, -0.015],
        [-0.12, 0, 0]
      ),
      placeGeo(new THREE.BoxGeometry(0.19, 0.11, 0.1), [0, -0.02, -0.075])
    ]);

    // Arm with shoulder pivot at [0, 0, 0] extending downward along -Y
    const arm = mergeCrowdParts([
      placeGeo(new THREE.CylinderGeometry(0.052, 0.04, 0.36, 8), [0, -0.18, 0]),
      placeGeo(new THREE.SphereGeometry(0.042, 6, 6), [0, -0.37, 0])
    ]);

    // Leg with hip pivot at [0, 0, 0] extending downward along -Y (trouser + shoe)
    const leg = mergeCrowdParts([
      placeGeo(new THREE.CylinderGeometry(0.074, 0.054, 0.62, 8), [0, -0.31, 0]),
      placeGeo(new THREE.BoxGeometry(0.11, 0.075, 0.19), [0, -0.64, 0.035])
    ]);

    // Indian dupatta / shoulder sling bag accent (origin at torso center [0, 0, 0])
    const accent = mergeCrowdParts([
      placeGeo(new THREE.BoxGeometry(0.07, 0.44, 0.25), [0.11, 0.02, 0], [0, 0, 0.22]),
      placeGeo(new THREE.BoxGeometry(0.1, 0.14, 0.16), [0.19, -0.14, 0.02])
    ]);

    // Plain white material (NO vertexColors: true!) so per-instance setColorAt tints cleanly
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78
    });

    return { torso, head, hair, arm, leg, accent, material };
  }, []);

  useEffect(() => {
    return () => {
      crowdResources.torso.dispose();
      crowdResources.head.dispose();
      crowdResources.hair.dispose();
      crowdResources.arm.dispose();
      crowdResources.leg.dispose();
      crowdResources.accent.dispose();
      crowdResources.material.dispose();
    };
  }, [crowdResources]);

  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const torsoInstRef = useRef<THREE.InstancedMesh>(null);
  const headInstRef = useRef<THREE.InstancedMesh>(null);
  const hairInstRef = useRef<THREE.InstancedMesh>(null);
  const armInstRef = useRef<THREE.InstancedMesh>(null);
  const legInstRef = useRef<THREE.InstancedMesh>(null);
  const accentInstRef = useRef<THREE.InstancedMesh>(null);

  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const trafficDensity = useGameStore((s) => s.settings.trafficDensity);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);

  const qualityPreset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const effectivePaused = screen !== 'playing' || isPaused;

  // Ensure instanceColor buffers are allocated from frame 0
  useEffect(() => {
    const meshes: Array<[THREE.InstancedMesh | null, number]> = [
      [torsoInstRef.current, MAX_CROWD_PEOPLE],
      [headInstRef.current, MAX_CROWD_PEOPLE],
      [hairInstRef.current, MAX_CROWD_PEOPLE],
      [armInstRef.current, MAX_CROWD_LIMBS],
      [legInstRef.current, MAX_CROWD_LIMBS],
      [accentInstRef.current, MAX_CROWD_PEOPLE]
    ];
    _tmpColor.set('#ffffff');
    for (const [mesh, cap] of meshes) {
      if (!mesh) continue;
      for (let i = 0; i < cap; i++) {
        mesh.setColorAt(i, _tmpColor);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = 0;
    }
  }, []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();
    const maxShoppers = clampCapByPreset(SHOPPER_CAPS[trafficDensity], qualityPreset.maxShoppersCap);
    const px = worldRuntime.player.x;
    const pz = worldRuntime.player.z;

    const torsoInst = torsoInstRef.current;
    const headInst = headInstRef.current;
    const hairInst = hairInstRef.current;
    const armInst = armInstRef.current;
    const legInst = legInstRef.current;
    const accentInst = accentInstRef.current;

    let personIdx = 0;
    let armIdx = 0;
    let legIdx = 0;
    let accentIdx = 0;

    // 1. Update animated shoppers
    for (let i = 0; i < shoppers.length; i++) {
      const s = shoppers[i];
      const body = bodyRefs.current[i];

      if (i >= maxShoppers) {
        if (body) body.setNextKinematicTranslation({ x: s.x, y: -50, z: s.z });
        continue;
      }

      const distPlayer = Math.hypot(px - s.x, pz - s.z);
      const isNearby = screen !== 'playing' || distPlayer <= NPC_ACTIVE_RADIUS;
      if (!isNearby) {
        if (body) body.setNextKinematicTranslation({ x: s.x, y: -50, z: s.z });
        continue;
      }

      let isBlocked = false;
      if (!effectivePaused) {
        isBlocked = distPlayer < 2.4 && (px - s.x) * s.dir > 0;
        const hornAlert = worldRuntime.hornActive && distPlayer < 16;

        if (!isBlocked) {
          const pace = hornAlert ? s.speed * 2.1 : s.speed;
          s.x += s.dir * pace * dt;
          if (s.x > s.maxX) s.dir = -1;
          if (s.x < s.minX) s.dir = 1;
        }
      }

      const yaw = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (body && !effectivePaused) {
        body.setNextKinematicTranslation({ x: s.x, y: 0.88, z: s.z });
        tempQuat.setFromAxisAngle(yAxis, yaw);
        body.setNextKinematicRotation(tempQuat);
      }

      const swing =
        effectivePaused || isBlocked ? 0 : Math.sin(t * (3.6 + s.speed * 1.1) + s.phase) * 0.55;

      // Compose instanced transforms
      _rootMat.makeRotationY(yaw);
      _rootMat.setPosition(s.x, 0.88, s.z);

      if (torsoInst) {
        _localMat.makeTranslation(0, 0.22, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        torsoInst.setMatrixAt(personIdx, _worldMat);
        torsoInst.setColorAt(personIdx, _tmpColor.set(s.shirtColor));
      }
      if (headInst) {
        _localMat.makeTranslation(0, 0.62, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        headInst.setMatrixAt(personIdx, _worldMat);
        headInst.setColorAt(personIdx, _tmpColor.set(s.skinColor));
      }
      if (hairInst) {
        _localMat.makeTranslation(0, 0.62, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        hairInst.setMatrixAt(personIdx, _worldMat);
        hairInst.setColorAt(personIdx, _tmpColor.set(s.hairColor));
      }
      if (armInst) {
        _tmpColor.set(s.shirtColor);
        _localMat.makeRotationX(swing * 0.7);
        _localMat.setPosition(-0.23, 0.39, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        armInst.setMatrixAt(armIdx, _worldMat);
        armInst.setColorAt(armIdx, _tmpColor);
        armIdx += 1;

        _localMat.makeRotationX(-swing * 0.7);
        _localMat.setPosition(0.23, 0.39, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        armInst.setMatrixAt(armIdx, _worldMat);
        armInst.setColorAt(armIdx, _tmpColor);
        armIdx += 1;
      }
      if (legInst) {
        _tmpColor.set(s.pantsColor);
        _localMat.makeRotationX(-swing);
        _localMat.setPosition(-0.09, -0.04, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        legInst.setMatrixAt(legIdx, _worldMat);
        legInst.setColorAt(legIdx, _tmpColor);
        legIdx += 1;

        _localMat.makeRotationX(swing);
        _localMat.setPosition(0.09, -0.04, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        legInst.setMatrixAt(legIdx, _worldMat);
        legInst.setColorAt(legIdx, _tmpColor);
        legIdx += 1;
      }
      if (accentInst && s.hasAccent) {
        _localMat.makeTranslation(0, 0.22, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        accentInst.setMatrixAt(accentIdx, _worldMat);
        accentInst.setColorAt(accentIdx, _tmpColor.set(s.accentColor));
        accentIdx += 1;
      }

      personIdx += 1;
    }

    // 2. Update stall vendors
    for (let i = 0; i < vendors.length; i++) {
      const v = vendors[i];
      const distPlayer = Math.hypot(px - v.x, pz - v.z);
      if (screen === 'playing' && distPlayer > NPC_ACTIVE_RADIUS) {
        continue;
      }

      const vendorArmSwing = effectivePaused ? -0.35 : -0.35 + Math.sin(t * 2.4 + v.phase) * 0.25;

      _rootMat.makeRotationY(v.rotY);
      _rootMat.setPosition(v.x, 0.88, v.z);

      if (torsoInst) {
        _localMat.makeTranslation(0, 0.22, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        torsoInst.setMatrixAt(personIdx, _worldMat);
        torsoInst.setColorAt(personIdx, _tmpColor.set(v.shirtColor));
      }
      if (headInst) {
        _localMat.makeTranslation(0, 0.62, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        headInst.setMatrixAt(personIdx, _worldMat);
        headInst.setColorAt(personIdx, _tmpColor.set(v.skinColor));
      }
      if (hairInst) {
        _localMat.makeTranslation(0, 0.62, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        hairInst.setMatrixAt(personIdx, _worldMat);
        hairInst.setColorAt(personIdx, _tmpColor.set(v.hairColor));
      }
      if (armInst) {
        _tmpColor.set(v.shirtColor);
        _localMat.makeRotationX(0);
        _localMat.setPosition(-0.24, 0.38, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        armInst.setMatrixAt(armIdx, _worldMat);
        armInst.setColorAt(armIdx, _tmpColor);
        armIdx += 1;

        _localMat.makeRotationX(vendorArmSwing);
        _localMat.setPosition(0.24, 0.39, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        armInst.setMatrixAt(armIdx, _worldMat);
        armInst.setColorAt(armIdx, _tmpColor);
        armIdx += 1;
      }
      if (legInst) {
        _tmpColor.set(v.pantsColor);
        _localMat.makeRotationX(0);
        _localMat.setPosition(-0.09, -0.04, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        legInst.setMatrixAt(legIdx, _worldMat);
        legInst.setColorAt(legIdx, _tmpColor);
        legIdx += 1;

        _localMat.makeRotationX(0);
        _localMat.setPosition(0.09, -0.04, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        legInst.setMatrixAt(legIdx, _worldMat);
        legInst.setColorAt(legIdx, _tmpColor);
        legIdx += 1;
      }
      if (accentInst && v.hasAccent) {
        _localMat.makeTranslation(0, 0.22, 0);
        _worldMat.multiplyMatrices(_rootMat, _localMat);
        accentInst.setMatrixAt(accentIdx, _worldMat);
        accentInst.setColorAt(accentIdx, _tmpColor.set(v.accentColor));
        accentIdx += 1;
      }

      personIdx += 1;
    }

    // Compact counts & flush dirty buffers
    if (torsoInst) {
      torsoInst.count = personIdx;
      torsoInst.instanceMatrix.needsUpdate = true;
      if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
    }
    if (headInst) {
      headInst.count = personIdx;
      headInst.instanceMatrix.needsUpdate = true;
      if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
    }
    if (hairInst) {
      hairInst.count = personIdx;
      hairInst.instanceMatrix.needsUpdate = true;
      if (hairInst.instanceColor) hairInst.instanceColor.needsUpdate = true;
    }
    if (armInst) {
      armInst.count = armIdx;
      armInst.instanceMatrix.needsUpdate = true;
      if (armInst.instanceColor) armInst.instanceColor.needsUpdate = true;
    }
    if (legInst) {
      legInst.count = legIdx;
      legInst.instanceMatrix.needsUpdate = true;
      if (legInst.instanceColor) legInst.instanceColor.needsUpdate = true;
    }
    if (accentInst) {
      accentInst.count = accentIdx;
      accentInst.instanceMatrix.needsUpdate = true;
      if (accentInst.instanceColor) accentInst.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Kinematic Rapier colliders for active shoppers (1:1 preserved) */}
      {shoppers.map((s, idx) => (
        <RigidBody
          key={s.id}
          ref={(el) => {
            bodyRefs.current[idx] = el;
          }}
          type="kinematicPosition"
          colliders={false}
          position={[s.x, 0.88, s.z]}
        >
          <CapsuleCollider args={[0.48, 0.3]} />
        </RigidBody>
      ))}

      {/* 6 Batched InstancedMesh Pools (~6 draw calls total for entire market crowd) */}
      <instancedMesh
        ref={torsoInstRef}
        args={[crowdResources.torso, crowdResources.material, MAX_CROWD_PEOPLE]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={headInstRef}
        args={[crowdResources.head, crowdResources.material, MAX_CROWD_PEOPLE]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={hairInstRef}
        args={[crowdResources.hair, crowdResources.material, MAX_CROWD_PEOPLE]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={armInstRef}
        args={[crowdResources.arm, crowdResources.material, MAX_CROWD_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={legInstRef}
        args={[crowdResources.leg, crowdResources.material, MAX_CROWD_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={accentInstRef}
        args={[crowdResources.accent, crowdResources.material, MAX_CROWD_PEOPLE]}
        frustumCulled={false}
      />
    </group>
  );
}
