import { useMemo } from 'react';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getSandstoneTextures } from '../environment/proceduralTextures';

interface IndiaGateLandmarkProps {
  position?: [number, number, number];
}

/**
 * Architectural India Gate monument with curved sandstone arch vault,
 * textured Dholpur/Agra masonry, Amar Jawan Jyoti, Chhatri canopy,
 * and solid Rapier colliders on all piers and columns.
 */
export function IndiaGateLandmark({ position = [0, 0, -95] }: IndiaGateLandmarkProps) {
  const buffStone = useMemo(() => getSandstoneTextures('buff', 3, 5), []);
  const redStone = useMemo(() => getSandstoneTextures('red', 4, 2), []);

  // Curved archway spandrel mesh above the two piers (spans x in [-10.4, 10.4], y from 14 to 21.5)
  const archGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-10.4, 0);
    shape.lineTo(-4.1, 0);
    shape.absarc(0, 0, 4.1, Math.PI, 0, true);
    shape.lineTo(10.4, 0);
    shape.lineTo(10.4, 7.2);
    shape.lineTo(-10.4, 7.2);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 8.4,
      bevelEnabled: false,
      curveSegments: 24
    });
    geo.translate(0, 0, -4.2);
    return geo;
  }, []);

  return (
    <group position={position}>
      {/* Stepped red-sandstone & granite plaza plinth */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
          <boxGeometry args={[34, 0.7, 22]} />
          <meshStandardMaterial
            color="#7a5347"
            map={redStone?.map}
            bumpMap={redStone?.bumpMap}
            bumpScale={0.04}
            roughness={0.88}
          />
        </mesh>
      </RigidBody>

      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 0.95, 0]} receiveShadow castShadow>
          <boxGeometry args={[27, 0.5, 15]} />
          <meshStandardMaterial
            color="#a35d42"
            map={redStone?.map}
            bumpMap={redStone?.bumpMap}
            bumpScale={0.04}
            roughness={0.85}
          />
        </mesh>
      </RigidBody>

      {/* Left monumental pier */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-7.25, 10.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.3, 18.2, 8.4]} />
          <meshStandardMaterial
            color="#e2bd93"
            map={buffStone?.map}
            bumpMap={buffStone?.bumpMap}
            bumpScale={0.05}
            roughness={0.82}
          />
        </mesh>
      </RigidBody>

      {/* Right monumental pier */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[7.25, 10.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.3, 18.2, 8.4]} />
          <meshStandardMaterial
            color="#e2bd93"
            map={buffStone?.map}
            bumpMap={buffStone?.bumpMap}
            bumpScale={0.05}
            roughness={0.82}
          />
        </mesh>
      </RigidBody>

      {/* Real curved arch vault & spandrel */}
      <mesh geometry={archGeometry} position={[0, 14.2, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#e2bd93"
          map={buffStone?.map}
          bumpMap={buffStone?.bumpMap}
          bumpScale={0.05}
          roughness={0.8}
        />
      </mesh>

      {/* Pier decorative carved pilasters & recessed panels */}
      {[-7.25, 7.25].map((x) => (
        <group key={x} position={[x, 10.5, 0]}>
          <mesh position={[0, 0, 4.28]} castShadow>
            <boxGeometry args={[3.6, 11.4, 0.25]} />
            <meshStandardMaterial
              color="#c89a6c"
              map={buffStone?.map}
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0, 0, -4.28]} castShadow>
            <boxGeometry args={[3.6, 11.4, 0.25]} />
            <meshStandardMaterial
              color="#c89a6c"
              map={buffStone?.map}
              roughness={0.84}
            />
          </mesh>
        </group>
      ))}

      {/* Red sandstone entablature cornice trim */}
      <mesh position={[0, 22.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[22.4, 1.15, 9.4]} />
        <meshStandardMaterial
          color="#a35d42"
          map={redStone?.map}
          bumpMap={redStone?.bumpMap}
          bumpScale={0.04}
          roughness={0.8}
        />
      </mesh>

      {/* Upper attic frieze */}
      <mesh position={[0, 24.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[19.4, 3.1, 7.8]} />
        <meshStandardMaterial
          color="#d9ad80"
          map={buffStone?.map}
          bumpMap={buffStone?.bumpMap}
          bumpScale={0.04}
          roughness={0.82}
        />
      </mesh>

      {/* Crown cornice & memorial dome */}
      <mesh position={[0, 26.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[20.4, 0.9, 8.4]} />
        <meshStandardMaterial color="#9e583e" map={redStone?.map} roughness={0.82} />
      </mesh>
      <mesh position={[0, 27.3, 0]} castShadow>
        <cylinderGeometry args={[4.4, 5.2, 1.6, 20]} />
        <meshStandardMaterial color="#dfb68a" map={buffStone?.map} roughness={0.78} />
      </mesh>
      <mesh position={[0, 28.4, 0]} castShadow>
        <sphereGeometry args={[3.8, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#a35d42" map={redStone?.map} roughness={0.78} />
      </mesh>

      {/* Amar Jawan Jyoti eternal flame pedestal */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 1.0, 2.2]} />
          <meshStandardMaterial color="#272524" roughness={0.55} />
        </mesh>
      </RigidBody>
      <pointLight position={[0, 3.2, 0]} color="#ff9f43" intensity={8} distance={18} />
      <mesh position={[0, 2.55, 0]}>
        <coneGeometry args={[0.22, 0.65, 10]} />
        <meshStandardMaterial color="#ffb142" emissive="#ff7b00" emissiveIntensity={2.4} />
      </mesh>

      {/* Stone plaza bollards around the outer edge */}
      {[-15, -10, -5, 5, 10, 15].map((x) =>
        [-10.2, 10.2].map((z) => (
          <RigidBody key={`${x}-${z}`} type="fixed" colliders={false}>
            <CylinderCollider args={[0.5, 0.28]} position={[x, 0.5, z]} />
            <mesh position={[x, 0.5, z]} castShadow>
              <cylinderGeometry args={[0.18, 0.24, 1.0, 8]} />
              <meshStandardMaterial color="#8f5340" roughness={0.85} />
            </mesh>
          </RigidBody>
        ))
      )}

      {/* Heritage Chhatri canopy pavilion behind India Gate */}
      <group position={[0, 0, -40]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 0.5, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[6.2, 6.8, 1.0, 12]} />
            <meshStandardMaterial color="#a35d42" map={redStone?.map} roughness={0.85} />
          </mesh>
        </RigidBody>
        {[0, 1, 2, 3].map((idx) => {
          const angle = (idx * Math.PI) / 2 + Math.PI / 4;
          const cx = Math.cos(angle) * 3.8;
          const cz = Math.sin(angle) * 3.8;
          return (
            <RigidBody key={idx} type="fixed" colliders={false}>
              <CylinderCollider args={[3.6, 0.45]} position={[cx, 4.5, cz]} />
              <mesh position={[cx, 4.5, cz]} castShadow>
                <cylinderGeometry args={[0.35, 0.42, 7.2, 12]} />
                <meshStandardMaterial color="#dfc098" map={buffStone?.map} roughness={0.8} />
              </mesh>
            </RigidBody>
          );
        })}
        <mesh position={[0, 8.4, 0]} castShadow>
          <cylinderGeometry args={[5.2, 5.6, 0.9, 18]} />
          <meshStandardMaterial color="#a35d42" map={redStone?.map} roughness={0.8} />
        </mesh>
        <mesh position={[0, 9.2, 0]} castShadow>
          <sphereGeometry args={[4.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e3c39b" map={buffStone?.map} roughness={0.78} />
        </mesh>
      </group>
    </group>
  );
}
