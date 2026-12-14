import { useEffect } from 'react';
import { useGameStore } from '../../stores/gameStore';
import { DelhiEnvironment } from '../environment/DelhiEnvironment';
import { MissionManager } from '../missions/MissionManager';
import { MarketCrowdSystem } from '../npc/MarketCrowdSystem';
import { PedestrianSystem } from '../npc/PedestrianSystem';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { TrafficSystem } from '../traffic/TrafficSystem';
import { PlayerVehicle } from '../vehicles/PlayerVehicle';
import { KartavyaPathWorld } from '../world/KartavyaPathWorld';

export function GameEngine() {
  const cycleTimeOfDay = useGameStore((s) => s.cycleTimeOfDay);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyT' && !e.repeat) {
        cycleTimeOfDay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cycleTimeOfDay]);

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
