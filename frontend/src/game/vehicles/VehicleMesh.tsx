import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleKind } from './vehicleCatalog';

export interface VehicleMeshProps {
  kind: VehicleKind;
  headlightsOn?: boolean;
  braking?: boolean;
  reversing?: boolean;
  turnSignal?: -1 | 0 | 1;
  indicatorBlink?: boolean;
  paintColor?: string;
  wheelSpinRef?: React.MutableRefObject<number>;
  steerAngleRef?: React.MutableRefObject<number>;
  lodTier?: 0 | 1 | 2;
}

// ---------------------------------------------------------------------------
// Geometry & Canvas Helpers (non-GPU HTMLCanvasElement cache is context-safe)
// ---------------------------------------------------------------------------

const canvasCache = new Map<string, HTMLCanvasElement>();

function getOrCreateCanvas(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = canvasCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, width, height);
  canvasCache.set(key, canvas);
  return canvas;
}

function createLocalCanvasTexture(
  canvas: HTMLCanvasElement | null,
  repeat: [number, number] = [1, 1]
): THREE.CanvasTexture | null {
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat[0] > 1 || repeat[1] > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat[0] > 1 || repeat[1] > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function getLicensePlateCanvas(text: string, commercial: boolean): HTMLCanvasElement | null {
  return getOrCreateCanvas(`plate-${text}-${commercial ? 'comm' : 'priv'}`, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = commercial ? '#facc15' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    // Outer border
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Blue IND band on left
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(4, 4, 28, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IND', 18, h * 0.66);
    ctx.beginPath();
    ctx.arc(18, h * 0.32, 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Registration number
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 144, h / 2 + 1, 204);
  });
}

function getTaxiRoofSignCanvas(): HTMLCanvasElement | null {
  return getOrCreateCanvas('taxi-roof-sign', 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 31px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DELHI TAXI', w / 2, h / 2 + 1, w - 20);
  });
}

function getBusRouteBoardCanvas(): HTMLCanvasElement | null {
  return getOrCreateCanvas('bus-route-620', 512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Subtle LED matrix grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let y = 6; y < h - 6; y += 6) {
      ctx.fillRect(6, y, w - 12, 1);
    }

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 32px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ROUTE 620 • INDIA GATE', w / 2, h / 2 + 1, w - 28);
  });
}

function getAutoCanopyCanvas(): HTMLCanvasElement | null {
  return getOrCreateCanvas('auto-canvas-canopy', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, w, h);

    // Subtle woven canvas texture & rib seams
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(161, 98, 7, 0.14)' : 'rgba(254, 240, 138, 0.12)';
      ctx.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 6) {
      ctx.fillStyle = 'rgba(113, 63, 18, 0.07)';
      ctx.fillRect(x, 0, 1, h);
    }
    // Stitched canopy bow seam bands
    ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
    ctx.fillRect(0, 62, w, 5);
    ctx.fillRect(0, 128, w, 5);
    ctx.fillRect(0, 194, w, 5);
  });
}

function addVertexColor(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
  if (!nonIdx.attributes.uv) {
    const c = nonIdx.attributes.position.count;
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c * 2), 2));
  }
  const count = nonIdx.attributes.position.count;
  const col = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const attrName of Object.keys(nonIdx.attributes)) {
    if (
      attrName !== 'position' &&
      attrName !== 'normal' &&
      attrName !== 'uv' &&
      attrName !== 'color'
    ) {
      nonIdx.deleteAttribute(attrName);
    }
  }
  return nonIdx;
}

function mergeColoredParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  return merged ?? null;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 0) {
    return new THREE.BoxGeometry(0.01, 0.01, 0.01);
  }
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
  return merged ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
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
  openEnded = false
): THREE.BufferGeometry {
  return place(new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded), pos, rot);
}

function buildWheelArch(
  outerR: number,
  innerR: number,
  depth: number,
  segments = 14
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI, false);
  shape.lineTo(-innerR, 0);
  shape.absarc(0, 0, innerR, Math.PI, 0, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: segments
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Wheel Geometry (Lathe tire + multi-spoke alloy rim & brake rotor = 2 meshes)
// ---------------------------------------------------------------------------

interface WheelGeoPair {
  tireGeo: THREE.BufferGeometry;
  alloyGeo: THREE.BufferGeometry | null;
}

function buildWheelGeometries(
  radius: number,
  width: number,
  lodTier: 0 | 1 | 2
): WheelGeoPair {
  // For LOD >= 1 (mid & far AI vehicles), merge low-poly tire + recessed hub into 1 mesh per wheel
  if (lodTier >= 1) {
    const segs = lodTier === 1 ? 12 : 8;
    const hubSegs = lodTier === 1 ? 10 : 8;
    const tireGeo = mergeParts([
      cyl(radius, radius, width, segs, undefined, [0, 0, Math.PI / 2]),
      cyl(radius * 0.56, radius * 0.56, width * 1.04, hubSegs, undefined, [0, 0, Math.PI / 2])
    ]);
    return { tireGeo, alloyGeo: null };
  }

  const radialSegs = 24;
  const rimR = radius * 0.62;
  const hw = width * 0.5;

  // Contoured radial tire profile revolved around Y, then rotated onto X-axis
  const profile = [
    new THREE.Vector2(rimR * 0.94, -hw * 0.8),
    new THREE.Vector2(radius * 0.86, -hw * 0.98),
    new THREE.Vector2(radius * 0.98, -hw * 0.84),
    new THREE.Vector2(radius, -hw * 0.68),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, hw * 0.68),
    new THREE.Vector2(radius * 0.98, hw * 0.84),
    new THREE.Vector2(radius * 0.86, hw * 0.98),
    new THREE.Vector2(rimR * 0.94, hw * 0.8),
    new THREE.Vector2(rimR * 0.9, hw * 0.65),
    new THREE.Vector2(rimR * 0.9, -hw * 0.65),
    new THREE.Vector2(rimR * 0.94, -hw * 0.8)
  ];

  const tireRaw = new THREE.LatheGeometry(profile, radialSegs);
  tireRaw.rotateZ(Math.PI / 2);
  tireRaw.computeVertexNormals();
  const tireGeo = mergeParts([tireRaw]);

  // Multi-spoke alloy rim + brake rotor + center hub merged into 1 geometry
  const alloyParts: THREE.BufferGeometry[] = [];
  const spokeCount = 5;

  // Outer rim barrel & lips
  alloyParts.push(cyl(rimR, rimR, width * 0.82, radialSegs, undefined, [0, 0, Math.PI / 2], true));
  alloyParts.push(
    place(new THREE.TorusGeometry(rimR * 0.94, width * 0.06, 6, radialSegs), [hw * 0.78, 0, 0], [0, Math.PI / 2, 0])
  );
  alloyParts.push(
    place(new THREE.TorusGeometry(rimR * 0.94, width * 0.06, 6, radialSegs), [-hw * 0.78, 0, 0], [0, Math.PI / 2, 0])
  );

  // Inner brake rotor disc
  alloyParts.push(cyl(rimR * 0.76, rimR * 0.76, width * 0.14, radialSegs, undefined, [0, 0, Math.PI / 2]));

  // Center hub cap
  alloyParts.push(cyl(radius * 0.19, radius * 0.22, width * 0.86, 10, undefined, [0, 0, Math.PI / 2]));

  // Sculpted spokes radiating in Y-Z plane
  const spokeLen = rimR * 0.76;
  const spokeMidR = rimR * 0.52;
  const spokeW = radius * 0.11;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const cy = Math.cos(angle) * spokeMidR;
    const cz = Math.sin(angle) * spokeMidR;
    alloyParts.push(
      box(width * 0.64, spokeLen, spokeW, [0, cy, cz], [angle, 0, 0])
    );
  }

  // Lug nuts at LOD 0
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const ly = Math.cos(a) * radius * 0.13;
    const lz = Math.sin(a) * radius * 0.13;
    alloyParts.push(cyl(radius * 0.025, radius * 0.025, width * 0.9, 6, [0, ly, lz], [0, 0, Math.PI / 2]));
  }

  const alloyGeo = mergeParts(alloyParts);
  return { tireGeo, alloyGeo };
}

