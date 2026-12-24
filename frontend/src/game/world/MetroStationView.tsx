import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getMarketSignTexture } from '../environment/proceduralTextures';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

const PIER_Z_POSITIONS = [-205, -170, -135, -100, -65, -35, 5, 40, 75, 110, 145, 180, 215] as const;
const CANOPY_Z_POSITIONS = [-21, -15, -9, -3, 3, 9, 15, 21] as const;
const COACH_Z_OFFSETS = [-11.2, 0, 11.2] as const;
const GANGWAY_Z_OFFSETS = [-5.6, 5.6] as const;

interface TrainMaterials {
  body: THREE.Material;
  stripe: THREE.Material;
  window: THREE.Material;
  gangway: THREE.Material;
  acPod: THREE.Material;
  headlight: THREE.Material;
  taillight: THREE.Material;
}

interface TrainGeometries {
  coachBody: THREE.BufferGeometry;
  coachStripe: THREE.BufferGeometry;
  coachWindow: THREE.BufferGeometry;
  gangway: THREE.BufferGeometry;
  acPod: THREE.BufferGeometry;
  cabWindshield: THREE.BufferGeometry;
  lamp: THREE.BufferGeometry;
}

function MetroTrainAssembly({
  direction,
  mats,
  geos
}: {
  direction: 1 | -1;
  mats: TrainMaterials;
  geos: TrainGeometries;
}) {
  const frontZ = direction * 16.28;
  const rearZ = -direction * 16.28;

  return (
    <group>
      {/* 3 Articulated Metro Coaches */}
      {COACH_Z_OFFSETS.map((cz) => (
        <group key={cz} position={[0, 0, cz]}>
          <mesh geometry={geos.coachBody} material={mats.body} castShadow />
          <mesh position={[0, 0.05, 0]} geometry={geos.coachStripe} material={mats.stripe} />
          <mesh position={[0, 0.48, 0]} geometry={geos.coachWindow} material={mats.window} />
          {/* Twin Roof HVAC / AC Pods */}
          <mesh position={[0, 1.32, -2.5]} geometry={geos.acPod} material={mats.acPod} />
          <mesh position={[0, 1.32, 2.5]} geometry={geos.acPod} material={mats.acPod} />
        </group>
      ))}

      {/* Articulated Accordion Gangway Connectors */}
      {GANGWAY_Z_OFFSETS.map((gz) => (
        <mesh key={gz} position={[0, -0.05, gz]} geometry={geos.gangway} material={mats.gangway} />
      ))}

      {/* Leading & Trailing Cab Windshields */}
      <mesh
        position={[0, 0.48, direction * 16.24]}
        geometry={geos.cabWindshield}
        material={mats.window}
      />
      <mesh
        position={[0, 0.48, -direction * 16.24]}
        geometry={geos.cabWindshield}
        material={mats.window}
      />

      {/* Front LED Headlights */}
      {[-0.82, 0.82].map((lx) => (
        <mesh key={`h-${lx}`} position={[lx, -0.58, frontZ]} geometry={geos.lamp} material={mats.headlight} />
      ))}

      {/* Rear Red Tail Lights */}
      {[-0.82, 0.82].map((lx) => (
        <mesh key={`t-${lx}`} position={[lx, -0.58, rearZ]} geometry={geos.lamp} material={mats.taillight} />
      ))}
    </group>
  );
}

/**
 * Elevated Delhi Metro viaduct, station concourse, arched steel truss canopy,
 * DMRC signage, and articulated 3-coach animated trains positioned along x = 126,
 * spanning over the Janpath East / Yamuna Bridge corridor.
 */
