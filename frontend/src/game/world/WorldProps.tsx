import { useEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getMarketSignTexture } from '../environment/proceduralTextures';
import type { BusStopSpec, KioskSpec, ZebraCrossingSpec } from './worldData';

/**
 * Shared geometries and materials for repeated Kartavya Path trees, streetlamps,
 * sandstone benches, and road curbs so draw-buffer allocations stay constant as the map grows.
 */
export function TreeRow({ positions }: { positions: Array<[number, number, number]> }) {
  const shared = useMemo(
    () => ({
      trunkGeo: new THREE.CylinderGeometry(0.24, 0.44, 4.4, 8),
      canopyMainGeo: new THREE.IcosahedronGeometry(2.3, 1),
      canopyLeftGeo: new THREE.IcosahedronGeometry(1.55, 1),
      canopyRightGeo: new THREE.IcosahedronGeometry(1.65, 1),
      canopyTopGeo: new THREE.IcosahedronGeometry(1.5, 1),
      trunkMat: new THREE.MeshStandardMaterial({ color: '#594030', roughness: 0.92 }),
      canopyMatA: new THREE.MeshStandardMaterial({ color: '#396935', roughness: 0.88 }),
      canopyMatB: new THREE.MeshStandardMaterial({ color: '#44743c', roughness: 0.88 }),
      canopyMatLight: new THREE.MeshStandardMaterial({ color: '#4f8546', roughness: 0.88 }),
      canopyMatDark: new THREE.MeshStandardMaterial({ color: '#346131', roughness: 0.88 })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.trunkGeo.dispose();
      shared.canopyMainGeo.dispose();
      shared.canopyLeftGeo.dispose();
      shared.canopyRightGeo.dispose();
      shared.canopyTopGeo.dispose();
      shared.trunkMat.dispose();
      shared.canopyMatA.dispose();
      shared.canopyMatB.dispose();
      shared.canopyMatLight.dispose();
      shared.canopyMatDark.dispose();
    };
  }, [shared]);

  return (
    <group>
      {positions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[2.2, 0.45]} position={[0, 2.2, 0]} />
            <mesh
              position={[0, 2.2, 0]}
              geometry={shared.trunkGeo}
              material={shared.trunkMat}
              castShadow
            />
          </RigidBody>
          <mesh
            position={[0, 5.2, 0]}
            geometry={shared.canopyMainGeo}
            material={index % 2 === 0 ? shared.canopyMatA : shared.canopyMatB}
            castShadow
          />
          <mesh
            position={[-1.2, 4.8, 0.7]}
            geometry={shared.canopyLeftGeo}
            material={shared.canopyMatLight}
            castShadow
          />
          <mesh
            position={[1.1, 4.9, -0.6]}
            geometry={shared.canopyRightGeo}
            material={shared.canopyMatDark}
            castShadow
          />
          <mesh
            position={[0.2, 6.4, 0.2]}
            geometry={shared.canopyTopGeo}
            material={shared.canopyMatLight}
            castShadow
          />
        </group>
      ))}
    </group>
  );
}

