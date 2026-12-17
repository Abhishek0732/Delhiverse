import { Component, type ReactNode, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { GameEngine } from '../../game/engine/GameEngine';
import { gameInput } from '../../game/systems/InputManager';
import { useGameStore } from '../../stores/gameStore';

interface CanvasErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(err: unknown): CanvasErrorBoundaryState {
    const message = err instanceof Error ? err.message : 'Unable to initialize 3D WebGL view.';
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="canvas-fallback" role="alert">
          <h2>DelhiVerse 3D Renderer Unavailable</h2>
          <p>{this.state.message}</p>
          <p>Ensure WebGL is enabled in your browser and reload the page.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const wasLockedRef = useRef(false);
  const programmaticUnlockRef = useRef(false);

  const isPaused = useGameStore((s) => s.isPaused);
  const setPointerLocked = useGameStore((s) => s.setPointerLocked);
  const setPaused = useGameStore((s) => s.setPaused);

  useEffect(() => {
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement !== null;
      setPointerLocked(locked);

      if (wasLockedRef.current && !locked) {
        if (programmaticUnlockRef.current) {
          programmaticUnlockRef.current = false;
        } else {
          // Pressing Esc or losing focus while pointer-locked releases lock; pause immediately
          gameInput.notifyPointerUnlocked();
          if (!useGameStore.getState().isPaused) {
            setPaused(true);
          }
        }
      }
      wasLockedRef.current = locked;
    };

    const onPointerLockError = () => {
      setPointerLocked(false);
      wasLockedRef.current = false;
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
    };
  }, [setPointerLocked, setPaused]);

  useEffect(() => {
    if (isPaused && document.pointerLockElement) {
      programmaticUnlockRef.current = true;
      document.exitPointerLock?.();
    }
  }, [isPaused]);

  const handleCanvasClick = () => {
    const canvas = containerRef.current?.querySelector('canvas');
    if (canvas && document.pointerLockElement !== canvas && !useGameStore.getState().isPaused) {
      try {
        const result = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (result && typeof result.catch === 'function') {
          void result.catch(() => undefined);
        }
      } catch {
        // Ignore pointer lock rejection when browser blocks unprompted requests
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="game-canvas-wrapper"
      onClick={handleCanvasClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <CanvasErrorBoundary>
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
      </CanvasErrorBoundary>
    </div>
  );
}
