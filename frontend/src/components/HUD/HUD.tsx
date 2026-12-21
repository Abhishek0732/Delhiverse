import { useEffect, useState } from 'react';
import { audioManager } from '../../game/audio/AudioManager';
import { CAR_RADIO_TRACKS } from '../../game/audio/musicTracks';
import { MISSION_TYPE_LABELS, selectNextMission } from '../../game/missions/missionDefs';
import {
  detectDeviceCapabilities,
  shouldShowTouchControls
} from '../../game/platform/deviceCapabilities';
import {
  enterMobileImmersiveMode,
  isFullscreenSupported,
  isIosSafariFamily,
  isStandaloneDisplayMode
} from '../../game/platform/mobileDisplay';
import { computeCompassHeading } from '../../game/systems/movementMath';
import { worldRuntime } from '../../game/systems/worldRuntime';
import { computeRouteDistance, findRoadRoute } from '../../game/world/roadGraph';
import { useGameStore, type TimeOfDay, type WeatherMode } from '../../stores/gameStore';
import { TouchControls } from '../Controls/TouchControls';
import { Minimap } from '../Map/Minimap';
import { MainMenu, PauseMenu } from '../Menus/GameMenus';
import { HudPanel } from '../ui/HudPanel';
import { ToastBanner } from '../ui/ToastBanner';

interface DebugTelemetry {
  x: number;
  y: number;
  z: number;
  yawDeg: number;
  grounded: boolean;
  speedMs: number;
  drawCalls: number;
  triangles: number;
  vehicles: number;
}

const TIME_LABELS: Record<TimeOfDay, string> = {
  golden: 'Golden Hour',
  dusk: 'Delhi Dusk',
  night: 'Night Lights'
};

const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear',
  haze: 'Haze',
  rain: 'Rain'
};

