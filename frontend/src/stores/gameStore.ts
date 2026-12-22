import { create } from 'zustand';
import { gameInput } from '../game/systems/InputManager';
import type {
  MissionCheckpoint,
  MissionDef,
  MissionType
} from '../game/missions/missionDefs';
import {
  DEFAULT_GAME_SETTINGS,
  hasSavedGame,
  loadSettings,
  saveSettings,
  type GameSettings
} from '../game/systems/settingsStorage';
import {
  buildSaveSlotData,
  deleteSaveSlot,
  exportSaveJson,
  loadGameFromSlot,
  normalizePaintMap,
  parseImportedSaveJson,
  saveGameToSlot,
  type SaveSlotData,
  type SaveSlotInput
} from '../game/storage/saveStorage';
import { resolveCentralDelhiDistrict } from '../game/systems/movementMath';
import { worldRuntime } from '../game/systems/worldRuntime';
import { VEHICLE_ORDER, VEHICLE_SPECS, type VehicleKind } from '../game/vehicles/vehicleCatalog';

export type GameScreen = 'main-menu' | 'playing';
export type MenuSubpanel =
  | 'none'
  | 'settings'
  | 'controls'
  | 'about'
  | 'garage'
  | 'missions'
  | 'map'
  | 'statistics';
export type VehicleCameraMode = 'third-person' | 'first-person';
export type MissionStatus = 'idle' | 'active' | 'completed' | 'failed' | 'cancelled';

export interface CustomWaypoint {
  label: string;
  pos: [number, number, number];
}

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
export type WeatherMode = 'clear' | 'haze' | 'rain';

export interface ActiveMissionState {
  id: string;
  type: MissionType;
  title: string;
  description: string;
  checkpoints: MissionCheckpoint[];
  currentCheckpointIdx: number;
  targetLabel: string;
  targetPos: [number, number, number];
  radius: number;
  requireStop: boolean;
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
  lastSavedAt: string | null;
  isLoadingTransition: boolean;
  loadingProgress: number;
  worldReady: boolean;
  loadingLocationLabel: string;
  skipAutoMission: boolean;
  customWaypoint: CustomWaypoint | null;
  settings: GameSettings;
  isPaused: boolean;
  pausedAtMs: number | null;
  isPointerLocked: boolean;
  showDebug: boolean;
  mode: PlayerMode;
  activeVehicleLabel: string;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  currentDistrict: DistrictId;
  districtLabel: string;
  interactionPrompt: string | null;
  fps: number;
  sprintEnabled: boolean;
  isSprinting: boolean;
  isMuted: boolean;
  speedKmh: number;
  vehicleGear: string;
  vehicleRpm: number;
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
  missionStatus: MissionStatus;
  completedMissionIds: string[];
  missionBestTimes: Record<string, number>;
  missionBanner: string | null;
  startNewGame: () => void;
  exploreDelhi: () => void;
  setWorldReady: (sessionId: number, progress: number, ready: boolean) => void;
  clearLoadingTransition: () => void;
  setCustomWaypoint: (waypoint: CustomWaypoint | null) => void;
  continueSavedGame: () => Promise<boolean>;
  saveCurrentGame: (silent?: boolean) => Promise<boolean>;
  exportCurrentSaveJson: () => string;
  importSaveJsonString: (rawJson: string) => Promise<boolean>;
  deleteSavedGame: () => Promise<void>;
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
  cycleWeather: () => void;
  setDistrict: (id: DistrictId, label: string) => void;
  setInteractionPrompt: (prompt: string | null) => void;
  setFps: (fps: number) => void;
  setSprintEnabled: (enabled: boolean) => void;
  toggleSprintEnabled: () => boolean;
  setSprinting: (sprinting: boolean) => void;
  toggleMuted: () => void;
  setHonking: (honking: boolean) => void;
  setVehicleTelemetry: (
    speedKmh: number,
    handbrakeActive: boolean,
    gear?: string,
    vehicleRpm?: number
  ) => void;
  startMission: (mission: MissionDef) => void;
  advanceMissionCheckpoint: () => void;
  completeActiveMission: () => void;
  cancelActiveMission: () => void;
  failActiveMission: (reason: string) => void;
  clearMissionBanner: () => void;
}

const TIME_CYCLE_ORDER: TimeOfDay[] = ['golden', 'dusk', 'night'];
const WEATHER_CYCLE_ORDER: WeatherMode[] = ['clear', 'haze', 'rain'];

