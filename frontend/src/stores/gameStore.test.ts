import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from './gameStore';

describe('gameStore pause & debug state', () => {
  afterEach(() => {
    vi.useRealTimers();
    useGameStore.setState({
      isPaused: false,
      pausedAtMs: null,
      showDebug: false,
      activeMission: null
    });
  });

  it('shifts active mission start time forward by pause duration upon resume', () => {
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

    const initialStart = useGameStore.getState().activeMission!.startedAtMs;

    vi.advanceTimersByTime(5000);
    useGameStore.getState().setPaused(true);
    expect(useGameStore.getState().isPaused).toBe(true);

    vi.advanceTimersByTime(10000);
    useGameStore.getState().setPaused(false);
    expect(useGameStore.getState().isPaused).toBe(false);
    expect(useGameStore.getState().activeMission!.startedAtMs).toBe(initialStart + 10000);
  });

  it('toggles debug overlay state', () => {
    expect(useGameStore.getState().showDebug).toBe(false);
    useGameStore.getState().toggleDebug();
    expect(useGameStore.getState().showDebug).toBe(true);
  });
});