export function HUD() {
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const showDebug = useGameStore((s) => s.showDebug);
  const touchControlsMode = useGameStore((s) => s.settings.touchControlsMode);
  const touchControlOpacity = useGameStore((s) => s.settings.touchControlOpacity);
  const touchJoystickSize = useGameStore((s) => s.settings.touchJoystickSize);
  const mode = useGameStore((s) => s.mode);
  const activeVehicleLabel = useGameStore((s) => s.activeVehicleLabel);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const currentDistrict = useGameStore((s) => s.currentDistrict);
  const districtLabel = useGameStore((s) => s.districtLabel);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);
  const fps = useGameStore((s) => s.fps);
  const isSprinting = useGameStore((s) => s.isSprinting);
  const isMuted = useGameStore((s) => s.isMuted);
  const isAudioBlocked = useGameStore((s) => s.isAudioBlocked);
  const radioTrackIndex = useGameStore((s) => s.radioTrackIndex);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const vehicleGear = useGameStore((s) => s.vehicleGear);
  const vehicleRpm = useGameStore((s) => s.vehicleRpm);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const handbrakeActive = useGameStore((s) => s.handbrakeActive);
  const isHonking = useGameStore((s) => s.isHonking);
  const wallet = useGameStore((s) => s.wallet);
  const xp = useGameStore((s) => s.xp);
  const discoveredLocations = useGameStore((s) => s.discoveredLocations);
  const activeMission = useGameStore((s) => s.activeMission);
  const customWaypoint = useGameStore((s) => s.customWaypoint);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const missionBanner = useGameStore((s) => s.missionBanner);
  const toggleMuted = useGameStore((s) => s.toggleMuted);
  const nextRadioTrack = useGameStore((s) => s.nextRadioTrack);
  const startMission = useGameStore((s) => s.startMission);
  const cancelActiveMission = useGameStore((s) => s.cancelActiveMission);
  const clearMissionBanner = useGameStore((s) => s.clearMissionBanner);
  const setPaused = useGameStore((s) => s.setPaused);
  const setMenuSubpanel = useGameStore((s) => s.setMenuSubpanel);

  const currentTrack = CAR_RADIO_TRACKS[radioTrackIndex % CAR_RADIO_TRACKS.length];

  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [compass, setCompass] = useState(() => computeCompassHeading(worldRuntime.camera.yaw));
  const [destDistanceM, setDestDistanceM] = useState<number | null>(null);
  const [deviceCaps, setDeviceCaps] = useState(() => detectDeviceCapabilities());
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const updateCaps = () => {
      const next = detectDeviceCapabilities();
      setDeviceCaps(next);
      if (next.orientation === 'landscape') {
        setPortraitDismissed(false);
      }
    };
    window.addEventListener('resize', updateCaps);
    window.addEventListener('orientationchange', updateCaps);
    window.visualViewport?.addEventListener('resize', updateCaps);
    return () => {
      window.removeEventListener('resize', updateCaps);
      window.removeEventListener('orientationchange', updateCaps);
      window.visualViewport?.removeEventListener('resize', updateCaps);
    };
  }, []);

  const showTouch = shouldShowTouchControls(touchControlsMode, deviceCaps);
  const showPortraitPrompt =
    screen === 'playing' &&
    !isPaused &&
    deviceCaps.isMobileOrTabletSize &&
    deviceCaps.orientation === 'portrait' &&
    !portraitDismissed;
  const [debugInfo, setDebugInfo] = useState<DebugTelemetry>({
    x: 0,
    y: 1.5,
    z: 24,
    yawDeg: 180,
    grounded: true,
    speedMs: 0,
    drawCalls: 0,
    triangles: 0,
    vehicles: 0
  });

  // Auto-dismiss mission feedback toast after 4 seconds
  useEffect(() => {
    if (!missionBanner) return;
    const timer = window.setTimeout(() => clearMissionBanner(), 4000);
    return () => window.clearTimeout(timer);
  }, [missionBanner, clearMissionBanner]);

  // Update mission countdown display once per 250ms while playing and unpaused
  useEffect(() => {
    if (screen !== 'playing' || !activeMission || activeMission.timeLimitSec === null) {
      setRemainingSec(null);
      return;
    }
    const updateTimer = () => {
      const elapsed = (Date.now() - activeMission.startedAtMs) / 1000;
      setRemainingSec(Math.max(0, Math.ceil(activeMission.timeLimitSec! - elapsed)));
    };
    updateTimer();
    if (isPaused) return;
    const id = window.setInterval(updateTimer, 250);
    return () => window.clearInterval(id);
  }, [screen, activeMission, isPaused]);

  // Sample compass heading (~12 Hz) & road-route destination distance (~4 Hz) while playing
  useEffect(() => {
    if (screen !== 'playing' || isPaused) return;
    let ticks = 0;
    const updateCompass = () => {
      const next = computeCompassHeading(worldRuntime.camera.yaw);
      setCompass((prev) =>
        prev.degrees === next.degrees && prev.cardinal === next.cardinal ? prev : next
      );
      if (ticks % 3 === 0) {
        const goal = activeMission?.targetPos ?? customWaypoint?.pos ?? null;
        if (goal) {
          const route = findRoadRoute(
            worldRuntime.player.x,
            worldRuntime.player.z,
            goal[0],
            goal[2]
          );
          const dist = computeRouteDistance(route);
          setDestDistanceM((prev) => (prev === dist ? prev : dist));
        } else {
          setDestDistanceM((prev) => (prev === null ? prev : null));
        }
      }
      ticks += 1;
    };
    updateCompass();
    const id = window.setInterval(updateCompass, 85);
    return () => window.clearInterval(id);
  }, [screen, isPaused, activeMission, customWaypoint]);

  // Sample debug telemetry at 10 Hz only when the F3 debug panel is enabled
  useEffect(() => {
    if (screen !== 'playing' || !showDebug) return;
    const sample = () => {
      const src = mode === 'driving' ? worldRuntime.vehicle : worldRuntime.player;
      setDebugInfo({
        x: src.x,
        y: src.y,
        z: src.z,
        yawDeg: Math.round((src.yaw * 180) / Math.PI),
        grounded: worldRuntime.playerGrounded,
        speedMs: mode === 'driving' ? worldRuntime.vehicleSpeedMs : 0,
        drawCalls: worldRuntime.renderInfo.calls,
        triangles: worldRuntime.renderInfo.triangles,
        vehicles: worldRuntime.vehicles.length
      });
    };
    sample();
    const id = window.setInterval(sample, 100);
    return () => window.clearInterval(id);
  }, [screen, showDebug, mode]);

  if (screen !== 'playing') {
    return <MainMenu />;
  }

  return (
    <div className={`hud-overlay ${showTouch ? 'hud-touch-active' : ''}`}>
      {/* Top Row: District + Mission Objective (left), Compass (center), Wallet / Discovery / FPS (right) */}
      <div className="hud-top-row">
        <div className="hud-left-stack">
          <div className="hud-card">
            <div className="hud-eyebrow">
              DELHIVERSE • {TIME_LABELS[timeOfDay].toUpperCase()} [T] •{' '}
              {WEATHER_LABELS[weather].toUpperCase()} [V]
            </div>
            <div className="hud-district">{districtLabel}</div>
          </div>

          {activeMission ? (
            <HudPanel framed className="hud-mission-card">
              <div className="hud-mission-head">
                <div className="hud-eyebrow">
                  {MISSION_TYPE_LABELS[activeMission.type].toUpperCase()} •{' '}
                  {activeMission.title.toUpperCase()}
                  {activeMission.checkpoints.length > 1
                    ? ` (${activeMission.currentCheckpointIdx + 1}/${activeMission.checkpoints.length})`
                    : ''}
                  {remainingSec !== null ? ` • ${remainingSec}s` : ''}
                </div>
                <button
                  type="button"
                  className="hud-mission-cancel"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    cancelActiveMission();
                  }}
                >
                  Cancel
                </button>
              </div>
              <div className="hud-mission-desc">{activeMission.description}</div>
              <div className="hud-mission-target">
                Target: <strong>{activeMission.targetLabel}</strong>
                {destDistanceM !== null ? ` (${destDistanceM}m)` : ''}
                {activeMission.requireStop ? ' • Stop inside' : ''} • ₹
                {activeMission.rewardRupees}
              </div>
            </HudPanel>
          ) : customWaypoint ? (
            <HudPanel className="hud-mission-card">
              <div className="hud-eyebrow" style={{ color: 'var(--dv-teal)' }}>
                WAYPOINT{destDistanceM !== null ? ` • ${destDistanceM}m` : ''}
              </div>
              <div className="hud-mission-desc">{customWaypoint.label}</div>
            </HudPanel>
          ) : null}
        </div>

        <div className="hud-card hud-compass" aria-label="Compass heading">
          <span className="hud-compass-cardinal">{compass.cardinal}</span>
          <span className="hud-compass-deg">{compass.degrees}°</span>
        </div>

        <div className="hud-card hud-stats">
          <span className="hud-wallet">₹ {wallet}</span>
          <span>{xp} XP</span>
          <span>Areas {discoveredLocations.length}/10</span>
          <span>{fps} FPS</span>
          <button
            type="button"
            className="hud-mute-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              toggleMuted();
            }}
            title="Toggle Music & Audio [U]"
          >
            {isMuted ? 'MUTED [U]' : 'MUSIC ON [U]'}
          </button>
          <span className="hud-badge">
            {mode === 'driving'
              ? activeVehicleLabel.toUpperCase()
              : isSprinting
                ? 'SPRINT'
                : 'ON FOOT'}
          </span>
        </div>
      </div>

      {showDebug && (
        <div className="hud-card hud-debug-panel">
          <div className="hud-eyebrow">DEBUG [F3]</div>
          <div>FPS: {fps}</div>
          <div>
            Mode: {mode}
            {mode === 'driving' ? ` (${activeVehicleLabel})` : ''}
          </div>
          <div>
            Pos: {debugInfo.x.toFixed(1)}, {debugInfo.y.toFixed(2)}, {debugInfo.z.toFixed(1)}
          </div>
          <div>
            Yaw: {debugInfo.yawDeg}° •{' '}
            {mode === 'driving'
              ? `Speed: ${debugInfo.speedMs.toFixed(1)} m/s`
              : `Grounded: ${debugInfo.grounded ? 'yes' : 'no'}`}
          </div>
          <div>District: {currentDistrict}</div>
          <div>
            Render: {debugInfo.drawCalls} calls • {Math.round(debugInfo.triangles / 1000)}k tris •{' '}
            {debugInfo.vehicles} vehicles
          </div>
        </div>
      )}

      {/* Center banners & prompts */}
      <div className="hud-center-stack">
        {missionBanner && <ToastBanner message={missionBanner} />}
        {interactionPrompt && !isPaused && !showTouch && (
          <div className="hud-interact-pill">{interactionPrompt}</div>
        )}
      </div>

      {showPortraitPrompt && (
        <div className="dv-rotate-overlay" role="dialog" aria-label="Rotate device to landscape">
          <div className="dv-rotate-card">
            <div className="dv-rotate-icon" aria-hidden="true">
              📱 ↻
            </div>
            <div className="hud-eyebrow">LANDSCAPE RECOMMENDED</div>
            <h2 className="dv-rotate-title">Rotate Your Phone</h2>
            <p className="dv-rotate-copy">
              Turn your device sideways for full-screen driving, camera look, and touch controls.
              {isIosSafariFamily() && !isStandaloneDisplayMode()
                ? ' On iPhone, you can also Share → Add to Home Screen for standalone view.'
                : ''}
            </p>
            <div className="dv-rotate-actions">
              {isFullscreenSupported() && (
                <button
                  type="button"
                  className="dv-btn dv-btn-primary"
                  onClick={() => {
                    audioManager.unlock();
                    void enterMobileImmersiveMode();
                  }}
                >
                  Enter Fullscreen
                </button>
              )}
              <button
                type="button"
                className="dv-btn dv-btn-secondary"
                onClick={() => setPortraitDismissed(true)}
              >
                Continue in Portrait
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row: Minimap (left), Controls (center), Speedometer / Mission CTA (right) */}
      <div className="hud-bottom-row">
        <Minimap />

        {!showTouch && (
          <div className="hud-card hud-controls">
            {mode === 'driving' ? (
              <>
                <span>
                  <strong>W/S</strong> Drive &amp; Reverse
                </span>
                <span>
                  <strong>A/D</strong> Steer
                </span>
                <span>
                  <strong>Space</strong> Handbrake
                </span>
                <span>
                  <strong>H</strong> Horn
                </span>
                <span>
                  <strong>E</strong> Exit Vehicle
                </span>
                <span>
                  <strong>C</strong> {cameraMode === 'first-person' ? '3rd Cam' : '1st Cam'}
                </span>
                <span>
                  <strong>R</strong> Reset
                </span>
                <span>
                  <strong>G</strong> Garage
                </span>
                <span>
                  <strong>N</strong> Next Song
                </span>
                <span>
                  <strong>T</strong> Time
                </span>
                <span>
                  <strong>V</strong> Weather
                </span>
              </>
            ) : (
              <>
                <span>
                  <strong>WASD</strong> Move
                </span>
                <span>
                  <strong>Shift</strong> Sprint
                </span>
                <span>
                  <strong>Space</strong> Jump
                </span>
                <span>
                  <strong>E</strong> Enter Any Vehicle
                </span>
                <span>
                  <strong>G</strong> Garage
                </span>
                <span>
                  <strong>T</strong> Time
                </span>
                <span>
                  <strong>V</strong> Weather
                </span>
                <span>
                  <strong>M</strong> Mission
                </span>
                <span>
                  <strong>U</strong> Music
                </span>
              </>
            )}
          </div>
        )}

        <div className="hud-right-stack">
          {mode === 'driving' ? (
            <div className="hud-driving-cluster">
              {!showTouch && (
                <div
                  className="hud-card hud-radio-card"
                  onClick={() => audioManager.unlock()}
                >
                  <div className="hud-eyebrow">CAR FM • {currentTrack.station}</div>
                  <div className="hud-radio-title">
                    {isMuted
                      ? 'Radio Muted'
                      : isAudioBlocked
                        ? 'Click here to play song'
                        : `♪ ${currentTrack.title}`}
                  </div>
                  <button
                    type="button"
                    className="hud-radio-next"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      nextRadioTrack();
                    }}
                  >
                    Next Track [N]
                  </button>
                </div>
              )}
              <div className="hud-card hud-speedometer dv-speedo-cluster">
                <div className="hud-eyebrow hud-speed-vehicle">
                  {activeVehicleLabel.toUpperCase()}
                </div>
                <div className="hud-speed-row">
                  <div className="hud-speed-value">{speedKmh}</div>
                  <div className="hud-gear-pill">{vehicleGear}</div>
                </div>
                <div className="dv-rpm-track" aria-label="Engine RPM">
                  <div
                    className="dv-rpm-fill"
                    style={{ width: `${vehicleRpm}%` }}
                  />
                </div>
                <div className="hud-speed-unit">
                  KM/H • {cameraMode === 'first-person' ? '1ST CAM' : '3RD CAM'}
                </div>
                {handbrakeActive && <div className="hud-brake-tag">BRAKE</div>}
                {isHonking && <div className="hud-horn-tag">HONK ♪</div>}
              </div>
            </div>
          ) : (
            !activeMission &&
            !showTouch && (
              <div className="dv-hud-quick-actions">
                <button
                  type="button"
                  className="hud-button hud-action-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startMission(selectNextMission(completedMissionIds));
                  }}
                >
                  Next Mission [M]
                </button>
                <button
                  type="button"
                  className="menu-link-btn"
                  style={{ pointerEvents: 'auto' }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPaused(true);
                    setMenuSubpanel('map');
                  }}
                >
                  Map
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {showTouch && !isPaused && (
        <TouchControls opacity={touchControlOpacity} joystickScale={touchJoystickSize} />
      )}

      {/* Pause Modal */}
      {isPaused && <PauseMenu />}
    </div>
  );
}
