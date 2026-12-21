import { useEffect, useRef, useState } from 'react';
import { CENTRAL_DELHI_MISSIONS } from '../../game/missions/missionDefs';
import { worldRuntime } from '../../game/systems/worldRuntime';
import { findRoadRoute, computeRouteDistance, resolveWaypointLabel } from '../../game/world/roadGraph';
import {
  BUS_STOP_SHELTERS,
  INDIA_GATE_ROUNDABOUT,
  ROAD_SEGMENTS,
  WORLD_BOUNDS
} from '../../game/world/worldData';
import { useGameStore } from '../../stores/gameStore';
import { GameButton } from '../ui/GameButton';
import { ModalShell } from '../ui/ModalShell';

const CANVAS_W = 760;
const CANVAS_H = 440;
const { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z } = WORLD_BOUNDS;

const LANDMARKS: Array<{ label: string; x: number; z: number; color: string }> = [
  { label: 'India Gate', x: 0, z: -95, color: '#eab364' },
  { label: 'Red Fort', x: 0, z: -310, color: '#f87171' },
  { label: 'Chandni Chowk', x: -84, z: -256, color: '#fbbf24' },
  { label: 'Delhi Mall', x: -165, z: 65, color: '#f472b6' },
  { label: 'Delhi Metro', x: 118, z: -15, color: '#38bdf8' },
  { label: 'Yamuna Bridge', x: 196, z: -15, color: '#2dd4bf' },
  { label: 'Noida Sec 18', x: 268, z: -15, color: '#a78bfa' },
  { label: 'Raisina Hill', x: 0, z: 184, color: '#d6a97a' }
];

function worldToMap(wx: number, wz: number): [number, number] {
  return [
    ((wx - MIN_X) / (MAX_X - MIN_X)) * CANVAS_W,
    ((wz - MIN_Z) / (MAX_Z - MIN_Z)) * CANVAS_H
  ];
}

function mapToWorld(cx: number, cy: number): [number, number] {
  return [
    MIN_X + (cx / CANVAS_W) * (MAX_X - MIN_X),
    MIN_Z + (cy / CANVAS_H) * (MAX_Z - MIN_Z)
  ];
}

