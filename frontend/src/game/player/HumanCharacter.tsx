import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { expDampAlpha } from '../systems/movementMath';

export interface HumanCharacterProps {
  shirtColor?: string;
  pantsColor?: string;
  skinColor?: string;
  hairColor?: string;
  showBackpack?: boolean;
  speedRef?: React.MutableRefObject<number>;
  groundedRef?: React.MutableRefObject<boolean>;
  /** Static/constant speed when used by NPC pedestrians without refs */
  constantSpeed?: number;
  phaseOffset?: number;
}

// ---------------------------------------------------------------------------
// Merged Joint-Group Geometry Builder (refcounted pool across characters)
// ---------------------------------------------------------------------------

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const geo of parts) {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!nonIdx.attributes.normal) {
      nonIdx.computeVertexNormals();
    }
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attrName of Object.keys(nonIdx.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        nonIdx.deleteAttribute(attrName);
      }
    }
    geo.dispose();
    normalized.push(nonIdx);
  }
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  return merged ?? new THREE.BoxGeometry(0.05, 0.05, 0.05);
}

function place(
  geo: THREE.BufferGeometry,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  if (scale) geo.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    if (rot[0]) geo.rotateX(rot[0]);
    if (rot[1]) geo.rotateY(rot[1]);
    if (rot[2]) geo.rotateZ(rot[2]);
  }
  if (pos) geo.translate(pos[0], pos[1], pos[2]);
  return geo;
}

function box(
  w: number,
  h: number,
  d: number,
  pos?: [number, number, number],
  rot?: [number, number, number]
): THREE.BufferGeometry {
  return place(new THREE.BoxGeometry(w, h, d), pos, rot);
}

function cyl(
  rt: number,
  rb: number,
  h: number,
  seg: number,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  return place(new THREE.CylinderGeometry(rt, rb, h, seg), pos, rot, scale);
}

function sph(
  r: number,
  wSeg: number,
  hSeg: number,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  return place(new THREE.SphereGeometry(r, wSeg, hSeg), pos, rot, scale);
}

interface HumanGeoSet {
  pelvisPants: THREE.BufferGeometry;
  pelvisBelt: THREE.BufferGeometry;
  torsoShirt: THREE.BufferGeometry;
  torsoButtons: THREE.BufferGeometry;
  backpackMain: THREE.BufferGeometry;
  backpackTrim: THREE.BufferGeometry;
  headSkin: THREE.BufferGeometry;
  headHair: THREE.BufferGeometry;
  headFace: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearmLeft: THREE.BufferGeometry;
  forearmRight: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shinPants: THREE.BufferGeometry;
  sneakerUpper: THREE.BufferGeometry;
  sneakerSole: THREE.BufferGeometry;
}

