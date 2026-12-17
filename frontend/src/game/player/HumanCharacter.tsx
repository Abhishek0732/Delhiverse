import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { expDampAlpha } from '../systems/movementMath';

export interface HumanCharacterProps {
  shirtColor?: string;
  pantsColor?: string;
  skinColor?: string;
  hairColor?: string;
  showBackpack?: boolean;
  speedRef?: React.MutableRefObject<number>;
  groundedRef?: React.MutableRefObject<boolean>;
  /** Static/constant speed when used by NPC pedestrians without refs */
  constantSpeed?: number;
  phaseOffset?: number;
}

/**
 * Articulated human character with head, hair, face, torso, shoulders,
 * elbows, hands, hips, knees, shoes, and procedural idle/walk/sprint/jump animation.
 * Oriented so +Z is forward.
 */
export function HumanCharacter({
  shirtColor = '#1f4e79',
  pantsColor = '#272c36',
  skinColor = '#c68b59',
  hairColor = '#1c1917',
  showBackpack = false,
  speedRef,
  groundedRef,
  constantSpeed = 0,
  phaseOffset = 0
}: HumanCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const leftShinRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const rightShinRef = useRef<THREE.Group>(null);

  const stridePhaseRef = useRef(phaseOffset);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime() + phaseOffset;
    const speed = speedRef ? speedRef.current : constantSpeed;
    const isGrounded = groundedRef ? groundedRef.current : true;
    const isMoving = speed > 0.25;

    if (isMoving && isGrounded) {
      stridePhaseRef.current += dt * (3.2 + speed * 0.95);
    }

    const phase = stridePhaseRef.current;
    const moveBlend = isGrounded ? Math.min(1, speed / 5.5) : 0;
    const sprintBoost = isGrounded && speed > 7 ? 1.28 : 1.0;

    // Subtle body bounce while walking/sprinting, gentle breathing while idle
    if (rootRef.current) {
      const targetY = isGrounded
        ? isMoving
          ? Math.abs(Math.sin(phase)) * 0.055 * moveBlend
          : Math.sin(t * 2.1) * 0.012
        : 0.04;
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        targetY,
        expDampAlpha(14, dt)
      );
    }

    if (torsoRef.current) {
      const forwardLean = !isGrounded ? 0.14 : isMoving ? 0.07 * sprintBoost * moveBlend : 0;
      const twist = isMoving && isGrounded ? Math.sin(phase) * 0.07 * moveBlend : 0;
      const torsoAlpha = expDampAlpha(10, dt);
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(
        torsoRef.current.rotation.x,
        forwardLean,
        torsoAlpha
      );
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(
        torsoRef.current.rotation.y,
        twist,
        torsoAlpha
      );
    }

    if (headRef.current) {
      const idleLook = isMoving ? 0 : Math.sin(t * 0.9) * 0.08;
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        idleLook,
        expDampAlpha(6, dt)
      );
    }

    // Leg & arm target angles (+X rotation swings limb back; -X swings forward)
    let lLegX = 0;
    let rLegX = 0;
    let lKneeX = 0.05;
    let rKneeX = 0.05;
    let lArmX = 0;
    let rArmX = 0;
    let lElbowX = -0.18;
    let rElbowX = -0.18;

    if (!isGrounded) {
      // Airborne jump pose
      lLegX = -0.45;
      rLegX = 0.25;
      lKneeX = 0.7;
      rKneeX = 0.45;
      lArmX = 0.45;
      rArmX = -0.55;
      lElbowX = -0.65;
      rElbowX = -0.65;
    } else if (isMoving) {
      const swing = Math.sin(phase) * 0.62 * sprintBoost * moveBlend;
      lLegX = -swing;
      rLegX = swing;
      // Natural knee bend during the lift/recovery phase
      lKneeX = Math.max(0.06, Math.sin(phase + 0.5) * 0.72 * moveBlend);
      rKneeX = Math.max(0.06, Math.sin(phase + Math.PI + 0.5) * 0.72 * moveBlend);

      // Opposite arm swing
      lArmX = swing * 0.78;
      rArmX = -swing * 0.78;
      lElbowX = -0.25 - Math.max(0, -Math.sin(phase)) * 0.45 * moveBlend;
      rElbowX = -0.25 - Math.max(0, Math.sin(phase)) * 0.45 * moveBlend;
    } else {
      // Relaxed idle arm sway so character feels alive
      lArmX = Math.sin(t * 1.6) * 0.03;
      rArmX = -Math.sin(t * 1.6) * 0.03;
    }

    const lerpRate = expDampAlpha(14, dt);
    if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, lLegX, lerpRate);
    if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rLegX, lerpRate);
    if (leftShinRef.current) leftShinRef.current.rotation.x = THREE.MathUtils.lerp(leftShinRef.current.rotation.x, lKneeX, lerpRate);
    if (rightShinRef.current) rightShinRef.current.rotation.x = THREE.MathUtils.lerp(rightShinRef.current.rotation.x, rKneeX, lerpRate);
    if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, lerpRate);
    if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, lerpRate);
    if (leftForearmRef.current) leftForearmRef.current.rotation.x = THREE.MathUtils.lerp(leftForearmRef.current.rotation.x, lElbowX, lerpRate);
    if (rightForearmRef.current) rightForearmRef.current.rotation.x = THREE.MathUtils.lerp(rightForearmRef.current.rotation.x, rElbowX, lerpRate);
  });

  return (
    <group ref={rootRef}>
      {/* Pelvis / Waist */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <boxGeometry args={[0.34, 0.14, 0.2]} />
        <meshStandardMaterial color={pantsColor} roughness={0.85} />
      </mesh>

      {/* Upper Body Group */}
      <group ref={torsoRef} position={[0, 0.05, 0]}>
        {/* Chest & Torso */}
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.38, 0.44, 0.22]} />
          <meshStandardMaterial color={shirtColor} roughness={0.75} />
        </mesh>

        {/* Shoulder trim */}
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[0.44, 0.1, 0.22]} />
          <meshStandardMaterial color={shirtColor} roughness={0.75} />
        </mesh>

        {/* Optional Backpack on back (-Z) */}
        {showBackpack && (
          <group position={[0, 0.22, -0.17]}>
            <mesh castShadow>
              <boxGeometry args={[0.28, 0.36, 0.14]} />
              <meshStandardMaterial color="#d97706" roughness={0.75} />
            </mesh>
            <mesh position={[0, -0.08, -0.08]}>
              <boxGeometry args={[0.22, 0.14, 0.04]} />
              <meshStandardMaterial color="#b45309" roughness={0.75} />
            </mesh>
          </group>
        )}

        {/* Neck & Head */}
        <group ref={headRef} position={[0, 0.48, 0]}>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.065, 0.075, 0.1, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.68} />
          </mesh>
          {/* Head */}
          <mesh position={[0, 0.2, 0]} castShadow>
            <sphereGeometry args={[0.145, 16, 16]} />
            <meshStandardMaterial color={skinColor} roughness={0.65} />
          </mesh>
          {/* Hair cap */}
          <mesh position={[0, 0.24, -0.02]} castShadow>
            <sphereGeometry args={[0.15, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
          {/* Back hair */}
          <mesh position={[0, 0.18, -0.08]}>
            <boxGeometry args={[0.22, 0.14, 0.12]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
          {/* Eyes & Nose facing +Z */}
          {[-0.048, 0.048].map((ex) => (
            <mesh key={ex} position={[ex, 0.21, 0.132]}>
              <sphereGeometry args={[0.017, 8, 8]} />
              <meshStandardMaterial color="#18181b" roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0, 0.185, 0.148]}>
            <boxGeometry args={[0.025, 0.04, 0.025]} />
            <meshStandardMaterial color={skinColor} roughness={0.65} />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.26, 0.39, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.2, 4, 8]} />
            <meshStandardMaterial color={shirtColor} roughness={0.75} />
          </mesh>
          <group ref={leftForearmRef} position={[0, -0.26, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <capsuleGeometry args={[0.046, 0.18, 4, 8]} />
              <meshStandardMaterial color={skinColor} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.25, 0.01]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color={skinColor} roughness={0.68} />
            </mesh>
          </group>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.26, 0.39, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.2, 4, 8]} />
            <meshStandardMaterial color={shirtColor} roughness={0.75} />
          </mesh>
          <group ref={rightForearmRef} position={[0, -0.26, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <capsuleGeometry args={[0.046, 0.18, 4, 8]} />
              <meshStandardMaterial color={skinColor} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.25, 0.01]}>
              <sphereGeometry args={[0.048, 8, 8]} />
              <meshStandardMaterial color={skinColor} roughness={0.68} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.1, -0.06, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.072, 0.3, 4, 8]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>
        <group ref={leftShinRef} position={[0, -0.4, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
            <meshStandardMaterial color={pantsColor} roughness={0.85} />
          </mesh>
          {/* Sneaker */}
          <mesh position={[0, -0.39, 0.045]} castShadow>
            <boxGeometry args={[0.12, 0.085, 0.22]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
          </mesh>
        </group>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.1, -0.06, 0]}>
        <mesh position={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.072, 0.3, 4, 8]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>
        <group ref={rightShinRef} position={[0, -0.4, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
            <meshStandardMaterial color={pantsColor} roughness={0.85} />
          </mesh>
          {/* Sneaker */}
          <mesh position={[0, -0.39, 0.045]} castShadow>
            <boxGeometry args={[0.12, 0.085, 0.22]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
