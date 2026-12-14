import { useMemo } from 'react';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';
import {
  getGlassFacadeTexture,
  getRoadSignTexture,
  getSandstoneTextures,
  getWaterBumpTexture
} from '../environment/proceduralTextures';

/**
 * Modern Delhi shopping mall & outdoor plaza ("Delhi Mall / Select Plaza")
 * positioned at the western end of Rafi Marg (x = -178, z = 65).
 */
export function DelhiMallView() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const neonGlow = timeOfDay === 'night' ? 2.4 : timeOfDay === 'dusk' ? 1.6 : 0.7;

  const creamStone = useMemo(() => getSandstoneTextures('cream', 5, 4), []);
  const glassTex = useMemo(() => getGlassFacadeTexture(4, 4), []);
  const waterBump = useMemo(() => getWaterBumpTexture(2, 2), []);
  const mallSignTex = useMemo(() => getRoadSignTexture('DELHI MALL', 'SELECT CITY PLAZA'), []);

  return (
    <group position={[-178, 0, 65]}>
      {/* Paved mall forecourt & drop-off plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, 0.03, 0]} receiveShadow>
        <planeGeometry args={[52, 74]} />
        <meshStandardMaterial color="#52525b" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[14, 0.04, 0]} receiveShadow>
        <planeGeometry args={[24, 58]} />
        <meshStandardMaterial
          color="#d6c7b2"
          map={creamStone?.map}
          bumpMap={creamStone?.bumpMap}
          bumpScale={0.03}
          roughness={0.82}
        />
      </mesh>

      {/* Main Mall Building */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-8, 11, 0]} castShadow receiveShadow>
          <boxGeometry args={[30, 22, 58]} />
          <meshStandardMaterial
            color="#e7dfd5"
            map={creamStone?.map}
            bumpMap={creamStone?.bumpMap}
            bumpScale={0.04}
            roughness={0.75}
          />
        </mesh>
      </RigidBody>

      {/* Central Glass Curtain-Wall Atrium facing East */}
      <mesh position={[7.15, 10.5, 0]}>
        <boxGeometry args={[0.6, 17, 26]} />
        <meshStandardMaterial
          color="#7dd3fc"
          map={glassTex ?? undefined}
          emissive="#0284c7"
          emissiveIntensity={neonGlow * 0.45}
          roughness={0.14}
          metalness={0.68}
        />
      </mesh>

      {/* Glowing ground-floor retail display windows */}
      {[-19, 19].map((z) => (
        <mesh key={z} position={[7.15, 4.2, z]}>
          <boxGeometry args={[0.4, 5.4, 12]} />
          <meshStandardMaterial
            color="#fef08a"
            map={glassTex ?? undefined}
            emissive="#f59e0b"
            emissiveIntensity={neonGlow * 0.75}
            roughness={0.2}
          />
        </mesh>
      ))}

      {/* Cantilevered Grand Entrance Canopy with Solid Column Colliders */}
      <mesh position={[11.5, 6.8, 0]} castShadow>
        <boxGeometry args={[9, 0.85, 22]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
      </mesh>
      {[-8, 8].map((z) => (
        <RigidBody key={z} type="fixed" colliders={false}>
          <CylinderCollider args={[3.4, 0.4]} position={[14.5, 3.4, z]} />
          <mesh position={[14.5, 3.4, z]} castShadow>
            <cylinderGeometry args={[0.32, 0.36, 6.8, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
          </mesh>
        </RigidBody>
      ))}

      {/* Rooftop "DELHI MALL" Illuminated Signboard */}
      <mesh position={[7.5, 20.8, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[18, 3.6, 0.6]} />
        <meshStandardMaterial
          map={mallSignTex ?? undefined}
          color="#ffffff"
          emissive="#f472b6"
          emissiveIntensity={neonGlow * 0.25}
          roughness={0.4}
        />
      </mesh>

      {/* Multiplex Cinema & Parking Wing (North side) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-4, 8, -40]} castShadow receiveShadow>
          <boxGeometry args={[24, 16, 18]} />
          <meshStandardMaterial color="#334155" roughness={0.65} />
        </mesh>
      </RigidBody>
      <mesh position={[8.1, 10, -40]}>
        <boxGeometry args={[0.3, 7, 13]} />
        <meshStandardMaterial
          map={glassTex ?? undefined}
          color="#c084fc"
          emissive="#9333ea"
          emissiveIntensity={neonGlow * 0.65}
        />
      </mesh>

      {/* Forecourt Decorative Fountain */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[19, 0.45, -16]} castShadow receiveShadow>
          <cylinderGeometry args={[3.4, 3.8, 0.9, 20]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.7} />
        </mesh>
      </RigidBody>
      <mesh position={[19, 0.92, -16]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.0, 20]} />
        <meshStandardMaterial
          color="#38bdf8"
          bumpMap={waterBump ?? undefined}
          bumpScale={0.04}
          roughness={0.14}
          metalness={0.45}
        />
      </mesh>

      {/* Outdoor Cafe Umbrellas with Colliders */}
      {[12, 19, 26].map((z) => (
        <group key={z} position={[17, 0, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[1.5, 0.35]} position={[0, 1.5, 0]} />
            <mesh position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </RigidBody>
          <mesh position={[0, 2.9, 0]} castShadow>
            <coneGeometry args={[2.1, 0.9, 8]} />
            <meshStandardMaterial color={z === 19 ? '#f59e0b' : '#ef4444'} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
