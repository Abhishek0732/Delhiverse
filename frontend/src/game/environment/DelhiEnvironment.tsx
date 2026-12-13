import { Sky } from '@react-three/drei';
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
}

const PRESETS: Record<TimeOfDay, LightingPreset> = {
  golden: {
    bg: '#e8c9a1',
    fog: '#dfbfa0',
    fogDensity: 0.0019,
    sunPos: [95, 34, -80],
    sunColor: '#ffdcb3',
    sunIntensity: 2.4,
    hemiSky: '#ffe8c8',
    hemiGround: '#7a634c',
    hemiIntensity: 0.78,
    turbidity: 9.2,
    rayleigh: 2.1
  },
  dusk: {
    bg: '#b97b68',
    fog: '#8e625c',
    fogDensity: 0.0024,
    sunPos: [-95, 11, -60],
    sunColor: '#ff9d66',
    sunIntensity: 1.5,
    hemiSky: '#cf877d',
    hemiGround: '#4a3d42',
    hemiIntensity: 0.62,
    turbidity: 12,
    rayleigh: 3.4
  },
  night: {
    bg: '#141a2b',
    fog: '#171f33',
    fogDensity: 0.0028,
    sunPos: [-40, -10, 60],
    sunColor: '#6f8ec7',
    sunIntensity: 0.45,
    hemiSky: '#2e416b',
    hemiGround: '#1a1b22',
    hemiIntensity: 0.48,
    turbidity: 2,
    rayleigh: 0.5
  }
};

export function DelhiEnvironment() {
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const p = PRESETS[timeOfDay];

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
          mieCoefficient={0.012}
          mieDirectionalG={0.82}
        />
      )}

      <hemisphereLight args={[p.hemiSky, p.hemiGround, p.hemiIntensity]} />

      <directionalLight
        position={p.sunPos}
        intensity={p.sunIntensity}
        color={p.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={360}
        shadow-camera-left={-160}
        shadow-camera-right={160}
        shadow-camera-top={160}
        shadow-camera-bottom={-160}
        shadow-bias={-0.0004}
      />

      <directionalLight position={[-60, 28, 80]} intensity={timeOfDay === 'night' ? 0.25 : 0.42} color="#9ec2ea" />
    </>
  );
}
