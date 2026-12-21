import type { WeatherMode } from '../../stores/gameStore';
import type { WeatherQuality } from '../systems/settingsStorage';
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
 * Manages bundled CC-BY 4.0 MP3 music playback, Web Audio SFX bus (horns, engines,
 * chimes), weather rain ambience, and controlled city/traffic ambience.
 */
class DelhiAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicEl: HTMLAudioElement | null = null;
  private currentUrl = '';
  private mp3Failed = false;

  private isMuted = false;
  private isPaused = true;
  private masterVolume = 0.75;
  private musicVolume = 0.85;
  private sfxVolume = 0.8;
  private musicMode: MusicMode = 'ambient';
  private weather: WeatherMode = 'clear';
  private weatherEffects: WeatherQuality = 'full';
  private trackIndex = 0;

  private activeHornOscs: OscillatorNode[] = [];
  private activeHornGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private tireSource: AudioBufferSourceNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;

  private citySource: AudioBufferSourceNode | null = null;
  private cityFilter: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;
  private trafficAmbSource: AudioBufferSourceNode | null = null;
  private trafficAmbFilter: BiquadFilterNode | null = null;
  private trafficAmbPanner: StereoPannerNode | null = null;
  private trafficAmbGain: GainNode | null = null;
  private distantHornTimer: number | null = null;

  private fallbackTimer: number | null = null;
  private fallbackStep = 0;
  private lastCollisionMs = 0;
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

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.musicEl && typeof Audio !== 'undefined') {
      this.musicEl = new Audio();
      this.musicEl.loop = true;
      this.musicEl.preload = 'metadata';
      this.musicEl.addEventListener('error', () => {
        this.mp3Failed = true;
        this.ensureFallbackSynth();
      });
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

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, volume));
    this.syncPlayback();
  }

  setWeather(weather: WeatherMode, weatherEffects: WeatherQuality): void {
    this.weather = weather;
    this.weatherEffects = weatherEffects;
    this.syncAmbience();
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.stopHorn();
      this.stopEngine();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => undefined);
      }
    } else if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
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
    if (!this.ctx || !this.sfxGain || this.isMuted || this.isPaused) return;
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
    gain.connect(this.sfxGain);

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
      !this.sfxGain ||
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
      gain.connect(this.sfxGain);
      osc.start(now);

      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const clamped = Math.min(1, Math.max(0, speedRatio));
    const throttleBoost = throttling ? 0.14 : 0;
    const targetHz =
      profile.idleHz + (profile.maxHz - profile.idleHz) * Math.min(1, clamped + throttleBoost);
    const targetGain = profile.volume * (0.48 + clamped * 0.55 + (throttling ? 0.25 : 0));
    const targetCutoff = profile.cutoffHz * (0.85 + clamped * 0.7 + (throttling ? 0.25 : 0));

    this.engineOsc.type = profile.wave;
    this.engineOsc.frequency.setTargetAtTime(targetHz, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  stopEngine(): void {
    this.stopTireSound();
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

  updateTireSound(speedRatio: number, isBraking: boolean, steerRatio: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.isMuted || this.isPaused) {
      this.stopTireSound();
      return;
    }

    const clamped = Math.min(1, Math.max(0, speedRatio));
    if (clamped < 0.04) {
      this.stopTireSound();
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.tireSource || !this.tireFilter || !this.tireGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.Q.setValueAtTime(1.2, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);

      this.tireSource = src;
      this.tireFilter = filter;
      this.tireGain = gain;
    }

    const scrub = (isBraking && clamped > 0.12 ? 0.55 : 0) + Math.min(0.45, steerRatio * clamped * 0.5);
    const targetFreq = 260 + clamped * 420 + scrub * 650;
    const targetQ = 1.0 + scrub * 2.2;
    const targetVol = 0.012 * clamped + 0.04 * scrub;

    this.tireFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.tireFilter.Q.setTargetAtTime(targetQ, now, 0.06);
    this.tireGain.gain.setTargetAtTime(targetVol, now, 0.06);
  }

  private stopTireSound(): void {
    if (!this.ctx || !this.tireSource) return;
    const now = this.ctx.currentTime;
    const src = this.tireSource;
    const gain = this.tireGain;
    this.tireSource = null;
    this.tireFilter = null;
    this.tireGain = null;

    if (gain) {
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    }
    try {
      src.stop(now + 0.07);
    } catch {
      // Ignore already-stopped source
    }
  }

  playGearShift(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.isPaused) return;
    const now = this.ctx.currentTime;
    this.playTone(135, now, 0.045, 'triangle', 0.05, this.sfxGain);
  }

  playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.isPaused) return;
    const now = this.ctx.currentTime;
    const freq = (sprinting ? 115 : 88) + (Math.random() - 0.5) * 18;
    this.playTone(freq, now, 0.045, 'sine', sprinting ? 0.055 : 0.036, this.sfxGain);
  }

  updateSpatialAmbience(
    playerX: number,
    playerZ: number,
    cameraYaw: number,
    nearestVehX: number | null,
    nearestVehZ: number | null,
    nearestVehSpeed: number,
    districtId: string
  ): void {
    if (
      !this.ctx ||
      !this.sfxGain ||
      !this.noiseBuffer ||
      this.isMuted ||
      this.isPaused ||
      this.sfxVolume <= 0 ||
      this.masterVolume <= 0
    ) {
      this.stopTrafficAmbience();
      return;
    }

    const now = this.ctx.currentTime;

    // Subtle district-specific city ambience tone when not raining
    const isRaining = this.weather === 'rain' && this.weatherEffects !== 'off';
    if (!isRaining && this.cityFilter && this.cityGain) {
      const busyMarket =
        districtId === 'chandni-chowk' ||
        districtId === 'janpath' ||
        districtId === 'noida-sector-18' ||
        districtId === 'east-metro';
      this.cityFilter.frequency.setTargetAtTime(busyMarket ? 440 : 280, now, 0.5);
      this.cityGain.gain.setTargetAtTime(busyMarket ? 0.062 : 0.042, now, 0.5);
    }

    if (nearestVehX === null || nearestVehZ === null || nearestVehSpeed < 0.8) {
      this.stopTrafficAmbience();
      return;
    }

    const dx = nearestVehX - playerX;
    const dz = nearestVehZ - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 55) {
      this.stopTrafficAmbience();
      return;
    }

    if (!this.trafficAmbSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(190, now);
      filter.Q.setValueAtTime(1.1, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(filter);
      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        filter.connect(panner);
        panner.connect(gain);
        this.trafficAmbPanner = panner;
      } else {
        filter.connect(gain);
        this.trafficAmbPanner = null;
      }
      gain.connect(this.sfxGain);
      src.start(now);

      this.trafficAmbSource = src;
      this.trafficAmbFilter = filter;
      this.trafficAmbGain = gain;
    }

    // Camera right vector = (cos(yaw), -sin(yaw))
    const rightDot = (dx * Math.cos(cameraYaw) - dz * Math.sin(cameraYaw)) / Math.max(1, dist);
    const pan = Math.max(-0.85, Math.min(0.85, rightDot));
    const attenuation = Math.max(0, 1 - dist / 55);
    const speedFactor = Math.min(1, nearestVehSpeed / 14);
    const targetVol = 0.065 * attenuation * attenuation * (0.4 + 0.6 * speedFactor);
    const targetFreq = 150 + speedFactor * 210 + attenuation * 120;

    if (this.trafficAmbPanner) {
      this.trafficAmbPanner.pan.setTargetAtTime(pan, now, 0.08);
    }
    this.trafficAmbFilter?.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.trafficAmbGain?.gain.setTargetAtTime(targetVol, now, 0.08);
  }

  private stopTrafficAmbience(): void {
    if (!this.trafficAmbSource) return;
    try {
      this.trafficAmbSource.stop();
      this.trafficAmbSource.disconnect();
    } catch {
      // Ignore already-stopped source
    }
    this.trafficAmbSource = null;
    this.trafficAmbFilter = null;
    this.trafficAmbPanner = null;
    this.trafficAmbGain = null;
  }

  playMissionCompleteChime(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    [60, 64, 67, 72].forEach((midi, idx) => {
      this.playTone(midiToFreq(midi), now + idx * 0.08, 0.35, 'triangle', 0.2, this.sfxGain!);
    });
  }

  private playIgnitionChime(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted) return;
    const now = this.ctx.currentTime;
    this.playTone(196, now, 0.12, 'sawtooth', 0.1, this.sfxGain);
    this.playTone(293.66, now + 0.08, 0.16, 'triangle', 0.12, this.sfxGain);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.5;
    }
    return buffer;
  }

  private syncAmbience(): void {
    const active =
      this.ctx &&
      this.sfxGain &&
      this.noiseBuffer &&
      !this.isMuted &&
      !this.isPaused &&
      this.sfxVolume > 0 &&
      this.masterVolume > 0;

    if (!active) {
      this.stopAmbience();
      return;
    }

    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const isRaining = this.weather === 'rain' && this.weatherEffects !== 'off';

    if (!this.citySource) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isRaining ? 1600 : 280;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain!);
      src.start(now);

      this.citySource = src;
      this.cityFilter = filter;
      this.cityGain = gain;
    }

    const targetCutoff = isRaining ? (this.weatherEffects === 'reduced' ? 1100 : 1850) : 280;
    const targetGain = isRaining ? (this.weatherEffects === 'reduced' ? 0.08 : 0.14) : 0.045;
    this.cityFilter?.frequency.setTargetAtTime(targetCutoff, now, 0.35);
    this.cityGain?.gain.setTargetAtTime(targetGain, now, 0.35);

    if (this.distantHornTimer === null && typeof window !== 'undefined') {
      const scheduleChirp = () => {
        this.distantHornTimer = window.setTimeout(() => {
          this.distantHornTimer = null;
          if (!this.isMuted && !this.isPaused && this.ctx && this.sfxGain) {
            const t = this.ctx.currentTime;
            this.playTone(480, t, 0.09, 'triangle', 0.028, this.sfxGain);
            this.playTone(600, t + 0.02, 0.08, 'triangle', 0.022, this.sfxGain);
          }
          if (!this.isMuted && !this.isPaused) {
            scheduleChirp();
          }
        }, 9000 + Math.random() * 6000);
      };
      scheduleChirp();
    }
  }

  private stopAmbience(): void {
    this.stopTrafficAmbience();
    if (this.distantHornTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.distantHornTimer);
      this.distantHornTimer = null;
    }
    if (this.citySource) {
      try {
        this.citySource.stop();
        this.citySource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.citySource = null;
      this.cityFilter = null;
      this.cityGain = null;
    }
  }

  private syncPlayback(forceRestart = false): void {
    if (this.ctx && this.masterGain) {
      const target = this.isMuted || this.isPaused ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.06);
    }

    this.syncAmbience();

    if (!this.musicEl) return;

    const shouldPlay =
      !this.isMuted && !this.isPaused && this.masterVolume > 0 && this.musicVolume > 0;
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
        this.masterGain &&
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
          this.playTone(
            midiToFreq(bass),
            now,
            0.25,
            'sawtooth',
            0.14 * this.musicVolume,
            this.masterGain
          );
        }
        if (lead !== null) {
          this.playTone(
            midiToFreq(lead),
            now,
            0.25,
            'triangle',
            0.16 * this.musicVolume,
            this.masterGain
          );
        }
        this.fallbackStep = (step + 1) % 32;
      }
      this.fallbackTimer = window.setTimeout(tick, 140);
    };
    this.fallbackTimer = window.setTimeout(tick, 140);
  }

  playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.isPaused) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastCollisionMs < 220) return;
    this.lastCollisionMs = nowMs;

    const clamped = Math.min(1, Math.max(0.15, intensity));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + clamped * 35, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26 * clamped, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    dest: AudioNode
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }
}

export const audioManager = new DelhiAudioManager();
