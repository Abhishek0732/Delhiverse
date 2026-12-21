import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { expDampAlpha } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { computeTargetAtmosphere, getRainParticleCount } from './atmosphereMath';

function RainParticles({ count }: { count: number }) {
  const pointsRef = useRef<THREE.Points>(null);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 76;
      arr[i * 3 + 1] = Math.random() * 34;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    return arr;
  }, [count]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [positions]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, rawDelta) => {
    if (!pointsRef.current || (screen === 'playing' && isPaused)) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const cx = worldRuntime.player.x;
    const cz = worldRuntime.player.z;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      arr[idx + 1] -= 28 * dt;
      arr[idx] -= 1.8 * dt;
      if (arr[idx + 1] < 0) {
        arr[idx] = cx + (Math.random() - 0.5) * 76;
        arr[idx + 1] = 28 + Math.random() * 8;
        arr[idx + 2] = cz + (Math.random() - 0.5) * 76;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        color="#cbd5e1"
        size={0.18}
        transparent
        opacity={0.58}
        depthWrite={false}
      />
    </points>
  );
}

export function DelhiEnvironment() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const weather = useGameStore((s) => s.weather);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const weatherEffects = useGameStore((s) => s.settings.weatherEffects);

  const { scene } = useThree();
  const target = useMemo(
    () => computeTargetAtmosphere(timeOfDay, weather, weatherEffects),
    [timeOfDay, weather, weatherEffects]
  );

  const bgColorRef = useRef<THREE.Color>(new THREE.Color(target.bg));
  const fogRef = useRef<THREE.FogExp2>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);

  const targetBg = useMemo(() => new THREE.Color(target.bg), [target.bg]);
  const targetFog = useMemo(() => new THREE.Color(target.fog), [target.fog]);
  const targetSunColor = useMemo(() => new THREE.Color(target.sunColor), [target.sunColor]);
  const targetHemiSky = useMemo(() => new THREE.Color(target.hemiSky), [target.hemiSky]);
  const targetHemiGround = useMemo(() => new THREE.Color(target.hemiGround), [target.hemiGround]);
  const targetSunPos = useMemo(() => new THREE.Vector3(...target.sunPos), [target.sunPos]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const alpha = expDampAlpha(2.0, dt);

    bgColorRef.current.lerp(targetBg, alpha);
    scene.background = bgColorRef.current;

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
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        target.hemiIntensity,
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
  });

  const shadowSize = graphicsQuality === 'high' ? 2048 : graphicsQuality === 'medium' ? 1024 : 512;
  const envResolution = graphicsQuality === 'high' ? 128 : 64;
  const rainCount = getRainParticleCount(weather, weatherEffects, graphicsQuality);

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

      {/* Procedural IBL environment reflections for glass towers, wet roads, water, and cars */}
      {graphicsQuality !== 'low' && (
        <Environment resolution={envResolution} environmentIntensity={target.envIntensity}>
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
        castShadow={graphicsQuality !== 'low'}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={10}
        shadow-camera-far={440}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={190}
        shadow-camera-bottom={-190}
        shadow-bias={-0.00035}
      />

      <directionalLight
        position={[-70, 30, 90]}
        intensity={timeOfDay === 'night' ? 0.28 : 0.38}
        color="#9ec2ea"
      />

      {rainCount > 0 && <RainParticles count={rainCount} />}
    </>
  );
}
