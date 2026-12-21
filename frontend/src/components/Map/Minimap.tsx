import { useEffect, useRef } from 'react';
import { worldRuntime } from '../../game/systems/worldRuntime';
import { findRoadRoute } from '../../game/world/roadGraph';
import {
  INDIA_GATE_ROUNDABOUT,
  ROAD_SEGMENTS,
  WORLD_BOUNDS
} from '../../game/world/worldData';
import { useGameStore } from '../../stores/gameStore';

const MAP_WIDTH = 204;
const MAP_HEIGHT = 180;
const { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z } = WORLD_BOUNDS;

function worldToCanvas(wx: number, wz: number): [number, number] {
  const cx = ((wx - MIN_X) / (MAX_X - MIN_X)) * MAP_WIDTH;
  const cy = ((wz - MIN_Z) / (MAX_Z - MIN_Z)) * MAP_HEIGHT;
  return [cx, cy];
}

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeMission = useGameStore((s) => s.activeMission);
  const customWaypoint = useGameStore((s) => s.customWaypoint);

  useEffect(() => {
    let rafId = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

        ctx.fillStyle = 'rgba(20, 22, 26, 0.9)';
        ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

        const scaleX = MAP_WIDTH / (MAX_X - MIN_X);
        const scaleZ = MAP_HEIGHT / (MAX_Z - MIN_Z);

        // Yamuna River band
        const [ryx, ryz] = worldToCanvas(166, MIN_Z);
        ctx.fillStyle = '#244e61';
        ctx.fillRect(ryx, ryz, 60 * scaleX, (MAX_Z - MIN_Z) * scaleZ);

        // Roads rendered from canonical worldData ROAD_SEGMENTS
        ctx.fillStyle = '#4b5260';
        for (const road of ROAD_SEGMENTS) {
          const [rx, rz] = worldToCanvas(road.x - road.width / 2, road.z - road.length / 2);
          ctx.fillRect(rx, rz, road.width * scaleX, road.length * scaleZ);
        }

        // India Gate Roundabout from canonical worldData
        const [igx, igz] = worldToCanvas(INDIA_GATE_ROUNDABOUT.x, INDIA_GATE_ROUNDABOUT.z);
        ctx.beginPath();
        ctx.ellipse(
          igx,
          igz,
          INDIA_GATE_ROUNDABOUT.outerRadius * scaleX,
          INDIA_GATE_ROUNDABOUT.outerRadius * scaleZ,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = '#3d6b3c';
        ctx.beginPath();
        ctx.ellipse(
          igx,
          igz,
          INDIA_GATE_ROUNDABOUT.innerGrassRadius * scaleX,
          INDIA_GATE_ROUNDABOUT.innerGrassRadius * scaleZ,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Metro viaduct line
        const [mxLine, mzLine] = worldToCanvas(126, MIN_Z);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mxLine, mzLine);
        ctx.lineTo(mxLine, MAP_HEIGHT);
        ctx.stroke();

        // Landmarks: Red Fort, Chandni Chowk Market, India Gate, Delhi Mall, Raisina Secretariat
        const [rfx, rfz] = worldToCanvas(-76, -389);
        ctx.fillStyle = '#a84e38';
        ctx.fillRect(rfx, rfz, 152 * scaleX, 96 * scaleZ);

        const [ccx, ccz] = worldToCanvas(-156, -265);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ccx + 4, ccz - 2, 120 * scaleX, 3);

        ctx.fillStyle = '#d5a87a';
        ctx.fillRect(igx - 4, igz - 2.5, 8, 5);

        const [mallX, mallZ] = worldToCanvas(-184, 42);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(mallX, mallZ, 26 * scaleX, 46 * scaleZ);

        const [secX, secZ] = worldToCanvas(-85, 170);
        ctx.fillStyle = '#c9976c';
        ctx.fillRect(secX, secZ, 170 * scaleX, 28 * scaleZ);

        // Road-graph route guidance to custom waypoint or active mission
        const routeGoal = customWaypoint
          ? customWaypoint.pos
          : activeMission
            ? activeMission.targetPos
            : null;
        if (routeGoal) {
          const route = findRoadRoute(
            worldRuntime.player.x,
            worldRuntime.player.z,
            routeGoal[0],
            routeGoal[2]
          );
          if (route.length >= 2) {
            ctx.save();
            ctx.strokeStyle = customWaypoint ? '#2dd4bf' : '#38bdf8';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            route.forEach(([wx, wz], idx) => {
              const [cx, cy] = worldToCanvas(wx, wz);
              if (idx === 0) ctx.moveTo(cx, cy);
              else ctx.lineTo(cx, cy);
            });
            ctx.stroke();
            ctx.restore();
          }
        }

        // Parked & moving vehicle blips
        for (const blip of worldRuntime.trafficBlips) {
          if (!blip) continue;
          const [bx, bz] = worldToCanvas(blip.x, blip.z);
          if (blip.parked) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(bx - 2.4, bz - 2.4, 4.8, 4.8);
          } else {
            ctx.fillStyle =
              blip.kind === 'auto' ? '#22c55e' : blip.kind === 'bus' ? '#ef4444' : '#94a3b8';
            ctx.beginPath();
            ctx.arc(bx, bz, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Active mission & custom waypoint beacons
        if (customWaypoint) {
          const [wx, wz] = worldToCanvas(customWaypoint.pos[0], customWaypoint.pos[2]);
          ctx.strokeStyle = '#2dd4bf';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(wx, wz, 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (activeMission) {
          const [mx, mz] = worldToCanvas(
            activeMission.targetPos[0],
            activeMission.targetPos[2]
          );
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(mx, mz, 5.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(mx, mz, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Player arrow
        const [px, pz] = worldToCanvas(worldRuntime.player.x, worldRuntime.player.z);
        ctx.save();
        ctx.translate(px, pz);
        ctx.rotate(-worldRuntime.player.yaw);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(4, 4.5);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [activeMission, customWaypoint]);

  return (
    <div className="hud-minimap-frame">
      <canvas ref={canvasRef} width={MAP_WIDTH} height={MAP_HEIGHT} />
      <div className="hud-minimap-label">RED FORT • DELHI • METRO • NOIDA</div>
    </div>
  );
}
