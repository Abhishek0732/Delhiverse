import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore } from '../../stores/gameStore';
import { audioManager } from '../audio/AudioManager';
import { DelhiEnvironment } from '../environment/DelhiEnvironment';
import { selectNextMission } from '../missions/missionDefs';
import { MissionManager } from '../missions/MissionManager';
import { MarketCrowdSystem } from '../npc/MarketCrowdSystem';
import { PedestrianSystem } from '../npc/PedestrianSystem';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { gameInput } from '../systems/InputManager';
import { worldRuntime } from '../systems/worldRuntime';
import { TrafficSystem } from '../traffic/TrafficSystem';
import { PlayerVehicle } from '../vehicles/PlayerVehicle';
import { KartavyaPathWorld } from '../world/KartavyaPathWorld';

export function GameEngine() {
  const { gl } = useThree();
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const sessionId = useGameStore((s) => s.sessionId);
  const effectivePaused = screen !== 'playing' || isPaused;
  const perfAccumRef = useRef(0);
  const audioAccumRef = useRef(0);
  const readyStateRef = useRef({ sessionId: 0, frames: 0, notified: false });

  useEffect(() => {
    if (screen !== 'playing') return;
    readyStateRef.current = { sessionId, frames: 0, notified: false };
    useGameStore.getState().setWorldReady(sessionId, 45, false);
  }, [screen, sessionId]);

  useFrame((_, delta) => {
    if (
      screen === 'playing' &&
      !readyStateRef.current.notified &&
      readyStateRef.current.sessionId === sessionId
    ) {
      if (worldRuntime.vehicles.length > 0) {
        readyStateRef.current.frames += 1;
        if (readyStateRef.current.frames >= 3) {
          readyStateRef.current.notified = true;
          worldRuntime.physicsStepped = true;
          worldRuntime.readySessionId = sessionId;
          useGameStore.getState().setWorldReady(sessionId, 100, true);
        }
      }
    }
    perfAccumRef.current += delta;
    if (perfAccumRef.current >= 0.5) {
      perfAccumRef.current = 0;
      worldRuntime.renderInfo.calls = gl.info.render.calls;
      worldRuntime.renderInfo.triangles = gl.info.render.triangles;
    }

    audioAccumRef.current += delta;
    if (audioAccumRef.current >= 0.12) {
      audioAccumRef.current = 0;
      if (!effectivePaused) {
        const px = worldRuntime.player.x;
        const pz = worldRuntime.player.z;
        let bestDistSq = 55 * 55;
        let bestVehX: number | null = null;
        let bestVehZ: number | null = null;
        let bestVehSpeed = 0;

        for (let i = 0; i < worldRuntime.vehicles.length; i++) {
          const v = worldRuntime.vehicles[i];
          if (v.hiddenWhileDriven || v.behavior !== 'ai' || v.speed < 0.8) continue;
          const dSq = (v.x - px) * (v.x - px) + (v.z - pz) * (v.z - pz);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestVehX = v.x;
            bestVehZ = v.z;
            bestVehSpeed = v.speed;
          }
        }

        audioManager.updateSpatialAmbience(
          px,
          pz,
          worldRuntime.camera.yaw,
          bestVehX,
          bestVehZ,
          bestVehSpeed,
          useGameStore.getState().currentDistrict
        );
      }
    }
  });

  useEffect(() => {
    gameInput.setHotkeys({
      onTogglePause: () => useGameStore.getState().togglePaused(),
      onToggleDebug: () => {
        if (useGameStore.getState().screen === 'playing') {
          useGameStore.getState().toggleDebug();
        }
      },
      onCycleTime: () => {
        const st = useGameStore.getState();
        if (st.screen === 'playing' && !st.isPaused) {
          st.cycleTimeOfDay();
        }
      },
      onCycleWeather: () => {
        const st = useGameStore.getState();
        if (st.screen === 'playing' && !st.isPaused) {
          st.cycleWeather();
        }
      },
      onStartMission: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.activeMission && !state.isPaused) {
          state.startMission(selectNextMission(state.completedMissionIds));
        }
      },
      onNextRadio: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.isPaused && state.mode === 'driving') {
          state.nextRadioTrack();
        }
      },
      onToggleMute: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.isPaused) {
          state.toggleMuted();
        }
      },
      onToggleCameraMode: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.isPaused && state.mode === 'driving') {
          state.toggleCameraMode();
        }
      },
      onToggleGarage: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.isPaused) {
          state.setPaused(true);
          state.setMenuSubpanel('garage');
        }
      },
      onHornStart: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && state.mode === 'driving' && !state.isPaused) {
          worldRuntime.hornActive = true;
          state.setHonking(true);
          audioManager.startHorn(worldRuntime.activeVehicleKind);
        }
      },
      onHornStop: () => {
        worldRuntime.hornActive = false;
        audioManager.stopHorn();
        const state = useGameStore.getState();
        if (state.isHonking) {
          state.setHonking(false);
        }
      },
      onUserGesture: () => audioManager.unlock(),
      onBackgroundHide: () => {
        const state = useGameStore.getState();
        if (state.screen === 'playing' && !state.isPaused) {
          state.setPaused(true);
        }
      }
    });

    const detach = gameInput.attach(gl.domElement);
    return () => {
      detach();
      gameInput.setHotkeys({});
    };
  }, [gl.domElement]);

  useEffect(() => {
    gameInput.setPaused(effectivePaused);
  }, [effectivePaused]);

  return (
    <>
      <DelhiEnvironment />
      <PhysicsWorld>
        <KartavyaPathWorld />
        <PlayerController />
        <PlayerVehicle />
        {screen === 'playing' && (
          <>
            <TrafficSystem key={`traffic-${sessionId}`} />
            <PedestrianSystem key={`peds-${sessionId}`} />
            <MarketCrowdSystem key={`crowd-${sessionId}`} />
            <MissionManager />
          </>
        )}
      </PhysicsWorld>
    </>
  );
}
