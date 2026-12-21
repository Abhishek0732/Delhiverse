import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { audioManager } from '../audio/AudioManager';
import { resolveObstacleVelocity } from '../physics/obstacleGuard';
import { gameInput } from '../systems/InputManager';
import {
  computeSafeCameraDistance,
  expDampAlpha,
  resolveCentralDelhiDistrict,
  shortestAngleDiff
} from '../systems/movementMath';
import { worldRuntime } from '../systems/worldRuntime';
import { clampToWorldBounds } from '../world/worldData';
import { VEHICLE_SPECS } from './vehicleCatalog';
import { VehicleMesh } from './VehicleMesh';
import {
  computeEngineRpmRatio,
  computeVehicleExitCandidates,
  computeVehicleGear,
  stepArcadeVehicle
} from './vehicleMath';

function ActiveVehicleBody() {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const chassisGroupRef = useRef<THREE.Group>(null);

  const { camera } = useThree();
  const { rapier, world } = useRapier();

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
  const lateralSpeedRef = useRef(0);
  const yawRef = useRef(initialTransform.yaw);
  const steerAngleRef = useRef(0);
  const wheelSpinRef = useRef(0);
  const cameraYawOffsetRef = useRef(shortestAngleDiff(initialTransform.yaw, worldRuntime.camera.yaw));
  const cameraPitchRef = useRef(THREE.MathUtils.clamp(worldRuntime.camera.pitch, 0.12, 0.95));
  const cameraDistRef = useRef(spec.cameraDist);
  const smoothedCamDistRef = useRef(spec.cameraDist);
  const collisionJoltRef = useRef(0);
  const lastLookTimeRef = useRef(0);
  const lastTelemetryRef = useRef({ time: 0, kmh: -1, brake: false, gear: 'N', rpm: 14 });
  const lastDistrictIdRef = useRef('kartavya-path');

  const [lightState, setLightState] = useState<{
    braking: boolean;
    reversing: boolean;
    turnSignal: -1 | 0 | 1;
    blink: boolean;
  }>({ braking: false, reversing: false, turnSignal: 0, blink: false });
  const lastLightsRef = useRef({
    braking: false,
    reversing: false,
    turnSignal: 0 as -1 | 0 | 1,
    blink: false
  });

  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const bodyQuat = useMemo(() => new THREE.Quaternion(), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const mouseSensitivity = useGameStore((s) => s.settings.mouseSensitivity);
  const cameraSensitivity = useGameStore((s) => s.settings.cameraSensitivity);
  const setMode = useGameStore((s) => s.setMode);
  const setDistrict = useGameStore((s) => s.setDistrict);
  const setVehicleTelemetry = useGameStore((s) => s.setVehicleTelemetry);
  const setInteractionPrompt = useGameStore((s) => s.setInteractionPrompt);
  const showStatusBanner = useGameStore((s) => s.showStatusBanner);

  useEffect(() => {
    worldRuntime.lastSafeVehicleTransform = { ...initialTransform };
    return () => {
      audioManager.stopEngine();
    };
  }, [initialTransform]);

  useFrame(({ clock }, rawDelta) => {
    const body = rigidBodyRef.current;
    if (!body || screen !== 'playing' || isPaused) return;

    const delta = Math.min(Math.max(rawDelta, 0), 0.05);
    let pos = body.translation();

    // Auto-recover if vehicle drops below ground or crosses the playable NCR boundary
    const bounded = clampToWorldBounds(pos.x, pos.z, spec.halfExtents[2] + 3);
    if (pos.y < -5) {
      const safe = worldRuntime.lastSafeVehicleTransform;
      forwardSpeedRef.current = 0;
      steerAngleRef.current = 0;
      yawRef.current = safe.yaw;
      bodyQuat.setFromAxisAngle(yAxis, safe.yaw);
      body.setRotation(bodyQuat, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation({ x: safe.x, y: Math.max(0.5, safe.y + 0.35), z: safe.z }, true);
      pos = body.translation();
    } else if (bounded.clamped) {
      forwardSpeedRef.current = 0;
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation({ x: bounded.x, y: pos.y, z: bounded.z }, true);
      pos = body.translation();
    } else if (pos.y >= -0.2 && pos.y <= 3.0) {
      worldRuntime.lastSafeVehicleTransform = {
        x: pos.x,
        y: Math.max(0.2, pos.y),
        z: pos.z,
        yaw: yawRef.current
      };
    }

    worldRuntime.vehicle.x = pos.x;
    worldRuntime.vehicle.y = pos.y;
    worldRuntime.vehicle.z = pos.z;
    worldRuntime.vehicle.yaw = yawRef.current;
    worldRuntime.vehicleSpeedMs = forwardSpeedRef.current;

    const input = gameInput.getSnapshot();
    const look = gameInput.consumeLookDelta();

    if (Math.abs(look.dx) > 0.5 || Math.abs(look.dy) > 0.5) {
      lastLookTimeRef.current = clock.getElapsedTime();
    }
    cameraYawOffsetRef.current -= look.dx * 0.003 * mouseSensitivity;
    cameraPitchRef.current = THREE.MathUtils.clamp(
      cameraPitchRef.current + look.dy * 0.0024 * mouseSensitivity,
      0.12,
      0.95
    );
    cameraDistRef.current = THREE.MathUtils.clamp(
      cameraDistRef.current + look.zoom * cameraSensitivity,
      spec.cameraDist * 0.65,
      spec.cameraDist * 1.9
    );

    if (
      Math.abs(forwardSpeedRef.current) > 2 &&
      clock.getElapsedTime() - lastLookTimeRef.current > 1.4
    ) {
      cameraYawOffsetRef.current *= Math.exp(-2.2 * delta);
    }

    worldRuntime.camera.yaw = yawRef.current + cameraYawOffsetRef.current;
    worldRuntime.camera.pitch = cameraPitchRef.current;

    // Reset/recovery if stuck or fallen
    if (input.reset) {
      forwardSpeedRef.current = 0;
      steerAngleRef.current = 0;
      const useSafeFallback = pos.y < -1 || pos.y > 4;
      const targetPos = useSafeFallback
        ? {
            x: worldRuntime.lastSafeVehicleTransform.x,
            y: Math.max(0.6, worldRuntime.lastSafeVehicleTransform.y + 0.4),
            z: worldRuntime.lastSafeVehicleTransform.z
          }
        : { x: pos.x, y: Math.max(0.8, pos.y + 0.35), z: pos.z };
      if (useSafeFallback) {
        yawRef.current = worldRuntime.lastSafeVehicleTransform.yaw;
      }
      bodyQuat.setFromAxisAngle(yAxis, yawRef.current);
      body.setRotation(bodyQuat, true);
      body.setTranslation(targetPos, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      pos = body.translation();
      showStatusBanner(`${spec.label} Reset`);
    }

    // Exit current vehicle onto a raycast-verified safe position and leave it parked here
    if (input.interact) {
      const candidates = computeVehicleExitCandidates(
        pos.x,
        pos.y,
        pos.z,
        yawRef.current,
        spec.halfExtents[0],
        spec.halfExtents[2]
      );

      let exitPos: { x: number; y: number; z: number } | null = null;
      for (const candidate of candidates) {
        const ray = new rapier.Ray(candidate.rayOrigin, candidate.rayDir);
        if (world.castRay(ray, candidate.rayDistance, true) === null) {
          exitPos = candidate.position;
          break;
        }
      }
      if (!exitPos) {
        // Fallback onto vehicle roof clearance if surrounded on all four sides
        exitPos = {
          x: pos.x,
          y: Math.max(1.5, pos.y + spec.halfExtents[1] * 2 + 0.6),
          z: pos.z
        };
      }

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

      worldRuntime.camera.yaw = yawRef.current + cameraYawOffsetRef.current;
      worldRuntime.camera.pitch = cameraPitchRef.current;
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
        brakeForce: spec.brakeForce,
        drag: spec.drag,
        turnFactor: spec.turnFactor,
        steerResponse: spec.steerResponse,
        maxSteer: spec.maxSteer,
        lateralGrip: spec.lateralGrip
      },
      lateralSpeedRef.current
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
        const preImpactSpeed = Math.abs(nextSpeed);
        const guarded = resolveObstacleVelocity(nextVx, nextVz, hitNormalX, hitNormalZ);
        nextVx = guarded.vx;
        nextVz = guarded.vz;
        if (guarded.blockedHeadOn) {
          if (preImpactSpeed > 2.2) {
            const intensity = Math.min(1, preImpactSpeed / spec.maxForwardSpeed);
            collisionJoltRef.current = 0.04 + intensity * 0.06;
            audioManager.playCollision(intensity);
          }
          nextSpeed = 0;
        } else {
          nextSpeed = Math.sign(nextSpeed) * Math.hypot(nextVx, nextVz);
        }
      }
    }

    forwardSpeedRef.current = nextSpeed;
    lateralSpeedRef.current = nextSpeed === 0 ? 0 : step.lateralSpeed;
    yawRef.current = step.yaw;
    steerAngleRef.current = step.steerAngle;
    wheelSpinRef.current += (nextSpeed / spec.wheelRadius) * delta;

    const currentVel = body.linvel();
    body.setLinvel({ x: nextVx, y: currentVel.y, z: nextVz }, true);

    bodyQuat.setFromAxisAngle(yAxis, yawRef.current);
    body.setRotation(bodyQuat, true);

    // Keep runtime player coords synced to vehicle for minimap and missions
    worldRuntime.player.x = pos.x;
    worldRuntime.player.y = pos.y;
    worldRuntime.player.z = pos.z;
    worldRuntime.player.yaw = yawRef.current;

    collisionJoltRef.current *= Math.exp(-12 * delta);

    if (chassisGroupRef.current) {
      const targetRoll =
        -step.steerAngle * Math.min(1, Math.abs(nextSpeed) / 14) * spec.rollFactor;
      const targetPitch =
        (input.forward && nextSpeed > 0 ? -0.025 : input.backward || input.jump ? 0.03 : 0) +
        collisionJoltRef.current;
      const chassisAlpha = expDampAlpha(8, delta);
      chassisGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        chassisGroupRef.current.rotation.z,
        targetRoll,
        chassisAlpha
      );
      chassisGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        chassisGroupRef.current.rotation.x,
        targetPitch,
        chassisAlpha
      );
      const speedSus = Math.min(1, Math.abs(nextSpeed) / 14);
      const roadRipple = Math.sin(wheelSpinRef.current * 0.6) * 0.011 * speedSus;
      chassisGroupRef.current.position.y = roadRipple - Math.abs(collisionJoltRef.current) * 0.35;
    }

    // Update speed-responsive engine & tire audio (including lateral slip scrub)
    const elapsed = clock.getElapsedTime();
    const gear = computeVehicleGear(nextSpeed, spec.maxForwardSpeed, input.jump, input.backward);
    const rpmRatio = computeEngineRpmRatio(
      nextSpeed,
      spec.maxForwardSpeed,
      gear,
      input.forward || input.backward
    );
    worldRuntime.engineRpmRatio = rpmRatio;

    const speedRatio = Math.abs(nextSpeed) / spec.maxForwardSpeed;
    const isBraking =
      input.jump || (input.backward && nextSpeed > 0.4) || (input.forward && nextSpeed < -0.4);
    const slipRatio = Math.min(0.85, Math.abs(lateralSpeedRef.current) / 5.5);
    audioManager.updateEngine(spec.kind, rpmRatio, input.forward || input.backward);
    audioManager.updateTireSound(
      speedRatio,
      isBraking,
      Math.abs(step.steerAngle) / Math.max(0.1, spec.maxSteer) + slipRatio
    );

    // Update brake/reverse lights & turn indicators only when visual state changes
    const isReversing = gear === 'R';
    const turnSignal: -1 | 0 | 1 =
      input.left && !input.right ? -1 : input.right && !input.left ? 1 : 0;
    const blink = turnSignal !== 0 && Math.floor(elapsed * 3.2) % 2 === 0;
    if (
      isBraking !== lastLightsRef.current.braking ||
      isReversing !== lastLightsRef.current.reversing ||
      turnSignal !== lastLightsRef.current.turnSignal ||
      blink !== lastLightsRef.current.blink
    ) {
      lastLightsRef.current = { braking: isBraking, reversing: isReversing, turnSignal, blink };
      setLightState({ braking: isBraking, reversing: isReversing, turnSignal, blink });
    }

    // Throttled HUD telemetry (km/h, brake, gear, real RPM) & gear-shift audio cue
    const kmh = Math.round(Math.abs(nextSpeed) * 3.6);
    const rpmPct = Math.round(rpmRatio * 100);
    if (gear !== lastTelemetryRef.current.gear && lastTelemetryRef.current.gear !== 'N') {
      audioManager.playGearShift();
    }
    if (
      elapsed - lastTelemetryRef.current.time > 0.08 &&
      (kmh !== lastTelemetryRef.current.kmh ||
        isBraking !== lastTelemetryRef.current.brake ||
        gear !== lastTelemetryRef.current.gear ||
        Math.abs(rpmPct - lastTelemetryRef.current.rpm) >= 3)
    ) {
      lastTelemetryRef.current = { time: elapsed, kmh, brake: isBraking, gear, rpm: rpmPct };
      setVehicleTelemetry(kmh, isBraking, gear, rpmPct);
    }

    // Update district discovery while driving
    const district = resolveCentralDelhiDistrict(pos.z, pos.x);
    if (district.id !== lastDistrictIdRef.current) {
      lastDistrictIdRef.current = district.id;
      setDistrict(district.id, district.label);
    }

    // First-person cockpit/hood camera or third-person chase camera
    if (cameraMode === 'first-person') {
      const [ox, oy, oz] = spec.firstPersonOffset;
      const cosY = Math.cos(yawRef.current);
      const sinY = Math.sin(yawRef.current);
      const camX = pos.x + ox * cosY + oz * sinY;
      const camY = pos.y + oy;
      const camZ = pos.z - ox * sinY + oz * cosY;
      camera.position.set(camX, camY, camZ);

      const glanceYaw =
        yawRef.current + THREE.MathUtils.clamp(cameraYawOffsetRef.current, -0.95, 0.95);
      const lookPitch = THREE.MathUtils.clamp((cameraPitchRef.current - 0.28) * -0.7, -0.35, 0.35);
      lookTarget.set(
        camX - Math.sin(glanceYaw) * 18,
        camY + Math.sin(lookPitch) * 8,
        camZ - Math.cos(glanceYaw) * 18
      );
      camera.lookAt(lookTarget);
    } else {
      const camYaw = yawRef.current + cameraYawOffsetRef.current;
      const speedPull = Math.min(2.2, Math.abs(nextSpeed) * 0.075);
      const desiredDist = cameraDistRef.current + speedPull;
      const cosPitch = Math.cos(cameraPitchRef.current);
      const sinPitch = Math.sin(cameraPitchRef.current);
      const dirCamX = Math.sin(camYaw) * cosPitch;
      const dirCamY = sinPitch;
      const dirCamZ = Math.cos(camYaw) * cosPitch;
      const pivotY = pos.y + spec.cameraHeight * 0.75;

      const camStartOffset = Math.max(1.2, spec.halfExtents[2] * 0.6);
      const camRay = new rapier.Ray(
        {
          x: pos.x + dirCamX * camStartOffset,
          y: pivotY + dirCamY * camStartOffset,
          z: pos.z + dirCamZ * camStartOffset
        },
        { x: dirCamX, y: dirCamY, z: dirCamZ }
      );
      const camHit = world.castRay(camRay, desiredDist, true);
      const safeDist = computeSafeCameraDistance(
        desiredDist,
        camHit ? camHit.timeOfImpact + camStartOffset : null,
        Math.max(2.4, spec.halfExtents[2] + 0.8),
        0.45
      );
      smoothedCamDistRef.current = THREE.MathUtils.lerp(
        smoothedCamDistRef.current,
        safeDist,
        expDampAlpha(15, delta)
      );

      desiredCamPos.set(
        pos.x + dirCamX * smoothedCamDistRef.current,
        Math.max(0.9, pos.y + spec.cameraHeight + dirCamY * smoothedCamDistRef.current),
        pos.z + dirCamZ * smoothedCamDistRef.current
      );

      const lookAhead = THREE.MathUtils.clamp(nextSpeed * 0.14, -1.5, 3.2);
      const fwdX = -Math.sin(yawRef.current);
      const fwdZ = -Math.cos(yawRef.current);

      camera.position.lerp(desiredCamPos, expDampAlpha(12 * cameraSensitivity, delta));
      lookTarget.set(pos.x + fwdX * lookAhead, pivotY, pos.z + fwdZ * lookAhead);
      camera.lookAt(lookTarget);
    }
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
        <VehicleMesh
          kind={spec.kind}
          headlightsOn={headlightsOn}
          braking={lightState.braking}
          reversing={lightState.reversing}
          turnSignal={lightState.turnSignal}
          indicatorBlink={lightState.blink}
          paintColor={paintColor}
          wheelSpinRef={wheelSpinRef}
          steerAngleRef={steerAngleRef}
        />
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
  const garageRevision = useGameStore((s) => s.garageRevision);
  if (mode !== 'driving') return null;
  return (
    <ActiveVehicleBody
      key={`${worldRuntime.activeVehicleId ?? 'active'}-${garageRevision}-${worldRuntime.activeVehicleKind}`}
    />
  );
}
