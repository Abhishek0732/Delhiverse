import { useMemo } from 'react';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  getGrassTextures,
  getSandstoneTextures,
  getWaterBumpTexture
} from '../environment/proceduralTextures';

/**
 * Red Fort (Lal Qila) — Old Delhi heritage monument north of India Gate
 * along Netaji Subhash Marg (z = -285 to -405).
 * Features Lahori Gate with an open curved Mughal arch, crenellated ramparts,
 * octagonal bastions with marble chhatris, moat bridge, and inner Diwan-i-Khas.
 */
export function RedFortView() {
  const redStone = useMemo(() => getSandstoneTextures('red', 8, 3), []);
  const wallStone = useMemo(() => getSandstoneTextures('red', 14, 3), []);
  const marbleStone = useMemo(() => getSandstoneTextures('cream', 3, 2), []);
  const grassTex = useMemo(() => getGrassTextures(5, 8), []);
  const waterBump = useMemo(() => getWaterBumpTexture(4, 10), []);

  // Curved Mughal portal above Lahori Gate opening (spans x in [-10, 10], archway radius 4.8)
  const lahoriArchGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-10, 0);
    shape.lineTo(-4.8, 0);
    shape.absarc(0, 0, 4.8, Math.PI, 0, true);
    shape.lineTo(10, 0);
    shape.lineTo(10, 10.5);
    shape.lineTo(-10, 10.5);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 8,
      bevelEnabled: false,
      curveSegments: 24
    });
    geo.translate(0, 0, -4);
    return geo;
  }, []);

  return (
    <group position={[0, 0, -295]}>
      {/* Moat reflecting water flanking the entry bridge */}
      {[-42, 42].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 16]} receiveShadow>
          <planeGeometry args={[56, 16]} />
          <meshStandardMaterial
            color="#356878"
            bumpMap={waterBump ?? undefined}
            bumpScale={0.04}
            roughness={0.2}
            metalness={0.4}
          />
        </mesh>
      ))}

      {/* Red sandstone forecourt & bridge over moat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 16]} receiveShadow>
        <planeGeometry args={[28, 32]} />
        <meshStandardMaterial
          color="#b26045"
          map={redStone?.map}
          bumpMap={redStone?.bumpMap}
          bumpScale={0.03}
          roughness={0.88}
        />
      </mesh>

      {/* Lahori Gate Main Portal (central opening x in [-4.8, 4.8] stays open!) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-7.6, 5.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 11, 8]} />
          <meshStandardMaterial
            color="#a84e38"
            map={redStone?.map}
            bumpMap={redStone?.bumpMap}
            bumpScale={0.05}
            roughness={0.85}
          />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[7.6, 5.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 11, 8]} />
          <meshStandardMaterial
            color="#a84e38"
            map={redStone?.map}
            bumpMap={redStone?.bumpMap}
            bumpScale={0.05}
            roughness={0.85}
          />
        </mesh>
      </RigidBody>

      {/* Lahori Gate Arch & Upper Gallery */}
      <mesh geometry={lahoriArchGeo} position={[0, 10.5, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#a84e38"
          map={redStone?.map}
          bumpMap={redStone?.bumpMap}
          bumpScale={0.05}
          roughness={0.84}
        />
      </mesh>

      {/* Octagonal flanking towers of Lahori Gate with white marble Chhatri domes */}
      {[-11.5, 11.5].map((x) => (
        <group key={x} position={[x, 0, 2.5]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[12, 3.4]} position={[0, 12, 0]} />
            <mesh position={[0, 12, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[3.1, 3.5, 24, 8]} />
              <meshStandardMaterial
                color="#9f4833"
                map={redStone?.map}
                bumpMap={redStone?.bumpMap}
                bumpScale={0.05}
                roughness={0.85}
              />
            </mesh>
          </RigidBody>
          <mesh position={[0, 25.2, 0]} castShadow>
            <cylinderGeometry args={[2.1, 2.3, 2.4, 8]} />
            <meshStandardMaterial color="#f1ede4" map={marbleStone?.map} roughness={0.55} />
          </mesh>
          <mesh position={[0, 26.8, 0]} castShadow>
            <sphereGeometry args={[2.25, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#f8f5ef" map={marbleStone?.map} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Tricolor ceremonial flag atop Lahori Gate */}
      <group position={[0, 21, 0]}>
        <mesh position={[0, 4.5, 0]}>
          <cylinderGeometry args={[0.1, 0.14, 9, 8]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[1.4, 8.2, 0]}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
          <meshStandardMaterial color="#ff9933" roughness={0.6} />
        </mesh>
        <mesh position={[1.4, 7.75, 0]}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
          <meshStandardMaterial color="#ffffff" roughness={0.6} />
        </mesh>
        <mesh position={[1.4, 7.3, 0]}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
          <meshStandardMaterial color="#138808" roughness={0.6} />
        </mesh>
      </group>

      {/* Main Rampart Walls (Left & Right of Lahori Gate) */}
      {[-44, 44].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 8.5, 0]} castShadow receiveShadow>
              <boxGeometry args={[62, 17, 7]} />
              <meshStandardMaterial
                color="#9e4834"
                map={wallStone?.map}
                bumpMap={wallStone?.bumpMap}
                bumpScale={0.06}
                roughness={0.86}
              />
            </mesh>
          </RigidBody>
          {/* Battlement merlons along top of rampart */}
          {Array.from({ length: 12 }).map((_, idx) => (
            <mesh key={idx} position={[-27.5 + idx * 5, 17.9, 2.7]} castShadow>
              <boxGeometry args={[2.8, 1.8, 1.2]} />
              <meshStandardMaterial color="#8c3d2c" map={redStone?.map} roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Corner Bastions (Burj) */}
      {[-76, 76].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[9.5, 5.8]} position={[0, 9.5, 0]} />
            <mesh position={[0, 9.5, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[5.4, 6.0, 19, 10]} />
              <meshStandardMaterial
                color="#984431"
                map={redStone?.map}
                bumpMap={redStone?.bumpMap}
                bumpScale={0.05}
                roughness={0.86}
              />
            </mesh>
          </RigidBody>
          <mesh position={[0, 20.6, 0]} castShadow>
            <sphereGeometry args={[3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#f5f1e8" map={marbleStone?.map} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Side & Rear Fort Enclosure Walls */}
      {[-76, 76].map((x) => (
        <RigidBody key={x} type="fixed" colliders="cuboid">
          <mesh position={[x, 8, -48]} castShadow receiveShadow>
            <boxGeometry args={[6, 16, 92]} />
            <meshStandardMaterial
              color="#9a4632"
              map={wallStone?.map}
              bumpMap={wallStone?.bumpMap}
              bumpScale={0.05}
              roughness={0.86}
            />
          </mesh>
        </RigidBody>
      ))}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 8, -94]} castShadow receiveShadow>
          <boxGeometry args={[158, 16, 6]} />
          <meshStandardMaterial
            color="#9a4632"
            map={wallStone?.map}
            bumpMap={wallStone?.bumpMap}
            bumpScale={0.05}
            roughness={0.86}
          />
        </mesh>
      </RigidBody>

      {/* Inner Mughal Charbagh Courtyard Lawns & Sandstone Walkway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -46]} receiveShadow>
        <planeGeometry args={[144, 86]} />
        <meshStandardMaterial
          color="#4c7a42"
          map={grassTex?.map}
          bumpMap={grassTex?.bumpMap}
          bumpScale={0.03}
          roughness={0.92}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -42]} receiveShadow>
        <planeGeometry args={[12, 82]} />
        <meshStandardMaterial color="#c37b5e" map={redStone?.map} roughness={0.85} />
      </mesh>

      {/* Inner White Marble Diwan-i-Khas / Moti Masjid Pavilion */}
      <group position={[0, 0, -68]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[26, 9, 16]} />
            <meshStandardMaterial
              color="#f3efe6"
              map={marbleStone?.map}
              bumpMap={marbleStone?.bumpMap}
              bumpScale={0.03}
              roughness={0.5}
            />
          </mesh>
        </RigidBody>
        {[-7, 0, 7].map((dx) => (
          <mesh key={dx} position={[dx, 10.6, 0]} castShadow>
            <sphereGeometry args={[2.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#ffffff" map={marbleStone?.map} roughness={0.42} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
