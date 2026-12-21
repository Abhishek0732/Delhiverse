import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { HumanCharacter } from '../player/HumanCharacter';
import { worldRuntime } from '../systems/worldRuntime';
import {
  isCheckpointSatisfied,
  isWithinCheckpoint,
  selectNextMission
} from './missionDefs';

export function MissionManager() {
  const ringRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const passengerRef = useRef<THREE.Group>(null);
  const stopHintShownRef = useRef(false);

  const screen = useGameStore((s) => s.screen);
  const sessionId = useGameStore((s) => s.sessionId);
  const skipAutoMission = useGameStore((s) => s.skipAutoMission);
  const mode = useGameStore((s) => s.mode);
  const activeMission = useGameStore((s) => s.activeMission);
  const completedMissionIds = useGameStore((s) => s.completedMissionIds);
  const isPaused = useGameStore((s) => s.isPaused);
  const startMission = useGameStore((s) => s.startMission);
  const advanceMissionCheckpoint = useGameStore((s) => s.advanceMissionCheckpoint);
  const completeActiveMission = useGameStore((s) => s.completeActiveMission);
  const failActiveMission = useGameStore((s) => s.failActiveMission);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);

  // Auto-start first mission when a New Game session begins (unless Explore Delhi was chosen)
  const lastStartedSessionRef = useRef(0);
  useEffect(() => {
    if (screen !== 'playing') return;
    if (lastStartedSessionRef.current !== sessionId) {
      lastStartedSessionRef.current = sessionId;
      if (!skipAutoMission && !activeMission) {
        startMission(selectNextMission(completedMissionIds));
      }
    }
  }, [screen, sessionId, skipAutoMission, activeMission, completedMissionIds, startMission]);

  useFrame(({ clock }) => {
    if (screen !== 'playing' || !activeMission || isPaused) return;

    const t = clock.getElapsedTime();
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 1.4;
    }
    if (beaconRef.current) {
      beaconRef.current.scale.setScalar(1 + Math.sin(t * 3.5) * 0.08);
    }
    if (passengerRef.current) {
      const px = activeMission.targetPos[0] + 3.2;
      const pz = activeMission.targetPos[2] + 1.8;
      passengerRef.current.rotation.y = Math.atan2(
        worldRuntime.player.x - px,
        worldRuntime.player.z - pz
      );
    }

    if (activeMission.timeLimitSec !== null) {
      const elapsedSec = (Date.now() - activeMission.startedAtMs) / 1000;
      if (elapsedSec > activeMission.timeLimitSec) {
        if (stopHintShownRef.current) {
          stopHintShownRef.current = false;
          setInteractionPrompt(null);
        }
        failActiveMission('Time expired');
        return;
      }
    }

    const currentCp = activeMission.checkpoints[activeMission.currentCheckpointIdx];
    const activeSpeedMs = mode === 'driving' ? worldRuntime.vehicleSpeedMs : 0;

    if (
      isCheckpointSatisfied(
        worldRuntime.player.x,
        worldRuntime.player.z,
        activeSpeedMs,
        currentCp
      )
    ) {
      if (stopHintShownRef.current) {
        stopHintShownRef.current = false;
        setInteractionPrompt(null);
      }
      if (activeMission.currentCheckpointIdx + 1 < activeMission.checkpoints.length) {
        advanceMissionCheckpoint();
      } else {
        completeActiveMission();
      }
      return;
    }

    const insideZone = isWithinCheckpoint(
      worldRuntime.player.x,
      worldRuntime.player.z,
      currentCp.pos,
      currentCp.radius
    );
    if (insideZone && currentCp.requireStop && Math.abs(activeSpeedMs) > 2.5) {
      if (!stopHintShownRef.current) {
        stopHintShownRef.current = true;
        setInteractionPrompt('Come to a stop inside the checkpoint');
      }
    } else if (stopHintShownRef.current) {
      stopHintShownRef.current = false;
      setInteractionPrompt(null);
    }
  });

  if (!activeMission) return null;

  const [tx, , tz] = activeMission.targetPos;
  const nextCheckpoint = activeMission.checkpoints[activeMission.currentCheckpointIdx + 1];
  const showWaitingPassenger =
    activeMission.type === 'passenger-drop' && activeMission.currentCheckpointIdx === 0;

  return (
    <group>
      <group position={[tx, 0.08, tz]}>
        {showWaitingPassenger && (
          <group ref={passengerRef} position={[3.2, 0.84, 1.8]} rotation={[0, -Math.PI / 4, 0]}>
            <HumanCharacter
              shirtColor="#f59e0b"
              pantsColor="#1e293b"
              skinColor="#b97b4b"
              showBackpack
              constantSpeed={0}
            />
          </group>
        )}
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

      {/* Faint preview ring for next sequential checkpoint */}
      {nextCheckpoint && (
        <mesh
          position={[nextCheckpoint.pos[0], 0.06, nextCheckpoint.pos[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[5.5, 6.5, 28]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={0.8}
            transparent
            opacity={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}
