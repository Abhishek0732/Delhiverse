import type { DistrictId } from '../../stores/gameStore';

export interface RoadSegmentSpec {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  orientation: 'ns' | 'ew';
  textureKind: 'long' | 'cross';
  /** Visual color on minimap & world */
  asphaltColor?: string;
}

export interface BuildingBlockSpec {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  roofColor: string;
  hasColonnade?: boolean;
}

export interface SignalSpec {
  id: string;
  pos: [number, number, number];
  axis: 'ns' | 'ew';
}

export interface GantrySignSpec {
  id: string;
  position: [number, number, number];
  rotationY?: number;
  title: string;
  subtitle: string;
}

export interface ZebraCrossingSpec {
  pos: [number, number, number];
  rotY: number;
}

export interface DistrictZoneSpec {
  id: string;
  district: DistrictId;
  center: [number, number];
  loadRadius: number;
  unloadRadius: number;
}

export const WORLD_BOUNDS = {
  minX: -205,
  maxX: 345,
  minZ: -395,
  maxZ: 215
} as const;

export const PLAYER_SPAWN = {
  x: 0,
  y: 1.5,
  z: 24,
  yaw: Math.PI
} as const;

/**
 * Clamps world XZ coordinates inside the playable Delhi NCR ground boundary.
 */
export function clampToWorldBounds(
  x: number,
  z: number,
  margin = 4
): { x: number; z: number; clamped: boolean } {
  const minX = WORLD_BOUNDS.minX + margin;
  const maxX = WORLD_BOUNDS.maxX - margin;
  const minZ = WORLD_BOUNDS.minZ + margin;
  const maxZ = WORLD_BOUNDS.maxZ - margin;
  const cx = Math.min(maxX, Math.max(minX, x));
  const cz = Math.min(maxZ, Math.max(minZ, z));
  return { x: cx, z: cz, clamped: cx !== x || cz !== z };
}

/**
 * Canonical road rectangles shared between 3D world rendering and the 2D Minimap
 * so minimap roads always align 1:1 with in-game coordinates.
 */
export const ROAD_SEGMENTS: RoadSegmentSpec[] = [
  {
    id: 'kartavya-netaji-marg',
    x: 0,
    z: -48,
    width: 24,
    length: 466,
    orientation: 'ns',
    textureKind: 'long'
  },
  {
    id: 'janpath-east-west',
    x: 28,
    z: -15,
    width: 276,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'janpath-market-west',
    x: -142,
    z: -15,
    width: 64,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'rafi-marg-mall',
    x: -24,
    z: 65,
    width: 280,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'outer-west-avenue',
    x: -99,
    z: -5,
    width: 18,
    length: 326,
    orientation: 'ns',
    textureKind: 'long'
  },
  {
    id: 'outer-east-avenue',
    x: 99,
    z: -5,
    width: 18,
    length: 326,
    orientation: 'ns',
    textureKind: 'long'
  },
  {
    id: 'north-ring',
    x: 0,
    z: -156,
    width: 216,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'south-secretariat-ring',
    x: 0,
    z: 149,
    width: 216,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'chandni-chowk-bazaar-road',
    x: -84,
    z: -256,
    width: 144,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'yamuna-bridge-deck',
    x: 196,
    z: -15,
    width: 64,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'noida-sector-18-link',
    x: 251,
    z: -15,
    width: 48,
    length: 18,
    orientation: 'ew',
    textureKind: 'cross'
  },
  {
    id: 'noida-expressway',
    x: 275,
    z: -5,
    width: 20,
    length: 326,
    orientation: 'ns',
    textureKind: 'long'
  },
  {
    id: 'noida-gip-link',
    x: 278,
    z: 65,
    width: 92,
    length: 16,
    orientation: 'ew',
    textureKind: 'cross'
  }
];

export const INDIA_GATE_ROUNDABOUT = {
  x: 0,
  z: -95,
  outerRadius: 56,
  innerGrassRadius: 37,
  innerWalkRadius: 33
} as const;

export const ZEBRA_CROSSINGS: ZebraCrossingSpec[] = [
  { pos: [0, 0.032, -26.5], rotY: 0 },
  { pos: [0, 0.032, -3.5], rotY: 0 },
  { pos: [0, 0.032, -46], rotY: 0 },
  { pos: [0, 0.032, 53.5], rotY: 0 },
  { pos: [0, 0.032, 76.5], rotY: 0 },
  { pos: [0, 0.032, 138], rotY: 0 },
  { pos: [-14, 0.032, -15], rotY: Math.PI / 2 },
  { pos: [14, 0.032, -15], rotY: Math.PI / 2 },
  { pos: [-14, 0.032, 65], rotY: Math.PI / 2 },
  { pos: [14, 0.032, 65], rotY: Math.PI / 2 }
];

