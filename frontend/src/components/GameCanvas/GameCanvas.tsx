import { Component, type ReactNode, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GameEngine } from '../../game/engine/GameEngine';
import { detectDeviceCapabilities } from '../../game/platform/deviceCapabilities';
import { gameInput } from '../../game/systems/InputManager';
import { useGameStore } from '../../stores/gameStore';

function ViewportResizeSync() {
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const setSize = useThree((s) => s.setSize);

  useEffect(() => {
    let rafId = 0;

    const syncViewport = () => {
      const baseDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const caps = detectDeviceCapabilities();
      const maxDpr = caps.isMobileOrTabletSize && caps.hasTouch ? 1.65 : 2;
      const targetDpr = Math.min(maxDpr, Math.max(0.5, baseDpr * renderScale));
      setDpr(targetDpr);

      const width = Math.max(1, window.visualViewport?.width ?? window.innerWidth ?? 1280);
      const height = Math.max(1, window.visualViewport?.height ?? window.innerHeight ?? 720);
      setSize(width, height);
      gl.setPixelRatio(targetDpr);
      gl.setSize(width, height, false);
      if ('aspect' in camera && typeof camera.updateProjectionMatrix === 'function') {
        (camera as THREE.PerspectiveCamera).aspect = width / height;
        camera.updateProjectionMatrix();
      }
    };

    const scheduleSync = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncViewport);
    };

    syncViewport();
    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', scheduleSync);
    window.visualViewport?.addEventListener('resize', scheduleSync);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      window.visualViewport?.removeEventListener('resize', scheduleSync);
    };
  }, [renderScale, setDpr, gl, camera, setSize]);

  return null;
}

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

  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const setPointerLocked = useGameStore((s) => s.setPointerLocked);
  const setPaused = useGameStore((s) => s.setPaused);
  const effectivePaused = screen !== 'playing' || isPaused;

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
          const st = useGameStore.getState();
          if (st.screen === 'playing' && !st.isPaused) {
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
    if (effectivePaused && document.pointerLockElement) {
      programmaticUnlockRef.current = true;
      document.exitPointerLock?.();
    }
  }, [effectivePaused]);

  const handleCanvasClick = () => {
    if (detectDeviceCapabilities().isCoarsePointer) return;
    const canvas = containerRef.current?.querySelector('canvas');
    const st = useGameStore.getState();
    if (
      canvas &&
      document.pointerLockElement !== canvas &&
      st.screen === 'playing' &&
      !st.isPaused
    ) {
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
          shadows={graphicsQuality !== 'low'}
          dpr={renderScale}
          gl={{
            antialias: graphicsQuality !== 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02
          }}
          camera={{ fov: 58, near: 0.1, far: 1200, position: [0, 3.5, 31] }}
        >
          <ViewportResizeSync />
          <GameEngine />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
