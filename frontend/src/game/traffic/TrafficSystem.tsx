import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { scaleLodDistances, selectLodTier } from '../assets/lodHelpers';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { clampCapByPreset, resolveQualityPreset } from '../platform/qualityPresets';
import { worldRuntime, type WorldVehicleRecord } from '../systems/worldRuntime';
import { VEHICLE_SPECS, type VehicleKind } from '../vehicles/vehicleCatalog';
import { VehicleMesh } from '../vehicles/VehicleMesh';
import {
  AI_MESH_ACTIVE_RADIUS,
  AI_NEAR_SIM_RADIUS,
  AI_SIM_ACTIVE_RADIUS,
  stepTrafficAgent,
  TRAFFIC_AI_CAPS,
  type TrafficAgentRuntime
} from './trafficSimulation';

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

const SEDAN_PAINTS = ['#e2e8f0', '#64748b', '#1e40af', '#7f1d1d', '#334155', '#0f766e', '#b45309'];
const AUTO_PAINTS = ['#15803d', '#059669', '#0f766e', '#166534'];
const BUS_PAINTS = ['#dc2626', '#1d4ed8', '#ea580c', '#15803d'];

function pickAiPaint(kind: VehicleKind, idx: number): string | undefined {
  if (kind === 'sedan') return SEDAN_PAINTS[idx % SEDAN_PAINTS.length];
  if (kind === 'auto') return AUTO_PAINTS[idx % AUTO_PAINTS.length];
  if (kind === 'bus') return BUS_PAINTS[idx % BUS_PAINTS.length];
  return undefined;
}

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
    paintColor: p.paintColor ?? pickAiPaint(p.kind, idx),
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
      paintColor: pickAiPaint(d.kind, idx),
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

