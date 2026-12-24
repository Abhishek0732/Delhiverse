import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';
import { worldRuntime } from '../systems/worldRuntime';
import { CITY_BLOCKS, SIGNAL_POSITIONS } from './worldData';

const CHHATRI_WING_IDS = new Set([
  'secretariat-north-block',
  'secretariat-south-block',
  'national-museum-west',
  'vigyan-bhavan-ne'
]);

const MODERN_TOWER_IDS = new Set(['tilak-marg-tower-ne', 'ito-office-se']);

const SIGNAL_LENS_OFFSETS_Y = [0.42, 0.0, -0.42]; // Red (top), Amber (mid), Green (bot)

interface SignalPose {
  pos: [number, number, number];
  axis: 'ns' | 'ew';
  rotY: number;
}

function resolveSignalRotY(sig: (typeof SIGNAL_POSITIONS)[number]): number {
  if (sig.axis === 'ns') {
    // Poles at x = -13 cantilever +X; poles at x = +13 cantilever -X
    return sig.pos[0] < 0 ? 0 : Math.PI;
  }
  // Janpath EW pole at z = -25 cantilevers +Z; Rafi EW pole at z = +75 cantilevers -Z
  return sig.pos[2] < 0 ? -Math.PI / 2 : Math.PI / 2;
}

function transformLocalToWorld(
  base: [number, number, number],
  rotY: number,
  localPos: [number, number, number]
): [number, number, number] {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  return [
    base[0] + localPos[0] * cos + localPos[2] * sin,
    base[1] + localPos[1],
    base[2] - localPos[0] * sin + localPos[2] * cos
  ];
}

function compensateInstanceColor(targetHex: string, materialColor: THREE.Color): THREE.Color {
  const c = new THREE.Color(targetHex);
  if (materialColor.r > 0.01) c.r /= materialColor.r;
  if (materialColor.g > 0.01) c.g /= materialColor.g;
  if (materialColor.b > 0.01) c.b /= materialColor.b;
  return c;
}