function resetRuntimeWorld(): void {
  worldRuntime.player = { x: 0, y: 1.5, z: 24, yaw: Math.PI };
  worldRuntime.lastSafePlayerPos = { x: 0, y: 1.5, z: 24 };
  worldRuntime.playerGrounded = true;
  worldRuntime.camera = { yaw: 0, pitch: 0.24 };
  worldRuntime.vehicle = { x: 7, y: 0.9, z: 14, yaw: 0 };
  worldRuntime.lastSafeVehicleTransform = { x: 7, y: 0.9, z: 14, yaw: 0 };
  worldRuntime.vehicleSpeedMs = 0;
  worldRuntime.engineRpmRatio = 0.14;
  worldRuntime.physicsStepped = false;
  worldRuntime.readySessionId = 0;
  worldRuntime.isVehicleOccupied = false;
  worldRuntime.activeVehicleId = null;
  worldRuntime.activeVehicleKind = 'cruiser';
  worldRuntime.activeVehiclePaintColor = undefined;
  worldRuntime.hornActive = false;
  gameInput.setTouchSprintEnabled(false);
}

const DEFAULT_VEHICLE_PAINTS: Record<VehicleKind, string> = {
  cruiser: VEHICLE_SPECS.cruiser.colorOptions[0].hex,
  sedan: VEHICLE_SPECS.sedan.colorOptions[0].hex,
  auto: VEHICLE_SPECS.auto.colorOptions[0].hex,
  bus: VEHICLE_SPECS.bus.colorOptions[0].hex
};

function buildSaveInputFromStore(state: GameState): SaveSlotInput {
  const pos = state.mode === 'driving' ? worldRuntime.vehicle : worldRuntime.player;
  return {
    playerPosition: {
      x: Number(pos.x.toFixed(2)),
      y: Number(Math.max(1.2, pos.y).toFixed(2)),
      z: Number(pos.z.toFixed(2)),
      yaw: Number(pos.yaw.toFixed(4))
    },
    selectedGarageVehicle: state.selectedGarageVehicle,
    vehiclePaintMap: state.vehiclePaintMap,
    wallet: state.wallet,
    xp: state.xp,
    discoveredLocations: state.discoveredLocations,
    completedMissionIds: state.completedMissionIds,
    missionBestTimes: state.missionBestTimes,
    timeOfDay: state.timeOfDay,
    weather: state.weather,
    isMuted: state.isMuted
  };
}

