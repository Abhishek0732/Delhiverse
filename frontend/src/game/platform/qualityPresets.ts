import type { GraphicsQuality } from '../systems/settingsStorage';
import type { DeviceCapabilities } from './deviceCapabilities';

export type TextureTier = 'low' | 'medium' | 'high';

export interface QualityPresetConfig {
  quality: GraphicsQuality;
  dpr: number;
  maxDpr: number;
  shadows: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  shadowCascades: 1 | 2 | 3;
  envResolution: 64 | 128 | 256;
  anisotropy: 1 | 2 | 4 | 8;
  textureTier: TextureTier;
  lodDistanceBias: number;
  rainParticleScale: number;
  dustParticleCount: number;
  maxInstancedTrees: number;
  maxAiVehiclesCap: number;
  maxPedestriansCap: number;
  maxShoppersCap: number;
  enableWetRoadReflections: boolean;
  enableStreetlightPools: boolean;
  enableHdriIbl: boolean;
}

type QualityPresetBase = Omit<QualityPresetConfig, 'quality' | 'dpr' | 'maxDpr'>;

const QUALITY_PRESETS: Record<GraphicsQuality, QualityPresetBase> = {
  low: {
    shadows: false,
    shadowMapSize: 512,
    shadowCascades: 1,
    envResolution: 64,
    anisotropy: 1,
    textureTier: 'low',
    lodDistanceBias: 0.6,
    rainParticleScale: 0.35,
    dustParticleCount: 0,
    maxInstancedTrees: 48,
    maxAiVehiclesCap: 6,
    maxPedestriansCap: 9,
    maxShoppersCap: 16,
    enableWetRoadReflections: false,
    enableStreetlightPools: false,
    enableHdriIbl: false
  },
  medium: {
    shadows: true,
    shadowMapSize: 1024,
    shadowCascades: 2,
    envResolution: 128,
    anisotropy: 2,
    textureTier: 'medium',
    lodDistanceBias: 0.8,
    rainParticleScale: 0.65,
    dustParticleCount: 140,
    maxInstancedTrees: 96,
    maxAiVehiclesCap: 11,
    maxPedestriansCap: 14,
    maxShoppersCap: 28,
    enableWetRoadReflections: true,
    enableStreetlightPools: true,
    enableHdriIbl: true
  },
  high: {
    shadows: true,
    shadowMapSize: 2048,
    shadowCascades: 3,
    envResolution: 256,
    anisotropy: 4,
    textureTier: 'high',
    lodDistanceBias: 1.0,
    rainParticleScale: 1.0,
    dustParticleCount: 300,
    maxInstancedTrees: 160,
    maxAiVehiclesCap: 16,
    maxPedestriansCap: 19,
    maxShoppersCap: 38,
    enableWetRoadReflections: true,
    enableStreetlightPools: true,
    enableHdriIbl: true
  }
};

export function resolveQualityPreset(
  graphicsQuality: GraphicsQuality,
  renderScale: number,
  caps?: Pick<DeviceCapabilities, 'isMobileOrTabletSize' | 'hasTouch'>,
  devicePixelRatio?: number
): QualityPresetConfig {
  const base = QUALITY_PRESETS[graphicsQuality] ?? QUALITY_PRESETS.high;
  const maxDpr = caps?.isMobileOrTabletSize && caps?.hasTouch ? 1.65 : 2.0;
  const rawDpr =
    devicePixelRatio ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const safeDpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const safeRenderScale = Number.isFinite(renderScale) ? renderScale : 1;
  const dpr = Math.min(maxDpr, Math.max(0.5, safeDpr * safeRenderScale));

  return {
    quality: graphicsQuality,
    dpr,
    maxDpr,
    ...base
  };
}

export function clampCapByPreset(densityCap: number, presetCap: number): number {
  return Math.min(densityCap, presetCap);
}
