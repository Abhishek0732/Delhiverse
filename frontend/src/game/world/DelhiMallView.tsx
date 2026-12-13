import { RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';

/**
 * Modern Delhi shopping mall & outdoor plaza ("Delhi Mall / Select Plaza")
 * positioned at the western end of Rafi Marg (x = -176, z = 65).
 */
export function DelhiMallView() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const neonGlow = timeOfDay === 'night' ? 2.4 : timeOfDay === 'dusk' ? 1.6 : 0.7;

  return (
    <group position={[-178, 0, 65]}>
      {/* Paved mall forecourt & drop-off plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20, 0.03, 0]} receiveShadow>
        <planeGeometry args={[52, 74]} />
        <meshStandardMaterial color="#52525b" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[14, 0.04, 0]} receiveShadow>
        <planeGeometry args={[24, 58]} />
        <meshStandardMaterial color="#d6c7b2" roughness={0.8} />
      </mesh>

      {/* Main Mall Building */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-8, 11, 0]} castShadow receiveShadow>
          <boxGeometry args={[30, 22, 58]} />
          <meshStandardMaterial color="#e7dfd5" roughness={0.72} />
        </mesh>
      </RigidBody>

      {/* Central Glass Curtain-Wall Atrium facing East */}
      <mesh position={[7.15, 10.5, 0]}>
        <boxGeometry args={[0.6, 17, 26]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0284c7"
          emissiveIntensity={neonGlow * 0.45}
          roughness={0.18}
          metalness={0.65}
        />
      </mesh>

      {/* Glowing ground-floor retail display windows */}
      {[-19, 19].map((z) => (
        <mesh key={z} position={[7.15, 4.2, z]}>
          <boxGeometry args={[0.4, 5.4, 12]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={neonGlow * 0.8}
            roughness={0.25}
          />
        </mesh>
      ))}

      {/* Cantilevered Grand Entrance Canopy */}
      <mesh position={[11.5, 6.8, 0]} castShadow>
        <boxGeometry args={[9, 0.85, 22]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.35} />
      </mesh>
      {[-8, 8].map((z) => (
        <mesh key={z} position={[14.5, 3.4, z]} castShadow>
          <cylinderGeometry args={[0.32, 0.36, 6.8, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}

      {/* Glowing "DELHI MALL" Rooftop Signboard & Digital Facade */}
      <mesh position={[7.4, 20.8, 0]}>
        <boxGeometry args={[0.8, 3.6, 20]} />
        <meshStandardMaterial
          color="#0f172a"
          emissive="#ec4899"
          emissiveIntensity={neonGlow * 0.5}
        />
      </mesh>
      <mesh position={[7.9, 20.8, 0]}>
        <boxGeometry args={[0.25, 1.9, 17.5]} />
        <meshStandardMaterial
          color="#fdf2f8"
          emissive="#f472b6"
          emissiveIntensity={neonGlow}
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
          color="#a855f7"
          emissive="#9333ea"
          emissiveIntensity={neonGlow * 0.7}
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
        <meshStandardMaterial color="#38bdf8" roughness={0.15} metalness={0.4} />
      </mesh>

      {/* Outdoor Cafe Umbrellas */}
      {[12, 19, 26].map((z) => (
        <group key={z} position={[17, 0, z]}>
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 3, 8]} />
            <meshStandardMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0, 2.9, 0]} castShadow>
            <coneGeometry args={[2.1, 0.9, 8]} />
            <meshStandardMaterial color={z === 19 ? '#f59e0b' : '#ef4444'} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
