import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { getGlassFacadeTexture, getSandstoneTextures } from '../environment/proceduralTextures';
import { worldRuntime } from '../systems/worldRuntime';

interface BuildingBlockSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  roofColor: string;
  hasColonnade?: boolean;
}

const CITY_BLOCKS: BuildingBlockSpec[] = [
  // Janpath & Central Secretariat blocks (West of Kartavya Path)
  {
    id: 'janpath-market-north',
    position: [-72, 7, -42],
    size: [28, 14, 24],
    color: '#d8c9b4',
    roofColor: '#9b5940',
    hasColonnade: true
  },
  {
    id: 'national-museum-west',
    position: [-72, 8.5, 22],
    size: [30, 17, 36],
    color: '#c9976c',
    roofColor: '#8d4c36',
    hasColonnade: true
  },
  {
    id: 'krishi-bhavan-sw',
    position: [-74, 9.5, 102],
    size: [32, 19, 34],
    color: '#c78c62',
    roofColor: '#7a4431'
  },
  // East blocks (Vigyan Bhavan / Bikaner House / Tilak Marg)
  {
    id: 'vigyan-bhavan-ne',
    position: [72, 8, -42],
    size: [28, 16, 26],
    color: '#dfc7a5',
    roofColor: '#8f523a',
    hasColonnade: true
  },
  {
    id: 'bikaner-house-east',
    position: [72, 7.5, 22],
    size: [26, 15, 34],
    color: '#d7b48d',
    roofColor: '#9e5a40',
    hasColonnade: true
  },
  {
    id: 'east-ministry-se',
    position: [74, 10, 104],
    size: [30, 20, 34],
    color: '#bf855c',
    roofColor: '#7b4330'
  },
  // Outer Connaught / Tilak Marg perimeter skyline
  {
    id: 'cp-colonnade-nw',
    position: [-136, 8.5, -92],
    size: [24, 17, 68],
    color: '#ece6da',
    roofColor: '#6d5e53',
    hasColonnade: true
  },
  {
    id: 'cp-colonnade-sw',
    position: [-136, 10, 18],
    size: [24, 20, 44],
    color: '#e6dfd3',
    roofColor: '#5c524a',
    hasColonnade: true
  },
  {
    id: 'tilak-marg-tower-ne',
    position: [148, 14, -75],
    size: [26, 28, 52],
    color: '#b7bcc4',
    roofColor: '#4c5563'
  },
  {
    id: 'ito-office-se',
    position: [148, 17, 52],
    size: [28, 34, 60],
    color: '#9ca4b0',
    roofColor: '#3f4754'
  }
];

const SIGNAL_POSITIONS: Array<{ id: string; pos: [number, number, number]; axis: 'ns' | 'ew' }> = [
  { id: 'janpath-nw', pos: [-13, 0, -25], axis: 'ns' },
  { id: 'janpath-se', pos: [13, 0, -5], axis: 'ns' },
  { id: 'janpath-ne', pos: [15, 0, -25], axis: 'ew' },
  { id: 'rafi-nw', pos: [-13, 0, 55], axis: 'ns' },
  { id: 'rafi-se', pos: [13, 0, 75], axis: 'ns' },
  { id: 'rafi-sw', pos: [-15, 0, 75], axis: 'ew' }
];

