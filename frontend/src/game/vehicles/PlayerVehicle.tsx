import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { resolveObstacleVelocity } from '../physics/obstacleGuard';
import { InputManager } from '../systems/InputManager';
import { resolveCentralDelhiDistrict } from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { VEHICLE_SPECS } from './vehicleCatalog';
import { VehicleMesh } from './VehicleMesh';
import { computeVehicleExitPosition, stepArcadeVehicle } from './vehicleMath';

function ActiveVehicleBody() {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const chassisGroupRef = useRef<THREE.Group>(null);

  const { camera, gl } = useThree();
  const { rapier, world } = useRapier();
  const inputManager = useMemo(() => new InputManager(), []);

  const spec = VEHICLE_SPECS[worldRuntime.activeVehicleKind];
  const paintColor = worldRuntime.activeVehiclePaintColor;
  const initialTransform = useMemo(
    () => ({
      x: worldRuntime.vehicle.x,
      y: Math.max(0.2, worldRuntime.vehicle.y),
      z: worldRuntime.vehicle.z,
      yaw: worldRuntime.vehicle.yaw
    }),
    []
  );

  const forwardSpeedRef = useRef(0);
  const yawRef = useRef(initialTransform.yaw);
  const steerAngleRef = useRef(0);
  const cameraYawOffsetRef = useRef(0);
  const cameraPitchRef = useRef(0.28);
  const cameraDistRef = useRef(spec.cameraDist);
  const lastLookTimeRef = useRef(0);
  const lastTelemetryRef = useRef({ time: 0, kmh: -1, brake: false });
  const lastDistrictIdRef = useRef('kartavya-path');

  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const bodyQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const isPaused = useGameStore((s) => s.isPaused);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setMode = useGameStore((s) => s.setMode);
  const setDistrict = useGameStore((s) => s.setDistrict);
  const setVehicleTelemetry = useGameStore((s) => s.setVehicleTelemetry);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);

  useEffect(() => {
    const detach = inputManager.attach(gl.domElement);
    return () => {
      detach();
    };
  }, [gl.domElement, inputManager]);

  useFrame(({ clock }, rawDelta) => {
    const body = rigidBodyRef.current;
    if (!body || isPaused) return;

    const delta = Math.min(rawDelta, 0.05);
    const pos = body.translation();

    worldRuntime.vehicle.x = pos.x;
    worldRuntime.vehicle.y = pos.y;
    worldRuntime.vehicle.z = pos.z;
    worldRuntime.vehicle.yaw = yawRef.current;
    worldRuntime.vehicleSpeedMs = forwardSpeedRef.current;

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
    cameraDistRef.current = THREE.MathUtils.clamp(
      cameraDistRef.current + look.zoom,
      spec.cameraDist * 0.65,
      spec.cameraDist * 1.9
    );

    if (
      Math.abs(forwardSpeedRef.current) > 2 &&
      clock.getElapsedTime() - lastLookTimeRef.current > 1.4
    ) {
      cameraYawOffsetRef.current *= Math.exp(-2.2 * delta);
    }

    // Reset/recovery if stuck
    if (input.reset) {
      forwardSpeedRef.current = 0;
      body.setTranslation({ x: pos.x, y: 1.0, z: pos.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Exit current vehicle back onto the street and leave it parked here
    if (input.interact) {
      const sideOffset = spec.halfExtents[0] + 1.4;
      const leftExit = computeVehicleExitPosition(pos.x, pos.y, pos.z, yawRef.current, sideOffset);
      const leftRay = new rapier.Ray(
        {
          x: pos.x - Math.cos(yawRef.current) * (spec.halfExtents[0] + 0.12),
          y: pos.y + 0.8,
          z: pos.z + Math.sin(yawRef.current) * (spec.halfExtents[0] + 0.12)
        },
        { x: -Math.cos(yawRef.current), y: 0, z: Math.sin(yawRef.current) }
      );
      const exitBlocked = world.castRay(leftRay, 1.5, true) !== null;
      const exitPos = exitBlocked
        ? {
            x: pos.x + Math.cos(yawRef.current) * sideOffset,
            y: Math.max(1.25, pos.y + 0.4),
            z: pos.z - Math.sin(yawRef.current) * sideOffset
          }
        : leftExit;

      // Return vehicle to the shared world pool parked at its new location
      const targetRecord = worldRuntime.vehicles.find(
        (v) => v.id === worldRuntime.activeVehicleId
      );
      if (targetRecord) {
        targetRecord.x = pos.x;
        targetRecord.y = 0;
        targetRecord.z = pos.z;
        targetRecord.yaw = yawRef.current;
        targetRecord.behavior = 'parked';
        targetRecord.speed = 0;
        targetRecord.hiddenWhileDriven = false;
      }

      worldRuntime.player.x = exitPos.x;
      worldRuntime.player.y = exitPos.y;
      worldRuntime.player.z = exitPos.z;
      worldRuntime.player.yaw = yawRef.current;
      worldRuntime.isVehicleOccupied = false;
      worldRuntime.activeVehicleId = null;

      setInteractionPrompt(null);
      setMode('on-foot');
      return;
    }

    // Step arcade vehicle kinematics using this vehicle's handling profile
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
      delta,
      {
        maxForwardSpeed: spec.maxForwardSpeed,
        maxReverseSpeed: spec.maxReverseSpeed,
        accel: spec.accel,
        turnFactor: spec.turnFactor
      }
    );

    let nextVx = step.vx;
    let nextVz = step.vz;
    let nextSpeed = step.forwardSpeed;

    // Multi-ray obstacle sweep scaled to this vehicle's bumper dimensions
    const moveSpeed = Math.hypot(nextVx, nextVz);
    if (moveSpeed > 0.05) {
      const fwdX = -Math.sin(step.yaw);
      const fwdZ = -Math.cos(step.yaw);
      const rightX = Math.cos(step.yaw);
      const rightZ = -Math.sin(step.yaw);
      const dirSign = nextSpeed >= 0 ? 1 : -1;
      const rayDirX = fwdX * dirSign;
      const rayDirZ = fwdZ * dirSign;
      const bumperOffset = spec.halfExtents[2] + 0.08;
      const latSpan = spec.halfExtents[0] * 0.85;
      const maxCheckDist = Math.max(0.32, moveSpeed * delta + 0.28);

      let nearestHitDist = Infinity;
      let hitNormalX = -rayDirX;
      let hitNormalZ = -rayDirZ;

      for (const lat of [-latSpan, 0, latSpan]) {
        for (const h of [0.55, spec.halfExtents[1] * 1.4]) {
          const originX = pos.x + rayDirX * bumperOffset + rightX * lat;
          const originY = pos.y + h;
          const originZ = pos.z + rayDirZ * bumperOffset + rightZ * lat;
          const ray = new rapier.Ray(
            { x: originX, y: originY, z: originZ },
            { x: rayDirX, y: 0, z: rayDirZ }
          );
          const hit = world.castRayAndGetNormal(ray, maxCheckDist, true);
          if (hit && hit.timeOfImpact < nearestHitDist) {
            nearestHitDist = hit.timeOfImpact;
            hitNormalX = hit.normal.x;
            hitNormalZ = hit.normal.z;
          }
        }
      }

      if (nearestHitDist < Infinity) {
        const guarded = resolveObstacleVelocity(nextVx, nextVz, hitNormalX, hitNormalZ);
        nextVx = guarded.vx;
        nextVz = guarded.vz;
        if (guarded.blockedHeadOn) {
          nextSpeed = 0;
        } else {
          nextSpeed = Math.sign(nextSpeed) * Math.hypot(nextVx, nextVz);
        }
      }
    }

    forwardSpeedRef.current = nextSpeed;
    yawRef.current = step.yaw;
    steerAngleRef.current = step.steerAngle;

    const currentVel = body.linvel();
    body.setLinvel({ x: nextVx, y: currentVel.y, z: nextVz }, true);

    bodyQuat.setFromAxisAngle(yAxis, yawRef.current);
    body.setRotation(bodyQuat, true);

    // Keep runtime player coords synced to vehicle for minimap and missions
    worldRuntime.player.x = pos.x;
    worldRuntime.player.y = pos.y;
    worldRuntime.player.z = pos.z;
    worldRuntime.player.yaw = yawRef.current;

    if (chassisGroupRef.current) {
      const targetRoll = -step.steerAngle * Math.min(1, Math.abs(nextSpeed) / 14) * 0.08;
      const targetPitch =
        input.forward && nextSpeed > 0 ? -0.025 : input.backward || input.jump ? 0.03 : 0;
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
    const kmh = Math.round(Math.abs(nextSpeed) * 3.6);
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
      Math.max(0.9, pos.y + spec.cameraHeight + vert),
      pos.z + Math.cos(camYaw) * horiz
    );

    camera.position.lerp(desiredCamPos, 1 - Math.exp(-12 * delta));
    lookTarget.set(pos.x, pos.y + spec.cameraHeight * 0.75, pos.z);
    camera.lookAt(lookTarget);
  });

  const headlightsOn = timeOfDay !== 'golden';

  return (
    <RigidBody
      ref={rigidBodyRef}
      colliders={false}
      ccd
      mass={spec.kind === 'bus' ? 95 : 45}
      type="dynamic"
      position={[initialTransform.x, initialTransform.y, initialTransform.z]}
      rotation={[0, initialTransform.yaw, 0]}
      enabledRotations={[false, false, false]}
      linearDamping={0.15}
    >
      <CuboidCollider args={spec.halfExtents} position={[0, spec.halfExtents[1], 0]} />
      <group ref={chassisGroupRef}>
        <VehicleMesh kind={spec.kind} headlightsOn={headlightsOn} paintColor={paintColor} />
        {headlightsOn && (
          <spotLight
            position={[0, 1.1, -spec.halfExtents[2]]}
            angle={0.55}
            penumbra={0.5}
            intensity={18}
            distance={45}
            color="#fff3c4"
          />
        )}
      </group>
    </RigidBody>
  );
}

/**
 * Mounts the dynamic player-driven vehicle only when driving so any world vehicle
 * (Delhi Cruiser, Auto-Rickshaw, DTC City Bus, or City Sedan) can be entered and exited.
 */
export function PlayerVehicle() {
  const mode = useGameStore((s) => s.mode);
  if (mode !== 'driving') return null;
  return <ActiveVehicleBody key={worldRuntime.activeVehicleId ?? 'active'} />;
}
