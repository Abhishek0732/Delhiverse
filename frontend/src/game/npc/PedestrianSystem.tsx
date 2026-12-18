import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { HumanCharacter } from '../player/HumanCharacter';
import { worldRuntime } from '../systems/worldRuntime';
import {
  isPedestrianBlocked,
  NPC_ACTIVE_RADIUS,
  PEDESTRIAN_CAPS,
  shouldWaitAtCrossing
} from './pedestrianSimulation';

interface PedestrianAgent {
  id: string;
  shirtColor: string;
  pantsColor: string;
  kind: 'promenade' | 'plaza';
  x: number;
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

  return list;
}

export function PedestrianSystem() {
  const peds = useMemo(() => createPedestrians(), []);
  const speedRefs = useMemo<Array<React.MutableRefObject<number>>>(
    () => peds.map((p) => ({ current: p.kind === 'promenade' ? p.speed : 1.7 })),
    [peds]
  );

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
    const maxActive = PEDESTRIAN_CAPS[trafficDensity];
    const playerX = worldRuntime.player.x;
    const playerZ = worldRuntime.player.z;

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

      if (p.kind === 'promenade') {
        const waitingSignal = shouldWaitAtCrossing(p.z, p.dir, worldRuntime.signalPhase);
        let blockedByVehicle = isPedestrianBlocked(p.x, p.z, p.dir, playerX, playerZ);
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
          speedRefs[i].current = p.speed;
          p.z += p.dir * p.speed * dt;
          if (p.z > p.maxZ) p.dir = -1;
          if (p.z < p.minZ) p.dir = 1;
        }
        px = p.x;
        pz = p.z;
        yaw = p.dir > 0 ? 0 : Math.PI;
      } else {
        speedRefs[i].current = 1.7;
        p.angle += p.dir * p.speed * dt;
        px = Math.cos(p.angle) * p.radius;
        pz = -95 + Math.sin(p.angle) * p.radius;
        p.x = px;
        p.z = pz;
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
