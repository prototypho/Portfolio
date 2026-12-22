import * as THREE from 'three';

const INITIAL_CAPACITY = 1024;
const BUCKET_SIZE = 2.0; // Tamaño de celda 2D (XZ) para consultas de colisión en O(1)

export const VOXEL_TYPES = ['matte', 'metallic', 'neon'];

function round4(n) {
  return Number(n.toFixed(4));
}

/**
 * Clave única cuantizada a pasos de 0.05u (exacta para cuadrículas de 0.5 y 1.0).
 */
export function makeBlockKey(x, y, z) {
  return `${Math.round(x * 20)}_${Math.round(y * 20)}_${Math.round(z * 20)}`;
}

function makeBucketKey(bx, bz) {
  return `${bx}_${bz}`;
}

/**
 * Crea los materiales base para cada tipo de bloque (`matte`, `metallic`, `neon`).
 * Todos usan `color: 0xffffff` para multiplicarse por `instanceColor`.
 */
function createVoxelMaterials() {
  const matte = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });

  const metallic = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.86,
  });

  const neon = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.1,
  });

  // Hacer que cada instancia `neon` emita luz de su propio `instanceColor` en 1 solo draw call
  neon.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 1.35;'
    );
  };
  neon.customProgramCacheKey = () => 'voxel-instanced-neon';

  return { matte, metallic, neon };
}

/**
 * Sistema modular de bloques tipo Voxel / Minecraft basado en `THREE.InstancedMesh`.
 * Renderiza miles de bloques en hasta 3 draw calls (mate, metálico, neón) y mantiene
 * un índice espacial 2D por columnas para resolver colisiones laterales, suelo y techo en O(1).
 */