function applySavedDataToStore(
  data: SaveSlotData,
  set: (partial: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => void
): void {
  resetRuntimeWorld();
  worldRuntime.player = {
    x: data.playerPosition.x,
    y: Math.max(1.2, data.playerPosition.y),
    z: data.playerPosition.z,
    yaw: data.playerPosition.yaw
  };
  worldRuntime.lastSafePlayerPos = {
    x: worldRuntime.player.x,
    y: worldRuntime.player.y,
    z: worldRuntime.player.z
  };
  const district = resolveCentralDelhiDistrict(worldRuntime.player.x, worldRuntime.player.z);
  const paintMap = normalizePaintMap(data.vehiclePaintMap, DEFAULT_VEHICLE_PAINTS);

  set((state) => ({
    screen: 'playing',
    menuSubpanel: 'none',
    sessionId: state.sessionId + 1,
    hasSave: true,
    lastSavedAt: data.savedAt,
    isLoadingTransition: true,
    loadingProgress: 15,
    worldReady: false,
    loadingLocationLabel: district.label,
    skipAutoMission: true,
    customWaypoint: null,
    isPaused: false,
    pausedAtMs: null,
    mode: 'on-foot',
    activeVehicleLabel: VEHICLE_SPECS[data.selectedGarageVehicle].label,
    selectedGarageVehicle: data.selectedGarageVehicle,
    vehiclePaintMap: paintMap,
    timeOfDay: data.timeOfDay,
    weather: data.weather,
    currentDistrict: district.id,
    districtLabel: district.label,
    wallet: data.wallet,
    xp: data.xp,
    discoveredLocations:
      data.discoveredLocations.length > 0 ? data.discoveredLocations : ['kartavya-path'],
    completedMissionIds: data.completedMissionIds,
    missionBestTimes: data.missionBestTimes,
    isMuted: data.isMuted,
    activeMission: null,
    missionStatus: 'idle',
    sprintEnabled: false,
    isSprinting: false,
    missionBanner: 'Saved progress restored'
  }));
}

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'main-menu',
  menuSubpanel: 'none',
  sessionId: 1,
  hasSave: hasSavedGame(),
  lastSavedAt: null,
  isLoadingTransition: false,
  loadingProgress: 0,
  worldReady: false,
  loadingLocationLabel: 'Kartavya Path — Central Delhi',
  skipAutoMission: false,
  customWaypoint: null,
  settings: loadSettings(),
  isPaused: false,
  pausedAtMs: null,
  isPointerLocked: false,
  showDebug: false,
  mode: 'on-foot',
  activeVehicleLabel: 'Delhi Cruiser',
  timeOfDay: 'golden',
  weather: 'clear',
  currentDistrict: 'kartavya-path',
  districtLabel: 'Kartavya Path — Central Delhi',
  interactionPrompt: null,
  fps: 60,
  sprintEnabled: false,
  isSprinting: false,
  isMuted: false,
  speedKmh: 0,
  vehicleGear: 'N',
  vehicleRpm: 14,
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
  missionStatus: 'idle',
  completedMissionIds: [],
  missionBestTimes: {},
  missionBanner: null,

  startNewGame: () => {
    resetRuntimeWorld();
    set((state) => ({
      screen: 'playing',
      menuSubpanel: 'none',
      sessionId: state.sessionId + 1,
      isLoadingTransition: true,
      loadingProgress: 15,
      worldReady: false,
      loadingLocationLabel: 'Kartavya Path — Central Delhi',
      skipAutoMission: false,
      customWaypoint: null,
      isPaused: false,
      pausedAtMs: null,
      mode: 'on-foot',
      activeVehicleLabel: 'Delhi Cruiser',
      timeOfDay: 'golden',
      weather: 'clear',
      currentDistrict: 'kartavya-path',
      districtLabel: 'Kartavya Path — Central Delhi',
      interactionPrompt: null,
      sprintEnabled: false,
      isSprinting: false,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false,
      wallet: 500,
      xp: 0,
      discoveredLocations: ['kartavya-path'],
      activeMission: null,
      missionStatus: 'idle',
      completedMissionIds: [],
      missionBestTimes: {},
      missionBanner: null
    }));
  },
  exploreDelhi: () => {
    resetRuntimeWorld();
    set((state) => ({
      screen: 'playing',
      menuSubpanel: 'none',
      sessionId: state.sessionId + 1,
      isLoadingTransition: true,
      loadingProgress: 15,
      worldReady: false,
      loadingLocationLabel: 'India Gate & Kartavya Path — Free Roam',
      skipAutoMission: true,
      customWaypoint: null,
      isPaused: false,
      pausedAtMs: null,
      mode: 'on-foot',
      activeVehicleLabel: 'Delhi Cruiser',
      timeOfDay: 'golden',
      weather: 'clear',
      currentDistrict: 'kartavya-path',
      districtLabel: 'Kartavya Path — Central Delhi',
      interactionPrompt: null,
      sprintEnabled: false,
      isSprinting: false,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false,
      activeMission: null,
      missionStatus: 'idle',
      missionBanner: 'Free Exploration Mode — Tap/Press M anytime for Missions'
    }));
  },
  setWorldReady: (sessionId, loadingProgress, worldReady) =>
    set((state) => (state.sessionId === sessionId ? { loadingProgress, worldReady } : state)),
  clearLoadingTransition: () => set({ isLoadingTransition: false }),
  setCustomWaypoint: (customWaypoint) => set({ customWaypoint }),
  continueSavedGame: async () => {
    const saved = await loadGameFromSlot();
    if (!saved) {
      set({ hasSave: false, missionBanner: 'No valid save data found on this browser.' });
      return false;
    }
    applySavedDataToStore(saved, set);
    return true;
  },
  saveCurrentGame: async (silent = false) => {
    const snapshot = buildSaveInputFromStore(get());
    const ok = await saveGameToSlot(snapshot);
    if (ok) {
      set({
        hasSave: true,
        lastSavedAt: new Date().toISOString(),
        ...(silent ? {} : { missionBanner: 'Game saved locally to this browser.' })
      });
    } else if (!silent) {
      set({ missionBanner: 'Unable to save (browser storage unavailable or full).' });
    }
    return ok;
  },
  exportCurrentSaveJson: () => {
    const data = buildSaveSlotData(buildSaveInputFromStore(get()));
    return exportSaveJson(data);
  },
  importSaveJsonString: async (rawJson: string) => {
    const parsed = parseImportedSaveJson(rawJson);
    if (!parsed) {
      set({ missionBanner: 'Invalid or unsupported save backup file.' });
      return false;
    }
    await saveGameToSlot({
      playerPosition: parsed.playerPosition,
      selectedGarageVehicle: parsed.selectedGarageVehicle,
      vehiclePaintMap: parsed.vehiclePaintMap,
      wallet: parsed.wallet,
      xp: parsed.xp,
      discoveredLocations: parsed.discoveredLocations,
      completedMissionIds: parsed.completedMissionIds,
      missionBestTimes: parsed.missionBestTimes,
      timeOfDay: parsed.timeOfDay,
      weather: parsed.weather,
      isMuted: parsed.isMuted
    });
    applySavedDataToStore(parsed, set);
    set({ missionBanner: 'Save backup imported and restored.' });
    return true;
  },
  deleteSavedGame: async () => {
    await deleteSaveSlot();
    set({ hasSave: false, lastSavedAt: null });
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
      sprintEnabled: false,
      isSprinting: false,
      speedKmh: 0,
      handbrakeActive: false,
      isHonking: false,
      activeMission: null,
      missionStatus: 'idle',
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
      const first = state.activeMission.checkpoints[0];
      return {
        isPaused: false,
        pausedAtMs: null,
        menuSubpanel: 'none',
        missionStatus: 'active',
        activeMission: {
          ...state.activeMission,
          currentCheckpointIdx: 0,
          targetLabel: first.label,
          targetPos: first.pos,
          radius: first.radius,
          requireStop: Boolean(first.requireStop),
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
      gameInput.setTouchSprintEnabled(false);

      return {
        selectedGarageVehicle: kind,
        vehiclePaintMap: { ...state.vehiclePaintMap, [kind]: colorHex },
        garageRevision: state.garageRevision + 1,
        isPaused: false,
        pausedAtMs: null,
        menuSubpanel: 'none',
        mode: 'driving',
        sprintEnabled: false,
        isSprinting: false,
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
  setMode: (mode, vehicleLabel) => {
    if (mode === 'driving') {
      gameInput.setTouchSprintEnabled(false);
    }
    set((state) => ({
      mode,
      activeVehicleLabel: vehicleLabel ?? state.activeVehicleLabel,
      ...(mode === 'driving' ? { sprintEnabled: false, isSprinting: false } : {}),
      speedKmh: 0,
      vehicleGear: 'N',
      handbrakeActive: false,
      isHonking: false
    }));
  },
  cycleTimeOfDay: () =>
    set((state) => {
      const idx = TIME_CYCLE_ORDER.indexOf(state.timeOfDay);
      return { timeOfDay: TIME_CYCLE_ORDER[(idx + 1) % TIME_CYCLE_ORDER.length] };
    }),
  cycleWeather: () =>
    set((state) => {
      const idx = WEATHER_CYCLE_ORDER.indexOf(state.weather);
      return { weather: WEATHER_CYCLE_ORDER[(idx + 1) % WEATHER_CYCLE_ORDER.length] };
    }),
  setDistrict: (currentDistrict, districtLabel) =>
    set((state) => {
      const isNew = !state.discoveredLocations.includes(currentDistrict);
      const nextXp = isNew ? state.xp + 40 : state.xp;
      const nextWallet = isNew ? state.wallet + 100 : state.wallet;
      if (isNew) {
        queueMicrotask(() => {
          void get().saveCurrentGame(true);
        });
      }
      return {
        currentDistrict,
        districtLabel,
        wallet: nextWallet,
        xp: nextXp,
        discoveredLocations: isNew
          ? [...state.discoveredLocations, currentDistrict]
          : state.discoveredLocations,
        missionBanner: isNew
          ? `Discovered ${districtLabel}! +₹100 • +40 XP`
          : state.missionBanner
      };
    }),
  setInteractionPrompt: (interactionPrompt) => set({ interactionPrompt }),
  setFps: (fps) => set({ fps }),
  setSprintEnabled: (sprintEnabled) => {
    gameInput.setTouchSprintEnabled(sprintEnabled);
    set({ sprintEnabled });
  },
  toggleSprintEnabled: () => {
    const next = !get().sprintEnabled;
    gameInput.setTouchSprintEnabled(next);
    set({ sprintEnabled: next });
    return next;
  },
  setSprinting: (isSprinting) => set({ isSprinting }),
  toggleMuted: () => set((state) => ({ isMuted: !state.isMuted })),
  setHonking: (isHonking) => set({ isHonking }),
  setVehicleTelemetry: (speedKmh, handbrakeActive, vehicleGear = 'N', vehicleRpm = 14) =>
    set({ speedKmh, handbrakeActive, vehicleGear, vehicleRpm }),
  startMission: (mission) => {
    const first = mission.checkpoints[0];
    set({
      missionStatus: 'active',
      isPaused: false,
      pausedAtMs: null,
      menuSubpanel: 'none',
      activeMission: {
        id: mission.id,
        type: mission.type,
        title: mission.title,
        description: mission.description,
        checkpoints: mission.checkpoints,
        currentCheckpointIdx: 0,
        targetLabel: first.label,
        targetPos: first.pos,
        radius: first.radius,
        requireStop: Boolean(first.requireStop),
        rewardRupees: mission.rewardRupees,
        rewardXp: mission.rewardXp,
        timeLimitSec: mission.timeLimitSec,
        startedAtMs: Date.now()
      },
      missionBanner: `Mission Started: ${mission.title}`
    });
  },
  advanceMissionCheckpoint: () =>
    set((state) => {
      const m = state.activeMission;
      if (!m) return state;
      const nextIdx = m.currentCheckpointIdx + 1;
      if (nextIdx >= m.checkpoints.length) return state;
      const nextCp = m.checkpoints[nextIdx];
      return {
        activeMission: {
          ...m,
          currentCheckpointIdx: nextIdx,
          targetLabel: nextCp.label,
          targetPos: nextCp.pos,
          radius: nextCp.radius,
          requireStop: Boolean(nextCp.requireStop)
        },
        missionBanner: `Checkpoint ${nextIdx}/${m.checkpoints.length} • Next: ${nextCp.label}`
      };
    }),
  completeActiveMission: () =>
    set((state) => {
      if (!state.activeMission) return state;
      const m = state.activeMission;
      const alreadyDone = state.completedMissionIds.includes(m.id);
      const elapsedSec = Math.max(0.1, Number(((Date.now() - m.startedAtMs) / 1000).toFixed(1)));
      const prevBest = state.missionBestTimes[m.id];
      const nextBest = prevBest === undefined ? elapsedSec : Math.min(prevBest, elapsedSec);

      const nextXp = alreadyDone ? state.xp : state.xp + m.rewardXp;
      const nextWallet = alreadyDone ? state.wallet : state.wallet + m.rewardRupees;

      const newlyUnlockedVehicles = VEHICLE_ORDER.filter(
        (kind) =>
          VEHICLE_SPECS[kind].unlockXp > state.xp && VEHICLE_SPECS[kind].unlockXp <= nextXp
      ).map((kind) => VEHICLE_SPECS[kind].label);

      const unlockSuffix =
        newlyUnlockedVehicles.length > 0
          ? ` • Unlocked: ${newlyUnlockedVehicles.join(', ')}!`
          : '';

      queueMicrotask(() => {
        void get().saveCurrentGame(true);
      });

      return {
        activeMission: null,
        missionStatus: 'completed',
        wallet: nextWallet,
        xp: nextXp,
        completedMissionIds: alreadyDone
          ? state.completedMissionIds
          : [...state.completedMissionIds, m.id],
        missionBestTimes: { ...state.missionBestTimes, [m.id]: nextBest },
        missionBanner: alreadyDone
          ? `${m.title} Complete (Replay • ${elapsedSec}s • Best ${nextBest}s)`
          : `Mission Complete! +₹${m.rewardRupees} • +${m.rewardXp} XP (${elapsedSec}s)${unlockSuffix}`
      };
    }),
  cancelActiveMission: () =>
    set((state) => {
      if (!state.activeMission) return state;
      return {
        activeMission: null,
        missionStatus: 'cancelled',
        missionBanner: `Mission Cancelled: ${state.activeMission.title} (Free Exploration)`
      };
    }),
  failActiveMission: (reason) =>
    set({
      activeMission: null,
      missionStatus: 'failed',
      missionBanner: `Mission Failed: ${reason}`
    }),
  clearMissionBanner: () => set({ missionBanner: null })
}));
