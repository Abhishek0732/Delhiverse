import type { VehicleKind } from '../vehicles/vehicleCatalog';

export interface RuntimeTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface WorldVehicleRecord {
  id: string;
  kind: VehicleKind;
  paintColor?: string;
  behavior: 'parked' | 'ai';
  x: number;
  y: number;
  z: number;
  yaw: number;
  hiddenWhileDriven: boolean;
  route?: Array<[number, number]>;
  waypointIdx: number;
  speed: number;
  maxSpeed: number;
}

export interface TrafficBlip {
  x: number;
  z: number;
  kind: VehicleKind;
  parked: boolean;
}

export type SignalPhase = 'ns-green' | 'ns-amber' | 'ew-green' | 'ew-amber';

/**
 * Engine-owned mutable state updated inside useFrame without triggering React re-renders.
 */
export const worldRuntime = {
  player: { x: 0, y: 1.5, z: 24, yaw: Math.PI } as RuntimeTransform,
  lastSafePlayerPos: { x: 0, y: 1.5, z: 24 },
  playerGrounded: true,
  /** Shared camera orientation preserved across on-foot / driving transitions */
  camera: { yaw: 0, pitch: 0.24 },
  /** Current transform of the player-driven vehicle (or nearest/last active vehicle) */
  vehicle: { x: 7, y: 0.9, z: 14, yaw: 0 } as RuntimeTransform,
  lastSafeVehicleTransform: { x: 7, y: 0.9, z: 14, yaw: 0 } as RuntimeTransform,
  vehicleSpeedMs: 0,
  engineRpmRatio: 0.14,
  physicsStepped: false,
  readySessionId: 0,
  isVehicleOccupied: false,
  activeVehicleId: null as string | null,
  activeVehicleKind: 'cruiser' as VehicleKind,
  activeVehiclePaintColor: undefined as string | undefined,
  vehicles: [] as WorldVehicleRecord[],
  trafficBlips: [] as TrafficBlip[],
  signalPhase: 'ns-green' as SignalPhase,
  signalClock: 0,
  hornActive: false,
  renderInfo: { calls: 0, triangles: 0 }
};
