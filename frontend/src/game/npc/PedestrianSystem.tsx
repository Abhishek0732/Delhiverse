import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { HumanCharacter } from '../player/HumanCharacter';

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
  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const effectivePaused = screen !== 'playing' || isPaused;

  useFrame((_, rawDelta) => {
    if (effectivePaused) return;
    const dt = Math.min(rawDelta, 0.05);

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      let px = p.x;
      let pz = p.z;
      let yaw = 0;

      if (p.kind === 'promenade') {
        p.z += p.dir * p.speed * dt;
        if (p.z > p.maxZ) p.dir = -1;
        if (p.z < p.minZ) p.dir = 1;
        if (p.z > 53 && p.z < 77) {
          p.z = p.dir > 0 ? 78 : 52;
        }
        px = p.x;
        pz = p.z;
        yaw = p.dir > 0 ? 0 : Math.PI;
      } else {
        p.angle += p.dir * p.speed * dt;
        px = Math.cos(p.angle) * p.radius;
        pz = -95 + Math.sin(p.angle) * p.radius;
        yaw = p.dir > 0 ? -p.angle : -p.angle + Math.PI;
      }

      const body = bodyRefs.current[i];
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
          <HumanCharacter
            shirtColor={p.shirtColor}
            pantsColor={p.pantsColor}
            skinColor="#b97b4b"
            constantSpeed={p.kind === 'promenade' ? p.speed : 1.7}
            phaseOffset={p.phase}
          />
        </RigidBody>
      ))}
    </group>
  );
}
