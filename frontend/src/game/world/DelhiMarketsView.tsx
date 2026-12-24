import { useEffect, useMemo, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { cloneGltfScene, loadGltfAsset } from '../assets/assetLoader';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { getMarketSignTexture } from '../environment/proceduralTextures';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

interface ShopSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
  depth: number;
  wallColor: string;
  awningColor: string;
  title: string;
  subtitle: string;
  signBg: string;
}

const CHANDNI_CHOWK_SHOPS: ShopSpec[] = [
  {
    id: 'cc-paranthe',
    x: -38,
    z: -241,
    rotY: Math.PI,
    width: 20,
    height: 11,
    depth: 12,
    wallColor: '#e5c69d',
    awningColor: '#dc2626',
    title: 'PARANTHE WALI GALI',
    subtitle: 'OLD DELHI HERITAGE STREET FOOD',
    signBg: '#991b1b'
  },
  {
    id: 'cc-sarees',
    x: -64,
    z: -241,
    rotY: Math.PI,
    width: 22,
    height: 12,
    depth: 12,
    wallColor: '#f0d8b8',
    awningColor: '#d97706',
    title: 'CHANDNI SAREE EMPORIUM',
    subtitle: 'BRIDAL SILK & ZARI',
    signBg: '#92400e'
  },
  {
    id: 'cc-jewels',
    x: -92,
    z: -241,
    rotY: Math.PI,
    width: 22,
    height: 10.5,
    depth: 12,
    wallColor: '#dfd0bc',
    awningColor: '#1d4ed8',
    title: 'DARIBA KALAN JEWELLERS',
    subtitle: 'SILVER & KUNDAN',
    signBg: '#1e3a8a'
  },
  {
    id: 'cc-spices',
    x: -120,
    z: -241,
    rotY: Math.PI,
    width: 22,
    height: 11.5,
    depth: 12,
    wallColor: '#e8cba5',
    awningColor: '#15803d',
    title: 'KHARI BAOLI SPICES',
    subtitle: 'DRY FRUITS • SAFFRON • MASALA',
    signBg: '#14532d'
  },
  {
    id: 'cc-jalebi',
    x: -40,
    z: -271,
    rotY: 0,
    width: 20,
    height: 11,
    depth: 12,
    wallColor: '#edd4b2',
    awningColor: '#ea580c',
    title: 'OLD DELHI JALEBI WALA',
    subtitle: 'HOT JALEBI • RABRI • LASSI',
    signBg: '#9a3412'
  },
  {
    id: 'cc-books',
    x: -68,
    z: -271,
    rotY: 0,
    width: 22,
    height: 12,
    depth: 12,
    wallColor: '#e2c5a1',
    awningColor: '#7c3aed',
    title: 'NAI SARAK BAZAAR',
    subtitle: 'TEXTILES • CRAFTS • PERFUMES',
    signBg: '#5b21b6'
  },
  {
    id: 'cc-electronics',
    x: -96,
    z: -271,
    rotY: 0,
    width: 22,
    height: 11,
    depth: 12,
    wallColor: '#d9c7b2',
    awningColor: '#0284c7',
    title: 'LAJPAT RAI MARKET',
    subtitle: 'CAMERAS • AUDIO • LIGHTS',
    signBg: '#0c4a6e'
  },
  {
    id: 'cc-chaat',
    x: -124,
    z: -271,
    rotY: 0,
    width: 20,
    height: 10.5,
    depth: 12,
    wallColor: '#e9cfb0',
    awningColor: '#be185d',
    title: 'CHANDNI CHAAT CORNER',
    subtitle: 'ALOO TIKKI • KULHAD CHAI',
    signBg: '#831843'
  }
];

