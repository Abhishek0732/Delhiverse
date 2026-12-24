import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { useGameStore } from '../../stores/gameStore';
import { populateInstancedMatrices, type InstancedTransform } from '../assets/lodHelpers';
import { getSharedPbrMaterial } from '../environment/pbrMaterials';
import { detectDeviceCapabilities } from '../platform/deviceCapabilities';
import { resolveQualityPreset } from '../platform/qualityPresets';

/**
 * Red Fort (Lal Qila) — Old Delhi heritage monument north of India Gate
 * along Netaji Subhash Marg (z = -285 to -405).
 * Features Lahori Gate with an open curved Mughal arch & jharokha reliefs,
 * instanced crenellated merlons, octagonal bastions with marble chhatris,
 * stepped stone moat coping with animated water, and inner Diwan-i-Khas.
 */
export function RedFortView() {
  const gl = useThree((s) => s.gl);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const renderScale = useGameStore((s) => s.settings.renderScale);
  const screen = useGameStore((s) => s.screen);
  const isPaused = useGameStore((s) => s.isPaused);

  const preset = useMemo(
    () => resolveQualityPreset(graphicsQuality, renderScale, detectDeviceCapabilities()),
    [graphicsQuality, renderScale]
  );

  const redStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-red', {
        gl,
        repeat: [8, 3],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const wallStoneMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-red', {
        gl,
        repeat: [14, 3],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const buffTrimMat = useMemo(
    () =>
      getSharedPbrMaterial('sandstone-buff', {
        gl,
        repeat: [4, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const marbleMat = useMemo(
    () =>
      getSharedPbrMaterial('marble-white', {
        gl,
        repeat: [3, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const grassMat = useMemo(
    () =>
      getSharedPbrMaterial('grass-vista', {
        gl,
        repeat: [5, 8],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const moatWaterMat = useMemo(
    () =>
      getSharedPbrMaterial('canal-water', {
        gl,
        repeat: [6, 2],
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );
  const metalMat = useMemo(
    () =>
      getSharedPbrMaterial('metal-dark', {
        gl,
        anisotropy: preset.anisotropy,
        textureTier: preset.textureTier
      }),
    [gl, preset.anisotropy, preset.textureTier]
  );

  // Local materials & geometries (disposed cleanly when district unmounts)
  const localMats = useMemo(
    () => ({
      moatBed: new THREE.MeshStandardMaterial({
        color: '#18242b',
        roughness: 0.92,
        metalness: 0.06
      }),
      archRecess: new THREE.MeshStandardMaterial({
        color: '#4a1e16',
        roughness: 0.88
      }),
      goldFinial: new THREE.MeshStandardMaterial({
        color: '#d4a64a',
        roughness: 0.28,
        metalness: 0.82
      }),
      saffron: new THREE.MeshStandardMaterial({ color: '#ff9933', roughness: 0.6 }),
      white: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }),
      green: new THREE.MeshStandardMaterial({ color: '#138808', roughness: 0.6 })
    }),
    []
  );

  const unitBoxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const unitCylGeo = useMemo(() => new THREE.CylinderGeometry(0.5, 0.5, 1, 10), []);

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

  useEffect(() => {
    return () => {
      lahoriArchGeo.dispose();
      unitBoxGeo.dispose();
      unitCylGeo.dispose();
      Object.values(localMats).forEach((m) => m.dispose());
    };
  }, [lahoriArchGeo, unitBoxGeo, unitCylGeo, localMats]);

  const merlonInstRef = useRef<THREE.InstancedMesh>(null);
  const moatOuterInstRef = useRef<THREE.InstancedMesh>(null);
  const moatInnerInstRef = useRef<THREE.InstancedMesh>(null);
  const moatBedInstRef = useRef<THREE.InstancedMesh>(null);
  const trimInstRef = useRef<THREE.InstancedMesh>(null);
  const recessInstRef = useRef<THREE.InstancedMesh>(null);
  const finialInstRef = useRef<THREE.InstancedMesh>(null);

  const {
    merlonTransforms,
    moatOuterTransforms,
    moatInnerTransforms,
    moatBedTransforms,
    trimTransforms,
    recessTransforms,
    finialTransforms
  } = useMemo(() => {
    const merlons: InstancedTransform[] = [];
    for (const rx of [-44, 44]) {
      for (let idx = 0; idx < 12; idx++) {
        merlons.push({
          position: [rx - 27.5 + idx * 5, 17.9, 2.7],
          scale: [2.8, 1.8, 1.2]
        });
      }
    }

    const moatOuter: InstancedTransform[] = [];
    const moatInner: InstancedTransform[] = [];
    const moatBeds: InstancedTransform[] = [];
    for (const mx of [-42, 42]) {
      const mz = 16;
      moatOuter.push(
        { position: [mx - 28.0, 0.12, mz], scale: [0.45, 0.24, 16.45] },
        { position: [mx + 28.0, 0.12, mz], scale: [0.45, 0.24, 16.45] },
        { position: [mx, 0.12, mz - 8.0], scale: [56.45, 0.24, 0.45] },
        { position: [mx, 0.12, mz + 8.0], scale: [56.45, 0.24, 0.45] }
      );
      moatInner.push(
        { position: [mx - 27.6, 0.045, mz], scale: [0.36, 0.09, 15.65] },
        { position: [mx + 27.6, 0.045, mz], scale: [0.36, 0.09, 15.65] },
        { position: [mx, 0.045, mz - 7.6], scale: [55.56, 0.09, 0.36] },
        { position: [mx, 0.045, mz + 7.6], scale: [55.56, 0.09, 0.36] }
      );
      moatBeds.push({
        position: [mx, 0.012, mz],
        scale: [55.6, 0.016, 15.6]
      });
    }

    // Carved Mughal arch pilasters, chajja eaves & jharokha balcony surrounds on Lahori Gate
    const trims: InstancedTransform[] = [
      // Archway framing pilasters (outside central opening x in [-4.8, 4.8])
      { position: [-5.1, 6.2, 4.08], scale: [0.65, 12.4, 0.36] },
      { position: [5.1, 6.2, 4.08], scale: [0.65, 12.4, 0.36] },
      { position: [-9.85, 10.5, 4.08], scale: [0.65, 21.0, 0.36] },
      { position: [9.85, 10.5, 4.08], scale: [0.65, 21.0, 0.36] },
      // Mid-level & upper Lahori Gate cornice / overhanging chajja bands
      { position: [0, 11.1, 4.25], scale: [20.6, 0.45, 0.8] },
      { position: [0, 16.2, 4.2], scale: [20.4, 0.38, 0.6] },
      { position: [0, 20.8, 4.3], scale: [21.2, 0.52, 0.95] },
      // Jharokha balcony brackets & projecting sills
      { position: [-7.6, 13.6, 4.28], scale: [2.8, 0.32, 0.72] },
      { position: [7.6, 13.6, 4.28], scale: [2.8, 0.32, 0.72] },
      { position: [-7.6, 16.1, 4.32], scale: [3.1, 0.28, 0.82] },
      { position: [7.6, 16.1, 4.32], scale: [3.1, 0.28, 0.82] },
      // Side jharokha bays on upper gallery
      { position: [-7.6, 6.2, 4.22], scale: [2.6, 0.3, 0.55] },
      { position: [7.6, 6.2, 4.22], scale: [2.6, 0.3, 0.55] },
      // Chhatri cornice rings atop flanking towers & Diwan-i-Khas
      { position: [-11.5, 26.45, 2.5], scale: [5.0, 0.3, 5.0] },
      { position: [11.5, 26.45, 2.5], scale: [5.0, 0.3, 5.0] },
      { position: [0, 9.15, -68], scale: [26.8, 0.45, 16.8] }
    ];

    // Dark recessed jharokha & niche arches on Lahori Gate
    const recesses: InstancedTransform[] = [
      { position: [-7.6, 14.85, 4.04], scale: [2.0, 2.2, 0.16] },
      { position: [7.6, 14.85, 4.04], scale: [2.0, 2.2, 0.16] },
      { position: [-7.6, 7.6, 4.04], scale: [1.9, 2.4, 0.16] },
      { position: [7.6, 7.6, 4.04], scale: [1.9, 2.4, 0.16] },
      { position: [-2.8, 17.8, 4.04], scale: [1.7, 2.1, 0.16] },
      { position: [0, 17.8, 4.04], scale: [1.9, 2.3, 0.16] },
      { position: [2.8, 17.8, 4.04], scale: [1.7, 2.1, 0.16] }
    ];

    // Brass kalash finials atop Chhatris & Diwan-i-Khas domes
    const finials: InstancedTransform[] = [
      { position: [-11.5, 29.6, 2.5], scale: [0.35, 1.4, 0.35] },
      { position: [11.5, 29.6, 2.5], scale: [0.35, 1.4, 0.35] },
      { position: [-76, 24.3, 0], scale: [0.4, 1.5, 0.4] },
      { position: [76, 24.3, 0], scale: [0.4, 1.5, 0.4] },
      { position: [-7, 13.9, -68], scale: [0.38, 1.3, 0.38] },
      { position: [0, 13.9, -68], scale: [0.38, 1.3, 0.38] },
      { position: [7, 13.9, -68], scale: [0.38, 1.3, 0.38] }
    ];

    return {
      merlonTransforms: merlons,
      moatOuterTransforms: moatOuter,
      moatInnerTransforms: moatInner,
      moatBedTransforms: moatBeds,
      trimTransforms: trims,
      recessTransforms: recesses,
      finialTransforms: finials
    };
  }, []);

  useEffect(() => {
    if (merlonInstRef.current) populateInstancedMatrices(merlonInstRef.current, merlonTransforms);
    if (moatOuterInstRef.current) {
      populateInstancedMatrices(moatOuterInstRef.current, moatOuterTransforms);
    }
    if (moatInnerInstRef.current) {
      populateInstancedMatrices(moatInnerInstRef.current, moatInnerTransforms);
    }
    if (moatBedInstRef.current) populateInstancedMatrices(moatBedInstRef.current, moatBedTransforms);
    if (trimInstRef.current) populateInstancedMatrices(trimInstRef.current, trimTransforms);
    if (recessInstRef.current) populateInstancedMatrices(recessInstRef.current, recessTransforms);
    if (finialInstRef.current) populateInstancedMatrices(finialInstRef.current, finialTransforms);
  }, [
    merlonTransforms,
    moatOuterTransforms,
    moatInnerTransforms,
    moatBedTransforms,
    trimTransforms,
    recessTransforms,
    finialTransforms
  ]);

  useFrame((_, rawDelta) => {
    if (screen === 'playing' && isPaused) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    if (moatWaterMat.bumpMap) {
      moatWaterMat.bumpMap.offset.x = (moatWaterMat.bumpMap.offset.x + dt * 0.03) % 1;
      moatWaterMat.bumpMap.offset.y = (moatWaterMat.bumpMap.offset.y + dt * 0.02) % 1;
    }
    if (moatWaterMat.normalMap) {
      moatWaterMat.normalMap.offset.x = (moatWaterMat.normalMap.offset.x + dt * 0.03) % 1;
      moatWaterMat.normalMap.offset.y = (moatWaterMat.normalMap.offset.y + dt * 0.02) % 1;
    }
  });

  return (
    <group position={[0, 0, -295]}>
      {/* Moat reflecting water flanking the entry bridge */}
      {[-42, 42].map((x) => (
        <mesh
          key={x}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, 0.048, 16]}
          material={moatWaterMat}
          receiveShadow
        >
          <planeGeometry args={[55.6, 15.6]} />
        </mesh>
      ))}
      <instancedMesh
        ref={moatBedInstRef}
        args={[unitBoxGeo, localMats.moatBed, moatBedTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={moatOuterInstRef}
        args={[unitBoxGeo, buffTrimMat, moatOuterTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={moatInnerInstRef}
        args={[unitBoxGeo, redStoneMat, moatInnerTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />

      {/* Red sandstone forecourt & bridge over moat */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.035, 16]}
        material={redStoneMat}
        receiveShadow
      >
        <planeGeometry args={[28, 32]} />
      </mesh>

      {/* Lahori Gate Main Portal (central opening x in [-4.8, 4.8] stays open!) */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[-7.6, 5.5, 0]} material={redStoneMat} castShadow receiveShadow>
          <boxGeometry args={[5.4, 11, 8]} />
        </mesh>
      </RigidBody>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[7.6, 5.5, 0]} material={redStoneMat} castShadow receiveShadow>
          <boxGeometry args={[5.4, 11, 8]} />
        </mesh>
      </RigidBody>

      {/* Lahori Gate Arch & Upper Gallery */}
      <mesh
        geometry={lahoriArchGeo}
        position={[0, 10.5, 0]}
        material={redStoneMat}
        castShadow
        receiveShadow
      />

      {/* Instanced Carved Mughal Arch / Jharokha Facade Reliefs & Finials */}
      <instancedMesh
        ref={trimInstRef}
        args={[unitBoxGeo, buffTrimMat, trimTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={recessInstRef}
        args={[unitBoxGeo, localMats.archRecess, recessTransforms.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={finialInstRef}
        args={[unitCylGeo, localMats.goldFinial, finialTransforms.length]}
        castShadow
        frustumCulled={false}
      />

      {/* Octagonal flanking towers of Lahori Gate with white marble Chhatri domes */}
      {[-11.5, 11.5].map((x) => (
        <group key={x} position={[x, 0, 2.5]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[12, 3.4]} position={[0, 12, 0]} />
            <mesh position={[0, 12, 0]} material={redStoneMat} castShadow receiveShadow>
              <cylinderGeometry args={[3.1, 3.5, 24, 8]} />
            </mesh>
          </RigidBody>
          <mesh position={[0, 25.2, 0]} material={marbleMat} castShadow>
            <cylinderGeometry args={[2.1, 2.3, 2.4, 8]} />
          </mesh>
          <mesh position={[0, 26.8, 0]} material={marbleMat} castShadow>
            <sphereGeometry args={[2.25, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}

      {/* Tricolor ceremonial flag atop Lahori Gate */}
      <group position={[0, 21, 0]}>
        <mesh position={[0, 4.5, 0]} material={metalMat}>
          <cylinderGeometry args={[0.1, 0.14, 9, 8]} />
        </mesh>
        <mesh position={[1.4, 8.2, 0]} material={localMats.saffron}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
        </mesh>
        <mesh position={[1.4, 7.75, 0]} material={localMats.white}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
        </mesh>
        <mesh position={[1.4, 7.3, 0]} material={localMats.green}>
          <boxGeometry args={[2.7, 0.45, 0.08]} />
        </mesh>
      </group>

      {/* Main Rampart Walls (Left & Right of Lahori Gate) */}
      {[-44, 44].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 8.5, 0]} material={wallStoneMat} castShadow receiveShadow>
              <boxGeometry args={[62, 17, 7]} />
            </mesh>
          </RigidBody>
        </group>
      ))}

      {/* 24 Battlement Merlons in 1 InstancedMesh */}
      <instancedMesh
        ref={merlonInstRef}
        args={[unitBoxGeo, redStoneMat, merlonTransforms.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* Corner Bastions (Burj) */}
      {[-76, 76].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[9.5, 5.8]} position={[0, 9.5, 0]} />
            <mesh position={[0, 9.5, 0]} material={redStoneMat} castShadow receiveShadow>
              <cylinderGeometry args={[5.4, 6.0, 19, 10]} />
            </mesh>
          </RigidBody>
          <mesh position={[0, 20.6, 0]} material={marbleMat} castShadow>
            <sphereGeometry args={[3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}

      {/* Side & Rear Fort Enclosure Walls */}
      {[-76, 76].map((x) => (
        <RigidBody key={x} type="fixed" colliders="cuboid">
          <mesh position={[x, 8, -48]} material={wallStoneMat} castShadow receiveShadow>
            <boxGeometry args={[6, 16, 92]} />
          </mesh>
        </RigidBody>
      ))}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 8, -94]} material={wallStoneMat} castShadow receiveShadow>
          <boxGeometry args={[158, 16, 6]} />
        </mesh>
      </RigidBody>

      {/* Inner Mughal Charbagh Courtyard Lawns & Sandstone Walkway */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.03, -46]}
        material={grassMat}
        receiveShadow
      >
        <planeGeometry args={[144, 86]} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.04, -42]}
        material={redStoneMat}
        receiveShadow
      >
        <planeGeometry args={[12, 82]} />
      </mesh>

      {/* Inner White Marble Diwan-i-Khas / Moti Masjid Pavilion */}
      <group position={[0, 0, -68]}>
        <RigidBody type="fixed" colliders="cuboid">
          <mesh position={[0, 4.5, 0]} material={marbleMat} castShadow receiveShadow>
            <boxGeometry args={[26, 9, 16]} />
          </mesh>
        </RigidBody>
        {[-7, 0, 7].map((dx) => (
          <mesh key={dx} position={[dx, 10.6, 0]} material={marbleMat} castShadow>
            <sphereGeometry args={[2.8, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