export function CentralDelhiBuildings() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const windowGlow = timeOfDay === 'night' ? 1.45 : timeOfDay === 'dusk' ? 0.65 : 0.08;
  const buffStone = useMemo(() => getSandstoneTextures('buff', 4, 3), []);
  const glassTex = useMemo(() => getGlassFacadeTexture(4, 2), []);

  const nsLightRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const ewLightRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  useFrame((_, rawDelta) => {
    // Advance shared traffic signal timer (6s green, 1.5s amber per phase)
    worldRuntime.signalClock = (worldRuntime.signalClock + Math.min(rawDelta, 0.05)) % 15;
    const t = worldRuntime.signalClock;
    if (t < 6) worldRuntime.signalPhase = 'ns-green';
    else if (t < 7.5) worldRuntime.signalPhase = 'ns-amber';
    else if (t < 13.5) worldRuntime.signalPhase = 'ew-green';
    else worldRuntime.signalPhase = 'ew-amber';

    const nsColor =
      worldRuntime.signalPhase === 'ns-green'
        ? '#22c55e'
        : worldRuntime.signalPhase === 'ns-amber'
          ? '#f59e0b'
          : '#ef4444';
    const ewColor =
      worldRuntime.signalPhase === 'ew-green'
        ? '#22c55e'
        : worldRuntime.signalPhase === 'ew-amber'
          ? '#f59e0b'
          : '#ef4444';

    nsLightRefs.current.forEach((mat) => {
      if (mat) {
        mat.color.set(nsColor);
        mat.emissive.set(nsColor);
      }
    });
    ewLightRefs.current.forEach((mat) => {
      if (mat) {
        mat.color.set(ewColor);
        mat.emissive.set(ewColor);
      }
    });
  });

  return (
    <group>
      {/* Lutyens sandstone buildings and perimeter blocks with solid colliders */}
      {CITY_BLOCKS.map((b) => (
        <group key={b.id} position={b.position}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh castShadow receiveShadow>
              <boxGeometry args={b.size} />
              <meshStandardMaterial
                color={b.color}
                map={buffStone?.map}
                bumpMap={buffStone?.bumpMap}
                bumpScale={0.04}
                roughness={0.84}
              />
            </mesh>
          </RigidBody>

          {/* Roof parapet */}
          <mesh position={[0, b.size[1] / 2 + 0.5, 0]} castShadow>
            <boxGeometry args={[b.size[0] + 0.8, 1, b.size[2] + 0.8]} />
            <meshStandardMaterial color={b.roofColor} roughness={0.8} />
          </mesh>

          {/* Textured architectural window bands */}
          <mesh position={[0, 1.5, b.size[2] / 2 + 0.08]}>
            <planeGeometry args={[b.size[0] * 0.82, b.size[1] * 0.52]} />
            <meshStandardMaterial
              map={glassTex ?? undefined}
              color="#fff4d6"
              emissive="#ffb84d"
              emissiveIntensity={windowGlow * 0.55}
              roughness={0.28}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 1.5, -b.size[2] / 2 - 0.08]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[b.size[0] * 0.82, b.size[1] * 0.52]} />
            <meshStandardMaterial
              map={glassTex ?? undefined}
              color="#fff4d6"
              emissive="#ffb84d"
              emissiveIntensity={windowGlow * 0.55}
              roughness={0.28}
              metalness={0.35}
            />
          </mesh>

          {/* Optional Lutyens colonnade base */}
          {b.hasColonnade && (
            <mesh position={[0, -b.size[1] / 2 + 2.2, 0]}>
              <boxGeometry args={[b.size[0] + 1.4, 4.4, b.size[2] + 1.4]} />
              <meshStandardMaterial color="#b36b4d" roughness={0.85} />
            </mesh>
          )}
        </group>
      ))}

      {/* Traffic Signal Poles at Janpath & Rafi Marg Crossings */}
      {SIGNAL_POSITIONS.map((sig, idx) => (
        <group key={sig.id} position={sig.pos}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[2.8, 0.22]} position={[0, 2.8, 0]} />
            <mesh position={[0, 2.8, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.16, 5.6, 8]} />
              <meshStandardMaterial color="#2a2e34" roughness={0.55} metalness={0.4} />
            </mesh>
          </RigidBody>
          <mesh position={[0, 5.4, 0]}>
            <boxGeometry args={[0.65, 1.4, 0.65]} />
            <meshStandardMaterial color="#181a1f" roughness={0.6} />
          </mesh>
          <mesh position={[0, 5.4, 0]}>
            <sphereGeometry args={[0.38, 10, 10]} />
            <meshStandardMaterial
              ref={(mat) => {
                if (sig.axis === 'ns') nsLightRefs.current[idx] = mat;
                else ewLightRefs.current[idx] = mat;
              }}
              color="#22c55e"
              emissive="#22c55e"
              emissiveIntensity={1.9}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