function WheelWithRim({
  position,
  tireGeo,
  alloyGeo,
  tireMat,
  alloyMat,
  isFront = false,
  spinRef,
  steerRef
}: {
  position: [number, number, number];
  tireGeo: THREE.BufferGeometry;
  alloyGeo: THREE.BufferGeometry | null;
  tireMat: THREE.Material;
  alloyMat: THREE.Material;
  isFront?: boolean;
  spinRef?: React.MutableRefObject<number>;
  steerRef?: React.MutableRefObject<number>;
}) {
  const steerGroupRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (isFront && steerRef && steerGroupRef.current) {
      steerGroupRef.current.rotation.y = steerRef.current;
    }
    if (spinRef && spinGroupRef.current) {
      spinGroupRef.current.rotation.x = -spinRef.current;
    }
  });

  return (
    <group position={position} ref={steerGroupRef}>
      <group ref={spinGroupRef}>
        <mesh geometry={tireGeo} material={tireMat} castShadow />
        {alloyGeo && <mesh geometry={alloyGeo} material={alloyMat} />}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Per-Kind Sculpted Geometry Bundle Builders
// ---------------------------------------------------------------------------

interface VehicleGeoBundle {
  body: THREE.BufferGeometry;
  darkTrim: THREE.BufferGeometry;
  chrome: THREE.BufferGeometry | null;
  glass: THREE.BufferGeometry | null;
  accent: THREE.BufferGeometry | null;
  plates: THREE.BufferGeometry | null;
  signBoard: THREE.BufferGeometry | null;
  headlights: THREE.BufferGeometry | null;
  taillights: THREE.BufferGeometry | null;
  combinedLights: THREE.BufferGeometry | null;
  reverseLights: THREE.BufferGeometry | null;
  leftIndicators: THREE.BufferGeometry | null;
  rightIndicators: THREE.BufferGeometry | null;
}

function buildCarGeometries(isCruiser: boolean, lodTier: 0 | 1 | 2): VehicleGeoBundle {
  const halfW = isCruiser ? 0.90 : 0.86;
  const frontZ = isCruiser ? -2.12 : -2.04;
  const rearZ = isCruiser ? 2.10 : 2.02;
  const wheelZFront = isCruiser ? -1.32 : -1.28;
  const wheelZRear = isCruiser ? 1.34 : 1.30;
  const archR = 0.42;

  // Ultra-lean exterior silhouette for LOD >= 1 (1 body + 1 darkTrim + 2 lights = 4 body draw calls)
  if (lodTier >= 1) {
    const shape = new THREE.Shape();
    shape.moveTo(frontZ + 0.06, 0.25);
    shape.lineTo(rearZ - 0.06, 0.26);
    shape.lineTo(rearZ, 0.56);
    shape.lineTo(rearZ - 0.1, 0.87);
    shape.lineTo(1.32, 0.90);
    shape.lineTo(0.68, 1.38);
    shape.lineTo(-0.48, 1.36);
    shape.lineTo(-1.08, 0.85);
    shape.lineTo(frontZ + 0.14, 0.68);
    shape.lineTo(frontZ, 0.52);
    shape.closePath();

    const bodyRaw = new THREE.ExtrudeGeometry(shape, {
      depth: halfW * 1.88,
      bevelEnabled: false,
      curveSegments: 4
    });
    bodyRaw.translate(0, 0, -halfW * 0.94);
    bodyRaw.rotateY(-Math.PI / 2);

    const bodyParts: THREE.BufferGeometry[] = [bodyRaw];
    if (isCruiser) {
      bodyParts.push(box(0.56, 0.14, 0.2, [0, 1.45, 0.08]));
    }

    const darkParts: THREE.BufferGeometry[] = [
      box(halfW * 1.92, 0.16, 0.12, [0, 0.30, frontZ - 0.02]),
      box(halfW * 1.92, 0.16, 0.12, [0, 0.32, rearZ + 0.02]),
      box(0.84, 0.22, 0.05, [0, 0.54, frontZ - 0.01]),
      box((halfW - 0.18) * 2, 0.03, 0.76, [0, 1.12, -0.79], [0.76, 0, 0]),
      box((halfW - 0.18) * 2, 0.03, 0.78, [0, 1.13, 1.01], [-0.72, 0, 0]),
      box(halfW * 1.9, 0.38, 1.5, [0, 1.12, 0.1])
    ];

    // At LOD 2, merge all 4 low-poly wheels directly into darkTrim (3 draw calls total)
    if (lodTier === 2) {
      const wx = isCruiser ? 0.90 : 0.86;
      const ww = isCruiser ? 0.24 : 0.23;
      darkParts.push(
        cyl(0.35, 0.35, ww, 8, [-wx, 0.35, wheelZFront], [0, 0, Math.PI / 2]),
        cyl(0.35, 0.35, ww, 8, [wx, 0.35, wheelZFront], [0, 0, Math.PI / 2]),
        cyl(0.35, 0.35, ww, 8, [-wx, 0.35, wheelZRear], [0, 0, Math.PI / 2]),
        cyl(0.35, 0.35, ww, 8, [wx, 0.35, wheelZRear], [0, 0, Math.PI / 2])
      );
    }

    const headParts = [
      box(0.3, 0.11, 0.05, [-0.64, 0.58, frontZ - 0.02]),
      box(0.3, 0.11, 0.05, [0.64, 0.58, frontZ - 0.02])
    ];
    const tailParts = [
      box(0.34, 0.13, 0.05, [-0.64, 0.65, rearZ + 0.02]),
      box(0.34, 0.13, 0.05, [0.64, 0.65, rearZ + 0.02])
    ];

    const combinedLights =
      lodTier === 2
        ? mergeColoredParts([
            ...headParts.map((g) => addVertexColor(g, '#fef08a')),
            ...tailParts.map((g) => addVertexColor(g, '#ef4444'))
          ])
        : null;

    return {
      body: mergeParts(bodyParts),
      darkTrim: mergeParts(darkParts),
      chrome: null,
      glass: null,
      accent: null,
      plates: null,
      signBoard: null,
      headlights: lodTier === 2 ? null : mergeParts(headParts),
      taillights: lodTier === 2 ? null : mergeParts(tailParts),
      combinedLights,
      reverseLights: null,
      leftIndicators: null,
      rightIndicators: null
    };
  }

  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // 1. Lower sculpted tub with wheel-arch cutouts (in side profile X=Z, Y=Y)
  const tubShape = new THREE.Shape();
  tubShape.moveTo(frontZ + 0.08, 0.24);
  tubShape.lineTo(wheelZFront - archR, 0.24);
  tubShape.absarc(wheelZFront, 0.35, archR, Math.PI * 1.08, -0.08, true);
  tubShape.lineTo(wheelZRear - archR, 0.24);
  tubShape.absarc(wheelZRear, 0.35, archR, Math.PI * 1.08, -0.08, true);
  tubShape.lineTo(rearZ - 0.08, 0.25);
  tubShape.lineTo(rearZ, 0.56);
  tubShape.lineTo(rearZ - 0.1, 0.87); // Trunk deck
  tubShape.lineTo(1.36, 0.90);
  tubShape.lineTo(-1.08, 0.85); // Beltline & sloped hood
  tubShape.lineTo(frontZ + 0.14, 0.68);
  tubShape.lineTo(frontZ, 0.52);
  tubShape.closePath();

  const tubGeo = new THREE.ExtrudeGeometry(tubShape, {
    depth: halfW * 2 - 0.1,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: lodTier === 2 ? 1 : 2,
    curveSegments: lodTier === 2 ? 8 : 14
  });
  tubGeo.translate(0, 0, -(halfW - 0.05));
  tubGeo.rotateY(-Math.PI / 2);
  bodyParts.push(tubGeo);

  // Sculpted hood power-dome & twin longitudinal creases
  bodyParts.push(box(0.86, 0.055, 0.92, [0, 0.81, -1.48], [0.13, 0, 0]));
  bodyParts.push(box(0.08, 0.045, 0.94, [-0.34, 0.82, -1.48], [0.13, -0.05, 0]));
  bodyParts.push(box(0.08, 0.045, 0.94, [0.34, 0.82, -1.48], [0.13, 0.05, 0]));

  // Flared wheel arch eyebrows
  for (const wz of [wheelZFront, wheelZRear]) {
    bodyParts.push(place(buildWheelArch(0.46, 0.39, 0.09, lodTier === 2 ? 8 : 12), [-halfW - 0.01, 0.35, wz]));
    bodyParts.push(place(buildWheelArch(0.46, 0.39, 0.09, lodTier === 2 ? 8 : 12), [halfW + 0.01, 0.35, wz]));
    // Inner dark wheel-well liner
    darkParts.push(cyl(0.39, 0.39, halfW * 1.84, 12, [0, 0.35, wz], [0, 0, Math.PI / 2]));
  }

  // Open greenhouse: Roof crown + A/B/C pillars (keeps cabin hollow & windshield clear)
  const roofW = (halfW - 0.14) * 2;
  bodyParts.push(box(roofW, 0.07, 1.16, [0, 1.36, 0.12]));
  for (const sx of [-1, 1]) {
    const px = sx * (halfW - 0.16);
    // A-pillar
    bodyParts.push(box(0.075, 0.72, 0.085, [px, 1.10, -0.78], [0.76, 0, sx * -0.1]));
    // C-pillar
    bodyParts.push(box(0.08, 0.74, 0.13, [px, 1.12, 1.02], [-0.72, 0, sx * -0.09]));
    // Roof side rails
    bodyParts.push(box(0.07, 0.06, 1.18, [px, 1.35, 0.12]));
    // Side mirror housing & dark stalk (LOD 0 only)
    if (lodTier === 0) {
      bodyParts.push(box(0.14, 0.09, 0.12, [sx * (halfW + 0.09), 0.94, -0.66]));
      darkParts.push(box(0.08, 0.04, 0.05, [sx * (halfW + 0.01), 0.92, -0.66]));
    }
    // Black B-pillar & window sill
    darkParts.push(box(0.055, 0.44, 0.1, [px + sx * 0.01, 1.12, 0.1]));
    darkParts.push(box(0.04, 0.04, 1.9, [px + sx * 0.02, 0.89, 0.12]));
  }

  // Cruiser yellow waist stripe & roof taxi sign housing
  if (isCruiser) {
    accentParts.push(box(halfW * 2 + 0.02, 0.095, 3.35, [0, 0.62, 0.02]));
    // Roof taxi sign base cap
    accentParts.push(box(0.58, 0.15, 0.2, [0, 1.47, 0.08]));
  }

  // 2. Front & Rear Bumpers, Recessed Grille + Slats, Rear Diffuser
  darkParts.push(box(halfW * 1.94, 0.17, 0.14, [0, 0.30, frontZ - 0.02]));
  darkParts.push(box(halfW * 1.94, 0.17, 0.14, [0, 0.32, rearZ + 0.02]));
  // Lower front air dam
  darkParts.push(box(halfW * 1.78, 0.06, 0.08, [0, 0.21, frontZ - 0.05]));
  // Recessed dark grille cavity + horizontal slats
  darkParts.push(box(0.84, 0.22, 0.06, [0, 0.54, frontZ - 0.01]));
  for (const gy of [0.48, 0.54, 0.60]) {
    darkParts.push(box(0.78, 0.022, 0.075, [0, gy, frontZ - 0.02]));
  }
  // Rear diffuser + vertical fins
  darkParts.push(box(1.16, 0.11, 0.1, [0, 0.24, rearZ + 0.05]));
  if (lodTier < 2) {
    for (const fx of [-0.36, -0.12, 0.12, 0.36]) {
      darkParts.push(box(0.025, 0.11, 0.12, [fx, 0.24, rearZ + 0.06]));
    }
  }

  // 3. Interior Dashboard, Steering Wheel (Indian RHD) & Seats (LOD 0)
  if (lodTier === 0) {
    // Cabin floor & center console
    darkParts.push(box(halfW * 1.6, 0.06, 1.9, [0, 0.36, 0.12]));
    darkParts.push(box(0.2, 0.24, 1.4, [0, 0.52, -0.08]));
    // Dashboard cowl & instrument binnacle
    darkParts.push(box(halfW * 1.62, 0.24, 0.34, [0, 0.74, -0.82]));
    darkParts.push(box(0.36, 0.08, 0.18, [0.34, 0.88, -0.8]));
    // Steering column + wheel (RHD right side)
    darkParts.push(cyl(0.025, 0.025, 0.26, 8, [0.34, 0.82, -0.68], [1.1, 0, 0]));
    darkParts.push(place(new THREE.TorusGeometry(0.14, 0.022, 6, 14), [0.34, 0.88, -0.58], [0.42, 0, 0]));
    // Front bucket seats + headrests
    for (const sx of [-0.36, 0.36]) {
      darkParts.push(box(0.4, 0.1, 0.44, [sx, 0.5, -0.12]));
      darkParts.push(box(0.38, 0.46, 0.1, [sx, 0.76, 0.08], [-0.18, 0, 0]));
      darkParts.push(box(0.18, 0.14, 0.08, [sx, 1.04, 0.13]));
    }
    // Rear bench seat
    darkParts.push(box(1.32, 0.12, 0.44, [0, 0.52, 0.72]));
    darkParts.push(box(1.3, 0.44, 0.1, [0, 0.78, 0.92], [-0.16, 0, 0]));
  }

  // 4. Chrome Surround, Headlight Bezels, Exhaust Pipe & Door Handles (LOD 0 only)
  if (lodTier === 0) {
    // Grille chrome surround
    chromeParts.push(box(0.88, 0.026, 0.075, [0, 0.65, frontZ - 0.02]));
    chromeParts.push(box(0.88, 0.026, 0.075, [0, 0.43, frontZ - 0.02]));
    chromeParts.push(box(0.03, 0.24, 0.075, [-0.43, 0.54, frontZ - 0.02]));
    chromeParts.push(box(0.03, 0.24, 0.075, [0.43, 0.54, frontZ - 0.02]));
    // Headlight bezels
    for (const hx of [-0.66, 0.66]) {
      chromeParts.push(box(0.36, 0.16, 0.05, [hx, 0.58, frontZ - 0.01]));
    }
    // Chrome exhaust tip(s)
    chromeParts.push(cyl(0.042, 0.042, 0.16, 10, [0.46, 0.23, rearZ + 0.08], [Math.PI / 2, 0, 0]));
    if (isCruiser) {
      chromeParts.push(cyl(0.042, 0.042, 0.16, 10, [-0.46, 0.23, rearZ + 0.08], [Math.PI / 2, 0, 0]));
    }
    // Door handles
    for (const sx of [-1, 1]) {
      for (const dz of [-0.26, 0.52]) {
        chromeParts.push(box(0.035, 0.03, 0.14, [sx * (halfW - 0.01), 0.78, dz]));
      }
    }
  }

  // 5. Transparent Tinted Glass (LOD 0/1) or opaque dark window silhouette (LOD 2)
  const glassW = (halfW - 0.18) * 2;
  const targetGlassArr = lodTier === 2 ? darkParts : glassParts;
  targetGlassArr.push(box(glassW, 0.03, 0.78, [0, 1.11, -0.78], [0.76, 0, 0]));
  targetGlassArr.push(box(glassW, 0.03, 0.8, [0, 1.12, 1.02], [-0.72, 0, 0]));
  for (const sx of [-1, 1]) {
    targetGlassArr.push(box(0.025, 0.42, 1.56, [sx * (halfW - 0.16), 1.11, 0.12]));
  }

  // 6. License Plates (front & rear) + Cruiser Roof Sign faces (LOD 0 only)
  const plates =
    lodTier === 0
      ? mergeParts([
          place(new THREE.PlaneGeometry(0.42, 0.11), [0, 0.34, frontZ - 0.095], [0, Math.PI, 0]),
          place(new THREE.PlaneGeometry(0.42, 0.11), [0, 0.56, rearZ + 0.055])
        ])
      : null;

  const signBoard =
    isCruiser && lodTier === 0
      ? mergeParts([
          place(new THREE.PlaneGeometry(0.54, 0.13), [0, 1.47, -0.022], [0, Math.PI, 0]),
          place(new THREE.PlaneGeometry(0.54, 0.13), [0, 1.47, 0.182])
        ])
      : null;

  // 7. Lights
  const headlights = mergeParts([
    box(0.14, 0.1, 0.06, [-0.72, 0.58, frontZ - 0.02]),
    box(0.12, 0.09, 0.06, [-0.57, 0.58, frontZ - 0.02]),
    box(0.14, 0.1, 0.06, [0.72, 0.58, frontZ - 0.02]),
    box(0.12, 0.09, 0.06, [0.57, 0.58, frontZ - 0.02])
  ]);
  const taillights = mergeParts([
    box(0.36, 0.13, 0.06, [-0.64, 0.65, rearZ + 0.02]),
    box(0.36, 0.13, 0.06, [0.64, 0.65, rearZ + 0.02])
  ]);
  const reverseLights =
    lodTier === 0
      ? mergeParts([
          box(0.14, 0.08, 0.06, [-0.38, 0.65, rearZ + 0.025]),
          box(0.14, 0.08, 0.06, [0.38, 0.65, rearZ + 0.025])
        ])
      : null;
  const leftIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.1, 0.1, 0.06, [-0.84, 0.57, frontZ - 0.02]),
          box(0.1, 0.11, 0.06, [-0.84, 0.65, rearZ + 0.02])
        ])
      : null;
  const rightIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.1, 0.1, 0.06, [0.84, 0.57, frontZ - 0.02]),
          box(0.1, 0.11, 0.06, [0.84, 0.65, rearZ + 0.02])
        ])
      : null;

  return {
    body: mergeParts(bodyParts),
    darkTrim: mergeParts(darkParts),
    chrome: chromeParts.length > 0 ? mergeParts(chromeParts) : null,
    glass: glassParts.length > 0 ? mergeParts(glassParts) : null,
    accent: accentParts.length > 0 ? mergeParts(accentParts) : null,
    plates,
    signBoard,
    headlights,
    taillights,
    combinedLights: null,
    reverseLights,
    leftIndicators,
    rightIndicators
  };
}

