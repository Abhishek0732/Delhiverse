import { useEffect, useRef } from 'react';
import { useGameStore } from '../../stores/gameStore';
import { worldRuntime } from '../systems/worldRuntime';
import { audioManager } from './AudioManager';

/**
 * Bridges Zustand game state, user gestures, Car FM radio, and the H vehicle horn to DelhiAudioManager.
 */
export function AudioController() {
  const mode = useGameStore((s) => s.mode);
  const isPaused = useGameStore((s) => s.isPaused);
  const isMuted = useGameStore((s) => s.isMuted);
  const radioTrackIndex = useGameStore((s) => s.radioTrackIndex);
  const completedCount = useGameStore((s) => s.completedMissionIds.length);
  const prevCompletedRef = useRef(completedCount);

  // Unlock browser AudioContext & MP3s on first user gesture and handle N / U / H keys
  useEffect(() => {
    audioManager.setAutoplayListener((blocked) => {
      useGameStore.getState().setAudioBlocked(blocked);
    });
    const unlock = () => audioManager.unlock();

    const stopHorn = () => {
      worldRuntime.hornActive = false;
      audioManager.stopHorn();
      if (useGameStore.getState().isHonking) {
        useGameStore.getState().setHonking(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      audioManager.unlock();
      if (e.code === 'KeyU' && !e.repeat) {
        useGameStore.getState().toggleMuted();
      }
      if (e.code === 'KeyN' && !e.repeat && useGameStore.getState().mode === 'driving') {
        useGameStore.getState().nextRadioTrack();
      }
      if (
        e.code === 'KeyH' &&
        !e.repeat &&
        useGameStore.getState().mode === 'driving' &&
        !useGameStore.getState().isPaused
      ) {
        worldRuntime.hornActive = true;
        useGameStore.getState().setHonking(true);
        audioManager.startHorn(worldRuntime.activeVehicleKind);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        stopHorn();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', stopHorn);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', stopHorn);
      audioManager.setAutoplayListener(null);
      stopHorn();
    };
  }, []);

  useEffect(() => {
    audioManager.setMusicMode(mode === 'driving' ? 'car' : 'ambient');
    if (mode !== 'driving') {
      worldRuntime.hornActive = false;
    }
  }, [mode]);

  useEffect(() => {
    audioManager.setPaused(isPaused);
    if (isPaused) {
      worldRuntime.hornActive = false;
      useGameStore.getState().setHonking(false);
    }
  }, [isPaused]);

  useEffect(() => {
    audioManager.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    audioManager.setTrackIndex(radioTrackIndex);
  }, [radioTrackIndex]);

  useEffect(() => {
    if (completedCount > prevCompletedRef.current) {
      audioManager.playMissionCompleteChime();
    }
    prevCompletedRef.current = completedCount;
  }, [completedCount]);

  return null;
}
