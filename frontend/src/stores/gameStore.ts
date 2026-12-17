import { create } from 'zustand';

export type DistrictId =
  | 'india-gate'
  | 'kartavya-path'
  | 'central-vista'
  | 'janpath'
  | 'east-metro'
  | 'delhi-mall'
  | 'yamuna-bridge'
  | 'noida-sector-18'
  | 'red-fort'
  | 'chandni-chowk';

export type PlayerMode = 'on-foot' | 'driving';
export type TimeOfDay = 'golden' | 'dusk' | 'night';

export interface ActiveMissionState {
  id: string;
  title: string;
  description: string;
  targetLabel: string;
  targetPos: [number, number, number];
  radius: number;
  rewardRupees: number;
  rewardXp: number;
  timeLimitSec: number | null;
  startedAtMs: number;
}

interface GameState {
  isPaused: boolean;
  pausedAtMs: number | null;
  isPointerLocked: boolean;
  showDebug: boolean;
  mode: PlayerMode;
  activeVehicleLabel: string;
  timeOfDay: TimeOfDay;
  currentDistrict: DistrictId;
  districtLabel: string;
  interactionPrompt: string | null;
  fps: number;
  isSprinting: boolean;
  isMuted: boolean;
  isAudioBlocked: boolean;
  radioTrackIndex: number;
  speedKmh: number;
  handbrakeActive: boolean;
  isHonking: boolean;
  wallet: number;
  xp: number;
  discoveredLocations: DistrictId[];
  activeMission: ActiveMissionState | null;
  completedMissionIds: string[];
  missionBanner: string | null;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  toggleDebug: () => void;
  setPointerLocked: (locked: boolean) => void;
  setMode: (mode: PlayerMode, vehicleLabel?: string) => void;
  cycleTimeOfDay: () => void;
  setDistrict: (id: DistrictId, label: string) => void;
  setInteractionPrompt: (prompt: string | null) => void;
  setFps: (fps: number) => void;
  setSprinting: (sprinting: boolean) => void;
  toggleMuted: () => void;
  setAudioBlocked: (blocked: boolean) => void;
  nextRadioTrack: () => void;
  setHonking: (honking: boolean) => void;
  setVehicleTelemetry: (speedKmh: number, handbrakeActive: boolean) => void;
  startMission: (mission: Omit<ActiveMissionState, 'startedAtMs'>) => void;
  completeActiveMission: () => void;
  failActiveMission: (reason: string) => void;
  clearMissionBanner: () => void;
}

const TIME_CYCLE_ORDER: TimeOfDay[] = ['golden', 'dusk', 'night'];

export const useGameStore = create<GameState>((set) => ({
  isPaused: false,
  pausedAtMs: null,
  isPointerLocked: false,
  showDebug: false,
  mode: 'on-foot',
  activeVehicleLabel: 'Delhi Cruiser',
  timeOfDay: 'golden',
  currentDistrict: 'kartavya-path',
  districtLabel: 'Kartavya Path — Central Delhi',
  interactionPrompt: null,
  fps: 60,
  isSprinting: false,
  isMuted: false,
  isAudioBlocked: false,
  radioTrackIndex: 0,
  speedKmh: 0,
  handbrakeActive: false,
  isHonking: false,
  wallet: 500,
  xp: 0,
  discoveredLocations: ['kartavya-path'],
  activeMission: null,
  completedMissionIds: [],
  missionBanner: null,

  setPaused: (isPaused) =>
    set((state) => {
      if (state.isPaused === isPaused) return state;
      if (isPaused) {
        return { isPaused: true, pausedAtMs: Date.now() };
      }
      const pauseDelta = state.pausedAtMs !== null ? Date.now() - state.pausedAtMs : 0;
      return {
        isPaused: false,
        pausedAtMs: null,
        activeMission: state.activeMission
          ? {
              ...state.activeMission,
              startedAtMs: state.activeMission.startedAtMs + pauseDelta
            }
          : null
      };
    }),
  togglePaused: () =>
    set((state) => {
      const nextPaused = !state.isPaused;
      if (nextPaused) {
        return { isPaused: true, pausedAtMs: Date.now() };
      }
      const pauseDelta = state.pausedAtMs !== null ? Date.now() - state.pausedAtMs : 0;
      return {
        isPaused: false,
        pausedAtMs: null,
        activeMission: state.activeMission
          ? {
              ...state.activeMission,
              startedAtMs: state.activeMission.startedAtMs + pauseDelta
            }
          : null
      };
    }),
  toggleDebug: () => set((state) => ({ showDebug: !state.showDebug })),
  setPointerLocked: (isPointerLocked) => set({ isPointerLocked }),
  setMode: (mode, vehicleLabel) =>
    set((state) => ({
      mode,
      activeVehicleLabel: vehicleLabel ?? state.activeVehicleLabel,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false
    })),
  cycleTimeOfDay: () =>
    set((state) => {
      const idx = TIME_CYCLE_ORDER.indexOf(state.timeOfDay);
      return { timeOfDay: TIME_CYCLE_ORDER[(idx + 1) % TIME_CYCLE_ORDER.length] };
    }),
  setDistrict: (currentDistrict, districtLabel) =>
    set((state) => ({
      currentDistrict,
      districtLabel,
      discoveredLocations: state.discoveredLocations.includes(currentDistrict)
        ? state.discoveredLocations
        : [...state.discoveredLocations, currentDistrict]
    })),
  setInteractionPrompt: (interactionPrompt) => set({ interactionPrompt }),
  setFps: (fps) => set({ fps }),
  setSprinting: (isSprinting) => set({ isSprinting }),
  toggleMuted: () => set((state) => ({ isMuted: !state.isMuted })),
  setAudioBlocked: (isAudioBlocked) => set({ isAudioBlocked }),
  nextRadioTrack: () => set((state) => ({ radioTrackIndex: (state.radioTrackIndex + 1) % 3 })),
  setHonking: (isHonking) => set({ isHonking }),
  setVehicleTelemetry: (speedKmh, handbrakeActive) => set({ speedKmh, handbrakeActive }),
  startMission: (mission) =>
    set({
      activeMission: {
        ...mission,
        startedAtMs: Date.now()
      },
      missionBanner: `Mission Started: ${mission.title}`
    }),
  completeActiveMission: () =>
    set((state) => {
      if (!state.activeMission) return state;
      const m = state.activeMission;
      const alreadyDone = state.completedMissionIds.includes(m.id);
      return {
        activeMission: null,
        wallet: state.wallet + m.rewardRupees,
        xp: state.xp + m.rewardXp,
        completedMissionIds: alreadyDone
          ? state.completedMissionIds
          : [...state.completedMissionIds, m.id],
        missionBanner: `Mission Complete! +₹${m.rewardRupees} • +${m.rewardXp} XP`
      };
    }),
  failActiveMission: (reason) =>
    set({
      activeMission: null,
      missionBanner: `Mission Failed: ${reason}`
    }),
  clearMissionBanner: () => set({ missionBanner: null })
}));