function buildAutoGeometries(lodTier: 0 | 1 | 2): VehicleGeoBundle {
  // Ultra-lean exterior silhouette for LOD >= 1 (1 body + 1 accent canopy + 1 darkTrim + 2 lights = 5 body draw calls)
  if (lodTier >= 1) {
    const cowlShape = new THREE.Shape();
    cowlShape.moveTo(-0.56, 0.34);
    cowlShape.lineTo(-0.28, 1.12);
    cowlShape.lineTo(0.28, 1.12);
    cowlShape.lineTo(0.56, 0.34);
    cowlShape.closePath();
    const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
      depth: 0.62,
      bevelEnabled: false
    });
    cowlGeo.rotateX(-Math.PI / 2);
    cowlGeo.translate(0, 0.32, 0);

    const roofArchShape = new THREE.Shape();
    roofArchShape.moveTo(-0.58, 1.42);
    roofArchShape.quadraticCurveTo(-0.54, 1.66, 0, 1.68);
    roofArchShape.quadraticCurveTo(0.54, 1.66, 0.58, 1.42);
    roofArchShape.lineTo(0.52, 1.42);
    roofArchShape.quadraticCurveTo(0.48, 1.60, 0, 1.62);
    roofArchShape.quadraticCurveTo(-0.48, 1.60, -0.52, 1.42);
    roofArchShape.closePath();
    const roofCapGeo = new THREE.ExtrudeGeometry(roofArchShape, {
      depth: 1.72,
      bevelEnabled: false,
      curveSegments: 5
    });
    roofCapGeo.translate(0, 0, -0.63);

    const autoDarkParts: THREE.BufferGeometry[] = [
      box(1.16, 0.11, 0.08, [0, 0.32, 1.13]),
      box(0.94, 0.46, 0.04, [0, 1.24, -0.68], [-0.34, 0, 0]),
      box(1.02, 0.42, 0.4, [0, 0.72, 0.74])
    ];
    if (lodTier === 2) {
      autoDarkParts.push(
        cyl(0.28, 0.28, 0.16, 8, [0, 0.28, -0.88], [0, 0, Math.PI / 2]),
        cyl(0.28, 0.28, 0.16, 8, [-0.61, 0.28, 0.76], [0, 0, Math.PI / 2]),
        cyl(0.28, 0.28, 0.16, 8, [0.61, 0.28, 0.76], [0, 0, Math.PI / 2])
      );
    }
    const autoHeadParts = [
      cyl(0.105, 0.105, 0.06, 8, [0, 0.74, -1.13], [Math.PI / 2, 0, 0])
    ];
    const autoTailParts = [
      box(0.18, 0.12, 0.05, [-0.44, 0.62, 1.13]),
      box(0.18, 0.12, 0.05, [0.44, 0.62, 1.13])
    ];
    const combinedLights =
      lodTier === 2
        ? mergeColoredParts([
            ...autoHeadParts.map((g) => addVertexColor(g, '#fef08a')),
            ...autoTailParts.map((g) => addVertexColor(g, '#ef4444'))
          ])
        : null;

    return {
      body: mergeParts([
        cowlGeo,
        box(1.18, 0.56, 1.48, [0, 0.58, 0.38])
      ]),
      darkTrim: mergeParts(autoDarkParts),
      chrome: null,
      glass: null,
      accent: mergeParts([
        roofCapGeo,
        box(1.16, 0.42, 0.06, [0, 1.24, 1.07]),
        box(0.32, 0.11, 0.42, [0, 0.49, -0.90], [-0.36, 0, 0])
      ]),
      plates: null,
      signBoard: null,
      headlights: lodTier === 2 ? null : mergeParts(autoHeadParts),
      taillights: lodTier === 2 ? null : mergeParts(autoTailParts),
      combinedLights,
      reverseLights: null,
      leftIndicators: null,
      rightIndicators: null
    };
  }

  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // 1. Tapered Indian 3-wheeler cowl (plan view extruded vertically)
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.56, 0.34);
  cowlShape.lineTo(-0.28, 1.12); // Tapered front nose (-Z after rotateX)
  cowlShape.lineTo(0.28, 1.12);
  cowlShape.lineTo(0.56, 0.34);
  cowlShape.closePath();
  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2
  });
  cowlGeo.rotateX(-Math.PI / 2);
  cowlGeo.translate(0, 0.32, 0);
  bodyParts.push(cowlGeo);

  // Lower apron & passenger tub floor/sills + rear engine compartment
  bodyParts.push(box(1.18, 0.22, 1.48, [0, 0.4, 0.38]));
  // Rear curved side quarters with wheel-arch cutouts
  const rearSideShape = new THREE.Shape();
  rearSideShape.moveTo(-0.08, 0.30);
  rearSideShape.lineTo(0.42, 0.30);
  rearSideShape.absarc(0.76, 0.28, 0.33, Math.PI, 0, true);
  rearSideShape.lineTo(1.14, 0.30);
  rearSideShape.lineTo(1.12, 0.94);
  rearSideShape.lineTo(0.32, 0.92);
  rearSideShape.lineTo(-0.08, 0.62);
  rearSideShape.closePath();
  for (const sx of [-1, 1]) {
    const sideGeo = new THREE.ExtrudeGeometry(rearSideShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1
    });
    sideGeo.translate(0, 0, -0.035);
    sideGeo.rotateY(-Math.PI / 2);
    sideGeo.translate(sx * 0.57, 0, 0);
    bodyParts.push(sideGeo);
  }
  // Rear engine panel & back wall
  bodyParts.push(box(1.14, 0.62, 0.14, [0, 0.62, 1.06]));

  // 2. Yellow CNG trim, front mudguard & sculpted folded canvas canopy
  accentParts.push(box(0.34, 0.12, 0.44, [0, 0.49, -0.90], [-0.36, 0, 0])); // Front mudguard
  accentParts.push(box(1.22, 0.09, 1.24, [0, 0.72, 0.48])); // CNG yellow waist trim

  // Arched folded canvas canopy roof with rib folds
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-0.62, 0.96);
  canopyShape.lineTo(-0.62, 1.46);
  canopyShape.quadraticCurveTo(-0.58, 1.66, 0, 1.68);
  canopyShape.quadraticCurveTo(0.58, 1.66, 0.62, 1.46);
  canopyShape.lineTo(0.62, 0.96);
  canopyShape.lineTo(0.56, 0.96);
  canopyShape.lineTo(0.56, 1.44);
  canopyShape.quadraticCurveTo(0.52, 1.60, 0, 1.62);
  canopyShape.quadraticCurveTo(-0.52, 1.60, -0.56, 1.44);
  canopyShape.lineTo(-0.56, 0.96);
  canopyShape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 1.72,
    bevelEnabled: false,
    curveSegments: lodTier === 2 ? 6 : 10
  });
  // Extruded along +Z; canopy spans z in [-0.62, 1.10], sides only at rear & roof across top
  canopyGeo.translate(0, 0, -0.62);
  accentParts.push(canopyGeo);

  // Trim out side skirt below roof so sides remain open: add upper roof rib ridges & rolled rear flap
  for (const rz of [-0.46, 0.02, 0.52, 0.98]) {
    accentParts.push(box(1.18, 0.035, 0.07, [0, 1.66, rz]));
  }
  accentParts.push(box(1.18, 0.42, 0.06, [0, 1.24, 1.08])); // Rear canvas back curtain

  // Wait: the canopyShape side legs above reach y=0.96 along the whole length; replace with roof-only cap + rear curtain!
  // Remove that full-length canopyGeo and use roof arch cap so passenger sides stay genuinely open!
  accentParts.splice(2, 1);
  const roofArchShape = new THREE.Shape();
  roofArchShape.moveTo(-0.60, 1.42);
  roofArchShape.quadraticCurveTo(-0.56, 1.67, 0, 1.69);
  roofArchShape.quadraticCurveTo(0.56, 1.67, 0.60, 1.42);
  roofArchShape.lineTo(0.55, 1.42);
  roofArchShape.quadraticCurveTo(0.51, 1.61, 0, 1.63);
  roofArchShape.quadraticCurveTo(-0.51, 1.61, -0.55, 1.42);
  roofArchShape.closePath();
  const roofCapGeo = new THREE.ExtrudeGeometry(roofArchShape, {
    depth: 1.74,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: lodTier === 2 ? 6 : 12
  });
  roofCapGeo.translate(0, 0, -0.64);
  accentParts.push(roofCapGeo);

  // 3. Dark Trim: Fork, Handlebars, Instrument Pod, Canopy Side Bows, Seats, Rear Louvers
  // Front fork + stem
  darkParts.push(cyl(0.024, 0.024, 0.64, 8, [-0.09, 0.56, -0.84], [-0.14, 0, 0]));
  darkParts.push(cyl(0.024, 0.024, 0.64, 8, [0.09, 0.56, -0.84], [-0.14, 0, 0]));
  // Handlebars + grips + fare meter / instrument pod
  darkParts.push(cyl(0.022, 0.022, 0.58, 8, [0, 0.99, -0.62], [0, 0, Math.PI / 2]));
  darkParts.push(box(0.16, 0.09, 0.11, [0, 1.01, -0.68], [-0.35, 0, 0]));
  // Canopy side support bows
  for (const sx of [-0.56, 0.56]) {
    darkParts.push(cyl(0.02, 0.02, 0.58, 6, [sx, 1.18, -0.56], [-0.24, 0, 0]));
    darkParts.push(cyl(0.02, 0.02, 0.58, 6, [sx, 1.18, 0.24]));
    darkParts.push(cyl(0.02, 0.02, 0.58, 6, [sx, 1.18, 1.00]));
  }
  // Driver solo seat & rear passenger bench + floor mat
  darkParts.push(box(1.06, 0.04, 1.38, [0, 0.34, 0.36]));
  darkParts.push(box(0.36, 0.1, 0.34, [0, 0.64, -0.18]));
  darkParts.push(box(1.04, 0.12, 0.42, [0, 0.64, 0.72]));
  darkParts.push(box(1.04, 0.34, 0.09, [0, 0.84, 0.94], [-0.12, 0, 0]));
  // Rear bumper & engine louver grille slats
  darkParts.push(box(1.22, 0.11, 0.09, [0, 0.32, 1.14]));
  for (const ly of [0.46, 0.52, 0.58, 0.64]) {
    darkParts.push(box(0.54, 0.022, 0.04, [0, ly, 1.14]));
  }

  // 4. Chrome: Headlight Bezel, Exhaust, Mirrors (LOD 0 only)
  if (lodTier === 0) {
    chromeParts.push(
      place(new THREE.TorusGeometry(0.125, 0.022, 6, 14), [0, 0.74, -1.155])
    );
    chromeParts.push(cyl(0.032, 0.032, 0.34, 8, [0.36, 0.22, 0.98], [Math.PI / 2, 0, 0]));
    for (const sx of [-0.32, 0.32]) {
      chromeParts.push(cyl(0.012, 0.012, 0.16, 6, [sx, 1.07, -0.64]));
      chromeParts.push(box(0.09, 0.06, 0.025, [sx, 1.15, -0.64]));
    }
  }

  // 5. Transparent Raked Front Windshield (LOD 0/1) or dark silhouette (LOD 2)
  const autoWindshieldTarget = lodTier === 2 ? darkParts : glassParts;
  autoWindshieldTarget.push(box(0.96, 0.48, 0.035, [0, 1.24, -0.68], [-0.34, 0, 0]));

  // 6. DL 1R Yellow-Black License Plates (LOD 0 only)
  const plates =
    lodTier === 0
      ? mergeParts([
          place(new THREE.PlaneGeometry(0.32, 0.085), [0, 0.52, -1.165], [0, Math.PI, 0]),
          place(new THREE.PlaneGeometry(0.34, 0.09), [0, 0.78, 1.155])
        ])
      : null;

  // 7. Lights
  const headlights = mergeParts([
    cyl(0.105, 0.105, 0.07, lodTier === 2 ? 8 : 14, [0, 0.74, -1.14], [Math.PI / 2, 0, 0])
  ]);
  const taillights = mergeParts([
    box(0.18, 0.12, 0.05, [-0.44, 0.62, 1.14]),
    box(0.18, 0.12, 0.05, [0.44, 0.62, 1.14])
  ]);
  const reverseLights =
    lodTier === 0 ? mergeParts([box(0.14, 0.08, 0.05, [0, 0.42, 1.145])]) : null;
  const leftIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.09, 0.08, 0.05, [-0.36, 0.68, -1.04]),
          box(0.09, 0.1, 0.05, [-0.56, 0.62, 1.14])
        ])
      : null;
  const rightIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.09, 0.08, 0.05, [0.36, 0.68, -1.04]),
          box(0.09, 0.1, 0.05, [0.56, 0.62, 1.14])
        ])
      : null;

  return {
    body: mergeParts(bodyParts),
    darkTrim: mergeParts(darkParts),
    chrome: chromeParts.length > 0 ? mergeParts(chromeParts) : null,
    glass: glassParts.length > 0 ? mergeParts(glassParts) : null,
    accent: mergeParts(accentParts),
    plates,
    signBoard: null,
    headlights,
    taillights,
    combinedLights: null,
    reverseLights,
    leftIndicators,
    rightIndicators
  };
}

