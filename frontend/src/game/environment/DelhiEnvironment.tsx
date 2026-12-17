import { Environment, Lightformer, Sky } from '@react-three/drei';
import { useGameStore, type TimeOfDay } from '../../stores/gameStore';

interface LightingPreset {
  bg: string;
  fog: string;
  fogDensity: number;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  turbidity: number;
  rayleigh: number;
  envIntensity: number;
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  golden: {
    bg: '#dcc5a7',
    fog: '#d8be9e',
    fogDensity: 0.0017,
    sunPos: [105, 42, -85],
    sunColor: '#ffe1bd',
    sunIntensity: 2.6,
    hemiSky: '#fff0d6',
    hemiGround: '#6f5a44',
    hemiIntensity: 0.68,
    turbidity: 8.5,
    rayleigh: 1.9,
    envIntensity: 0.72
  },
  dusk: {
    bg: '#b57865',
    fog: '#8b5e58',
    fogDensity: 0.0022,
    sunPos: [-100, 14, -60],
    sunColor: '#ffa26e',
    sunIntensity: 1.65,
    hemiSky: '#cf877d',
    hemiGround: '#43383e',
    hemiIntensity: 0.55,
    turbidity: 11.5,
    rayleigh: 3.1,
    envIntensity: 0.52
  },
  night: {
    bg: '#101626',
    fog: '#141c2f',
    fogDensity: 0.0026,
    sunPos: [-40, -10, 60],
    sunColor: '#7797d1',
    sunIntensity: 0.42,
    hemiSky: '#2c3f68',
    hemiGround: '#171920',
    hemiIntensity: 0.45,
    turbidity: 2,
    rayleigh: 0.5,
    envIntensity: 0.35
  }
};

export function DelhiEnvironment() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const p = PRESETS[timeOfDay];
  const shadowSize = graphicsQuality === 'high' ? 2048 : graphicsQuality === 'medium' ? 1024 : 512;
  const envResolution = graphicsQuality === 'high' ? 128 : 64;

  return (
    <>
      <color attach="background" args={[p.bg]} />
      <fogExp2 attach="fog" args={[p.fog, p.fogDensity]} />

      {timeOfDay !== 'night' && (
        <Sky
          distance={450000}
          sunPosition={p.sunPos}
          turbidity={p.turbidity}
          rayleigh={p.rayleigh}
          mieCoefficient={0.011}
          mieDirectionalG={0.82}
        />
      )}

      {/* Procedural IBL environment reflections for glass towers, water, and cars */}
      {graphicsQuality !== 'low' && (
        <Environment resolution={envResolution} environmentIntensity={p.envIntensity}>
          <Lightformer
            form="rect"
            intensity={timeOfDay === 'night' ? 0.6 : 2.2}
            color={p.sunColor}
            scale={[40, 12, 1]}
            position={[0, 18, -30]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="ring"
            intensity={timeOfDay === 'night' ? 0.4 : 1.1}
            color={p.hemiSky}
            scale={24}
            position={[0, 26, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.5}
            color={p.hemiGround}
            scale={[50, 50, 1]}
            position={[0, -12, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </Environment>
      )}

      <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemiIntensity]} />

      <directionalLight
        position={p.sunPos}
        intensity={p.sunIntensity}
        color={p.sunColor}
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
        intensity={timeOfDay === 'night' ? 0.25 : 0.38}
        color="#9ec2ea"
      />
    </>
  );
}
