import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore, type TimeOfDay } from '../../stores/gameStore';
import { loadHdriEnvMap } from '../assets/assetLoader';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';
import { expDampAlpha } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import {
  computeTargetAtmosphere,
  getDustParticleCount,
  getRainParticleCount,
  getRainSplashCount,
  getSkyCelestialState
} from './atmosphereMath';

const HDRI_ASSET_BY_TIME: Record<TimeOfDay, string> = {
  golden: 'hdri-golden',
  dusk: 'hdri-dusk',
  night: 'hdri-night'
};

interface RainDropState {
  x: number;
  y: number;
  z: number;
  speed: number;
  yaw: number;
  scaleY: number;
}

function RainParticles({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const geometry = useMemo(() => new THREE.PlaneGeometry(0.024, 0.95), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#d8e3ef',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
    []
  );

  const drops = useMemo<RainDropState[]>(() => {
    const list: RainDropState[] = new Array(count);
    for (let i = 0; i < count; i++) {
      list[i] = {
        x: (Math.random() - 0.5) * 76,
        y: Math.random() * 34,
        z: (Math.random() - 0.5) * 76,
        speed: 24 + Math.random() * 10,
        yaw: Math.random() * Math.PI,
        scaleY: 0.8 + Math.random() * 0.55
      };
    }
    return list;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = count;
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      dummy.position.set(cx + d.x, d.y, cz + d.z);
      dummy.rotation.set(0, d.yaw, 0.085);
      dummy.scale.set(1, d.scaleY, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count, drops, dummy]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh || (screen === 'playing' && isPaused)) return;

    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;

    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.y -= d.speed * dt;
      d.x -= 2.1 * dt;
      if (d.y < 0) {
        d.x = (Math.random() - 0.5) * 76;
        d.y = 28 + Math.random() * 8;
        d.z = (Math.random() - 0.5) * 76;
      } else {
        // Keep streaks wrapped around the moving player
        if (d.x < -38) d.x += 76;
        else if (d.x > 38) d.x -= 76;
        if (d.z < -38) d.z += 76;
        else if (d.z > 38) d.z -= 76;
      }

      dummy.position.set(cx + d.x, d.y, cz + d.z);
      dummy.rotation.set(0, d.yaw, 0.085);
      dummy.scale.set(1, d.scaleY, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
    />
  );
}

interface DustMoteState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  phase: number;
  scale: number;
}

function DustParticles({
  count,
  color,
  opacity
}: {
  count: number;
  color: string;
  opacity: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const elapsedRef = useRef(0);

  const geometry = useMemo(() => new THREE.CircleGeometry(0.045, 6), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f7e1bd',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
    []
  );

  useEffect(() => {
    material.color.set(color);
    material.opacity = opacity;
  }, [material, color, opacity]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const motes = useMemo<DustMoteState[]>(() => {
    const list: DustMoteState[] = new Array(count);
    for (let i = 0; i < count; i++) {
      list[i] = {
        x: (Math.random() - 0.5) * 52,
        y: 0.6 + Math.random() * 14,
        z: (Math.random() - 0.5) * 52,
        vx: 0.35 + Math.random() * 0.55,
        vz: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        scale: 0.65 + Math.random() * 0.85
      };
    }
    return list;
  }, [count]);

  useFrame(({ camera }, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh || (screen === 'playing' && isPaused)) return;

    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    elapsedRef.current += dt;
    const t = elapsedRef.current;
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;

    for (let i = 0; i < count; i++) {
      const m = motes[i];
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      if (m.x > 26) m.x -= 52;
      else if (m.x < -26) m.x += 52;
      if (m.z > 26) m.z -= 52;
      else if (m.z < -26) m.z += 52;

      const bobY = m.y + Math.sin(t * 0.85 + m.phase) * 0.35;
      dummy.position.set(cx + m.x, bobY, cz + m.z);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.setScalar(m.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
    />
  );
}

interface RainSplashState {
  x: number;
  z: number;
  age: number;
  speed: number;
  maxScale: number;
}

function RainSplashes({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const geometry = useMemo(() => {
    const geo = new THREE.RingGeometry(0.055, 0.072, 12);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#94a3b8',
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
    []
  );

  const splashes = useMemo<RainSplashState[]>(() => {
    const list: RainSplashState[] = new Array(count);
    for (let i = 0; i < count; i++) {
      list[i] = {
        x: (Math.random() - 0.5) * 56,
        z: (Math.random() - 0.5) * 56,
        age: Math.random(),
        speed: 1.8 + Math.random() * 1.1,
        maxScale: 0.75 + Math.random() * 0.4
      };
    }
    return list;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = count;
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;

    for (let i = 0; i < count; i++) {
      const s = splashes[i];
      const scale = 0.55 + s.age * s.maxScale;
      const fade = Math.sin(s.age * Math.PI) * (1 - 0.35 * s.age);
      dummy.position.set(cx + s.x, 0.045, cz + s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scale, 1, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      tempColor.setRGB(0.62 * fade, 0.68 * fade, 0.76 * fade);
      mesh.setColorAt(i, tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count, splashes, dummy, tempColor]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh || (screen === 'playing' && isPaused)) return;

    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;

    for (let i = 0; i < count; i++) {
      const s = splashes[i];
      s.age += s.speed * dt;
      if (s.age >= 1) {
        s.age -= 1;
        s.x = (Math.random() - 0.5) * 56;
        s.z = (Math.random() - 0.5) * 56;
      }

      const scale = 0.55 + s.age * s.maxScale;
      const fade = Math.sin(s.age * Math.PI) * (1 - 0.35 * s.age);
      dummy.position.set(cx + s.x, 0.045, cz + s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scale, 1, scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      tempColor.setRGB(0.62 * fade, 0.68 * fade, 0.76 * fade);
      mesh.setColorAt(i, tempColor);
    }

    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
    />
  );
}

function createSunGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 253, 244, 1.0)');
  grad.addColorStop(0.08, 'rgba(255, 242, 206, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 214, 152, 0.45)');
  grad.addColorStop(0.5, 'rgba(255, 178, 108, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 154, 84, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMoonTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  // Soft atmospheric moonlight halo
  const halo = ctx.createRadialGradient(half, half, half * 0.18, half, half, half);
  halo.addColorStop(0.0, 'rgba(226, 236, 255, 0.45)');
  halo.addColorStop(0.35, 'rgba(196, 216, 255, 0.18)');
  halo.addColorStop(1.0, 'rgba(160, 190, 245, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp lunar disc
  const discR = size * 0.19;
  ctx.save();
  ctx.beginPath();
  ctx.arc(half, half, discR, 0, Math.PI * 2);
  ctx.clip();

  const discGrad = ctx.createRadialGradient(
    half - discR * 0.25,
    half - discR * 0.25,
    discR * 0.1,
    half,
    half,
    discR
  );
  discGrad.addColorStop(0.0, '#fbfdff');
  discGrad.addColorStop(0.7, '#dce7fb');
  discGrad.addColorStop(1.0, '#b9cbe8');
  ctx.fillStyle = discGrad;
  ctx.fillRect(half - discR, half - discR, discR * 2, discR * 2);

  // Subtle lunar mare patches
  ctx.fillStyle = 'rgba(148, 168, 200, 0.22)';
  ctx.beginPath();
  ctx.arc(half - discR * 0.22, half - discR * 0.08, discR * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(half + discR * 0.26, half + discR * 0.18, discR * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function SunHorizonGlare({
  sunRef,
  fallbackSunPos,
  tintColor,
  opacity,
  scale
}: {
  sunRef: React.RefObject<THREE.DirectionalLight | null>;
  fallbackSunPos: THREE.Vector3;
  tintColor: string;
  opacity: number;
  scale: number;
}) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const glowTex = useMemo(() => createSunGlowTexture(), []);

  useEffect(() => {
    return () => {
      glowTex?.dispose();
    };
  }, [glowTex]);

  useFrame(({ camera }) => {
    const sprite = spriteRef.current;
    if (!sprite) return;
    const srcPos = sunRef.current ? sunRef.current.position : fallbackSunPos;
    tmpDir.copy(srcPos).normalize();
    sprite.position.copy(camera.position).addScaledVector(tmpDir, 440);
    sprite.scale.set(scale, scale * 0.86, 1);
  });

  if (!glowTex) return null;

  return (
    <sprite ref={spriteRef} frustumCulled={false}>
      <spriteMaterial
        map={glowTex}
        color={tintColor}
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        depthTest
        fog={false}
        toneMapped={false}
      />
    </sprite>
  );
}

function NightMoonAndStars({
  moonPos,
  moonOpacity,
  starOpacity,
  starCount
}: {
  moonPos: THREE.Vector3;
  moonOpacity: number;
  starOpacity: number;
  starCount: number;
}) {
  const moonSpriteRef = useRef<THREE.Sprite>(null);
  const starsRef = useRef<THREE.Points>(null);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const moonTex = useMemo(() => createMoonTexture(), []);

  const starGeo = useMemo(() => {
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    let seed = 4242;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const radius = 465;
    for (let i = 0; i < starCount; i++) {
      const az = nextRand() * Math.PI * 2;
      // Bias stars above the lower city horizon (elevation ~10 deg to 82 deg)
      const elev = 0.17 + Math.pow(nextRand(), 0.72) * 1.26;
      const cosE = Math.cos(elev);
      positions[i * 3] = Math.cos(az) * cosE * radius;
      positions[i * 3 + 1] = Math.sin(elev) * radius;
      positions[i * 3 + 2] = Math.sin(az) * cosE * radius;

      const brightness = 0.45 + nextRand() * 0.55;
      const temp = nextRand();
      if (temp < 0.25) {
        // Cool blue-white star
        colors[i * 3] = 0.78 * brightness;
        colors[i * 3 + 1] = 0.88 * brightness;
        colors[i * 3 + 2] = 1.0 * brightness;
      } else if (temp > 0.84) {
        // Warm pale gold star
        colors[i * 3] = 1.0 * brightness;
        colors[i * 3 + 1] = 0.9 * brightness;
        colors[i * 3 + 2] = 0.75 * brightness;
      } else {
        colors[i * 3] = brightness;
        colors[i * 3 + 1] = brightness;
        colors[i * 3 + 2] = brightness;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [starCount]);

  useEffect(() => {
    return () => {
      moonTex?.dispose();
      starGeo.dispose();
    };
  }, [moonTex, starGeo]);

  useFrame(({ camera }) => {
    if (moonSpriteRef.current) {
      tmpDir.copy(moonPos).normalize();
      moonSpriteRef.current.position.copy(camera.position).addScaledVector(tmpDir, 450);
    }
    if (starsRef.current) {
      starsRef.current.position.copy(camera.position);
    }
  });

  return (
    <group>
      <points ref={starsRef} geometry={starGeo} frustumCulled={false}>
        <pointsMaterial
          size={1.85}
          sizeAttenuation={false}
          vertexColors
          transparent
          opacity={starOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          depthTest
          fog={false}
        />
      </points>
      {moonTex && (
        <sprite ref={moonSpriteRef} scale={[56, 56, 1]} frustumCulled={false}>
          <spriteMaterial
            map={moonTex}
            color="#eef4ff"
            transparent
            opacity={moonOpacity}
            depthWrite={false}
            depthTest
            fog={false}
          />
        </sprite>
      )}
    </group>
  );
}

export function DelhiEnvironment() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);

  const { scene, gl } = useThree();

  const qualityPreset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const target = useMemo(
    () => computeTargetAtmosphere(timeOfDay, weather, weatherEffects),
    [timeOfDay, weather, weatherEffects]
  );

  const [loadedHdri, setLoadedHdri] = useState<{
    timeOfDay: TimeOfDay;
    texture: THREE.Texture | null;
  } | null>(null);

  const bgColorRef = useRef<THREE.Color>(new THREE.Color(target.bg));
  const fogRef = useRef<THREE.FogExp2>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const prevShadowMapSizeRef = useRef<number>(qualityPreset.shadowMapSize);
  const prevShadowsRef = useRef<boolean>(qualityPreset.shadows);

  const targetBg = useMemo(() => new THREE.Color(target.bg), [target.bg]);
  const targetFog = useMemo(() => new THREE.Color(target.fog), [target.fog]);
  const targetSunColor = useMemo(() => new THREE.Color(target.sunColor), [target.sunColor]);
  const targetHemiSky = useMemo(() => new THREE.Color(target.hemiSky), [target.hemiSky]);
  const targetHemiGround = useMemo(() => new THREE.Color(target.hemiGround), [target.hemiGround]);
  const targetSunPos = useMemo(() => new THREE.Vector3(...target.sunPos), [target.sunPos]);

  // Load HDRI IBL for medium/high presets; fall back cleanly to Lightformer if unavailable
  useEffect(() => {
    if (!qualityPreset.enableHdriIbl) {
      setLoadedHdri(null);
      return;
    }

    let cancelled = false;
    setLoadedHdri(null);

    void loadHdriEnvMap(HDRI_ASSET_BY_TIME[timeOfDay], gl).then((tex) => {
      if (!cancelled) {
        setLoadedHdri({ timeOfDay, texture: tex });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [qualityPreset.enableHdriIbl, timeOfDay, gl]);

  const hasActiveHdri =
    qualityPreset.enableHdriIbl &&
    loadedHdri !== null &&
    loadedHdri.timeOfDay === timeOfDay &&
    loadedHdri.texture !== null;

  // Single Environment Ownership: either HDRI PMREM on scene.environment OR Lightformer <Environment>, never both
  useEffect(() => {
    if (!qualityPreset.enableHdriIbl) {
      scene.environment = null;
      return;
    }

    if (hasActiveHdri && loadedHdri?.texture) {
      scene.environment = loadedHdri.texture;
      scene.environmentIntensity = target.envIntensity;
    }
  }, [qualityPreset.enableHdriIbl, hasActiveHdri, loadedHdri, scene, target.envIntensity]);

  useEffect(() => {
    return () => {
      scene.environment = null;
    };
  }, [scene]);

  // Runtime shadow map resize without stale shadow render targets
  useEffect(() => {
    const sun = sunRef.current;
    if (!sun) return;
    if (
      prevShadowMapSizeRef.current !== qualityPreset.shadowMapSize ||
      prevShadowsRef.current !== qualityPreset.shadows
    ) {
      sun.shadow.mapSize.set(qualityPreset.shadowMapSize, qualityPreset.shadowMapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.needsUpdate = true;
      prevShadowMapSizeRef.current = qualityPreset.shadowMapSize;
      prevShadowsRef.current = qualityPreset.shadows;
    }
  }, [qualityPreset.shadowMapSize, qualityPreset.shadows]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const alpha = expDampAlpha(2.0, dt);

    bgColorRef.current.lerp(targetBg, alpha);
    scene.background = bgColorRef.current;

    gl.toneMappingExposure = THREE.MathUtils.lerp(
      gl.toneMappingExposure,
      target.toneMappingExposure,
      alpha
    );

    if (hasActiveHdri) {
      scene.environmentIntensity = THREE.MathUtils.lerp(
        scene.environmentIntensity,
        target.envIntensity,
        alpha
      );
    }

    if (fogRef.current) {
      fogRef.current.color.lerp(targetFog, alpha);
      fogRef.current.density = THREE.MathUtils.lerp(
        fogRef.current.density,
        target.fogDensity,
        alpha
      );
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(targetHemiSky, alpha);
      hemiRef.current.groundColor.lerp(targetHemiGround, alpha);
      const targetHemiTotal =
        target.hemiIntensity +
        target.hemisphereBounceBoost * (qualityPreset.enableHdriIbl ? 0.35 : 1.0);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        targetHemiTotal,
        alpha
      );
    }

    if (sunRef.current) {
      sunRef.current.color.lerp(targetSunColor, alpha);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        sunRef.current.intensity,
        target.sunIntensity,
        alpha
      );
      sunRef.current.position.lerp(targetSunPos, alpha);
    }

    if (fillRef.current) {
      fillRef.current.intensity = THREE.MathUtils.lerp(
        fillRef.current.intensity,
        target.fillIntensity,
        alpha
      );
    }
  });

  const baseRainCount = getRainParticleCount(weather, weatherEffects, graphicsQuality);
  const rainCount =
    baseRainCount > 0 ? Math.max(1, Math.round(baseRainCount * qualityPreset.rainParticleScale)) : 0;
  const splashCount = getRainSplashCount(rainCount, graphicsQuality);
  const dustCount = getDustParticleCount(weather, weatherEffects, graphicsQuality);
  const dustColor =
    timeOfDay === 'night' ? '#9cb3db' : timeOfDay === 'dusk' ? '#eab696' : '#f7e1bd';
  const dustOpacity =
    (weather === 'haze' ? 0.34 : 0.22) * Math.max(0.35, target.dustDensity);

  const celestials = useMemo(
    () => getSkyCelestialState(timeOfDay, weather, weatherEffects),
    [timeOfDay, weather, weatherEffects]
  );

  const showLightformerEnv = qualityPreset.enableHdriIbl && !hasActiveHdri;

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={[target.fog, target.fogDensity]} />

      {timeOfDay !== 'night' && weather !== 'rain' && (
        <Sky
          distance={450000}
          sunPosition={target.sunPos}
          turbidity={target.turbidity}
          rayleigh={target.rayleigh}
          mieCoefficient={0.011}
          mieDirectionalG={0.82}
        />
      )}

      {celestials.showSunGlare && (
        <SunHorizonGlare
          sunRef={sunRef}
          fallbackSunPos={targetSunPos}
          tintColor={timeOfDay === 'dusk' ? '#ffb37d' : '#ffe6bc'}
          opacity={celestials.sunGlareOpacity}
          scale={celestials.sunGlareScale}
        />
      )}

      {celestials.showNightCelestials && (
        <NightMoonAndStars
          moonPos={targetSunPos}
          moonOpacity={celestials.moonOpacity}
          starOpacity={celestials.starOpacity}
          starCount={graphicsQuality === 'low' ? 160 : 340}
        />
      )}

      {/* Fallback Lightformer IBL mounted only while HDRI is loading or unsupported */}
      {showLightformerEnv && (
        <Environment
          resolution={qualityPreset.envResolution}
          environmentIntensity={target.envIntensity}
        >
          <Lightformer
            form="rect"
            intensity={timeOfDay === 'night' ? 0.6 : 2.2}
            color={target.sunColor}
            scale={[40, 12, 1]}
            position={[0, 18, -30]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="ring"
            intensity={timeOfDay === 'night' ? 0.4 : 1.1}
            color={target.hemiSky}
            scale={24}
            position={[0, 26, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.5}
            color={target.hemiGround}
            scale={[50, 50, 1]}
            position={[0, -12, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>
      )}

      <hemisphereLight
        ref={hemiRef}
        args={[target.hemiSky, target.hemiGround, target.hemiIntensity]}
      />

      <directionalLight
        ref={sunRef}
        position={target.sunPos}
        intensity={target.sunIntensity}
        color={target.sunColor}
        castShadow={qualityPreset.shadows}
        shadow-mapSize-width={qualityPreset.shadowMapSize}
        shadow-mapSize-height={qualityPreset.shadowMapSize}
        shadow-camera-near={10}
        shadow-camera-far={440}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={190}
        shadow-camera-bottom={-190}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      <directionalLight
        ref={fillRef}
        position={[-70, 30, 90]}
        intensity={target.fillIntensity}
        color={timeOfDay === 'night' ? '#84a6df' : '#a8c9ef'}
      />

      {rainCount > 0 && <RainParticles count={rainCount} />}
      {splashCount > 0 && <RainSplashes count={splashCount} />}
      {dustCount > 0 && (
        <DustParticles count={dustCount} color={dustColor} opacity={dustOpacity} />
      )}
    </>
  );
}