export const GANTRY_SIGNS: GantrySignSpec[] = [
  {
    id: 'kartavya-janpath-gantry',
    position: [0, 0, -2],
    title: 'INDIA GATE ↑  •  RED FORT ↑',
    subtitle: 'NOIDA / METRO →   |   DELHI MALL ←'
  },
  {
    id: 'netaji-redfort-gantry',
    position: [0, 0, -172],
    title: 'RED FORT (LAL QILA) ↑',
    subtitle: 'OLD DELHI • LAHORI GATE 120m'
  },
  {
    id: 'janpath-east-gantry',
    position: [82, 0, -15],
    rotationY: -Math.PI / 2,
    title: 'DELHI METRO →  •  NOIDA SEC 18 →',
    subtitle: 'YAMUNA CABLE BRIDGE AHEAD'
  }
];

export const CITY_BLOCKS: BuildingBlockSpec[] = [
  // Janpath & Central Secretariat blocks (West of Kartavya Path)
  {
    id: 'janpath-market-north',
    position: [-72, 7, -42],
    size: [28, 14, 24],
    color: '#d8c9b4',
    roofColor: '#9b5940',
    hasColonnade: true
  },
  {
    id: 'national-museum-west',
    position: [-72, 8.5, 22],
    size: [30, 17, 36],
    color: '#c9976c',
    roofColor: '#8d4c36',
    hasColonnade: true
  },
  {
    id: 'krishi-bhavan-sw',
    position: [-74, 9.5, 102],
    size: [32, 19, 34],
    color: '#c78c62',
    roofColor: '#7a4431'
  },
  // East blocks (Vigyan Bhavan / Bikaner House / Tilak Marg)
  {
    id: 'vigyan-bhavan-ne',
    position: [72, 8, -42],
    size: [28, 16, 26],
    color: '#dfc7a5',
    roofColor: '#8f523a',
    hasColonnade: true
  },
  {
    id: 'bikaner-house-east',
    position: [72, 7.5, 22],
    size: [26, 15, 34],
    color: '#d7b48d',
    roofColor: '#9e5a40',
    hasColonnade: true
  },
  {
    id: 'east-ministry-se',
    position: [74, 10, 104],
    size: [30, 20, 34],
    color: '#bf855c',
    roofColor: '#7b4330'
  },
  // Central Vista Secretariat Flanking Wings (North & South Block inspired)
  {
    id: 'secretariat-north-block',
    position: [-68, 9, 184],
    size: [34, 18, 28],
    color: '#d8ab7e',
    roofColor: '#9c563b',
    hasColonnade: true
  },
  {
    id: 'secretariat-south-block',
    position: [68, 9, 184],
    size: [34, 18, 28],
    color: '#d8ab7e',
    roofColor: '#9c563b',
    hasColonnade: true
  },
  // Outer Connaught / Tilak Marg perimeter skyline
  {
    id: 'cp-colonnade-nw',
    position: [-136, 8.5, -92],
    size: [24, 17, 68],
    color: '#ece6da',
    roofColor: '#6d5e53',
    hasColonnade: true
  },
  {
    id: 'cp-colonnade-sw',
    position: [-136, 10, 18],
    size: [24, 20, 44],
    color: '#e6dfd3',
    roofColor: '#5c524a',
    hasColonnade: true
  },
  {
    id: 'tilak-marg-tower-ne',
    position: [148, 14, -75],
    size: [26, 28, 52],
    color: '#b7bcc4',
    roofColor: '#4c5563'
  },
  {
    id: 'ito-office-se',
    position: [148, 17, 52],
    size: [28, 34, 60],
    color: '#9ca4b0',
    roofColor: '#3f4754'
  }
];

export const SIGNAL_POSITIONS: SignalSpec[] = [
  { id: 'janpath-nw', pos: [-13, 0, -25], axis: 'ns' },
  { id: 'janpath-se', pos: [13, 0, -5], axis: 'ns' },
  { id: 'janpath-ne', pos: [15, 0, -25], axis: 'ew' },
  { id: 'rafi-nw', pos: [-13, 0, 55], axis: 'ns' },
  { id: 'rafi-se', pos: [13, 0, 75], axis: 'ns' },
  { id: 'rafi-sw', pos: [-15, 0, 75], axis: 'ew' }
];

