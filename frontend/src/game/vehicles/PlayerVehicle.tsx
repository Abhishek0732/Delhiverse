import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { InputManager } from '../systems/InputManager';
import { resolveCentralDelhiDistrict } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { computeVehicleExitPosition, stepArcadeVehicle } from './vehicleMath';

/**
 * Drivable Delhi Cruiser sedan with enter/exit (E), chase camera,
 * wheel rotation, headlights/taillights, and unstuck reset (R).
 */
export function PlayerVehicle() {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const chassisGroupRef = useRef<THREE.Group>(null);
  const frontLeftWheelRef = useRef<THREE.Group>(null);
  const frontRightWheelRef = useRef<THREE.Group>(null);
  const wheelSpinRefs = useRef<Array<THREE.Mesh | null>>([]);

  const { camera, gl } = useThree();
  const inputManager = useMemo(() => new InputManager(), []);

  const forwardSpeedRef = useRef(0);
  const yawRef = useRef(0);
  const steerAngleRef = useRef(0);
  const wheelSpinRef = useRef(0);
  const cameraYawOffsetRef = useRef(0);
  const cameraPitchRef = useRef(0.28);
  const cameraDistRef = useRef(8.2);
  const lastLookTimeRef = useRef(0);
  const lastTelemetryRef = useRef({ time: 0, kmh: -1, brake: false });
  const lastDistrictIdRef = useRef('kartavya-path');

  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const bodyQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const mode = useGameStore((s) => s.mode);
  const isPaused = useGameStore((s) => s.isPaused);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setMode = useGameStore((s) => s.setMode);
  const setDistrict = useGameStore((s) => s.setDistrict);
  const setVehicleTelemetry = useGameStore((s) => s.setVehicleTelemetry);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);

  useEffect(() => {
    const detach = inputManager.attach(gl.domElement);
    return detach;
  }, [gl.domElement, inputManager]);

  useEffect(() => {
    if (mode === 'driving') {
      inputManager.clearKeys();
      cameraYawOffsetRef.current = 0;
    }
  }, [mode, inputManager]);

  useFrame(({ clock }, rawDelta) => {
    const body = rigidBodyRef.current;
    if (!body) return;

    const delta = Math.min(rawDelta, 0.05);
    const pos = body.translation();

    // Publish vehicle transform for minimap, mission checks, and player proximity
    worldRuntime.vehicle.x = pos.x;
    worldRuntime.vehicle.y = pos.y;
    worldRuntime.vehicle.z = pos.z;
    worldRuntime.vehicle.yaw = yawRef.current;
    worldRuntime.vehicleSpeedMs = forwardSpeedRef.current;

    if (mode !== 'driving' || isPaused) {
      if (mode !== 'driving') {
        // Keep parked vehicle gently settled when unoccupied
        const curVel = body.linvel();
        body.setLinvel({ x: curVel.x * 0.85, y: curVel.y, z: curVel.z * 0.85 }, true);
        forwardSpeedRef.current *= 0.85;
      }
      return;
    }

    const input = inputManager.getSnapshot();
    const look = inputManager.consumeLookDelta();

    if (Math.abs(look.dx) > 0.5 || Math.abs(look.dy) > 0.5) {
      lastLookTimeRef.current = clock.getElapsedTime();
    }
    cameraYawOffsetRef.current -= look.dx * 0.003;
    cameraPitchRef.current = THREE.MathUtils.clamp(
      cameraPitchRef.current + look.dy * 0.0024,
      0.12,
      0.95
    );
    cameraDistRef.current = THREE.MathUtils.clamp(cameraDistRef.current + look.zoom, 5.5, 16);

    // Gently re-center chase camera behind the car when moving without recent mouse look
    if (
      Math.abs(forwardSpeedRef.current) > 2 &&
      clock.getElapsedTime() - lastLookTimeRef.current > 1.4
    ) {
      cameraYawOffsetRef.current *= Math.exp(-2.2 * delta);
    }

    // Reset/recovery if stuck
    if (input.reset) {
      forwardSpeedRef.current = 0;
      body.setTranslation({ x: pos.x, y: 1.2, z: pos.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Exit vehicle back to on-foot
    if (input.interact) {
      const exitPos = computeVehicleExitPosition(pos.x, pos.y, pos.z, yawRef.current);
      worldRuntime.player.x = exitPos.x;
      worldRuntime.player.y = exitPos.y;
      worldRuntime.player.z = exitPos.z;
      worldRuntime.player.yaw = yawRef.current;
      worldRuntime.isVehicleOccupied = false;
      forwardSpeedRef.current = 0;
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      setInteractionPrompt(null);
      setMode('on-foot');
      return;
    }

    // Step arcade vehicle kinematics
    const step = stepArcadeVehicle(
      forwardSpeedRef.current,
      yawRef.current,
      steerAngleRef.current,
      {
        throttle: input.forward,
        brakeReverse: input.backward,
        steerLeft: input.left,
        steerRight: input.right,
        handbrake: input.jump
      },
      delta
    );

    forwardSpeedRef.current = step.forwardSpeed;
    yawRef.current = step.yaw;
    steerAngleRef.current = step.steerAngle;

    const currentVel = body.linvel();
    body.setLinvel({ x: step.vx, y: currentVel.y, z: step.vz }, true);

    bodyQuat.setFromAxisAngle(yAxis, yawRef.current);
    body.setRotation(bodyQuat, true);

    // Keep runtime player coords synced to car for minimap and missions
    worldRuntime.player.x = pos.x;
    worldRuntime.player.y = pos.y;
    worldRuntime.player.z = pos.z;
    worldRuntime.player.yaw = yawRef.current;

    // Visual wheel steering, wheel rolling, and subtle body lean
    wheelSpinRef.current -= (step.forwardSpeed * delta) / 0.36;
    if (frontLeftWheelRef.current) frontLeftWheelRef.current.rotation.y = step.steerAngle;
    if (frontRightWheelRef.current) frontRightWheelRef.current.rotation.y = step.steerAngle;
    wheelSpinRefs.current.forEach((wheel) => {
      if (wheel) wheel.rotation.x = wheelSpinRef.current;
    });
    if (chassisGroupRef.current) {
      const targetRoll = -step.steerAngle * Math.min(1, Math.abs(step.forwardSpeed) / 14) * 0.08;
      const targetPitch = (input.forward ? -0.025 : input.backward || input.jump ? 0.03 : 0);
      chassisGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        chassisGroupRef.current.rotation.z,
        targetRoll,
        delta * 8
      );
      chassisGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        chassisGroupRef.current.rotation.x,
        targetPitch,
        delta * 8
      );
    }

    // Throttled HUD telemetry (km/h & handbrake)
    const kmh = Math.round(Math.abs(step.forwardSpeed) * 3.6);
    const elapsed = clock.getElapsedTime();
    if (
      elapsed - lastTelemetryRef.current.time > 0.08 &&
      (kmh !== lastTelemetryRef.current.kmh || input.jump !== lastTelemetryRef.current.brake)
    ) {
      lastTelemetryRef.current = { time: elapsed, kmh, brake: input.jump };
      setVehicleTelemetry(kmh, input.jump);
    }

    // Update district discovery while driving
    const district = resolveCentralDelhiDistrict(pos.z, pos.x);
    if (district.id !== lastDistrictIdRef.current) {
      lastDistrictIdRef.current = district.id;
      setDistrict(district.id, district.label);
    }

    // Third-person vehicle chase camera
    const camYaw = yawRef.current + cameraYawOffsetRef.current;
    const horiz = Math.cos(cameraPitchRef.current) * cameraDistRef.current;
    const vert = Math.sin(cameraPitchRef.current) * cameraDistRef.current;

    desiredCamPos.set(
      pos.x + Math.sin(camYaw) * horiz,
      Math.max(0.9, pos.y + 1.4 + vert),
      pos.z + Math.cos(camYaw) * horiz
    );

    camera.position.lerp(desiredCamPos, 1 - Math.exp(-12 * delta));
    lookTarget.set(pos.x, pos.y + 1.0, pos.z);
    camera.lookAt(lookTarget);
  });

  const headlightsOn = timeOfDay !== 'golden';

  return (
    <RigidBody
      ref={rigidBodyRef}
      colliders={false}
      mass={45}
      type="dynamic"
      position={[7, 0.9, 14]}
      enabledRotations={[false, false, false]}
      linearDamping={0.1}
    >
      <CuboidCollider args={[1.05, 0.55, 2.25]} position={[0, 0.55, 0]} />

      <group ref={chassisGroupRef}>
        {/* Lower body */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.68, 4.35]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.28} metalness={0.35} />
        </mesh>

        {/* Delhi taxi / cruiser accent stripe */}
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[2.04, 0.16, 4.37]} />
          <meshStandardMaterial color="#eab308" roughness={0.45} />
        </mesh>

        {/* Cabin & tinted windows */}
        <mesh position={[0, 1.12, 0.18]} castShadow>
          <boxGeometry args={[1.76, 0.56, 2.3]} />
          <meshStandardMaterial color="#1e293b" roughness={0.18} metalness={0.5} />
        </mesh>
        <mesh position={[0, 1.41, 0.18]} castShadow>
          <boxGeometry args={[1.66, 0.08, 2.1]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>

        {/* Headlights */}
        {[-0.68, 0.68].map((x) => (
          <mesh key={x} position={[x, 0.58, -2.19]}>
            <boxGeometry args={[0.36, 0.18, 0.06]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fde047"
              emissiveIntensity={headlightsOn ? 2.5 : 0.6}
            />
          </mesh>
        ))}

        {/* Tail lights */}
        {[-0.68, 0.68].map((x) => (
          <mesh key={x} position={[x, 0.6, 2.19]}>
            <boxGeometry args={[0.38, 0.18, 0.06]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.2} />
          </mesh>
        ))}

        {headlightsOn && mode === 'driving' && (
          <spotLight
            position={[0, 1.1, -2.1]}
            angle={0.55}
            penumbra={0.5}
            intensity={18}
            distance={42}
            color="#fff3c4"
          />
        )}
      </group>

      {/* Four wheels (front pair steers, all spin) */}
      {(
        [
          { pos: [-0.98, 0.36, -1.35], front: true, idx: 0 },
          { pos: [0.98, 0.36, -1.35], front: true, idx: 1 },
          { pos: [-0.98, 0.36, 1.38], front: false, idx: 2 },
          { pos: [0.98, 0.36, 1.38], front: false, idx: 3 }
        ] as const
      ).map((w) => (
        <group
          key={w.idx}
          position={[w.pos[0], w.pos[1], w.pos[2]]}
          ref={
            w.idx === 0 ? frontLeftWheelRef : w.idx === 1 ? frontRightWheelRef : undefined
          }
        >
          <mesh
            rotation={[0, 0, Math.PI / 2]}
            castShadow
            ref={(mesh) => {
              wheelSpinRefs.current[w.idx] = mesh;
            }}
          >
            <cylinderGeometry args={[0.36, 0.36, 0.26, 16]} />
            <meshStandardMaterial color="#18181b" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </RigidBody>
  );
}
