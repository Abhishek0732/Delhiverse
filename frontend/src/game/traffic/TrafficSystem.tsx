import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { expDampAlpha, lerpAngle } from '../systems/movementMath';
import { worldRuntime, type WorldVehicleRecord } from '../systems/worldRuntime';
import { VEHICLE_SPECS, type VehicleKind } from '../vehicles/vehicleCatalog';
import { VehicleMesh } from '../vehicles/VehicleMesh';

function buildRoundaboutRoute(cx: number, cz: number, radius: number, count: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    pts.push([cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius]);
  }
  return pts;
}

const OUTER_RING_ROUTE: Array<[number, number]> = [
  [95, 145],
  [95, -152],
  [-95, -152],
  [-95, 145]
];

const CROSS_AVENUE_ROUTE: Array<[number, number]> = [
  [-95, -19],
  [95, -19],
  [103, 61],
  [-95, 61]
];

const KARTAVYA_SHUTTLE_ROUTE: Array<[number, number]> = [
  [5.5, 138],
  [5.5, -42],
  [-5.5, -42],
  [-5.5, 138]
];

const RED_FORT_ROUTE: Array<[number, number]> = [
  [5.5, -158],
  [5.5, -264],
  [-5.5, -264],
  [-5.5, -158]
];

const NOIDA_BRIDGE_ROUTE: Array<[number, number]> = [
  [103, -19],
  [271, -19],
  [271, 61],
  [279, 61],
  [279, -11],
  [103, -11]
];

const MALL_SHUTTLE_ROUTE: Array<[number, number]> = [
  [-103, 61],
  [-152, 61],
  [-152, 69],
  [-103, 69]
];

const ROUNDABOUT_ROUTE = buildRoundaboutRoute(0, -95, 46, 16);

const SEDAN_PAINTS = ['#e2e8f0', '#64748b', '#1e40af', '#7f1d1d', '#334155'];

