import { useRef, useState } from 'react';
import { audioManager } from '../../game/audio/AudioManager';
import {
  CENTRAL_DELHI_MISSIONS,
  MISSION_TYPE_LABELS
} from '../../game/missions/missionDefs';
import type {
  GraphicsQuality,
  TouchControlsMode,
  TrafficDensity,
  WeatherQuality
} from '../../game/systems/settingsStorage';
import { useGameStore } from '../../stores/gameStore';
import { GaragePanel } from './GarageModal';

function SettingsPanel({ onBack }: { onBack: () => void }) {
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const resetSettings = useGameStore((s) => s.resetSettings);

  return (
    <div className="menu-card menu-subpanel" role="dialog" aria-label="Settings">
      <div className="menu-header-row">
        <div>
          <div className="hud-eyebrow">PREFERENCES</div>
          <h2 className="menu-title">Settings</h2>
        </div>
        <button type="button" className="menu-link-btn" onClick={onBack}>
          Back
        </button>
      </div>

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
        <div className="controls-group">
          <h3>Touch Controls (Mobile &amp; Tablet)</h3>
          <div className="controls-grid">
            <span><strong>Left Joystick / ◀ ▶</strong></span><span>Walk or steer vehicle</span>
            <span><strong>Drag Screen / Pinch</strong></span><span>Orbit camera &amp; zoom</span>
            <span><strong>Gas / Brake / Park</strong></span><span>Accelerate, reverse &amp; handbrake</span>
            <span><strong>Enter / Exit</strong></span><span>Board or leave nearest vehicle</span>
          </div>
        </div>
      </div>

      <div className="menu-footer-actions">
        <button type="button" className="menu-secondary-btn" onClick={resetSettings}>
          Reset Defaults
        </button>
        <button type="button" className="hud-button" onClick={onBack}>
          Done
        </button>
      </div>
    </div>
  );
}

