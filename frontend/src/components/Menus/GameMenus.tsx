import { useEffect, useRef, useState } from 'react';
import { audioManager } from '../../game/audio/AudioManager';
import {
  CENTRAL_DELHI_MISSIONS,
  MISSION_TYPE_LABELS,
  type MissionType
} from '../../game/missions/missionDefs';
import { detectDeviceCapabilities } from '../../game/platform/deviceCapabilities';
import {
  enterMobileImmersiveMode,
  exitMobileImmersiveMode,
  isFullscreenActive,
  isFullscreenSupported,
  toggleFullscreenMode
} from '../../game/platform/mobileDisplay';
import type {
  GraphicsQuality,
  TouchControlsMode,
  TrafficDensity,
  WeatherQuality
} from '../../game/systems/settingsStorage';
import { isVehicleUnlocked, VEHICLE_ORDER, VEHICLE_SPECS } from '../../game/vehicles/vehicleCatalog';
import { useGameStore } from '../../stores/gameStore';
import { WorldMapModal } from '../Map/WorldMapModal';
import { GameButton } from '../ui/GameButton';
import { KeybindBadge } from '../ui/KeybindBadge';
import { ModalShell } from '../ui/ModalShell';
import { GaragePanel } from './GarageModal';

function TouchControlsLegend() {
  return (
    <div className="controls-group">
      <h3>Touch Controls (Mobile &amp; Tablet)</h3>
      <div className="controls-grid">
        <span><strong>Left Joystick / ◀ ▶</strong></span><span>Walk or steer vehicle</span>
        <span><strong>Drag Screen / Pinch</strong></span><span>Orbit camera &amp; zoom</span>
        <span><strong>Gas / Brake / Park</strong></span><span>Accelerate, reverse &amp; handbrake</span>
        <span><strong>Enter / Exit / FM</strong></span><span>Board/leave vehicle &amp; switch Car FM</span>
      </div>
    </div>
  );
}

