import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { GameEngine } from '../../game/engine/GameEngine';
import { useGameStore } from '../../stores/gameStore';

export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const setPointerLocked = useGameStore((s) => s.setPointerLocked);
  const togglePaused = useGameStore((s) => s.togglePaused);

  useEffect(() => {
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement !== null;
      setPointerLocked(locked);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        togglePaused();
      }
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [setPointerLocked, togglePaused]);

  const handleCanvasClick = () => {
    const canvas = containerRef.current?.querySelector('canvas');
    if (canvas && document.pointerLockElement !== canvas && !useGameStore.getState().isPaused) {
      canvas.requestPointerLock?.();
    }
  };

  return (
    <div
      ref={containerRef}
      className="game-canvas-wrapper"
      onClick={handleCanvasClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02
        }}
        camera={{ fov: 58, near: 0.1, far: 1200, position: [0, 3.5, 31] }}
      >
        <GameEngine />
      </Canvas>
    </div>
  );
}
