import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getRoadSignTexture } from '../environment/proceduralTextures';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset, type TextureTier } from '../platform/qualityPresets';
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
  InstancedRoadMarkings,
  KartavyaCurbBorders,
  PromenadeBenchRow,
  PromenadeFurnitureRow,
  PromenadeKioskRow,
  StreetLampRow,
  TreeRow,
  UtilityPoleRow
} from './WorldProps';
import {
  getDistrictStreamingScale,
  resolveLoadedDistrictZones,
  setsEqual
} from './worldStreaming';
import { YamunaNoidaView } from './YamunaNoidaView';

interface GantrySignProps {
  position: [number, number, number];
  rotationY?: number;
  title: string;
  subtitle: string;
  metalMaterial: THREE.Material;
}

function RoadGantrySign({
  position,
  rotationY = 0,
  title,
  subtitle,
  metalMaterial
}: GantrySignProps) {
  const signTex = useMemo(() => getRoadSignTexture(title, subtitle), [title, subtitle]);

  const mergedFrameGeo = useMemo(() => {
    const rawParts: THREE.BufferGeometry[] = [];
    for (const x of [-6.5, 6.5]) {
      const col = new THREE.CylinderGeometry(0.18, 0.22, 7.7, 8);
      col.translate(x, 3.85, 0);
      rawParts.push(col);

      const plinth = new THREE.BoxGeometry(0.74, 0.16, 0.74);
      plinth.translate(x, 0.08, 0);
      rawParts.push(plinth);

      const collar = new THREE.CylinderGeometry(0.26, 0.34, 0.2, 8);
      collar.translate(x, 0.24, 0);
      rawParts.push(collar);
    }

    const upperBar = new THREE.BoxGeometry(14, 0.28, 0.28);
    upperBar.translate(0, 7.55, 0);
    rawParts.push(upperBar);

    const lowerBar = new THREE.BoxGeometry(13.4, 0.16, 0.18);
    lowerBar.translate(0, 4.65, 0);
    rawParts.push(lowerBar);

    for (const bx of [-3.2, 3.2]) {
      const bracket = new THREE.BoxGeometry(0.14, 2.9, 0.12);
      bracket.translate(bx, 6.1, -0.16);
      rawParts.push(bracket);
    }

    const normalized = rawParts.map((geo) => {
      const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
      if (!nonIdx.attributes.uv) {
        const count = nonIdx.attributes.position.count;
        nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      if (!nonIdx.attributes.normal) {
        nonIdx.computeVertexNormals();
      }
      geo.dispose();
      return nonIdx;
    });

    const merged = mergeGeometries(normalized, false);
    for (const g of normalized) {
      g.dispose();
    }
    return merged ?? new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }, []);

  useEffect(() => () => mergedFrameGeo.dispose(), [mergedFrameGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[-6.5, 6.5].map((x) => (
        <RigidBody key={x} type="fixed" colliders={false}>
          <CylinderCollider args={[3.4, 0.24]} position={[x, 3.4, 0]} />
        </RigidBody>
      ))}
      <mesh geometry={mergedFrameGeo} material={metalMaterial} castShadow receiveShadow />
      <mesh position={[0, 6.05, 0]}>
        <boxGeometry args={[9.2, 2.35, 0.25]} />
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
 * Raised sandstone coping walls, submerged inner sandstone steps, and dark stone
 * canal bed for the 4 Central Vista reflecting water channels (x = ±28, z = 25 & 107)
 * in 3 InstancedMesh draw calls.
 */
function CanalCopingBorders({
  gl,
  anisotropy,
  textureTier
}: {
  gl: THREE.WebGLRenderer;
  anisotropy: number;
  textureTier: TextureTier;
}) {
  const outerWallRef = useRef<THREE.InstancedMesh>(null);
  const innerLedgeRef = useRef<THREE.InstancedMesh>(null);
  const bedRef = useRef<THREE.InstancedMesh>(null);

  const buffMat = useMemo(
    () => getSharedPbrMaterial('sandstone-buff', { gl, repeat: [2, 8], anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );
  const redMat = useMemo(
    () => getSharedPbrMaterial('sandstone-red', { gl, repeat: [2, 8], anisotropy, textureTier }),
    [gl, anisotropy, textureTier]
  );
  const darkBedMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#18242b',
        roughness: 0.92,
        metalness: 0.08
      }),
    []
  );
  useEffect(() => () => darkBedMat.dispose(), [darkBedMat]);

  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(() => () => unitBox.dispose(), [unitBox]);

  const { outerTransforms, innerTransforms, bedTransforms } = useMemo(() => {
    const outer: InstancedTransform[] = [];
    const inner: InstancedTransform[] = [];
    const beds: InstancedTransform[] = [];
    for (const cx of [-28, 28]) {
      for (const cz of [25, 107]) {
        // Raised outer coping walls (height 0.24m)
        outer.push(
          { position: [cx - 4.2, 0.12, cz], scale: [0.46, 0.24, 56.8] },
          { position: [cx + 4.2, 0.12, cz], scale: [0.46, 0.24, 56.8] },
          { position: [cx, 0.12, cz - 28.2], scale: [8.86, 0.24, 0.46] },
          { position: [cx, 0.12, cz + 28.2], scale: [8.86, 0.24, 0.46] }
        );
        // Upper inner water-edge sandstone ledges (height 0.10m) + submerged inner steps (top y = 0.044m)
        inner.push(
          { position: [cx - 3.78, 0.05, cz], scale: [0.4, 0.1, 56.0] },
          { position: [cx + 3.78, 0.05, cz], scale: [0.4, 0.1, 56.0] },
          { position: [cx, 0.05, cz - 27.78], scale: [7.96, 0.1, 0.4] },
          { position: [cx, 0.05, cz + 27.78], scale: [7.96, 0.1, 0.4] },
          { position: [cx - 3.45, 0.026, cz], scale: [0.28, 0.036, 55.3] },
          { position: [cx + 3.45, 0.026, cz], scale: [0.28, 0.036, 55.3] },
          { position: [cx, 0.026, cz - 27.45], scale: [7.18, 0.036, 0.28] },
          { position: [cx, 0.026, cz + 27.45], scale: [7.18, 0.036, 0.28] }
        );
        // Dark stone canal bed underneath water plane (y = 0.014)
        beds.push({
          position: [cx, 0.014, cz],
          scale: [7.94, 0.016, 55.94]
        });
      }
    }
    return { outerTransforms: outer, innerTransforms: inner, bedTransforms: beds };
  }, []);

  useEffect(() => {
    if (outerWallRef.current) populateInstancedMatrices(outerWallRef.current, outerTransforms);
    if (innerLedgeRef.current) populateInstancedMatrices(innerLedgeRef.current, innerTransforms);
    if (bedRef.current) populateInstancedMatrices(bedRef.current, bedTransforms);
  }, [outerTransforms, innerTransforms, bedTransforms]);

  return (
    <group>
      <instancedMesh
        ref={outerWallRef}
        args={[unitBox, buffMat, outerTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={innerLedgeRef}
        args={[unitBox, redMat, innerTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={bedRef}
        args={[unitBox, darkBedMat, bedTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}

/**
 * Delhi NCR World:
 * Central Delhi (Kartavya Path, India Gate, Janpath, Rafi Marg, Raisina Hill),
 * Old Delhi (Red Fort / Lal Qila), West Corridor (Delhi Mall Plaza),
 * East Corridor (Delhi Metro Station), and Yamuna Cable-Stayed Bridge into Noida.
 *
 * Static road/prop geometry comes from `worldData.ts`, repeated props are instanced
 * via `WorldProps.tsx`, and distant districts stream in/out via `worldStreaming.ts`.
 */
export function KartavyaPathWorld() {
  const gl = useThree((s) => s.gl);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const lampIntensity = timeOfDay === 'night' ? 2.8 : timeOfDay === 'dusk' ? 1.9 : 0.9;
  const kioskGlow = timeOfDay === 'night' ? 1.7 : timeOfDay === 'dusk' ? 1.0 : 0.25;
  const wetRoads =
    weather === 'rain' && weatherEffects !== 'off' && preset.enableWetRoadReflections;
  const roadSurfaceId = wetRoads ? 'asphalt-wet' : 'asphalt-dry';

  const asphaltLongMat = useMemo(
    () =>
      getSharedPbrMaterial(roadSurfaceId, {
        gl,
        repeat: [4, 34],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, roadSurfaceId, preset.anisotropy, preset.textureTier, wetRoads]
  );
  const asphaltCrossMat = useMemo(
    () =>
      getSharedPbrMaterial(roadSurfaceId, {
        gl,
        repeat: [34, 3],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, roadSurfaceId, preset.anisotropy, preset.textureTier, wetRoads]
  );
  const asphaltRingMat = useMemo(
    () =>
      getSharedPbrMaterial(roadSurfaceId, {
        gl,
        repeat: [12, 12],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, roadSurfaceId, preset.anisotropy, preset.textureTier, wetRoads]
  );
  const redSandstoneWalkMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-red', {
        gl,
        repeat: [4, 18],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const buffSandstoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-buff', {
        gl,
        repeat: [4, 4],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const redSandstoneDrumMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-red', {
        gl,
        repeat: [4, 4],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const grassVistaMat = useMemo(
    () =>
      getSharedPbrMaterial('grass-vista', {
        gl,
        repeat: [5, 16],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const canalWaterMat = useMemo(
    () =>
      getSharedPbrMaterial('canal-water', {
        gl,
        repeat: [3, 14],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const gantryMetalMat = useMemo(
    () =>
      getSharedPbrMaterial('metal-dark', {
        gl,
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const treePositions = useMemo(() => getTreePositions(), []);
  const lampPositions = useMemo(() => getLampPositions(), []);
  const benchPositions = useMemo(() => getPromenadeBenchPositions(), []);

  const districtStreamingScale = getDistrictStreamingScale(graphicsQuality);

  // Distance-based outer district streaming with hysteresis & preset radius scaling
  const [loadedZones, setLoadedZones] = useState<Set<string>>(() =>
    resolveLoadedDistrictZones(0, 24, new Set(), OUTER_DISTRICT_ZONES, districtStreamingScale)
  );
  const loadedZonesRef = useRef(loadedZones);
  const streamCheckElapsed = useRef(0);

  useEffect(() => {
    const px = screen === 'playing' ? worldRuntime.player.x : 0;
    const pz = screen === 'playing' ? worldRuntime.player.z : 24;
    const next = resolveLoadedDistrictZones(
      px,
      pz,
      loadedZonesRef.current,
      OUTER_DISTRICT_ZONES,
      districtStreamingScale
    );
    if (!setsEqual(loadedZonesRef.current, next)) {
      loadedZonesRef.current = next;
      setLoadedZones(next);
    }
  }, [districtStreamingScale, screen]);

  useFrame((_, rawDelta) => {
    const paused = screen === 'playing' && isPaused;

    // Gentle canal water ripple scroll when active
    if (!paused) {
      const dt = Math.min(Math.max(rawDelta, 0), 0.05);
      if (canalWaterMat.bumpMap) {
        canalWaterMat.bumpMap.offset.y = (canalWaterMat.bumpMap.offset.y + dt * 0.06) % 1;
        canalWaterMat.bumpMap.offset.x = (canalWaterMat.bumpMap.offset.x + dt * 0.015) % 1;
      }
      if (canalWaterMat.normalMap) {
        canalWaterMat.normalMap.offset.y = (canalWaterMat.normalMap.offset.y + dt * 0.06) % 1;
        canalWaterMat.normalMap.offset.x = (canalWaterMat.normalMap.offset.x + dt * 0.015) % 1;
      }
    }

    if (screen !== 'playing') return;
    streamCheckElapsed.current += rawDelta;
    if (streamCheckElapsed.current < 0.45) return;
    streamCheckElapsed.current = 0;

    const next = resolveLoadedDistrictZones(
      worldRuntime.player.x,
      worldRuntime.player.z,
      loadedZonesRef.current,
      OUTER_DISTRICT_ZONES,
      districtStreamingScale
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
      {centralRoads.map((road, idx) => (
        <mesh
          key={road.id}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[road.x, 0.02 + idx * 0.0005, road.z]}
          material={road.textureKind === 'long' ? asphaltLongMat : asphaltCrossMat}
          receiveShadow
        >
          <planeGeometry args={[road.width, road.length]} />
        </mesh>
      ))}

      {/* Instanced road centerline dashes, zebra crossings, edge lines & storm drain grates */}
      <InstancedRoadMarkings zebraCrossings={ZEBRA_CROSSINGS} />

      {/* Red sandstone walkways & bevelled granite/sandstone curbs flanking Kartavya Path */}
      {[-16, 16].map((x) => (
        <group key={x}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.032, 25]}
            material={redSandstoneWalkMat}
            receiveShadow
          >
            <planeGeometry args={[8, 60]} />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.032, 107]}
            material={redSandstoneWalkMat}
            receiveShadow
          >
            <planeGeometry args={[8, 64]} />
          </mesh>
        </group>
      ))}
      <KartavyaCurbBorders
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />

      {/* Reflecting water channels with raised sandstone coping walls, submerged inner steps, dark bed & animated ripple */}
      {[-28, 28].map((x) => (
        <group key={x}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.055, 25]}
            material={canalWaterMat}
            receiveShadow
          >
            <planeGeometry args={[7.94, 55.94]} />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.055, 107]}
            material={canalWaterMat}
            receiveShadow
          >
            <planeGeometry args={[7.94, 55.94]} />
          </mesh>
        </group>
      ))}
      {graphicsQuality !== 'low' && (
        <CanalCopingBorders
          gl={gl}
          anisotropy={preset.anisotropy}
          textureTier={preset.textureTier}
        />
      )}

      {/* Central Vista manicured lawns */}
      {[-42, 42].map((x) => (
        <group key={x}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.018, 25]}
            material={grassVistaMat}
            receiveShadow
          >
            <planeGeometry args={[18, 58]} />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.018, 107]}
            material={grassVistaMat}
            receiveShadow
          >
            <planeGeometry args={[18, 60]} />
          </mesh>
        </group>
      ))}

      {/* India Gate C-Hexagon Roundabout & Inner Sandstone Ring */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.025, INDIA_GATE_ROUNDABOUT.z]}
        material={asphaltRingMat}
        receiveShadow
      >
        <circleGeometry args={[INDIA_GATE_ROUNDABOUT.outerRadius, 48]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.032, INDIA_GATE_ROUNDABOUT.z]}
        material={grassVistaMat}
        receiveShadow
      >
        <circleGeometry args={[INDIA_GATE_ROUNDABOUT.innerGrassRadius, 48]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[INDIA_GATE_ROUNDABOUT.x, 0.038, INDIA_GATE_ROUNDABOUT.z]}
        material={redSandstoneWalkMat}
        receiveShadow
      >
        <ringGeometry
          args={[INDIA_GATE_ROUNDABOUT.innerWalkRadius, INDIA_GATE_ROUNDABOUT.innerGrassRadius, 48]}
        />
      </mesh>

      {/* Directional Road Gantry Signboards */}
      {GANTRY_SIGNS.map((sign) => (
        <RoadGantrySign
          key={sign.id}
          position={sign.position}
          rotationY={sign.rotationY}
          title={sign.title}
          subtitle={sign.subtitle}
          metalMaterial={gantryMetalMat}
        />
      ))}

      {/* India Gate Monument */}
      <IndiaGateLandmark position={[INDIA_GATE_ROUNDABOUT.x, 0, INDIA_GATE_ROUNDABOUT.z]} />

      {/* Central Delhi Buildings & Traffic Lights */}
      <CentralDelhiBuildings />

      {/* Instanced Streetscape, Lamps, Benches, Bus Stops, Utility Poles & Promenade Furniture */}
      <TreeRow
        positions={treePositions}
        maxInstancedTrees={preset.maxInstancedTrees}
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />
      <StreetLampRow
        positions={lampPositions}
        lampIntensity={lampIntensity}
        timeOfDay={timeOfDay}
        enableStreetlightPools={preset.enableStreetlightPools}
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />
      <PromenadeBenchRow
        benches={benchPositions}
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />
      <PromenadeKioskRow
        kiosks={PROMENADE_KIOSKS}
        glow={kioskGlow}
        textureTier={preset.textureTier}
      />
      <BusStopShelterRow
        stops={BUS_STOP_SHELTERS}
        glow={kioskGlow}
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />
      <UtilityPoleRow
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />
      <PromenadeFurnitureRow
        anisotropy={preset.anisotropy}
        textureTier={preset.textureTier}
      />

      {/* Raisina Hill / Rashtrapati Bhavan silhouette on the southern horizon */}
      <group position={[0, 0, 195]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 6, 0]} material={buffSandstoneMat} castShadow receiveShadow>
            <boxGeometry args={[95, 12, 26]} />
          </mesh>
        </RigidBody>
        <mesh position={[0, 16, 0]} material={redSandstoneDrumMat} castShadow>
          <cylinderGeometry args={[12, 14, 8, 20]} />
        </mesh>
        <mesh position={[0, 21.5, 0]} castShadow>
          <sphereGeometry args={[11, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#6a5448" roughness={0.62} metalness={0.18} />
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