function SettingsPanel({ onBack }: { onBack: () => void }) {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);

  return (
    <ModalShell eyebrow="PREFERENCES" title="Settings" ariaLabel="Settings" onBack={onBack}>
      <div className="settings-list">
        <label className="setting-row">
          <div className="setting-label">
            <span>Master Volume</span>
            <strong>{Math.round(settings.masterVolume * 100)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.masterVolume}
            onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
          />
        </label>

        <label className="setting-row">
          <div className="setting-label">
            <span>Music Volume</span>
            <strong>{Math.round(settings.musicVolume * 100)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
          />
        </label>

        <label className="setting-row">
          <div className="setting-label">
            <span>Effects &amp; Engine Volume</span>
            <strong>{Math.round(settings.sfxVolume * 100)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
          />
        </label>

        <label className="setting-row">
          <div className="setting-label">
            <span>Mouse Sensitivity</span>
            <strong>{settings.mouseSensitivity.toFixed(1)}x</strong>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.mouseSensitivity}
            onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
          />
        </label>

        <label className="setting-row">
          <div className="setting-label">
            <span>Camera Sensitivity (Follow &amp; Zoom)</span>
            <strong>{settings.cameraSensitivity.toFixed(1)}x</strong>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.cameraSensitivity}
            onChange={(e) => updateSettings({ cameraSensitivity: Number(e.target.value) })}
          />
        </label>

        <div className="setting-row">
          <div className="setting-label">
            <span>Graphics Quality</span>
            <strong>{settings.graphicsQuality.toUpperCase()}</strong>
          </div>
          <div className="setting-segmented">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((preset) => (
              <button
                key={preset}
                type="button"
                className={`setting-seg-btn ${settings.graphicsQuality === preset ? 'active' : ''}`}
                onClick={() => updateSettings({ graphicsQuality: preset })}
              >
                {preset[0].toUpperCase() + preset.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <label className="setting-row">
          <div className="setting-label">
            <span>Render Scale</span>
            <strong>{Math.round(settings.renderScale * 100)}%</strong>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.25}
            step={0.05}
            value={settings.renderScale}
            onChange={(e) => updateSettings({ renderScale: Number(e.target.value) })}
          />
        </label>

        <div className="setting-row">
          <div className="setting-label">
            <span>Traffic &amp; Crowd Density</span>
            <strong>{settings.trafficDensity.toUpperCase()}</strong>
          </div>
          <div className="setting-segmented">
            {(['low', 'medium', 'high'] as TrafficDensity[]).map((density) => (
              <button
                key={density}
                type="button"
                className={`setting-seg-btn ${settings.trafficDensity === density ? 'active' : ''}`}
                onClick={() => updateSettings({ trafficDensity: density })}
              >
                {density[0].toUpperCase() + density.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">
            <span>Weather Effects (Fog &amp; Rain)</span>
            <strong>{settings.weatherEffects.toUpperCase()}</strong>
          </div>
          <div className="setting-segmented">
            {(['off', 'reduced', 'full'] as WeatherQuality[]).map((wq) => (
              <button
                key={wq}
                type="button"
                className={`setting-seg-btn ${settings.weatherEffects === wq ? 'active' : ''}`}
                onClick={() => updateSettings({ weatherEffects: wq })}
              >
                {wq[0].toUpperCase() + wq.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">
            <span>Touch Controls (Mobile / Tablet)</span>
            <strong>{settings.touchControlsMode.toUpperCase()}</strong>
          </div>
          <div className="setting-segmented">
            {(['auto', 'always', 'off'] as TouchControlsMode[]).map((tm) => (
              <button
                key={tm}
                type="button"
                className={`setting-seg-btn ${settings.touchControlsMode === tm ? 'active' : ''}`}
                onClick={() => updateSettings({ touchControlsMode: tm })}
              >
                {tm[0].toUpperCase() + tm.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <label className="setting-row">
          <div className="setting-label">
            <span>Touch Opacity</span>
            <strong>{Math.round(settings.touchControlOpacity * 100)}%</strong>
          </div>
          <input
            type="range"
            min={0.35}
            max={1}
            step={0.05}
            value={settings.touchControlOpacity}
            onChange={(e) => updateSettings({ touchControlOpacity: Number(e.target.value) })}
          />
        </label>

        <label className="setting-row">
          <div className="setting-label">
            <span>Touch Joystick Size</span>
            <strong>{settings.touchJoystickSize.toFixed(2)}x</strong>
          </div>
          <input
            type="range"
            min={0.8}
            max={1.35}
            step={0.05}
            value={settings.touchJoystickSize}
            onChange={(e) => updateSettings({ touchJoystickSize: Number(e.target.value) })}
          />
        </label>
      </div>

      <div className="menu-footer-actions">
        <GameButton variant="secondary" onClick={resetSettings}>
          Reset Defaults
        </GameButton>
        <GameButton variant="primary" onClick={onBack}>
          Done
        </GameButton>
      </div>
    </ModalShell>
  );
}

function ControlsPanel({ onBack }: { onBack: () => void }) {
  return (
    <ModalShell
      eyebrow="HOW TO PLAY"
      title="Controls"
      ariaLabel="Controls and How to Play"
      onBack={onBack}
    >
      <div className="controls-sections">
        <div className="controls-group">
          <h3>On Foot</h3>
          <div className="controls-grid">
            <span><KeybindBadge keys="W A S D" /></span><span>Move</span>
            <span><KeybindBadge keys="Shift" /></span><span>Sprint</span>
            <span><KeybindBadge keys="Space" /></span><span>Jump</span>
            <span><KeybindBadge keys="E" /></span><span>Enter nearest vehicle</span>
          </div>
        </div>

        <div className="controls-group">
          <h3>Driving</h3>
          <div className="controls-grid">
            <span><KeybindBadge keys="W / S" /></span><span>Accelerate / Reverse</span>
            <span><KeybindBadge keys="A / D" /></span><span>Steer</span>
            <span><KeybindBadge keys="Space" /></span><span>Handbrake slide</span>
            <span><KeybindBadge keys="H" /></span><span>Horn</span>
            <span><KeybindBadge keys="C" /></span><span>1st / 3rd person camera</span>
            <span><KeybindBadge keys="R" /></span><span>Reset vehicle</span>
            <span><KeybindBadge keys="N" /></span><span>Next Car FM song</span>
            <span><KeybindBadge keys="E" /></span><span>Exit vehicle</span>
          </div>
        </div>

        <div className="controls-group">
          <h3>Camera, World &amp; Menus</h3>
          <div className="controls-grid">
            <span><KeybindBadge keys="Click / Drag" /></span><span>Mouse look</span>
            <span><KeybindBadge keys="Wheel" /></span><span>Zoom camera</span>
            <span><KeybindBadge keys="G" /></span><span>Open Vehicle Garage</span>
            <span><KeybindBadge keys="T / V" /></span><span>Cycle Time / Weather</span>
            <span><KeybindBadge keys="M" /></span><span>Start next mission</span>
            <span><KeybindBadge keys="U" /></span><span>Mute / unmute audio</span>
            <span><KeybindBadge keys="F3" /></span><span>Debug telemetry</span>
            <span><KeybindBadge keys="Esc" /></span><span>Pause / release mouse</span>
          </div>
        </div>

        <TouchControlsLegend />
      </div>

      <div className="menu-footer-actions">
        <GameButton variant="primary" onClick={onBack}>
          Back
        </GameButton>
      </div>
    </ModalShell>
  );
}

function AboutPanel({ onBack }: { onBack: () => void }) {
  return (
    <ModalShell eyebrow="ABOUT" title="DelhiVerse" ariaLabel="About DelhiVerse" onBack={onBack}>
      <p className="menu-body-copy">
        DelhiVerse is a client-side, single-player 3D open-world exploration and driving game set
        across Delhi NCR. Everything runs locally in your browser with no server or account
        required.
      </p>

      <div className="about-highlights">
        <div>
          <strong>Landmarks &amp; Districts:</strong> Kartavya Path, India Gate, Raisina Hill,
          Janpath, Red Fort, Chandni Chowk, Delhi Mall, Delhi Metro Corridor, Yamuna Bridge, and
          Noida Sector 18.
        </div>
        <div>
          <strong>Driveable Vehicles:</strong> Delhi Cruiser, City Sedan, Auto-Rickshaw, and DTC
          City Bus — parked or live in traffic.
        </div>
        <div>
          <strong>Audio Attribution:</strong> <em>Naraina</em>, <em>Jalandhar</em>, and{' '}
          <em>Dhaka</em> by Kevin MacLeod (incompetech.com), CC-BY 4.0.
        </div>
      </div>

      <div className="menu-footer-actions">
        <GameButton variant="primary" onClick={onBack}>
          Back
        </GameButton>
      </div>
    </ModalShell>
  );
}

function StatisticsPanel({ onBack }: { onBack: () => void }) {
  const wallet = useGameStore((s) => s.wallet);
  const xp = useGameStore((s) => s.xp);
  const discoveredLocations = useGameStore((s) => s.discoveredLocations);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const missionBestTimes = useGameStore((s) => s.missionBestTimes);
  const districtLabel = useGameStore((s) => s.districtLabel);
  const unlockedVehicles = VEHICLE_ORDER.filter((k) => isVehicleUnlocked(k, xp)).length;

  return (
    <ModalShell
      eyebrow="PLAYER DOSSIER"
      title="Statistics"
      ariaLabel="DelhiVerse Statistics"
      onBack={onBack}
    >
      <div className="dv-stats-grid">
        <div className="dv-stat-tile">
          <span>WALLET</span>
          <strong style={{ color: 'var(--dv-green)' }}>₹{wallet}</strong>
        </div>
        <div className="dv-stat-tile">
          <span>EXPERIENCE</span>
          <strong>{xp} XP</strong>
        </div>
        <div className="dv-stat-tile">
          <span>DISTRICTS</span>
          <strong>{discoveredLocations.length} / 10</strong>
        </div>
        <div className="dv-stat-tile">
          <span>MISSIONS</span>
          <strong>
            {completedMissionIds.length} / {CENTRAL_DELHI_MISSIONS.length}
          </strong>
        </div>
        <div className="dv-stat-tile">
          <span>VEHICLES UNLOCKED</span>
          <strong>
            {unlockedVehicles} / {VEHICLE_ORDER.length}
          </strong>
        </div>
        <div className="dv-stat-tile">
          <span>CURRENT LOCATION</span>
          <strong style={{ fontSize: 13 }}>{districtLabel}</strong>
        </div>
      </div>

      <div className="hud-eyebrow" style={{ marginTop: 18 }}>
        BEST MISSION TIMES
      </div>
      <div className="dv-best-times-list">
        {CENTRAL_DELHI_MISSIONS.map((m) => {
          const best = missionBestTimes[m.id];
          return (
            <div key={m.id} className="dv-best-time-row">
              <span>{m.title}</span>
              <strong>{best !== undefined ? `${best}s` : '—'}</strong>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

const MISSION_CATEGORIES: Array<{ id: 'all' | MissionType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'passenger-drop', label: 'Passenger' },
  { id: 'city-delivery', label: 'Delivery' },
  { id: 'landmark-visit', label: 'Landmark' },
  { id: 'checkpoint-drive', label: 'Circuit' },
  { id: 'free-exploration', label: 'Explore' }
];

function MissionsPanel({ onBack }: { onBack: () => void }) {
  const [category, setCategory] = useState<'all' | MissionType>('all');
  const screen = useGameStore((s) => s.screen);
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const missionBestTimes = useGameStore((s) => s.missionBestTimes);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const startMission = useGameStore((s) => s.startMission);
  const cancelActiveMission = useGameStore((s) => s.cancelActiveMission);
  const setCustomWaypoint = useGameStore((s) => s.setCustomWaypoint);
  const setMenuSubpanel = useGameStore((s) => s.setMenuSubpanel);

  const visibleMissions =
    category === 'all'
      ? CENTRAL_DELHI_MISSIONS
      : CENTRAL_DELHI_MISSIONS.filter((m) => m.type === category);

  return (
    <ModalShell
      eyebrow="ACTIVITIES & PROGRESSION"
      title="Delhi Missions"
      ariaLabel="DelhiVerse Missions"
      onBack={onBack}
      className="missions-panel"
    >
      <div className="dv-mission-tabs">
        {MISSION_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`dv-tab-pill ${category === cat.id ? 'active' : ''}`}
            onClick={() => setCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="missions-list">
        {visibleMissions.map((m) => {
          const isCompleted = completedMissionIds.includes(m.id);
          const isActive = activeMission?.id === m.id;
          const bestSec = missionBestTimes[m.id];

          return (
            <div key={m.id} className={`mission-row-card ${isActive ? 'active' : ''}`}>
              <div className="mission-row-info">
                <div className="hud-eyebrow">
                  {MISSION_TYPE_LABELS[m.type].toUpperCase()} • {m.checkpoints.length} STOP
                  {m.checkpoints.length > 1 ? 'S' : ''}
                  {m.timeLimitSec ? ` • ${m.timeLimitSec}s` : ' • UNTIMED'}
                  {isCompleted ? ' • COMPLETED' : ''}
                  {bestSec !== undefined ? ` • BEST ${bestSec}s` : ''}
                </div>
                <div className="mission-row-title">{m.title}</div>
                <div className="mission-row-desc">{m.description}</div>
                <div className="mission-row-reward">
                  {isCompleted
                    ? 'Reward claimed (replay for best time)'
                    : `Reward: ₹${m.rewardRupees} • ${m.rewardXp} XP`}
                </div>
              </div>
              <div className="mission-row-actions">
                <GameButton
                  variant="ghost"
                  onClick={() => {
                    setCustomWaypoint({ label: m.startLabel, pos: m.startPos });
                    setMenuSubpanel('map');
                  }}
                >
                  Map
                </GameButton>
                {isActive ? (
                  <GameButton variant="danger" onClick={() => cancelActiveMission()}>
                    Cancel
                  </GameButton>
                ) : (
                  <GameButton
                    variant="primary"
                    onClick={() => {
                      if (screen !== 'playing') {
                        startNewGame();
                      }
                      startMission(m);
                    }}
                  >
                    {isCompleted ? 'Replay' : 'Start'}
                  </GameButton>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function MainMenu() {
  const hasSave = useGameStore((s) => s.hasSave);
  const menuSubpanel = useGameStore((s) => s.menuSubpanel);
  const setMenuSubpanel = useGameStore((s) => s.setMenuSubpanel);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startNewGame = useGameStore((s) => s.startNewGame);
  const exploreDelhi = useGameStore((s) => s.exploreDelhi);
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);
  const deleteSavedGame = useGameStore((s) => s.deleteSavedGame);
  const importSaveJsonString = useGameStore((s) => s.importSaveJsonString);

  return (
    <div className="menu-backdrop dv-main-backdrop">
      {menuSubpanel === 'settings' && <SettingsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'controls' && <ControlsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'about' && <AboutPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'garage' && <GaragePanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'missions' && <MissionsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'map' && <WorldMapModal onBack={() => setMenuSubpanel('none')} />}

      {menuSubpanel === 'none' && (
        <aside className="dv-main-rail" role="dialog" aria-label="DelhiVerse Main Menu">
          <div className="dv-brand-block">
            <div className="hud-eyebrow">NEW DELHI • OPEN WORLD</div>
            <h1 className="main-menu-title dv-hero-title">DelhiVerse</h1>
            <div className="dv-accent-divider" />
            <p className="menu-body-copy">
              Kartavya Path, India Gate, Red Fort, Chandni Chowk, and Noida Sector 18 — on foot or
              behind the wheel.
            </p>
          </div>

          {confirmNewGame ? (
            <div className="menu-confirm-box">
              <p>Start a New Game? Your existing browser-local saved progress will be cleared.</p>
              <div className="menu-footer-actions">
                <GameButton variant="secondary" onClick={() => setConfirmNewGame(false)}>
                  Cancel
                </GameButton>
                <GameButton
                  variant="danger"
                  onClick={() => {
                    audioManager.unlock();
                    const caps = detectDeviceCapabilities();
                    if (caps.isMobileOrTabletSize && caps.hasTouch) {
                      void enterMobileImmersiveMode();
                    }
                    setConfirmNewGame(false);
                    void deleteSavedGame().then(() => startNewGame());
                  }}
                >
                  Reset &amp; Start New Game
                </GameButton>
              </div>
            </div>
          ) : (
            <nav className="dv-rail-nav" aria-label="Main navigation">
              {hasSave && (
                <GameButton
                  variant="primary"
                  className="dv-rail-btn"
                  onClick={() => {
                    audioManager.unlock();
                    const caps = detectDeviceCapabilities();
                    if (caps.isMobileOrTabletSize && caps.hasTouch) {
                      void enterMobileImmersiveMode();
                    }
                    void continueSavedGame();
                  }}
                >
                  Continue Saved Game
                </GameButton>
              )}
              <GameButton
                variant={hasSave ? 'rail' : 'primary'}
                className="dv-rail-btn"
                onClick={() => {
                  if (hasSave) {
                    setConfirmNewGame(true);
                  } else {
                    audioManager.unlock();
                    const caps = detectDeviceCapabilities();
                    if (caps.isMobileOrTabletSize && caps.hasTouch) {
                      void enterMobileImmersiveMode();
                    }
                    startNewGame();
                  }
                }}
              >
                New Game
              </GameButton>
              <GameButton
                variant="rail"
                className="dv-rail-btn"
                onClick={() => {
                  audioManager.unlock();
                  const caps = detectDeviceCapabilities();
                  if (caps.isMobileOrTabletSize && caps.hasTouch) {
                    void enterMobileImmersiveMode();
                  }
                  exploreDelhi();
                }}
              >
                Explore Delhi
              </GameButton>
              <GameButton
                variant="rail"
                className="dv-rail-btn"
                onClick={() => setMenuSubpanel('missions')}
              >
                Missions ({CENTRAL_DELHI_MISSIONS.length})
              </GameButton>
              <GameButton
                variant="rail"
                className="dv-rail-btn"
                onClick={() => setMenuSubpanel('garage')}
              >
                Garage
              </GameButton>
              <GameButton
                variant="rail"
                className="dv-rail-btn"
                onClick={() => setMenuSubpanel('map')}
              >
                Map
              </GameButton>
              <GameButton
                variant="rail"
                className="dv-rail-btn"
                onClick={() => setMenuSubpanel('settings')}
              >
                Settings
              </GameButton>
            </nav>
          )}

          <div className="dv-rail-footer">
            <div className="dv-rail-links">
              <button type="button" className="dv-text-link" onClick={() => setMenuSubpanel('controls')}>
                Controls
              </button>
              <button type="button" className="dv-text-link" onClick={() => fileInputRef.current?.click()}>
                Import Save
              </button>
              <button type="button" className="dv-text-link" onClick={() => setMenuSubpanel('about')}>
                About
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                void file.text().then(async (raw) => {
                  audioManager.unlock();
                  const ok = await importSaveJsonString(raw);
                  if (!ok) {
                    setImportStatus('Invalid or unsupported save backup file.');
                  }
                });
              }}
            />
            {importStatus && <p className="menu-body-copy">{importStatus}</p>}
            <p className="dv-local-save-note">
              Local browser saves (IndexedDB/LocalStorage) do not sync across devices.
            </p>
          </div>
        </aside>
      )}
    </div>
  );
}

export function PauseMenu() {
  const [confirmExit, setConfirmExit] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [fullscreenOn, setFullscreenOn] = useState(() => isFullscreenActive());
  const fullscreenSupported = isFullscreenSupported();

  useEffect(() => {
    const syncFullscreen = () => setFullscreenOn(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const menuSubpanel = useGameStore((s) => s.menuSubpanel);
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const discoveredLocations = useGameStore((s) => s.discoveredLocations);
  const districtLabel = useGameStore((s) => s.districtLabel);
  const selectedGarageVehicle = useGameStore((s) => s.selectedGarageVehicle);
  const xp = useGameStore((s) => s.xp);
  const wallet = useGameStore((s) => s.wallet);

  const setPaused = useGameStore((s) => s.setPaused);
  const setMenuSubpanel = useGameStore((s) => s.setMenuSubpanel);
  const restartActiveMission = useGameStore((s) => s.restartActiveMission);
  const saveCurrentGame = useGameStore((s) => s.saveCurrentGame);
  const exportCurrentSaveJson = useGameStore((s) => s.exportCurrentSaveJson);
  const returnToMainMenu = useGameStore((s) => s.returnToMainMenu);

  const hasProgress =
    xp > 0 ||
    wallet !== 500 ||
    completedMissionIds.length > 0 ||
    discoveredLocations.length > 1 ||
    activeMission !== null;

  return (
    <div className="hud-pause-backdrop">
      {menuSubpanel === 'settings' && <SettingsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'controls' && <ControlsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'garage' && <GaragePanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'missions' && <MissionsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'map' && <WorldMapModal onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'statistics' && <StatisticsPanel onBack={() => setMenuSubpanel('none')} />}

      {menuSubpanel === 'none' && (
        <div className="menu-card dv-pause-shell" role="dialog" aria-label="Game Paused">
          <div className="dv-pause-grid">
            <div className="dv-pause-nav-col">
              <div className="hud-eyebrow">PAUSED</div>
              <h2 className="menu-title" style={{ marginBottom: 14 }}>DelhiVerse</h2>

              {confirmExit ? (
                <div className="menu-confirm-box">
                  <p>
                    Return to Main Menu? Unsaved session progress (₹{wallet}, {xp} XP,{' '}
                    {completedMissionIds.length} completed missions) will be reset.
                  </p>
                  <div className="menu-footer-actions">
                    <GameButton variant="secondary" onClick={() => setConfirmExit(false)}>
                      Cancel
                    </GameButton>
                    <GameButton
                      variant="danger"
                      onClick={() => {
                        setConfirmExit(false);
                        void exitMobileImmersiveMode();
                        returnToMainMenu();
                      }}
                    >
                      Leave to Menu
                    </GameButton>
                  </div>
                </div>
              ) : (
                <div className="dv-rail-nav">
                  <GameButton
                    variant="primary"
                    className="dv-rail-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setPaused(false);
                    }}
                  >
                    Resume
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => setMenuSubpanel('map')}
                  >
                    Map
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => setMenuSubpanel('missions')}
                  >
                    Missions ({completedMissionIds.length}/{CENTRAL_DELHI_MISSIONS.length})
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => setMenuSubpanel('garage')}
                  >
                    Garage
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => setMenuSubpanel('statistics')}
                  >
                    Statistics
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => setMenuSubpanel('settings')}
                  >
                    Settings
                  </GameButton>
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => {
                      void saveCurrentGame(false).then((ok) => {
                        setSaveFeedback(
                          ok
                            ? 'Saved locally to this browser.'
                            : 'Could not save to browser storage.'
                        );
                      });
                    }}
                  >
                    Save Game
                  </GameButton>
                  {activeMission && (
                    <GameButton
                      variant="rail"
                      className="dv-rail-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        restartActiveMission();
                      }}
                    >
                      Restart Mission
                    </GameButton>
                  )}
                  {fullscreenSupported && (
                    <GameButton
                      variant="rail"
                      className="dv-rail-btn"
                      onClick={() => {
                        void toggleFullscreenMode().then((active) => setFullscreenOn(active));
                      }}
                    >
                      {fullscreenOn ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                    </GameButton>
                  )}
                  <GameButton
                    variant="rail"
                    className="dv-rail-btn"
                    onClick={() => {
                      if (hasProgress) {
                        setConfirmExit(true);
                      } else {
                        void exitMobileImmersiveMode();
                        returnToMainMenu();
                      }
                    }}
                  >
                    Return to Main Menu
                  </GameButton>
                </div>
              )}
            </div>

            <div className="dv-pause-dossier-col">
              <div className="hud-eyebrow">SESSION DOSSIER</div>
              <div className="dv-dossier-list">
                <div><span>Location</span><strong>{districtLabel}</strong></div>
                <div><span>Wallet</span><strong style={{ color: 'var(--dv-green)' }}>₹{wallet}</strong></div>
                <div><span>Experience</span><strong>{xp} XP</strong></div>
                <div><span>Areas</span><strong>{discoveredLocations.length} / 10</strong></div>
                <div><span>Active Vehicle</span><strong>{VEHICLE_SPECS[selectedGarageVehicle].label}</strong></div>
                <div>
                  <span>Mission</span>
                  <strong>{activeMission ? activeMission.title : 'Free Exploration'}</strong>
                </div>
              </div>

              <div className="dv-dossier-actions">
                <GameButton
                  variant="secondary"
                  onClick={() => {
                    const json = exportCurrentSaveJson();
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `delhiverse-save-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    setSaveFeedback('Downloaded save backup (.json).');
                  }}
                >
                  Export Save (.json)
                </GameButton>
                <GameButton variant="ghost" onClick={() => setMenuSubpanel('controls')}>
                  Controls
                </GameButton>
              </div>
              {saveFeedback && (
                <p className="menu-body-copy" style={{ marginTop: 10, color: '#bbf7d0' }}>
                  {saveFeedback}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
