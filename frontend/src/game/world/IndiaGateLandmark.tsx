import { RigidBody } from '@react-three/rapier';

interface IndiaGateLandmarkProps {
  position?: [number, number, number];
}

const SANDSTONE_LIGHT = '#d5a87a';
const SANDSTONE_MID = '#c49060';
const SANDSTONE_DARK = '#a35d42';
const GRANITE_PLINTH = '#6a493e';

/**
 * Stylized architectural India Gate monument & memorial canopy along the Kartavya Path axis.
 */
export function IndiaGateLandmark({ position = [0, 0, -95] }: IndiaGateLandmarkProps) {
  return (
    <group position={position}>
      {/* Stepped octagonal/rectangular red-sandstone plaza plinth */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
          <boxGeometry args={[32, 0.8, 20]} />
          <meshStandardMaterial color={GRANITE_PLINTH} roughness={0.85} />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.05, 0]} receiveShadow castShadow>
          <boxGeometry args={[26, 0.5, 14]} />
          <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* Left monumental pier (solid collider) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-7.2, 11.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 20, 8.2]} />
          <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.78} />
        </mesh>
      </RigidBody>

      {/* Right monumental pier (solid collider) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[7.2, 11.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 20, 8.2]} />
          <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.78} />
        </mesh>
      </RigidBody>

      {/* Decorative side niches & recessed panels */}
      {[-7.2, 7.2].map((x) => (
        <group key={x} position={[x, 10.5, 0]}>
          <mesh position={[0, 0, 4.15]} castShadow>
            <boxGeometry args={[3.4, 11, 0.25]} />
            <meshStandardMaterial color={SANDSTONE_MID} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, -4.15]} castShadow>
            <boxGeometry args={[3.4, 11, 0.25]} />
            <meshStandardMaterial color={SANDSTONE_MID} roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Upper arch bridge & entablature above the central opening */}
      <mesh position={[0, 19.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[21.4, 4.2, 8.6]} />
        <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.76} />
      </mesh>

      {/* Red sandstone cornice trim */}
      <mesh position={[0, 22.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[22.8, 1.1, 9.4]} />
        <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.78} />
      </mesh>

      {/* Upper attic frieze */}
      <mesh position={[0, 24.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[19.2, 3.2, 7.6]} />
        <meshStandardMaterial color={SANDSTONE_MID} roughness={0.78} />
      </mesh>

      {/* Crown cornice & shallow memorial dome */}
      <mesh position={[0, 26.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[20.2, 0.9, 8.2]} />
        <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.8} />
      </mesh>
      <mesh position={[0, 27.6, 0]} castShadow>
        <cylinderGeometry args={[4.4, 5.2, 1.6, 16]} />
        <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.75} />
      </mesh>
      <mesh position={[0, 28.8, 0]} castShadow>
        <sphereGeometry args={[3.8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.75} />
      </mesh>

      {/* Central eternal flame pedestal (Amar Jawan Jyoti tribute) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 1.0, 2.2]} />
          <meshStandardMaterial color="#2a2826" roughness={0.6} />
        </mesh>
      </RigidBody>
      <pointLight position={[0, 3.2, 0]} color="#ff9f43" intensity={8} distance={16} />
      <mesh position={[0, 2.65, 0]}>
        <coneGeometry args={[0.22, 0.65, 10]} />
        <meshStandardMaterial color="#ffb142" emissive="#ff7b00" emissiveIntensity={2.4} />
      </mesh>

      {/* Heritage Chhatri canopy pavilion behind India Gate */}
      <group position={[0, 0, -40]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.5, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[6.2, 6.8, 1.0, 8]} />
            <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.85} />
          </mesh>
        </RigidBody>
        {[0, 1, 2, 3].map((idx) => {
          const angle = (idx * Math.PI) / 2 + Math.PI / 4;
          return (
            <mesh
              key={idx}
              position={[Math.cos(angle) * 3.8, 4.5, Math.sin(angle) * 3.8]}
              castShadow
            >
              <cylinderGeometry args={[0.35, 0.42, 7.2, 10]} />
              <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.78} />
            </mesh>
          );
        })}
        <mesh position={[0, 8.4, 0]} castShadow>
          <cylinderGeometry args={[5.2, 5.6, 0.9, 16]} />
          <meshStandardMaterial color={SANDSTONE_DARK} roughness={0.78} />
        </mesh>
        <mesh position={[0, 9.2, 0]} castShadow>
          <sphereGeometry args={[4.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={SANDSTONE_LIGHT} roughness={0.75} />
        </mesh>
      </group>
    </group>
  );
}