function ControlsPanel({ onBack }: { onBack: () => void }) {
  return (
    <div className="menu-card menu-subpanel" role="dialog" aria-label="Controls and How to Play">
      <div className="menu-header-row">
        <div>
          <div className="hud-eyebrow">HOW TO PLAY</div>
          <h2 className="menu-title">Controls</h2>
        </div>
        <button type="button" className="menu-link-btn" onClick={onBack}>
          Back
        </button>
      </div>

      <div className="controls-sections">
        <div className="controls-group">
          <h3>On Foot</h3>
          <div className="controls-grid">
            <span><strong>W / A / S / D</strong> or Arrows</span><span>Move</span>
            <span><strong>Shift</strong></span><span>Sprint</span>
            <span><strong>Space</strong></span><span>Jump</span>
            <span><strong>E</strong></span><span>Enter nearest vehicle</span>
          </div>
        </div>

        <div className="controls-group">
          <h3>Driving</h3>
          <div className="controls-grid">
            <span><strong>W / S</strong></span><span>Accelerate / Reverse</span>
            <span><strong>A / D</strong></span><span>Steer</span>
            <span><strong>Space</strong></span><span>Handbrake</span>
            <span><strong>H</strong></span><span>Horn</span>
            <span><strong>C</strong></span><span>Toggle 1st / 3rd person camera</span>
            <span><strong>R</strong></span><span>Reset vehicle</span>
            <span><strong>N</strong></span><span>Next Car FM song</span>
            <span><strong>E</strong></span><span>Exit vehicle</span>
          </div>
        </div>

        <div className="controls-group">
          <h3>Camera, World &amp; Menus</h3>
          <div className="controls-grid">
            <span><strong>Click View / Drag</strong></span><span>Mouse look</span>
            <span><strong>Mouse Wheel</strong></span><span>Zoom camera</span>
            <span><strong>G</strong></span><span>Open Vehicle Garage</span>
            <span><strong>T</strong></span><span>Cycle Golden Hour / Dusk / Night</span>
            <span><strong>V</strong></span><span>Cycle Clear / Haze / Rain weather</span>
            <span><strong>M</strong></span><span>Start next mission</span>
            <span><strong>U</strong></span><span>Mute / unmute audio</span>
            <span><strong>F3</strong></span><span>Toggle debug telemetry</span>
            <span><strong>Esc</strong></span><span>Pause / release mouse</span>
          </div>
        </div>
        <div className="controls-group">
          <h3>Touch Controls (Mobile &amp; Tablet)</h3>
          <div className="controls-grid">
            <span><strong>Left Joystick / ◀ ▶</strong></span><span>Walk or steer vehicle</span>
            <span><strong>Drag Screen / Pinch</strong></span><span>Orbit camera &amp; zoom</span>
            <span><strong>Gas / Brake / Park</strong></span><span>Accelerate, reverse &amp; handbrake</span>
            <span><strong>Enter / Exit</strong></span><span>Board or leave nearest vehicle</span>
          </div>
        </div>
      </div>

      <div className="menu-footer-actions">
        <button type="button" className="hud-button" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function AboutPanel({ onBack }: { onBack: () => void }) {
  return (
    <div className="menu-card menu-subpanel" role="dialog" aria-label="About DelhiVerse">
      <div className="menu-header-row">
        <div>
          <div className="hud-eyebrow">ABOUT</div>
          <h2 className="menu-title">DelhiVerse</h2>
        </div>
        <button type="button" className="menu-link-btn" onClick={onBack}>
          Back
        </button>
      </div>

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
        <div className="controls-group">
          <h3>Touch Controls (Mobile &amp; Tablet)</h3>
          <div className="controls-grid">
            <span><strong>Left Joystick / ◀ ▶</strong></span><span>Walk or steer vehicle</span>
            <span><strong>Drag Screen / Pinch</strong></span><span>Orbit camera &amp; zoom</span>
            <span><strong>Gas / Brake / Park</strong></span><span>Accelerate, reverse &amp; handbrake</span>
            <span><strong>Enter / Exit</strong></span><span>Board or leave nearest vehicle</span>
          </div>
        </div>
      </div>

      <div className="menu-footer-actions">
        <button type="button" className="hud-button" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function MissionsPanel({ onBack }: { onBack: () => void }) {
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const missionBestTimes = useGameStore((s) => s.missionBestTimes);
  const startMission = useGameStore((s) => s.startMission);
  const cancelActiveMission = useGameStore((s) => s.cancelActiveMission);

  return (
    <div className="menu-card menu-subpanel missions-panel" role="dialog" aria-label="DelhiVerse Missions">
      <div className="menu-header-row">
        <div>
          <div className="hud-eyebrow">ACTIVITIES &amp; PROGRESSION</div>
          <h2 className="menu-title">Delhi Missions</h2>
        </div>
        <button type="button" className="menu-link-btn" onClick={onBack}>
          Back
        </button>
      </div>

      <div className="missions-list">
        {CENTRAL_DELHI_MISSIONS.map((m) => {
          const isCompleted = completedMissionIds.includes(m.id);
          const isActive = activeMission?.id === m.id;
          const bestSec = missionBestTimes[m.id];

          return (
            <div key={m.id} className={`mission-row-card ${isActive ? 'active' : ''}`}>
              <div className="mission-row-info">
                <div className="hud-eyebrow">
                  {MISSION_TYPE_LABELS[m.type].toUpperCase()}
                  {m.timeLimitSec ? ` • ${m.timeLimitSec}s` : ' • UNTIMED'}
                  {isCompleted ? ' • COMPLETED' : ''}
                  {bestSec !== undefined ? ` • BEST ${bestSec}s` : ''}
                </div>
                <div className="mission-row-title">{m.title}</div>
                <div className="mission-row-desc">{m.description}</div>
                <div className="mission-row-reward">
                  {isCompleted
                    ? 'Reward already claimed (replay for best time)'
                    : `First-Clear Reward: ₹${m.rewardRupees} • ${m.rewardXp} XP`}
                </div>
              </div>
              <div className="mission-row-actions">
                {isActive ? (
                  <button
                    type="button"
                    className="menu-danger-btn"
                    onClick={() => cancelActiveMission()}
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    className="hud-button"
                    onClick={() => startMission(m)}
                  >
                    {isCompleted ? 'Replay' : 'Start'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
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
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);
  const deleteSavedGame = useGameStore((s) => s.deleteSavedGame);
  const importSaveJsonString = useGameStore((s) => s.importSaveJsonString);

  return (
    <div className="menu-backdrop">
      {menuSubpanel === 'settings' && <SettingsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'controls' && <ControlsPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'about' && <AboutPanel onBack={() => setMenuSubpanel('none')} />}
      {menuSubpanel === 'garage' && <GaragePanel onBack={() => setMenuSubpanel('none')} />}

      {menuSubpanel === 'none' && (
        <div className="menu-card main-menu-card" role="dialog" aria-label="DelhiVerse Main Menu">
          <div className="hud-eyebrow">OPEN-WORLD DELHI NCR • PROTOTYPE</div>
          <h1 className="main-menu-title">DelhiVerse</h1>
          <p className="menu-body-copy">
            Explore Kartavya Path, India Gate, Red Fort, bustling markets, and Noida Sector 18 on
            foot or behind the wheel.
          </p>

          {confirmNewGame ? (
            <div className="menu-confirm-box">
              <p>
                Start a New Game? Your existing browser-local saved progress will be cleared.
              </p>
              <div className="menu-footer-actions">
                <button
                  type="button"
                  className="menu-secondary-btn"
                  onClick={() => setConfirmNewGame(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="menu-danger-btn"
                  onClick={() => {
                    audioManager.unlock();
                    setConfirmNewGame(false);
                    void deleteSavedGame().then(() => startNewGame());
                  }}
                >
                  Reset &amp; Start New Game
                </button>
              </div>
            </div>
          ) : (
            <div className="menu-button-stack">
              {hasSave && (
                <button
                  type="button"
                  className="hud-button menu-primary-btn"
                  onClick={() => {
                    audioManager.unlock();
                    void continueSavedGame();
                  }}
                >
                  Continue Saved Game
                </button>
              )}
              <button
                type="button"
                className={hasSave ? 'menu-secondary-btn' : 'hud-button menu-primary-btn'}
                onClick={() => {
                  if (hasSave) {
                    setConfirmNewGame(true);
                  } else {
                    audioManager.unlock();
                    startNewGame();
                  }
                }}
              >
                New Game
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('garage')}
              >
                Vehicle Garage
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('controls')}
              >
                Controls / How to Play
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('settings')}
              >
                Settings
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                Import Save Backup (.json)
              </button>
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
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('about')}
              >
                About
              </button>
            </div>
          )}
          {importStatus && <p className="menu-body-copy">{importStatus}</p>}
          <p className="menu-body-copy" style={{ fontSize: '0.78rem', opacity: 0.78, marginTop: '0.75rem' }}>
            Saves stay locally in this browser (IndexedDB/LocalStorage) and do not sync
            automatically across phone, tablet, and desktop.
          </p>
        </div>
      )}
    </div>
  );
}

export function PauseMenu() {
  const [confirmExit, setConfirmExit] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const menuSubpanel = useGameStore((s) => s.menuSubpanel);
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const discoveredLocations = useGameStore((s) => s.discoveredLocations);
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

      {menuSubpanel === 'none' && (
        <div className="menu-card hud-pause-modal" role="dialog" aria-label="Game Paused">
          <div className="hud-eyebrow">PAUSED</div>
          <h2 className="menu-title">DelhiVerse</h2>
          <p className="menu-body-copy">
            Discovered {discoveredLocations.length}/10 areas • Completed{' '}
            {completedMissionIds.length} mission(s) • ₹{wallet}
          </p>

          {confirmExit ? (
            <div className="menu-confirm-box">
              <p>
                Return to Main Menu? Unsaved session progress (₹{wallet}, {xp} XP,{' '}
                {completedMissionIds.length} completed missions) will be reset.
              </p>
              <div className="menu-footer-actions">
                <button
                  type="button"
                  className="menu-secondary-btn"
                  onClick={() => setConfirmExit(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="menu-danger-btn"
                  onClick={() => {
                    setConfirmExit(false);
                    returnToMainMenu();
                  }}
                >
                  Leave to Menu
                </button>
              </div>
            </div>
          ) : (
            <div className="menu-button-stack">
              <button
                type="button"
                className="hud-button menu-primary-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setPaused(false);
                }}
              >
                Resume
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('garage')}
              >
                Vehicle Garage
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('missions')}
              >
                Missions ({completedMissionIds.length}/{CENTRAL_DELHI_MISSIONS.length})
              </button>
              {activeMission && (
                <button
                  type="button"
                  className="menu-secondary-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    restartActiveMission();
                  }}
                >
                  Restart Mission ({activeMission.title})
                </button>
              )}
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => {
                  void saveCurrentGame(false).then((ok) => {
                    setSaveFeedback(
                      ok ? 'Saved locally to this browser.' : 'Could not save to browser storage.'
                    );
                  });
                }}
              >
                Save Game
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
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
                Export Save Backup (.json)
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('settings')}
              >
                Settings
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => setMenuSubpanel('controls')}
              >
                Controls / How to Play
              </button>
              <button
                type="button"
                className="menu-secondary-btn"
                onClick={() => {
                  if (hasProgress) {
                    setConfirmExit(true);
                  } else {
                    returnToMainMenu();
                  }
                }}
              >
                Return to Main Menu
              </button>
            </div>
          )}
          {saveFeedback && (
            <p className="menu-body-copy" style={{ marginTop: '0.6rem', color: '#bbf7d0' }}>
              {saveFeedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
