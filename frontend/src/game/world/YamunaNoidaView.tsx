import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getGlassFacadeTexture } from '../environment/proceduralTextures';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

interface TowerSpec {
  id: string;
  pos: [number, number, number];
  size: [number, number, number];
  color: string;
  accent: string;
}

const NOIDA_TOWERS: TowerSpec[] = [
  {
    id: 'noida-supernova-spire',
    pos: [305, 33, -52],
    size: [26, 66, 26],
    color: '#334155',
    accent: '#38bdf8'
  },
  {
    id: 'noida-sector18-tower-a',
    pos: [305, 22, 20],
    size: [24, 44, 28],
    color: '#475569',
    accent: '#f59e0b'
  },
  {
    id: 'noida-filmcity-media',
    pos: [248, 17, 24],
    size: [22, 34, 24],
    color: '#1e293b',
    accent: '#ec4899'
  },
  {
    id: 'noida-tech-park-ne',
    pos: [315, 25, -108],
    size: [28, 50, 32],
    color: '#64748b',
    accent: '#22d3ee'
  },
  {
    id: 'noida-gip-mall-se',
    pos: [302, 13, 86],
    size: [36, 26, 44],
    color: '#cbd5e1',
    accent: '#a855f7'
  },
  {
    id: 'noida-expressway-west',
    pos: [246, 15, -56],
    size: [20, 30, 26],
    color: '#3b495e',
    accent: '#60a5fa'
  }
];

const CABLE_X_OFFSETS = [-24, -17, -10, 10, 17, 24] as const;

/**
 * Yamuna River, Signature/DND-inspired Cable-Stayed Bridge, and Noida Sector 18 Skyline.
 */
