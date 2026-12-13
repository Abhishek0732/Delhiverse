export interface RuntimeTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface TrafficBlip {
  x: number;
  z: number;
  kind: 'auto' | 'bus' | 'sedan';
}

export type SignalPhase = 'ns-green' | 'ns-amber' | 'ew-green' | 'ew-amber';

/**
 * Engine-owned mutable state updated inside useFrame without triggering React re-renders.
 */
export const worldRuntime = {
  player: { x: 0, y: 1.5, z: 24, yaw: Math.PI } as RuntimeTransform,
  vehicle: { x: 7, y: 0.9, z: 14, yaw: 0 } as RuntimeTransform,
  vehicleSpeedMs: 0,
  isVehicleOccupied: false,
  trafficBlips: [] as TrafficBlip[],
  signalPhase: 'ns-green' as SignalPhase,
  signalClock: 0,
  resetVehicleRequested: false,
  toggleVehicleEntryRequested: false
};
