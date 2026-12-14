import { useMemo } from 'react';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';
import {
  getAsphaltTextures,
  getMarketSignTexture,
  getSandstoneTextures
} from '../environment/proceduralTextures';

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

function BazaarShopBlock({ shop, glow }: { shop: ShopSpec; glow: number }) {
  const stoneTex = useMemo(() => getSandstoneTextures('cream', 3, 2), []);
  const signTex = useMemo(
    () => getMarketSignTexture(shop.title, shop.subtitle, shop.signBg),
    [shop.title, shop.subtitle, shop.signBg]
  );

  return (
    <group position={[shop.x, 0, shop.z]} rotation={[0, shop.rotY, 0]}>
      {/* Shophouse building with solid collider */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, shop.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[shop.width, shop.height, shop.depth]} />
          <meshStandardMaterial
            color={shop.wallColor}
            map={stoneTex?.map}
            bumpMap={stoneTex?.bumpMap}
            bumpScale={0.03}
            roughness={0.86}
          />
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
        <mesh position={[0, 0.65, shop.depth / 2 + 1.2]} castShadow receiveShadow>
          <boxGeometry args={[shop.width * 0.55, 1.3, 1.5]} />
          <meshStandardMaterial color="#78350f" roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* Goods display crates / fabric stacks on counter */}
      {[-3.2, 0, 3.2].map((dx, idx) => (
        <mesh key={dx} position={[dx, 1.5, shop.depth / 2 + 1.2]} castShadow>
          <boxGeometry args={[1.4, 0.48, 0.9]} />
          <meshStandardMaterial
            color={idx === 0 ? '#f59e0b' : idx === 1 ? '#ec4899' : '#10b981'}
            roughness={0.75}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Iconic bustling Delhi markets:
 * 1. Chandni Chowk Bazaar west of Red Fort (z = -256, x = -14 to -150)
 * 2. Janpath & Sarojini-style Flea Market off Janpath West (z = -15, x = -114 to -170)
 */
export function DelhiMarketsView() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const glow = timeOfDay === 'night' ? 2.1 : timeOfDay === 'dusk' ? 1.35 : 0.45;
  const asphalt = useMemo(() => getAsphaltTextures(16, 2), []);

  return (
    <group>
      {/* === 1. CHANDNI CHOWK BAZAAR (Old Delhi, outside Red Fort) === */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-84, 0.025, -256]} receiveShadow>
        <planeGeometry args={[144, 18]} />
        <meshStandardMaterial
          color="#383c42"
          map={asphalt?.map}
          bumpMap={asphalt?.bumpMap}
          bumpScale={0.03}
          roughness={0.88}
        />
      </mesh>

      {/* Chandni Chowk pedestrian stone shoulders */}
      {[-247, -265].map((z) => (
        <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[-84, 0.03, z]} receiveShadow>
          <planeGeometry args={[144, 4.5]} />
          <meshStandardMaterial color="#b96d51" roughness={0.88} />
        </mesh>
      ))}

      {/* Chandni Chowk entrance archway near Netaji Subhash Marg */}
      <group position={[-20, 0, -256]}>
        {[-7.5, 7.5].map((z) => (
          <RigidBody key={z} type="fixed" colliders={false}>
            <CylinderCollider args={[4.2, 0.5]} position={[0, 4.2, z]} />
            <mesh position={[0, 4.2, z]} castShadow>
              <cylinderGeometry args={[0.42, 0.48, 8.4, 10]} />
              <meshStandardMaterial color="#a84e38" roughness={0.8} />
            </mesh>
          </RigidBody>
        ))}
        <mesh position={[0, 8.6, 0]} castShadow>
          <boxGeometry args={[1.4, 2.2, 16.4]} />
          <meshStandardMaterial color="#9a422e" roughness={0.8} />
        </mesh>
      </group>

      {CHANDNI_CHOWK_SHOPS.map((shop) => (
        <BazaarShopBlock key={shop.id} shop={shop} glow={glow} />
      ))}

      {/* Overhead festival bunting & warm string lanterns spanning Chandni Chowk */}
      {[-36, -54, -72, -90, -108, -126].map((x) => (
        <group key={x} position={[x, 6.8, -256]}>
          <mesh>
            <boxGeometry args={[0.12, 0.12, 18]} />
            <meshStandardMaterial color="#18181b" />
          </mesh>
          {[-6, -3, 0, 3, 6].map((z, idx) => (
            <mesh key={z} position={[0, -0.35, z]}>
              <sphereGeometry args={[0.24, 8, 8]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#fde047' : '#fb7185'}
                emissive={idx % 2 === 0 ? '#f59e0b' : '#f43f5e'}
                emissiveIntensity={glow}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* === 2. JANPATH / SAROJINI FLEA MARKET (West of Janpath Avenue) === */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-142, 0.025, -15]} receiveShadow>
        <planeGeometry args={[64, 24]} />
        <meshStandardMaterial
          color="#3b3f46"
          map={asphalt?.map}
          bumpMap={asphalt?.bumpMap}
          bumpScale={0.03}
          roughness={0.88}
        />
      </mesh>

      {JANPATH_STALLS.map((stall) => {
        const isNorth = stall.z < -15;
        const signTex = getMarketSignTexture(stall.title, stall.subtitle, stall.signBg);
        return (
          <group key={stall.id} position={[stall.x, 0, stall.z]}>
            {/* Stall counter with solid collider */}
            <RigidBody type="fixed" colliders="cuboid">
              <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
                <boxGeometry args={[10.5, 1.3, 4.2]} />
                <meshStandardMaterial color="#78350f" roughness={0.85} />
              </mesh>
            </RigidBody>
            {/* Support poles */}
            {[-4.8, 4.8].map((px) =>
              [-1.8, 1.8].map((pz) => (
                <mesh key={`${px}-${pz}`} position={[px, 2.0, pz]}>
                  <cylinderGeometry args={[0.08, 0.08, 4.0, 6]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.5} />
                </mesh>
              ))
            )}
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
            {/* Colorful clothes / handicraft goods piles */}
            {[-3, 0, 3].map((gx, i) => (
              <mesh key={gx} position={[gx, 1.55, 0]} castShadow>
                <boxGeometry args={[2.1, 0.5, 2.4]} />
                <meshStandardMaterial
                  color={i === 0 ? '#f43f5e' : i === 1 ? '#fbbf24' : '#38bdf8'}
                  roughness={0.8}
                />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
