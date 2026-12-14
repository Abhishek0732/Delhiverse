import { useMemo } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';
import {
  getAsphaltTextures,
  getGrassTextures,
  getRoadSignTexture,
  getSandstoneTextures,
  getWaterBumpTexture
} from '../environment/proceduralTextures';
import { CentralDelhiBuildings } from './CentralDelhiBuildings';
import { DelhiMallView } from './DelhiMallView';
import { DelhiMarketsView } from './DelhiMarketsView';
import { IndiaGateLandmark } from './IndiaGateLandmark';
import { MetroStationView } from './MetroStationView';
import { RedFortView } from './RedFortView';
import { YamunaNoidaView } from './YamunaNoidaView';

interface GantrySignProps {
  position: [number, number, number];
  rotationY?: number;
  title: string;
  subtitle: string;
}

function RoadGantrySign({ position, rotationY = 0, title, subtitle }: GantrySignProps) {
  const signTex = useMemo(() => getRoadSignTexture(title, subtitle), [title, subtitle]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[-6.5, 6.5].map((x) => (
        <RigidBody key={x} type="fixed" colliders={false}>
          <CylinderCollider args={[3.4, 0.24]} position={[x, 3.4, 0]} />
          <mesh position={[x, 3.4, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.22, 6.8, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
          </mesh>
        </RigidBody>
      ))}
      <mesh position={[0, 6.5, 0]} castShadow>
        <boxGeometry args={[14, 0.3, 0.3]} />
        <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 6.3, 0]}>
        <boxGeometry args={[9.2, 2.6, 0.25]} />
        <meshStandardMaterial
          map={signTex ?? undefined}
          color="#ffffff"
          roughness={0.45}
        />
      </mesh>
    </group>
  );
}

/**
 * Delhi NCR World:
 * Central Delhi (Kartavya Path, India Gate, Janpath, Rafi Marg, Raisina Hill),
 * Old Delhi (Red Fort / Lal Qila), West Corridor (Delhi Mall Plaza),
 * East Corridor (Delhi Metro Station), and Yamuna Cable-Stayed Bridge into Noida.
 */
