import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const cache = new Map<string, PbrTextureSet | THREE.CanvasTexture>();

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, isColor: boolean) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Weathered Indian road asphalt texture with fine mineral aggregate and subtle wear.
 */
export function getAsphaltTextures(rx = 6, ry = 40): PbrTextureSet | null {
  const key = `asphalt-${rx}-${ry}`;
  if (cache.has(key)) return cache.get(key) as PbrTextureSet;

  const res = createCanvas(256);
  const bumpRes = createCanvas(256);
  if (!res || !bumpRes) return null;

  const [canvas, ctx] = res;
  const [bCanvas, bCtx] = bumpRes;
  const rand = seededRand(101);

  ctx.fillStyle = '#2f3339';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const shade = 34 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
    ctx.fillRect(x, y, 2, 2);

    const b = 95 + Math.floor(rand() * 75);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle longitudinal tire wear bands
  ctx.fillStyle = 'rgba(18, 20, 24, 0.16)';
  ctx.fillRect(54, 0, 38, 256);
  ctx.fillRect(164, 0, 38, 256);

  const set: PbrTextureSet = {
    map: configureRepeat(new THREE.CanvasTexture(canvas), rx, ry, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bCanvas), rx, ry, false)
  };
  cache.set(key, set);
  return set;
}

/**
 * Ashlar sandstone blocks (Agra red sandstone or Dholpur buff sandstone) with mortar joints.
 */
export function getSandstoneTextures(
  tone: 'red' | 'buff' | 'cream',
  rx = 4,
  ry = 4
): PbrTextureSet | null {
  const key = `sandstone-${tone}-${rx}-${ry}`;
  if (cache.has(key)) return cache.get(key) as PbrTextureSet;

  const res = createCanvas(256);
  const bumpRes = createCanvas(256);
  if (!res || !bumpRes) return null;

  const [canvas, ctx] = res;
  const [bCanvas, bCtx] = bumpRes;
  const rand = seededRand(tone === 'red' ? 202 : tone === 'buff' ? 303 : 404);

  const base =
    tone === 'red'
      ? [164, 78, 56]
      : tone === 'buff'
        ? [210, 162, 114]
        : [222, 210, 190];

  ctx.fillStyle = `rgb(${base[0]}, ${base[1]}, ${base[2]})`;
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const rowH = 256 / rows;
  const colW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const delta = Math.floor((rand() - 0.5) * 24);
      ctx.fillStyle = `rgb(${Math.min(255, Math.max(0, base[0] + delta))}, ${Math.min(
        255,
        Math.max(0, base[1] + Math.round(delta * 0.8))
      )}, ${Math.min(255, Math.max(0, base[2] + Math.round(delta * 0.6)))})`;
      ctx.fillRect(bx + 1.5, by + 1.5, colW - 3, rowH - 3);

      // Subtle horizontal bedding grain
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      ctx.fillRect(bx + 2, by + rowH * (0.3 + rand() * 0.4), colW - 4, 2);

      // Mortar groove in bump map
      bCtx.strokeStyle = '#525252';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(bx, by, colW, rowH);
    }
  }

  // Fine mineral grain
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,245,230,0.06)' : 'rgba(40,20,10,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  const set: PbrTextureSet = {
    map: configureRepeat(new THREE.CanvasTexture(canvas), rx, ry, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bCanvas), rx, ry, false)
  };
  cache.set(key, set);
  return set;
}

/**
 * Manicured Central Vista grass texture with subtle mowing stripes and organic variation.
 */
export function getGrassTextures(rx = 6, ry = 18): PbrTextureSet | null {
  const key = `grass-${rx}-${ry}`;
  if (cache.has(key)) return cache.get(key) as PbrTextureSet;

  const res = createCanvas(256);
  const bumpRes = createCanvas(256);
  if (!res || !bumpRes) return null;

  const [canvas, ctx] = res;
  const [bCanvas, bCtx] = bumpRes;
  const rand = seededRand(505);

  ctx.fillStyle = '#45733d';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle lawn mowing bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let x = 0; x < 256; x += 64) {
    ctx.fillRect(x, 0, 32, 256);
  }

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 5500; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const g = 92 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.62)}, ${g}, ${Math.floor(g * 0.52)})`;
    ctx.fillRect(x, y, 2, 3);

    const b = 90 + Math.floor(rand() * 80);
    bCtx.fillStyle = `rgb(${b},${b},${b})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  const set: PbrTextureSet = {
    map: configureRepeat(new THREE.CanvasTexture(canvas), rx, ry, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bCanvas), rx, ry, false)
  };
  cache.set(key, set);
  return set;
}

/**
 * Architectural glass curtain wall with mullions and interior office floor depth.
 */
export function getGlassFacadeTexture(rx = 3, ry = 6): THREE.CanvasTexture | null {
  const key = `glass-${rx}-${ry}`;
  if (cache.has(key)) return cache.get(key) as THREE.CanvasTexture;

  const res = createCanvas(256);
  if (!res) return null;
  const [canvas, ctx] = res;
  const rand = seededRand(606);

  ctx.fillStyle = '#1e3a52';
  ctx.fillRect(0, 0, 256, 256);

  const cols = 8;
  const rows = 4;
  const cw = 256 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rand() > 0.42;
      ctx.fillStyle = lit ? '#4f86a8' : '#25435c';
      ctx.fillRect(c * cw + 2, r * rh + 3, cw - 4, rh - 10);
      if (lit && rand() > 0.5) {
        ctx.fillStyle = 'rgba(254, 240, 180, 0.28)';
        ctx.fillRect(c * cw + 4, r * rh + 6, cw - 8, rh - 16);
      }
    }
    // Concrete floor slab band
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, (r + 1) * rh - 7, 256, 7);
  }

  const tex = configureRepeat(new THREE.CanvasTexture(canvas), rx, ry, true);
  cache.set(key, tex);
  return tex;
}

/**
 * Water ripple bump texture for Yamuna River and reflecting channels.
 */
export function getWaterBumpTexture(rx = 6, ry = 18): THREE.CanvasTexture | null {
  const key = `water-${rx}-${ry}`;
  if (cache.has(key)) return cache.get(key) as THREE.CanvasTexture;

  const res = createCanvas(256);
  if (!res) return null;
  const [canvas, ctx] = res;
  const rand = seededRand(707);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 12 + rand() * 26;
    const v = 96 + Math.floor(rand() * 72);
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctx.fillRect(x, y, w, 2);
  }

  const tex = configureRepeat(new THREE.CanvasTexture(canvas), rx, ry, false);
  cache.set(key, tex);
  return tex;
}

/**
 * Crisp green Indian highway directional gantry signboard texture.
 */
export function getRoadSignTexture(title: string, subtitle: string): THREE.CanvasTexture | null {
  const key = `sign-${title}-${subtitle}`;
  if (cache.has(key)) return cache.get(key) as THREE.CanvasTexture;

  const res = createCanvas(512);
  if (!res) return null;
  const [canvas, ctx] = res;
  canvas.height = 192;

  ctx.fillStyle = '#0f5c3a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 86);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(subtitle, 256, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/**
 * Vibrant Indian bazaar signboard texture (Chandni Chowk & Janpath Market shops).
 */
export function getMarketSignTexture(
  title: string,
  subtitle: string,
  bgColor: string
): THREE.CanvasTexture | null {
  const key = `market-sign-${title}-${subtitle}-${bgColor}`;
  if (cache.has(key)) return cache.get(key) as THREE.CanvasTexture;

  const res = createCanvas(512);
  if (!res) return null;
  const [canvas, ctx] = res;
  canvas.height = 160;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}
