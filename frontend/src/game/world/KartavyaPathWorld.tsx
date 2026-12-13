import { useMemo } from 'react';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';
import { CentralDelhiBuildings } from './CentralDelhiBuildings';
import { DelhiMallView } from './DelhiMallView';
import { IndiaGateLandmark } from './IndiaGateLandmark';
import { MetroStationView } from './MetroStationView';
import { YamunaNoidaView } from './YamunaNoidaView';

/**
 * Delhi NCR World:
 * Central Delhi (Kartavya Path, India Gate, Janpath, Rafi Marg, Raisina Hill),
 * West Corridor (Delhi Mall Plaza), East Corridor (Delhi Metro Station),
 * and Yamuna Cable-Stayed Bridge into Noida Sector 18 Skyline.
 */
export function KartavyaPathWorld() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const lampIntensity = timeOfDay === 'night' ? 2.8 : timeOfDay === 'dusk' ? 1.9 : 0.9;

  const treePositions = useMemo(() => {
    const positions: Array<[number, number, number]> = [];
    for (let z = -55; z <= 135; z += 18) {
      if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
      positions.push([-21, 0, z], [21, 0, z], [-44, 0, z], [44, 0, z]);
    }
    return positions;
  }, []);

  const lampPositions = useMemo(() => {
    const positions: Array<[number, number, number]> = [];
    for (let z = -50; z <= 135; z += 22) {
      if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
      positions.push([-13.5, 0, z], [13.5, 0, z]);
    }
    return positions;
  }, []);

  return (
    <group>
      {/* Solid expanded NCR ground plane collider (covers West Mall to East Noida) */}
      <RigidBody type="fixed" friction={1}>
        <CuboidCollider args={[550, 0.5, 420]} position={[80, -0.5, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[80, 0, 0]} receiveShadow>
          <planeGeometry args={[1100, 840]} />
          <meshStandardMaterial color="#8f8368" roughness={0.95} />
        </mesh>
      </RigidBody>

      {/* Main Kartavya Path asphalt avenue */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 40]} receiveShadow>
        <planeGeometry args={[24, 290]} />
        <meshStandardMaterial color="#36393f" roughness={0.88} />
      </mesh>

      {/* Janpath Cross Avenue + East Extension through Metro Station to Yamuna Bridge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[28, 0.022, -15]} receiveShadow>
        <planeGeometry args={[276, 18]} />
        <meshStandardMaterial color="#373a40" roughness={0.88} />
      </mesh>

      {/* Rafi Marg Cross Avenue + West Extension to Delhi Mall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24, 0.022, 65]} receiveShadow>
        <planeGeometry args={[280, 18]} />
        <meshStandardMaterial color="#373a40" roughness={0.88} />
      </mesh>

      {/* Outer West & East Avenues (x = -99, x = +99) */}
      {[-99, 99].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.021, -5]} receiveShadow>
          <planeGeometry args={[18, 326]} />
          <meshStandardMaterial color="#373a40" roughness={0.88} />
        </mesh>
      ))}

      {/* North Ring & South Secretariat Ring Connectors */}
      {[-156, 149].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, z]} receiveShadow>
          <planeGeometry args={[216, 18]} />
          <meshStandardMaterial color="#373a40" roughness={0.88} />
        </mesh>
      ))}

      {/* Dashed road lane centerline along Kartavya Path */}
      {Array.from({ length: 21 }).map((_, idx) => {
        const z = -45 + idx * 10;
        if ((z > -24 && z < -6) || (z > 56 && z < 74)) return null;
        return (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]} receiveShadow>
            <planeGeometry args={[0.35, 4.5]} />
            <meshStandardMaterial color="#e8d8b0" roughness={0.8} />
          </mesh>
        );
      })}

      {/* Red sandstone walkways flanking Kartavya Path */}
      {[-16, 16].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.032, 25]} receiveShadow>
            <planeGeometry args={[8, 60]} />
            <meshStandardMaterial color="#b46348" roughness={0.85} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.032, 107]} receiveShadow>
            <planeGeometry args={[8, 64]} />
            <meshStandardMaterial color="#b46348" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Reflecting water channels */}
      {[-28, 28].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 25]} receiveShadow>
            <planeGeometry args={[8, 56]} />
            <meshStandardMaterial color="#4b7b8a" roughness={0.22} metalness={0.35} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 107]} receiveShadow>
            <planeGeometry args={[8, 56]} />
            <meshStandardMaterial color="#4b7b8a" roughness={0.22} metalness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Central Vista manicured lawns */}
      {[-42, 42].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.018, 25]} receiveShadow>
            <planeGeometry args={[18, 58]} />
            <meshStandardMaterial color="#4d7c45" roughness={0.92} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.018, 107]} receiveShadow>
            <planeGeometry args={[18, 60]} />
            <meshStandardMaterial color="#4d7c45" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* India Gate C-Hexagon Roundabout & Outer Ring Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, -95]} receiveShadow>
        <circleGeometry args={[56, 48]} />
        <meshStandardMaterial color="#3c3f46" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, -95]} receiveShadow>
        <circleGeometry args={[37, 48]} />
        <meshStandardMaterial color="#4d7c45" roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.038, -95]} receiveShadow>
        <ringGeometry args={[33, 37, 48]} />
        <meshStandardMaterial color="#b46348" roughness={0.85} />
      </mesh>

      {/* India Gate Monument */}
      <IndiaGateLandmark position={[0, 0, -95]} />

      {/* Central Delhi Buildings & Traffic Lights */}
      <CentralDelhiBuildings />

      {/* Avenue Neem / Jamun trees */}
      {treePositions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.42, 4.4, 7]} />
            <meshStandardMaterial color="#5d4433" roughness={0.9} />
          </mesh>
          <mesh position={[0, 5.4, 0]} castShadow>
            <dodecahedronGeometry args={[2.5, 1]} />
            <meshStandardMaterial color={index % 2 === 0 ? '#3d6e39' : '#4a7a41'} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Heritage streetlamps */}
      {lampPositions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <mesh position={[0, 3.2, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 6.4, 8]} />
            <meshStandardMaterial color="#272d2f" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, 6.6, 0]}>
            <sphereGeometry args={[0.32, 10, 10]} />
            <meshStandardMaterial
              color="#fff3cf"
              emissive="#ffd080"
              emissiveIntensity={lampIntensity}
            />
          </mesh>
        </group>
      ))}

      {/* Raisina Hill / Secretariat silhouette on the southern horizon */}
      <group position={[0, 0, 195]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 6, 0]} castShadow receiveShadow>
            <boxGeometry args={[95, 12, 26]} />
            <meshStandardMaterial color="#c99568" roughness={0.82} />
          </mesh>
        </RigidBody>
        <mesh position={[0, 16, 0]} castShadow>
          <cylinderGeometry args={[12, 14, 8, 16]} />
          <meshStandardMaterial color="#9e5a40" roughness={0.78} />
        </mesh>
        <mesh position={[0, 21.5, 0]} castShadow>
          <sphereGeometry args={[11, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#6a5448" roughness={0.75} />
        </mesh>
      </group>

      {/* New NCR Views: Delhi Metro Station, Delhi Mall, Yamuna Bridge & Noida Skyline */}
      <MetroStationView />
      <DelhiMallView />
      <YamunaNoidaView />
    </group>
  );
}
