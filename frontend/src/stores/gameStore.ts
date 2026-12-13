import { create } from 'zustand';

export type DistrictId =
  | 'india-gate'
  | 'kartavya-path'
  | 'central-vista'
  | 'janpath'
  | 'east-metro'
  | 'delhi-mall'
  | 'yamuna-bridge'
  | 'noida-sector-18';

export type PlayerMode = 'on-foot' | 'driving';
export type TimeOfDay = 'golden' | 'dusk' | 'night';

export interface ActiveMissionState {
  id: string;
  title: string;
  description: string;
  targetLabel: string;
  targetPos: [number, number, number];
  rewardRupees: number;
  rewardXp: number;
  timeLimitSec: number | null;
  startedAtMs: number;
}

interface GameState {
  isPaused: boolean;
  isPointerLocked: boolean;
  mode: PlayerMode;
  timeOfDay: TimeOfDay;
  currentDistrict: DistrictId;
  districtLabel: string;
  interactionPrompt: string | null;
  fps: number;
  isSprinting: boolean;
  speedKmh: number;
  handbrakeActive: boolean;
  wallet: number;
  xp: number;
  discoveredLocations: DistrictId[];
  activeMission: ActiveMissionState | null;
  completedMissionIds: string[];
  missionBanner: string | null;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setPointerLocked: (locked: boolean) => void;
  setMode: (mode: PlayerMode) => void;
  cycleTimeOfDay: () => void;
  setDistrict: (id: DistrictId, label: string) => void;
  setInteractionPrompt: (prompt: string | null) => void;
  setFps: (fps: number) => void;
  setSprinting: (sprinting: boolean) => void;
  setVehicleTelemetry: (speedKmh: number, handbrakeActive: boolean) => void;
  startMission: (mission: Omit<ActiveMissionState, 'startedAtMs'>) => void;
  completeActiveMission: () => void;
  failActiveMission: (reason: string) => void;
  clearMissionBanner: () => void;
}

const TIME_CYCLE_ORDER: TimeOfDay[] = ['golden', 'dusk', 'night'];

export const useGameStore = create<GameState>((set) => ({
  isPaused: false,
  isPointerLocked: false,
  mode: 'on-foot',
  timeOfDay: 'golden',
  currentDistrict: 'kartavya-path',
  districtLabel: 'Kartavya Path — Central Delhi',
  interactionPrompt: null,
  fps: 60,
  isSprinting: false,
  speedKmh: 0,
  handbrakeActive: false,
  wallet: 500,
  xp: 0,
  discoveredLocations: ['kartavya-path'],
  activeMission: null,
  completedMissionIds: [],
  missionBanner: null,

  setPaused: (isPaused) => set({ isPaused }),
  togglePaused: () => set((state) => ({ isPaused: !state.isPaused })),
  setPointerLocked: (isPointerLocked) => set({ isPointerLocked }),
  setMode: (mode) => set({ mode, speedKmh: 0, handbrakeActive: false }),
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