export function CentralDelhiBuildings() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const gl = useThree((s) => s.gl);

  const windowGlow = timeOfDay === 'night' ? 1.45 : timeOfDay === 'dusk' ? 0.65 : 0.08;
  const isLowQuality = graphicsQuality === 'low';

  const qualityPreset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  // Context-scoped shared PBR materials
  const materials = useMemo(() => {
    const opts = {
      gl,
      anisotropy: qualityPreset.anisotropy,
      textureTier: qualityPreset.textureTier
    };
    return {
      buff: getSharedPbrMaterial('sandstone-buff', { ...opts, repeat: [4, 3] }),
      red: getSharedPbrMaterial('sandstone-red', { ...opts, repeat: [4, 2] }),
      cream: getSharedPbrMaterial('sandstone-cream', { ...opts, repeat: [3, 3] }),
      glass: getSharedPbrMaterial('glass-curtain', { ...opts, repeat: [4, 2] }),
      metal: getSharedPbrMaterial('metal-dark', opts)
    };
  }, [gl, qualityPreset.anisotropy, qualityPreset.textureTier]);

  // Window glass material & traffic signal lens materials (never mutate shared pbrMaterials cache)
  const localMaterials = useMemo(() => {
    const windowGlass = new THREE.MeshPhysicalMaterial({
      color: '#fff4d6',
      map: materials.glass.map,
      emissive: new THREE.Color('#ffb84d'),
      emissiveIntensity: 0.1,
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.35
    });

    const createSignalLensMat = (colorHex: string) =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: new THREE.Color(colorHex),
        emissiveIntensity: 0.08,
        roughness: 0.25,
        metalness: 0.1
      });

    return {
      windowGlass,
      nsRed: createSignalLensMat('#ef4444'),
      nsAmber: createSignalLensMat('#f59e0b'),
      nsGreen: createSignalLensMat('#22c55e'),
      nsPed: createSignalLensMat('#f8fafc'),
      ewRed: createSignalLensMat('#ef4444'),
      ewAmber: createSignalLensMat('#f59e0b'),
      ewGreen: createSignalLensMat('#22c55e'),
      ewPed: createSignalLensMat('#f8fafc')
    };
  }, [materials]);

  useEffect(() => {
    localMaterials.windowGlass.emissiveIntensity = windowGlow * 0.58;
  }, [localMaterials, windowGlow]);

  useEffect(() => {
    return () => {
      Object.values(localMaterials).forEach((m) => m.dispose());
    };
  }, [localMaterials]);

  // Refs updated at 60Hz inside useFrame without React re-renders: [red, amber, green, ped]
  const nsLightRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([
    null,
    null,
    null,
    null
  ]);
  const ewLightRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([
    null,
    null,
    null,
    null
  ]);

  useEffect(() => {
    nsLightRefs.current = [
      localMaterials.nsRed,
      localMaterials.nsAmber,
      localMaterials.nsGreen,
      localMaterials.nsPed
    ];
    ewLightRefs.current = [
      localMaterials.ewRed,
      localMaterials.ewAmber,
      localMaterials.ewGreen,
      localMaterials.ewPed
    ];
  }, [localMaterials]);

  useFrame((_, rawDelta) => {
    // Advance shared traffic signal timer (6s green, 1.5s amber per phase)
    worldRuntime.signalClock = (worldRuntime.signalClock + Math.min(rawDelta, 0.05)) % 15;
    const t = worldRuntime.signalClock;
    if (t < 6) worldRuntime.signalPhase = 'ns-green';
    else if (t < 7.5) worldRuntime.signalPhase = 'ns-amber';
    else if (t < 13.5) worldRuntime.signalPhase = 'ew-green';
    else worldRuntime.signalPhase = 'ew-amber';

    const phase = worldRuntime.signalPhase;
    const [nsRed, nsAmber, nsGreen, nsPed] = nsLightRefs.current;
    const [ewRed, ewAmber, ewGreen, ewPed] = ewLightRefs.current;

    if (nsRed && nsAmber && nsGreen && nsPed) {
      nsRed.emissiveIntensity = phase === 'ew-green' || phase === 'ew-amber' ? 2.8 : 0.08;
      nsAmber.emissiveIntensity = phase === 'ns-amber' ? 2.8 : 0.08;
      nsGreen.emissiveIntensity = phase === 'ns-green' ? 2.8 : 0.08;
      // Pedestrians cross safely across EW when NS is stopped
      const nsWalk = phase === 'ew-green';
      nsPed.color.set(nsWalk ? '#4ade80' : '#ef4444');
      nsPed.emissive.set(nsWalk ? '#4ade80' : '#ef4444');
      nsPed.emissiveIntensity = nsWalk ? 1.9 : 0.65;
    }

    if (ewRed && ewAmber && ewGreen && ewPed) {
      ewRed.emissiveIntensity = phase === 'ns-green' || phase === 'ns-amber' ? 2.8 : 0.08;
      ewAmber.emissiveIntensity = phase === 'ew-amber' ? 2.8 : 0.08;
      ewGreen.emissiveIntensity = phase === 'ew-green' ? 2.8 : 0.08;
      const ewWalk = phase === 'ns-green';
      ewPed.color.set(ewWalk ? '#4ade80' : '#ef4444');
      ewPed.emissive.set(ewWalk ? '#4ade80' : '#ef4444');
      ewPed.emissiveIntensity = ewWalk ? 1.9 : 0.65;
    }
  });

  // Shared procedural geometries
  const geometries = useMemo(() => {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitCyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
    const unitCyl12 = new THREE.CylinderGeometry(1, 1, 1, 12);
    const lensSphere = new THREE.SphereGeometry(0.145, 10, 10);
    const pedLensBox = new THREE.BoxGeometry(0.24, 0.24, 0.08);

    // Chhatri dome + lotus finial profile (unit radius ~1.0, height ~1.25)
    const domePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.05, 0.0),
      new THREE.Vector2(1.02, 0.14),
      new THREE.Vector2(0.86, 0.44),
      new THREE.Vector2(0.54, 0.72),
      new THREE.Vector2(0.18, 0.88),
      new THREE.Vector2(0.11, 0.98),
      new THREE.Vector2(0.05, 1.08),
      new THREE.Vector2(0.09, 1.16),
      new THREE.Vector2(0.0, 1.32)
    ];
    const chhatriDome = new THREE.LatheGeometry(domePts, 14);

    return { unitBox, unitCyl8, unitCyl12, lensSphere, pedLensBox, chhatriDome };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Build all instanced architectural & traffic signal transforms
  const instances = useMemo(() => {
    const lutyensBodies: InstancedTransform[] = [];
    const modernBodies: InstancedTransform[] = [];
    const redTrimBoxes: InstancedTransform[] = [];
    const buffTrimBoxes: InstancedTransform[] = [];
    const creamTrimBoxes: InstancedTransform[] = [];
    const metalTrimBoxes: InstancedTransform[] = [];
    const windowGlassPlanes: InstancedTransform[] = [];
    const colonnadeCols: InstancedTransform[] = [];
    const chhatriDrums: InstancedTransform[] = [];
    const chhatriDomes: InstancedTransform[] = [];
    const rooftopTanks: InstancedTransform[] = [];

    for (const b of CITY_BLOCKS) {
      const [bx, by, bz] = b.position;
      const [w, h, d] = b.size;
      const isModern = MODERN_TOWER_IDS.has(b.id);
      const isChhatriWing = CHHATRI_WING_IDS.has(b.id);
      const baseY = by - h / 2;
      const topY = by + h / 2;

      if (isModern) {
        modernBodies.push({
          position: [bx, by, bz],
          scale: [w, h, d],
          color: compensateInstanceColor(b.color, materials.cream.color)
        });
      } else {
        lutyensBodies.push({
          position: [bx, by, bz],
          scale: [w, h, d],
          color: compensateInstanceColor(b.color, materials.buff.color)
        });
      }

      // 1. Rusticated sandstone podium base + stepped plinth trim (or colonnade arcade base)
      if (b.hasColonnade) {
        // Wide stepped base plinth (2 tiers)
        redTrimBoxes.push({
          position: [bx, baseY + 0.35, bz],
          scale: [w + 2.8, 0.7, d + 2.8]
        });
        buffTrimBoxes.push({
          position: [bx, baseY + 0.78, bz],
          scale: [w + 2.4, 0.22, d + 2.4]
        });
        // Colonnade upper entablature fascia ring resting atop pillars
        const fasciaY = baseY + 4.55;
        buffTrimBoxes.push(
          { position: [bx, fasciaY, bz + d / 2 + 0.72], scale: [w + 2.55, 0.72, 1.44] },
          { position: [bx, fasciaY, bz - d / 2 - 0.72], scale: [w + 2.55, 0.72, 1.44] },
          { position: [bx + w / 2 + 0.72, fasciaY, bz], scale: [1.44, 0.72, d + 0.1] },
          { position: [bx - w / 2 - 0.72, fasciaY, bz], scale: [1.44, 0.72, d + 0.1] }
        );
        // Red sandstone drip cornice along colonnade fascia
        redTrimBoxes.push(
          { position: [bx, fasciaY + 0.42, bz + d / 2 + 0.76], scale: [w + 2.75, 0.16, 1.6] },
          { position: [bx, fasciaY + 0.42, bz - d / 2 - 0.76], scale: [w + 2.75, 0.16, 1.6] },
          { position: [bx + w / 2 + 0.76, fasciaY + 0.42, bz], scale: [1.6, 0.16, d + 0.1] },
          { position: [bx - w / 2 - 0.76, fasciaY + 0.42, bz], scale: [1.6, 0.16, d + 0.1] }
        );

        // Real colonnade pillars spaced cleanly around all 4 street-facing facades
        const colY = baseY + 2.54;
        const colH = 3.35;
        const stepX = Math.max(3.6, (w + 1.6) / Math.max(4, Math.round((w + 1.6) / 4.3)));
        const stepZ = Math.max(3.6, (d + 1.6) / Math.max(4, Math.round((d + 1.6) / 4.3)));

        const xCount = Math.max(3, Math.round(w / stepX));
        for (let i = 0; i <= xCount; i++) {
          const px = bx - w / 2 - 0.95 + ((w + 1.9) * i) / xCount;
          colonnadeCols.push(
            { position: [px, colY, bz + d / 2 + 1.0], scale: [0.24, colH, 0.24] },
            { position: [px, colY, bz - d / 2 - 1.0], scale: [0.24, colH, 0.24] }
          );
          // Column capitals
          creamTrimBoxes.push(
            { position: [px, baseY + 4.18, bz + d / 2 + 1.0], scale: [0.64, 0.24, 0.64] },
            { position: [px, baseY + 4.18, bz - d / 2 - 1.0], scale: [0.64, 0.24, 0.64] }
          );
        }

        const zCount = Math.max(3, Math.round(d / stepZ));
        for (let i = 1; i < zCount; i++) {
          const pz = bz - d / 2 - 0.95 + ((d + 1.9) * i) / zCount;
          colonnadeCols.push(
            { position: [bx + w / 2 + 1.0, colY, pz], scale: [0.24, colH, 0.24] },
            { position: [bx - w / 2 - 1.0, colY, pz], scale: [0.24, colH, 0.24] }
          );
          creamTrimBoxes.push(
            { position: [bx + w / 2 + 1.0, baseY + 4.18, pz], scale: [0.64, 0.24, 0.64] },
            { position: [bx - w / 2 - 1.0, baseY + 4.18, pz], scale: [0.64, 0.24, 0.64] }
          );
        }
      } else if (!isModern) {
        // Non-colonnade Lutyens ministry rusticated podium base
        redTrimBoxes.push(
          { position: [bx, baseY + 1.15, bz], scale: [w + 0.85, 2.3, d + 0.85] },
          { position: [bx, baseY + 0.25, bz], scale: [w + 1.3, 0.5, d + 1.3] }
        );
        buffTrimBoxes.push({
          position: [bx, baseY + 2.38, bz],
          scale: [w + 1.0, 0.24, d + 1.0]
        });
      } else {
        // Modern tower granite lobby base
        metalTrimBoxes.push({
          position: [bx, baseY + 1.8, bz],
          scale: [w + 0.7, 3.6, d + 0.7]
        });
      }

      // 2. Central projecting portico / pediment bays on street-facing facades (Lutyens blocks)
      if (!isModern) {
        const kartavyaSign = bx < 0 ? 1 : -1;
        // East/West Kartavya-facing portico
        const porticoW = Math.min(10.5, d * 0.36);
        const porticoH = h - 1.8;
        buffTrimBoxes.push(
          {
            position: [bx + kartavyaSign * (w / 2 + 0.55), by - 0.5, bz],
            scale: [1.15, porticoH, porticoW]
          },
          // Stepped classical pediment crown above portico
          {
            position: [bx + kartavyaSign * (w / 2 + 0.68), topY + 0.45, bz],
            scale: [1.3, 0.95, porticoW + 0.6]
          }
        );
        creamTrimBoxes.push({
          position: [bx + kartavyaSign * (w / 2 + 0.72), topY + 1.25, bz],
          scale: [1.05, 0.75, porticoW * 0.62]
        });

        // Secretariat North/South Block front portico facing north down Kartavya Path
        if (b.id === 'secretariat-north-block' || b.id === 'secretariat-south-block') {
          const nsPortW = 11.5;
          buffTrimBoxes.push(
            {
              position: [bx, by - 0.4, bz - d / 2 - 0.6],
              scale: [nsPortW, porticoH, 1.2]
            },
            {
              position: [bx, topY + 0.55, bz - d / 2 - 0.7],
              scale: [nsPortW + 0.8, 1.1, 1.35]
            }
          );
          creamTrimBoxes.push({
            position: [bx, topY + 1.45, bz - d / 2 - 0.75],
            scale: [nsPortW * 0.6, 0.8, 1.1]
          });
        }
      }

      // 3. Recessed Architectural Window Bays (glass + vertical mullions + chajja sunshades)
      const storyStart = b.hasColonnade ? baseY + 5.6 : baseY + 3.4;
      const storyEnd = topY - 1.5;
      const storyPitch = isModern ? 3.8 : 3.5;
      const stories = Math.max(2, Math.floor((storyEnd - storyStart) / storyPitch) + 1);
      const trimTarget = isModern ? metalTrimBoxes : creamTrimBoxes;

      for (let s = 0; s < stories; s++) {
        const wy = storyStart + s * storyPitch;
        if (wy > storyEnd) break;
        const winH = isModern ? 2.45 : 2.05;

        // North & South facades (±Z)
        const baysX = Math.max(3, Math.floor((w - 3.6) / 4.2));
        const baySpanX = w - 3.2;
        const winW = Math.min(2.6, (baySpanX / baysX) * 0.64);

        for (const zSign of [1, -1]) {
          const fz = bz + zSign * (d / 2);
          // Continuous horizontal sill/spandrel band
          trimTarget.push({
            position: [bx, wy - winH / 2 - 0.14, fz + zSign * 0.12],
            scale: [w - 1.4, 0.22, 0.26]
          });
          // Projecting sandstone chajja sunshade above tier (Lutyens blocks)
          if (!isModern) {
            redTrimBoxes.push({
              position: [bx, wy + winH / 2 + 0.18, fz + zSign * 0.24],
              scale: [w - 1.1, 0.16, 0.52]
            });
          }

          for (let i = 0; i < baysX; i++) {
            if (!isLowQuality) {
              const wx = bx - baySpanX / 2 + ((i + 0.5) * baySpanX) / baysX;
              windowGlassPlanes.push({
                position: [wx, wy, fz + zSign * 0.06],
                scale: [winW, winH, 0.06]
              });
            }
          }
          // Vertical stone/metal mullions between bays
          for (let i = 0; i <= baysX; i++) {
            const mx = bx - baySpanX / 2 + (i * baySpanX) / baysX;
            trimTarget.push({
              position: [mx, wy, fz + zSign * 0.14],
              scale: [0.34, winH + 0.2, 0.28]
            });
          }
        }

        // East & West facades (±X)
        const baysZ = Math.max(3, Math.floor((d - 3.6) / 4.2));
        const baySpanZ = d - 3.2;
        const winD = Math.min(2.6, (baySpanZ / baysZ) * 0.64);

        for (const xSign of [1, -1]) {
          const fx = bx + xSign * (w / 2);
          trimTarget.push({
            position: [fx + xSign * 0.12, wy - winH / 2 - 0.14, bz],
            scale: [0.26, 0.22, d - 1.4]
          });
          if (!isModern) {
            redTrimBoxes.push({
              position: [fx + xSign * 0.24, wy + winH / 2 + 0.18, bz],
              scale: [0.52, 0.16, d - 1.1]
            });
          }

          for (let i = 0; i < baysZ; i++) {
            if (!isLowQuality) {
              const wz = bz - baySpanZ / 2 + ((i + 0.5) * baySpanZ) / baysZ;
              windowGlassPlanes.push({
                position: [fx + xSign * 0.06, wy, wz],
                scale: [0.06, winH, winD]
              });
            }
          }
          for (let i = 0; i <= baysZ; i++) {
            const mz = bz - baySpanZ / 2 + (i * baySpanZ) / baysZ;
            trimTarget.push({
              position: [fx + xSign * 0.14, wy, mz],
              scale: [0.28, winH + 0.2, 0.34]
            });
          }
        }
      }

      // 4. Tiered cornice parapets
      if (isModern) {
        metalTrimBoxes.push(
          { position: [bx, topY + 0.45, bz], scale: [w + 0.6, 0.9, d + 0.6] },
          { position: [bx, topY + 1.05, bz], scale: [w - 1.4, 0.45, d - 1.4] }
        );
      } else {
        redTrimBoxes.push(
          // Cornice overhang
          { position: [bx, topY + 0.25, bz], scale: [w + 1.25, 0.5, d + 1.25] },
          // Upper parapet rim
          { position: [bx, topY + 0.95, bz], scale: [w + 0.4, 0.9, d + 0.4] }
        );
        buffTrimBoxes.push({
          position: [bx, topY + 1.46, bz],
          scale: [w + 0.6, 0.18, d + 0.6]
        });
      }

      // 5. Corner Chhatri domes & central domes on Secretariat / Museum / Vigyan Bhavan wings
      if (isChhatriWing && !isLowQuality) {
        const cornerOffX = w / 2 - 2.6;
        const cornerOffZ = d / 2 - 2.6;
        const roofBase = topY + 1.55;
        for (const cxSign of [-1, 1]) {
          for (const czSign of [-1, 1]) {
            const cx = bx + cxSign * cornerOffX;
            const cz = bz + czSign * cornerOffZ;
            // Chhatri plinth
            redTrimBoxes.push({ position: [cx, roofBase + 0.22, cz], scale: [3.2, 0.44, 3.2] });
            // 4 slender pillars
            for (const px of [-0.95, 0.95]) {
              for (const pz of [-0.95, 0.95]) {
                colonnadeCols.push({
                  position: [cx + px, roofBase + 1.55, cz + pz],
                  scale: [0.13, 2.2, 0.13]
                });
              }
            }
            // Chhatri octagonal drum & eaves
            chhatriDrums.push({
              position: [cx, roofBase + 2.85, cz],
              scale: [1.55, 0.55, 1.55]
            });
            // Chhatri lotus dome + finial
            chhatriDomes.push({
              position: [cx, roofBase + 3.12, cz],
              scale: [1.45, 1.65, 1.45]
            });
          }
        }
        // Central grand drum & Lutyens dome
        chhatriDrums.push({
          position: [bx, roofBase + 1.0, bz],
          scale: [4.6, 2.0, 4.6]
        });
        chhatriDomes.push({
          position: [bx, roofBase + 1.98, bz],
          scale: [4.35, 3.6, 4.35]
        });
      } else if (!isChhatriWing) {
        // Rooftop HVAC chiller units, louvered penthouses & overhead water tanks
        const roofBase = topY + (isModern ? 1.28 : 1.55);
        metalTrimBoxes.push(
          { position: [bx - w * 0.18, roofBase + 0.85, bz - d * 0.16], scale: [5.4, 1.7, 3.8] },
          { position: [bx + w * 0.2, roofBase + 0.55, bz + d * 0.18], scale: [3.2, 1.1, 2.4] }
        );
        if (!isModern && !isLowQuality) {
          rooftopTanks.push(
            { position: [bx + w * 0.24, roofBase + 1.05, bz - d * 0.22], scale: [1.15, 2.1, 1.15] },
            { position: [bx - w * 0.24, roofBase + 0.9, bz + d * 0.24], scale: [0.95, 1.8, 0.95] }
          );
        } else if (isModern) {
          // Modern rooftop antenna mast & helipad/mechanical core
          metalTrimBoxes.push({
            position: [bx, roofBase + 2.8, bz],
            scale: [0.28, 5.6, 0.28]
          });
        }
      }
    }

    // 6. Traffic signal structural & lens instances
    const signalPoses: SignalPose[] = SIGNAL_POSITIONS.map((sig) => ({
      pos: sig.pos,
      axis: sig.axis,
      rotY: resolveSignalRotY(sig)
    }));

    const signalMetalCyls: InstancedTransform[] = [];
    const signalMetalBoxes: InstancedTransform[] = [];
    const nsRedLens: InstancedTransform[] = [];
    const nsAmberLens: InstancedTransform[] = [];
    const nsGreenLens: InstancedTransform[] = [];
    const nsPedLens: InstancedTransform[] = [];
    const ewRedLens: InstancedTransform[] = [];
    const ewAmberLens: InstancedTransform[] = [];
    const ewGreenLens: InstancedTransform[] = [];
    const ewPedLens: InstancedTransform[] = [];

    for (const sig of signalPoses) {
      // Base flange + vertical pole
      signalMetalCyls.push(
        { position: [sig.pos[0], 0.12, sig.pos[2]], scale: [0.28, 0.24, 0.28] },
        { position: [sig.pos[0], 2.8, sig.pos[2]], scale: [0.13, 5.6, 0.13] }
      );
      // Horizontal cantilevered arm extending 2.4m along local +X
      signalMetalCyls.push({
        position: transformLocalToWorld(sig.pos, sig.rotY, [1.2, 5.45, 0]),
        rotation: [0, sig.rotY, Math.PI / 2],
        scale: [0.09, 2.4, 0.09]
      });

      // Arm mounting collar + main signal head box + pedestrian indicator box
      signalMetalBoxes.push(
        {
          position: transformLocalToWorld(sig.pos, sig.rotY, [0.45, 5.2, 0]),
          rotation: [0, sig.rotY, 0.45],
          scale: [0.85, 0.1, 0.1]
        },
        {
          position: transformLocalToWorld(sig.pos, sig.rotY, [2.15, 5.15, 0]),
          rotation: [0, sig.rotY, 0],
          scale: [0.54, 1.38, 0.42]
        },
        // Pedestrian crossing indicator housing lower on pole
        {
          position: transformLocalToWorld(sig.pos, sig.rotY, [0.26, 2.85, 0]),
          rotation: [0, sig.rotY, 0],
          scale: [0.32, 0.42, 0.28]
        }
      );

      // Pedestrian indicator lenses on both faces (+Z and -Z in local signal space)
      const pedArr = sig.axis === 'ns' ? nsPedLens : ewPedLens;
      for (const faceZ of [0.145, -0.145]) {
        pedArr.push({
          position: transformLocalToWorld(sig.pos, sig.rotY, [0.26, 2.85, faceZ]),
          rotation: [0, sig.rotY, 0]
        });
      }

      // 3 vertical signal lenses (Red, Amber, Green) + visor hoods on both sides (+Z/-Z)
      const redArr = sig.axis === 'ns' ? nsRedLens : ewRedLens;
      const amberArr = sig.axis === 'ns' ? nsAmberLens : ewAmberLens;
      const greenArr = sig.axis === 'ns' ? nsGreenLens : ewGreenLens;
      const lensGroups = [redArr, amberArr, greenArr];

      SIGNAL_LENS_OFFSETS_Y.forEach((ly, lIdx) => {
        for (const faceZ of [0.22, -0.22]) {
          const zSign = faceZ > 0 ? 1 : -1;
          lensGroups[lIdx].push({
            position: transformLocalToWorld(sig.pos, sig.rotY, [2.15, 5.15 + ly, faceZ])
          });
          // Top visor hood over each lens
          signalMetalBoxes.push({
            position: transformLocalToWorld(sig.pos, sig.rotY, [
              2.15,
              5.15 + ly + 0.16,
              faceZ + zSign * 0.08
            ]),
            rotation: [0, sig.rotY, 0],
            scale: [0.34, 0.05, 0.22]
          });
        }
      });
    }

    return {
      lutyensBodies,
      modernBodies,
      redTrimBoxes,
      buffTrimBoxes,
      creamTrimBoxes,
      metalTrimBoxes,
      windowGlassPlanes,
      colonnadeCols,
      chhatriDrums,
      chhatriDomes,
      rooftopTanks,
      signalMetalCyls,
      signalMetalBoxes,
      nsRedLens,
      nsAmberLens,
      nsGreenLens,
      nsPedLens,
      ewRedLens,
      ewAmberLens,
      ewGreenLens,
      ewPedLens
    };
  }, [materials, isLowQuality]);

  // InstancedMesh refs
  const lutyensBodyRef = useRef<THREE.InstancedMesh>(null);
  const modernBodyRef = useRef<THREE.InstancedMesh>(null);
  const redTrimRef = useRef<THREE.InstancedMesh>(null);
  const buffTrimRef = useRef<THREE.InstancedMesh>(null);
  const creamTrimRef = useRef<THREE.InstancedMesh>(null);
  const metalTrimRef = useRef<THREE.InstancedMesh>(null);
  const windowGlassRef = useRef<THREE.InstancedMesh>(null);
  const colonnadeColRef = useRef<THREE.InstancedMesh>(null);
  const chhatriDrumRef = useRef<THREE.InstancedMesh>(null);
  const chhatriDomeRef = useRef<THREE.InstancedMesh>(null);
  const rooftopTankRef = useRef<THREE.InstancedMesh>(null);
  const signalCylRef = useRef<THREE.InstancedMesh>(null);
  const signalBoxRef = useRef<THREE.InstancedMesh>(null);
  const nsRedRef = useRef<THREE.InstancedMesh>(null);
  const nsAmberRef = useRef<THREE.InstancedMesh>(null);
  const nsGreenRef = useRef<THREE.InstancedMesh>(null);
  const nsPedRef = useRef<THREE.InstancedMesh>(null);
  const ewRedRef = useRef<THREE.InstancedMesh>(null);
  const ewAmberRef = useRef<THREE.InstancedMesh>(null);
  const ewGreenRef = useRef<THREE.InstancedMesh>(null);
  const ewPedRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (lutyensBodyRef.current)
      populateInstancedMatrices(lutyensBodyRef.current, instances.lutyensBodies);
    if (modernBodyRef.current)
      populateInstancedMatrices(modernBodyRef.current, instances.modernBodies);
    if (redTrimRef.current)
      populateInstancedMatrices(redTrimRef.current, instances.redTrimBoxes);
    if (buffTrimRef.current)
      populateInstancedMatrices(buffTrimRef.current, instances.buffTrimBoxes);
    if (creamTrimRef.current)
      populateInstancedMatrices(creamTrimRef.current, instances.creamTrimBoxes);
    if (metalTrimRef.current)
      populateInstancedMatrices(metalTrimRef.current, instances.metalTrimBoxes);
    if (windowGlassRef.current)
      populateInstancedMatrices(windowGlassRef.current, instances.windowGlassPlanes);
    if (colonnadeColRef.current)
      populateInstancedMatrices(colonnadeColRef.current, instances.colonnadeCols);
    if (chhatriDrumRef.current)
      populateInstancedMatrices(chhatriDrumRef.current, instances.chhatriDrums);
    if (chhatriDomeRef.current)
      populateInstancedMatrices(chhatriDomeRef.current, instances.chhatriDomes);
    if (rooftopTankRef.current)
      populateInstancedMatrices(rooftopTankRef.current, instances.rooftopTanks);
    if (signalCylRef.current)
      populateInstancedMatrices(signalCylRef.current, instances.signalMetalCyls);
    if (signalBoxRef.current)
      populateInstancedMatrices(signalBoxRef.current, instances.signalMetalBoxes);
    if (nsRedRef.current) populateInstancedMatrices(nsRedRef.current, instances.nsRedLens);
    if (nsAmberRef.current) populateInstancedMatrices(nsAmberRef.current, instances.nsAmberLens);
    if (nsGreenRef.current) populateInstancedMatrices(nsGreenRef.current, instances.nsGreenLens);
    if (nsPedRef.current) populateInstancedMatrices(nsPedRef.current, instances.nsPedLens);
    if (ewRedRef.current) populateInstancedMatrices(ewRedRef.current, instances.ewRedLens);
    if (ewAmberRef.current) populateInstancedMatrices(ewAmberRef.current, instances.ewAmberLens);
    if (ewGreenRef.current) populateInstancedMatrices(ewGreenRef.current, instances.ewGreenLens);
    if (ewPedRef.current) populateInstancedMatrices(ewPedRef.current, instances.ewPedLens);
  }, [instances, materials, localMaterials]);

  return (
    <group>
      {/* Solid Rapier cuboid colliders for all 12 CITY_BLOCKS preserved 1:1 */}
      {CITY_BLOCKS.map((b) => (
        <RigidBody key={b.id} type="fixed" colliders={false} position={b.position}>
          <CuboidCollider args={[b.size[0] / 2, b.size[1] / 2, b.size[2] / 2]} />
        </RigidBody>
      ))}

      {/* Instanced Lutyens & modern Delhi buildings (11 draw calls total) */}
      <instancedMesh
        ref={lutyensBodyRef}
        args={[geometries.unitBox, materials.buff, instances.lutyensBodies.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={modernBodyRef}
        args={[geometries.unitBox, materials.cream, instances.modernBodies.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={redTrimRef}
        args={[geometries.unitBox, materials.red, instances.redTrimBoxes.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={buffTrimRef}
        args={[geometries.unitBox, materials.buff, instances.buffTrimBoxes.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      {!isLowQuality && (
        <instancedMesh
          ref={creamTrimRef}
          args={[geometries.unitBox, materials.cream, instances.creamTrimBoxes.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      <instancedMesh
        ref={metalTrimRef}
        args={[geometries.unitBox, materials.metal, instances.metalTrimBoxes.length]}
        frustumCulled={false}
        castShadow
      />
      {!isLowQuality && instances.windowGlassPlanes.length > 0 && (
        <instancedMesh
          ref={windowGlassRef}
          args={[geometries.unitBox, localMaterials.windowGlass, instances.windowGlassPlanes.length]}
          frustumCulled={false}
        />
      )}
      {!isLowQuality && (
        <instancedMesh
          ref={colonnadeColRef}
          args={[geometries.unitCyl12, materials.cream, instances.colonnadeCols.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      {!isLowQuality && instances.chhatriDrums.length > 0 && (
        <instancedMesh
          ref={chhatriDrumRef}
          args={[geometries.unitCyl8, materials.red, instances.chhatriDrums.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      {!isLowQuality && instances.chhatriDomes.length > 0 && (
        <instancedMesh
          ref={chhatriDomeRef}
          args={[geometries.chhatriDome, materials.buff, instances.chhatriDomes.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      {!isLowQuality && instances.rooftopTanks.length > 0 && (
        <instancedMesh
          ref={rooftopTankRef}
          args={[geometries.unitCyl12, materials.cream, instances.rooftopTanks.length]}
          frustumCulled={false}
          castShadow
        />
      )}

      {/* Traffic signal pole colliders preserved 1:1 */}
      {SIGNAL_POSITIONS.map((sig) => (
        <RigidBody key={sig.id} type="fixed" colliders={false} position={sig.pos}>
          <CylinderCollider args={[2.8, 0.22]} position={[0, 2.8, 0]} />
        </RigidBody>
      ))}

      {/* Cantilevered traffic signals + 3-lens housings + pedestrian indicators (10 draw calls total) */}
      <instancedMesh
        ref={signalCylRef}
        args={[geometries.unitCyl8, materials.metal, instances.signalMetalCyls.length]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={signalBoxRef}
        args={[geometries.unitBox, materials.metal, instances.signalMetalBoxes.length]}
        frustumCulled={false}
        castShadow
      />
      <instancedMesh
        ref={nsRedRef}
        args={[geometries.lensSphere, localMaterials.nsRed, instances.nsRedLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={nsAmberRef}
        args={[geometries.lensSphere, localMaterials.nsAmber, instances.nsAmberLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={nsGreenRef}
        args={[geometries.lensSphere, localMaterials.nsGreen, instances.nsGreenLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={nsPedRef}
        args={[geometries.pedLensBox, localMaterials.nsPed, instances.nsPedLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={ewRedRef}
        args={[geometries.lensSphere, localMaterials.ewRed, instances.ewRedLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={ewAmberRef}
        args={[geometries.lensSphere, localMaterials.ewAmber, instances.ewAmberLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={ewGreenRef}
        args={[geometries.lensSphere, localMaterials.ewGreen, instances.ewGreenLens.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={ewPedRef}
        args={[geometries.pedLensBox, localMaterials.ewPed, instances.ewPedLens.length]}
        frustumCulled={false}
      />
    </group>
  );
}
