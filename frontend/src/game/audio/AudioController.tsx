import { useEffect, useRef } from 'react';
import { useGameStore } from '../../stores/gameStore';
import { worldRuntime } from '../systems/worldRuntime';
import { audioManager } from './AudioManager';

/**
 * Bridges Zustand game state and user pointer gestures to DelhiAudioManager.
 * Keyboard hotkeys (U, N, H) are routed centrally via InputManager.
 */
export function AudioController() {
  const screen = useGameStore((s) => s.screen);
  const mode = useGameStore((s) => s.mode);
  const isPaused = useGameStore((s) => s.isPaused);
  const isMuted = useGameStore((s) => s.isMuted);
  const masterVolume = useGameStore((s) => s.settings.masterVolume);
  const musicVolume = useGameStore((s) => s.settings.musicVolume);
  const sfxVolume = useGameStore((s) => s.settings.sfxVolume);
  const weather = useGameStore((s) => s.weather);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);
  const radioTrackIndex = useGameStore((s) => s.radioTrackIndex);
  const completedCount = useGameStore((s) => s.completedMissionIds.length);
  const prevCompletedRef = useRef(completedCount);
  const effectivePaused = screen !== 'playing' || isPaused;

  useEffect(() => {
    audioManager.setAutoplayListener((blocked) => {
      useGameStore.getState().setAudioBlocked(blocked);
    });
    const unlock = () => audioManager.unlock();

    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      audioManager.setAutoplayListener(null);
      worldRuntime.hornActive = false;
      audioManager.stopHorn();
    };
  }, []);

  useEffect(() => {
    audioManager.setMusicMode(mode === 'driving' ? 'car' : 'ambient');
    if (mode !== 'driving') {
      worldRuntime.hornActive = false;
      audioManager.stopHorn();
      if (useGameStore.getState().isHonking) {
        useGameStore.getState().setHonking(false);
      }
    }
  }, [mode]);

  useEffect(() => {
    audioManager.setPaused(effectivePaused);
    if (effectivePaused) {
      worldRuntime.hornActive = false;
      audioManager.stopHorn();
      if (useGameStore.getState().isHonking) {
        useGameStore.getState().setHonking(false);
      }
    }
  }, [effectivePaused]);

  useEffect(() => {
    audioManager.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    audioManager.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useEffect(() => {
    audioManager.setMusicVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    audioManager.setSfxVolume(sfxVolume);
  }, [sfxVolume]);

  useEffect(() => {
    audioManager.setWeather(weather, weatherEffects);
  }, [weather, weatherEffects]);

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