const JANPATH_STALLS: Array<{
  id: string;
  x: number;
  z: number;
  canopy: string;
  title: string;
  subtitle: string;
  signBg: string;
}> = [
  {
    id: 'jp-kurtis',
    x: -124,
    z: -29,
    canopy: '#e11d48',
    title: 'JANPATH FASHION STALLS',
    subtitle: 'KURTIS • SCARVES • DENIM',
    signBg: '#881337'
  },
  {
    id: 'jp-crafts',
    x: -140,
    z: -29,
    canopy: '#d97706',
    title: 'GUJARATI HANDICRAFTS',
    subtitle: 'BAGS • BANGLES • DECOR',
    signBg: '#78350f'
  },
  {
    id: 'jp-sarojini',
    x: -156,
    z: -29,
    canopy: '#2563eb',
    title: 'SAROJINI STYLE FLEA',
    subtitle: 'STREETWEAR • SUNGLASSES',
    signBg: '#1e3a8a'
  },
  {
    id: 'jp-chai',
    x: -132,
    z: -2,
    canopy: '#059669',
    title: 'JANPATH CHAI & MOMOS',
    subtitle: 'HOT TEA • ROLLS • CHAAT',
    signBg: '#064e3b'
  },
  {
    id: 'jp-juttis',
    x: -150,
    z: -2,
    canopy: '#9333ea',
    title: 'DELHI HAAT FOOTWEAR',
    subtitle: 'JUTTIS • KOLHAPURIS • CAPS',
    signBg: '#4c1d95'
  }
];

const BUNTING_X_POSITIONS = [-36, -54, -72, -90, -108, -126] as const;
const LANTERN_Z_OFFSETS = [-6, -3, 0, 3, 6] as const;

function disposeClonedMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m?.dispose());
    } else {
      mesh.material.dispose();
    }
  });
}

function normalizePropGroup(group: THREE.Group, targetHeight: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetHeight / maxDim;
  group.scale.setScalar(scale);
  group.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  return group;
}

function BazaarShopBlock({
  shop,
  glow,
  stoneMat,
  woodCounterMat
}: {
  shop: ShopSpec;
  glow: number;
  stoneMat: THREE.Material;
  woodCounterMat: THREE.Material;
}) {
  const signTex = useMemo(
    () => getMarketSignTexture(shop.title, shop.subtitle, shop.signBg),
    [shop.title, shop.subtitle, shop.signBg]
  );

  return (
    <group position={[shop.x, 0, shop.z]} rotation={[0, shop.rotY, 0]}>
      {/* Shophouse building with solid collider */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, shop.height / 2, 0]} material={stoneMat} castShadow receiveShadow>
          <boxGeometry args={[shop.width, shop.height, shop.depth]} />
        </mesh>
      </RigidBody>

      {/* Colourful market awning */}
      <mesh position={[0, 3.8, shop.depth / 2 + 1.4]} rotation={[0.28, 0, 0]} castShadow>
        <boxGeometry args={[shop.width - 1.2, 0.2, 3.2]} />
        <meshStandardMaterial color={shop.awningColor} roughness={0.72} />
      </mesh>

      {/* Glowing Hindi/English style market signboard */}
      <mesh position={[0, 5.4, shop.depth / 2 + 0.16]}>
        <boxGeometry args={[shop.width - 2.4, 2.2, 0.18]} />
        <meshStandardMaterial
          map={signTex ?? undefined}
          color="#ffffff"
          emissive="#fef08a"
          emissiveIntensity={glow * 0.22}
          roughness={0.45}
        />
      </mesh>

      {/* Street-side vendor counter with solid collider */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh
          position={[0, 0.65, shop.depth / 2 + 1.2]}
          material={woodCounterMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[shop.width * 0.55, 1.3, 1.5]} />
        </mesh>
      </RigidBody>
    </group>
  );
}

/**
 * Iconic bustling Delhi markets:
 * 1. Chandni Chowk Bazaar west of Red Fort (z = -256, x = -14 to -150)
 * 2. Janpath & Sarojini-style Flea Market off Janpath West (z = -15, x = -114 to -170)
 */
