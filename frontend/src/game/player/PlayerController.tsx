import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { audioManager } from '../audio/AudioManager';
import { gameInput } from '../systems/InputManager';
import { resolveObstacleVelocity } from '../physics/obstacleGuard';
import {
  computeCameraRelativeMovement,
  computeSafeCameraDistance,
  expDampAlpha,
  lerpAngle,
  resolveCentralDelhiDistrict,
  stepHorizontalVelocity
} from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { clampToWorldBounds, PLAYER_SPAWN } from '../world/worldData';
import { useGameStore } from '../../stores/gameStore';
import { findNearestEnterableVehicle, VEHICLE_SPECS } from '../vehicles/vehicleCatalog';
import { HumanCharacter } from './HumanCharacter';

const JUMP_VELOCITY = 8.4;

export function PlayerController() {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const characterMeshRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const { rapier, world } = useRapier();

  const cameraYawRef = useRef(0);
  const cameraPitchRef = useRef(0.24);
  const cameraDistanceRef = useRef(6.5);
  const characterYawRef = useRef(Math.PI);
  const cameraLookTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCameraPos = useMemo(() => new THREE.Vector3(), []);

  const fpsAccum = useRef({ frames: 0, elapsed: 0 });
  const lastDistrictId = useRef<string>('kartavya-path');
  const lastSprintState = useRef(false);
  const lastPromptRef = useRef<string | null>(null);
  const prevModeRef = useRef<'on-foot' | 'driving'>('on-foot');
  const moveSpeedRef = useRef(0);
  const velXRef = useRef(0);
  const velZRef = useRef(0);
  const groundedRef = useRef(true);
  const wasGroundedRef = useRef(true);
  const landingDipRef = useRef(0);
  const footstepAccumRef = useRef(0);
  const smoothedCamDistRef = useRef(6.5);

  const screen = useGameStore((s) => s.screen);
  const sessionId = useGameStore((s) => s.sessionId);
  const mode = useGameStore((s) => s.mode);
  const isPaused = useGameStore((s) => s.isPaused);
  const mouseSensitivity = useGameStore((s) => s.settings.mouseSensitivity);
  const cameraSensitivity = useGameStore((s) => s.settings.cameraSensitivity);
  const setMode = useGameStore((s) => s.setMode);
  const setDistrict = useGameStore((s) => s.setDistrict);
  const setFps = useGameStore((s) => s.setFps);
  const setSprinting = useGameStore((s) => s.setSprinting);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);

  useEffect(() => {
    const body = rigidBodyRef.current;
    if (!body) return;
    gameInput.clearKeys();
    gameInput.resetLookDelta();
    moveSpeedRef.current = 0;
    velXRef.current = 0;
    velZRef.current = 0;
    wasGroundedRef.current = true;
    landingDipRef.current = 0;
    smoothedCamDistRef.current = 6.5;
    lastDistrictId.current = 'kartavya-path';
    lastPromptRef.current = null;
    prevModeRef.current = 'on-foot';
    body.setGravityScale(1, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setTranslation(
      {
        x: worldRuntime.player.x,
        y: Math.max(1.2, worldRuntime.player.y),
        z: worldRuntime.player.z
      },
      true
    );
    characterYawRef.current = worldRuntime.player.yaw;
    cameraYawRef.current = 0;
    cameraPitchRef.current = 0.24;
    cameraDistanceRef.current = 6.5;
    if (characterMeshRef.current) {
      characterMeshRef.current.rotation.y = Math.PI;
    }
  }, [sessionId]);

  useEffect(() => {
    const body = rigidBodyRef.current;
    if (!body) return;

    if (mode === 'driving' && prevModeRef.current === 'on-foot') {
      // Park player collider safely out of the way while inside the car
      moveSpeedRef.current = 0;
    velXRef.current = 0;
    velZRef.current = 0;
    wasGroundedRef.current = true;
    landingDipRef.current = 0;
    smoothedCamDistRef.current = 6.5;
      if (lastSprintState.current) {
        lastSprintState.current = false;
        setSprinting(false);
      }
      body.setGravityScale(0, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation({ x: worldRuntime.vehicle.x, y: -30, z: worldRuntime.vehicle.z }, true);
    } else if (mode === 'on-foot' && prevModeRef.current === 'driving') {
      gameInput.clearKeys();
      gameInput.resetLookDelta();
      body.setGravityScale(1, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation(
        { x: worldRuntime.player.x, y: worldRuntime.player.y, z: worldRuntime.player.z },
        true
      );
      characterYawRef.current = worldRuntime.player.yaw;
      if (characterMeshRef.current) {
        characterMeshRef.current.rotation.y = characterYawRef.current;
      }
      cameraYawRef.current = worldRuntime.camera.yaw;
      cameraPitchRef.current = THREE.MathUtils.clamp(worldRuntime.camera.pitch, 0.06, 1.15);
    }

    prevModeRef.current = mode;
  }, [mode, setSprinting]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(Math.max(rawDelta, 0), 0.05);

    // Update FPS readout every 0.5 seconds without per-frame React state churn
    fpsAccum.current.frames += 1;
    fpsAccum.current.elapsed += rawDelta;
    if (fpsAccum.current.elapsed >= 0.5) {
      const measuredFps = Math.round(fpsAccum.current.frames / fpsAccum.current.elapsed);
      setFps(measuredFps);
      fpsAccum.current.frames = 0;
      fpsAccum.current.elapsed = 0;
    }

    const body = rigidBodyRef.current;
    if (screen !== 'playing') {
      camera.position.set(0, 4.2, 32);
      cameraLookTarget.set(0, 3.2, -95);
      camera.lookAt(cameraLookTarget);
      return;
    }
    if (!body || isPaused || mode !== 'on-foot') return;

    const look = gameInput.consumeLookDelta();
    cameraYawRef.current -= look.dx * 0.0032 * mouseSensitivity;
    cameraPitchRef.current = THREE.MathUtils.clamp(
      cameraPitchRef.current + look.dy * 0.0026 * mouseSensitivity,
      0.06,
      1.15
    );
    cameraDistanceRef.current = THREE.MathUtils.clamp(
      cameraDistanceRef.current + look.zoom * cameraSensitivity,
      3.5,
      14
    );
    worldRuntime.camera.yaw = cameraYawRef.current;
    worldRuntime.camera.pitch = cameraPitchRef.current;

    const input = gameInput.getSnapshot();
    let pos = body.translation();

    // Prevent falling forever or leaving the playable NCR world boundary
    const bounded = clampToWorldBounds(pos.x, pos.z, 4);
    if (pos.y < -5 || bounded.clamped) {
      const safe = worldRuntime.lastSafePlayerPos;
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (pos.y < -5) {
        body.setTranslation(
          { x: safe.x || PLAYER_SPAWN.x, y: Math.max(1.5, safe.y + 0.5), z: safe.z || PLAYER_SPAWN.z },
          true
        );
      } else {
        body.setTranslation({ x: bounded.x, y: pos.y, z: bounded.z }, true);
      }
      pos = body.translation();
    }

    const currentVel = body.linvel();

    // Update shared player transform for minimap, missions, and vehicle proximity
    worldRuntime.player.x = pos.x;
    worldRuntime.player.y = pos.y;
    worldRuntime.player.z = pos.z;
    worldRuntime.player.yaw = characterYawRef.current;

    // Check proximity to ANY vehicle in the world (parked or traffic)
    const nearestVehicle = findNearestEnterableVehicle(worldRuntime.vehicles, pos.x, pos.z);
    const nextPrompt = nearestVehicle
      ? `Press E to enter ${VEHICLE_SPECS[nearestVehicle.kind].label}`
      : null;
    if (nextPrompt !== lastPromptRef.current) {
      lastPromptRef.current = nextPrompt;
      setInteractionPrompt(nextPrompt);
    }

    if (input.interact && nearestVehicle) {
      nearestVehicle.hiddenWhileDriven = true;
      worldRuntime.activeVehicleId = nearestVehicle.id;
      worldRuntime.activeVehicleKind = nearestVehicle.kind;
      worldRuntime.activeVehiclePaintColor = nearestVehicle.paintColor;
      worldRuntime.vehicle.x = nearestVehicle.x;
      worldRuntime.vehicle.y = Math.max(0.2, nearestVehicle.y);
      worldRuntime.vehicle.z = nearestVehicle.z;
      worldRuntime.vehicle.yaw = nearestVehicle.yaw;
      worldRuntime.isVehicleOccupied = true;
      lastPromptRef.current = null;
      setInteractionPrompt(null);
      setMode('driving', VEHICLE_SPECS[nearestVehicle.kind].label);
      return;
    }

    // Ground check just outside the bottom of the capsule (radius 0.35 + halfHeight 0.55 = 0.90)
    const groundRay = new rapier.Ray(
      { x: pos.x, y: pos.y - 0.92, z: pos.z },
      { x: 0, y: -1, z: 0 }
    );
    const groundHit = world.castRay(groundRay, 0.22, true);
    const isGrounded = groundHit !== null && currentVel.y <= 0.5;
    if (isGrounded && pos.y >= -0.5) {
      worldRuntime.lastSafePlayerPos = { x: pos.x, y: pos.y, z: pos.z };
    }

    const move = computeCameraRelativeMovement(input, cameraYawRef.current);
    let vx = move.vx;
    let vz = move.vz;

    // Multi-height forward raycast outside the 0.35m capsule radius so player stops cleanly at any obstacle
    if (move.speed > 0.1) {
      const dirX = vx / move.speed;
      const dirZ = vz / move.speed;
      const sideX = -dirZ;
      const sideZ = dirX;
      const maxCheckDist = Math.max(0.22, move.speed * delta + 0.15);

      let nearestDist = Infinity;
      let hitNormalX = -dirX;
      let hitNormalZ = -dirZ;

      for (const lat of [-0.24, 0, 0.24]) {
        for (const hOffset of [-0.45, 0.25]) {
          const ray = new rapier.Ray(
            {
              x: pos.x + dirX * 0.38 + sideX * lat,
              y: pos.y + hOffset,
              z: pos.z + dirZ * 0.38 + sideZ * lat
            },
            { x: dirX, y: 0, z: dirZ }
          );
          const hit = world.castRayAndGetNormal(ray, maxCheckDist, true);
          if (hit && hit.timeOfImpact < nearestDist) {
            nearestDist = hit.timeOfImpact;
            hitNormalX = hit.normal.x;
            hitNormalZ = hit.normal.z;
          }
        }
      }

      if (nearestDist < Infinity) {
        const guarded = resolveObstacleVelocity(vx, vz, hitNormalX, hitNormalZ);
        vx = guarded.vx;
        vz = guarded.vz;
      }
    }

    const stepped = stepHorizontalVelocity(
      velXRef.current,
      velZRef.current,
      vx,
      vz,
      isGrounded,
      delta
    );
    velXRef.current = stepped.vx;
    velZRef.current = stepped.vz;

    if (!wasGroundedRef.current && isGrounded && currentVel.y < -2.5) {
      landingDipRef.current = Math.min(0.14, Math.abs(currentVel.y) * 0.015);
    }
    wasGroundedRef.current = isGrounded;
    landingDipRef.current *= Math.exp(-14 * delta);

    moveSpeedRef.current = Math.hypot(stepped.vx, stepped.vz);
    groundedRef.current = isGrounded;
    worldRuntime.playerGrounded = isGrounded;

    if (isGrounded && moveSpeedRef.current > 0.85) {
      footstepAccumRef.current += delta * (1.25 + moveSpeedRef.current * 0.19);
      if (footstepAccumRef.current >= 1) {
        footstepAccumRef.current = 0;
        audioManager.playFootstep(input.sprint);
      }
    } else {
      footstepAccumRef.current = 0.65;
    }
    const nextVy = input.jump && isGrounded ? JUMP_VELOCITY : currentVel.y;

    body.setLinvel({ x: stepped.vx, y: nextVy, z: stepped.vz }, true);

    const isActivelySprinting = input.sprint && move.speed > 0;
    if (isActivelySprinting !== lastSprintState.current) {
      lastSprintState.current = isActivelySprinting;
      setSprinting(isActivelySprinting);
    }

    if (move.targetYaw !== null && characterMeshRef.current) {
      characterYawRef.current = lerpAngle(
        characterYawRef.current,
        move.targetYaw,
        expDampAlpha(12, delta)
      );
      characterMeshRef.current.rotation.y = characterYawRef.current;
      characterMeshRef.current.position.y = -landingDipRef.current;
    } else if (characterMeshRef.current) {
      characterMeshRef.current.position.y = -landingDipRef.current;
    }

    // Update district indicator when player crosses zone boundaries
    const district = resolveCentralDelhiDistrict(pos.z, pos.x);
    if (district.id !== lastDistrictId.current) {
      lastDistrictId.current = district.id;
      setDistrict(district.id, district.label);
    }

    // Position third-person camera behind and slightly above the player, avoiding wall clipping
    const pivotY = pos.y + 0.9;
    const desiredDist = cameraDistanceRef.current;
    const cosPitch = Math.cos(cameraPitchRef.current);
    const sinPitch = Math.sin(cameraPitchRef.current);
    const dirCamX = Math.sin(cameraYawRef.current) * cosPitch;
    const dirCamY = sinPitch;
    const dirCamZ = Math.cos(cameraYawRef.current) * cosPitch;

    const camRay = new rapier.Ray(
      { x: pos.x + dirCamX * 0.45, y: pivotY + dirCamY * 0.45, z: pos.z + dirCamZ * 0.45 },
      { x: dirCamX, y: dirCamY, z: dirCamZ }
    );
    const camHit = world.castRay(camRay, desiredDist, true);
    const targetDist = computeSafeCameraDistance(
      desiredDist,
      camHit ? camHit.timeOfImpact + 0.45 : null,
      1.6,
      0.35
    );
    smoothedCamDistRef.current = THREE.MathUtils.lerp(
      smoothedCamDistRef.current,
      targetDist,
      expDampAlpha(16, delta)
    );

    desiredCameraPos.set(
      pos.x + dirCamX * smoothedCamDistRef.current,
      Math.max(0.65, pivotY + 0.2 + dirCamY * smoothedCamDistRef.current),
      pos.z + dirCamZ * smoothedCamDistRef.current
    );

    camera.position.lerp(desiredCameraPos, expDampAlpha(14 * cameraSensitivity, delta));
    cameraLookTarget.set(pos.x, pivotY, pos.z);
    camera.lookAt(cameraLookTarget);
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      colliders={false}
      ccd
      mass={1}
      type="dynamic"
      position={[0, 1.5, 24]}
      enabledRotations={[false, false, false]}
      linearDamping={0.2}
    >
      <CapsuleCollider args={[0.55, 0.35]} />
      <group ref={characterMeshRef} visible={mode === 'on-foot'}>
        <HumanCharacter
          shirtColor="#1f4e79"
          pantsColor="#272c36"
          skinColor="#c68b59"
          showBackpack
          speedRef={moveSpeedRef}
          groundedRef={groundedRef}
        />
      </group>
    </RigidBody>
  );
}