function buildHumanGeoSet(): HumanGeoSet {
  // 1. Pelvis & Waistband / Belt
  const pelvisPants = mergeParts([
    cyl(0.185, 0.165, 0.15, 12, [0, -0.02, 0], undefined, [1.05, 1, 0.64])
  ]);
  const pelvisBelt = mergeParts([
    cyl(0.19, 0.19, 0.042, 12, [0, 0.036, 0], undefined, [1.06, 1, 0.65]),
    box(0.055, 0.05, 0.025, [0, 0.036, 0.125]) // Buckle
  ]);

  // 2. Torso: Sculpted chest, shoulder yoke, folded collar, placket & chest pocket (+Z front)
  const torsoShirt = mergeParts([
    // Tapered torso (broader chest, slimmer waist)
    cyl(0.21, 0.175, 0.43, 12, [0, 0.22, 0], undefined, [1.02, 1, 0.62]),
    // Shoulder yoke & rounded deltoid caps
    cyl(0.075, 0.075, 0.45, 10, [0, 0.4, 0], [0, 0, Math.PI / 2], [1, 1, 1.3]),
    // Left & right folded shirt collar lapels
    box(0.07, 0.05, 0.11, [-0.065, 0.455, 0.02], [0.22, 0.2, -0.26]),
    box(0.07, 0.05, 0.11, [0.065, 0.455, 0.02], [0.22, -0.2, 0.26]),
    box(0.14, 0.055, 0.05, [0, 0.46, -0.055], [-0.15, 0, 0]),
    // Front button placket strip (tilted +0.055 around X to follow tapered chest)
    box(0.038, 0.34, 0.018, [0, 0.24, 0.123], [0.055, 0, 0]),
    // Left chest pocket hugging curved chest
    box(0.068, 0.078, 0.018, [-0.095, 0.29, 0.111], [0.05, -0.35, 0])
  ]);

  const torsoButtons = mergeParts([
    cyl(0.008, 0.008, 0.012, 6, [0, 0.36, 0.136], [Math.PI / 2, 0, 0]),
    cyl(0.008, 0.008, 0.012, 6, [0, 0.26, 0.131], [Math.PI / 2, 0, 0]),
    cyl(0.008, 0.008, 0.012, 6, [0, 0.16, 0.126], [Math.PI / 2, 0, 0])
  ]);

  // 3. Detailed Backpack (-Z back) with top flap, side pockets & chest shoulder straps
  const backpackMain = mergeParts([
    // Main curved-top pack
    box(0.27, 0.32, 0.13, [0, 0.21, -0.185]),
    cyl(0.065, 0.065, 0.26, 10, [0, 0.37, -0.185], [0, 0, Math.PI / 2]),
    // Lower zippered front pocket
    box(0.22, 0.14, 0.045, [0, 0.13, -0.262]),
    // Twin side water-bottle pouches
    cyl(0.035, 0.032, 0.14, 8, [-0.145, 0.15, -0.185]),
    cyl(0.035, 0.032, 0.14, 8, [0.145, 0.15, -0.185])
  ]);

  const backpackTrim = mergeParts([
    // Top storm flap
    box(0.28, 0.075, 0.145, [0, 0.38, -0.185], [0.14, 0, 0]),
    // Twin strap buckles on pack face
    box(0.03, 0.16, 0.02, [-0.07, 0.28, -0.258]),
    box(0.03, 0.16, 0.02, [0.07, 0.28, -0.258]),
    // Top carry loop
    box(0.08, 0.04, 0.02, [0, 0.44, -0.16]),
    // Shoulder straps wrapping over shoulders & down chest
    box(0.044, 0.03, 0.26, [-0.115, 0.44, -0.02], [0.12, 0, 0]),
    box(0.044, 0.03, 0.26, [0.115, 0.44, -0.02], [0.12, 0, 0]),
    box(0.044, 0.31, 0.025, [-0.115, 0.26, 0.11], [0.05, 0, 0]),
    box(0.044, 0.31, 0.025, [0.115, 0.26, 0.11], [0.05, 0, 0])
  ]);

  // 4. Head: Neck, contoured cranium, jaw, ears, nose bridge & brow ridge (+Z face)
  const headSkin = mergeParts([
    // Neck
    cyl(0.06, 0.072, 0.11, 10, [0, 0.04, 0]),
    // Cranium (slightly elongated vertically)
    sph(0.142, 14, 14, [0, 0.21, 0], undefined, [0.92, 1.06, 0.98]),
    // Subtle jaw / chin taper
    sph(0.095, 10, 10, [0, 0.135, 0.03], undefined, [0.92, 0.82, 0.95]),
    // Left & right sculpted ears
    sph(0.032, 8, 8, [-0.134, 0.195, -0.01], undefined, [0.45, 1.05, 0.72]),
    sph(0.032, 8, 8, [0.134, 0.195, -0.01], undefined, [0.45, 1.05, 0.72]),
    // Nose bridge
    box(0.024, 0.048, 0.032, [0, 0.188, 0.142], [-0.18, 0, 0]),
    // Brow ridge
    box(0.145, 0.022, 0.026, [0, 0.236, 0.128])
  ]);

  const headHair = mergeParts([
    // Main hair crown
    place(
      new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      [0, 0.24, -0.015],
      [-0.12, 0, 0],
      [0.95, 1.05, 1.02]
    ),
    // Front styled hair volume
    sph(0.095, 10, 8, [0, 0.305, 0.045], [-0.2, 0, 0], [1.22, 0.52, 0.82]),
    // Tapered back hair & sideburns
    box(0.21, 0.13, 0.11, [0, 0.185, -0.085]),
    box(0.028, 0.08, 0.055, [-0.128, 0.205, 0.025]),
    box(0.028, 0.08, 0.055, [0.128, 0.205, 0.025])
  ]);

  const headFace = mergeParts([
    // Eyes
    sph(0.017, 8, 8, [-0.046, 0.21, 0.128]),
    sph(0.017, 8, 8, [0.046, 0.21, 0.128]),
    // Eyebrows
    box(0.042, 0.012, 0.014, [-0.046, 0.238, 0.136], [0, 0, 0.08]),
    box(0.042, 0.012, 0.014, [0.046, 0.238, 0.136], [0, 0, -0.08])
  ]);

  // 5. Arms (short sleeve + forearm with sculpted hand & thumb)
  const upperArm = mergeParts([
    cyl(0.062, 0.056, 0.22, 10, [0, -0.11, 0]),
    // Rolled sleeve cuff ring
    cyl(0.063, 0.063, 0.032, 10, [0, -0.205, 0])
  ]);

  const buildForearm = (side: -1 | 1) =>
    mergeParts([
      cyl(0.046, 0.038, 0.21, 10, [0, -0.11, 0]),
      // Sculpted palm & fingers block + thumb
      box(0.044, 0.082, 0.062, [0, -0.245, 0.008]),
      box(0.022, 0.042, 0.026, [-side * 0.016, -0.232, 0.038], [0.35, 0, 0])
    ]);

  const forearmLeft = buildForearm(-1);
  const forearmRight = buildForearm(1);

  // 6. Legs (tapered trousers + sculpted sneakers with rubber sole & toecap)
  const thigh = mergeParts([
    cyl(0.082, 0.068, 0.38, 10, [0, -0.19, 0], undefined, [0.95, 1, 1.05])
  ]);

  const shinPants = mergeParts([
    cyl(0.066, 0.052, 0.34, 10, [0, -0.17, 0]),
    // Trouser ankle cuff
    cyl(0.058, 0.058, 0.035, 10, [0, -0.33, 0])
  ]);

  const sneakerUpper = mergeParts([
    // Main upper & heel counter
    box(0.112, 0.062, 0.19, [0, -0.382, 0.032]),
    // Angled sneaker tongue
    box(0.078, 0.045, 0.065, [0, -0.354, 0.045], [-0.45, 0, 0]),
    // Rounded toe box
    sph(0.056, 10, 8, [0, -0.385, 0.11], undefined, [0.98, 0.54, 1.05])
  ]);

  const sneakerSole = mergeParts([
    // Rubber midsole + outsole
    box(0.12, 0.032, 0.22, [0, -0.416, 0.042]),
    // Front rubber toecap bumper
    sph(0.059, 10, 6, [0, -0.414, 0.126], undefined, [1.0, 0.3, 0.88])
  ]);

  return {
    pelvisPants,
    pelvisBelt,
    torsoShirt,
    torsoButtons,
    backpackMain,
    backpackTrim,
    headSkin,
    headHair,
    headFace,
    upperArm,
    forearmLeft,
    forearmRight,
    thigh,
    shinPants,
    sneakerUpper,
    sneakerSole
  };
}