export function WorldMapModal({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screen = useGameStore((s) => s.screen);
  const activeMission = useGameStore((s) => s.activeMission);
  const customWaypoint = useGameStore((s) => s.customWaypoint);
  const setCustomWaypoint = useGameStore((s) => s.setCustomWaypoint);
  const startMission = useGameStore((s) => s.startMission);
  const startNewGame = useGameStore((s) => s.startNewGame);

  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(
    activeMission?.id ?? null
  );
  const [routeDistanceM, setRouteDistanceM] = useState<number | null>(null);
  const cachedRouteRef = useRef<Array<[number, number]>>([]);
  const lastRouteAtRef = useRef(0);
  const lastTargetKeyRef = useRef<string>('');
  const cachedTrafficRef = useRef<Array<{ x: number; z: number; parked: boolean }>>([]);
  const lastTrafficAtRef = useRef(0);

  useEffect(() => {
    let rafId = 0;
    const draw = (nowMs: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#111010';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        const scaleX = CANVAS_W / (MAX_X - MIN_X);
        const scaleZ = CANVAS_H / (MAX_Z - MIN_Z);

        // Subtle coordinate grid
        ctx.strokeStyle = 'rgba(234, 179, 100, 0.06)';
        ctx.lineWidth = 1;
        for (let x = 0; x < CANVAS_W; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, CANVAS_H);
          ctx.stroke();
        }
        for (let y = 0; y < CANVAS_H; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(CANVAS_W, y);
          ctx.stroke();
        }

        // Yamuna River
        const [ryx, ryz] = worldToMap(166, MIN_Z);
        ctx.fillStyle = '#1b3f4e';
        ctx.fillRect(ryx, ryz, 60 * scaleX, (MAX_Z - MIN_Z) * scaleZ);

        // Roads
        ctx.fillStyle = '#3a3f4a';
        for (const road of ROAD_SEGMENTS) {
          const [rx, rz] = worldToMap(road.x - road.width / 2, road.z - road.length / 2);
          ctx.fillRect(rx, rz, road.width * scaleX, road.length * scaleZ);
        }

        // India Gate Roundabout
        const [igx, igz] = worldToMap(INDIA_GATE_ROUNDABOUT.x, INDIA_GATE_ROUNDABOUT.z);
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

        // Bus Stop Shelters
        ctx.fillStyle = '#dc2626';
        for (const stop of BUS_STOP_SHELTERS) {
          const [sx, sz] = worldToMap(stop.pos[0], stop.pos[2]);
          ctx.fillRect(sx - 2.5, sz - 2.5, 5, 5);
        }

        // Landmarks + Labels
        ctx.font = '600 11px system-ui, sans-serif';
        for (const lm of LANDMARKS) {
          const [lx, lz] = worldToMap(lm.x, lm.z);
          ctx.fillStyle = lm.color;
          ctx.beginPath();
          ctx.arc(lx, lz, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(245, 241, 234, 0.88)';
          ctx.fillText(lm.label, lx + 7, lz + 4);
        }

        // Live Traffic Blips (throttled to ~4 Hz to avoid per-frame copying)
        if (nowMs - lastTrafficAtRef.current >= 250) {
          lastTrafficAtRef.current = nowMs;
          cachedTrafficRef.current = worldRuntime.trafficBlips
            .filter(Boolean)
            .map((b) => ({ x: b.x, z: b.z, parked: b.parked }));
        }
        for (const blip of cachedTrafficRef.current) {
          const [bx, bz] = worldToMap(blip.x, blip.z);
          ctx.fillStyle = blip.parked ? '#facc15' : 'rgba(148, 163, 184, 0.8)';
          ctx.fillRect(bx - 1.8, bz - 1.8, 3.6, 3.6);
        }

        // Mission Start Markers
        for (const m of CENTRAL_DELHI_MISSIONS) {
          const [mx, mz] = worldToMap(m.startPos[0], m.startPos[2]);
          const isSelected = m.id === selectedMissionId || m.id === activeMission?.id;
          ctx.fillStyle = isSelected ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)';
          ctx.beginPath();
          ctx.arc(mx, mz, isSelected ? 6 : 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Route guidance to custom waypoint or active mission (throttled ~4 Hz, immediate on target change)
        const routeTarget = customWaypoint
          ? customWaypoint.pos
          : activeMission
            ? activeMission.targetPos
            : null;
        if (routeTarget) {
          const targetKey = `${routeTarget[0].toFixed(1)},${routeTarget[2].toFixed(1)}`;
          if (targetKey !== lastTargetKeyRef.current || nowMs - lastRouteAtRef.current >= 240) {
            lastTargetKeyRef.current = targetKey;
            lastRouteAtRef.current = nowMs;
            const computed = findRoadRoute(
              worldRuntime.player.x,
              worldRuntime.player.z,
              routeTarget[0],
              routeTarget[2]
            );
            cachedRouteRef.current = computed;
            const roadDist = computeRouteDistance(computed);
            setRouteDistanceM((prev) => (prev === roadDist ? prev : roadDist));
          }

          const route = cachedRouteRef.current;
          if (route.length >= 2) {
            ctx.save();
            ctx.strokeStyle = customWaypoint ? '#2dd4bf' : '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            route.forEach(([rx, rz], idx) => {
              const [cx, cy] = worldToMap(rx, rz);
              if (idx === 0) ctx.moveTo(cx, cy);
              else ctx.lineTo(cx, cy);
            });
            ctx.stroke();
            ctx.restore();
          }
          const [tx, tz] = worldToMap(routeTarget[0], routeTarget[2]);
          ctx.strokeStyle = customWaypoint ? '#2dd4bf' : '#fbbf24';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(tx, tz, 8, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          lastTargetKeyRef.current = '';
          cachedRouteRef.current = [];
          setRouteDistanceM((prev) => (prev === null ? prev : null));
        }

        // Directional Player Heading Arrow
        const [px, py] = worldToMap(worldRuntime.player.x, worldRuntime.player.z);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-worldRuntime.player.yaw);
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 5.5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0d0c0b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [activeMission, customWaypoint, selectedMissionId]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const [wx, wz] = mapToWorld(cx, cy);
    const { label, coordsText } = resolveWaypointLabel(wx, wz);
    setCustomWaypoint({
      label: `${label} (${coordsText})`,
      pos: [wx, 0, wz]
    });
  };

  const selectedMission = CENTRAL_DELHI_MISSIONS.find((m) => m.id === selectedMissionId);

  return (
    <ModalShell
      eyebrow="DELHI NCR NAVIGATION"
      title="World Map"
      ariaLabel="DelhiVerse World Map"
      onBack={onBack}
      className="dv-map-modal"
    >
      <div className="dv-map-layout">
        <div className="dv-map-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onClick={handleCanvasClick}
            className="dv-map-canvas"
          />
          <div className="dv-map-legend">
            <span><i style={{ background: '#4ade80' }} /> Player</span>
            <span><i style={{ background: '#fbbf24' }} /> Mission</span>
            <span><i style={{ background: '#2dd4bf' }} /> Custom Waypoint (Click map to place)</span>
            <span><i style={{ background: '#dc2626' }} /> Bus Stop</span>
          </div>
        </div>

        <div className="dv-map-sidebar">
          <div className="hud-eyebrow">ACTIVE NAVIGATION</div>
          <p className="menu-body-copy" style={{ margin: '6px 0 12px' }}>
            {customWaypoint
              ? `Routing to ${customWaypoint.label}${routeDistanceM !== null ? ` • ${routeDistanceM}m` : ''}`
              : activeMission
                ? `Active Mission: ${activeMission.targetLabel}${routeDistanceM !== null ? ` • ${routeDistanceM}m` : ''}`
                : 'Click or tap anywhere on the map to drop a navigation waypoint.'}
          </p>
          {customWaypoint && (
            <GameButton variant="ghost" onClick={() => setCustomWaypoint(null)}>
              Clear Waypoint
            </GameButton>
          )}

          <div className="hud-eyebrow" style={{ marginTop: 16 }}>
            QUICK MISSION JUMP
          </div>
          <div className="dv-map-mission-list">
            {CENTRAL_DELHI_MISSIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`dv-map-mission-item ${selectedMissionId === m.id ? 'active' : ''}`}
                onClick={() => setSelectedMissionId(m.id)}
              >
                <span>{m.title}</span>
                <small>₹{m.rewardRupees}</small>
              </button>
            ))}
          </div>

          {selectedMission && (
            <div className="dv-map-selected-card">
              <strong>{selectedMission.title}</strong>
              <p>{selectedMission.description}</p>
              <GameButton
                variant="primary"
                onClick={() => {
                  if (screen !== 'playing') {
                    startNewGame();
                  }
                  startMission(selectedMission);
                }}
              >
                {screen === 'playing' ? 'Start Mission' : 'Launch & Start'}
              </GameButton>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
