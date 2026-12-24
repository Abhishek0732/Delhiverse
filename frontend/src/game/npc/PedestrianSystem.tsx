import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../../stores/gameStore';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { clampCapByPreset, resolveQualityPreset } from '../platform/qualityPresets';
import { expDampAlpha } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import {
  computePedestrianHornSpeedMultiplier,
  computePedestrianSideStep,
  isPedestrianBlocked,
  NPC_ACTIVE_RADIUS,
  NPC_NEAR_SIM_RADIUS,
  PEDESTRIAN_CAPS,
  shouldWaitAtCrossing
} from './pedestrianSimulation';

interface PedestrianAgent {
  id: string;
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  showBackpack: boolean;
  kind: 'promenade' | 'plaza' | 'district';
  x: number;
  baseX: number;
  z: number;
  dir: number;
  minZ: number;
  maxZ: number;
  angle: number;
  radius: number;
  speed: number;
  phase: number;
}

const PED_SHIRTS = [
  '#e11d48',
  '#2563eb',
  '#d97706',
  '#059669',
  '#7c3aed',
  '#ea580c',
  '#0f766e',
  '#b91c1c',
  '#f8fafc',
  '#ca8a04'
];
const PED_PANTS = ['#1e293b', '#334155', '#3f3f46', '#292524', '#44403c', '#172554'];
const PED_SKINS = ['#c68b59', '#b97b4b', '#d49a6a', '#9c663b'];
const PED_HAIRS = ['#1c1917', '#292524', '#0f172a', '#27272a'];

function createPedestrians(): PedestrianAgent[] {
  const list: PedestrianAgent[] = [];

  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -15.8 : 15.8;
    const zStart = 4 + i * 13;
    list.push({
      id: `walk-${i}`,
      shirtColor: PED_SHIRTS[i % PED_SHIRTS.length],
      pantsColor: PED_PANTS[i % PED_PANTS.length],
      skinColor: PED_SKINS[i % PED_SKINS.length],
      hairColor: PED_HAIRS[i % PED_HAIRS.length],
      showBackpack: i % 3 === 0,
      kind: 'promenade',
      x: side + (i % 3) * 0.7,
      baseX: side + (i % 3) * 0.7,
      z: zStart,
      dir: i % 2 === 0 ? 1 : -1,
      minZ: 2,
      maxZ: 130,
      angle: 0,
      radius: 0,
      speed: 1.45 + (i % 3) * 0.25,
      phase: i * 1.1
    });
  }

  for (let i = 0; i < 6; i++) {
    const idx = i + 8;
    list.push({
      id: `plaza-${i}`,
      shirtColor: PED_SHIRTS[(i + 2) % PED_SHIRTS.length],
      pantsColor: PED_PANTS[(i + 1) % PED_PANTS.length],
      skinColor: PED_SKINS[idx % PED_SKINS.length],
      hairColor: PED_HAIRS[idx % PED_HAIRS.length],
      showBackpack: idx % 3 === 0,
      kind: 'plaza',
      x: 0,
      baseX: 0,
      z: -95,
      dir: i % 2 === 0 ? 1 : -1,
      minZ: 0,
      maxZ: 0,
      angle: (i / 6) * Math.PI * 2,
      radius: 34 + (i % 2) * 1.6,
      speed: 0.048,
      phase: i * 0.9
    });
  }

  // District activity pedestrians: Delhi Metro commuters, Red Fort visitors, Noida Sector 18 shoppers
  const districtDefs: Array<{ id: string; x: number; z: number; minZ: number; maxZ: number; speed: number }> = [
    { id: 'metro-commuter-1', x: 114.5, z: -18, minZ: -32, maxZ: 6, speed: 1.55 },
    { id: 'metro-commuter-2', x: 116.5, z: 2, minZ: -28, maxZ: 12, speed: 1.4 },
    { id: 'redfort-visitor-1', x: 9.5, z: -232, minZ: -260, maxZ: -210, speed: 1.35 },
    { id: 'redfort-visitor-2', x: -9.5, z: -248, minZ: -262, maxZ: -212, speed: 1.45 },
    { id: 'noida-shopper-1', x: 266.5, z: -8, minZ: -30, maxZ: 24, speed: 1.5 }
  ];
  districtDefs.forEach((d, idx) => {
    const globalIdx = idx + 14;
    list.push({
      id: d.id,
      shirtColor: PED_SHIRTS[(idx + 5) % PED_SHIRTS.length],
      pantsColor: PED_PANTS[(idx + 2) % PED_PANTS.length],
      skinColor: PED_SKINS[globalIdx % PED_SKINS.length],
      hairColor: PED_HAIRS[globalIdx % PED_HAIRS.length],
      showBackpack: globalIdx % 3 === 0,
      kind: 'district',
      x: d.x,
      baseX: d.x,
      z: d.z,
      dir: idx % 2 === 0 ? 1 : -1,
      minZ: d.minZ,
      maxZ: d.maxZ,
      angle: 0,
      radius: 0,
      speed: d.speed,
      phase: idx * 1.3
    });
  });

  return list;
}

function mergePedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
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

const MAX_PED_COUNT = 19;
const MAX_PED_LIMBS = MAX_PED_COUNT * 2;
// State layout per ped: [stridePhase, bobY, torsoLean, torsoTwist, headLook, lLegX, rLegX, lKneeX, rKneeX, lArmX, rArmX, lElbowX, rElbowX]
const ANIM_STRIDE = 13;

// Zero-GC math scratch objects
const _rootMat = new THREE.Matrix4();
const _torsoMat = new THREE.Matrix4();
const _headMat = new THREE.Matrix4();
const _limbBaseMat = new THREE.Matrix4();
const _limbSubMat = new THREE.Matrix4();
const _localMat = new THREE.Matrix4();
const _rotYMat = new THREE.Matrix4();
const _rotXMat = new THREE.Matrix4();
const _tmpColor = new THREE.Color();

/**
 * Animated Delhi pedestrians using 9 batched InstancedMesh body-part pools (~9 draw calls total
 * instead of ~350+) while preserving 1:1 Rapier CapsuleColliders, signal waiting,
 * horn reaction, vehicle blocking, and lateral side-stepping.
 */
export function PedestrianSystem() {
  const peds = useMemo(() => createPedestrians(), []);

  // Build merged body-part geometries and shared material
  const pedResources = useMemo(() => {
    // Torso (origin at torso pivot [0, 0.05, 0] relative to root)
    const torso = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.21, 0.175, 0.46, 10), [0, 0.21, 0], undefined, [1.02, 1, 0.62]),
      placeGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.44, 8), [0, 0.4, 0], [0, 0, Math.PI / 2], [1, 1, 1.28]),
      placeGeo(new THREE.BoxGeometry(0.068, 0.048, 0.1), [-0.062, 0.455, 0.02], [0.22, 0.2, -0.25]),
      placeGeo(new THREE.BoxGeometry(0.068, 0.048, 0.1), [0.062, 0.455, 0.02], [0.22, -0.2, 0.25]),
      placeGeo(new THREE.BoxGeometry(0.036, 0.34, 0.016), [0, 0.24, 0.123], [0.055, 0, 0])
    ]);

    // Contoured head + neck + ears + nose (origin at head pivot [0, 0.48, 0] relative to torso)
    const head = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.058, 0.07, 0.11, 8), [0, 0.04, 0]),
      placeGeo(new THREE.SphereGeometry(0.14, 12, 10), [0, 0.21, 0], undefined, [0.92, 1.06, 0.98]),
      placeGeo(new THREE.SphereGeometry(0.03, 6, 6), [-0.132, 0.195, -0.01], undefined, [0.45, 1.05, 0.72]),
      placeGeo(new THREE.SphereGeometry(0.03, 6, 6), [0.132, 0.195, -0.01], undefined, [0.45, 1.05, 0.72]),
      placeGeo(new THREE.BoxGeometry(0.024, 0.046, 0.03), [0, 0.188, 0.14], [-0.18, 0, 0])
    ]);

    // Hair crown + back hair (origin at head pivot [0, 0.48, 0] relative to torso)
    const hair = mergePedParts([
      placeGeo(
        new THREE.SphereGeometry(0.146, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        [0, 0.24, -0.015],
        [-0.12, 0, 0],
        [0.95, 1.05, 1.02]
      ),
      placeGeo(new THREE.BoxGeometry(0.205, 0.125, 0.105), [0, 0.185, -0.082])
    ]);

    // Short-sleeve upper arm (origin at shoulder pivot)
    const upperArm = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.06, 0.054, 0.22, 8), [0, -0.11, 0]),
      placeGeo(new THREE.CylinderGeometry(0.061, 0.061, 0.03, 8), [0, -0.205, 0])
    ]);

    // Forearm + sculpted hand (origin at elbow pivot)
    const forearm = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.045, 0.037, 0.21, 8), [0, -0.11, 0]),
      placeGeo(new THREE.BoxGeometry(0.044, 0.08, 0.06), [0, -0.245, 0.008])
    ]);

    // Trouser thigh (origin at hip pivot)
    const thigh = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.084, 0.068, 0.41, 8), [0, -0.18, 0], undefined, [0.98, 1, 1.05])
    ]);

    // Trouser shin + cuff (origin at knee pivot)
    const shin = mergePedParts([
      placeGeo(new THREE.CylinderGeometry(0.066, 0.052, 0.34, 8), [0, -0.17, 0]),
      placeGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.032, 8), [0, -0.33, 0])
    ]);

    // Sculpted sneaker (origin at knee pivot)
    const shoe = mergePedParts([
      placeGeo(new THREE.BoxGeometry(0.115, 0.082, 0.215), [0, -0.39, 0.042]),
      placeGeo(new THREE.SphereGeometry(0.056, 8, 6), [0, -0.392, 0.12], undefined, [0.98, 0.55, 1.02])
    ]);

    // Detailed backpack (origin at torso pivot)
    const backpack = mergePedParts([
      placeGeo(new THREE.BoxGeometry(0.27, 0.34, 0.135), [0, 0.22, -0.18]),
      placeGeo(new THREE.BoxGeometry(0.22, 0.14, 0.042), [0, 0.13, -0.258]),
      placeGeo(new THREE.BoxGeometry(0.28, 0.07, 0.145), [0, 0.38, -0.18], [0.14, 0, 0])
    ]);

    // Plain white material (NO vertexColors: true!) so setColorAt tints per instance cleanly
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78
    });

    return { torso, head, hair, upperArm, forearm, thigh, shin, shoe, backpack, material };
  }, []);

  useEffect(() => {
    return () => {
      pedResources.torso.dispose();
      pedResources.head.dispose();
      pedResources.hair.dispose();
      pedResources.upperArm.dispose();
      pedResources.forearm.dispose();
      pedResources.thigh.dispose();
      pedResources.shin.dispose();
      pedResources.shoe.dispose();
      pedResources.backpack.dispose();
      pedResources.material.dispose();
    };
  }, [pedResources]);

  const speedRefs = useMemo<Array<number>>(
    () => peds.map((p) => (p.kind === 'plaza' ? 1.7 : p.speed)),
    [peds]
  );
  const animStateRef = useMemo(() => {
    const arr = new Float32Array(peds.length * ANIM_STRIDE);
    for (let i = 0; i < peds.length; i++) {
      arr[i * ANIM_STRIDE] = peds[i].phase;
      arr[i * ANIM_STRIDE + 7] = 0.05;
      arr[i * ANIM_STRIDE + 8] = 0.05;
      arr[i * ANIM_STRIDE + 11] = -0.18;
      arr[i * ANIM_STRIDE + 12] = -0.18;
    }
    return arr;
  }, [peds]);

  const frameParityRef = useRef(0);
  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);

  const torsoInstRef = useRef<THREE.InstancedMesh>(null);
  const headInstRef = useRef<THREE.InstancedMesh>(null);
  const hairInstRef = useRef<THREE.InstancedMesh>(null);
  const upperArmInstRef = useRef<THREE.InstancedMesh>(null);
  const forearmInstRef = useRef<THREE.InstancedMesh>(null);
  const thighInstRef = useRef<THREE.InstancedMesh>(null);
  const shinInstRef = useRef<THREE.InstancedMesh>(null);
  const shoeInstRef = useRef<THREE.InstancedMesh>(null);
  const backpackInstRef = useRef<THREE.InstancedMesh>(null);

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

  // Pre-allocate instanceColor buffers from frame 0
  useEffect(() => {
    const pools: Array<[THREE.InstancedMesh | null, number]> = [
      [torsoInstRef.current, MAX_PED_COUNT],
      [headInstRef.current, MAX_PED_COUNT],
      [hairInstRef.current, MAX_PED_COUNT],
      [upperArmInstRef.current, MAX_PED_LIMBS],
      [forearmInstRef.current, MAX_PED_LIMBS],
      [thighInstRef.current, MAX_PED_LIMBS],
      [shinInstRef.current, MAX_PED_LIMBS],
      [shoeInstRef.current, MAX_PED_LIMBS],
      [backpackInstRef.current, MAX_PED_COUNT]
    ];
    _tmpColor.set('#ffffff');
    for (const [mesh, cap] of pools) {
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
    const elapsed = clock.getElapsedTime();
    frameParityRef.current = (frameParityRef.current + 1) % 2;
    const maxActive = clampCapByPreset(
      PEDESTRIAN_CAPS[trafficDensity],
      qualityPreset.maxPedestriansCap
    );
    const playerX = worldRuntime.player.x;
    const playerZ = worldRuntime.player.z;
    const vehX = worldRuntime.vehicle.x;
    const vehZ = worldRuntime.vehicle.z;

    const torsoInst = torsoInstRef.current;
    const headInst = headInstRef.current;
    const hairInst = hairInstRef.current;
    const upperArmInst = upperArmInstRef.current;
    const forearmInst = forearmInstRef.current;
    const thighInst = thighInstRef.current;
    const shinInst = shinInstRef.current;
    const shoeInst = shoeInstRef.current;
    const backpackInst = backpackInstRef.current;

    let pedIdx = 0;
    let limbIdx = 0;
    let packIdx = 0;

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const body = bodyRefs.current[i];

      if (i >= maxActive) {
        if (body) body.setNextKinematicTranslation({ x: p.x, y: -50, z: p.z });
        continue;
      }

      let px = p.x;
      let pz = p.z;
      let yaw =
        p.kind === 'plaza'
          ? p.dir > 0
            ? -p.angle
            : -p.angle + Math.PI
          : p.dir > 0
            ? 0
            : Math.PI;

      const distToPlayer = Math.hypot(px - playerX, pz - playerZ);
      const activeNearby = screen !== 'playing' || distToPlayer <= NPC_ACTIVE_RADIUS;

      if (!activeNearby) {
        if (body) body.setNextKinematicTranslation({ x: px, y: -50, z: pz });
        continue;
      }

      if (!effectivePaused) {
        const isNear = distToPlayer <= NPC_NEAR_SIM_RADIUS;
        if (isNear || frameParityRef.current === i % 2) {
          const stepDt = isNear ? dt : dt * 2;
          const hornMult = computePedestrianHornSpeedMultiplier(
            px,
            pz,
            vehX,
            vehZ,
            worldRuntime.hornActive
          );

          if (p.kind === 'promenade' || p.kind === 'district') {
            const waitingSignal =
              p.kind === 'promenade' && shouldWaitAtCrossing(p.z, p.dir, worldRuntime.signalPhase);
            const playerLat = worldRuntime.isVehicleOccupied ? 2.8 : 1.6;
            const playerFwd = worldRuntime.isVehicleOccupied ? 3.8 : 2.4;
            let blockedByVehicle = isPedestrianBlocked(
              p.x,
              p.z,
              p.dir,
              playerX,
              playerZ,
              playerLat,
              playerFwd
            );
            if (!blockedByVehicle) {
              for (let vIdx = 0; vIdx < worldRuntime.vehicles.length; vIdx++) {
                const veh = worldRuntime.vehicles[vIdx];
                if (veh.hiddenWhileDriven) continue;
                if (isPedestrianBlocked(p.x, p.z, p.dir, veh.x, veh.z, 2.8, 3.6)) {
                  blockedByVehicle = true;
                  break;
                }
              }
            }

            if (waitingSignal || blockedByVehicle) {
              speedRefs[i] = 0;
            } else {
              const effSpeed = p.speed * hornMult;
              speedRefs[i] = effSpeed;
              let sideStep = 0;
              for (let j = 0; j < maxActive && j < peds.length; j++) {
                if (j === i) continue;
                sideStep += computePedestrianSideStep(p.x, p.z, peds[j].x, peds[j].z);
              }
              p.x += (Math.max(-1.1, Math.min(1.1, sideStep)) + (p.baseX - p.x) * 0.85) * stepDt;
              p.z += p.dir * effSpeed * stepDt;
              if (p.z > p.maxZ) p.dir = -1;
              if (p.z < p.minZ) p.dir = 1;
            }
            px = p.x;
            pz = p.z;
            yaw = p.dir > 0 ? 0 : Math.PI;
          } else {
            const nearPlayerOrCar =
              Math.hypot(p.x - playerX, p.z - playerZ) < 2.6 ||
              (worldRuntime.isVehicleOccupied && Math.hypot(p.x - vehX, p.z - vehZ) < 3.4);
            if (nearPlayerOrCar) {
              speedRefs[i] = 0;
            } else {
              speedRefs[i] = 1.7 * hornMult;
              p.angle += p.dir * p.speed * hornMult * stepDt;
              px = Math.cos(p.angle) * p.radius;
              pz = -95 + Math.sin(p.angle) * p.radius;
              p.x = px;
              p.z = pz;
            }
            yaw = p.dir > 0 ? -p.angle : -p.angle + Math.PI;
          }

          if (body) {
            body.setNextKinematicTranslation({ x: px, y: 0.89, z: pz });
            tempQuat.setFromAxisAngle(yAxis, yaw);
            body.setNextKinematicRotation(tempQuat);
          }
        } else if (p.kind === 'plaza') {
          px = p.x;
          pz = p.z;
        }
      }

      // Procedural walk/idle joint animation
      const base = i * ANIM_STRIDE;
      const speed = effectivePaused ? 0 : speedRefs[i];
      const isMoving = speed > 0.25;
      const t = elapsed + p.phase;
      if (isMoving) {
        animStateRef[base] += dt * (3.2 + speed * 0.95);
      }
      const phase = animStateRef[base];
      const moveBlend = Math.min(1, speed / 5.5);

      const alpha14 = expDampAlpha(14, dt);
      const alpha10 = expDampAlpha(10, dt);
      const alpha6 = expDampAlpha(6, dt);

      const targetBob = isMoving
        ? Math.abs(Math.sin(phase)) * 0.055 * moveBlend
        : Math.sin(t * 2.1) * 0.012;
      const targetLean = isMoving ? 0.07 * moveBlend : 0;
      const targetTwist = isMoving ? Math.sin(phase) * 0.07 * moveBlend : 0;
      const targetLook = isMoving ? 0 : Math.sin(t * 0.9) * 0.08;

      let tLLeg = 0;
      let tRLeg = 0;
      let tLKnee = 0.05;
      let tRKnee = 0.05;
      let tLArm = 0;
      let tRArm = 0;
      let tLElbow = -0.18;
      let tRElbow = -0.18;

      if (isMoving) {
        const swing = Math.sin(phase) * 0.62 * moveBlend;
        tLLeg = -swing;
        tRLeg = swing;
        tLKnee = Math.max(0.06, Math.sin(phase + 0.5) * 0.72 * moveBlend);
        tRKnee = Math.max(0.06, Math.sin(phase + Math.PI + 0.5) * 0.72 * moveBlend);
        tLArm = swing * 0.78;
        tRArm = -swing * 0.78;
        tLElbow = -0.25 - Math.max(0, -Math.sin(phase)) * 0.45 * moveBlend;
        tRElbow = -0.25 - Math.max(0, Math.sin(phase)) * 0.45 * moveBlend;
      } else {
        tLArm = Math.sin(t * 1.6) * 0.03;
        tRArm = -Math.sin(t * 1.6) * 0.03;
      }

      if (!effectivePaused) {
        animStateRef[base + 1] = THREE.MathUtils.lerp(animStateRef[base + 1], targetBob, alpha14);
        animStateRef[base + 2] = THREE.MathUtils.lerp(animStateRef[base + 2], targetLean, alpha10);
        animStateRef[base + 3] = THREE.MathUtils.lerp(animStateRef[base + 3], targetTwist, alpha10);
        animStateRef[base + 4] = THREE.MathUtils.lerp(animStateRef[base + 4], targetLook, alpha6);
        animStateRef[base + 5] = THREE.MathUtils.lerp(animStateRef[base + 5], tLLeg, alpha14);
        animStateRef[base + 6] = THREE.MathUtils.lerp(animStateRef[base + 6], tRLeg, alpha14);
        animStateRef[base + 7] = THREE.MathUtils.lerp(animStateRef[base + 7], tLKnee, alpha14);
        animStateRef[base + 8] = THREE.MathUtils.lerp(animStateRef[base + 8], tRKnee, alpha14);
        animStateRef[base + 9] = THREE.MathUtils.lerp(animStateRef[base + 9], tLArm, alpha14);
        animStateRef[base + 10] = THREE.MathUtils.lerp(animStateRef[base + 10], tRArm, alpha14);
        animStateRef[base + 11] = THREE.MathUtils.lerp(animStateRef[base + 11], tLElbow, alpha14);
        animStateRef[base + 12] = THREE.MathUtils.lerp(animStateRef[base + 12], tRElbow, alpha14);
      }

      const bobY = animStateRef[base + 1];
      const lean = animStateRef[base + 2];
      const twist = animStateRef[base + 3];
      const look = animStateRef[base + 4];
      const lLegX = animStateRef[base + 5];
      const rLegX = animStateRef[base + 6];
      const lKneeX = animStateRef[base + 7];
      const rKneeX = animStateRef[base + 8];
      const lArmX = animStateRef[base + 9];
      const rArmX = animStateRef[base + 10];
      const lElbowX = animStateRef[base + 11];
      const rElbowX = animStateRef[base + 12];

      // Root transform
      _rootMat.makeRotationY(yaw);
      _rootMat.setPosition(px, 0.89 + bobY, pz);

      // Torso transform: root * T(0, 0.05, 0) * Rx(lean) * Ry(twist)
      _localMat.makeRotationX(lean);
      _rotYMat.makeRotationY(twist);
      _localMat.multiply(_rotYMat);
      _localMat.setPosition(0, 0.05, 0);
      _torsoMat.multiplyMatrices(_rootMat, _localMat);

      if (torsoInst) {
        torsoInst.setMatrixAt(pedIdx, _torsoMat);
        torsoInst.setColorAt(pedIdx, _tmpColor.set(p.shirtColor));
      }

      if (backpackInst && p.showBackpack) {
        backpackInst.setMatrixAt(packIdx, _torsoMat);
        backpackInst.setColorAt(packIdx, _tmpColor.set('#d97706'));
        packIdx += 1;
      }

      // Head transform: torso * T(0, 0.48, 0) * Ry(look)
      _localMat.makeRotationY(look);
      _localMat.setPosition(0, 0.48, 0);
      _headMat.multiplyMatrices(_torsoMat, _localMat);
      if (headInst) {
        headInst.setMatrixAt(pedIdx, _headMat);
        headInst.setColorAt(pedIdx, _tmpColor.set(p.skinColor));
      }
      if (hairInst) {
        hairInst.setMatrixAt(pedIdx, _headMat);
        hairInst.setColorAt(pedIdx, _tmpColor.set(p.hairColor));
      }

      // Left & Right Arms
      for (let side = 0; side < 2; side++) {
        const sx = side === 0 ? -0.26 : 0.26;
        const armAngle = side === 0 ? lArmX : rArmX;
        const elbowAngle = side === 0 ? lElbowX : rElbowX;

        _localMat.makeRotationX(armAngle);
        _localMat.setPosition(sx, 0.39, 0);
        _limbBaseMat.multiplyMatrices(_torsoMat, _localMat);
        if (upperArmInst) {
          upperArmInst.setMatrixAt(limbIdx, _limbBaseMat);
          upperArmInst.setColorAt(limbIdx, _tmpColor.set(p.shirtColor));
        }

        _rotXMat.makeRotationX(elbowAngle);
        _rotXMat.setPosition(0, -0.26, 0);
        _limbSubMat.multiplyMatrices(_limbBaseMat, _rotXMat);
        if (forearmInst) {
          forearmInst.setMatrixAt(limbIdx, _limbSubMat);
          forearmInst.setColorAt(limbIdx, _tmpColor.set(p.skinColor));
        }

        // Left & Right Legs
        const lx = side === 0 ? -0.1 : 0.1;
        const legAngle = side === 0 ? lLegX : rLegX;
        const kneeAngle = side === 0 ? lKneeX : rKneeX;

        _localMat.makeRotationX(legAngle);
        _localMat.setPosition(lx, -0.06, 0);
        _limbBaseMat.multiplyMatrices(_rootMat, _localMat);
        if (thighInst) {
          thighInst.setMatrixAt(limbIdx, _limbBaseMat);
          thighInst.setColorAt(limbIdx, _tmpColor.set(p.pantsColor));
        }

        _rotXMat.makeRotationX(kneeAngle);
        _rotXMat.setPosition(0, -0.4, 0);
        _limbSubMat.multiplyMatrices(_limbBaseMat, _rotXMat);
        if (shinInst) {
          shinInst.setMatrixAt(limbIdx, _limbSubMat);
          shinInst.setColorAt(limbIdx, _tmpColor.set(p.pantsColor));
        }
        if (shoeInst) {
          shoeInst.setMatrixAt(limbIdx, _limbSubMat);
          shoeInst.setColorAt(limbIdx, _tmpColor.set('#f1f5f9'));
        }

        limbIdx += 1;
      }

      pedIdx += 1;
    }

    // Compact counts & flush dirty buffers
    if (torsoInst) {
      torsoInst.count = pedIdx;
      torsoInst.instanceMatrix.needsUpdate = true;
      if (torsoInst.instanceColor) torsoInst.instanceColor.needsUpdate = true;
    }
    if (headInst) {
      headInst.count = pedIdx;
      headInst.instanceMatrix.needsUpdate = true;
      if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
    }
    if (hairInst) {
      hairInst.count = pedIdx;
      hairInst.instanceMatrix.needsUpdate = true;
      if (hairInst.instanceColor) hairInst.instanceColor.needsUpdate = true;
    }
    if (upperArmInst) {
      upperArmInst.count = limbIdx;
      upperArmInst.instanceMatrix.needsUpdate = true;
      if (upperArmInst.instanceColor) upperArmInst.instanceColor.needsUpdate = true;
    }
    if (forearmInst) {
      forearmInst.count = limbIdx;
      forearmInst.instanceMatrix.needsUpdate = true;
      if (forearmInst.instanceColor) forearmInst.instanceColor.needsUpdate = true;
    }
    if (thighInst) {
      thighInst.count = limbIdx;
      thighInst.instanceMatrix.needsUpdate = true;
      if (thighInst.instanceColor) thighInst.instanceColor.needsUpdate = true;
    }
    if (shinInst) {
      shinInst.count = limbIdx;
      shinInst.instanceMatrix.needsUpdate = true;
      if (shinInst.instanceColor) shinInst.instanceColor.needsUpdate = true;
    }
    if (shoeInst) {
      shoeInst.count = limbIdx;
      shoeInst.instanceMatrix.needsUpdate = true;
      if (shoeInst.instanceColor) shoeInst.instanceColor.needsUpdate = true;
    }
    if (backpackInst) {
      backpackInst.count = packIdx;
      backpackInst.instanceMatrix.needsUpdate = true;
      if (backpackInst.instanceColor) backpackInst.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1:1 Preserved Kinematic Rapier Colliders */}
      {peds.map((p, idx) => (
        <RigidBody
          key={p.id}
          ref={(el) => {
            bodyRefs.current[idx] = el;
          }}
          type="kinematicPosition"
          colliders={false}
          position={[p.x, 0.89, p.z]}
        >
          <CapsuleCollider args={[0.5, 0.34]} />
        </RigidBody>
      ))}

      {/* 9 Batched InstancedMesh Pools (~9 draw calls total instead of ~350+) */}
      <instancedMesh
        ref={torsoInstRef}
        args={[pedResources.torso, pedResources.material, MAX_PED_COUNT]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={headInstRef}
        args={[pedResources.head, pedResources.material, MAX_PED_COUNT]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={hairInstRef}
        args={[pedResources.hair, pedResources.material, MAX_PED_COUNT]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={upperArmInstRef}
        args={[pedResources.upperArm, pedResources.material, MAX_PED_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={forearmInstRef}
        args={[pedResources.forearm, pedResources.material, MAX_PED_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={thighInstRef}
        args={[pedResources.thigh, pedResources.material, MAX_PED_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={shinInstRef}
        args={[pedResources.shin, pedResources.material, MAX_PED_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={shoeInstRef}
        args={[pedResources.shoe, pedResources.material, MAX_PED_LIMBS]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={backpackInstRef}
        args={[pedResources.backpack, pedResources.material, MAX_PED_COUNT]}
        frustumCulled={false}
        castShadow
      />
    </group>
  );
}
