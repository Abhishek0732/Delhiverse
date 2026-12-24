import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

interface IndiaGateLandmarkProps {
  position?: [number, number, number];
}

const BOLLARD_XS = [-15, -10, -5, 5, 10, 15];
const BOLLARD_ZS = [-10.2, 10.2];
const FOUNTAIN_CENTERS: Array<[number, number, number]> = [
  [-23.5, 0, 12],
  [23.5, 0, 12]
];
const CHHATRI_ANGLES = [0, 1, 2, 3].map((idx) => (idx * Math.PI) / 2 + Math.PI / 4);

/**
 * Architectural India Gate monument with stepped Lutyens plinths, fluted pilasters,
 * recessed arched side-niches, coffered arch vault, bracketed chajja cornice,
 * shallow cenotaph dome, Amar Jawan Jyoti memorial, perimeter fountains, and
 * Heritage Chhatri pavilion — all with 1:1 preserved Rapier colliders and
 * instanced sub-elements for minimal draw calls.
 */
export function IndiaGateLandmark({ position = [0, 0, -95] }: IndiaGateLandmarkProps) {
  const gl = useThree((s) => s.gl);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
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
      buff: getSharedPbrMaterial('sandstone-buff', { ...opts, repeat: [3, 5] }),
      red: getSharedPbrMaterial('sandstone-red', { ...opts, repeat: [4, 2] }),
      cream: getSharedPbrMaterial('sandstone-cream', { ...opts, repeat: [2, 3] }),
      water: getSharedPbrMaterial('canal-water', { ...opts, repeat: [2, 2] }),
      metal: getSharedPbrMaterial('metal-dark', opts)
    };
  }, [gl, qualityPreset.anisotropy, qualityPreset.textureTier]);

  // Dedicated non-shared materials for black marble cenotaph, brass posts, and animated flame
  const accentMaterials = useMemo(() => {
    const blackMarble = new THREE.MeshPhysicalMaterial({
      color: '#1b1a1d',
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18
    });
    const brass = new THREE.MeshStandardMaterial({
      color: '#c99b3c',
      roughness: 0.3,
      metalness: 0.85
    });
    const flameOuter = new THREE.MeshStandardMaterial({
      color: '#ffb142',
      emissive: '#ff7300',
      emissiveIntensity: 2.6,
      roughness: 0.3,
      transparent: true,
      opacity: 0.9
    });
    const flameCore = new THREE.MeshStandardMaterial({
      color: '#fff4c2',
      emissive: '#ffd266',
      emissiveIntensity: 3.4,
      roughness: 0.2
    });
    return { blackMarble, brass, flameOuter, flameCore };
  }, []);

  useEffect(() => {
    return () => {
      accentMaterials.blackMarble.dispose();
      accentMaterials.brass.dispose();
      accentMaterials.flameOuter.dispose();
      accentMaterials.flameCore.dispose();
    };
  }, [accentMaterials]);

  // Custom procedural architectural geometries
  const geometries = useMemo(() => {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitCyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
    const unitCyl12 = new THREE.CylinderGeometry(1, 1, 1, 12);

    // Curved archway spandrel above the two piers (x in [-10.4, 10.4], y in [14.2, 21.4])
    const archShape = new THREE.Shape();
    archShape.moveTo(-10.4, 0);
    archShape.lineTo(-4.1, 0);
    archShape.absarc(0, 0, 4.1, Math.PI, 0, true);
    archShape.lineTo(10.4, 0);
    archShape.lineTo(10.4, 7.2);
    archShape.lineTo(-10.4, 7.2);
    archShape.closePath();
    const archSpandrel = new THREE.ExtrudeGeometry(archShape, {
      depth: 8.44,
      bevelEnabled: false,
      curveSegments: 28
    });
    archSpandrel.translate(0, 0, -4.22);

    // Projecting semicircular architrave molding around main arch (front & back)
    const architraveShape = new THREE.Shape();
    architraveShape.absarc(0, 0, 4.62, 0, Math.PI, false);
    architraveShape.absarc(0, 0, 4.06, Math.PI, 0, true);
    architraveShape.closePath();
    const architrave = new THREE.ExtrudeGeometry(architraveShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      curveSegments: 28
    });
    architrave.translate(0, 0, -0.17);

    // Tapered carved keystone
    const ksShape = new THREE.Shape();
    ksShape.moveTo(-0.34, -0.55);
    ksShape.lineTo(0.34, -0.55);
    ksShape.lineTo(0.48, 0.55);
    ksShape.lineTo(-0.48, 0.55);
    ksShape.closePath();
    const keystone = new THREE.ExtrudeGeometry(ksShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04
    });
    keystone.translate(0, 0, -0.24);

    // Arched side-niche frame for outer pier flanks
    const nicheShape = new THREE.Shape();
    nicheShape.moveTo(-1.55, 0);
    nicheShape.lineTo(1.55, 0);
    nicheShape.lineTo(1.55, 6.2);
    nicheShape.absarc(0, 6.2, 1.55, 0, Math.PI, false);
    nicheShape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-1.05, 0.45);
    hole.lineTo(1.05, 0.45);
    hole.lineTo(1.05, 6.1);
    hole.absarc(0, 6.1, 1.05, 0, Math.PI, false);
    hole.closePath();
    nicheShape.holes.push(hole);
    const sideNiche = new THREE.ExtrudeGeometry(nicheShape, {
      depth: 0.28,
      bevelEnabled: false,
      curveSegments: 16
    });
    sideNiche.translate(0, 0, -0.14);

    // Sculpted S-corbel bracket supporting chajja eaves
    const corbelShape = new THREE.Shape();
    corbelShape.moveTo(0, 0);
    corbelShape.lineTo(0.48, 0);
    corbelShape.lineTo(0.48, 0.22);
    corbelShape.quadraticCurveTo(0.24, 0.34, 0.2, 0.62);
    corbelShape.lineTo(0, 0.62);
    corbelShape.closePath();
    const corbel = new THREE.ExtrudeGeometry(corbelShape, {
      depth: 0.22,
      bevelEnabled: false
    });
    corbel.translate(0, -0.62, -0.11);

    // Iconic India Gate shallow stone dome bowl (Lathe profile)
    const gateDomePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(4.65, 0.0),
      new THREE.Vector2(4.75, 0.28),
      new THREE.Vector2(4.2, 0.48),
      new THREE.Vector2(3.6, 1.15),
      new THREE.Vector2(2.35, 1.75),
      new THREE.Vector2(0.95, 1.98),
      new THREE.Vector2(0.85, 2.2),
      new THREE.Vector2(0.0, 2.28)
    ];
    const gateDome = new THREE.LatheGeometry(gateDomePoints, 24);

    // Heritage Chhatri lotus-finial dome (Lathe profile)
    const chhatriDomePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(4.15, 0.0),
      new THREE.Vector2(4.2, 0.45),
      new THREE.Vector2(3.65, 1.65),
      new THREE.Vector2(2.35, 2.85),
      new THREE.Vector2(0.7, 3.45),
      new THREE.Vector2(0.5, 3.68),
      new THREE.Vector2(0.18, 3.92),
      new THREE.Vector2(0.28, 4.18),
      new THREE.Vector2(0.08, 4.55),
      new THREE.Vector2(0.0, 4.85)
    ];
    const chhatriDome = new THREE.LatheGeometry(chhatriDomePoints, 20);

    // Turned stone plaza bollard profile
    const bollardPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.25, 0.0),
      new THREE.Vector2(0.24, 0.16),
      new THREE.Vector2(0.19, 0.24),
      new THREE.Vector2(0.17, 0.72),
      new THREE.Vector2(0.21, 0.8),
      new THREE.Vector2(0.16, 0.92),
      new THREE.Vector2(0.06, 1.0),
      new THREE.Vector2(0.0, 1.02)
    ];
    const bollard = new THREE.LatheGeometry(bollardPoints, 10);

    // Fountain octagonal rim ring (outer 4.2, inner 3.45)
    const fRimShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * 4.2;
      const py = Math.sin(a) * 4.2;
      if (i === 0) fRimShape.moveTo(px, py);
      else fRimShape.lineTo(px, py);
    }
    fRimShape.closePath();
    const fHole = new THREE.Path();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = Math.cos(a) * 3.42;
      const py = Math.sin(a) * 3.42;
      if (i === 0) fHole.moveTo(px, py);
      else fHole.lineTo(px, py);
    }
    fHole.closePath();
    fRimShape.holes.push(fHole);
    const fountainRim = new THREE.ExtrudeGeometry(fRimShape, {
      depth: 0.5,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05
    });
    fountainRim.rotateX(-Math.PI / 2);

    const fountainWater = new THREE.CylinderGeometry(3.46, 3.46, 0.08, 8);
    fountainWater.rotateY(Math.PI / 8);

    // Soldier helmet hemisphere for Amar Jawan Jyoti
    const helmet = new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const flameGeo = new THREE.ConeGeometry(0.2, 0.68, 10);
    const flameCoreGeo = new THREE.ConeGeometry(0.1, 0.44, 8);
    const chhatriEavesGeo = new THREE.CylinderGeometry(4.65, 6.45, 0.58, 8);
    const octDrumGeo = new THREE.CylinderGeometry(4.35, 5.05, 1.45, 8);

    return {
      unitBox,
      unitCyl8,
      unitCyl12,
      archSpandrel,
      architrave,
      keystone,
      sideNiche,
      corbel,
      gateDome,
      chhatriDome,
      bollard,
      fountainRim,
      fountainWater,
      helmet,
      flameGeo,
      flameCoreGeo,
      chhatriEavesGeo,
      octDrumGeo
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  // Precompute all instanced transforms for static architectural detail
  const instances = useMemo(() => {
    const buffBoxes: InstancedTransform[] = [];
    const redBoxes: InstancedTransform[] = [];
    const creamBoxes: InstancedTransform[] = [];
    const corbels: InstancedTransform[] = [];
    const architraves: InstancedTransform[] = [
      { position: [0, 14.2, 4.22] },
      { position: [0, 14.2, -4.22] }
    ];
    const keystones: InstancedTransform[] = [
      { position: [0, 18.52, 4.28] },
      { position: [0, 18.52, -4.28] }
    ];
    const sideNiches: InstancedTransform[] = isLowQuality
      ? []
      : [
          { position: [-10.42, 3.2, 0], rotation: [0, -Math.PI / 2, 0] },
          { position: [10.42, 3.2, 0], rotation: [0, Math.PI / 2, 0] }
        ];

    // Plinth perimeter coping & recessed step moldings
    redBoxes.push(
      { position: [0, 0.14, 0], scale: [35.4, 0.28, 23.4] },
      { position: [0, 0.72, 0], scale: [34.25, 0.1, 22.25] },
      { position: [0, 1.22, 0], scale: [27.3, 0.12, 15.3] }
    );

    // Molded pier bases, fluted corner pilasters, stringcourse belts & front/back inscription frames
    for (const px of [-7.25, 7.25]) {
      // 3-tier molded pier base
      buffBoxes.push(
        { position: [px, 1.45, 0], scale: [6.95, 0.5, 9.05] },
        { position: [px, 1.92, 0], scale: [6.72, 0.44, 8.82] },
        { position: [px, 2.34, 0], scale: [6.52, 0.4, 8.62] }
      );

      // Corner fluted pilasters (4 corners per pier)
      for (const cx of [-2.75, 2.75]) {
        for (const cz of [-3.95, 3.95]) {
          buffBoxes.push({
            position: [px + cx, 8.4, cz],
            scale: [0.88, 11.6, 0.65]
          });
          // Inner chamfered rib
          creamBoxes.push({
            position: [px + cx, 8.4, cz + (cz > 0 ? 0.22 : -0.22)],
            scale: [0.46, 11.0, 0.28]
          });
        }
      }

      // Horizontal stringcourse belts
      for (const sy of [4.6, 10.9, 14.2]) {
        buffBoxes.push({
          position: [px, sy, 0],
          scale: [6.65, 0.34, 8.75]
        });
      }

      // Front & Back framed war-memorial inscription bands + recessed dark/cream tablets
      for (const fz of [4.26, -4.26]) {
        const sign = fz > 0 ? 1 : -1;
        // Outer red-sandstone frame
        redBoxes.push({
          position: [px, 7.8, fz],
          scale: [3.65, 5.8, 0.16]
        });
        // Carved cream inscription tablet inside frame
        creamBoxes.push({
          position: [px, 7.8, fz + sign * 0.08],
          scale: [3.1, 5.15, 0.12]
        });
        // Upper pier niche panel above stringcourse
        redBoxes.push({
          position: [px, 12.6, fz],
          scale: [3.2, 2.3, 0.14]
        });
        creamBoxes.push({
          position: [px, 12.6, fz + sign * 0.07],
          scale: [2.7, 1.85, 0.1]
        });
      }

      // Recessed dark backing inside outer arched side-niches
      redBoxes.push({
        position: [px + (px < 0 ? -3.14 : 3.14), 6.8, 0],
        scale: [0.08, 7.1, 2.35]
      });
    }

    // Continuous arch springing belt & upper entablature frieze + chajja cornice
    redBoxes.push(
      // Entablature frieze
      { position: [0, 21.85, 0], scale: [21.6, 0.95, 9.0] },
      // Projecting chajja cornice slab
      { position: [0, 22.58, 0], scale: [23.3, 0.52, 10.6] },
      // Crown parapet cornice
      { position: [0, 26.2, 0], scale: [20.7, 0.78, 8.8] }
    );

    // Upper attic block + stepped plinth + carved front/back memorial frieze panels
    buffBoxes.push(
      { position: [0, 24.3, 0], scale: [19.6, 3.0, 8.0] },
      { position: [0, 23.02, 0], scale: [20.2, 0.45, 8.5] }
    );
    for (const fz of [4.06, -4.06]) {
      redBoxes.push({ position: [0, 24.3, fz], scale: [16.8, 2.0, 0.16] });
      creamBoxes.push(
        { position: [-5.4, 24.3, fz + (fz > 0 ? 0.08 : -0.08)], scale: [4.6, 1.45, 0.1] },
        { position: [5.4, 24.3, fz + (fz > 0 ? 0.08 : -0.08)], scale: [4.6, 1.45, 0.1] }
      );
    }

    // Sunburst / wreath relief rays on front & back attic medallions (center [0, 24.3, ±4.22])
    for (const fz of [4.22, -4.22]) {
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        creamBoxes.push({
          position: [Math.cos(angle) * 0.95, 24.3 + Math.sin(angle) * 0.95, fz],
          rotation: [0, 0, angle],
          scale: [0.65, 0.14, 0.12]
        });
      }
      redBoxes.push({
        position: [0, 24.3, fz + (fz > 0 ? 0.05 : -0.05)],
        scale: [0.95, 0.95, 0.14]
      });
    }

    // Stone corbel brackets supporting main chajja cornice (front, back, left, right)
    if (!isLowQuality) {
      for (let x = -10.2; x <= 10.2; x += 1.7) {
        corbels.push(
          { position: [x, 22.32, 4.55], rotation: [0, -Math.PI / 2, 0] },
          { position: [x, 22.32, -4.55], rotation: [0, Math.PI / 2, 0] }
        );
      }
      for (let z = -3.8; z <= 3.8; z += 1.9) {
        corbels.push(
          { position: [-10.85, 22.32, z], rotation: [0, Math.PI, 0] },
          { position: [10.85, 22.32, z], rotation: [0, 0, 0] }
        );
      }
    }

    // Interior coffered/ribbed vault soffit under main arch (radius 4.04m, y center 14.2)
    // Batched directly into creamBoxes so all cream architectural trim shares one draw call
    const ribAngles = [0.22, 0.56, 0.9, 1.24, Math.PI / 2, Math.PI - 1.24, Math.PI - 0.9, Math.PI - 0.56, Math.PI - 0.22];
    for (const a of ribAngles) {
      const rx = Math.cos(a) * 4.03;
      const ry = 14.2 + Math.sin(a) * 4.03;
      creamBoxes.push({
        position: [rx, ry, 0],
        rotation: [0, 0, a - Math.PI / 2],
        scale: [0.14, 0.18, 8.2]
      });
    }
    for (const rz of [-3.0, -1.5, 0, 1.5, 3.0]) {
      for (let s = 0; s < 10; s++) {
        const a = ((s + 0.5) / 10) * Math.PI;
        creamBoxes.push({
          position: [Math.cos(a) * 4.04, 14.2 + Math.sin(a) * 4.04, rz],
          rotation: [0, 0, a - Math.PI / 2],
          scale: [1.3, 0.16, 0.22]
        });
      }
    }

    // Amar Jawan Jyoti stepped base collar + 4 brass corner posts
    const brassPosts: InstancedTransform[] = [];
    for (const bx of [-0.92, 0.92]) {
      for (const bz of [-0.92, 0.92]) {
        brassPosts.push({
          position: [bx, 2.55, bz],
          scale: [0.06, 0.72, 0.06]
        });
      }
    }

    // 12 Plaza bollards
    const bollards: InstancedTransform[] = [];
    for (const x of BOLLARD_XS) {
      for (const z of BOLLARD_ZS) {
        bollards.push({ position: [x, 0, z] });
      }
    }

    // Two perimeter plaza fountains (at [-23.5, 0, 12] and [23.5, 0, 12])
    const fountains: InstancedTransform[] = FOUNTAIN_CENTERS.map((pos) => ({
      position: pos
    }));
    const fountainWater: InstancedTransform[] = FOUNTAIN_CENTERS.map(([fx, , fz]) => ({
      position: [fx, 0.36, fz]
    }));
    const fountainNozzles: InstancedTransform[] = [];
    if (!isLowQuality) {
      for (const [fx, , fz] of FOUNTAIN_CENTERS) {
        fountainNozzles.push(
          { position: [fx, 0.45, fz], scale: [0.55, 0.65, 0.55] },
          { position: [fx, 0.95, fz], scale: [0.95, 0.2, 0.95] },
          { position: [fx, 1.25, fz], scale: [0.24, 0.5, 0.24] }
        );
      }
    }

    // Heritage Chhatri Pavilion at [0, 0, -40]
    const chhatriZ = -40;
    const chhatriCols: InstancedTransform[] = [];
    for (const angle of CHHATRI_ANGLES) {
      const cx = Math.cos(angle) * 3.8;
      const cz = chhatriZ + Math.sin(angle) * 3.8;
      chhatriCols.push({ position: [cx, 4.5, cz], scale: [0.36, 7.0, 0.36] });
      // Carved square column base & capital
      buffBoxes.push(
        { position: [cx, 1.15, cz], scale: [1.02, 0.36, 1.02] },
        { position: [cx, 7.95, cz], scale: [1.14, 0.42, 1.14] }
      );
      redBoxes.push({ position: [cx, 8.2, cz], scale: [1.28, 0.18, 1.28] });
    }
    // Chhatri corbel brackets under chajja eaves (8 radial sides)
    if (!isLowQuality) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        corbels.push({
          position: [Math.cos(a) * 4.55, 8.42, chhatriZ + Math.sin(a) * 4.55],
          rotation: [0, -a, 0]
        });
      }
    }

    // Combined red-sandstone octagonal cylinders: Chhatri upper plinth step + drum + crown collar
    const redOctCyls: InstancedTransform[] = [
      { position: [0, 1.08, chhatriZ], scale: [6.0, 0.22, 6.0] },
      { position: [0, 9.05, chhatriZ], scale: [4.25, 0.95, 4.25] },
      { position: [0, 27.9, 0], scale: [4.75, 0.3, 4.75] }
    ];

    return {
      buffBoxes,
      redBoxes,
      creamBoxes,
      corbels,
      architraves,
      keystones,
      sideNiches,
      brassPosts,
      bollards,
      fountains,
      fountainWater,
      fountainNozzles,
      chhatriCols,
      redOctCyls
    };
  }, [isLowQuality]);

  // InstancedMesh refs
  const buffBoxRef = useRef<THREE.InstancedMesh>(null);
  const redBoxRef = useRef<THREE.InstancedMesh>(null);
  const creamBoxRef = useRef<THREE.InstancedMesh>(null);
  const corbelRef = useRef<THREE.InstancedMesh>(null);
  const architraveRef = useRef<THREE.InstancedMesh>(null);
  const keystoneRef = useRef<THREE.InstancedMesh>(null);
  const sideNicheRef = useRef<THREE.InstancedMesh>(null);
  const brassPostRef = useRef<THREE.InstancedMesh>(null);
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const fountainRimRef = useRef<THREE.InstancedMesh>(null);
  const fountainWaterRef = useRef<THREE.InstancedMesh>(null);
  const fountainNozzleRef = useRef<THREE.InstancedMesh>(null);
  const chhatriColRef = useRef<THREE.InstancedMesh>(null);
  const redOctCylRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (buffBoxRef.current) populateInstancedMatrices(buffBoxRef.current, instances.buffBoxes);
    if (redBoxRef.current) populateInstancedMatrices(redBoxRef.current, instances.redBoxes);
    if (creamBoxRef.current) populateInstancedMatrices(creamBoxRef.current, instances.creamBoxes);
    if (corbelRef.current) populateInstancedMatrices(corbelRef.current, instances.corbels);
    if (architraveRef.current) populateInstancedMatrices(architraveRef.current, instances.architraves);
    if (keystoneRef.current) populateInstancedMatrices(keystoneRef.current, instances.keystones);
    if (sideNicheRef.current) populateInstancedMatrices(sideNicheRef.current, instances.sideNiches);
    if (brassPostRef.current) populateInstancedMatrices(brassPostRef.current, instances.brassPosts);
    if (bollardRef.current) populateInstancedMatrices(bollardRef.current, instances.bollards);
    if (fountainRimRef.current) populateInstancedMatrices(fountainRimRef.current, instances.fountains);
    if (fountainWaterRef.current) populateInstancedMatrices(fountainWaterRef.current, instances.fountainWater);
    if (fountainNozzleRef.current) populateInstancedMatrices(fountainNozzleRef.current, instances.fountainNozzles);
    if (chhatriColRef.current) populateInstancedMatrices(chhatriColRef.current, instances.chhatriCols);
    if (redOctCylRef.current) populateInstancedMatrices(redOctCylRef.current, instances.redOctCyls);
  }, [instances, materials]);

  // Subtle eternal flame flicker animation
  const flameGroupRef = useRef<THREE.Group>(null);
  const flameLightRef = useRef<THREE.PointLight>(null);
  const flameClock = useRef(0);

  useFrame((_, rawDelta) => {
    flameClock.current += Math.min(rawDelta, 0.05);
    const t = flameClock.current;
    const pulse = 1 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.7) * 0.05;
    if (flameGroupRef.current) {
      flameGroupRef.current.scale.set(1 / Math.sqrt(pulse), pulse, 1 / Math.sqrt(pulse));
      flameGroupRef.current.rotation.z = Math.sin(t * 5.1) * 0.06;
    }
    if (flameLightRef.current) {
      flameLightRef.current.intensity = 7.6 + Math.sin(t * 9.2) * 1.4;
    }
  });

  return (
    <group position={position}>
      {/* Stepped red-sandstone & granite plaza plinth (Rapier colliders preserved 1:1) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.35, 0]} material={materials.red} receiveShadow castShadow>
          <boxGeometry args={[34, 0.7, 22]} />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.95, 0]} material={materials.red} receiveShadow castShadow>
          <boxGeometry args={[27, 0.5, 15]} />
        </mesh>
      </RigidBody>

      {/* Left monumental pier (Rapier collider preserved 1:1) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-7.25, 10.2, 0]} material={materials.buff} castShadow receiveShadow>
          <boxGeometry args={[6.3, 18.2, 8.4]} />
        </mesh>
      </RigidBody>

      {/* Right monumental pier (Rapier collider preserved 1:1) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[7.25, 10.2, 0]} material={materials.buff} castShadow receiveShadow>
          <boxGeometry args={[6.3, 18.2, 8.4]} />
        </mesh>
      </RigidBody>

      {/* Real curved arch vault & spandrel */}
      <mesh
        geometry={geometries.archSpandrel}
        material={materials.buff}
        position={[0, 14.2, 0]}
        castShadow
        receiveShadow
      />

      {/* Crown octagonal drum & iconic shallow stone dome bowl */}
      <mesh
        geometry={geometries.octDrumGeo}
        material={materials.buff}
        position={[0, 27.25, 0]}
        rotation={[0, Math.PI / 8, 0]}
        castShadow
      />
      <mesh
        geometry={geometries.gateDome}
        material={materials.red}
        position={[0, 28.05, 0]}
        castShadow
      />

      {/* Instanced monumental sandstone trim, pilasters, belts, corbels, soffit & niches */}
      <instancedMesh
        ref={buffBoxRef}
        args={[geometries.unitBox, materials.buff, instances.buffBoxes.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={redBoxRef}
        args={[geometries.unitBox, materials.red, instances.redBoxes.length]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={creamBoxRef}
        args={[geometries.unitBox, materials.cream, instances.creamBoxes.length]}
        frustumCulled={false}
        castShadow
      />
      {!isLowQuality && instances.corbels.length > 0 && (
        <instancedMesh
          ref={corbelRef}
          args={[geometries.corbel, materials.red, instances.corbels.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      {!isLowQuality && (
        <>
          <instancedMesh
            ref={architraveRef}
            args={[geometries.architrave, materials.cream, instances.architraves.length]}
            frustumCulled={false}
            castShadow
          />
          <instancedMesh
            ref={keystoneRef}
            args={[geometries.keystone, materials.red, instances.keystones.length]}
            frustumCulled={false}
            castShadow
          />
        </>
      )}
      {!isLowQuality && instances.sideNiches.length > 0 && (
        <instancedMesh
          ref={sideNicheRef}
          args={[geometries.sideNiche, materials.cream, instances.sideNiches.length]}
          frustumCulled={false}
          castShadow
        />
      )}

      {/* Amar Jawan Jyoti eternal flame cenotaph (Rapier collider preserved 1:1) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.7, 0]} material={accentMaterials.blackMarble} castShadow receiveShadow>
          <boxGeometry args={[2.2, 1.0, 2.2]} />
        </mesh>
      </RigidBody>
      <mesh position={[0, 1.32, 0]} material={accentMaterials.blackMarble} receiveShadow>
        <boxGeometry args={[2.55, 0.24, 2.55]} />
      </mesh>
      <instancedMesh
        ref={brassPostRef}
        args={[geometries.unitCyl8, accentMaterials.brass, instances.brassPosts.length]}
        frustumCulled={false}
        castShadow
      />

      {/* Inverted rifle & soldier helmet memorial silhouette */}
      <group position={[0, 2.22, -0.32]}>
        <mesh position={[0, 0.08, 0]} material={accentMaterials.blackMarble}>
          <boxGeometry args={[0.52, 0.16, 0.52]} />
        </mesh>
        <mesh position={[0, 0.48, 0]} material={materials.metal} castShadow>
          <cylinderGeometry args={[0.032, 0.045, 0.85, 8]} />
        </mesh>
        <mesh position={[0, 0.92, 0]} material={accentMaterials.brass} castShadow>
          <boxGeometry args={[0.14, 0.18, 0.09]} />
        </mesh>
        <mesh
          geometry={geometries.helmet}
          material={accentMaterials.brass}
          position={[0, 0.98, 0]}
          castShadow
        />
      </group>

      {/* Ceremonial eternal flame brazier */}
      <mesh position={[0, 2.28, 0.4]} material={accentMaterials.brass}>
        <cylinderGeometry args={[0.26, 0.18, 0.16, 12]} />
      </mesh>
      <pointLight
        ref={flameLightRef}
        position={[0, 3.2, 0.4]}
        color="#ff9f43"
        intensity={8}
        distance={18}
      />
      <group ref={flameGroupRef} position={[0, 2.58, 0.4]}>
        <mesh geometry={geometries.flameGeo} material={accentMaterials.flameOuter} />
        <mesh
          geometry={geometries.flameCoreGeo}
          material={accentMaterials.flameCore}
          position={[0, -0.06, 0]}
        />
      </group>

      {/* 12 Plaza stone bollards (Rapier colliders preserved 1:1; visuals instanced) */}
      {BOLLARD_XS.map((x) =>
        BOLLARD_ZS.map((z) => (
          <RigidBody key={`${x}-${z}`} type="fixed" colliders={false}>
            <CylinderCollider args={[0.5, 0.28]} position={[x, 0.5, z]} />
          </RigidBody>
        ))
      )}
      {!isLowQuality && (
        <instancedMesh
          ref={bollardRef}
          args={[geometries.bollard, materials.red, instances.bollards.length]}
          frustumCulled={false}
          castShadow
        />
      )}

      {/* Two perimeter octagonal plaza fountain basins */}
      {FOUNTAIN_CENTERS.map(([fx, , fz], idx) => (
        <RigidBody key={idx} type="fixed" colliders={false}>
          <CylinderCollider args={[0.28, 4.15]} position={[fx, 0.28, fz]} />
        </RigidBody>
      ))}
      {!isLowQuality && (
        <>
          <instancedMesh
            ref={fountainRimRef}
            args={[geometries.fountainRim, materials.red, instances.fountains.length]}
            frustumCulled={false}
            castShadow
            receiveShadow
          />
          <instancedMesh
            ref={fountainWaterRef}
            args={[geometries.fountainWater, materials.water, instances.fountainWater.length]}
            frustumCulled={false}
            receiveShadow
          />
        </>
      )}
      {!isLowQuality && instances.fountainNozzles.length > 0 && (
        <instancedMesh
          ref={fountainNozzleRef}
          args={[geometries.unitCyl8, materials.cream, instances.fountainNozzles.length]}
          frustumCulled={false}
          castShadow
        />
      )}

      {/* Heritage Chhatri canopy pavilion behind India Gate (colliders preserved 1:1) */}
      <group position={[0, 0, -40]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.5, 0]} material={materials.red} receiveShadow castShadow>
            <cylinderGeometry args={[6.2, 6.8, 1.0, 12]} />
          </mesh>
        </RigidBody>
        {CHHATRI_ANGLES.map((angle, idx) => {
          const cx = Math.cos(angle) * 3.8;
          const cz = Math.sin(angle) * 3.8;
          return (
            <RigidBody key={idx} type="fixed" colliders={false}>
              <CylinderCollider args={[3.6, 0.45]} position={[cx, 4.5, cz]} />
            </RigidBody>
          );
        })}
        {!isLowQuality && (
          <>
            <mesh
              geometry={geometries.chhatriEavesGeo}
              material={materials.red}
              position={[0, 8.42, 0]}
              rotation={[0, Math.PI / 8, 0]}
              castShadow
            />
            <mesh
              geometry={geometries.chhatriDome}
              material={materials.buff}
              position={[0, 9.48, 0]}
              castShadow
            />
          </>
        )}
      </group>
      {!isLowQuality && (
        <instancedMesh
          ref={chhatriColRef}
          args={[geometries.unitCyl12, materials.buff, instances.chhatriCols.length]}
          frustumCulled={false}
          castShadow
        />
      )}
      <instancedMesh
        ref={redOctCylRef}
        args={[geometries.unitCyl8, materials.red, instances.redOctCyls.length]}
        frustumCulled={false}
        castShadow
      />
    </group>
  );
}
