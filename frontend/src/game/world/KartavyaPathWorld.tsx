import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';
import {
  getAsphaltTextures,
  getGrassTextures,
  getRoadSignTexture,
  getSandstoneTextures,
  getWaterBumpTexture
} from '../environment/proceduralTextures';
import { worldRuntime } from '../systems/worldRuntime';
import { CentralDelhiBuildings } from './CentralDelhiBuildings';
import { DelhiMallView } from './DelhiMallView';
import { DelhiMarketsView } from './DelhiMarketsView';
import { IndiaGateLandmark } from './IndiaGateLandmark';
import { MetroStationView } from './MetroStationView';
import { RedFortView } from './RedFortView';
import {
  BUS_STOP_SHELTERS,
  GANTRY_SIGNS,
  getLampPositions,
  getPromenadeBenchPositions,
  getTreePositions,
  INDIA_GATE_ROUNDABOUT,
  OUTER_DISTRICT_ZONES,
  PROMENADE_KIOSKS,
  ROAD_SEGMENTS,
  ZEBRA_CROSSINGS
} from './worldData';
import {
  BusStopShelterRow,
  KartavyaCurbBorders,
  PromenadeBenchRow,
  PromenadeKioskRow,
  StreetLampRow,
  TreeRow
} from './WorldProps';
import { resolveLoadedDistrictZones, setsEqual } from './worldStreaming';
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
 *
 * Static road/prop geometry comes from `worldData.ts`, repeated props share geometries
 * via `WorldProps.tsx`, and distant districts stream in/out via `worldStreaming.ts`.
 */
