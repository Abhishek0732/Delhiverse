import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { getGlassFacadeTexture, getSandstoneTextures } from '../environment/proceduralTextures';
import { worldRuntime } from '../systems/worldRuntime';
import { CITY_BLOCKS, SIGNAL_POSITIONS } from './worldData';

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