export function TrafficSystem() {
  const vehicles = useMemo(() => {
    const st = useGameStore.getState();
    return createInitialVehicles(
      st.selectedGarageVehicle,
      st.vehiclePaintMap[st.selectedGarageVehicle]
    );
  }, []);
  const agentRuntimes = useMemo<TrafficAgentRuntime[]>(
    () => vehicles.map(() => ({ stuckSec: 0, bypassSec: 0, hornNudgeSec: 0 })),
    [vehicles]
  );
  const wheelSpinRefs = useMemo<Array<{ current: number }>>(
    () => vehicles.map(() => ({ current: 0 })),
    [vehicles]
  );
  const frameParityRef = useRef(0);
  const bodyRefs = useRef<Array<RapierRigidBody | null>>([]);
  const visualRefs = useRef<Array<THREE.Group | null>>([]);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const trafficDensity = useGameStore((s) => s.settings.trafficDensity);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  useGameStore((s) => s.garageRevision);
  const effectivePaused = screen !== 'playing' || isPaused;

  const qualityPreset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );
  const lodThresholds = useMemo(
    () => scaleLodDistances({ near: 24, mid: 44, far: 260 }, qualityPreset.lodDistanceBias),
    [qualityPreset.lodDistanceBias]
  );
  const meshActiveRadius =
    graphicsQuality === 'low'
      ? 72
      : graphicsQuality === 'medium'
        ? 145
        : AI_MESH_ACTIVE_RADIUS;

  const [lodTiers, setLodTiers] = useState<Array<0 | 1 | 2>>(() => {
    const px = worldRuntime.player.x;
    const pz = worldRuntime.player.z;
    return vehicles.map((v) => {
      const dist = Math.hypot(v.x - px, v.z - pz);
      const tier = selectLodTier(dist, lodThresholds);
      return (tier > 2 ? 2 : tier) as 0 | 1 | 2;
    });
  });
  const lodTiersRef = useRef<Array<0 | 1 | 2>>(lodTiers);
  const lodCheckTimerRef = useRef(0.5);

  useEffect(() => {
    lodCheckTimerRef.current = 0.5;
  }, [lodThresholds]);

  useEffect(() => {
    worldRuntime.vehicles = vehicles;
    return () => {
      worldRuntime.vehicles = [];
    };
  }, [vehicles]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    frameParityRef.current = (frameParityRef.current + 1) % 2;
    const maxAiActive = clampCapByPreset(
      TRAFFIC_AI_CAPS[trafficDensity],
      qualityPreset.maxAiVehiclesCap
    );
    let aiSeen = 0;
    const px = worldRuntime.player.x;
    const pz = worldRuntime.player.z;

    lodCheckTimerRef.current += dt;
    const shouldUpdateLod = lodCheckTimerRef.current >= 0.5;
    if (shouldUpdateLod) lodCheckTimerRef.current = 0;
    let lodChanged = false;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const body = bodyRefs.current[i];
      const visual = visualRefs.current[i];

      const isAi = v.behavior === 'ai';
      if (isAi) aiSeen += 1;
      const densityCulled = isAi && aiSeen > maxAiActive;

      if (v.hiddenWhileDriven || densityCulled) {
        if (visual) visual.visible = false;
        if (body) body.setNextKinematicTranslation({ x: v.x, y: -50, z: v.z });
        worldRuntime.trafficBlips[i] = densityCulled
          ? (undefined as unknown as (typeof worldRuntime.trafficBlips)[number])
          : { x: v.x, z: v.z, kind: v.kind, parked: true };
        continue;
      }

      const distToPlayer = Math.hypot(v.x - px, v.z - pz);
      const isMeshActive = distToPlayer <= meshActiveRadius;

      if (shouldUpdateLod && isMeshActive) {
        const rawTier = selectLodTier(distToPlayer, lodThresholds);
        const clampedTier = (rawTier > 2 ? 2 : rawTier) as 0 | 1 | 2;
        if (lodTiersRef.current[i] !== clampedTier) {
          lodTiersRef.current[i] = clampedTier;
          lodChanged = true;
        }
      }
      const isSimActive = !effectivePaused && distToPlayer <= AI_SIM_ACTIVE_RADIUS;
      const isNearSim = distToPlayer <= AI_NEAR_SIM_RADIUS;
      const shouldStepThisFrame = isNearSim || frameParityRef.current === i % 2;

      if (isAi && v.route && isSimActive && shouldStepThisFrame) {
        const stepDt = isNearSim ? dt : dt * 2;
        stepTrafficAgent(v, agentRuntimes[i], stepDt, {
          playerX: px,
          playerZ: pz,
          vehicleX: worldRuntime.vehicle.x,
          vehicleZ: worldRuntime.vehicle.z,
          isVehicleOccupied: worldRuntime.isVehicleOccupied,
          playerHonking: worldRuntime.hornActive,
          signalPhase: worldRuntime.signalPhase,
          allVehicles: vehicles,
          vehicleIndex: i
        });
      }

      if (isAi && isMeshActive && !effectivePaused) {
        wheelSpinRefs[i].current += (v.speed / VEHICLE_SPECS[v.kind].wheelRadius) * dt;
      }

      if (visual) visual.visible = isMeshActive;
      if (body) {
        if (isMeshActive) {
          body.setNextKinematicTranslation({ x: v.x, y: v.y, z: v.z });
          tempQuat.setFromAxisAngle(yAxis, v.yaw);
          body.setNextKinematicRotation(tempQuat);
        } else {
          body.setNextKinematicTranslation({ x: v.x, y: -50, z: v.z });
        }
      }

      worldRuntime.trafficBlips[i] = {
        x: v.x,
        z: v.z,
        kind: v.kind,
        parked: v.behavior === 'parked'
      };
    }

    if (lodChanged) {
      setLodTiers([...lodTiersRef.current]);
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
              <VehicleMesh
                kind={v.kind}
                headlightsOn={headlightsOn}
                paintColor={v.paintColor}
                wheelSpinRef={wheelSpinRefs[idx]}
                lodTier={lodTiers[idx] ?? 0}
              />
            </group>
          </RigidBody>
        );
      })}
    </group>
  );
}
