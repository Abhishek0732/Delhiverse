import type { VehicleKind } from '../vehicles/vehicleCatalog';
import { AMBIENT_CITY_TRACK, CAR_RADIO_TRACKS, midiToFreq } from './musicTracks';

export type MusicMode = 'ambient' | 'car';

interface HornProfile {
  freqs: number[];
  cutoffHz: number;
  volume: number;
  wave: OscillatorType;
}

const HORN_PROFILES: Record<VehicleKind, HornProfile> = {
  auto: { freqs: [610, 765], cutoffHz: 2400, volume: 0.24, wave: 'sawtooth' },
  cruiser: { freqs: [410, 516], cutoffHz: 1900, volume: 0.26, wave: 'sawtooth' },
  sedan: { freqs: [435, 548], cutoffHz: 2000, volume: 0.25, wave: 'sawtooth' },
  bus: { freqs: [185, 232, 277], cutoffHz: 1450, volume: 0.34, wave: 'sawtooth' }
};

interface EngineProfile {
  idleHz: number;
  maxHz: number;
  cutoffHz: number;
  volume: number;
  wave: OscillatorType;
}

const ENGINE_PROFILES: Record<VehicleKind, EngineProfile> = {
  auto: { idleHz: 68, maxHz: 148, cutoffHz: 420, volume: 0.055, wave: 'sawtooth' },
  cruiser: { idleHz: 52, maxHz: 128, cutoffHz: 340, volume: 0.05, wave: 'triangle' },
  sedan: { idleHz: 56, maxHz: 134, cutoffHz: 360, volume: 0.048, wave: 'triangle' },
  bus: { idleHz: 38, maxHz: 84, cutoffHz: 250, volume: 0.075, wave: 'sawtooth' }
};

/**
 * Manages real MP3 music playback through a single gesture-blessed HTMLAudioElement
 * so switching between on-foot ambience and Car FM songs works reliably in all browsers,
 * alongside multi-tone vehicle horns.
 */
class DelhiAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private musicEl: HTMLAudioElement | null = null;
  private currentUrl = '';
  private preloaded = false;
  private mp3Failed = false;

  private isMuted = false;
  private isPaused = false;
  private masterVolume = 0.75;
  private musicVolume = 0.85;
  private musicMode: MusicMode = 'ambient';
  private trackIndex = 0;

  private activeHornOscs: OscillatorNode[] = [];
  private activeHornGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private fallbackTimer: number | null = null;
  private fallbackStep = 0;
  private onAutoplayStateChange: ((blocked: boolean) => void) | null = null;

  setAutoplayListener(cb: ((blocked: boolean) => void) | null): void {
    this.onAutoplayStateChange = cb;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.masterVolume;
        this.masterGain.connect(this.ctx.destination);
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.musicEl && typeof Audio !== 'undefined') {
      this.musicEl = new Audio();
      this.musicEl.loop = true;
      this.musicEl.preload = 'auto';
      this.musicEl.addEventListener('error', () => {
        this.mp3Failed = true;
        this.ensureFallbackSynth();
      });
    }

    if (!this.preloaded && typeof fetch !== 'undefined') {
      this.preloaded = true;
      // Warm browser cache for all Car FM songs so sitting in any car plays immediately
      for (const t of CAR_RADIO_TRACKS) {
        void fetch(t.audioUrl).catch(() => undefined);
      }
    }

    this.syncPlayback();
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.stopHorn();
      this.stopEngine();
    }
    this.syncPlayback();
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.min(1, Math.max(0, volume));
    this.syncPlayback();
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.min(1, Math.max(0, volume));
    this.syncPlayback();
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.stopHorn();
      this.stopEngine();
    }
    this.syncPlayback();
  }

  setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (mode === 'car') {
      this.playIgnitionChime();
    } else {
      this.stopHorn();
      this.stopEngine();
    }
    this.syncPlayback();
  }

  setTrackIndex(index: number): void {
    const next =
      ((index % CAR_RADIO_TRACKS.length) + CAR_RADIO_TRACKS.length) % CAR_RADIO_TRACKS.length;
    if (next === this.trackIndex && this.musicMode === 'car') return;
    this.trackIndex = next;
    if (this.musicMode === 'car') {
      this.syncPlayback(true);
    }
  }

  startHorn(kind: VehicleKind): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.isMuted || this.isPaused) return;
    if (this.activeHornOscs.length > 0) return;

    const profile = HORN_PROFILES[kind];
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.cutoffHz, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(profile.volume, now + 0.025);

    filter.connect(gain);
    gain.connect(this.masterGain);

    this.activeHornGain = gain;
    this.activeHornOscs = profile.freqs.map((freq) => {
      const osc = this.ctx!.createOscillator();
      osc.type = profile.wave;
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
      return osc;
    });
  }

  stopHorn(): void {
    if (!this.ctx || this.activeHornOscs.length === 0) return;
    const now = this.ctx.currentTime;
    const oscs = this.activeHornOscs;
    const gain = this.activeHornGain;
    this.activeHornOscs = [];
    this.activeHornGain = null;

    if (gain) {
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    }
    for (const osc of oscs) {
      try {
        osc.stop(now + 0.055);
      } catch {
        // Ignore already-stopped oscillator
      }
    }
  }

  updateEngine(kind: VehicleKind, speedRatio: number, throttling: boolean): void {
    if (
      !this.ctx ||
      !this.masterGain ||
      this.ctx.state !== 'running' ||
      this.isMuted ||
      this.isPaused ||
      this.musicMode !== 'car'
    ) {
      this.stopEngine();
      return;
    }

    const profile = ENGINE_PROFILES[kind];
    const now = this.ctx.currentTime;

    if (!this.engineOsc || !this.engineGain || !this.engineFilter) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(profile.cutoffHz, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);

      const osc = this.ctx.createOscillator();
      osc.type = profile.wave;
      osc.frequency.setValueAtTime(profile.idleHz, now);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);

      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const clamped = Math.min(1, Math.max(0, speedRatio));
    const throttleBoost = throttling ? 0.14 : 0;
    const targetHz = profile.idleHz + (profile.maxHz - profile.idleHz) * Math.min(1, clamped + throttleBoost);
    const targetGain = profile.volume * (0.48 + clamped * 0.55 + (throttling ? 0.25 : 0));
    const targetCutoff = profile.cutoffHz * (0.85 + clamped * 0.7 + (throttling ? 0.25 : 0));

    this.engineOsc.type = profile.wave;
    this.engineOsc.frequency.setTargetAtTime(targetHz, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  stopEngine(): void {
    if (!this.ctx || !this.engineOsc) return;
    const now = this.ctx.currentTime;
    const osc = this.engineOsc;
    const gain = this.engineGain;
    this.engineOsc = null;
    this.engineFilter = null;
    this.engineGain = null;

    if (gain) {
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    }
    try {
      osc.stop(now + 0.08);
    } catch {
      // Ignore already-stopped oscillator
    }
  }

  playMissionCompleteChime(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    [60, 64, 67, 72].forEach((midi, idx) => {
      this.playTone(midiToFreq(midi), now + idx * 0.08, 0.35, 'triangle', 0.2);
    });
  }

  private playIgnitionChime(): void {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    this.playTone(196, now, 0.12, 'sawtooth', 0.1);
    this.playTone(293.66, now + 0.08, 0.16, 'triangle', 0.12);
  }

  private syncPlayback(forceRestart = false): void {
    if (this.ctx && this.masterGain) {
      const target = this.isMuted || this.isPaused ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }

    if (!this.musicEl) return;

    const shouldPlay = !this.isMuted && !this.isPaused && this.masterVolume > 0 && this.musicVolume > 0;
    if (!shouldPlay) {
      this.musicEl.pause();
      return;
    }

    const desiredUrl =
      this.musicMode === 'car'
        ? CAR_RADIO_TRACKS[this.trackIndex].audioUrl
        : AMBIENT_CITY_TRACK.audioUrl;
    const baseVol = this.musicMode === 'car' ? 0.85 : 0.22;
    const desiredVol = Math.min(1, Math.max(0, baseVol * this.masterVolume * this.musicVolume));

    this.musicEl.volume = desiredVol;
    if (forceRestart || this.currentUrl !== desiredUrl) {
      this.currentUrl = desiredUrl;
      this.musicEl.src = desiredUrl;
      this.musicEl.currentTime = 0;
    }

    void this.musicEl
      .play()
      .then(() => {
        this.onAutoplayStateChange?.(false);
      })
      .catch(() => {
        this.onAutoplayStateChange?.(true);
      });
  }

  private ensureFallbackSynth(): void {
    if (this.fallbackTimer !== null) return;
    const tick = () => {
      if (
        this.mp3Failed &&
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.isMuted &&
        !this.isPaused &&
        this.musicMode === 'car'
      ) {
        const track = CAR_RADIO_TRACKS[this.trackIndex];
        const step = this.fallbackStep % 32;
        const bass = track.bassSteps[step];
        const lead = track.leadSteps[step];
        const now = this.ctx.currentTime;
        if (bass !== null) {
          this.playTone(midiToFreq(bass), now, 0.25, 'sawtooth', 0.14 * this.musicVolume);
        }
        if (lead !== null) {
          this.playTone(midiToFreq(lead), now, 0.25, 'triangle', 0.16 * this.musicVolume);
        }
        this.fallbackStep = (step + 1) % 32;
      }
      this.fallbackTimer = window.setTimeout(tick, 140);
    };
    this.fallbackTimer = window.setTimeout(tick, 140);
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }
}

export const audioManager = new DelhiAudioManager();
