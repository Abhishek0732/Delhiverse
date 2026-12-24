import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getGlassFacadeTexture, getRoadSignTexture } from '../environment/proceduralTextures';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

const UMBRELLA_Z_POSITIONS = [12, 19, 26] as const;

/**
 * Modern Delhi shopping mall & outdoor plaza ("Delhi Mall / Select Plaza")
 * positioned at the western end of Rafi Marg (x = -178, z = 65).
 */
export function DelhiMallView() {
  const gl = useThree((s) => s.gl);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);

  const neonGlow = timeOfDay === 'night' ? 2.4 : timeOfDay === 'dusk' ? 1.6 : 0.7;

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const wetRoads =
    weather === 'rain' && weatherEffects !== 'off' && preset.enableWetRoadReflections;

  const plazaAsphaltMat = useMemo(
    () =>
      getSharedPbrMaterial(wetRoads ? 'asphalt-wet' : 'asphalt-dry', {
        gl,
        repeat: [6, 8],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, wetRoads, preset.anisotropy, preset.textureTier]
  );

  const creamStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-cream', {
        gl,
        repeat: [5, 4],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const buffStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-buff', {
        gl,
        repeat: [3, 3],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const fountainWaterMat = useMemo(
    () =>
      getSharedPbrMaterial('canal-water', {
        gl,
        repeat: [2, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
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

  const grassPlanterMat = useMemo(
    () =>
      getSharedPbrMaterial('grass-vista', {
        gl,
        repeat: [2, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const glassTex = useMemo(() => getGlassFacadeTexture(4, 4), []);
  const mallSignTex = useMemo(() => getRoadSignTexture('DELHI MALL', 'SELECT CITY PLAZA'), []);

  const unitBoxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const umbrellaPoleGeo = useMemo(() => new THREE.CylinderGeometry(0.08, 0.1, 3, 8), []);
  const umbrellaConeGeo = useMemo(() => new THREE.ConeGeometry(2.15, 0.9, 8), []);

  const localMats = useMemo(
    () => ({
      canopy: new THREE.MeshStandardMaterial({
        color: '#1e293b',
        metalness: 0.55,
        roughness: 0.35
      }),
      columnChrome: new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        metalness: 0.65,
        roughness: 0.3
      }),
      cinemaWall: new THREE.MeshStandardMaterial({
        color: '#334155',
        roughness: 0.65
      }),
      fountainBasin: new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.68
      }),
      umbrellaPole: new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.45,
        roughness: 0.35
      }),
      umbrellaCanopy: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.68
      })
    }),
    []
  );

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      umbrellaPoleGeo.dispose();
      umbrellaConeGeo.dispose();
      Object.values(localMats).forEach((m) => m.dispose());
    };
  }, [unitBoxGeo, umbrellaPoleGeo, umbrellaConeGeo, localMats]);

  const mullionInstRef = useRef<THREE.InstancedMesh>(null);
  const curbInstRef = useRef<THREE.InstancedMesh>(null);
  const planterGrassInstRef = useRef<THREE.InstancedMesh>(null);
  const umbrellaPoleInstRef = useRef<THREE.InstancedMesh>(null);
  const umbrellaCanopyInstRef = useRef<THREE.InstancedMesh>(null);

  const {
    mullionTransforms,
    curbTransforms,
    planterGrassTransforms,
    umbrellaPoleTransforms,
    umbrellaCanopyTransforms
  } = useMemo(() => {
    const mullions: InstancedTransform[] = [];

    // Central glass atrium mullions (x = 7.46, y = 10.5, width Z = 26, height = 17)
    for (let z = -12; z <= 12; z += 4) {
      mullions.push({ position: [7.46, 10.5, z], scale: [0.16, 17.0, 0.16] });
    }
    for (const y of [2.1, 6.3, 10.5, 14.7, 18.9]) {
      mullions.push({ position: [7.46, y, 0], scale: [0.18, 0.16, 26.1] });
    }

    // Retail storefront mullions (z = ±19, width = 12, height = 5.4, center y = 4.2)
    for (const rz of [-19, 19]) {
      for (const dz of [-4, 0, 4]) {
        mullions.push({ position: [7.38, 4.2, rz + dz], scale: [0.14, 5.4, 0.14] });
      }
      mullions.push({ position: [7.38, 4.8, rz], scale: [0.16, 0.14, 12.1] });
    }

    // Cinema wing glazing mullions (x = 8.26, y = 10, z = -40, width = 13, height = 7)
    for (const cz of [-44, -40, -36]) {
      mullions.push({ position: [8.26, 10, cz], scale: [0.14, 7.0, 0.14] });
    }
    mullions.push({ position: [8.26, 10, -40], scale: [0.16, 0.14, 13.1] });

    // Stepped entrance plaza curbs & sandstone planter boxes
    const curbs: InstancedTransform[] = [
      // North & South plaza boundary curbs
      { position: [14, 0.11, -29.2], scale: [24.4, 0.22, 0.45] },
      { position: [14, 0.11, 29.2], scale: [24.4, 0.22, 0.45] },
      // Stepped plaza approach riser along x = 26.1
      { position: [26.1, 0.08, -19.5], scale: [0.42, 0.16, 19.8] },
      { position: [26.1, 0.08, 19.5], scale: [0.42, 0.16, 19.8] },
      // Sandstone planter boxes
      { position: [22.5, 0.26, -24.5], scale: [3.2, 0.52, 5.2] },
      { position: [22.5, 0.26, 4.5], scale: [3.2, 0.52, 4.4] },
      { position: [22.5, 0.26, 29.0], scale: [3.2, 0.52, 4.4] },
      // Umbrella weighted stone bases
      ...UMBRELLA_Z_POSITIONS.map((z) => ({
        position: [17, 0.09, z] as [number, number, number],
        scale: [0.95, 0.18, 0.95] as [number, number, number]
      }))
    ];

    const planterGrass: InstancedTransform[] = [
      { position: [22.5, 0.53, -24.5], scale: [2.7, 0.04, 4.7] },
      { position: [22.5, 0.53, 4.5], scale: [2.7, 0.04, 3.9] },
      { position: [22.5, 0.53, 29.0], scale: [2.7, 0.04, 3.9] }
    ];

    const poles: InstancedTransform[] = UMBRELLA_Z_POSITIONS.map((z) => ({
      position: [17, 1.5, z]
    }));

    const canopies: InstancedTransform[] = UMBRELLA_Z_POSITIONS.map((z) => ({
      position: [17, 2.9, z],
      color: z === 19 ? '#f59e0b' : '#ef4444'
    }));

    return {
      mullionTransforms: mullions,
      curbTransforms: curbs,
      planterGrassTransforms: planterGrass,
      umbrellaPoleTransforms: poles,
      umbrellaCanopyTransforms: canopies
    };
  }, []);

  useEffect(() => {
    if (mullionInstRef.current) populateInstancedMatrices(mullionInstRef.current, mullionTransforms);
    if (curbInstRef.current) populateInstancedMatrices(curbInstRef.current, curbTransforms);
    if (planterGrassInstRef.current) {
      populateInstancedMatrices(planterGrassInstRef.current, planterGrassTransforms);
    }
    if (umbrellaPoleInstRef.current) {
      populateInstancedMatrices(umbrellaPoleInstRef.current, umbrellaPoleTransforms);
    }
    if (umbrellaCanopyInstRef.current) {
      populateInstancedMatrices(umbrellaCanopyInstRef.current, umbrellaCanopyTransforms);
    }
  }, [
    mullionTransforms,
    curbTransforms,
    planterGrassTransforms,
    umbrellaPoleTransforms,
    umbrellaCanopyTransforms
  ]);

  useFrame((_, rawDelta) => {
    if (screen === 'playing' && isPaused) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    if (fountainWaterMat.bumpMap) {
      fountainWaterMat.bumpMap.offset.x = (fountainWaterMat.bumpMap.offset.x + dt * 0.045) % 1;
      fountainWaterMat.bumpMap.offset.y = (fountainWaterMat.bumpMap.offset.y + dt * 0.035) % 1;
    }
    if (fountainWaterMat.normalMap) {
      fountainWaterMat.normalMap.offset.x =
        (fountainWaterMat.normalMap.offset.x + dt * 0.045) % 1;
      fountainWaterMat.normalMap.offset.y =
        (fountainWaterMat.normalMap.offset.y + dt * 0.035) % 1;
    }
  });

  return (
    <group position={[-178, 0, 65]}>
      {/* Paved mall forecourt & drop-off plaza (wet/dry PBR asphalt) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[20, 0.03, 0]}
        material={plazaAsphaltMat}
        receiveShadow
      >
        <planeGeometry args={[52, 74]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[14, 0.04, 0]}
        material={creamStoneMat}
        receiveShadow
      >
        <planeGeometry args={[24, 58]} />
      </mesh>

      {/* Main Mall Building */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-8, 11, 0]} material={creamStoneMat} castShadow receiveShadow>
          <boxGeometry args={[30, 22, 58]} />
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

      {/* Instanced Curtain-Wall Glass Mullions across Atrium, Retail & Cinema */}
      <instancedMesh
        ref={mullionInstRef}
        args={[unitBoxGeo, metalDarkMat, mullionTransforms.length]}
        castShadow
        frustumCulled={false}
      />

      {/* Cantilevered Grand Entrance Canopy with Solid Column Colliders */}
      <mesh position={[11.5, 6.8, 0]} material={localMats.canopy} castShadow>
        <boxGeometry args={[9, 0.85, 22]} />
      </mesh>
      {[-8, 8].map((z) => (
        <RigidBody key={z} type="fixed" colliders={false}>
          <CylinderCollider args={[3.4, 0.4]} position={[14.5, 3.4, z]} />
          <mesh position={[14.5, 3.4, z]} material={localMats.columnChrome} castShadow>
            <cylinderGeometry args={[0.32, 0.36, 6.8, 12]} />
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
        <mesh position={[-4, 8, -40]} material={localMats.cinemaWall} castShadow receiveShadow>
          <boxGeometry args={[24, 16, 18]} />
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

      {/* Stepped Entrance Plaza Curbs & Planters */}
      <instancedMesh
        ref={curbInstRef}
        args={[unitBoxGeo, buffStoneMat, curbTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={planterGrassInstRef}
        args={[unitBoxGeo, grassPlanterMat, planterGrassTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />

      {/* Forecourt Decorative Fountain with Animated Water */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[19, 0.45, -16]} material={localMats.fountainBasin} castShadow receiveShadow>
          <cylinderGeometry args={[3.4, 3.8, 0.9, 20]} />
        </mesh>
      </RigidBody>
      <mesh
        position={[19, 0.92, -16]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={fountainWaterMat}
      >
        <circleGeometry args={[3.0, 20]} />
      </mesh>

      {/* Outdoor Cafe Umbrellas (1:1 Colliders + Instanced Poles & Canopies) */}
      {UMBRELLA_Z_POSITIONS.map((z) => (
        <group key={z} position={[17, 0, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[1.5, 0.35]} position={[0, 1.5, 0]} />
          </RigidBody>
        </group>
      ))}
      <instancedMesh
        ref={umbrellaPoleInstRef}
        args={[umbrellaPoleGeo, localMats.umbrellaPole, umbrellaPoleTransforms.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={umbrellaCanopyInstRef}
        args={[umbrellaConeGeo, localMats.umbrellaCanopy, umbrellaCanopyTransforms.length]}
        castShadow
        frustumCulled={false}
      />
    </group>
  );
}
