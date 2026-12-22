import { afterEach, describe, expect, it, vi } from 'vitest';
import { CENTRAL_DELHI_MISSIONS, type MissionDef } from '../game/missions/missionDefs';
import { DEFAULT_GAME_SETTINGS } from '../game/systems/settingsStorage';
import { useGameStore } from './gameStore';

const MULTI_STAGE_MISSION: MissionDef = {
  id: 'test-mission',
  type: 'passenger-drop',
  title: 'Test Mission',
  description: 'Drive',
  startLabel: 'Start',
  startPos: [0, 0, 0],
  checkpoints: [
    { label: 'Pickup', pos: [0, 0, -25], radius: 10, requireStop: true },
    { label: 'Dropoff', pos: [0, 0, -50], radius: 12 }
  ],
  rewardRupees: 100,
  rewardXp: 50,
  timeLimitSec: 60
};

describe('gameStore menu, pause, settings & mission progression', () => {
  afterEach(() => {
    vi.useRealTimers();
    useGameStore.setState({
      screen: 'main-menu',
      menuSubpanel: 'none',
      isPaused: false,
      pausedAtMs: null,
      showDebug: false,
      activeMission: null,
      missionStatus: 'idle',
      settings: { ...DEFAULT_GAME_SETTINGS },
      wallet: 500,
      xp: 0,
      completedMissionIds: [],
      missionBestTimes: {},
      discoveredLocations: ['kartavya-path']
    });
  });

  it('transitions cleanly between main menu, playing, checkpoints, and mission restart', () => {
    expect(useGameStore.getState().screen).toBe('main-menu');

    useGameStore.getState().startNewGame();
    expect(useGameStore.getState().screen).toBe('playing');
    expect(useGameStore.getState().isPaused).toBe(false);

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));

    useGameStore.getState().startMission(MULTI_STAGE_MISSION);
    const firstStart = useGameStore.getState().activeMission!.startedAtMs;
    expect(useGameStore.getState().activeMission!.targetLabel).toBe('Pickup');

    useGameStore.getState().advanceMissionCheckpoint();
    expect(useGameStore.getState().activeMission!.currentCheckpointIdx).toBe(1);
    expect(useGameStore.getState().activeMission!.targetLabel).toBe('Dropoff');

    vi.advanceTimersByTime(5000);
    useGameStore.getState().setPaused(true);
    expect(useGameStore.getState().isPaused).toBe(true);

    vi.advanceTimersByTime(10000);
    useGameStore.getState().setPaused(false);
    expect(useGameStore.getState().isPaused).toBe(false);
    expect(useGameStore.getState().activeMission!.startedAtMs).toBe(firstStart + 10000);

    vi.advanceTimersByTime(4000);
    useGameStore.getState().restartActiveMission();
    expect(useGameStore.getState().isPaused).toBe(false);
    expect(useGameStore.getState().activeMission!.currentCheckpointIdx).toBe(0);
    expect(useGameStore.getState().activeMission!.startedAtMs).toBe(Date.now());

    useGameStore.getState().cancelActiveMission();
    expect(useGameStore.getState().activeMission).toBeNull();
    expect(useGameStore.getState().missionStatus).toBe('cancelled');

    useGameStore.getState().returnToMainMenu();
    expect(useGameStore.getState().screen).toBe('main-menu');
  });

  it('grants mission and district rewards once while updating best completion times', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    useGameStore.getState().startNewGame();

    const mission = CENTRAL_DELHI_MISSIONS[0];
    useGameStore.getState().startMission(mission);
    vi.advanceTimersByTime(15000);
    useGameStore.getState().completeActiveMission();

    expect(useGameStore.getState().wallet).toBe(500 + mission.rewardRupees);
    expect(useGameStore.getState().xp).toBe(mission.rewardXp);
    expect(useGameStore.getState().missionBestTimes[mission.id]).toBe(15);

    // Replay faster: best time updates, but rewards are NOT duplicated
    useGameStore.getState().startMission(mission);
    vi.advanceTimersByTime(9000);
    useGameStore.getState().completeActiveMission();

    expect(useGameStore.getState().wallet).toBe(500 + mission.rewardRupees);
    expect(useGameStore.getState().xp).toBe(mission.rewardXp);
    expect(useGameStore.getState().missionBestTimes[mission.id]).toBe(9);

    // District discovery grants one-time exploration bonus
    useGameStore.getState().setDistrict('india-gate', 'India Gate');
    useGameStore.getState().setDistrict('india-gate', 'India Gate');
    expect(useGameStore.getState().wallet).toBe(500 + mission.rewardRupees + 100);
    expect(useGameStore.getState().xp).toBe(mission.rewardXp + 40);
  });

  it('updates and resets settings, toggles camera mode, and spawns customized garage vehicle', () => {
    useGameStore.getState().updateSettings({ masterVolume: 0.35, graphicsQuality: 'medium' });
    expect(useGameStore.getState().settings.masterVolume).toBe(0.35);
    expect(useGameStore.getState().settings.graphicsQuality).toBe('medium');

    useGameStore.getState().resetSettings();
    expect(useGameStore.getState().settings).toEqual(DEFAULT_GAME_SETTINGS);

    useGameStore.getState().setMenuSubpanel('settings');
    useGameStore.getState().togglePaused();
    expect(useGameStore.getState().menuSubpanel).toBe('none');
    expect(useGameStore.getState().screen).toBe('main-menu');

    useGameStore.getState().toggleDebug();
    expect(useGameStore.getState().showDebug).toBe(true);

    expect(useGameStore.getState().cameraMode).toBe('third-person');
    useGameStore.getState().toggleCameraMode();
    expect(useGameStore.getState().cameraMode).toBe('first-person');

    expect(useGameStore.getState().weather).toBe('clear');
    useGameStore.getState().cycleWeather();
    expect(useGameStore.getState().weather).toBe('haze');
    useGameStore.getState().cycleWeather();
    expect(useGameStore.getState().weather).toBe('rain');
    useGameStore.getState().cycleWeather();
    expect(useGameStore.getState().weather).toBe('clear');

    useGameStore.getState().setVehiclePaint('bus', '#1d4ed8');
    useGameStore.getState().spawnGarageVehicleInWorld('bus', '#1d4ed8');
    expect(useGameStore.getState().mode).toBe('driving');
    expect(useGameStore.getState().activeVehicleLabel).toBe('DTC City Bus');
    expect(useGameStore.getState().vehiclePaintMap.bus).toBe('#1d4ed8');
    expect(useGameStore.getState().garageRevision).toBeGreaterThan(0);
  });

  it('supports Explore Delhi free-roam, session-guarded world readiness, waypoints, and vehicle RPM telemetry', () => {
    useGameStore.getState().exploreDelhi();
    const sid1 = useGameStore.getState().sessionId;
    expect(useGameStore.getState().screen).toBe('playing');
    expect(useGameStore.getState().skipAutoMission).toBe(true);
    expect(useGameStore.getState().isLoadingTransition).toBe(true);
    expect(useGameStore.getState().worldReady).toBe(false);

    // Stale sessionId readiness notification is ignored
    useGameStore.getState().setWorldReady(sid1 - 1, 100, true);
    expect(useGameStore.getState().worldReady).toBe(false);

    useGameStore.getState().setWorldReady(sid1, 100, true);
    expect(useGameStore.getState().worldReady).toBe(true);
    expect(useGameStore.getState().loadingProgress).toBe(100);

    useGameStore.getState().clearLoadingTransition();
    expect(useGameStore.getState().isLoadingTransition).toBe(false);

    // Starting a second session resets worldReady and increments sessionId
    useGameStore.getState().returnToMainMenu();
    useGameStore.getState().startNewGame();
    expect(useGameStore.getState().sessionId).toBe(sid1 + 1);
    expect(useGameStore.getState().worldReady).toBe(false);
    expect(useGameStore.getState().isLoadingTransition).toBe(true);

    useGameStore.getState().setCustomWaypoint({ label: 'India Gate', pos: [0, 0, -95] });
    expect(useGameStore.getState().customWaypoint?.label).toBe('India Gate');

    useGameStore.getState().setVehicleTelemetry(48, false, '3', 74);
    expect(useGameStore.getState().speedKmh).toBe(48);
    expect(useGameStore.getState().vehicleGear).toBe('3');
    expect(useGameStore.getState().vehicleRpm).toBe(74);
  });

  it('toggles sprintEnabled and resets it on entering a vehicle or starting a new game', () => {
    useGameStore.getState().exploreDelhi();
    expect(useGameStore.getState().sprintEnabled).toBe(false);

    const enabled = useGameStore.getState().toggleSprintEnabled();
    expect(enabled).toBe(true);
    expect(useGameStore.getState().sprintEnabled).toBe(true);

    // Entering driving mode resets sprintEnabled
    useGameStore.getState().setMode('driving', 'Delhi Cruiser');
    expect(useGameStore.getState().sprintEnabled).toBe(false);

    // Exiting vehicle keeps sprintEnabled false until toggled back on
    useGameStore.getState().setMode('on-foot');
    expect(useGameStore.getState().sprintEnabled).toBe(false);

    useGameStore.getState().toggleSprintEnabled();
    expect(useGameStore.getState().sprintEnabled).toBe(true);

    // Starting a new game resets sprintEnabled
    useGameStore.getState().startNewGame();
    expect(useGameStore.getState().sprintEnabled).toBe(false);
  });
});
