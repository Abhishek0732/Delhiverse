import { useEffect, useRef, useState } from 'react';
import { audioManager } from '../../game/audio/AudioManager';
import {
  isFullscreenActive,
  isFullscreenSupported,
  toggleFullscreenMode
} from '../../game/platform/mobileDisplay';
import { gameInput } from '../../game/systems/InputManager';
import { useGameStore } from '../../stores/gameStore';

interface TouchControlsProps {
  opacity: number;
  joystickScale: number;
}

function VirtualJoystick({
  scale,
  opacity
}: {
  scale: number;
  opacity: number;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const maxRadius = 42 * scale;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    // +X right, +Y forward (screen up is negative dy)
    gameInput.setTouchAxes(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    gameInput.setTouchAxes(0, 0);
  };

  useEffect(() => {
    return () => {
      gameInput.setTouchAxes(0, 0);
    };
  }, []);

  const sizePx = Math.round(112 * scale);

  return (
    <div
      ref={baseRef}
      className={`touch-joystick-base ${knob.active ? 'active' : ''}`}
      style={{ width: sizePx, height: sizePx, opacity }}
      onPointerDown={(e) => {
        e.stopPropagation();
        audioManager.unlock();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      onLostPointerCapture={() => {
        resetStick();
      }}
      aria-label="Movement joystick"
    >
      <div
        className="touch-joystick-knob"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`
        }}
      />
    </div>
  );
}

function HoldTouchButton({
  label,
  className = '',
  onActiveChange,
  ariaLabel
}: {
  label: string;
  className?: string;
  onActiveChange: (active: boolean) => void;
  ariaLabel?: string;
}) {
  const pointerIdRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const release = () => {
    if (pointerIdRef.current === null && !pressed) return;
    pointerIdRef.current = null;
    setPressed(false);
    onActiveChange(false);
  };

  useEffect(() => {
    return () => {
      onActiveChange(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      type="button"
      aria-label={ariaLabel ?? label}
      className={`touch-btn ${className} ${pressed ? 'pressed' : ''}`}
      onPointerDown={(e) => {
        e.stopPropagation();
        audioManager.unlock();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setPressed(true);
        onActiveChange(true);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      {label}
    </button>
  );
}

export function TouchControls({ opacity, joystickScale }: TouchControlsProps) {
  const mode = useGameStore((s) => s.mode);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const sprintEnabled = useGameStore((s) => s.sprintEnabled);
  const toggleSprintEnabled = useGameStore((s) => s.toggleSprintEnabled);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const isMuted = useGameStore((s) => s.isMuted);
  const toggleMuted = useGameStore((s) => s.toggleMuted);
  const setPaused = useGameStore((s) => s.setPaused);
  const setMenuSubpanel = useGameStore((s) => s.setMenuSubpanel);
  const cycleTimeOfDay = useGameStore((s) => s.cycleTimeOfDay);
  const cycleWeather = useGameStore((s) => s.cycleWeather);

  // Track multi-touch camera drag & pinch zoom on the open touch surface
  const lookPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);

  useEffect(() => {
    const map = lookPointersRef.current;
    const clearLook = () => {
      map.clear();
      prevPinchDistRef.current = null;
    };
    window.addEventListener('blur', clearLook);
    document.addEventListener('visibilitychange', clearLook);
    return () => {
      window.removeEventListener('blur', clearLook);
      document.removeEventListener('visibilitychange', clearLook);
      clearLook();
    };
  }, []);

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    audioManager.unlock();
    lookPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (lookPointersRef.current.size === 2) {
      const pts = Array.from(lookPointersRef.current.values());
      prevPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointersRef.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lookPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (lookPointersRef.current.size === 1) {
      gameInput.addTouchLookDelta(dx * 1.45, dy * 1.45);
    } else if (lookPointersRef.current.size >= 2) {
      const pts = Array.from(lookPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (prevPinchDistRef.current !== null) {
        const delta = prevPinchDistRef.current - dist;
        if (Math.abs(delta) > 1.5) {
          gameInput.addTouchZoom(delta * 0.035);
        }
      }
      prevPinchDistRef.current = dist;
    }
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointersRef.current.delete(e.pointerId);
    if (lookPointersRef.current.size < 2) {
      prevPinchDistRef.current = null;
    }
  };

  const [fullscreenOn, setFullscreenOn] = useState(() => isFullscreenActive());
  const [sprintFeedback, setSprintFeedback] = useState<'SPRINT ON' | 'SPRINT OFF' | null>(null);
  const sprintFeedbackTimerRef = useRef<number | null>(null);
  const fullscreenSupported = isFullscreenSupported();

  useEffect(() => {
    return () => {
      if (sprintFeedbackTimerRef.current !== null) {
        window.clearTimeout(sprintFeedbackTimerRef.current);
      }
    };
  }, []);

  const handleSprintToggle = () => {
    audioManager.unlock();
    const next = toggleSprintEnabled();
    setSprintFeedback(next ? 'SPRINT ON' : 'SPRINT OFF');
    if (sprintFeedbackTimerRef.current !== null) {
      window.clearTimeout(sprintFeedbackTimerRef.current);
    }
    sprintFeedbackTimerRef.current = window.setTimeout(() => {
      setSprintFeedback(null);
      sprintFeedbackTimerRef.current = null;
    }, 1300);
  };

  useEffect(() => {
    const syncFullscreen = () => setFullscreenOn(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  return (
    <div className="touch-overlay">
      {/* Fullscreen touch camera-look & pinch-zoom surface underneath buttons */}
      <div
        className="touch-look-surface"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        onLostPointerCapture={handleLookEnd}
      />

      {/* Quick top-right touch action bar (Pause, Garage, Missions, Time, Weather, Mute, Fullscreen) */}
      <div className="touch-quick-bar" style={{ opacity }}>
        {fullscreenSupported && (
          <button
            type="button"
            className="touch-pill-btn"
            onClick={() => {
              audioManager.unlock();
              void toggleFullscreenMode().then((active) => setFullscreenOn(active));
            }}
          >
            {fullscreenOn ? 'Exit Full' : 'Full'}
          </button>
        )}
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            audioManager.unlock();
            toggleMuted();
          }}
        >
          {isMuted ? 'Unmute' : 'Mute'}
        </button>
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            audioManager.unlock();
            cycleTimeOfDay();
          }}
        >
          Time
        </button>
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            audioManager.unlock();
            cycleWeather();
          }}
        >
          Weather
        </button>
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            setPaused(true);
            setMenuSubpanel('map');
          }}
        >
          Map
        </button>
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            setPaused(true);
            setMenuSubpanel('garage');
          }}
        >
          Garage
        </button>
        <button
          type="button"
          className="touch-pill-btn"
          onClick={() => {
            setPaused(true);
            setMenuSubpanel('missions');
          }}
        >
          Missions
        </button>
        <button
          type="button"
          className="touch-pill-btn touch-pause-btn"
          onClick={() => setPaused(true)}
        >
          Pause
        </button>
      </div>

      {/* Bottom Controls: Walking vs Driving */}
      {mode === 'on-foot' ? (
        <div className="touch-bottom-row">
          <div className="touch-left-pad">
            <VirtualJoystick scale={joystickScale} opacity={opacity} />
          </div>

          <div className="touch-right-pad" style={{ opacity }}>
            {sprintFeedback && (
              <div
                className={`touch-sprint-feedback ${sprintEnabled ? 'active' : ''}`}
                role="status"
                aria-live="polite"
              >
                {sprintFeedback}
              </div>
            )}
            {interactionPrompt && (
              <button
                type="button"
                className="touch-btn touch-interact-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  gameInput.triggerAction('interact');
                }}
              >
                Enter
              </button>
            )}
            <button
              type="button"
              aria-pressed={sprintEnabled}
              aria-label={sprintEnabled ? 'Sprint ON, tap to turn off' : 'Sprint OFF, tap to turn on'}
              className={`touch-btn touch-sprint-toggle ${sprintEnabled ? 'active' : ''}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleSprintToggle();
              }}
            >
              <span className="touch-sprint-dot" aria-hidden="true" />
              <svg
                className="touch-sprint-icon"
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
              </svg>
              <span className="touch-sprint-state">{sprintEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <HoldTouchButton
              label="Jump"
              className="touch-primary"
              onActiveChange={(active) => gameInput.setTouchDirectional('jump', active)}
            />
          </div>
        </div>
      ) : (
        <div className="touch-bottom-row">
          <div className="touch-left-pad touch-steer-pad" style={{ opacity }}>
            <HoldTouchButton
              label="◀"
              ariaLabel="Steer left"
              className="touch-steer-btn"
              onActiveChange={(active) => gameInput.setTouchDirectional('left', active)}
            />
            <HoldTouchButton
              label="▶"
              ariaLabel="Steer right"
              className="touch-steer-btn"
              onActiveChange={(active) => gameInput.setTouchDirectional('right', active)}
            />
          </div>

          <div className="touch-right-pad touch-drive-pad" style={{ opacity }}>
            <div className="touch-drive-utility">
              <button
                type="button"
                className="touch-btn touch-small-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  toggleCameraMode();
                }}
              >
                {cameraMode === 'first-person' ? '3rd' : '1st'}
              </button>
              <button
                type="button"
                className="touch-btn touch-small-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  gameInput.triggerAction('reset');
                }}
              >
                Reset
              </button>
              <HoldTouchButton
                label="Horn"
                className="touch-small-btn"
                onActiveChange={(active) => gameInput.setTouchHorn(active)}
              />
              <button
                type="button"
                className="touch-btn touch-small-btn touch-exit-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  gameInput.triggerAction('interact');
                }}
              >
                Exit
              </button>
            </div>

            <div className="touch-pedals-row">
              <HoldTouchButton
                label="Park"
                className="touch-brake-btn"
                onActiveChange={(active) => gameInput.setTouchDirectional('jump', active)}
              />
              <HoldTouchButton
                label="Brake"
                className="touch-brake-btn"
                onActiveChange={(active) => gameInput.setTouchDirectional('backward', active)}
              />
              <HoldTouchButton
                label="Gas"
                className="touch-gas-btn"
                onActiveChange={(active) => gameInput.setTouchDirectional('forward', active)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
