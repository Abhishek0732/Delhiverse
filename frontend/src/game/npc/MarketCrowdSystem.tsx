import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { worldRuntime } from '../systems/worldRuntime';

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
  '#facc15',
  '#f8fafc'
];
const PANTS_COLORS = ['#1e293b', '#334155', '#3f3f46', '#292524', '#172554'];
const SKIN_COLORS = ['#c68b59', '#b97b4b', '#d49a6a', '#9c663b'];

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
      phase: idx * 1.1
    });
  });

  return vendors;
}

/**
 * Crowded animated shoppers and stall vendors across Chandni Chowk and Janpath Market.
 * Shoppers have kinematic Rapier colliders and yield gently when blocked.
 */
export function MarketCrowdSystem() {
  const shoppers = useMemo(() => createCrowdShoppers(), []);
  const vendors = useMemo(() => createVendors(), []);

  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const limbRefs = useRef<
    Array<{
      lArm: THREE.Group | null;
      rArm: THREE.Group | null;
      lLeg: THREE.Group | null;
      rLeg: THREE.Group | null;
    }>
  >([]);
  const vendorArmRefs = useRef<Array<THREE.Group | null>>([]);

  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const effectivePaused = screen !== 'playing' || isPaused;

  useFrame(({ clock }, rawDelta) => {
    if (effectivePaused) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();

    for (let i = 0; i < shoppers.length; i++) {
      const s = shoppers[i];

      // Pause briefly if the player or player's car is right in front of the shopper
      const distPlayer = Math.hypot(worldRuntime.player.x - s.x, worldRuntime.player.z - s.z);
      const isBlocked =
        distPlayer < 2.4 && (worldRuntime.player.x - s.x) * s.dir > 0;
      const hornAlert = worldRuntime.hornActive && distPlayer < 16;

      if (!isBlocked) {
        const pace = hornAlert ? s.speed * 2.1 : s.speed;
        s.x += s.dir * pace * dt;
        if (s.x > s.maxX) s.dir = -1;
        if (s.x < s.minX) s.dir = 1;
      }

      const yaw = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const body = bodyRefs.current[i];
      if (body) {
        body.setNextKinematicTranslation({ x: s.x, y: 0.88, z: s.z });
        tempQuat.setFromAxisAngle(yAxis, yaw);
        body.setNextKinematicRotation(tempQuat);
      }

      const limbs = limbRefs.current[i];
      if (limbs) {
        const swing = isBlocked ? 0 : Math.sin(t * (3.6 + s.speed * 1.1) + s.phase) * 0.55;
        if (limbs.lLeg) limbs.lLeg.rotation.x = -swing;
        if (limbs.rLeg) limbs.rLeg.rotation.x = swing;
        if (limbs.lArm) limbs.lArm.rotation.x = swing * 0.7;
        if (limbs.rArm) limbs.rArm.rotation.x = -swing * 0.7;
      }
    }

    for (let i = 0; i < vendors.length; i++) {
      const arm = vendorArmRefs.current[i];
      if (arm) {
        arm.rotation.x = -0.35 + Math.sin(t * 2.4 + vendors[i].phase) * 0.25;
      }
    }
  });

  return (
    <group>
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
          <group>
            {/* Torso */}
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry args={[0.34, 0.44, 0.2]} />
              <meshStandardMaterial color={s.shirtColor} roughness={0.8} />
            </mesh>
            {/* Head + Hair */}
            <mesh position={[0, 0.62, 0]} castShadow>
              <sphereGeometry args={[0.135, 10, 10]} />
              <meshStandardMaterial color={s.skinColor} roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.66, -0.02]}>
              <sphereGeometry args={[0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial color="#1c1917" roughness={0.85} />
            </mesh>
            {/* Arms */}
            <group
              position={[-0.23, 0.39, 0]}
              ref={(el) => {
                if (!limbRefs.current[idx]) {
                  limbRefs.current[idx] = { lArm: null, rArm: null, lLeg: null, rLeg: null };
                }
                limbRefs.current[idx].lArm = el;
              }}
            >
              <mesh position={[0, -0.18, 0]} castShadow>
                <capsuleGeometry args={[0.045, 0.28, 4, 6]} />
                <meshStandardMaterial color={s.shirtColor} roughness={0.8} />
              </mesh>
            </group>
            <group
              position={[0.23, 0.39, 0]}
              ref={(el) => {
                if (!limbRefs.current[idx]) {
                  limbRefs.current[idx] = { lArm: null, rArm: null, lLeg: null, rLeg: null };
                }
                limbRefs.current[idx].rArm = el;
              }}
            >
              <mesh position={[0, -0.18, 0]} castShadow>
                <capsuleGeometry args={[0.045, 0.28, 4, 6]} />
                <meshStandardMaterial color={s.shirtColor} roughness={0.8} />
              </mesh>
            </group>
            {/* Legs */}
            <group
              position={[-0.09, -0.04, 0]}
              ref={(el) => {
                if (!limbRefs.current[idx]) {
                  limbRefs.current[idx] = { lArm: null, rArm: null, lLeg: null, rLeg: null };
                }
                limbRefs.current[idx].lLeg = el;
              }}
            >
              <mesh position={[0, -0.34, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.55, 4, 6]} />
                <meshStandardMaterial color={s.pantsColor} roughness={0.85} />
              </mesh>
            </group>
            <group
              position={[0.09, -0.04, 0]}
              ref={(el) => {
                if (!limbRefs.current[idx]) {
                  limbRefs.current[idx] = { lArm: null, rArm: null, lLeg: null, rLeg: null };
                }
                limbRefs.current[idx].rLeg = el;
              }}
            >
              <mesh position={[0, -0.34, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.55, 4, 6]} />
                <meshStandardMaterial color={s.pantsColor} roughness={0.85} />
              </mesh>
            </group>
          </group>
        </RigidBody>
      ))}

      {/* Stall Vendors */}
      {vendors.map((v, idx) => (
        <group key={v.id} position={[v.x, 0.88, v.z]} rotation={[0, v.rotY, 0]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.35, 0.44, 0.21]} />
            <meshStandardMaterial color={v.shirtColor} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <sphereGeometry args={[0.135, 10, 10]} />
            <meshStandardMaterial color={v.skinColor} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.66, -0.02]}>
            <sphereGeometry args={[0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
          <group
            position={[0.24, 0.39, 0]}
            ref={(el) => {
              vendorArmRefs.current[idx] = el;
            }}
          >
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.045, 0.28, 4, 6]} />
              <meshStandardMaterial color={v.shirtColor} roughness={0.8} />
            </mesh>
          </group>
          <mesh position={[-0.24, 0.2, 0]}>
            <capsuleGeometry args={[0.045, 0.28, 4, 6]} />
            <meshStandardMaterial color={v.shirtColor} roughness={0.8} />
          </mesh>
          {[-0.09, 0.09].map((lx) => (
            <mesh key={lx} position={[lx, -0.38, 0]}>
              <capsuleGeometry args={[0.06, 0.55, 4, 6]} />
              <meshStandardMaterial color={v.pantsColor} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
