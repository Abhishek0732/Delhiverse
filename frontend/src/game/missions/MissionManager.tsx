import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { worldRuntime } from '../systems/worldRuntime';
import { isWithinCheckpoint, selectNextMission } from './missionDefs';

export function MissionManager() {
  const ringRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const isPaused = useGameStore((s) => s.isPaused);
  const startMission = useGameStore((s) => s.startMission);
  const completeActiveMission = useGameStore((s) => s.completeActiveMission);
  const failActiveMission = useGameStore((s) => s.failActiveMission);

  // Auto-start first mission on initial load
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current && !activeMission) {
      initializedRef.current = true;
      startMission(selectNextMission(completedMissionIds));
    }
  }, [activeMission, completedMissionIds, startMission]);

  // Allow starting next mission anytime with M key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat) {
        const state = useGameStore.getState();
        if (!state.activeMission && !state.isPaused) {
          state.startMission(selectNextMission(state.completedMissionIds));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useFrame(({ clock }) => {
    if (!activeMission || isPaused) return;

    const t = clock.getElapsedTime();
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 1.4;
    }
    if (beaconRef.current) {
      beaconRef.current.scale.setScalar(1 + Math.sin(t * 3.5) * 0.08);
    }

    if (activeMission.timeLimitSec !== null) {
      const elapsedSec = (Date.now() - activeMission.startedAtMs) / 1000;
      if (elapsedSec > activeMission.timeLimitSec) {
        failActiveMission('Time expired');
        return;
      }
    }

    if (
      isWithinCheckpoint(
        worldRuntime.player.x,
        worldRuntime.player.z,
        activeMission.targetPos,
        10
      )
    ) {
      completeActiveMission();
    }
  });

  if (!activeMission) return null;

  const [tx, , tz] = activeMission.targetPos;

  return (
    <group position={[tx, 0.08, tz]}>
      {/* Ground checkpoint ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[6.4, 7.8, 36]} />
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#f59e0b"
          emissiveIntensity={1.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Vertical translucent guide beam */}
      <mesh ref={beaconRef} position={[0, 14, 0]}>
        <cylinderGeometry args={[1.1, 1.8, 28, 16, 1, true]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={1.1}
          transparent
          opacity={0.28}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