export function KartavyaPathWorld() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const lampIntensity = timeOfDay === 'night' ? 2.8 : timeOfDay === 'dusk' ? 1.9 : 0.9;

  const asphaltLong = useMemo(() => getAsphaltTextures(4, 34), []);
  const asphaltCross = useMemo(() => getAsphaltTextures(34, 3), []);
  const asphaltRing = useMemo(() => getAsphaltTextures(12, 12), []);
  const redStone = useMemo(() => getSandstoneTextures('red', 4, 18), []);
  const buffStone = useMemo(() => getSandstoneTextures('buff', 4, 4), []);
  const grassTex = useMemo(() => getGrassTextures(5, 16), []);
  const waterBump = useMemo(() => getWaterBumpTexture(3, 14), []);

  const treePositions = useMemo(() => {
    const positions: Array<[number, number, number]> = [];
    for (let z = -55; z <= 135; z += 18) {
      if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
      positions.push([-21, 0, z], [21, 0, z], [-44, 0, z], [44, 0, z]);
    }
    // Trees flanking Netaji Subhash Marg toward Red Fort (leave Chandni Chowk junction open on west)
    for (let z = -255; z <= -175; z += 22) {
      if (z !== -255) {
        positions.push([-19, 0, z]);
      }
      positions.push([19, 0, z]);
    }
    return positions;
  }, []);

  const lampPositions = useMemo(() => {
    const positions: Array<[number, number, number]> = [];
    for (let z = -50; z <= 135; z += 22) {
      if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
      positions.push([-13.2, 0, z], [13.2, 0, z]);
    }
    for (let z = -255; z <= -175; z += 26) {
      positions.push([-13.2, 0, z], [13.2, 0, z]);
    }
    return positions;
  }, []);

  const zebraCrossings = useMemo(
    () => [
      { pos: [0, 0.032, -26.5] as [number, number, number], rotY: 0 },
      { pos: [0, 0.032, -3.5] as [number, number, number], rotY: 0 },
      { pos: [0, 0.032, 53.5] as [number, number, number], rotY: 0 },
      { pos: [0, 0.032, 76.5] as [number, number, number], rotY: 0 },
      { pos: [-14, 0.032, -15] as [number, number, number], rotY: Math.PI / 2 },
      { pos: [14, 0.032, -15] as [number, number, number], rotY: Math.PI / 2 },
      { pos: [-14, 0.032, 65] as [number, number, number], rotY: Math.PI / 2 },
      { pos: [14, 0.032, 65] as [number, number, number], rotY: Math.PI / 2 }
    ],
    []
  );

  return (
    <group>
      {/* Solid expanded NCR ground plane collider (covers Red Fort, Mall, and Noida) */}
      <RigidBody type="fixed" friction={1}>
        <CuboidCollider args={[580, 0.5, 520]} position={[80, -0.5, -100]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[80, 0, -100]} receiveShadow>
          <planeGeometry args={[1160, 1040]} />
          <meshStandardMaterial color="#83775e" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* Main Kartavya Path + Netaji Subhash Marg North toward Red Fort */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -48]} receiveShadow>
        <planeGeometry args={[24, 466]} />
        <meshStandardMaterial
          color="#383c42"
          map={asphaltLong?.map}
          bumpMap={asphaltLong?.bumpMap}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>

      {/* Janpath Cross Avenue + East Extension through Metro Station to Yamuna Bridge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[28, 0.022, -15]} receiveShadow>
        <planeGeometry args={[276, 18]} />
        <meshStandardMaterial
          color="#383c42"
          map={asphaltCross?.map}
          bumpMap={asphaltCross?.bumpMap}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>

      {/* Rafi Marg Cross Avenue + West Extension to Delhi Mall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-24, 0.022, 65]} receiveShadow>
        <planeGeometry args={[280, 18]} />
        <meshStandardMaterial
          color="#383c42"
          map={asphaltCross?.map}
          bumpMap={asphaltCross?.bumpMap}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>

      {/* Outer West & East Avenues (x = -99, x = +99) */}
      {[-99, 99].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.021, -5]} receiveShadow>
          <planeGeometry args={[18, 326]} />
          <meshStandardMaterial
            color="#383c42"
            map={asphaltLong?.map}
            bumpMap={asphaltLong?.bumpMap}
            bumpScale={0.03}
            roughness={0.86}
          />
        </mesh>
      ))}

      {/* North Ring & South Secretariat Ring Connectors */}
      {[-156, 149].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, z]} receiveShadow>
          <planeGeometry args={[216, 18]} />
          <meshStandardMaterial
            color="#383c42"
            map={asphaltCross?.map}
            bumpMap={asphaltCross?.bumpMap}
            bumpScale={0.03}
            roughness={0.86}
          />
        </mesh>
      ))}

      {/* Dashed road lane centerline along Kartavya Path & Netaji Subhash Marg */}
      {Array.from({ length: 42 }).map((_, idx) => {
        const z = -270 + idx * 10;
        if (
          (z > -150 && z < -44) ||
          (z > -24 && z < -6) ||
          (z > 56 && z < 74)
        ) {
          return null;
        }
        return (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]} receiveShadow>
            <planeGeometry args={[0.35, 4.5]} />
            <meshStandardMaterial color="#e8d8b0" roughness={0.75} />
          </mesh>
        );
      })}

      {/* Zebra Crossings at Janpath & Rafi Marg Intersections */}
      {zebraCrossings.map((zc, idx) => (
        <group key={idx} position={zc.pos} rotation={[0, zc.rotY, 0]}>
          {[-9, -6, -3, 0, 3, 6, 9].map((offset) => (
            <mesh key={offset} rotation={[-Math.PI / 2, 0, 0]} position={[offset, 0, 0]}>
              <planeGeometry args={[1.3, 3.4]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Red sandstone walkways flanking Kartavya Path */}
      {[-16, 16].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.032, 25]} receiveShadow>
            <planeGeometry args={[8, 60]} />
            <meshStandardMaterial
              color="#c26e51"
              map={redStone?.map}
              bumpMap={redStone?.bumpMap}
              bumpScale={0.03}
              roughness={0.88}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.032, 107]} receiveShadow>
            <planeGeometry args={[8, 64]} />
            <meshStandardMaterial
              color="#c26e51"
              map={redStone?.map}
              bumpMap={redStone?.bumpMap}
              bumpScale={0.03}
              roughness={0.88}
            />
          </mesh>
        </group>
      ))}

      {/* Reflecting water channels with subtle ripple bump */}
      {[-28, 28].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 25]} receiveShadow>
            <planeGeometry args={[8, 56]} />
            <meshStandardMaterial
              color="#3d7080"
              bumpMap={waterBump ?? undefined}
              bumpScale={0.04}
              roughness={0.16}
              metalness={0.45}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 107]} receiveShadow>
            <planeGeometry args={[8, 56]} />
            <meshStandardMaterial
              color="#3d7080"
              bumpMap={waterBump ?? undefined}
              bumpScale={0.04}
              roughness={0.16}
              metalness={0.45}
            />
          </mesh>
        </group>
      ))}

      {/* Central Vista manicured lawns */}
      {[-42, 42].map((x) => (
        <group key={x}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.018, 25]} receiveShadow>
            <planeGeometry args={[18, 58]} />
            <meshStandardMaterial
              color="#54824b"
              map={grassTex?.map}
              bumpMap={grassTex?.bumpMap}
              bumpScale={0.03}
              roughness={0.93}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.018, 107]} receiveShadow>
            <planeGeometry args={[18, 60]} />
            <meshStandardMaterial
              color="#54824b"
              map={grassTex?.map}
              bumpMap={grassTex?.bumpMap}
              bumpScale={0.03}
              roughness={0.93}
            />
          </mesh>
        </group>
      ))}

      {/* India Gate C-Hexagon Roundabout & Outer Ring Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, -95]} receiveShadow>
        <circleGeometry args={[56, 48]} />
        <meshStandardMaterial
          color="#3a3e44"
          map={asphaltRing?.map}
          bumpMap={asphaltRing?.bumpMap}
          bumpScale={0.03}
          roughness={0.86}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, -95]} receiveShadow>
        <circleGeometry args={[37, 48]} />
        <meshStandardMaterial
          color="#528049"
          map={grassTex?.map}
          roughness={0.92}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.038, -95]} receiveShadow>
        <ringGeometry args={[33, 37, 48]} />
        <meshStandardMaterial color="#c26e51" map={redStone?.map} roughness={0.86} />
      </mesh>

      {/* Directional Road Gantry Signboards */}
      <RoadGantrySign
        position={[0, 0, -2]}
        title="INDIA GATE ↑  •  RED FORT ↑"
        subtitle="NOIDA / METRO →   |   DELHI MALL ←"
      />
      <RoadGantrySign
        position={[0, 0, -172]}
        title="RED FORT (LAL QILA) ↑"
        subtitle="OLD DELHI • LAHORI GATE 120m"
      />
      <RoadGantrySign
        position={[82, 0, -15]}
        rotationY={-Math.PI / 2}
        title="DELHI METRO →  •  NOIDA SEC 18 →"
        subtitle="YAMUNA CABLE BRIDGE AHEAD"
      />

      {/* India Gate Monument */}
      <IndiaGateLandmark position={[0, 0, -95]} />

      {/* Old Delhi Red Fort (Lal Qila) */}
      <RedFortView />

      {/* Central Delhi Buildings & Traffic Lights */}
      <CentralDelhiBuildings />

      {/* Organic Neem / Jamun Trees with Solid Trunk Colliders */}
      {treePositions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[2.2, 0.45]} position={[0, 2.2, 0]} />
            <mesh position={[0, 2.2, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.44, 4.4, 8]} />
              <meshStandardMaterial color="#594030" roughness={0.92} />
            </mesh>
          </RigidBody>
          {/* Multi-layered canopy clusters for natural tree silhouette */}
          <mesh position={[0, 5.2, 0]} castShadow>
            <icosahedronGeometry args={[2.3, 1]} />
            <meshStandardMaterial color={index % 2 === 0 ? '#396935' : '#44743c'} roughness={0.88} />
          </mesh>
          <mesh position={[-1.2, 4.8, 0.7]} castShadow>
            <icosahedronGeometry args={[1.55, 1]} />
            <meshStandardMaterial color="#487c40" roughness={0.88} />
          </mesh>
          <mesh position={[1.1, 4.9, -0.6]} castShadow>
            <icosahedronGeometry args={[1.65, 1]} />
            <meshStandardMaterial color="#346131" roughness={0.88} />
          </mesh>
          <mesh position={[0.2, 6.4, 0.2]} castShadow>
            <icosahedronGeometry args={[1.5, 1]} />
            <meshStandardMaterial color="#4f8546" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Heritage Streetlamps with Solid Pole Colliders */}
      {lampPositions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[3.2, 0.22]} position={[0, 3.2, 0]} />
            <mesh position={[0, 3.2, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.18, 6.4, 8]} />
              <meshStandardMaterial color="#272d2f" metalness={0.55} roughness={0.45} />
            </mesh>
          </RigidBody>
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
            <meshStandardMaterial
              color="#d19d70"
              map={buffStone?.map}
              bumpMap={buffStone?.bumpMap}
              bumpScale={0.04}
              roughness={0.82}
            />
          </mesh>
        </RigidBody>
        <mesh position={[0, 16, 0]} castShadow>
          <cylinderGeometry args={[12, 14, 8, 20]} />
          <meshStandardMaterial color="#a65f44" map={redStone?.map} roughness={0.8} />
        </mesh>
        <mesh position={[0, 21.5, 0]} castShadow>
          <sphereGeometry args={[11, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#6a5448" roughness={0.75} />
        </mesh>
      </group>

      {/* NCR Views: Delhi Metro Station, Delhi Mall, Markets & Yamuna–Noida Skyline */}
      <MetroStationView />
      <DelhiMallView />
      <DelhiMarketsView />
      <YamunaNoidaView />
    </group>
  );
}
