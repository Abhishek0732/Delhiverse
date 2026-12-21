import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { HumanCharacter } from '../player/HumanCharacter';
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

function createPedestrians(): PedestrianAgent[] {
  const shirts = ['#e11d48', '#2563eb', '#d97706', '#059669', '#7c3aed', '#ea580c'];
  const pants = ['#1e293b', '#334155', '#3f3f46', '#292524'];
  const list: PedestrianAgent[] = [];

  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -15.8 : 15.8;
    const zStart = 4 + i * 13;
    list.push({
      id: `walk-${i}`,
      shirtColor: shirts[i % shirts.length],
      pantsColor: pants[i % pants.length],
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
    list.push({
      id: `plaza-${i}`,
      shirtColor: shirts[(i + 2) % shirts.length],
      pantsColor: pants[(i + 1) % pants.length],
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
    list.push({
      id: d.id,
      shirtColor: shirts[(idx + 1) % shirts.length],
      pantsColor: pants[(idx + 2) % pants.length],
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

export function PedestrianSystem() {
  const peds = useMemo(() => createPedestrians(), []);
  const speedRefs = useMemo<Array<React.MutableRefObject<number>>>(
    () => peds.map((p) => ({ current: p.kind === 'plaza' ? 1.7 : p.speed })),
    [peds]
  );
  const frameParityRef = useRef(0);

  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const visualRefs = useRef<Array<THREE.Group | null>>([]);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const trafficDensity = useGameStore((s) => s.settings.trafficDensity);
  const effectivePaused = screen !== 'playing' || isPaused;

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    frameParityRef.current = (frameParityRef.current + 1) % 2;
    const maxActive = PEDESTRIAN_CAPS[trafficDensity];
    const playerX = worldRuntime.player.x;
    const playerZ = worldRuntime.player.z;
    const vehX = worldRuntime.vehicle.x;
    const vehZ = worldRuntime.vehicle.z;

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const body = bodyRefs.current[i];
      const visual = visualRefs.current[i];

      if (i >= maxActive) {
        if (visual) visual.visible = false;
        if (body) body.setNextKinematicTranslation({ x: p.x, y: -50, z: p.z });
        continue;
      }

      let px = p.x;
      let pz = p.z;
      let yaw = p.dir > 0 ? 0 : Math.PI;

      const distToPlayer = Math.hypot(px - playerX, pz - playerZ);
      const activeNearby = screen !== 'playing' || distToPlayer <= NPC_ACTIVE_RADIUS;

      if (!activeNearby) {
        if (visual) visual.visible = false;
        if (body) body.setNextKinematicTranslation({ x: px, y: -50, z: pz });
        continue;
      }

      if (visual) visual.visible = true;
      if (effectivePaused) continue;

      const isNear = distToPlayer <= NPC_NEAR_SIM_RADIUS;
      if (!isNear && frameParityRef.current !== i % 2) continue;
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
          speedRefs[i].current = 0;
        } else {
          const effSpeed = p.speed * hornMult;
          speedRefs[i].current = effSpeed;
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
          speedRefs[i].current = 0;
        } else {
          speedRefs[i].current = 1.7 * hornMult;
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
    }
  });

  return (
    <group>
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
          <group
            ref={(el) => {
              visualRefs.current[idx] = el;
            }}
          >
            <HumanCharacter
              shirtColor={p.shirtColor}
              pantsColor={p.pantsColor}
              skinColor="#b97b4b"
              speedRef={speedRefs[idx]}
              phaseOffset={p.phase}
            />
          </group>
        </RigidBody>
      ))}
    </group>
  );
}