function buildBusGeometries(lodTier: 0 | 1 | 2): VehicleGeoBundle {
  // Ultra-lean exterior silhouette for LOD >= 1 (1 body + 1 darkTrim + 2 lights = 4 body draw calls)
  if (lodTier >= 1) {
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-3.76, 0.36);
    bodyShape.lineTo(-3.82, 1.28);
    bodyShape.lineTo(-3.72, 2.75);
    bodyShape.lineTo(-3.45, 2.92);
    bodyShape.lineTo(3.65, 2.92);
    bodyShape.lineTo(3.8, 2.72);
    bodyShape.lineTo(3.82, 0.42);
    bodyShape.lineTo(3.68, 0.36);
    bodyShape.closePath();

    const busRaw = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 2.38,
      bevelEnabled: false,
      curveSegments: 4
    });
    busRaw.translate(0, 0, -1.19);
    busRaw.rotateY(-Math.PI / 2);

    const busDarkParts: THREE.BufferGeometry[] = [
      box(2.44, 0.22, 0.14, [0, 0.44, -3.84]),
      box(2.44, 0.22, 0.14, [0, 0.44, 3.83]),
      box(1.16, 0.28, 0.06, [0, 0.86, -3.82]),
      box(2.18, 1.16, 0.05, [0, 1.88, -3.77], [-0.08, 0, 0]),
      box(2.42, 1.1, 6.72, [0, 1.98, -0.24])
    ];
    if (lodTier === 2) {
      busDarkParts.push(
        cyl(0.45, 0.45, 0.28, 8, [-1.14, 0.45, -2.35], [0, 0, Math.PI / 2]),
        cyl(0.45, 0.45, 0.28, 8, [1.14, 0.45, -2.35], [0, 0, Math.PI / 2]),
        cyl(0.45, 0.45, 0.28, 8, [-1.14, 0.45, 2.35], [0, 0, Math.PI / 2]),
        cyl(0.45, 0.45, 0.28, 8, [1.14, 0.45, 2.35], [0, 0, Math.PI / 2])
      );
    }
    const busHeadParts = [
      box(0.36, 0.17, 0.06, [-0.9, 0.82, -3.84]),
      box(0.36, 0.17, 0.06, [0.9, 0.82, -3.84])
    ];
    const busTailParts = [
      box(0.28, 0.24, 0.06, [-0.96, 0.94, 3.83]),
      box(0.28, 0.24, 0.06, [0.96, 0.94, 3.83])
    ];
    const combinedLights =
      lodTier === 2
        ? mergeColoredParts([
            ...busHeadParts.map((g) => addVertexColor(g, '#fef08a')),
            ...busTailParts.map((g) => addVertexColor(g, '#ef4444'))
          ])
        : null;

    return {
      body: mergeParts([
        busRaw,
        box(1.5, 0.24, 1.62, [0, 3.04, -1.45]),
        box(1.5, 0.24, 1.62, [0, 3.04, 1.25])
      ]),
      darkTrim: mergeParts(busDarkParts),
      chrome: null,
      glass: null,
      accent: null,
      plates: null,
      signBoard: null,
      headlights: lodTier === 2 ? null : mergeParts(busHeadParts),
      taillights: lodTier === 2 ? null : mergeParts(busTailParts),
      combinedLights,
      reverseLights: null,
      leftIndicators: null,
      rightIndicators: null
    };
  }

  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  const halfW = 1.24;
  const frontZ = -3.80;
  const rearZ = 3.80;
  const archR = 0.52;

  // 1. Sculpted lower bus hull with wheel-well cutouts & rounded aerodynamic front mask
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(frontZ + 0.12, 0.36);
  lowerShape.lineTo(-2.35 - archR, 0.36);
  lowerShape.absarc(-2.35, 0.45, archR, Math.PI * 1.05, -0.05, true);
  lowerShape.lineTo(2.35 - archR, 0.36);
  lowerShape.absarc(2.35, 0.45, archR, Math.PI * 1.05, -0.05, true);
  lowerShape.lineTo(rearZ - 0.08, 0.38);
  lowerShape.lineTo(rearZ, 1.38);
  lowerShape.lineTo(frontZ + 0.06, 1.34);
  lowerShape.quadraticCurveTo(frontZ - 0.05, 0.85, frontZ + 0.12, 0.36);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: halfW * 2 - 0.1,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: lodTier === 2 ? 8 : 14
  });
  lowerGeo.translate(0, 0, -(halfW - 0.05));
  lowerGeo.rotateY(-Math.PI / 2);
  bodyParts.push(lowerGeo);

  // Aerodynamic upper roof cap & curved front brow above destination board
  bodyParts.push(box(halfW * 1.92, 0.34, 7.25, [0, 2.76, 0.15]));
  bodyParts.push(box(halfW * 1.88, 0.44, 0.44, [0, 2.68, -3.56], [-0.14, 0, 0]));
  // Rear upper engine shroud & corner pillars
  bodyParts.push(box(halfW * 1.92, 1.36, 0.24, [0, 2.02, 3.68]));

  // Side window pillars framing open panoramic windows + wheel arch flares
  for (const sx of [-1, 1]) {
    for (const pz of [-3.64, -2.52, -1.4, -0.28, 0.84, 1.96, 3.08]) {
      bodyParts.push(box(0.11, 1.32, 0.18, [sx * (halfW - 0.05), 1.98, pz]));
    }
    // Front A-pillars
    bodyParts.push(box(0.14, 1.34, 0.18, [sx * (halfW - 0.08), 1.96, -3.72], [-0.08, 0, 0]));
    // Flared wheel arches
    for (const wz of [-2.35, 2.35]) {
      bodyParts.push(place(buildWheelArch(0.56, 0.48, 0.11, lodTier === 2 ? 8 : 12), [sx * (halfW + 0.01), 0.45, wz]));
      darkParts.push(cyl(0.49, 0.49, halfW * 1.86, 12, [0, 0.45, wz], [0, 0, Math.PI / 2]));
    }
  }

  // 2. White-silver lower skirt trim & twin rooftop AC pods
  for (const sx of [-1, 1]) {
    accentParts.push(box(0.06, 0.2, 1.28, [sx * (halfW + 0.01), 0.48, -3.38]));
    accentParts.push(box(0.06, 0.2, 3.45, [sx * (halfW + 0.01), 0.48, 0]));
    accentParts.push(box(0.06, 0.2, 0.88, [sx * (halfW + 0.01), 0.48, 3.36]));
  }
  // Twin aerodynamic rooftop AC pods
  for (const acZ of [-1.45, 1.25]) {
    accentParts.push(box(1.52, 0.22, 1.65, [0, 3.04, acZ]));
    accentParts.push(box(1.36, 0.08, 1.35, [0, 3.16, acZ]));
    darkParts.push(box(1.1, 0.03, 0.9, [0, 3.20, acZ]));
  }

  // 3. Dark Trim: Bumpers, Front Grille, Rear Engine Vents, Side Mirrors on Tubular Stalks, Interior Seats
  darkParts.push(box(2.44, 0.24, 0.16, [0, 0.44, -3.84]));
  darkParts.push(box(2.44, 0.24, 0.16, [0, 0.44, 3.83]));
  // Front radiator grille + slats
  darkParts.push(box(1.16, 0.3, 0.08, [0, 0.86, -3.82]));
  for (const gy of [0.78, 0.86, 0.94]) {
    darkParts.push(box(1.1, 0.024, 0.1, [0, gy, -3.83]));
  }
  // Destination board frame
  darkParts.push(box(1.78, 0.34, 0.1, [0, 2.66, -3.76]));
  // Rear engine vent louvers
  for (const vx of [-0.55, 0.55]) {
    for (let k = 0; k < 5; k++) {
      darkParts.push(box(0.75, 0.03, 0.05, [vx, 0.72 + k * 0.11, 3.82]));
    }
  }
  // Dual side mirrors on tubular stalks (LOD 0 only)
  if (lodTier === 0) {
    for (const sx of [-1, 1]) {
      darkParts.push(cyl(0.018, 0.018, 0.26, 6, [sx * 1.24, 2.22, -3.78], [0.4, 0, sx * 0.5]));
      darkParts.push(cyl(0.018, 0.018, 0.26, 6, [sx * 1.24, 1.92, -3.78], [0.4, 0, sx * 0.5]));
      darkParts.push(box(0.14, 0.32, 0.16, [sx * 1.32, 2.08, -3.84]));
    }
  }

  // Interior floor, driver cockpit, & passenger seat rows (visible through panoramic glass at LOD 0)
  if (lodTier === 0) {
    darkParts.push(box(2.26, 0.08, 7.1, [0, 0.62, 0]));
    // Driver dashboard + steering wheel
    darkParts.push(box(1.0, 0.42, 0.45, [0.55, 1.15, -3.38]));
    darkParts.push(place(new THREE.TorusGeometry(0.18, 0.025, 6, 12), [0.58, 1.44, -3.14], [0.5, 0, 0]));
    // 6 rows of passenger seats
    for (let row = 0; row < 6; row++) {
      const sz = -2.15 + row * 0.96;
      for (const sx of [-0.74, 0.74]) {
        darkParts.push(box(0.76, 0.1, 0.44, [sx, 0.98, sz]));
        darkParts.push(box(0.74, 0.5, 0.1, [sx, 1.24, sz + 0.18], [-0.12, 0, 0]));
      }
    }
  }

  // 4. Chrome: Headlight bezels + grille bar + exhaust (LOD 0 only)
  if (lodTier === 0) {
    chromeParts.push(box(1.2, 0.03, 0.1, [0, 1.02, -3.83]));
    for (const hx of [-0.9, 0.9]) {
      chromeParts.push(box(0.42, 0.22, 0.06, [hx, 0.82, -3.83]));
    }
    chromeParts.push(cyl(0.055, 0.055, 0.22, 10, [-0.88, 0.32, 3.84], [Math.PI / 2, 0, 0]));
  }

  // 5. Transparent Panoramic Windshield & Side Windows (LOD 0/1) or dark silhouette (LOD 2)
  const busGlassTarget = lodTier === 2 ? darkParts : glassParts;
  busGlassTarget.push(box(2.18, 1.16, 0.04, [0, 1.88, -3.76], [-0.08, 0, 0]));
  for (const sx of [-1, 1]) {
    busGlassTarget.push(box(0.03, 1.14, 6.72, [sx * (halfW - 0.06), 1.98, -0.28]));
  }

  // 6. DL 1P Plates & Illuminated Route 620 Destination Board (LOD 0 only)
  const plates =
    lodTier === 0
      ? mergeParts([
          place(new THREE.PlaneGeometry(0.48, 0.12), [0, 0.44, -3.926], [0, Math.PI, 0]),
          place(new THREE.PlaneGeometry(0.48, 0.12), [0, 0.68, 3.875])
        ])
      : null;
  const signBoard =
    lodTier === 0
      ? mergeParts([
          place(new THREE.PlaneGeometry(1.7, 0.28), [0, 2.66, -3.815], [0, Math.PI, 0])
        ])
      : null;

  // 7. Lights
  const headlights = mergeParts([
    box(0.36, 0.17, 0.06, [-0.9, 0.82, -3.84]),
    box(0.36, 0.17, 0.06, [0.9, 0.82, -3.84])
  ]);
  const taillights = mergeParts([
    box(0.28, 0.24, 0.06, [-0.96, 0.94, 3.83]),
    box(0.28, 0.24, 0.06, [0.96, 0.94, 3.83])
  ]);
  const reverseLights =
    lodTier === 0
      ? mergeParts([
          box(0.18, 0.14, 0.06, [-0.64, 0.94, 3.83]),
          box(0.18, 0.14, 0.06, [0.64, 0.94, 3.83])
        ])
      : null;
  const leftIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.14, 0.15, 0.06, [-1.14, 0.82, -3.84]),
          box(0.14, 0.18, 0.06, [-1.14, 0.94, 3.83])
        ])
      : null;
  const rightIndicators =
    lodTier === 0
      ? mergeParts([
          box(0.14, 0.15, 0.06, [1.14, 0.82, -3.84]),
          box(0.14, 0.18, 0.06, [1.14, 0.94, 3.83])
        ])
      : null;

  return {
    body: mergeParts(bodyParts),
    darkTrim: mergeParts(darkParts),
    chrome: chromeParts.length > 0 ? mergeParts(chromeParts) : null,
    glass: glassParts.length > 0 ? mergeParts(glassParts) : null,
    accent: mergeParts(accentParts),
    plates,
    signBoard,
    headlights,
    taillights,
    combinedLights: null,
    reverseLights,
    leftIndicators,
    rightIndicators
  };
}

