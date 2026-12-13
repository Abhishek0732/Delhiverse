import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';

/**
 * Elevated Delhi Metro viaduct, station concourse, canopy, and animated trains
 * positioned along x = 126, spanning over the Janpath East / Yamuna Bridge corridor.
 */
export function MetroStationView() {
  const trainNorthRef = useRef<THREE.Group>(null);
  const trainSouthRef = useRef<THREE.Group>(null);

  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const isPaused = useGameStore((s) => s.isPaused);
  const glow = timeOfDay === 'night' ? 2.1 : timeOfDay === 'dusk' ? 1.4 : 0.65;

  useFrame(({ clock }) => {
    if (isPaused) return;
    const t = clock.getElapsedTime();
    const span = 440;
    if (trainNorthRef.current) {
      trainNorthRef.current.position.z = ((t * 24) % span) - span / 2;
    }
    if (trainSouthRef.current) {
      trainSouthRef.current.position.z = -(((t * 21 + 160) % span) - span / 2);
    }
  });

  return (
    <group position={[126, 0, 0]}>
      {/* Continuous elevated viaduct deck */}
      <mesh position={[0, 12, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 1.4, 460]} />
        <meshStandardMaterial color="#b4afa6" roughness={0.85} />
      </mesh>

      {/* Support piers placed clear of the Janpath East / Yamuna road (z = -15) */}
      {[-205, -170, -135, -100, -65, -35, 5, 40, 75, 110, 145, 180, 215].map((z) => (
        <RigidBody key={z} type="fixed" colliders="cuboid">
          <mesh position={[0, 6, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.15, 12, 12]} />
            <meshStandardMaterial color="#9d988f" roughness={0.88} />
          </mesh>
        </RigidBody>
      ))}

      {/* Metro Station Complex centered over z = -15 */}
      <group position={[0, 0, -15]}>
        {/* Station concourse deck */}
        <mesh position={[0, 12.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[14.5, 1.1, 44]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>

        {/* Blue DMRC fascia bands */}
        {[-7.35, 7.35].map((x) => (
          <mesh key={x} position={[x, 14.1, 0]}>
            <boxGeometry args={[0.25, 1.4, 44]} />
            <meshStandardMaterial
              color="#1d4ed8"
              emissive="#1e40af"
              emissiveIntensity={glow * 0.45}
              roughness={0.4}
            />
          </mesh>
        ))}

        {/* Curved-look arched steel roof canopy */}
        <mesh position={[0, 18.2, 0]} castShadow>
          <boxGeometry args={[15.8, 0.7, 45]} />
          <meshStandardMaterial color="#475569" metalness={0.45} roughness={0.4} />
        </mesh>
        {[-6.5, 6.5].map((x) =>
          [-18, -6, 6, 18].map((z) => (
            <mesh key={`${x}-${z}`} position={[x, 15.6, z]}>
              <cylinderGeometry args={[0.22, 0.22, 5.2, 8]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.4} />
            </mesh>
          ))
        )}

        {/* Warm illuminated platform interior */}
        <mesh position={[0, 17.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[12, 40]} />
          <meshStandardMaterial
            color="#fef3c7"
            emissive="#fde68a"
            emissiveIntensity={glow}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Ground-level Entry Concourses & Stairwells (North & South of roadway) */}
        {[-17, 17].map((z) => (
          <group key={z} position={[-9.5, 0, z]}>
            <RigidBody type="fixed" colliders="cuboid">
              <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
                <boxGeometry args={[6.5, 6.4, 8]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.75} />
              </mesh>
            </RigidBody>
            {/* Metro sign totems */}
            <mesh position={[-3.4, 4.8, 0]}>
              <boxGeometry args={[0.3, 1.2, 6.2]} />
              <meshStandardMaterial
                color="#2563eb"
                emissive="#3b82f6"
                emissiveIntensity={glow}
              />
            </mesh>
            {/* Skybridge connecting ground stairwell to upper concourse */}
            <mesh position={[4.5, 9.2, 0]} castShadow>
              <boxGeometry args={[6.5, 2.2, 4.4]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* Parked Auto-Rickshaws waiting outside the Metro gate */}
        {[-12, -8, 10].map((z) => (
          <group key={z} position={[-13.5, 0, z]} rotation={[0, Math.PI / 2, 0]}>
            <mesh position={[0, 0.72, 0]} castShadow>
              <boxGeometry args={[1.3, 0.85, 2.2]} />
              <meshStandardMaterial color="#15803d" roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.35, 0.12]} castShadow>
              <boxGeometry args={[1.24, 0.52, 1.85]} />
              <meshStandardMaterial color="#facc15" roughness={0.65} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Northbound Blue Line Metro Train */}
      <group ref={trainNorthRef} position={[-1.9, 14.0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.75, 2.35, 32]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[2.82, 0.45, 32.05]} />
          <meshStandardMaterial color="#2563eb" roughness={0.35} />
        </mesh>
      </group>

      {/* Southbound Violet Line Metro Train */}
      <group ref={trainSouthRef} position={[1.9, 14.0, 80]}>
        <mesh castShadow>
          <boxGeometry args={[2.75, 2.35, 32]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[2.82, 0.45, 32.05]} />
          <meshStandardMaterial color="#7c3aed" roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}
