import { create } from 'zustand';
import {
  DEFAULT_GAME_SETTINGS,
  hasSavedGame,
  loadSettings,
  saveSettings,
  type GameSettings
} from '../game/systems/settingsStorage';
import { worldRuntime } from '../game/systems/worldRuntime';
import { VEHICLE_SPECS, type VehicleKind } from '../game/vehicles/vehicleCatalog';

export type GameScreen = 'main-menu' | 'playing';
export type MenuSubpanel = 'none' | 'settings' | 'controls' | 'about' | 'garage';
export type VehicleCameraMode = 'third-person' | 'first-person';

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
  screen: GameScreen;
  menuSubpanel: MenuSubpanel;
  sessionId: number;
  hasSave: boolean;
  settings: GameSettings;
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
  vehicleGear: string;
  cameraMode: VehicleCameraMode;
  selectedGarageVehicle: VehicleKind;
  vehiclePaintMap: Record<VehicleKind, string>;
  garageRevision: number;
  handbrakeActive: boolean;
  isHonking: boolean;
  wallet: number;
  xp: number;
  discoveredLocations: DistrictId[];
  activeMission: ActiveMissionState | null;
  completedMissionIds: string[];
  missionBanner: string | null;
  startNewGame: () => void;
  returnToMainMenu: () => void;
  setMenuSubpanel: (panel: MenuSubpanel) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  resetSettings: () => void;
  restartActiveMission: () => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  toggleDebug: () => void;
  toggleCameraMode: () => void;
  selectGarageVehicle: (kind: VehicleKind) => void;
  setVehiclePaint: (kind: VehicleKind, colorHex: string) => void;
  spawnGarageVehicleInWorld: (kind: VehicleKind, colorHex: string) => void;
  showStatusBanner: (msg: string) => void;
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
  setVehicleTelemetry: (speedKmh: number, handbrakeActive: boolean, gear?: string) => void;
  startMission: (mission: Omit<ActiveMissionState, 'startedAtMs'>) => void;
  completeActiveMission: () => void;
  failActiveMission: (reason: string) => void;
  clearMissionBanner: () => void;
}

const TIME_CYCLE_ORDER: TimeOfDay[] = ['golden', 'dusk', 'night'];

function resetRuntimeWorld(): void {
  worldRuntime.player = { x: 0, y: 1.5, z: 24, yaw: Math.PI };
  worldRuntime.lastSafePlayerPos = { x: 0, y: 1.5, z: 24 };
  worldRuntime.playerGrounded = true;
  worldRuntime.camera = { yaw: 0, pitch: 0.24 };
  worldRuntime.vehicle = { x: 7, y: 0.9, z: 14, yaw: 0 };
  worldRuntime.lastSafeVehicleTransform = { x: 7, y: 0.9, z: 14, yaw: 0 };
  worldRuntime.vehicleSpeedMs = 0;
  worldRuntime.isVehicleOccupied = false;
  worldRuntime.activeVehicleId = null;
  worldRuntime.activeVehicleKind = 'cruiser';
  worldRuntime.activeVehiclePaintColor = undefined;
  worldRuntime.hornActive = false;
}

const DEFAULT_VEHICLE_PAINTS: Record<VehicleKind, string> = {
  cruiser: VEHICLE_SPECS.cruiser.colorOptions[0].hex,
  sedan: VEHICLE_SPECS.sedan.colorOptions[0].hex,
  auto: VEHICLE_SPECS.auto.colorOptions[0].hex,
  bus: VEHICLE_SPECS.bus.colorOptions[0].hex
};

