import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { InputManager } from '../systems/InputManager';
import {
  computeCameraRelativeMovement,
  lerpAngle,
  resolveCentralDelhiDistrict
} from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { useGameStore } from '../../stores/gameStore';
import { HumanCharacter } from './HumanCharacter';

const JUMP_VELOCITY = 8.4;
const ENTER_VEHICLE_DISTANCE = 4.4;

export function PlayerController() {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const characterMeshRef = useRef<THREE.Group>(null);
  const { camera, gl } = useThree();
  const { rapier, world } = useRapier();

  const inputManager = useMemo(() => new InputManager(), []);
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
  const groundedRef = useRef(true);

  const mode = useGameStore((s) => s.mode);
  const isPaused = useGameStore((s) => s.isPaused);
  const setMode = useGameStore((s) => s.setMode);
  const setDistrict = useGameStore((s) => s.setDistrict);
  const setFps = useGameStore((s) => s.setFps);
  const setSprinting = useGameStore((s) => s.setSprinting);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);

  useEffect(() => {
    const detach = inputManager.attach(gl.domElement);
    return detach;
  }, [gl.domElement, inputManager]);

  useEffect(() => {
    const body = rigidBodyRef.current;
    if (!body) return;

    if (mode === 'driving' && prevModeRef.current === 'on-foot') {
      // Park player collider safely out of the way while inside the car
      body.setGravityScale(0, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation({ x: worldRuntime.vehicle.x, y: -30, z: worldRuntime.vehicle.z }, true);
    } else if (mode === 'on-foot' && prevModeRef.current === 'driving') {
      inputManager.clearKeys();
      body.setGravityScale(1, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation(
        { x: worldRuntime.player.x, y: worldRuntime.player.y, z: worldRuntime.player.z },
        true
      );
      characterYawRef.current = worldRuntime.player.yaw;
      cameraYawRef.current = worldRuntime.player.yaw;
    }

    prevModeRef.current = mode;
  }, [mode, inputManager]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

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
    if (!body || isPaused || mode !== 'on-foot') return;

    const look = inputManager.consumeLookDelta();
    cameraYawRef.current -= look.dx * 0.0032;
    cameraPitchRef.current = THREE.MathUtils.clamp(
      cameraPitchRef.current + look.dy * 0.0026,
      0.06,
      1.15
    );
    cameraDistanceRef.current = THREE.MathUtils.clamp(
      cameraDistanceRef.current + look.zoom,
      3.5,
      14
    );

    const input = inputManager.getSnapshot();
    const pos = body.translation();
    const currentVel = body.linvel();

    // Update shared player transform for minimap, missions, and vehicle proximity
    worldRuntime.player.x = pos.x;
    worldRuntime.player.y = pos.y;
    worldRuntime.player.z = pos.z;
    worldRuntime.player.yaw = characterYawRef.current;

    // Check vehicle proximity for enter prompt / interaction
    const distToCar = Math.hypot(
      pos.x - worldRuntime.vehicle.x,
      pos.z - worldRuntime.vehicle.z
    );
    const nextPrompt =
      distToCar <= ENTER_VEHICLE_DISTANCE ? 'Press E to enter Delhi Cruiser' : null;
    if (nextPrompt !== lastPromptRef.current) {
      lastPromptRef.current = nextPrompt;
      setInteractionPrompt(nextPrompt);
    }

    if (input.interact && distToCar <= ENTER_VEHICLE_DISTANCE) {
      worldRuntime.isVehicleOccupied = true;
      lastPromptRef.current = null;
      setInteractionPrompt(null);
      setMode('driving');
      return;
    }

    // Ground check just outside the bottom of the capsule (radius 0.35 + halfHeight 0.55 = 0.90)
    const groundRay = new rapier.Ray(
      { x: pos.x, y: pos.y - 0.92, z: pos.z },
      { x: 0, y: -1, z: 0 }
    );
    const groundHit = world.castRay(groundRay, 0.22, true);
    const isGrounded = groundHit !== null && currentVel.y <= 0.5;

    const move = computeCameraRelativeMovement(input, cameraYawRef.current);
    moveSpeedRef.current = move.speed;
    groundedRef.current = isGrounded;
    const nextVy = input.jump && isGrounded ? JUMP_VELOCITY : currentVel.y;

    body.setLinvel({ x: move.vx, y: nextVy, z: move.vz }, true);

    const isActivelySprinting = input.sprint && move.speed > 0;
    if (isActivelySprinting !== lastSprintState.current) {
      lastSprintState.current = isActivelySprinting;
      setSprinting(isActivelySprinting);
    }

    if (move.targetYaw !== null && characterMeshRef.current) {
      characterYawRef.current = lerpAngle(characterYawRef.current, move.targetYaw, delta * 12);
      characterMeshRef.current.rotation.y = characterYawRef.current;
    }

    // Update district indicator when player crosses zone boundaries
    const district = resolveCentralDelhiDistrict(pos.z, pos.x);
    if (district.id !== lastDistrictId.current) {
      lastDistrictId.current = district.id;
      setDistrict(district.id, district.label);
    }

    // Position third-person camera behind and slightly above the player
    const dist = cameraDistanceRef.current;
    const horizDist = Math.cos(cameraPitchRef.current) * dist;
    const vertDist = Math.sin(cameraPitchRef.current) * dist;

    desiredCameraPos.set(
      pos.x + Math.sin(cameraYawRef.current) * horizDist,
      Math.max(0.65, pos.y + 1.1 + vertDist),
      pos.z + Math.cos(cameraYawRef.current) * horizDist
    );

    camera.position.lerp(desiredCameraPos, 1 - Math.exp(-14 * delta));
    cameraLookTarget.set(pos.x, pos.y + 0.9, pos.z);
    camera.lookAt(cameraLookTarget);
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      colliders={false}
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
