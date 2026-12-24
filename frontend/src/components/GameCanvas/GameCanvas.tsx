import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { configureAssetLoaders, disposeRendererAssetCache } from '../../game/assets/assetLoader';
import { disposeSharedPbrMaterials } from '../../game/environment/pbrMaterials';
import { GameEngine } from '../../game/engine/GameEngine';
import { detectDeviceCapabilities } from '../../game/platform/deviceCapabilities';
import { resolveQualityPreset } from '../../game/platform/qualityPresets';
import { gameInput } from '../../game/systems/InputManager';
import { useGameStore } from '../../stores/gameStore';

function ViewportResizeSync() {
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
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
      const preset = resolveQualityPreset(graphicsQuality, renderScale, caps, baseDpr);
      setDpr(preset.dpr);

      const width = Math.max(1, window.visualViewport?.width ?? window.innerWidth ?? 1280);
      const height = Math.max(1, window.visualViewport?.height ?? window.innerHeight ?? 720);
      setSize(width, height);
      gl.setPixelRatio(preset.dpr);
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
  }, [graphicsQuality, renderScale, setDpr, gl, camera, setSize]);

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
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);
  const wasLockedRef = useRef(false);
  const programmaticUnlockRef = useRef(false);
  const [contextLost, setContextLost] = useState(false);

  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const setPointerLocked = useGameStore((s) => s.setPointerLocked);
  const setPaused = useGameStore((s) => s.setPaused);
  const effectivePaused = screen !== 'playing' || isPaused;

  const qualityPreset = useMemo(() => {
    const baseDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities(), baseDpr);
  }, [graphicsQuality, renderScale]);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      cleanupContextListenersRef.current = null;
      if (glRef.current) {
        disposeSharedPbrMaterials(glRef.current);
        disposeRendererAssetCache(glRef.current);
        glRef.current = null;
      }
    };
  }, []);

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
        {contextLost ? (
          <div className="canvas-fallback" role="alert">
            <h2>WebGL Context Interrupted</h2>
            <p>
              Graphics memory was reclaimed by the browser. Waiting for automatic recovery, or reload
              the page if it persists.
            </p>
          </div>
        ) : null}
        <Canvas
          shadows={qualityPreset.shadows}
          dpr={qualityPreset.dpr}
          gl={{
            antialias: graphicsQuality !== 'low',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08
          }}
          camera={{ fov: 58, near: 0.1, far: 1200, position: [0, 3.5, 31] }}
          onCreated={({ gl }) => {
            glRef.current = gl;
            configureAssetLoaders(gl);
            cleanupContextListenersRef.current?.();

            const canvasEl = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
              configureAssetLoaders(gl);
            };
            canvasEl.addEventListener('webglcontextlost', handleLost, false);
            canvasEl.addEventListener('webglcontextrestored', handleRestored, false);
            cleanupContextListenersRef.current = () => {
              canvasEl.removeEventListener('webglcontextlost', handleLost, false);
              canvasEl.removeEventListener('webglcontextrestored', handleRestored, false);
            };
          }}
        >
          <ViewportResizeSync />
          <GameEngine />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
