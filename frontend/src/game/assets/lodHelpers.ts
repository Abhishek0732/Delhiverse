import * as THREE from 'three';

export interface LodDistances {
  near: number;
  mid: number;
  far: number;
}

export interface InstancedTransform {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: THREE.ColorRepresentation;
}

const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _color = new THREE.Color();

export function scaleLodDistances(base: LodDistances, bias: number): LodDistances {
  const safeBias = Number.isFinite(bias) ? Math.max(0, bias) : 1;
  const near = base.near * safeBias;
  const mid = Math.max(near, base.mid * safeBias);
  const far = Math.max(mid, base.far * safeBias);
  return { near, mid, far };
}

export function selectLodTier(distanceM: number, thresholds: LodDistances): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(distanceM)) return 3;
  if (distanceM < thresholds.near) return 0;
  if (distanceM < thresholds.mid) return 1;
  if (distanceM < thresholds.far) return 2;
  return 3;
}

function disposeMaterialAndNonSharedTextures(
  material: THREE.Material,
  disposedMaterials: Set<THREE.Material>,
  disposedTextures: Set<THREE.Texture>
): void {
  if (material.userData?.shared === true || disposedMaterials.has(material)) {
    return;
  }

  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) {
      if (value.userData?.shared !== true && !disposedTextures.has(value)) {
        value.dispose();
        disposedTextures.add(value);
      }
    }
  }

  material.dispose();
  disposedMaterials.add(material);
}

export function disposeObject3DResources(root: THREE.Object3D): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();
  const disposedSkeletons = new Set<THREE.Skeleton>();

  root.traverse((obj) => {
    const renderable = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
      dispose?: () => void;
    };

    const isRenderable =
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points ||
      renderable.geometry !== undefined ||
      renderable.material !== undefined;

    if (!isRenderable) return;

    if (
      renderable.geometry &&
      renderable.geometry.userData?.shared !== true &&
      !disposedGeometries.has(renderable.geometry)
    ) {
      renderable.geometry.dispose();
      disposedGeometries.add(renderable.geometry);
    }

    if (renderable.material) {
      if (Array.isArray(renderable.material)) {
        for (const mat of renderable.material) {
          if (mat) {
            disposeMaterialAndNonSharedTextures(mat, disposedMaterials, disposedTextures);
          }
        }
      } else {
        disposeMaterialAndNonSharedTextures(
          renderable.material,
          disposedMaterials,
          disposedTextures
        );
      }
    }

    if (
      obj instanceof THREE.SkinnedMesh &&
      obj.skeleton &&
      !disposedSkeletons.has(obj.skeleton)
    ) {
      obj.skeleton.dispose();
      disposedSkeletons.add(obj.skeleton);
    }

    if (obj instanceof THREE.InstancedMesh && typeof obj.dispose === 'function') {
      obj.dispose();
    }
  });
}

export function populateInstancedMatrices(
  mesh: THREE.InstancedMesh,
  transforms: ReadonlyArray<InstancedTransform>
): void {
  const capacity = mesh.instanceMatrix.count;
  const count = Math.min(transforms.length, capacity);
  let hasColors = false;

  for (let i = 0; i < count; i++) {
    const t = transforms[i];
    _pos.set(t.position[0], t.position[1], t.position[2]);

    if (t.rotation) {
      _euler.set(t.rotation[0], t.rotation[1], t.rotation[2]);
      _quat.setFromEuler(_euler);
    } else {
      _quat.identity();
    }

    if (t.scale) {
      _scale.set(t.scale[0], t.scale[1], t.scale[2]);
    } else {
      _scale.set(1, 1, 1);
    }

    _matrix.compose(_pos, _quat, _scale);
    mesh.setMatrixAt(i, _matrix);

    if (t.color !== undefined) {
      _color.set(t.color);
      mesh.setColorAt(i, _color);
      hasColors = true;
    }
  }

  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;

  if (hasColors && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }

  if (mesh.geometry) {
    mesh.computeBoundingSphere();
  }
}