let sharedGeoPool: HumanGeoSet | null = null;
let sharedGeoRefCount = 0;

function acquireHumanGeos(): HumanGeoSet {
  if (!sharedGeoPool) {
    sharedGeoPool = buildHumanGeoSet();
  }
  sharedGeoRefCount += 1;
  return sharedGeoPool;
}

function releaseHumanGeos(): void {
  sharedGeoRefCount = Math.max(0, sharedGeoRefCount - 1);
  if (sharedGeoRefCount === 0 && sharedGeoPool) {
    Object.values(sharedGeoPool).forEach((g: THREE.BufferGeometry) => g.dispose());
    sharedGeoPool = null;
  }
}

/**
 * Articulated human character with Indian urban attire details (collared shirt with
 * button placket & pocket, waistband/belt, tapered trousers, sculpted sneakers, contoured
 * head/ears/brow/hair, and detailed backpack with straps & flap), using merged geometries
 * per joint group to maximize visual fidelity with minimal draw calls.
 * Oriented so +Z is forward.
 */
export function HumanCharacter({
  shirtColor = '#1f4e79',
  pantsColor = '#272c36',
  skinColor = '#c68b59',
  hairColor = '#1c1917',
  showBackpack = false,
  speedRef,
  groundedRef,
  constantSpeed = 0,
  phaseOffset = 0
}: HumanCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const leftShinRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const rightShinRef = useRef<THREE.Group>(null);

  const stridePhaseRef = useRef(phaseOffset);

  const geos = useMemo(() => acquireHumanGeos(), []);
  useEffect(() => {
    return () => {
      releaseHumanGeos();
    };
  }, [geos]);

  const mats = useMemo(() => {
    return {
      shirt: new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.76 }),
      pants: new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 }),
      skin: new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.66 }),
      hair: new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 }),
      belt: new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.45, metalness: 0.2 }),
      face: new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.35 }),
      backpackMain: new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.74 }),
      backpackTrim: new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.68 }),
      sneakerUpper: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65 }),
      sneakerSole: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.82 })
    };
  }, [shirtColor, pantsColor, skinColor, hairColor]);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime() + phaseOffset;
    const speed = speedRef ? speedRef.current : constantSpeed;
    const isGrounded = groundedRef ? groundedRef.current : true;
    const isMoving = speed > 0.25;

    if (isMoving && isGrounded) {
      stridePhaseRef.current += dt * (3.2 + speed * 0.95);
    }

    const phase = stridePhaseRef.current;
    const moveBlend = isGrounded ? Math.min(1, speed / 5.5) : 0;
    const sprintBoost = isGrounded && speed > 7 ? 1.28 : 1.0;

    // Subtle body bounce while walking/sprinting, gentle breathing while idle
    if (rootRef.current) {
      const targetY = isGrounded
        ? isMoving
          ? Math.abs(Math.sin(phase)) * 0.055 * moveBlend
          : Math.sin(t * 2.1) * 0.012
        : 0.04;
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        targetY,
        expDampAlpha(14, dt)
      );
    }

    if (torsoRef.current) {
      const forwardLean = !isGrounded ? 0.14 : isMoving ? 0.07 * sprintBoost * moveBlend : 0;
      const twist = isMoving && isGrounded ? Math.sin(phase) * 0.07 * moveBlend : 0;
      const torsoAlpha = expDampAlpha(10, dt);
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(
        torsoRef.current.rotation.x,
        forwardLean,
        torsoAlpha
      );
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(
        torsoRef.current.rotation.y,
        twist,
        torsoAlpha
      );
    }

    if (headRef.current) {
      const idleLook = isMoving ? 0 : Math.sin(t * 0.9) * 0.08;
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        idleLook,
        expDampAlpha(6, dt)
      );
    }

    // Leg & arm target angles (+X rotation swings limb back; -X swings forward)
    let lLegX = 0;
    let rLegX = 0;
    let lKneeX = 0.05;
    let rKneeX = 0.05;
    let lArmX = 0;
    let rArmX = 0;
    let lElbowX = -0.18;
    let rElbowX = -0.18;

    if (!isGrounded) {
      lLegX = -0.45;
      rLegX = 0.25;
      lKneeX = 0.7;
      rKneeX = 0.45;
      lArmX = 0.45;
      rArmX = -0.55;
      lElbowX = -0.65;
      rElbowX = -0.65;
    } else if (isMoving) {
      const swing = Math.sin(phase) * 0.62 * sprintBoost * moveBlend;
      lLegX = -swing;
      rLegX = swing;
      lKneeX = Math.max(0.06, Math.sin(phase + 0.5) * 0.72 * moveBlend);
      rKneeX = Math.max(0.06, Math.sin(phase + Math.PI + 0.5) * 0.72 * moveBlend);

      lArmX = swing * 0.78;
      rArmX = -swing * 0.78;
      lElbowX = -0.25 - Math.max(0, -Math.sin(phase)) * 0.45 * moveBlend;
      rElbowX = -0.25 - Math.max(0, Math.sin(phase)) * 0.45 * moveBlend;
    } else {
      lArmX = Math.sin(t * 1.6) * 0.03;
      rArmX = -Math.sin(t * 1.6) * 0.03;
    }

    const lerpRate = expDampAlpha(14, dt);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, lLegX, lerpRate);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rLegX, lerpRate);
    if (leftShinRef.current) leftShinRef.current.rotation.x = THREE.MathUtils.lerp(leftShinRef.current.rotation.x, lKneeX, lerpRate);
    if (rightShinRef.current) rightShinRef.current.rotation.x = THREE.MathUtils.lerp(rightShinRef.current.rotation.x, rKneeX, lerpRate);
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, lerpRate);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, lerpRate);
    if (leftForearmRef.current) leftForearmRef.current.rotation.x = THREE.MathUtils.lerp(leftForearmRef.current.rotation.x, lElbowX, lerpRate);
    if (rightForearmRef.current) rightForearmRef.current.rotation.x = THREE.MathUtils.lerp(rightForearmRef.current.rotation.x, rElbowX, lerpRate);
  });

  return (
    <group ref={rootRef}>
      {/* Pelvis & Waistband Belt */}
      <mesh geometry={geos.pelvisPants} material={mats.pants} castShadow />
      <mesh geometry={geos.pelvisBelt} material={mats.belt} />

      {/* Upper Body Group */}
      <group ref={torsoRef} position={[0, 0.05, 0]}>
        <mesh geometry={geos.torsoShirt} material={mats.shirt} castShadow />
        <mesh geometry={geos.torsoButtons} material={mats.belt} />

        {/* Detailed Backpack with Straps & Storm Flap */}
        {showBackpack && (
          <>
            <mesh geometry={geos.backpackMain} material={mats.backpackMain} castShadow />
            <mesh geometry={geos.backpackTrim} material={mats.backpackTrim} castShadow />
          </>
        )}

        {/* Neck & Contoured Head */}
        <group ref={headRef} position={[0, 0.48, 0]}>
          <mesh geometry={geos.headSkin} material={mats.skin} castShadow />
          <mesh geometry={geos.headHair} material={mats.hair} castShadow />
          <mesh geometry={geos.headFace} material={mats.face} />
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.26, 0.39, 0]}>
          <mesh geometry={geos.upperArm} material={mats.shirt} castShadow />
          <group ref={leftForearmRef} position={[0, -0.26, 0]}>
            <mesh geometry={geos.forearmLeft} material={mats.skin} castShadow />
          </group>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.26, 0.39, 0]}>
          <mesh geometry={geos.upperArm} material={mats.shirt} castShadow />
          <group ref={rightForearmRef} position={[0, -0.26, 0]}>
            <mesh geometry={geos.forearmRight} material={mats.skin} castShadow />
          </group>
        </group>
      </group>

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.1, -0.06, 0]}>
        <mesh geometry={geos.thigh} material={mats.pants} castShadow />
        <group ref={leftShinRef} position={[0, -0.4, 0]}>
          <mesh geometry={geos.shinPants} material={mats.pants} castShadow />
          <mesh geometry={geos.sneakerUpper} material={mats.sneakerUpper} castShadow />
          <mesh geometry={geos.sneakerSole} material={mats.sneakerSole} castShadow />
        </group>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.1, -0.06, 0]}>
        <mesh geometry={geos.thigh} material={mats.pants} castShadow />
        <group ref={rightShinRef} position={[0, -0.4, 0]}>
          <mesh geometry={geos.shinPants} material={mats.pants} castShadow />
          <mesh geometry={geos.sneakerUpper} material={mats.sneakerUpper} castShadow />
          <mesh geometry={geos.sneakerSole} material={mats.sneakerSole} castShadow />
        </group>
      </group>
    </group>
  );
}
