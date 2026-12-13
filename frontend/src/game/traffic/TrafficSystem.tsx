import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { lerpAngle } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';

type VehicleKind = 'auto' | 'bus' | 'sedan';

interface TrafficAgent {
  id: string;
  kind: VehicleKind;
  route: Array<[number, number]>;
  waypointIdx: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
}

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

function createInitialAgents(): TrafficAgent[] {
  const defs: Array<{ id: string; kind: VehicleKind; route: Array<[number, number]>; startIdx: number; maxSpeed: number }> = [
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
    { id: 'auto-mall-1', kind: 'auto', route: MALL_SHUTTLE_ROUTE, startIdx: 0, maxSpeed: 9.5 }
  ];

  return defs.map((d) => {
    const [sx, sz] = d.route[d.startIdx];
    const [nx, nz] = d.route[(d.startIdx + 1) % d.route.length];
    return {
      id: d.id,
      kind: d.kind,
      route: d.route,
      waypointIdx: (d.startIdx + 1) % d.route.length,
      x: sx,
      z: sz,
      yaw: Math.atan2(-(nx - sx), -(nz - sz)),
      speed: d.maxSpeed * 0.6,
      maxSpeed: d.maxSpeed
    };
  });
}

function isBlockedByTrafficLight(x: number, z: number, dirX: number, dirZ: number): boolean {
  const phase = worldRuntime.signalPhase;
  // North-South vehicles on Kartavya Path stop before Janpath (z = -15) and Rafi Marg (z = 65)
  if (Math.abs(x) < 12 && Math.abs(dirZ) > 0.7 && phase !== 'ns-green') {
    if (dirZ < 0 && ((z > -3 && z < 4) || (z > 76 && z < 84))) return true;
    if (dirZ > 0 && ((z < -26 && z > -34) || (z < 54 && z > 46))) return true;
  }
  // East-West vehicles on Janpath / Rafi Marg stop before Kartavya Path (x = 0)
  if (Math.abs(dirX) > 0.7 && (Math.abs(z + 15) < 12 || Math.abs(z - 65) < 12) && phase !== 'ew-green') {
    if (dirX > 0 && x < -14 && x > -24) return true;
    if (dirX < 0 && x > 14 && x < 24) return true;
  }
  return false;
}

export function TrafficSystem() {
  const agents = useMemo(() => createInitialAgents(), []);
  const meshRefs = useRef<Array<THREE.Group | null>>([]);
  const isPaused = useGameStore((s) => s.isPaused);

  useFrame((_, rawDelta) => {
    if (isPaused) return;
    const dt = Math.min(rawDelta, 0.05);

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const [tx, tz] = a.route[a.waypointIdx];
      const dx = tx - a.x;
      const dz = tz - a.z;
      const distToTarget = Math.hypot(dx, dz);

      if (distToTarget < 2.2) {
        a.waypointIdx = (a.waypointIdx + 1) % a.route.length;
      }

      const dirX = distToTarget > 0.01 ? dx / distToTarget : -Math.sin(a.yaw);
      const dirZ = distToTarget > 0.01 ? dz / distToTarget : -Math.cos(a.yaw);
      const targetYaw = Math.atan2(-dirX, -dirZ);
      a.yaw = lerpAngle(a.yaw, targetYaw, dt * 6);

      // Check forward obstacle spacing (other traffic, player vehicle, or red light)
      let shouldYield = isBlockedByTrafficLight(a.x, a.z, dirX, dirZ);

      if (!shouldYield) {
        const checkAhead = (ox: number, oz: number, minGap: number) => {
          const rx = ox - a.x;
          const rz = oz - a.z;
          const forwardProj = rx * dirX + rz * dirZ;
          const sideDist = Math.abs(rx * -dirZ + rz * dirX);
          return forwardProj > 0 && forwardProj < minGap && sideDist < 3.4;
        };

        if (checkAhead(worldRuntime.vehicle.x, worldRuntime.vehicle.z, 10)) {
          shouldYield = true;
        } else if (checkAhead(worldRuntime.player.x, worldRuntime.player.z, 8)) {
          shouldYield = true;
        } else {
          for (let j = 0; j < agents.length; j++) {
            if (i === j) continue;
            if (checkAhead(agents[j].x, agents[j].z, 9.5)) {
              shouldYield = true;
              break;
            }
          }
        }
      }

      const targetSpeed = shouldYield ? 0 : a.maxSpeed;
      a.speed = THREE.MathUtils.lerp(a.speed, targetSpeed, dt * (shouldYield ? 6 : 2.5));

      a.x += dirX * a.speed * dt;
      a.z += dirZ * a.speed * dt;

      const group = meshRefs.current[i];
      if (group) {
        group.position.set(a.x, 0, a.z);
        group.rotation.y = a.yaw;
      }

      worldRuntime.trafficBlips[i] = { x: a.x, z: a.z, kind: a.kind };
    }
  });

  return (
    <group>
      {agents.map((a, idx) => (
        <group
          key={a.id}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          position={[a.x, 0, a.z]}
          rotation={[0, a.yaw, 0]}
        >
          {a.kind === 'auto' && (
            <>
              {/* Delhi green & yellow Auto-Rickshaw */}
              <mesh position={[0, 0.72, 0]} castShadow>
                <boxGeometry args={[1.35, 0.85, 2.3]} />
                <meshStandardMaterial color="#15803d" roughness={0.55} />
              </mesh>
              <mesh position={[0, 1.38, 0.15]} castShadow>
                <boxGeometry args={[1.3, 0.55, 1.9]} />
                <meshStandardMaterial color="#facc15" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.3, -0.85]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.26, 0.26, 0.18, 10]} />
                <meshStandardMaterial color="#18181b" />
              </mesh>
              {[-0.62, 0.62].map((wx) => (
                <mesh key={wx} position={[wx, 0.3, 0.78]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.26, 0.26, 0.18, 10]} />
                  <meshStandardMaterial color="#18181b" />
                </mesh>
              ))}
            </>
          )}

          {a.kind === 'bus' && (
            <>
              {/* DTC City Bus */}
              <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.55, 2.4, 7.6]} />
                <meshStandardMaterial color="#dc2626" roughness={0.5} />
              </mesh>
              <mesh position={[0, 2.05, 0]}>
                <boxGeometry args={[2.6, 0.85, 7.2]} />
                <meshStandardMaterial color="#1e293b" roughness={0.25} />
              </mesh>
              {[-1.22, 1.22].map((wx) =>
                [-2.4, 2.4].map((wz) => (
                  <mesh key={`${wx}-${wz}`} position={[wx, 0.45, wz]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.45, 0.45, 0.28, 12]} />
                    <meshStandardMaterial color="#18181b" />
                  </mesh>
                ))
              )}
            </>
          )}

          {a.kind === 'sedan' && (
            <>
              {/* City Sedan */}
              <mesh position={[0, 0.58, 0]} castShadow>
                <boxGeometry args={[1.9, 0.68, 4.1]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.3} />
              </mesh>
              <mesh position={[0, 1.12, 0.15]} castShadow>
                <boxGeometry args={[1.65, 0.52, 2.1]} />
                <meshStandardMaterial color="#1f2937" roughness={0.22} />
              </mesh>
              {[-0.92, 0.92].map((wx) =>
                [-1.25, 1.25].map((wz) => (
                  <mesh key={`${wx}-${wz}`} position={[wx, 0.34, wz]} rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.34, 0.34, 0.22, 12]} />
                    <meshStandardMaterial color="#18181b" />
                  </mesh>
                ))
              )}
            </>
          )}
        </group>
      ))}
    </group>
  );
}