export function getTreePositions(): Array<[number, number, number]> {
  const positions: Array<[number, number, number]> = [];
  for (let z = -55; z <= 135; z += 18) {
    if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
    positions.push([-21, 0, z], [21, 0, z], [-44, 0, z], [44, 0, z]);
  }
  for (let z = -255; z <= -175; z += 22) {
    if (z !== -255) {
      positions.push([-19, 0, z]);
    }
    positions.push([19, 0, z]);
  }
  return positions;
}

export function getLampPositions(): Array<[number, number, number]> {
  const positions: Array<[number, number, number]> = [];
  for (let z = -50; z <= 135; z += 22) {
    if ((z > -28 && z < -2) || (z > 52 && z < 78)) continue;
    positions.push([-13.2, 0, z], [13.2, 0, z]);
  }
  for (let z = -255; z <= -175; z += 26) {
    positions.push([-13.2, 0, z], [13.2, 0, z]);
  }
  return positions;
}

export function getPromenadeBenchPositions(): Array<{
  pos: [number, number, number];
  rotY: number;
}> {
  const benches: Array<{ pos: [number, number, number]; rotY: number }> = [];
  for (const z of [10, 32, 92, 118]) {
    benches.push(
      { pos: [-14.2, 0, z], rotY: Math.PI / 2 },
      { pos: [14.2, 0, z], rotY: -Math.PI / 2 }
    );
  }
  return benches;
}

export interface KioskSpec {
  id: string;
  pos: [number, number, number];
  rotY: number;
  title: string;
  subtitle: string;
  awningColor: string;
  signBg: string;
}

export interface BusStopSpec {
  id: string;
  label: string;
  pos: [number, number, number];
  rotY: number;
}

export const PROMENADE_KIOSKS: KioskSpec[] = [
  {
    id: 'kiosk-chai-north',
    pos: [-18.5, 0, 18],
    rotY: Math.PI / 2,
    title: 'INDIA GATE CHAI POINT',
    subtitle: 'MASALA CHAI • BUN MASKA',
    awningColor: '#d97706',
    signBg: '#78350f'
  },
  {
    id: 'kiosk-icecream-east',
    pos: [18.5, 0, 38],
    rotY: -Math.PI / 2,
    title: 'DELHI KULFI & SHIKANJI',
    subtitle: 'COLD NIMBU PANI • KULFI',
    awningColor: '#0284c7',
    signBg: '#0c4a6e'
  },
  {
    id: 'kiosk-vista-info',
    pos: [-18.5, 0, 98],
    rotY: Math.PI / 2,
    title: 'CENTRAL VISTA KIOSK',
    subtitle: 'HERITAGE MAP • SOUVENIRS',
    awningColor: '#059669',
    signBg: '#064e3b'
  }
];

export const BUS_STOP_SHELTERS: BusStopSpec[] = [
  { id: 'stop-kartavya', label: 'Kartavya Path Bus Stop', pos: [12.5, 0, 12], rotY: -Math.PI / 2 },
  { id: 'stop-india-gate', label: 'India Gate C-Hexagon Stop', pos: [58, 0, -95], rotY: -Math.PI / 2 },
  { id: 'stop-metro', label: 'Delhi Metro Gate Stop', pos: [108, 0, -28], rotY: Math.PI / 2 },
  { id: 'stop-red-fort', label: 'Red Fort Lahori Gate Stop', pos: [12.5, 0, -238], rotY: -Math.PI / 2 },
  { id: 'stop-noida', label: 'Noida Sector 18 Bus Stop', pos: [262, 0, -28], rotY: Math.PI / 2 }
];

export const OUTER_DISTRICT_ZONES: DistrictZoneSpec[] = [
  { id: 'red-fort', district: 'red-fort', center: [0, -295], loadRadius: 340, unloadRadius: 390 },
  { id: 'delhi-mall', district: 'delhi-mall', center: [-178, 65], loadRadius: 340, unloadRadius: 390 },
  { id: 'delhi-markets', district: 'chandni-chowk', center: [-100, -140], loadRadius: 360, unloadRadius: 410 },
  { id: 'metro-station', district: 'east-metro', center: [126, -15], loadRadius: 350, unloadRadius: 400 },
  { id: 'yamuna-noida', district: 'noida-sector-18', center: [240, -15], loadRadius: 360, unloadRadius: 410 }
];