function createInitialVehicles(
  starterKind: VehicleKind,
  starterPaint?: string
): WorldVehicleRecord[] {
  const parkedDefs: Array<{
    id: string;
    kind: VehicleKind;
    x: number;
    z: number;
    yaw: number;
    paintColor?: string;
  }> = [
    // Starter vehicle near Kartavya Path spawn (customized via Garage selection)
    {
      id: 'starter-cruiser',
      kind: starterKind,
      paintColor: starterPaint,
      x: 7,
      z: 14,
      yaw: 0
    },
    // Auto-rickshaws outside Delhi Metro Station
    { id: 'metro-auto-1', kind: 'auto', x: 112.5, z: -27, yaw: Math.PI / 2 },
    { id: 'metro-auto-2', kind: 'auto', x: 112.5, z: -23, yaw: Math.PI / 2 },
    { id: 'metro-auto-3', kind: 'auto', x: 112.5, z: -5, yaw: Math.PI / 2 },
    // Parked sedan at Delhi Mall plaza
    { id: 'mall-sedan-1', kind: 'sedan', x: -154, z: 54, yaw: -Math.PI / 2 },
    // Parked DTC bus near Red Fort Lahori Gate
    { id: 'redfort-bus-1', kind: 'bus', x: 9.5, z: -258, yaw: 0 },
    // Parked auto-rickshaw in Noida Sector 18
    { id: 'noida-auto-1', kind: 'auto', x: 266, z: -28, yaw: 0 }
  ];

  const aiDefs: Array<{
    id: string;
    kind: VehicleKind;
    route: Array<[number, number]>;
    startIdx: number;
    maxSpeed: number;
  }> = [
    { id: 'auto-1', kind: 'auto', route: ROUNDABOUT_ROUTE, startIdx: 0, maxSpeed: 9.5 },
    { id: 'sedan-1', kind: 'sedan', route: ROUNDABOUT_ROUTE, startIdx: 5, maxSpeed: 11.5 },
    { id: 'bus-1', kind: 'bus', route: ROUNDABOUT_ROUTE, startIdx: 10, maxSpeed: 8.5 },
    { id: 'auto-2', kind: 'auto', route: CROSS_AVENUE_ROUTE, startIdx: 0, maxSpeed: 10 },
    { id: 'bus-2', kind: 'bus', route: CROSS_AVENUE_ROUTE, startIdx: 2, maxSpeed: 9 },
    { id: 'sedan-2', kind: 'sedan', route: OUTER_RING_ROUTE, startIdx: 0, maxSpeed: 13 },
    { id: 'auto-3', kind: 'auto', route: OUTER_RING_ROUTE, startIdx: 1, maxSpeed: 10.5 },
    { id: 'sedan-3', kind: 'sedan', route: OUTER_RING_ROUTE, startIdx: 2, maxSpeed: 12.5 },
    { id: 'bus-3', kind: 'bus', route: OUTER_RING_ROUTE, startIdx: 3, maxSpeed: 9 },
    { id: 'auto-4', kind: 'auto', route: KARTAVYA_SHUTTLE_ROUTE, startIdx: 0, maxSpeed: 10 },
    { id: 'sedan-4', kind: 'sedan', route: KARTAVYA_SHUTTLE_ROUTE, startIdx: 2, maxSpeed: 11.5 },
    { id: 'sedan-noida-1', kind: 'sedan', route: NOIDA_BRIDGE_ROUTE, startIdx: 0, maxSpeed: 14 },
    { id: 'bus-noida-1', kind: 'bus', route: NOIDA_BRIDGE_ROUTE, startIdx: 2, maxSpeed: 10 },
    { id: 'auto-mall-1', kind: 'auto', route: MALL_SHUTTLE_ROUTE, startIdx: 0, maxSpeed: 9.5 },
    { id: 'auto-redfort-1', kind: 'auto', route: RED_FORT_ROUTE, startIdx: 0, maxSpeed: 9.5 },
    { id: 'bus-redfort-1', kind: 'bus', route: RED_FORT_ROUTE, startIdx: 2, maxSpeed: 8.5 }
  ];

  const parkedRecords: WorldVehicleRecord[] = parkedDefs.map((p, idx) => ({
    id: p.id,
    kind: p.kind,
    paintColor:
      p.paintColor ?? (p.kind === 'sedan' ? SEDAN_PAINTS[idx % SEDAN_PAINTS.length] : undefined),
    behavior: 'parked',
    x: p.x,
    y: 0,
    z: p.z,
    yaw: p.yaw,
    hiddenWhileDriven: false,
    waypointIdx: 0,
    speed: 0,
    maxSpeed: 0
  }));

  const aiRecords: WorldVehicleRecord[] = aiDefs.map((d, idx) => {
    const [sx, sz] = d.route[d.startIdx];
    const [nx, nz] = d.route[(d.startIdx + 1) % d.route.length];
    return {
      id: d.id,
      kind: d.kind,
      paintColor: d.kind === 'sedan' ? SEDAN_PAINTS[idx % SEDAN_PAINTS.length] : undefined,
      behavior: 'ai',
      x: sx,
      y: 0,
      z: sz,
      yaw: Math.atan2(-(nx - sx), -(nz - sz)),
      hiddenWhileDriven: false,
      route: d.route,
      waypointIdx: (d.startIdx + 1) % d.route.length,
      speed: d.maxSpeed * 0.6,
      maxSpeed: d.maxSpeed
    };
  });

  return [...parkedRecords, ...aiRecords];
}

function isBlockedByTrafficLight(x: number, z: number, dirX: number, dirZ: number): boolean {
  const phase = worldRuntime.signalPhase;
  if (Math.abs(x) < 12 && Math.abs(dirZ) > 0.7 && phase !== 'ns-green') {
    if (dirZ < 0 && ((z > -3 && z < 4) || (z > 76 && z < 84))) return true;
    if (dirZ > 0 && ((z < -26 && z > -34) || (z < 54 && z > 46))) return true;
  }
  if (Math.abs(dirX) > 0.7 && (Math.abs(z + 15) < 12 || Math.abs(z - 65) < 12) && phase !== 'ew-green') {
    if (dirX > 0 && x < -14 && x > -24) return true;
    if (dirX < 0 && x > 14 && x < 24) return true;
  }
  return false;
}