export function KartavyaPathWorld() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const screen = useGameStore((s) => s.screen);
  const lampIntensity = timeOfDay === 'night' ? 2.8 : timeOfDay === 'dusk' ? 1.9 : 0.9;
  const kioskGlow = timeOfDay === 'night' ? 1.7 : timeOfDay === 'dusk' ? 1.0 : 0.25;
  const wetRoads = weather === 'rain' && weatherEffects !== 'off';
  const roadColor = wetRoads ? '#282d35' : '#383c42';
  const roadRoughness = wetRoads ? 0.26 : 0.86;
  const roadMetalness = wetRoads ? 0.34 : 0;

  const asphaltLong = useMemo(() => getAsphaltTextures(4, 34), []);
  const asphaltCross = useMemo(() => getAsphaltTextures(34, 3), []);
  const asphaltRing = useMemo(() => getAsphaltTextures(12, 12), []);
  const redStone = useMemo(() => getSandstoneTextures('red', 4, 18), []);
  const buffStone = useMemo(() => getSandstoneTextures('buff', 4, 4), []);
  const grassTex = useMemo(() => getGrassTextures(5, 16), []);
  const waterBump = useMemo(() => getWaterBumpTexture(3, 14), []);

  const treePositions = useMemo(() => getTreePositions(), []);
  const lampPositions = useMemo(() => getLampPositions(), []);
  const benchPositions = useMemo(() => getPromenadeBenchPositions(), []);

  // Distance-based outer district streaming with hysteresis
  const [loadedZones, setLoadedZones] = useState<Set<string>>(() =>
    resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES)
  );
  const loadedZonesRef = useRef(loadedZones);
  const streamCheckElapsed = useRef(0);

  useFrame((_, rawDelta) => {
    if (screen !== 'playing') return;
    streamCheckElapsed.current += rawDelta;
    if (streamCheckElapsed.current < 0.45) return;
    streamCheckElapsed.current = 0;

    const next = resolveLoadedDistrictZones(
      worldRuntime.player.x,
      worldRuntime.player.z,
      loadedZonesRef.current,
      OUTER_DISTRICT_ZONES
    );
    if (!setsEqual(loadedZonesRef.current, next)) {
      loadedZonesRef.current = next;
      setLoadedZones(next);
    }
  });

  const isZoneVisible = (id: string) => screen !== 'playing' || loadedZones.has(id);

  // Roads rendered directly here (bridge deck & Noida corridors render inside YamunaNoidaView)
  const centralRoads = useMemo(
    () =>
      ROAD_SEGMENTS.filter(
        (r) =>
          r.id !== 'chandni-chowk-bazaar-road' &&
          r.id !== 'yamuna-bridge-deck' &&
          r.id !== 'noida-sector-18-link' &&
          r.id !== 'noida-expressway' &&
          r.id !== 'noida-gip-link'
      ),
    []
  );

  return (
    <group>
      {/* Solid expanded NCR ground plane collider (always mounted so vehicles/player stay grounded) */}
      <RigidBody type="fixed" friction={1}>
        <CuboidCollider args={[580, 0.5, 520]} position={[80, -0.5, -100]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[80, 0, -100]} receiveShadow>
          <planeGeometry args={[1160, 1040]} />
          <meshStandardMaterial color="#83775e" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* Connected Central & NCR Road Network from worldData */}
      {centralRoads.map((road, idx) => {
        const tex = road.textureKind === 'long' ? asphaltLong : asphaltCross;
        return (
          <mesh
            key={road.id}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[road.x, 0.02 + idx * 0.0005, road.z]}
            receiveShadow
          >
            <planeGeometry args={[road.width, road.length]} />
            <meshStandardMaterial
              color={roadColor}
              map={tex?.map}
              bumpMap={tex?.bumpMap}
              bumpScale={0.03}
              roughness={roadRoughness}
              metalness={roadMetalness}
            />
          </mesh>
        );
      })}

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

      {/* Zebra Crossings at Intersections & Approaches */}
      {ZEBRA_CROSSINGS.map((zc, idx) => (
        <group key={idx} position={zc.pos} rotation={[0, zc.rotY, 0]}>
          {[-9, -6, -3, 0, 3, 6, 9].map((offset) => (
            <mesh key={offset} rotation={[-Math.PI / 2, 0, 0]} position={[offset, 0, 0]}>
              <planeGeometry args={[1.3, 3.4]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.78} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Red sandstone walkways & granite curbs flanking Kartavya Path */}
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
      <KartavyaCurbBorders />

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

      {/* India Gate C-Hexagon Roundabout & Inner Sandstone Ring */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.025, INDIA_GATE_ROUNDABOUT.z]}
        receiveShadow
      >
        <circleGeometry args={[INDIA_GATE_ROUNDABOUT.outerRadius, 48]} />
        <meshStandardMaterial
          color={roadColor}
          map={asphaltRing?.map}
          bumpMap={asphaltRing?.bumpMap}
          bumpScale={0.03}
          roughness={roadRoughness}
          metalness={roadMetalness}
        />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.032, INDIA_GATE_ROUNDABOUT.z]}
        receiveShadow
      >
        <circleGeometry args={[INDIA_GATE_ROUNDABOUT.innerGrassRadius, 48]} />
        <meshStandardMaterial color="#528049" map={grassTex?.map} roughness={0.92} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.038, INDIA_GATE_ROUNDABOUT.z]}
        receiveShadow
      >
        <ringGeometry
          args={[INDIA_GATE_ROUNDABOUT.innerWalkRadius, INDIA_GATE_ROUNDABOUT.innerGrassRadius, 48]}
        />
        <meshStandardMaterial color="#c26e51" map={redStone?.map} roughness={0.86} />
      </mesh>

      {/* Directional Road Gantry Signboards */}
      {GANTRY_SIGNS.map((sign) => (
        <RoadGantrySign
          key={sign.id}
          position={sign.position}
          rotationY={sign.rotationY}
          title={sign.title}
          subtitle={sign.subtitle}
        />
      ))}

      {/* India Gate Monument */}
      <IndiaGateLandmark position={[INDIA_GATE_ROUNDABOUT.x, 0, INDIA_GATE_ROUNDABOUT.z]} />

      {/* Central Delhi Buildings & Traffic Lights */}
      <CentralDelhiBuildings />

      {/* Shared-Geometry Street Furniture, Kiosks & Trees */}
      <TreeRow positions={treePositions} />
      <StreetLampRow positions={lampPositions} lampIntensity={lampIntensity} />
      <PromenadeBenchRow benches={benchPositions} />
      <PromenadeKioskRow kiosks={PROMENADE_KIOSKS} glow={kioskGlow} />
      <BusStopShelterRow stops={BUS_STOP_SHELTERS} glow={kioskGlow} />

      {/* Raisina Hill / Rashtrapati Bhavan silhouette on the southern horizon */}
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

      {/* Outer Districts streamed cleanly by player distance */}
      {isZoneVisible('red-fort') && <RedFortView />}
      {isZoneVisible('metro-station') && <MetroStationView />}
      {isZoneVisible('delhi-mall') && <DelhiMallView />}
      {isZoneVisible('delhi-markets') && <DelhiMarketsView />}
      {isZoneVisible('yamuna-noida') && <YamunaNoidaView />}
    </group>
  );
}
