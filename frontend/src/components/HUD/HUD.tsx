import { useEffect, useState } from 'react';
import { audioManager } from '../../game/audio/AudioManager';
import { CAR_RADIO_TRACKS } from '../../game/audio/musicTracks';
import { selectNextMission } from '../../game/missions/missionDefs';
import { useGameStore, type TimeOfDay } from '../../stores/gameStore';
import { Minimap } from '../Map/Minimap';

const TIME_LABELS: Record<TimeOfDay, string> = {
  golden: 'Golden Hour',
  dusk: 'Delhi Dusk',
  night: 'Night Lights'
};

export function HUD() {
  const isPaused = useGameStore((s) => s.isPaused);
  const isPointerLocked = useGameStore((s) => s.isPointerLocked);
  const mode = useGameStore((s) => s.mode);
  const activeVehicleLabel = useGameStore((s) => s.activeVehicleLabel);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const districtLabel = useGameStore((s) => s.districtLabel);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);
  const fps = useGameStore((s) => s.fps);
  const isSprinting = useGameStore((s) => s.isSprinting);
  const isMuted = useGameStore((s) => s.isMuted);
  const isAudioBlocked = useGameStore((s) => s.isAudioBlocked);
  const radioTrackIndex = useGameStore((s) => s.radioTrackIndex);
  const speedKmh = useGameStore((s) => s.speedKmh);
  const handbrakeActive = useGameStore((s) => s.handbrakeActive);
  const isHonking = useGameStore((s) => s.isHonking);
  const wallet = useGameStore((s) => s.wallet);
  const xp = useGameStore((s) => s.xp);
  const discoveredLocations = useGameStore((s) => s.discoveredLocations);
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const missionBanner = useGameStore((s) => s.missionBanner);
  const setPaused = useGameStore((s) => s.setPaused);
  const toggleMuted = useGameStore((s) => s.toggleMuted);
  const nextRadioTrack = useGameStore((s) => s.nextRadioTrack);
  const startMission = useGameStore((s) => s.startMission);
  const clearMissionBanner = useGameStore((s) => s.clearMissionBanner);

  const currentTrack = CAR_RADIO_TRACKS[radioTrackIndex % CAR_RADIO_TRACKS.length];

  const [remainingSec, setRemainingSec] = useState<number | null>(null);

  // Auto-dismiss mission feedback toast after 4 seconds
  useEffect(() => {
    if (!missionBanner) return;
    const timer = window.setTimeout(() => clearMissionBanner(), 4000);
    return () => window.clearTimeout(timer);
  }, [missionBanner, clearMissionBanner]);

  // Update mission countdown display once per 250ms when timed
  useEffect(() => {
    if (!activeMission || activeMission.timeLimitSec === null) {
      setRemainingSec(null);
      return;
    }
    const updateTimer = () => {
      const elapsed = (Date.now() - activeMission.startedAtMs) / 1000;
      setRemainingSec(Math.max(0, Math.ceil(activeMission.timeLimitSec! - elapsed)));
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 250);
    return () => window.clearInterval(id);
  }, [activeMission]);

  return (
    <div className="hud-overlay">
      {/* Top Row: District + Mission Objective (left) and Wallet / Discovery / FPS (right) */}
      <div className="hud-top-row">
        <div className="hud-left-stack">
          <div className="hud-card">
            <div className="hud-eyebrow">
              DELHIVERSE • {TIME_LABELS[timeOfDay].toUpperCase()} [T]
            </div>
            <div className="hud-district">{districtLabel}</div>
          </div>

          {activeMission ? (
            <div className="hud-card hud-mission-card">
              <div className="hud-eyebrow">
                MISSION • {activeMission.title.toUpperCase()}
                {remainingSec !== null ? ` • ${remainingSec}s` : ''}
              </div>
              <div className="hud-mission-desc">{activeMission.description}</div>
              <div className="hud-mission-target">
                Target: <strong>{activeMission.targetLabel}</strong> • Reward: ₹
                {activeMission.rewardRupees}
              </div>
            </div>
          ) : (
            <div className="hud-card hud-mission-card">
              <div className="hud-eyebrow">FREE ROAM</div>
              <div className="hud-mission-desc">
                Press <strong>M</strong> to start the next Central Delhi mission.
              </div>
            </div>
          )}
        </div>

        <div className="hud-card hud-stats">
          <span className="hud-wallet">₹ {wallet}</span>
          <span>{xp} XP</span>
          <span>Areas {discoveredLocations.length}/10</span>
          <span>{fps} FPS</span>
          <button
            type="button"
            className="hud-mute-btn"
            onClick={toggleMuted}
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

      {/* Center banners & prompts */}
      <div className="hud-center-stack">
        {missionBanner && <div className="hud-mission-toast">{missionBanner}</div>}
        {interactionPrompt && !isPaused && (
          <div className="hud-interact-pill">{interactionPrompt}</div>
        )}
        {!isPointerLocked && !isPaused && (
          <div className="hud-center-hint">
            Click view to lock mouse camera (or drag mouse) • Esc to pause
          </div>
        )}
      </div>

      {/* Bottom Row: Minimap (left), Controls (center), Speedometer / Mission CTA (right) */}
      <div className="hud-bottom-row">
        <Minimap />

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
                <strong>R</strong> Reset
              </span>
              <span>
                <strong>N</strong> Next Song
              </span>
              <span>
                <strong>T</strong> Time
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
                <strong>T</strong> Time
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

        <div className="hud-right-stack">
          {mode === 'driving' ? (
            <div className="hud-driving-cluster">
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
                  onClick={() => nextRadioTrack()}
                >
                  Next Track [N]
                </button>
              </div>
              <div className="hud-card hud-speedometer">
                <div className="hud-speed-value">{speedKmh}</div>
                <div className="hud-speed-unit">KM/H</div>
                {handbrakeActive && <div className="hud-brake-tag">BRAKE</div>}
                {isHonking && <div className="hud-horn-tag">HONK ♪</div>}
              </div>
            </div>
          ) : (
            !activeMission && (
              <button
                type="button"
                className="hud-button hud-action-btn"
                onClick={() => startMission(selectNextMission(completedMissionIds))}
              >
                Start Next Mission [M]
              </button>
            )
          )}
        </div>
      </div>

      {/* Pause Modal */}
      {isPaused && (
        <div className="hud-pause-backdrop">
          <div className="hud-pause-modal">
            <h2>DelhiVerse Paused</h2>
            <p>
              Explore Kartavya Path, India Gate, Red Fort, Delhi Mall, Metro Station, and Noida
              Sector 18. Completed {completedMissionIds.length} mission(s).
            </p>
            <button type="button" className="hud-button" onClick={() => setPaused(false)}>
              Resume
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