export const useGameStore = create<GameState>((set) => ({
  screen: 'main-menu',
  menuSubpanel: 'none',
  sessionId: 1,
  hasSave: hasSavedGame(),
  settings: loadSettings(),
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
  vehicleGear: 'N',
  cameraMode: 'third-person',
  selectedGarageVehicle: 'cruiser',
  vehiclePaintMap: { ...DEFAULT_VEHICLE_PAINTS },
  garageRevision: 0,
  handbrakeActive: false,
  isHonking: false,
  wallet: 500,
  xp: 0,
  discoveredLocations: ['kartavya-path'],
  activeMission: null,
  completedMissionIds: [],
  missionBanner: null,

  startNewGame: () => {
    resetRuntimeWorld();
    set((state) => ({
      screen: 'playing',
      menuSubpanel: 'none',
      sessionId: state.sessionId + 1,
      isPaused: false,
      pausedAtMs: null,
      mode: 'on-foot',
      activeVehicleLabel: 'Delhi Cruiser',
      timeOfDay: 'golden',
      currentDistrict: 'kartavya-path',
      districtLabel: 'Kartavya Path — Central Delhi',
      interactionPrompt: null,
      isSprinting: false,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false,
      wallet: 500,
      xp: 0,
      discoveredLocations: ['kartavya-path'],
      activeMission: null,
      completedMissionIds: [],
      missionBanner: null
    }));
  },
  returnToMainMenu: () => {
    resetRuntimeWorld();
    set({
      screen: 'main-menu',
      menuSubpanel: 'none',
      isPaused: false,
      pausedAtMs: null,
      mode: 'on-foot',
      interactionPrompt: null,
      isSprinting: false,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false,
      activeMission: null,
      missionBanner: null
    });
  },
  setMenuSubpanel: (menuSubpanel) => set({ menuSubpanel }),
  updateSettings: (partial) =>
    set((state) => {
      const next = { ...state.settings, ...partial };
      saveSettings(next);
      return { settings: next };
    }),
  resetSettings: () => {
    const next = { ...DEFAULT_GAME_SETTINGS };
    saveSettings(next);
    set({ settings: next });
  },
  restartActiveMission: () =>
    set((state) => {
      if (!state.activeMission) return state;
      return {
        isPaused: false,
        pausedAtMs: null,
        activeMission: {
          ...state.activeMission,
          startedAtMs: Date.now()
        },
        missionBanner: `Mission Restarted: ${state.activeMission.title}`
      };
    }),
  setPaused: (isPaused) =>
    set((state) => {
      if (state.screen !== 'playing' || state.isPaused === isPaused) return state;
      if (isPaused) {
        return { isPaused: true, pausedAtMs: Date.now(), menuSubpanel: 'none' };
      }
      const pauseDelta = state.pausedAtMs !== null ? Date.now() - state.pausedAtMs : 0;
      return {
        isPaused: false,
        pausedAtMs: null,
        menuSubpanel: 'none',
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
      if (state.screen !== 'playing') {
        if (state.menuSubpanel !== 'none') {
          return { menuSubpanel: 'none' };
        }
        return state;
      }
      if (state.isPaused && state.menuSubpanel !== 'none') {
        return { menuSubpanel: 'none' };
      }
      const nextPaused = !state.isPaused;
      if (nextPaused) {
        return { isPaused: true, pausedAtMs: Date.now(), menuSubpanel: 'none' };
      }
      const pauseDelta = state.pausedAtMs !== null ? Date.now() - state.pausedAtMs : 0;
      return {
        isPaused: false,
        pausedAtMs: null,
        menuSubpanel: 'none',
        activeMission: state.activeMission
          ? {
              ...state.activeMission,
              startedAtMs: state.activeMission.startedAtMs + pauseDelta
            }
          : null
      };
    }),
  toggleDebug: () => set((state) => ({ showDebug: !state.showDebug })),
  toggleCameraMode: () =>
    set((state) => ({
      cameraMode: state.cameraMode === 'third-person' ? 'first-person' : 'third-person'
    })),
  selectGarageVehicle: (selectedGarageVehicle) => set({ selectedGarageVehicle }),
  setVehiclePaint: (kind, colorHex) =>
    set((state) => ({
      vehiclePaintMap: { ...state.vehiclePaintMap, [kind]: colorHex }
    })),
  spawnGarageVehicleInWorld: (kind, colorHex) =>
    set((state) => {
      // Unpark any currently driven world vehicle before switching
      if (worldRuntime.activeVehicleId) {
        const prev = worldRuntime.vehicles.find((v) => v.id === worldRuntime.activeVehicleId);
        if (prev) {
          prev.x = worldRuntime.vehicle.x;
          prev.y = 0;
          prev.z = worldRuntime.vehicle.z;
          prev.yaw = worldRuntime.vehicle.yaw;
          prev.behavior = 'parked';
          prev.speed = 0;
          prev.hiddenWhileDriven = false;
        }
      }

      // Ensure a dedicated garage slot vehicle exists in worldRuntime.vehicles
      let garageRecord = worldRuntime.vehicles.find((v) => v.id === 'starter-cruiser');
      if (!garageRecord && worldRuntime.vehicles.length > 0) {
        garageRecord = worldRuntime.vehicles[0];
      }
      const spawnX = worldRuntime.player.x;
      const spawnZ = worldRuntime.player.z;
      const spawnYaw = worldRuntime.player.yaw;

      if (garageRecord) {
        garageRecord.kind = kind;
        garageRecord.paintColor = colorHex;
        garageRecord.behavior = 'parked';
        garageRecord.x = spawnX;
        garageRecord.y = 0;
        garageRecord.z = spawnZ;
        garageRecord.yaw = spawnYaw;
        garageRecord.speed = 0;
        garageRecord.hiddenWhileDriven = true;
      }

      worldRuntime.activeVehicleId = garageRecord?.id ?? 'garage-active';
      worldRuntime.activeVehicleKind = kind;
      worldRuntime.activeVehiclePaintColor = colorHex;
      worldRuntime.vehicle = { x: spawnX, y: 0.9, z: spawnZ, yaw: spawnYaw };
      worldRuntime.isVehicleOccupied = true;

      return {
        selectedGarageVehicle: kind,
        vehiclePaintMap: { ...state.vehiclePaintMap, [kind]: colorHex },
        garageRevision: state.garageRevision + 1,
        isPaused: false,
        pausedAtMs: null,
        menuSubpanel: 'none',
        mode: 'driving',
        activeVehicleLabel: VEHICLE_SPECS[kind].label,
        speedKmh: 0,
        vehicleGear: 'N',
        handbrakeActive: false,
        interactionPrompt: null,
        missionBanner: `Garage: Driving ${VEHICLE_SPECS[kind].label}`
      };
    }),
  showStatusBanner: (missionBanner) => set({ missionBanner }),
  setPointerLocked: (isPointerLocked) => set({ isPointerLocked }),
  setMode: (mode, vehicleLabel) =>
    set((state) => ({
      mode,
      activeVehicleLabel: vehicleLabel ?? state.activeVehicleLabel,
      speedKmh: 0,
      vehicleGear: 'N',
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
  setVehicleTelemetry: (speedKmh, handbrakeActive, vehicleGear = 'N') =>
    set({ speedKmh, handbrakeActive, vehicleGear }),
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