export function YamunaNoidaView() {
  const gl = useThree((s) => s.gl);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);

  const glow = timeOfDay === 'night' ? 2.0 : timeOfDay === 'dusk' ? 1.2 : 0.45;

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const wetRoads =
    weather === 'rain' && weatherEffects !== 'off' && preset.enableWetRoadReflections;
  const roadSurfaceId = wetRoads ? 'asphalt-wet' : 'asphalt-dry';

  const glassTex = useMemo(() => getGlassFacadeTexture(3, 6), []);

  const yamunaWaterMat = useMemo(
    () =>
      getSharedPbrMaterial('canal-water', {
        gl,
        repeat: [10, 56],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const asphaltLongMat = useMemo(
    () =>
      getSharedPbrMaterial(roadSurfaceId, {
        gl,
        repeat: [3, 24],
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
        repeat: [12, 3],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, roadSurfaceId, preset.anisotropy, preset.textureTier, wetRoads]
  );

  const cableInstRef = useRef<THREE.InstancedMesh>(null);
  const unitCableGeo = useMemo(() => new THREE.CylinderGeometry(0.09, 0.09, 1, 6), []);
  const cableMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.72,
        roughness: 0.28
      }),
    []
  );
  useEffect(() => {
    return () => {
      unitCableGeo.dispose();
      cableMat.dispose();
    };
  }, [unitCableGeo, cableMat]);

  const cableTransforms = useMemo<InstancedTransform[]>(() => {
    const topX = 4;
    const topY = 41;
    return CABLE_X_OFFSETS.map((xOffset) => {
      const dx = xOffset - topX;
      const dy = 1.2 - topY;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dx, -dy);
      return {
        position: [(topX + xOffset) / 2, (topY + 1.2) / 2, -9.8],
        rotation: [0, 0, angle],
        scale: [1, len, 1]
      };
    });
  }, []);

  useEffect(() => {
    if (cableInstRef.current) {
      populateInstancedMatrices(cableInstRef.current, cableTransforms);
    }
  }, [cableTransforms]);

  useFrame((_, rawDelta) => {
    if (screen === 'playing' && isPaused) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    if (yamunaWaterMat.bumpMap) {
      yamunaWaterMat.bumpMap.offset.y = (yamunaWaterMat.bumpMap.offset.y + dt * 0.045) % 1;
      yamunaWaterMat.bumpMap.offset.x = (yamunaWaterMat.bumpMap.offset.x + dt * 0.01) % 1;
    }
    if (yamunaWaterMat.normalMap) {
      yamunaWaterMat.normalMap.offset.y = (yamunaWaterMat.normalMap.offset.y + dt * 0.045) % 1;
      yamunaWaterMat.normalMap.offset.x = (yamunaWaterMat.normalMap.offset.x + dt * 0.01) % 1;
    }
  });

  return (
    <group>
      {/* Yamuna Riverbed Backing & Reflective Water Plane (x from 166 to 226) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[196, 0.008, 0]} receiveShadow>
        <planeGeometry args={[60, 620]} />
        <meshStandardMaterial color="#16232b" roughness={0.95} metalness={0.05} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[196, 0.045, 0]}
        material={yamunaWaterMat}
        receiveShadow
      >
        <planeGeometry args={[60, 620]} />
      </mesh>

      {/* Riverbank Stone Embankments */}
      {[166, 226].map((x) => (
        <mesh key={x} position={[x, 0.45, 0]} receiveShadow>
          <boxGeometry args={[2.2, 0.9, 620]} />
          <meshStandardMaterial color="#9e9589" roughness={0.9} />
        </mesh>
      ))}

      {/* Yamuna Cable-Stayed Bridge (carries Janpath East at z = -15 into Noida) */}
      <group position={[196, 0, -15]}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.06, 0]}
          material={asphaltCrossMat}
          receiveShadow
        >
          <planeGeometry args={[64, 18]} />
        </mesh>

        {/* Bridge Safety Side Barriers (solid colliders) */}
        {[-9.3, 9.3].map((z) => (
          <RigidBody key={z} type="fixed" colliders="cuboid">
            <mesh position={[0, 0.75, z]} castShadow>
              <boxGeometry args={[64, 1.5, 0.8]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
            </mesh>
          </RigidBody>
        ))}

        {/* Iconic Angled White Cable-Stayed Pylon */}
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 22, -11.2]} rotation={[0, 0, -0.18]} castShadow>
            <boxGeometry args={[3.2, 46, 2.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.45} />
          </mesh>
        </RigidBody>

        {/* Instanced Steel Stay Cables fanning down to the bridge deck */}
        <instancedMesh
          ref={cableInstRef}
          args={[unitCableGeo, cableMat, cableTransforms.length]}
          frustumCulled={false}
        />
      </group>

      {/* Noida Sector 18 Expressway & Roads */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[275, 0.022, -5]}
        material={asphaltLongMat}
        receiveShadow
      >
        <planeGeometry args={[20, 326]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[278, 0.023, -15]}
        material={asphaltCrossMat}
        receiveShadow
      >
        <planeGeometry args={[106, 18]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[278, 0.023, 65]}
        material={asphaltCrossMat}
        receiveShadow
      >
        <planeGeometry args={[92, 16]} />
      </mesh>

      {/* Noida High-Rise Skyline & Tech Towers with Curtain-Wall Glass */}
      {NOIDA_TOWERS.map((tower) => (
        <group key={tower.id} position={tower.pos}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh castShadow receiveShadow>
              <boxGeometry args={tower.size} />
              <meshStandardMaterial
                color={tower.color}
                map={glassTex ?? undefined}
                roughness={0.22}
                metalness={0.62}
              />
            </mesh>
          </RigidBody>

          {/* Glowing vertical accent crown */}
          <mesh position={[0, tower.size[1] / 2 + 0.6, 0]}>
            <boxGeometry args={[tower.size[0] * 0.86, 1.2, tower.size[2] * 0.86]} />
            <meshStandardMaterial
              color={tower.accent}
              emissive={tower.accent}
              emissiveIntensity={glow}
            />
          </mesh>

          {/* Illuminated glass curtain band facing west toward Delhi */}
          <mesh position={[-tower.size[0] / 2 - 0.08, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[tower.size[2] * 0.84, tower.size[1] * 0.88]} />
            <meshStandardMaterial
              map={glassTex ?? undefined}
              color="#bae6fd"
              emissive={tower.accent}
              emissiveIntensity={glow * 0.38}
              roughness={0.18}
              metalness={0.55}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