export function createVoxelSystem({ scene }) {
  const voxelGroup = new THREE.Group();
  voxelGroup.name = 'VoxelBlocksSystem';
  scene.add(voxelGroup);

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const materials = createVoxelMaterials();

  /** @type {Map<string, { key: string, x: number, y: number, z: number, size: number, color: string, type: string }>} */
  const blocksByKey = new Map();

  /** @type {Map<string, Set<object>>} */
  const columnsByXZ = new Map();

  // Estructuras por tipo de material para InstancedMesh
  const pools = {};
  const tempMatrix = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();
  const tempColor = new THREE.Color();

  function createInstancedPool(type, capacity) {
    const mesh = new THREE.InstancedMesh(unitBoxGeo, materials[type], capacity);
    mesh.name = `VoxelInstanced_${type}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    mesh.userData.isVoxelInstancedMesh = true;
    mesh.userData.voxelType = type;

    // Inicializar buffer de instanceColor
    tempColor.setHex(0xffffff);
    for (let i = 0; i < capacity; i++) {
      mesh.setColorAt(i, tempColor);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }

    voxelGroup.add(mesh);
    return {
      type,
      capacity,
      mesh,
      items: [], // Array paralelo: instanceId -> blockObj
    };
  }

  for (const type of VOXEL_TYPES) {
    pools[type] = createInstancedPool(type, INITIAL_CAPACITY);
  }

  function registerInSpatialBuckets(block) {
    const half = block.size * 0.5;
    const minBx = Math.floor((block.x - half) / BUCKET_SIZE);
    const maxBx = Math.floor((block.x + half) / BUCKET_SIZE);
    const minBz = Math.floor((block.z - half) / BUCKET_SIZE);
    const maxBz = Math.floor((block.z + half) / BUCKET_SIZE);

    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const bKey = makeBucketKey(bx, bz);
        let set = columnsByXZ.get(bKey);
        if (!set) {
          set = new Set();
          columnsByXZ.set(bKey, set);
        }
        set.add(block);
      }
    }
  }

  function unregisterFromSpatialBuckets(block) {
    const half = block.size * 0.5;
    const minBx = Math.floor((block.x - half) / BUCKET_SIZE);
    const maxBx = Math.floor((block.x + half) / BUCKET_SIZE);
    const minBz = Math.floor((block.z - half) / BUCKET_SIZE);
    const maxBz = Math.floor((block.z + half) / BUCKET_SIZE);

    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const bKey = makeBucketKey(bx, bz);
        const set = columnsByXZ.get(bKey);
        if (set) {
          set.delete(block);
          if (set.size === 0) {
            columnsByXZ.delete(bKey);
          }
        }
      }
    }
  }

  /**
   * Reconstruye los buffers `instanceMatrix` e `instanceColor` del pool indicado
   * y actualiza su `boundingSphere` para que `THREE.Raycaster` funcione en todo el mapa.
   */
  function syncPool(type) {
    let pool = pools[type];
    if (!pool) return;

    const needed = pool.items.length;
    if (needed > pool.capacity) {
      let nextCap = pool.capacity;
      while (nextCap < needed) nextCap *= 2;
      const oldItems = pool.items;
      voxelGroup.remove(pool.mesh);
      pool.mesh.dispose();
      pools[type] = createInstancedPool(type, nextCap);
      pools[type].items = oldItems;
      pool = pools[type];
    }

    const { mesh, items } = pool;
    mesh.count = needed;
    mesh.visible = needed > 0;

    for (let i = 0; i < needed; i++) {
      const b = items[i];
      b.instanceId = i;
      tempPos.set(b.x, b.y, b.z);
      tempScale.setScalar(b.size);
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      mesh.setMatrixAt(i, tempMatrix);

      tempColor.set(b.color);
      mesh.setColorAt(i, tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }

    if (needed > 0) {
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    }
  }

  function syncAllPools() {
    for (const type of VOXEL_TYPES) {
      syncPool(type);
    }
  }

  /**
   * Agrega o reemplaza un bloque en `(x, y, z)`.
   */
  function addBlock({ x, y, z, size = 1, color = '#00ff88', type = 'matte' }, { deferSync = false } = {}) {
    const validType = VOXEL_TYPES.includes(type) ? type : 'matte';
    const validSize = Number(size) > 0 ? round4(Number(size)) : 1;
    const rx = round4(Number(x) || 0);
    const ry = round4(Number(y) || 0);
    const rz = round4(Number(z) || 0);
    const key = makeBlockKey(rx, ry, rz);

    const prevType = blocksByKey.get(key)?.type;
    if (blocksByKey.has(key)) {
      removeBlockByKey(key, { deferSync: true });
    }

    const block = {
      key,
      x: rx,
      y: ry,
      z: rz,
      size: validSize,
      color: typeof color === 'string' && color.startsWith('#') ? color : '#00ff88',
      type: validType,
      instanceId: -1,
    };

    blocksByKey.set(key, block);
    pools[validType].items.push(block);
    registerInSpatialBuckets(block);

    if (!deferSync) {
      if (prevType && prevType !== validType) {
        syncPool(prevType);
      }
      syncPool(validType);
    }

    return block;
  }

  function removeBlockByKey(key, { deferSync = false } = {}) {
    const block = blocksByKey.get(key);
    if (!block) return false;

    blocksByKey.delete(key);
    unregisterFromSpatialBuckets(block);

    const poolItems = pools[block.type].items;
    const idx = poolItems.indexOf(block);
    if (idx !== -1) {
      // Swap-and-pop O(1)
      const last = poolItems.pop();
      if (idx < poolItems.length) {
        poolItems[idx] = last;
      }
    }

    if (!deferSync) {
      syncPool(block.type);
    }
    return true;
  }

  function removeBlockAt(x, y, z) {
    return removeBlockByKey(makeBlockKey(x, y, z));
  }

  function getBlockByInstance(type, instanceId) {
    const pool = pools[type];
    if (!pool || instanceId < 0 || instanceId >= pool.items.length) return null;
    return pool.items[instanceId] || null;
  }

  function clearAllBlocks() {
    blocksByKey.clear();
    columnsByXZ.clear();
    for (const type of VOXEL_TYPES) {
      pools[type].items.length = 0;
      syncPool(type);
    }
  }

  /**
   * Carga un array de bloques desde `public/scene-layout.json`.
   */
  function loadBlocks(blocksArray = []) {
    clearAllBlocks();
    if (!Array.isArray(blocksArray) || blocksArray.length === 0) return 0;

    for (const item of blocksArray) {
      if (!item || typeof item.x !== 'number' || typeof item.y !== 'number' || typeof item.z !== 'number') {
        continue;
      }
      addBlock(
        {
          x: item.x,
          y: item.y,
          z: item.z,
          size: item.size ?? 1,
          color: item.color || '#00ff88',
          type: item.type || 'matte',
        },
        { deferSync: true }
      );
    }

    syncAllPools();
    return blocksByKey.size;
  }

  /**
   * Serializa todos los bloques al formato liviano de `scene-layout.json`.
   */
  function serializeBlocks() {
    const list = [];
    for (const b of blocksByKey.values()) {
      const entry = {
        x: b.x,
        y: b.y,
        z: b.z,
        color: b.color,
        type: b.type,
      };
      if (b.size !== 1) {
        entry.size = b.size;
      }
      list.push(entry);
    }
    return list;
  }

  /**
   * Devuelve todos los bloques cercanos al rectángulo XZ `[x - radiusX, x + radiusX] x [z - radiusZ, z + radiusZ]`
   * en tiempo constante O(1) usando el hash espacial por columnas.
   */
  const queryBuffer = [];
  const querySeen = new Set();

  function queryBlocksNearXZ(x, z, radiusX = 0.8, radiusZ = 0.8) {
    queryBuffer.length = 0;
    if (blocksByKey.size === 0) return queryBuffer;

    querySeen.clear();
    const minBx = Math.floor((x - radiusX) / BUCKET_SIZE);
    const maxBx = Math.floor((x + radiusX) / BUCKET_SIZE);
    const minBz = Math.floor((z - radiusZ) / BUCKET_SIZE);
    const maxBz = Math.floor((z + radiusZ) / BUCKET_SIZE);

    for (let bx = minBx; bx <= maxBx; bx++) {
      for (let bz = minBz; bz <= maxBz; bz++) {
        const set = columnsByXZ.get(makeBucketKey(bx, bz));
        if (!set) continue;
        for (const b of set) {
          if (!querySeen.has(b)) {
            querySeen.add(b);
            queryBuffer.push(b);
          }
        }
      }
    }
    return queryBuffer;
  }

  function getActiveMeshes() {
    const meshes = [];
    for (const type of VOXEL_TYPES) {
      if (pools[type].mesh.count > 0) {
        meshes.push(pools[type].mesh);
      }
    }
    return meshes;
  }

  return {
    voxelGroup,
    get count() {
      return blocksByKey.size;
    },
    addBlock,
    removeBlockByKey,
    removeBlockAt,
    getBlockByInstance,
    clearAllBlocks,
    loadBlocks,
    serializeBlocks,
    queryBlocksNearXZ,
    getActiveMeshes,
    hasBlockAt: (x, y, z) => blocksByKey.has(makeBlockKey(x, y, z)),
  };
}
