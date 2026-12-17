import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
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
  const isPaused = useGameStore((s) => s.isPaused);

  useEffect(() => {
    gameInput.setHotkeys({
      onTogglePause: () => useGameStore.getState().togglePaused(),
      onToggleDebug: () => useGameStore.getState().toggleDebug(),
      onCycleTime: () => useGameStore.getState().cycleTimeOfDay(),
      onStartMission: () => {
        const state = useGameStore.getState();
        if (!state.activeMission && !state.isPaused) {
          state.startMission(selectNextMission(state.completedMissionIds));
        }
      },
      onNextRadio: () => {
        const state = useGameStore.getState();
        if (state.mode === 'driving') {
          state.nextRadioTrack();
        }
      },
      onToggleMute: () => useGameStore.getState().toggleMuted(),
      onHornStart: () => {
        const state = useGameStore.getState();
        if (state.mode === 'driving' && !state.isPaused) {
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
      onUserGesture: () => audioManager.unlock()
    });

    const detach = gameInput.attach(gl.domElement);
    return () => {
      detach();
      gameInput.setHotkeys({});
    };
  }, [gl.domElement]);

  useEffect(() => {
    gameInput.setPaused(isPaused);
  }, [isPaused]);

  return (
    <>
      <DelhiEnvironment />
      <PhysicsWorld>
        <KartavyaPathWorld />
        <PlayerController />
        <PlayerVehicle />
        <TrafficSystem />
        <PedestrianSystem />
        <MarketCrowdSystem />
        <MissionManager />
      </PhysicsWorld>
    </>
  );
}
