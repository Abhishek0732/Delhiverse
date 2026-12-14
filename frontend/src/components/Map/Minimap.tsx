import { useEffect, useRef } from 'react';
import { useGameStore } from '../../stores/gameStore';
import { worldRuntime } from '../../game/systems/worldRuntime';

const MAP_WIDTH = 204;
const MAP_HEIGHT = 180;
const MIN_X = -205;
const MAX_X = 345; // 550m wide (Delhi Mall to Noida Sector 18)
const MIN_Z = -395;
const MAX_Z = 210; // 605m tall (Red Fort to Raisina Hill)

function worldToCanvas(wx: number, wz: number): [number, number] {
  const cx = ((wx - MIN_X) / (MAX_X - MIN_X)) * MAP_WIDTH;
  const cy = ((wz - MIN_Z) / (MAX_Z - MIN_Z)) * MAP_HEIGHT;
  return [cx, cy];
}

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeMission = useGameStore((s) => s.activeMission);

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

        // Roads
        ctx.fillStyle = '#4b5260';

        // Kartavya Path + Netaji Subhash Marg North to Red Fort
        const [kx, kz] = worldToCanvas(-12, -281);
        ctx.fillRect(kx, kz, 24 * scaleX, 466 * scaleZ);

        // Janpath + East Extension + Yamuna Bridge + Noida Road + Janpath Market West
        const [jx, jz] = worldToCanvas(-174, -24);
        ctx.fillRect(jx, jz, 504 * scaleX, 18 * scaleZ);

        // Chandni Chowk Bazaar west of Red Fort
        const [ccx, ccz] = worldToCanvas(-156, -265);
        ctx.fillRect(ccx, ccz, 144 * scaleX, 18 * scaleZ);

        // Rafi Marg + West Extension to Delhi Mall
        const [rx, rz] = worldToCanvas(-166, 56);
        ctx.fillRect(rx, rz, 282 * scaleX, 18 * scaleZ);

        // Outer avenues & rings
        const [wx, wz] = worldToCanvas(-108, -165);
        ctx.fillRect(wx, wz, 18 * scaleX, 326 * scaleZ);
        const [ex, ez] = worldToCanvas(90, -165);
        ctx.fillRect(ex, ez, 18 * scaleX, 326 * scaleZ);
        const [nx, nz] = worldToCanvas(-108, -165);
        ctx.fillRect(nx, nz, 216 * scaleX, 18 * scaleZ);
        const [sx, sz] = worldToCanvas(-108, 140);
        ctx.fillRect(sx, sz, 216 * scaleX, 18 * scaleZ);

        // Noida Expressway & Sector 18 link
        const [nox, noz] = worldToCanvas(265, -168);
        ctx.fillRect(nox, noz, 20 * scaleX, 326 * scaleZ);
        const [nsx, nsz] = worldToCanvas(232, 57);
        ctx.fillRect(nsx, nsz, 92 * scaleX, 16 * scaleZ);

        // India Gate Roundabout
        const [igx, igz] = worldToCanvas(0, -95);
        ctx.beginPath();
        ctx.ellipse(igx, igz, 54 * scaleX, 54 * scaleZ, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3d6b3c';
        ctx.beginPath();
        ctx.ellipse(igx, igz, 35 * scaleX, 35 * scaleZ, 0, 0, Math.PI * 2);
        ctx.fill();

        // Metro viaduct line
        const [mxLine, mzLine] = worldToCanvas(126, MIN_Z);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mxLine, mzLine);
        ctx.lineTo(mxLine, MAP_HEIGHT);
        ctx.stroke();

        // Landmarks: Red Fort, Chandni Chowk Market, India Gate, Delhi Mall
        const [rfx, rfz] = worldToCanvas(-76, -389);
        ctx.fillStyle = '#a84e38';
        ctx.fillRect(rfx, rfz, 152 * scaleX, 96 * scaleZ);

        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ccx + 4, ccz - 2, 120 * scaleX, 3);

        ctx.fillStyle = '#d5a87a';
        ctx.fillRect(igx - 4, igz - 2.5, 8, 5);

        const [mallX, mallZ] = worldToCanvas(-184, 42);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(mallX, mallZ, 26 * scaleX, 46 * scaleZ);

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

        // Active mission destination beacon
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
  }, [activeMission]);

  return (
    <div className="hud-minimap-frame">
      <canvas ref={canvasRef} width={MAP_WIDTH} height={MAP_HEIGHT} />
      <div className="hud-minimap-label">RED FORT • DELHI • METRO • NOIDA</div>
    </div>
  );
}