export function StreetLampRow({
  positions,
  lampIntensity
}: {
  positions: Array<[number, number, number]>;
  lampIntensity: number;
}) {
  const shared = useMemo(
    () => ({
      poleGeo: new THREE.CylinderGeometry(0.1, 0.18, 6.4, 8),
      bulbGeo: new THREE.SphereGeometry(0.32, 10, 10),
      poleMat: new THREE.MeshStandardMaterial({ color: '#272d2f', metalness: 0.55, roughness: 0.45 })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.poleGeo.dispose();
      shared.bulbGeo.dispose();
      shared.poleMat.dispose();
    };
  }, [shared]);

  return (
    <group>
      {positions.map(([x, y, z], index) => (
        <group key={index} position={[x, y, z]}>
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[3.2, 0.22]} position={[0, 3.2, 0]} />
            <mesh
              position={[0, 3.2, 0]}
              geometry={shared.poleGeo}
              material={shared.poleMat}
              castShadow
            />
          </RigidBody>
          <mesh position={[0, 6.6, 0]} geometry={shared.bulbGeo}>
            <meshStandardMaterial
              color="#fff3cf"
              emissive="#ffd080"
              emissiveIntensity={lampIntensity}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function PromenadeBenchRow({
  benches
}: {
  benches: Array<{ pos: [number, number, number]; rotY: number }>;
}) {
  const shared = useMemo(
    () => ({
      seatGeo: new THREE.BoxGeometry(2.2, 0.14, 0.62),
      backGeo: new THREE.BoxGeometry(2.2, 0.48, 0.1),
      legGeo: new THREE.BoxGeometry(0.24, 0.42, 0.56),
      woodMat: new THREE.MeshStandardMaterial({ color: '#8b5a3c', roughness: 0.78 }),
      stoneMat: new THREE.MeshStandardMaterial({ color: '#a85f44', roughness: 0.85 })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.seatGeo.dispose();
      shared.backGeo.dispose();
      shared.legGeo.dispose();
      shared.woodMat.dispose();
      shared.stoneMat.dispose();
    };
  }, [shared]);

  return (
    <group>
      {benches.map((b, idx) => (
        <group key={idx} position={b.pos} rotation={[0, b.rotY, 0]}>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[1.1, 0.45, 0.35]} position={[0, 0.45, 0]} />
            <mesh position={[0, 0.45, 0]} geometry={shared.seatGeo} material={shared.woodMat} castShadow />
            <mesh position={[0, 0.74, -0.26]} geometry={shared.backGeo} material={shared.woodMat} castShadow />
            <mesh position={[-0.85, 0.21, 0]} geometry={shared.legGeo} material={shared.stoneMat} castShadow />
            <mesh position={[0.85, 0.21, 0]} geometry={shared.legGeo} material={shared.stoneMat} castShadow />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}

export function KartavyaCurbBorders() {
  const segments: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [
    { pos: [-12.15, 0.09, 25], size: [0.35, 0.18, 60] },
    { pos: [12.15, 0.09, 25], size: [0.35, 0.18, 60] },
    { pos: [-12.15, 0.09, 107], size: [0.35, 0.18, 64] },
    { pos: [12.15, 0.09, 107], size: [0.35, 0.18, 64] }
  ];

  return (
    <group>
      {segments.map((seg, idx) => (
        <mesh key={idx} position={seg.pos} receiveShadow>
          <boxGeometry args={seg.size} />
          <meshStandardMaterial color="#b8987a" roughness={0.86} />
        </mesh>
      ))}
    </group>
  );
}

function KioskUnit({ kiosk, glow }: { kiosk: KioskSpec; glow: number }) {
  const signTex = useMemo(
    () => getMarketSignTexture(kiosk.title, kiosk.subtitle, kiosk.signBg),
    [kiosk.title, kiosk.subtitle, kiosk.signBg]
  );

  return (
    <group position={kiosk.pos} rotation={[0, kiosk.rotY, 0]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 2.9, 2.4]} />
          <meshStandardMaterial color="#e7dfd5" roughness={0.82} />
        </mesh>
      </RigidBody>
      <mesh position={[0, 3.05, 0.35]} rotation={[0.18, 0, 0]} castShadow>
        <boxGeometry args={[3.8, 0.18, 1.9]} />
        <meshStandardMaterial color={kiosk.awningColor} roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.45, 1.24]}>
        <planeGeometry args={[2.5, 1.1]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={glow}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 2.55, 1.24]}>
        <planeGeometry args={[2.8, 0.72]} />
        <meshStandardMaterial
          map={signTex ?? undefined}
          color="#ffffff"
          emissive="#fef08a"
          emissiveIntensity={glow * 0.35}
        />
      </mesh>
    </group>
  );
}

export function PromenadeKioskRow({
  kiosks,
  glow
}: {
  kiosks: KioskSpec[];
  glow: number;
}) {
  return (
    <group>
      {kiosks.map((kiosk) => (
        <KioskUnit key={kiosk.id} kiosk={kiosk} glow={glow} />
      ))}
    </group>
  );
}

/**
 * Shared-geometry DTC bus stop shelters positioned along key Delhi NCR transit corridors.
 */
export function BusStopShelterRow({
  stops,
  glow
}: {
  stops: BusStopSpec[];
  glow: number;
}) {
  const shared = useMemo(
    () => ({
      roofGeo: new THREE.BoxGeometry(4.4, 0.14, 1.8),
      postGeo: new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8),
      backGeo: new THREE.BoxGeometry(4.1, 1.6, 0.08),
      benchGeo: new THREE.BoxGeometry(3.2, 0.12, 0.48),
      signGeo: new THREE.BoxGeometry(1.6, 0.36, 0.1),
      metalMat: new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.65, roughness: 0.35 }),
      roofMat: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }),
      glassMat: new THREE.MeshStandardMaterial({
        color: '#93c5fd',
        roughness: 0.2,
        transparent: true,
        opacity: 0.5
      }),
      benchMat: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.5 })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.roofGeo.dispose();
      shared.postGeo.dispose();
      shared.backGeo.dispose();
      shared.benchGeo.dispose();
      shared.signGeo.dispose();
      shared.metalMat.dispose();
      shared.roofMat.dispose();
      shared.glassMat.dispose();
      shared.benchMat.dispose();
    };
  }, [shared]);

  return (
    <group>
      {stops.map((stop) => (
        <group key={stop.id} position={stop.pos} rotation={[0, stop.rotY, 0]}>
          <RigidBody type="fixed" colliders="cuboid">
            <mesh position={[0, 1.25, -0.75]} geometry={shared.backGeo} material={shared.glassMat} />
          </RigidBody>
          <mesh position={[0, 2.58, 0]} geometry={shared.roofGeo} material={shared.roofMat} castShadow />
          {[-1.95, 1.95].map((px) => (
            <mesh
              key={px}
              position={[px, 1.25, -0.72]}
              geometry={shared.postGeo}
              material={shared.metalMat}
              castShadow
            />
          ))}
          <mesh position={[0, 0.48, -0.35]} geometry={shared.benchGeo} material={shared.benchMat} />
          <mesh position={[0, 2.86, 0.1]}>
            <boxGeometry args={[1.6, 0.36, 0.1]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={0.45 + glow * 0.7}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const ZEBRA_OFFSETS = [-9, -6, -3, 0, 3, 6, 9];

/**
 * Renders all Kartavya Path centerline dashes and zebra crossing stripes in 2 InstancedMesh draw calls.
 */
export function InstancedRoadMarkings({
  zebraCrossings
}: {
  zebraCrossings: ZebraCrossingSpec[];
}) {
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const zebraRef = useRef<THREE.InstancedMesh>(null);

  const dashPositions = useMemo(() => {
    const pts: number[] = [];
    for (let idx = 0; idx < 42; idx++) {
      const z = -270 + idx * 10;
      if ((z > -150 && z < -44) || (z > -24 && z < -6) || (z > 56 && z < 74)) continue;
      pts.push(z);
    }
    return pts;
  }, []);

  const zebraCount = zebraCrossings.length * ZEBRA_OFFSETS.length;

  const shared = useMemo(
    () => ({
      dashGeo: new THREE.PlaneGeometry(0.35, 4.5),
      dashMat: new THREE.MeshStandardMaterial({ color: '#e8d8b0', roughness: 0.75 }),
      zebraGeo: new THREE.PlaneGeometry(1.3, 3.4),
      zebraMat: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78 })
    }),
    []
  );

  useEffect(() => {
    return () => {
      shared.dashGeo.dispose();
      shared.dashMat.dispose();
      shared.zebraGeo.dispose();
      shared.zebraMat.dispose();
    };
  }, [shared]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (dashRef.current) {
      dashPositions.forEach((z, i) => {
        dummy.position.set(0, 0.03, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        dashRef.current!.setMatrixAt(i, dummy.matrix);
      });
      dashRef.current.instanceMatrix.needsUpdate = true;
    }

    if (zebraRef.current) {
      let idx = 0;
      for (const zc of zebraCrossings) {
        const cosY = Math.cos(zc.rotY);
        const sinY = Math.sin(zc.rotY);
        for (const offset of ZEBRA_OFFSETS) {
          dummy.position.set(zc.pos[0] + offset * cosY, zc.pos[1], zc.pos[2] - offset * sinY);
          dummy.rotation.set(-Math.PI / 2, 0, zc.rotY);
          dummy.updateMatrix();
          zebraRef.current.setMatrixAt(idx++, dummy.matrix);
        }
      }
      zebraRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [dashPositions, zebraCrossings]);

  return (
    <group>
      <instancedMesh
        ref={dashRef}
        args={[shared.dashGeo, shared.dashMat, dashPositions.length]}
        receiveShadow
      />
      <instancedMesh
        ref={zebraRef}
        args={[shared.zebraGeo, shared.zebraMat, zebraCount]}
      />
    </group>
  );
}
