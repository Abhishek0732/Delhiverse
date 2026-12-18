import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_GAME_SETTINGS } from '../game/systems/settingsStorage';
import { useGameStore } from './gameStore';

describe('gameStore menu, pause, settings & mission lifecycle', () => {
  afterEach(() => {
    vi.useRealTimers();
    useGameStore.setState({
      screen: 'main-menu',
      menuSubpanel: 'none',
      isPaused: false,
      pausedAtMs: null,
      showDebug: false,
      activeMission: null,
      settings: { ...DEFAULT_GAME_SETTINGS },
      wallet: 500,
      xp: 0,
      completedMissionIds: [],
      discoveredLocations: ['kartavya-path']
    });
  });

  it('transitions cleanly between main menu, playing, and mission restart', () => {
    expect(useGameStore.getState().screen).toBe('main-menu');

    useGameStore.getState().startNewGame();
    expect(useGameStore.getState().screen).toBe('playing');
    expect(useGameStore.getState().isPaused).toBe(false);

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));

    useGameStore.getState().startMission({
      id: 'test-mission',
      title: 'Test Mission',
      description: 'Drive',
      targetLabel: 'Target',
      targetPos: [0, 0, -50],
      radius: 12,
      rewardRupees: 100,
      rewardXp: 50,
      timeLimitSec: 60
    });
    const firstStart = useGameStore.getState().activeMission!.startedAtMs;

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
    expect(useGameStore.getState().activeMission!.startedAtMs).toBe(Date.now());

    useGameStore.getState().returnToMainMenu();
    expect(useGameStore.getState().screen).toBe('main-menu');
    expect(useGameStore.getState().activeMission).toBeNull();
  });

  it('updates and resets settings and closes menu subpanels on togglePaused', () => {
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
  });

  it('toggles camera mode and spawns customized garage vehicle cleanly', () => {
    expect(useGameStore.getState().cameraMode).toBe('third-person');
    useGameStore.getState().toggleCameraMode();
    expect(useGameStore.getState().cameraMode).toBe('first-person');

    useGameStore.getState().setVehiclePaint('bus', '#1d4ed8');
    useGameStore.getState().spawnGarageVehicleInWorld('bus', '#1d4ed8');
    expect(useGameStore.getState().mode).toBe('driving');
    expect(useGameStore.getState().activeVehicleLabel).toBe('DTC City Bus');
    expect(useGameStore.getState().vehiclePaintMap.bus).toBe('#1d4ed8');
    expect(useGameStore.getState().garageRevision).toBeGreaterThan(0);
  });
});