// ---------------------------------------------------------------------------
// VehicleMesh Component
// ---------------------------------------------------------------------------

/**
 * Production-quality 3D vehicle models (`cruiser`, `sedan`, `auto`, `bus`) using
 * sculpted multi-part geometry merged per material group, LatheGeometry tires +
 * multi-spoke alloys, Indian DL plates & signage, and transparent cabins.
 * Forward faces -Z; ground contact is y = 0.
 */
export function VehicleMesh({
  kind,
  headlightsOn = false,
  braking = false,
  reversing = false,
  turnSignal = 0,
  indicatorBlink = false,
  paintColor,
  wheelSpinRef,
  steerAngleRef,
  lodTier = 0
}: VehicleMeshProps) {
  const leftBlinkOn = turnSignal === -1 && indicatorBlink;
  const rightBlinkOn = turnSignal === 1 && indicatorBlink;
  const tailIntensity = braking ? 3.2 : 1.15;
  const reverseIntensity = reversing ? 2.6 : 0.1;

  const resolvedPaint =
    paintColor ??
    (kind === 'cruiser'
      ? '#f1f5f9'
      : kind === 'auto'
        ? '#15803d'
        : kind === 'bus'
          ? '#dc2626'
          : '#94a3b8');

  const wheelSpec =
    kind === 'auto'
      ? { radius: 0.28, width: 0.16 }
      : kind === 'bus'
        ? { radius: 0.45, width: 0.28 }
        : kind === 'cruiser'
          ? { radius: 0.35, width: 0.24 }
          : { radius: 0.35, width: 0.23 };

  // Build merged geometries per material group
  const geos = useMemo(() => {
    if (kind === 'auto') return buildAutoGeometries(lodTier);
    if (kind === 'bus') return buildBusGeometries(lodTier);
    return buildCarGeometries(kind === 'cruiser', lodTier);
  }, [kind, lodTier]);

  const wheelGeos = useMemo(
    () => (lodTier < 2 ? buildWheelGeometries(wheelSpec.radius, wheelSpec.width, lodTier) : null),
    [wheelSpec.radius, wheelSpec.width, lodTier]
  );

  // Dispose geometries on change/unmount (critical for GarageModal WebGL context isolation)
  useEffect(() => {
    return () => {
      geos.body.dispose();
      geos.darkTrim.dispose();
      geos.chrome?.dispose();
      geos.glass?.dispose();
      geos.accent?.dispose();
      geos.plates?.dispose();
      geos.signBoard?.dispose();
      geos.headlights?.dispose();
      geos.taillights?.dispose();
      geos.combinedLights?.dispose();
      geos.reverseLights?.dispose();
      geos.leftIndicators?.dispose();
      geos.rightIndicators?.dispose();
    };
  }, [geos]);

  useEffect(() => {
    return () => {
      if (!wheelGeos) return;
      wheelGeos.tireGeo.dispose();
      wheelGeos.alloyGeo?.dispose();
    };
  }, [wheelGeos]);

  // Local context-isolated textures (only needed for LOD 0 decals & auto canopy)
  const localTextures = useMemo(() => {
    const plateText =
      kind === 'auto'
        ? 'DL 1R EF 3094'
        : kind === 'bus'
          ? 'DL 1P B 8412'
          : kind === 'cruiser'
            ? 'DL 1T CD 7210'
            : 'DL 1C AB 4829';
    const commercial = kind !== 'sedan';
    const plateTex =
      lodTier === 0
        ? createLocalCanvasTexture(getLicensePlateCanvas(plateText, commercial))
        : null;
    const signTex =
      lodTier === 0
        ? kind === 'cruiser'
          ? createLocalCanvasTexture(getTaxiRoofSignCanvas())
          : kind === 'bus'
            ? createLocalCanvasTexture(getBusRouteBoardCanvas())
            : null
        : null;
    const canopyTex =
      kind === 'auto' && lodTier === 0
        ? createLocalCanvasTexture(getAutoCanopyCanvas(), [2, 2])
        : null;
    return { plateTex, signTex, canopyTex };
  }, [kind, lodTier]);

  useEffect(() => {
    return () => {
      localTextures.plateTex?.dispose();
      localTextures.signTex?.dispose();
      localTextures.canopyTex?.dispose();
    };
  }, [localTextures]);

  // Context-isolated static materials
  const materials = useMemo(() => {
    const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88 });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.82,
      roughness: 0.24
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.68,
      metalness: 0.15
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.9,
      roughness: 0.16
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: kind === 'auto' ? '#bfdbfe' : '#1e293b',
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1,
      transparent: true,
      opacity: kind === 'auto' ? 0.34 : 0.42,
      depthWrite: false
    });
    const accentMat =
      kind === 'auto'
        ? new THREE.MeshStandardMaterial({
            color: '#facc15',
            map: localTextures.canopyTex ?? undefined,
            roughness: 0.72
          })
        : kind === 'bus'
          ? new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.42, metalness: 0.25 })
          : new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35 });
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: localTextures.plateTex ?? undefined,
      roughness: 0.45,
      metalness: 0.1
    });
    const signMat = localTextures.signTex
      ? new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: localTextures.signTex,
          emissive: '#ffffff',
          emissiveMap: localTextures.signTex,
          emissiveIntensity: kind === 'bus' ? 1.4 : 0.9,
          roughness: 0.3
        })
      : null;

    return {
      tireMat,
      alloyMat,
      darkTrimMat,
      chromeMat,
      glassMat,
      accentMat,
      plateMat,
      signMat
    };
  }, [kind, localTextures]);

  useEffect(() => {
    return () => {
      materials.tireMat.dispose();
      materials.alloyMat.dispose();
      materials.darkTrimMat.dispose();
      materials.chromeMat.dispose();
      materials.glassMat.dispose();
      materials.accentMat.dispose();
      materials.plateMat.dispose();
      materials.signMat?.dispose();
    };
  }, [materials]);

  // Wheel axle mounts per vehicle kind (strictly inside VEHICLE_SPECS[kind].halfExtents)
  const wheels: Array<{ pos: [number, number, number]; isFront: boolean }> =
    kind === 'auto'
      ? [
          { pos: [0, 0.28, -0.88], isFront: true },
          { pos: [-0.61, 0.28, 0.76], isFront: false },
          { pos: [0.61, 0.28, 0.76], isFront: false }
        ]
      : kind === 'bus'
        ? [
            { pos: [-1.14, 0.45, -2.35], isFront: true },
            { pos: [1.14, 0.45, -2.35], isFront: true },
            { pos: [-1.14, 0.45, 2.35], isFront: false },
            { pos: [1.14, 0.45, 2.35], isFront: false }
          ]
        : kind === 'cruiser'
          ? [
              { pos: [-0.90, 0.35, -1.32], isFront: true },
              { pos: [0.90, 0.35, -1.32], isFront: true },
              { pos: [-0.90, 0.35, 1.34], isFront: false },
              { pos: [0.90, 0.35, 1.34], isFront: false }
            ]
          : [
              { pos: [-0.86, 0.35, -1.28], isFront: true },
              { pos: [0.86, 0.35, -1.28], isFront: true },
              { pos: [-0.86, 0.35, 1.30], isFront: false },
              { pos: [0.86, 0.35, 1.30], isFront: false }
            ];

  return (
    <group>
      {/* 1. Painted chassis (clearcoat at LOD 0, standard PBR at LOD 1/2) */}
      <mesh geometry={geos.body} castShadow receiveShadow>
        {lodTier === 0 ? (
          <meshPhysicalMaterial
            color={resolvedPaint}
            roughness={kind === 'auto' ? 0.36 : 0.22}
            metalness={kind === 'auto' ? 0.15 : 0.38}
            clearcoat={kind === 'auto' ? 0.52 : 0.88}
            clearcoatRoughness={0.14}
          />
        ) : (
          <meshStandardMaterial
            color={resolvedPaint}
            roughness={kind === 'auto' ? 0.42 : 0.28}
            metalness={kind === 'auto' ? 0.12 : 0.32}
          />
        )}
      </mesh>

      {/* 2. Dark matte trim, bumpers, grilles, louvers & interior */}
      <mesh geometry={geos.darkTrim} material={materials.darkTrimMat} />

      {/* 3. Chrome bezels, grille frame & exhaust (LOD 0) */}
      {geos.chrome && <mesh geometry={geos.chrome} material={materials.chromeMat} />}

      {/* 4. Accent livery / canvas canopy / AC pods */}
      {geos.accent && (
        <mesh geometry={geos.accent} material={materials.accentMat} castShadow />
      )}

      {/* 5. License plates & illuminated signboards (LOD 0) */}
      {geos.plates && <mesh geometry={geos.plates} material={materials.plateMat} />}
      {geos.signBoard && materials.signMat && (
        <mesh geometry={geos.signBoard} material={materials.signMat} />
      )}

      {/* 6. Headlights & Taillights */}
      {geos.headlights && (
        <mesh geometry={geos.headlights}>
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde047"
            emissiveIntensity={headlightsOn ? 2.6 : 0.45}
          />
        </mesh>
      )}
      {geos.taillights && (
        <mesh geometry={geos.taillights}>
          <meshStandardMaterial
            color="#ef4444"
            emissive="#dc2626"
            emissiveIntensity={tailIntensity}
          />
        </mesh>
      )}
      {geos.combinedLights && (
        <mesh geometry={geos.combinedLights}>
          <meshBasicMaterial vertexColors />
        </mesh>
      )}

      {/* 7. Reverse & Turn Signal overlays (LOD 0 only) */}
      {lodTier === 0 && geos.reverseLights && (
        <mesh geometry={geos.reverseLights}>
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#e2e8f0"
            emissiveIntensity={reverseIntensity}
          />
        </mesh>
      )}
      {lodTier === 0 && geos.leftIndicators && (
        <mesh geometry={geos.leftIndicators}>
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={leftBlinkOn ? 2.8 : 0.12}
          />
        </mesh>
      )}
      {lodTier === 0 && geos.rightIndicators && (
        <mesh geometry={geos.rightIndicators}>
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#f59e0b"
            emissiveIntensity={rightBlinkOn ? 2.8 : 0.12}
          />
        </mesh>
      )}

      {/* 8. Transparent Tinted Glass (LOD 0/1) */}
      {geos.glass && <mesh geometry={geos.glass} material={materials.glassMat} />}

      {/* 9. Wheels (2 meshes at LOD 0, 1 mesh at LOD 1, merged into darkTrim at LOD 2) */}
      {wheelGeos &&
        wheels.map((w, idx) => (
          <WheelWithRim
            key={idx}
            position={w.pos}
            tireGeo={wheelGeos.tireGeo}
            alloyGeo={wheelGeos.alloyGeo}
            tireMat={materials.tireMat}
            alloyMat={materials.alloyMat}
            isFront={w.isFront}
            spinRef={wheelSpinRef}
            steerRef={steerAngleRef}
          />
        ))}
    </group>
  );
}
