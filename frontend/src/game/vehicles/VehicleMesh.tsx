import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleKind } from './vehicleCatalog';

interface VehicleMeshProps {
  kind: VehicleKind;
  headlightsOn?: boolean;
  braking?: boolean;
  reversing?: boolean;
  turnSignal?: -1 | 0 | 1;
  indicatorBlink?: boolean;
  paintColor?: string;
  wheelSpinRef?: React.MutableRefObject<number>;
  steerAngleRef?: React.MutableRefObject<number>;
}

function WheelWithRim({
  position,
  radius,
  width,
  isFront = false,
  spinRef,
  steerRef
}: {
  position: [number, number, number];
  radius: number;
  width: number;
  isFront?: boolean;
  spinRef?: React.MutableRefObject<number>;
  steerRef?: React.MutableRefObject<number>;
}) {
  const steerGroupRef = useRef<THREE.Group>(null);
  const spinGroupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (isFront && steerRef && steerGroupRef.current) {
      steerGroupRef.current.rotation.y = steerRef.current;
    }
    if (spinRef && spinGroupRef.current) {
      spinGroupRef.current.rotation.x = -spinRef.current;
    }
  });

  return (
    <group position={position} ref={steerGroupRef}>
      <group ref={spinGroupRef}>
        {/* Rubber tire */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[radius, radius, width, 20]} />
          <meshStandardMaterial color="#18181b" roughness={0.88} />
        </mesh>
        {/* Metallic alloy rim */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[radius * 0.62, radius * 0.62, width + 0.02, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.25} />
        </mesh>
        {/* Rim spoke bar so rotation is clearly visible */}
        <mesh>
          <boxGeometry args={[width + 0.025, radius * 1.05, radius * 0.18]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Center hub cap */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[radius * 0.22, radius * 0.22, width + 0.03, 10]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Detailed 3D vehicle models using contoured ExtrudeGeometry profiles, clearcoat paint,
 * alloy wheels, chrome grilles, bumpers, mirrors, and glass cabins. Forward faces -Z.
 */
export function VehicleMesh({
  kind,
  headlightsOn = false,
  braking = false,
  reversing = false,
  turnSignal = 0,
  indicatorBlink = false,
  paintColor,
  wheelSpinRef,
  steerAngleRef
}: VehicleMeshProps) {
  const leftBlinkOn = turnSignal === -1 && indicatorBlink;
  const rightBlinkOn = turnSignal === 1 && indicatorBlink;
  const tailIntensity = braking ? 3.2 : 1.2;
  const reverseIntensity = reversing ? 2.6 : 0.12;
  const sedanBodyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    // Side profile where x = z-axis (-2.15 front, +2.15 rear), y = height
    shape.moveTo(-2.12, 0.24);
    shape.lineTo(-2.16, 0.56);
    shape.lineTo(-1.98, 0.72);
    shape.lineTo(-1.12, 0.84); // Sloped hood
    shape.lineTo(-0.56, 1.36); // Raked front windshield
    shape.lineTo(0.68, 1.38);  // Curved roofline
    shape.lineTo(1.36, 0.92);  // Fastback rear glass
    shape.lineTo(2.06, 0.86);  // Trunk deck
    shape.lineTo(2.14, 0.56);
    shape.lineTo(2.06, 0.24);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.76,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 3
    });
    geo.translate(0, 0, -0.88);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }, []);

  const autoCanopyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.78, 1.08);
    shape.lineTo(-0.58, 1.62);
    shape.lineTo(0.88, 1.64);
    shape.lineTo(1.12, 1.15);
    shape.lineTo(1.12, 0.96);
    shape.lineTo(-0.78, 0.96);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2
    });
    geo.translate(0, 0, -0.62);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }, []);

  const busBodyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-3.76, 0.34);
    shape.lineTo(-3.84, 0.95);
    shape.lineTo(-3.72, 2.75); // Slight aerodynamic windshield rake
    shape.lineTo(-3.45, 2.92);
    shape.lineTo(3.65, 2.92);
    shape.lineTo(3.8, 2.72);
    shape.lineTo(3.82, 0.42);
    shape.lineTo(3.68, 0.34);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.38,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 2
    });
    geo.translate(0, 0, -1.19);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }, []);

  if (kind === 'auto') {
    const autoBodyColor = paintColor ?? '#15803d';
    return (
      <group>
        {/* Lower curved green steel body tub */}
        <mesh position={[0, 0.56, 0.2]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.54, 1.9]} />
          <meshPhysicalMaterial color={autoBodyColor} roughness={0.35} clearcoat={0.5} />
        </mesh>

        {/* Tapered front cowl & mudguard */}
        <mesh position={[0, 0.68, -0.82]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.92, 0.68, 0.56]} />
          <meshPhysicalMaterial color={autoBodyColor} roughness={0.38} clearcoat={0.5} />
        </mesh>
        <mesh position={[0, 0.48, -0.96]} rotation={[-0.35, 0, 0]} castShadow>
          <boxGeometry args={[0.38, 0.16, 0.46]} />
          <meshStandardMaterial color="#facc15" roughness={0.45} />
        </mesh>

        {/* Sculpted yellow canvas canopy roof */}
        <mesh geometry={autoCanopyGeo} castShadow>
          <meshStandardMaterial color="#eab308" roughness={0.72} />
        </mesh>

        {/* Open cabin side cutout interior (dark seats + driver bench) */}
        <mesh position={[0, 0.96, 0.18]}>
          <boxGeometry args={[1.34, 0.48, 1.48]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.72, 0.68]}>
          <boxGeometry args={[1.1, 0.34, 0.42]} />
          <meshStandardMaterial color="#3f2e26" roughness={0.8} />
        </mesh>

        {/* Raked front windshield glass & frame */}
        <mesh position={[0, 1.24, -0.68]} rotation={[-0.36, 0, 0]}>
          <boxGeometry args={[1.08, 0.5, 0.06]} />
          <meshPhysicalMaterial
            color="#93c5fd"
            roughness={0.08}
            metalness={0.2}
            clearcoat={1}
            transparent
            opacity={0.78}
          />
        </mesh>

        {/* Handlebars */}
        <mesh position={[0, 1.0, -0.62]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.62, 8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.4} />
        </mesh>

        {/* Chrome headlight bezel */}
        <mesh position={[0, 0.76, -1.11]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.15, 0.12, 14]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde047"
            emissiveIntensity={headlightsOn ? 2.6 : 0.45}
          />
        </mesh>

        {/* Rear bumper, brake taillights & corner indicators */}
        <mesh position={[0, 0.34, 1.18]}>
          <boxGeometry args={[1.32, 0.12, 0.1]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        {[-0.46, 0.46].map((x) => (
          <mesh key={x} position={[x, 0.64, 1.16]}>
            <boxGeometry args={[0.2, 0.14, 0.05]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={tailIntensity} />
          </mesh>
        ))}
        {[-0.6, 0.6].map((x) => {
          const on = x < 0 ? leftBlinkOn : rightBlinkOn;
          return (
            <group key={`ind-${x}`}>
              <mesh position={[x * 0.72, 0.68, -1.04]}>
                <boxGeometry args={[0.11, 0.09, 0.05]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
              </mesh>
              <mesh position={[x, 0.64, 1.16]}>
                <boxGeometry args={[0.1, 0.12, 0.05]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
              </mesh>
            </group>
          );
        })}

        {/* Three wheels with silver hubs */}
        <WheelWithRim
          position={[0, 0.28, -0.88]}
          radius={0.28}
          width={0.18}
          isFront
          spinRef={wheelSpinRef}
          steerRef={steerAngleRef}
        />
        <WheelWithRim position={[-0.64, 0.28, 0.78]} radius={0.28} width={0.18} spinRef={wheelSpinRef} />
        <WheelWithRim position={[0.64, 0.28, 0.78]} radius={0.28} width={0.18} spinRef={wheelSpinRef} />
        <mesh position={[0, 0.56, 1.16]}>
          <boxGeometry args={[0.16, 0.08, 0.05]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={reverseIntensity} />
        </mesh>
      </group>
    );
  }

  if (kind === 'bus') {
    const busBodyColor = paintColor ?? '#dc2626';
    return (
      <group>
        {/* Sculpted DTC Bus Chassis */}
        <mesh geometry={busBodyGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={busBodyColor}
            roughness={0.28}
            metalness={0.18}
            clearcoat={0.75}
          />
        </mesh>

        {/* White-silver lower skirt trim & bumpers */}
        <mesh position={[0, 0.46, 0]}>
          <boxGeometry args={[2.52, 0.22, 7.64]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.45, -3.86]}>
          <boxGeometry args={[2.46, 0.26, 0.16]} />
          <meshStandardMaterial color="#18181b" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.45, 3.84]}>
          <boxGeometry args={[2.46, 0.26, 0.16]} />
          <meshStandardMaterial color="#18181b" roughness={0.55} />
        </mesh>

        {/* Panoramic Front Windshield */}
        <mesh position={[0, 1.85, -3.79]} rotation={[-0.08, 0, 0]}>
          <boxGeometry args={[2.24, 1.24, 0.08]} />
          <meshPhysicalMaterial
            color="#0f172a"
            roughness={0.08}
            metalness={0.35}
            clearcoat={1}
          />
        </mesh>

        {/* Side Window Strips with Pillars */}
        {[-1.25, 1.25].map((sx) => (
          <group key={sx}>
            <mesh position={[sx, 2.02, 0.12]}>
              <boxGeometry args={[0.06, 0.96, 6.7]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.1} metalness={0.4} clearcoat={0.9} />
            </mesh>
            {[-2.4, -1.2, 0, 1.2, 2.4].map((pz) => (
              <mesh key={pz} position={[sx * 1.01, 2.02, pz]}>
                <boxGeometry args={[0.08, 0.98, 0.12]} />
                <meshStandardMaterial color="#991b1b" roughness={0.4} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Illuminated DTC Route Header Board */}
        <mesh position={[0, 2.66, -3.77]}>
          <boxGeometry args={[1.7, 0.32, 0.08]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} />
        </mesh>

        {/* Roof AC Pods */}
        {[-1.5, 1.3].map((z) => (
          <mesh key={z} position={[0, 3.06, z]} castShadow>
            <boxGeometry args={[1.55, 0.26, 1.7]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>
        ))}

        {/* Side Mirrors on Stalks */}
        {[-1.38, 1.38].map((mx) => (
          <mesh key={mx} position={[mx, 2.05, -3.72]}>
            <boxGeometry args={[0.14, 0.34, 0.18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
        ))}

        {/* Front Grille & Headlights */}
        <mesh position={[0, 0.86, -3.86]}>
          <boxGeometry args={[1.15, 0.3, 0.06]} />
          <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.4} />
        </mesh>
        {[-0.9, 0.9].map((x) => (
          <mesh key={x} position={[x, 0.82, -3.86]}>
            <boxGeometry args={[0.38, 0.2, 0.06]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fde047"
              emissiveIntensity={headlightsOn ? 2.6 : 0.55}
            />
          </mesh>
        ))}
        {[-0.95, 0.95].map((x) => (
          <mesh key={x} position={[x, 0.92, 3.84]}>
            <boxGeometry args={[0.34, 0.22, 0.06]} />
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={tailIntensity} />
          </mesh>
        ))}
        {[-1.16, 1.16].map((x) => {
          const on = x < 0 ? leftBlinkOn : rightBlinkOn;
          return (
            <group key={`bus-ind-${x}`}>
              <mesh position={[x, 0.82, -3.86]}>
                <boxGeometry args={[0.14, 0.16, 0.06]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
              </mesh>
              <mesh position={[x, 0.92, 3.84]}>
                <boxGeometry args={[0.14, 0.18, 0.06]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
              </mesh>
            </group>
          );
        })}

        {/* Heavy-duty Wheels & Reverse Lights */}
        <WheelWithRim
          position={[-1.2, 0.45, -2.35]}
          radius={0.45}
          width={0.28}
          isFront
          spinRef={wheelSpinRef}
          steerRef={steerAngleRef}
        />
        <WheelWithRim
          position={[1.2, 0.45, -2.35]}
          radius={0.45}
          width={0.28}
          isFront
          spinRef={wheelSpinRef}
          steerRef={steerAngleRef}
        />
        <WheelWithRim position={[-1.2, 0.45, 2.35]} radius={0.45} width={0.28} spinRef={wheelSpinRef} />
        <WheelWithRim position={[1.2, 0.45, 2.35]} radius={0.45} width={0.28} spinRef={wheelSpinRef} />
        {[-0.62, 0.62].map((x) => (
          <mesh key={`bus-rev-${x}`} position={[x, 0.92, 3.84]}>
            <boxGeometry args={[0.18, 0.14, 0.06]} />
            <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={reverseIntensity} />
          </mesh>
        ))}
      </group>
    );
  }

  const isCruiser = kind === 'cruiser';
  const bodyColor = paintColor ?? (isCruiser ? '#f1f5f9' : '#94a3b8');

  return (
    <group>
      {/* Sculpted Beveled Car Body */}
      <mesh geometry={sedanBodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={bodyColor}
          roughness={0.18}
          metalness={0.42}
          clearcoat={0.9}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Cruiser Taxi Waist Stripe & Roof Beacon */}
      {isCruiser && (
        <>
          <mesh position={[0, 0.62, 0.1]}>
            <boxGeometry args={[1.92, 0.11, 3.8]} />
            <meshStandardMaterial color="#eab308" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.5, 0.05]} castShadow>
            <boxGeometry args={[0.58, 0.16, 0.24]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.8} />
          </mesh>
        </>
      )}

      {/* Tinted Windshield, Rear Glass, and Side Windows */}
      <mesh position={[0, 1.12, -0.82]} rotation={[0.72, 0, 0]}>
        <boxGeometry args={[1.58, 0.06, 0.72]} />
        <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.35} clearcoat={1} />
      </mesh>
      <mesh position={[0, 1.15, 1.02]} rotation={[-0.6, 0, 0]}>
        <boxGeometry args={[1.56, 0.06, 0.76]} />
        <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.35} clearcoat={1} />
      </mesh>
      {[-0.93, 0.93].map((sx) => (
        <mesh key={sx} position={[sx, 1.12, 0.08]}>
          <boxGeometry args={[0.04, 0.38, 1.38]} />
          <meshPhysicalMaterial color="#0f172a" roughness={0.1} metalness={0.35} clearcoat={0.9} />
        </mesh>
      ))}

      {/* Side Mirrors */}
      {[-0.99, 0.99].map((mx) => (
        <mesh key={mx} position={[mx, 0.92, -0.62]} castShadow>
          <boxGeometry args={[0.16, 0.1, 0.14]} />
          <meshStandardMaterial color={bodyColor} roughness={0.25} />
        </mesh>
      ))}

      {/* Front & Rear Bumpers + Chrome Grille */}
      <mesh position={[0, 0.32, -2.17]}>
        <boxGeometry args={[1.82, 0.18, 0.12]} />
        <meshStandardMaterial color="#18181b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.34, 2.13]}>
        <boxGeometry args={[1.82, 0.18, 0.12]} />
        <meshStandardMaterial color="#18181b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.54, -2.18]}>
        <boxGeometry args={[0.82, 0.22, 0.06]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Headlights & Taillights */}
      {[-0.64, 0.64].map((x) => (
        <mesh key={x} position={[x, 0.58, -2.16]}>
          <boxGeometry args={[0.34, 0.15, 0.06]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde047"
            emissiveIntensity={headlightsOn ? 2.6 : 0.5}
          />
        </mesh>
      ))}
      {[-0.64, 0.64].map((x) => (
        <mesh key={x} position={[x, 0.62, 2.12]}>
          <boxGeometry args={[0.36, 0.16, 0.06]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={tailIntensity} />
        </mesh>
      ))}
      {[-0.86, 0.86].map((x) => {
        const on = x < 0 ? leftBlinkOn : rightBlinkOn;
        return (
          <group key={`car-ind-${x}`}>
            <mesh position={[x, 0.58, -2.16]}>
              <boxGeometry args={[0.12, 0.12, 0.06]} />
              <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
            </mesh>
            <mesh position={[x, 0.62, 2.12]}>
              <boxGeometry args={[0.12, 0.14, 0.06]} />
              <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={on ? 2.8 : 0.15} />
            </mesh>
          </group>
        );
      })}

      {/* Four Wheels with Alloy Rims & Reverse Lights */}
      <WheelWithRim
        position={[-0.9, 0.35, -1.3]}
        radius={0.35}
        width={0.24}
        isFront
        spinRef={wheelSpinRef}
        steerRef={steerAngleRef}
      />
      <WheelWithRim
        position={[0.9, 0.35, -1.3]}
        radius={0.35}
        width={0.24}
        isFront
        spinRef={wheelSpinRef}
        steerRef={steerAngleRef}
      />
      <WheelWithRim position={[-0.9, 0.35, 1.32]} radius={0.35} width={0.24} spinRef={wheelSpinRef} />
      <WheelWithRim position={[0.9, 0.35, 1.32]} radius={0.35} width={0.24} spinRef={wheelSpinRef} />
      {[-0.38, 0.38].map((x) => (
        <mesh key={`car-rev-${x}`} position={[x, 0.62, 2.12]}>
          <boxGeometry args={[0.14, 0.1, 0.06]} />
          <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={reverseIntensity} />
        </mesh>
      ))}
    </group>
  );
}
