import { ReactNode } from 'react';
import { Physics } from '@react-three/rapier';
import { useGameStore } from '../../stores/gameStore';

interface PhysicsWorldProps {
  children: ReactNode;
}

export function PhysicsWorld({ children }: PhysicsWorldProps) {
  const isPaused = useGameStore((state) => state.isPaused);

  return (
    <Physics gravity={[0, -22, 0]} timeStep={1 / 60} paused={isPaused}>
      {children}
    </Physics>
  );
}