export function DelhiMarketsView() {
  const gl = useThree((s) => s.gl);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);

  const glow = timeOfDay === 'night' ? 2.1 : timeOfDay === 'dusk' ? 1.35 : 0.45;

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const wetRoads =
    weather === 'rain' && weatherEffects !== 'off' && preset.enableWetRoadReflections;

  const bazaarAsphaltMat = useMemo(
    () =>
      getSharedPbrMaterial(wetRoads ? 'asphalt-wet' : 'asphalt-dry', {
        gl,
        repeat: [16, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier,
        wetFactor: wetRoads ? 0.92 : 0
      }),
    [gl, wetRoads, preset.anisotropy, preset.textureTier]
  );

  const redStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-red', {
        gl,
        repeat: [6, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const creamStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-cream', {
        gl,
        repeat: [3, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  const buffStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-buff', {
        gl,
        repeat: [3, 2],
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

  const unitBoxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const poleGeo = useMemo(() => new THREE.CylinderGeometry(0.08, 0.08, 1, 6), []);
  const lanternGeo = useMemo(() => new THREE.SphereGeometry(0.24, 8, 8), []);
  const gatewayArchGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-7.5, 0);
    shape.lineTo(-5.8, 0);
    shape.absarc(0, 0, 5.8, Math.PI, 0, true);
    shape.lineTo(7.5, 0);
    shape.lineTo(7.5, 3.8);
    shape.lineTo(-7.5, 3.8);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.35,
      bevelEnabled: false,
      curveSegments: 20
    });
    geo.translate(0, 0, -0.675);
    return geo;
  }, []);

  const localMats = useMemo(
    () => ({
      woodCounter: new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.84 }),
      crate: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.76 }),
      lantern: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#f59e0b',
        emissiveIntensity: 1.0,
        roughness: 0.35
      })
    }),
    []
  );

  useEffect(() => {
    localMats.lantern.emissiveIntensity = glow;
  }, [glow, localMats]);

  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      poleGeo.dispose();
      lanternGeo.dispose();
      gatewayArchGeo.dispose();
      Object.values(localMats).forEach((m) => m.dispose());
    };
  }, [unitBoxGeo, poleGeo, lanternGeo, gatewayArchGeo, localMats]);

  // Optional lightweight bundled CC0 GLB accents (non-blocking fallback, clean unmount disposal)
  const [planterNodes, setPlanterNodes] = useState<THREE.Group[]>([]);
  const [diyaNodes, setDiyaNodes] = useState<THREE.Group[]>([]);

  useEffect(() => {
    let active = true;
    const spawnedPlanters: THREE.Group[] = [];
    const spawnedDiyas: THREE.Group[] = [];

    void loadGltfAsset('prop-clay-planter', gl).then((gltf) => {
      if (!active || !gltf) return;
      for (let i = 0; i < 2; i++) {
        const cloned = normalizePropGroup(
          cloneGltfScene(gltf, { cloneMaterials: true, castShadow: true, receiveShadow: true }),
          0.85
        );
        spawnedPlanters.push(cloned);
      }
      setPlanterNodes([...spawnedPlanters]);
    });

    if (preset.quality !== 'low') {
      void loadGltfAsset('prop-diya-lantern', gl).then((gltf) => {
        if (!active || !gltf) return;
        for (let i = 0; i < 2; i++) {
          const cloned = normalizePropGroup(
            cloneGltfScene(gltf, { cloneMaterials: true, castShadow: true, receiveShadow: true }),
            0.55
          );
          spawnedDiyas.push(cloned);
        }
        setDiyaNodes([...spawnedDiyas]);
      });
    } else {
      setDiyaNodes([]);
    }

    return () => {
      active = false;
      spawnedPlanters.forEach(disposeClonedMaterials);
      spawnedDiyas.forEach(disposeClonedMaterials);
    };
  }, [gl, preset.quality]);

  const buntingInstRef = useRef<THREE.InstancedMesh>(null);
  const lanternInstRef = useRef<THREE.InstancedMesh>(null);
  const crateInstRef = useRef<THREE.InstancedMesh>(null);
  const stallPoleInstRef = useRef<THREE.InstancedMesh>(null);

  const { buntingTransforms, lanternTransforms, crateTransforms, stallPoleTransforms } =
    useMemo(() => {
      const buntings: InstancedTransform[] = [];
      const lanterns: InstancedTransform[] = [];
      const crates: InstancedTransform[] = [];
      const poles: InstancedTransform[] = [];

      for (const bx of BUNTING_X_POSITIONS) {
        // Overhead wire + flanking street poles
        buntings.push(
          { position: [bx, 6.8, -256], scale: [0.1, 0.1, 18] },
          { position: [bx, 3.4, -264.8], scale: [0.16, 6.8, 0.16] },
          { position: [bx, 3.4, -247.2], scale: [0.16, 6.8, 0.16] }
        );
        LANTERN_Z_OFFSETS.forEach((lz, idx) => {
          lanterns.push({
            position: [bx, 6.45, -256 + lz],
            color: idx % 2 === 0 ? '#fde047' : '#fb7185'
          });
        });
      }

      // Chandni Chowk shop goods crates (24 instances)
      const ccColors = ['#f59e0b', '#ec4899', '#10b981'] as const;
      for (const shop of CHANDNI_CHOWK_SHOPS) {
        const dir = shop.rotY === 0 ? 1 : -1;
        const cz = shop.z + dir * (shop.depth / 2 + 1.2);
        [-3.2, 0, 3.2].forEach((dx, idx) => {
          crates.push({
            position: [shop.x + dx * dir, 1.5, cz],
            scale: [1.4, 0.48, 0.9],
            color: ccColors[idx]
          });
        });
      }

      // Janpath stalls goods piles (15 instances) & support poles (20 instances)
      const jpColors = ['#f43f5e', '#fbbf24', '#38bdf8'] as const;
      for (const stall of JANPATH_STALLS) {
        [-3, 0, 3].forEach((gx, i) => {
          crates.push({
            position: [stall.x + gx, 1.55, stall.z],
            scale: [2.1, 0.5, 2.4],
            color: jpColors[i]
          });
        });
        for (const px of [-4.8, 4.8]) {
          for (const pz of [-1.8, 1.8]) {
            poles.push({
              position: [stall.x + px, 2.0, stall.z + pz],
              scale: [1, 4.0, 1]
            });
          }
        }
      }

      return {
        buntingTransforms: buntings,
        lanternTransforms: lanterns,
        crateTransforms: crates,
        stallPoleTransforms: poles
      };
    }, []);

  useEffect(() => {
    if (buntingInstRef.current) populateInstancedMatrices(buntingInstRef.current, buntingTransforms);
    if (lanternInstRef.current) populateInstancedMatrices(lanternInstRef.current, lanternTransforms);
    if (crateInstRef.current) populateInstancedMatrices(crateInstRef.current, crateTransforms);
    if (stallPoleInstRef.current) {
      populateInstancedMatrices(stallPoleInstRef.current, stallPoleTransforms);
    }
  }, [buntingTransforms, lanternTransforms, crateTransforms, stallPoleTransforms]);

  return (
    <group>
      {/* === 1. CHANDNI CHOWK BAZAAR (Old Delhi, outside Red Fort) === */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-84, 0.025, -256]}
        material={bazaarAsphaltMat}
        receiveShadow
      >
        <planeGeometry args={[144, 18]} />
      </mesh>

      {/* Chandni Chowk pedestrian stone shoulders */}
      {[-247, -265].map((z) => (
        <mesh
          key={z}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-84, 0.03, z]}
          material={redStoneMat}
          receiveShadow
        >
          <planeGeometry args={[144, 4.5]} />
        </mesh>
      ))}

      {/* Chandni Chowk Mughal Gateway near Netaji Subhash Marg */}
      <group position={[-20, 0, -256]}>
        {[-7.5, 7.5].map((z) => (
          <group key={z}>
            <RigidBody type="fixed" colliders={false}>
              <CylinderCollider args={[4.2, 0.5]} position={[0, 4.2, z]} />
              <mesh position={[0, 4.2, z]} material={redStoneMat} castShadow>
                <cylinderGeometry args={[0.42, 0.48, 8.4, 10]} />
              </mesh>
            </RigidBody>
            <mesh position={[0, 9.7, z]} material={buffStoneMat} castShadow>
              <cylinderGeometry args={[0.65, 0.72, 0.6, 10]} />
            </mesh>
            <mesh position={[0, 10.1, z]} material={buffStoneMat} castShadow>
              <sphereGeometry args={[0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
          </group>
        ))}
        {/* Carved Mughal arch spandrel spanning clear above roadway */}
        <mesh
          geometry={gatewayArchGeo}
          position={[0, 5.4, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={redStoneMat}
          castShadow
        />
        <mesh position={[0, 9.35, 0]} material={buffStoneMat} castShadow>
          <boxGeometry args={[1.8, 0.45, 16.8]} />
        </mesh>
      </group>

      {/* Optional CC0 GLB Clay Planters & Brass Diya Lanterns flanking Gateway */}
      {planterNodes[0] && (
        <primitive object={planterNodes[0]} position={[-18.6, 0, -247.3]} />
      )}
      {planterNodes[1] && (
        <primitive object={planterNodes[1]} position={[-18.6, 0, -264.7]} />
      )}
      {diyaNodes[0] && (
        <primitive object={diyaNodes[0]} position={[-19.2, 0, -248.9]} />
      )}
      {diyaNodes[1] && (
        <primitive object={diyaNodes[1]} position={[-19.2, 0, -263.1]} />
      )}

      {CHANDNI_CHOWK_SHOPS.map((shop, idx) => (
        <BazaarShopBlock
          key={shop.id}
          shop={shop}
          glow={glow}
          stoneMat={idx % 2 === 0 ? creamStoneMat : buffStoneMat}
          woodCounterMat={localMats.woodCounter}
        />
      ))}

      {/* Instanced Overhead Festival Bunting Poles & Wires */}
      <instancedMesh
        ref={buntingInstRef}
        args={[unitBoxGeo, metalDarkMat, buntingTransforms.length]}
        frustumCulled={false}
      />

      {/* Instanced Warm String Lanterns */}
      <instancedMesh
        ref={lanternInstRef}
        args={[lanternGeo, localMats.lantern, lanternTransforms.length]}
        frustumCulled={false}
      />

      {/* Instanced Fabric & Spice Crates (Chandni Chowk + Janpath) */}
      <instancedMesh
        ref={crateInstRef}
        args={[unitBoxGeo, localMats.crate, crateTransforms.length]}
        castShadow
        frustumCulled={false}
      />

      {/* === 2. JANPATH / SAROJINI FLEA MARKET (West of Janpath Avenue) === */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-142, 0.025, -15]}
        material={bazaarAsphaltMat}
        receiveShadow
      >
        <planeGeometry args={[64, 24]} />
      </mesh>

      {/* Instanced Janpath Stall Support Poles */}
      <instancedMesh
        ref={stallPoleInstRef}
        args={[poleGeo, metalDarkMat, stallPoleTransforms.length]}
        frustumCulled={false}
      />

      {JANPATH_STALLS.map((stall) => {
        const isNorth = stall.z < -15;
        const signTex = getMarketSignTexture(stall.title, stall.subtitle, stall.signBg);
        return (
          <group key={stall.id} position={[stall.x, 0, stall.z]}>
            {/* Stall counter with solid collider */}
            <RigidBody type="fixed" colliders="cuboid">
              <mesh
                position={[0, 0.65, 0]}
                material={localMats.woodCounter}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[10.5, 1.3, 4.2]} />
              </mesh>
            </RigidBody>
            {/* Colorful fabric canopy */}
            <mesh position={[0, 4.1, 0]} castShadow>
              <boxGeometry args={[11.6, 0.25, 5.6]} />
              <meshStandardMaterial color={stall.canopy} roughness={0.75} />
            </mesh>
            {/* Hanging stall signboard facing the Janpath street */}
            <mesh position={[0, 3.2, isNorth ? 2.85 : -2.85]} rotation={[0, isNorth ? 0 : Math.PI, 0]}>
              <boxGeometry args={[8.4, 1.4, 0.14]} />
              <meshStandardMaterial
                map={signTex ?? undefined}
                color="#ffffff"
                emissive="#fde047"
                emissiveIntensity={glow * 0.25}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