export function TrafficSystem() {
  const vehicles = useMemo(() => {
    const st = useGameStore.getState();
    return createInitialVehicles(
      st.selectedGarageVehicle,
      st.vehiclePaintMap[st.selectedGarageVehicle]
    );
  }, []);
  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const visualRefs = useRef<Array<THREE.Group | null>>([]);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  useGameStore((s) => s.garageRevision);
  const effectivePaused = screen !== 'playing' || isPaused;

  useEffect(() => {
    worldRuntime.vehicles = vehicles;
    return () => {
      worldRuntime.vehicles = [];
    };
  }, [vehicles]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const body = bodyRefs.current[i];
      const visual = visualRefs.current[i];

      if (v.hiddenWhileDriven) {
        if (visual) visual.visible = false;
        if (body) body.setNextKinematicTranslation({ x: v.x, y: -50, z: v.z });
        worldRuntime.trafficBlips[i] = { x: v.x, z: v.z, kind: v.kind, parked: true };
        continue;
      }

      if (visual) visual.visible = true;

      if (v.behavior === 'ai' && v.route && !effectivePaused) {
        const [tx, tz] = v.route[v.waypointIdx];
        const dx = tx - v.x;
        const dz = tz - v.z;
        const distToTarget = Math.hypot(dx, dz);

        if (distToTarget < 2.2) {
          v.waypointIdx = (v.waypointIdx + 1) % v.route.length;
        }

        const dirX = distToTarget > 0.01 ? dx / distToTarget : -Math.sin(v.yaw);
        const dirZ = distToTarget > 0.01 ? dz / distToTarget : -Math.cos(v.yaw);
        const targetYaw = Math.atan2(-dirX, -dirZ);
        v.yaw = lerpAngle(v.yaw, targetYaw, expDampAlpha(6, dt));

        let shouldYield = isBlockedByTrafficLight(v.x, v.z, dirX, dirZ);

        if (!shouldYield) {
          const minPlayerGap = v.kind === 'bus' ? 12.5 : 10;
          const checkAhead = (ox: number, oz: number, minGap: number) => {
            const rx = ox - v.x;
            const rz = oz - v.z;
            const forwardProj = rx * dirX + rz * dirZ;
            const sideDist = Math.abs(rx * -dirZ + rz * dirX);
            return forwardProj > 0 && forwardProj < minGap && sideDist < 3.6;
          };

          if (worldRuntime.isVehicleOccupied && checkAhead(worldRuntime.vehicle.x, worldRuntime.vehicle.z, minPlayerGap)) {
            shouldYield = true;
          } else if (checkAhead(worldRuntime.player.x, worldRuntime.player.z, 9)) {
            shouldYield = true;
          } else {
            for (let j = 0; j < vehicles.length; j++) {
              if (i === j || vehicles[j].hiddenWhileDriven) continue;
              if (checkAhead(vehicles[j].x, vehicles[j].z, 10.5)) {
                shouldYield = true;
                break;
              }
            }
          }
        }

        const targetSpeed = shouldYield ? 0 : v.maxSpeed;
        v.speed = THREE.MathUtils.lerp(v.speed, targetSpeed, expDampAlpha(shouldYield ? 8 : 2.5, dt));

        v.x += dirX * v.speed * dt;
        v.z += dirZ * v.speed * dt;
      }

      if (body) {
        body.setNextKinematicTranslation({ x: v.x, y: v.y, z: v.z });
        tempQuat.setFromAxisAngle(yAxis, v.yaw);
        body.setNextKinematicRotation(tempQuat);
      }

      worldRuntime.trafficBlips[i] = {
        x: v.x,
        z: v.z,
        kind: v.kind,
        parked: v.behavior === 'parked'
      };
    }
  });

  const headlightsOn = timeOfDay !== 'golden';

  return (
    <group>
      {vehicles.map((v, idx) => {
        const spec = VEHICLE_SPECS[v.kind];
        return (
          <RigidBody
            key={`${v.id}-${v.kind}`}
            ref={(el) => {
              bodyRefs.current[idx] = el;
            }}
            type="kinematicPosition"
            colliders={false}
            position={[v.x, v.y, v.z]}
            rotation={[0, v.yaw, 0]}
          >
            <CuboidCollider args={spec.halfExtents} position={[0, spec.halfExtents[1], 0]} />
            <group
              ref={(el) => {
                visualRefs.current[idx] = el;
              }}
            >
              <VehicleMesh kind={v.kind} headlightsOn={headlightsOn} paintColor={v.paintColor} />
            </group>
          </RigidBody>
        );
      })}
    </group>
  );
}