export function MetroStationView() {
  const gl = useThree((s) => s.gl);
  const trainNorthRef = useRef<THREE.Group>(null);
  const trainSouthRef = useRef<THREE.Group>(null);
  const pierInstRef = useRef<THREE.InstancedMesh>(null);
  const columnInstRef = useRef<THREE.InstancedMesh>(null);
  const trussInstRef = useRef<THREE.InstancedMesh>(null);

  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const glow = timeOfDay === 'night' ? 2.1 : timeOfDay === 'dusk' ? 1.4 : 0.65;

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const metalDarkMat = useMemo(
    () =>
      getSharedPbrMaterial('metal-dark', {
        gl,
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const glassCurtainMat = useMemo(
    () =>
      getSharedPbrMaterial('glass-curtain', {
        gl,
        repeat: [2, 1],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const dmrcSignTex = useMemo(
    () => getMarketSignTexture('DELHI METRO • DMRC', 'BLUE & VIOLET LINE STATION', '#1e3a8a'),
    []
  );

  const localMats = useMemo(
    () => ({
      viaduct: new THREE.MeshStandardMaterial({ color: '#b4afa6', roughness: 0.85 }),
      pier: new THREE.MeshStandardMaterial({ color: '#9d988f', roughness: 0.88 }),
      concourse: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75 }),
      column: new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.55, roughness: 0.36 }),
      roofDeck: new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.48, roughness: 0.38 }),
      entryWall: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.75 }),
      dmrcFascia: new THREE.MeshStandardMaterial({
        color: '#1d4ed8',
        emissive: '#1e40af',
        emissiveIntensity: 0.45,
        roughness: 0.4
      }),
      dmrcTotem: new THREE.MeshStandardMaterial({
        color: '#2563eb',
        emissive: '#3b82f6',
        emissiveIntensity: 0.65
      }),
      platformGlow: new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fde68a',
        emissiveIntensity: 0.65,
        side: THREE.DoubleSide
      }),
      trainBody: new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.58,
        roughness: 0.28
      }),
      blueStripe: new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35 }),
      violetStripe: new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.35 }),
      gangway: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 }),
      acPod: new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.35, roughness: 0.5 }),
      headlight: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fef08a',
        emissiveIntensity: 1.8
      }),
      taillight: new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#dc2626',
        emissiveIntensity: 1.4
      })
    }),
    []
  );

  useEffect(() => {
    localMats.dmrcFascia.emissiveIntensity = glow * 0.45;
    localMats.dmrcTotem.emissiveIntensity = glow;
    localMats.platformGlow.emissiveIntensity = glow;
    localMats.headlight.emissiveIntensity = timeOfDay === 'night' ? 2.6 : 1.4;
    localMats.taillight.emissiveIntensity = timeOfDay === 'night' ? 2.0 : 1.1;
  }, [glow, timeOfDay, localMats]);

  const pierGeo = useMemo(() => new THREE.CylinderGeometry(0.95, 1.15, 12, 12), []);
  const columnGeo = useMemo(() => new THREE.CylinderGeometry(0.22, 0.22, 5.2, 8), []);
  const unitBoxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);

  const trainGeos = useMemo<TrainGeometries>(
    () => ({
      coachBody: new THREE.BoxGeometry(2.75, 2.35, 10.1),
      coachStripe: new THREE.BoxGeometry(2.81, 0.36, 10.12),
      coachWindow: new THREE.BoxGeometry(2.79, 0.68, 8.9),
      gangway: new THREE.BoxGeometry(2.15, 1.98, 1.15),
      acPod: new THREE.BoxGeometry(1.65, 0.32, 2.35),
      cabWindshield: new THREE.BoxGeometry(2.1, 0.82, 0.12),
      lamp: new THREE.BoxGeometry(0.32, 0.22, 0.1)
    }),
    []
  );

  useEffect(() => {
    return () => {
      pierGeo.dispose();
      columnGeo.dispose();
      unitBoxGeo.dispose();
      Object.values(trainGeos).forEach((g) => g.dispose());
      Object.values(localMats).forEach((m) => m.dispose());
    };
  }, [pierGeo, columnGeo, unitBoxGeo, trainGeos, localMats]);

  const { pierTransforms, columnTransforms, trussTransforms } = useMemo(() => {
    const piers: InstancedTransform[] = PIER_Z_POSITIONS.map((z) => ({
      position: [0, 6, z]
    }));

    const columns: InstancedTransform[] = [];
    const trusses: InstancedTransform[] = [];

    for (const z of CANOPY_Z_POSITIONS) {
      columns.push(
        { position: [-6.5, 15.6, z] },
        { position: [6.5, 15.6, z] }
      );

      // Arched steel truss ribs over concourse (z in [-21..21])
      trusses.push(
        // Horizontal lower chord
        { position: [0, 18.05, z - 15], scale: [15.4, 0.22, 0.24] },
        // Left pitched rafter
        {
          position: [-3.95, 18.85, z - 15],
          rotation: [0, 0, 0.2],
          scale: [8.1, 0.26, 0.26]
        },
        // Right pitched rafter
        {
          position: [3.95, 18.85, z - 15],
          rotation: [0, 0, -0.2],
          scale: [8.1, 0.26, 0.26]
        },
        // Central vertical king-post
        { position: [0, 18.8, z - 15], scale: [0.22, 1.45, 0.24] }
      );
    }

    // Longitudinal eaves purlins & central ridge beam
    trusses.push(
      { position: [-7.6, 18.05, -15], scale: [0.3, 0.35, 45.2] },
      { position: [7.6, 18.05, -15], scale: [0.3, 0.35, 45.2] },
      { position: [0, 19.65, -15], scale: [0.34, 0.34, 45.2] }
    );

    return { pierTransforms: piers, columnTransforms: columns, trussTransforms: trusses };
  }, []);

  useEffect(() => {
    if (pierInstRef.current) populateInstancedMatrices(pierInstRef.current, pierTransforms);
    if (columnInstRef.current) populateInstancedMatrices(columnInstRef.current, columnTransforms);
    if (trussInstRef.current) populateInstancedMatrices(trussInstRef.current, trussTransforms);
  }, [pierTransforms, columnTransforms, trussTransforms]);

  const northTrainMats = useMemo<TrainMaterials>(
    () => ({
      body: localMats.trainBody,
      stripe: localMats.blueStripe,
      window: glassCurtainMat,
      gangway: localMats.gangway,
      acPod: localMats.acPod,
      headlight: localMats.headlight,
      taillight: localMats.taillight
    }),
    [localMats, glassCurtainMat]
  );

  const southTrainMats = useMemo<TrainMaterials>(
    () => ({
      body: localMats.trainBody,
      stripe: localMats.violetStripe,
      window: glassCurtainMat,
      gangway: localMats.gangway,
      acPod: localMats.acPod,
      headlight: localMats.headlight,
      taillight: localMats.taillight
    }),
    [localMats, glassCurtainMat]
  );

  useFrame(({ clock }) => {
    if (screen !== 'playing' || isPaused) return;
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
      <mesh position={[0, 12, 0]} material={localMats.viaduct} castShadow receiveShadow>
        <boxGeometry args={[7.4, 1.4, 460]} />
      </mesh>

      {/* 13 Instanced Support Piers + 1:1 Fixed Colliders */}
      <instancedMesh
        ref={pierInstRef}
        args={[pierGeo, localMats.pier, pierTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      {PIER_Z_POSITIONS.map((z) => (
        <RigidBody key={z} type="fixed" colliders={false}>
          <CuboidCollider args={[1.15, 6, 1.15]} position={[0, 6, z]} />
        </RigidBody>
      ))}

      {/* Metro Station Complex centered over z = -15 */}
      <group position={[0, 0, -15]}>
        {/* Station concourse deck */}
        <mesh position={[0, 12.6, 0]} material={localMats.concourse} castShadow receiveShadow>
          <boxGeometry args={[14.5, 1.1, 44]} />
        </mesh>

        {/* Blue DMRC fascia bands */}
        {[-7.35, 7.35].map((x) => (
          <mesh key={x} position={[x, 14.1, 0]} material={localMats.dmrcFascia}>
            <boxGeometry args={[0.25, 1.4, 44]} />
          </mesh>
        ))}

        {/* Illuminated DMRC Station Signage Boards on East & West Concourse Faces */}
        {[-7.55, 7.55].map((x) => (
          <mesh
            key={`sign-${x}`}
            position={[x, 14.2, 0]}
            rotation={[0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
          >
            <boxGeometry args={[13.5, 1.45, 0.14]} />
            <meshStandardMaterial
              map={dmrcSignTex ?? undefined}
              color="#ffffff"
              emissive="#93c5fd"
              emissiveIntensity={glow * 0.25}
              roughness={0.35}
            />
          </mesh>
        ))}

        {/* Curved-look roof canopy + 16 Instanced Columns */}
        <mesh position={[0, 18.4, 0]} material={localMats.roofDeck} castShadow>
          <boxGeometry args={[15.8, 0.55, 45]} />
        </mesh>
        <instancedMesh
          ref={columnInstRef}
          args={[columnGeo, localMats.column, columnTransforms.length]}
          frustumCulled={false}
        />

        {/* Warm illuminated platform interior */}
        <mesh
          position={[0, 17.6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={localMats.platformGlow}
        >
          <planeGeometry args={[12, 40]} />
        </mesh>

        {/* Ground-level Entry Concourses & Stairwells (North & South of roadway) */}
        {[-17, 17].map((z) => (
          <group key={z} position={[-9.5, 0, z]}>
            <RigidBody type="fixed" colliders="cuboid">
              <mesh position={[0, 3.2, 0]} material={localMats.entryWall} castShadow receiveShadow>
                <boxGeometry args={[6.5, 6.4, 8]} />
              </mesh>
            </RigidBody>
            {/* DMRC Metro sign totems */}
            <mesh position={[-3.4, 4.8, 0]} material={localMats.dmrcTotem}>
              <boxGeometry args={[0.3, 1.2, 6.2]} />
            </mesh>
            <mesh position={[-3.58, 4.8, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <boxGeometry args={[5.8, 1.05, 0.1]} />
              <meshStandardMaterial
                map={dmrcSignTex ?? undefined}
                color="#ffffff"
                emissive="#93c5fd"
                emissiveIntensity={glow * 0.28}
                roughness={0.35}
              />
            </mesh>
            {/* Skybridge connecting ground stairwell to upper concourse */}
            <mesh position={[4.5, 9.2, 0]} material={localMats.concourse} castShadow>
              <boxGeometry args={[6.5, 2.2, 4.4]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Instanced Arched Steel Truss Ribs over Station Concourse */}
      <instancedMesh
        ref={trussInstRef}
        args={[unitBoxGeo, metalDarkMat, trussTransforms.length]}
        castShadow
        frustumCulled={false}
      />

      {/* Articulated 3-Coach Northbound Blue Line Metro Train */}
      <group ref={trainNorthRef} position={[-1.9, 14.0, 0]}>
        <MetroTrainAssembly direction={1} mats={northTrainMats} geos={trainGeos} />
      </group>

      {/* Articulated 3-Coach Southbound Violet Line Metro Train */}
      <group ref={trainSouthRef} position={[1.9, 14.0, 80]}>
        <MetroTrainAssembly direction={-1} mats={southTrainMats} geos={trainGeos} />
      </group>
    </group>
  );
}
