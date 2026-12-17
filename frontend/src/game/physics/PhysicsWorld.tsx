import { ReactNode } from 'react';
import { Physics } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';

interface PhysicsWorldProps {
  children: ReactNode;
}

export function PhysicsWorld({ children }: PhysicsWorldProps) {
  const screen = useGameStore((state) => state.screen);
  const isPaused = useGameStore((state) => state.isPaused);
  const paused = screen !== 'playing' || isPaused;

  return (
    <Physics gravity={[0, -22, 0]} timeStep={1 / 60} paused={paused}>
      {children}
    </Physics>
  );
}
