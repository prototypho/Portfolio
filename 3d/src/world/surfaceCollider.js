import * as THREE from 'three';

/**
 * Distancia al cuadrado desde un punto 2D (px, pz) a un segmento (ax, az)-(bx, bz).
 */
function distSqPointToSegment2D(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-10) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Rasteriza los triángulos reales del modelo 3D de la placa madre en un mapa de alturas
 * de alta resolución para consultar colisiones de relieve y altura de pisada en O(1).
 */
export function buildSurfaceCollider(model, box, cellSize = 0.14) {
  model.updateMatrixWorld(true);

  const minX = box.min.x;
  const maxX = box.max.x;
  const minZ = box.min.z;
  const maxZ = box.max.z;

  const cols = Math.max(2, Math.ceil((maxX - minX) / cellSize) + 1);
  const rows = Math.max(2, Math.ceil((maxZ - minZ) / cellSize) + 1);
  const heights = new Float32Array(cols * rows).fill(-Infinity);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const wallThresholdSq = (cellSize * 0.65) ** 2;

  model.traverse((child) => {
    if (!child.isMesh || !child.geometry?.attributes?.position) return;

    const pos = child.geometry.attributes.position;
    const idx = child.geometry.index;
    const mat = child.matrixWorld;
    const triCount = idx ? idx.count / 3 : pos.count / 3;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pos, i0).applyMatrix4(mat);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(mat);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(mat);

      const tMinX = Math.max(0, Math.floor((Math.min(vA.x, vB.x, vC.x) - minX) / cellSize));
      const tMaxX = Math.min(cols - 1, Math.ceil((Math.max(vA.x, vB.x, vC.x) - minX) / cellSize));
      const tMinZ = Math.max(0, Math.floor((Math.min(vA.z, vB.z, vC.z) - minZ) / cellSize));
      const tMaxZ = Math.min(rows - 1, Math.ceil((Math.max(vA.z, vB.z, vC.z) - minZ) / cellSize));

      const denom = (vB.z - vC.z) * (vA.x - vC.x) + (vC.x - vB.x) * (vA.z - vC.z);

      if (Math.abs(denom) < 1e-7) {
        // Pared vertical fina: registrar su altura máxima sobre las celdas que toca
        const topY = Math.max(vA.y, vB.y, vC.y);
        for (let rz = tMinZ; rz <= tMaxZ; rz++) {
          const pz = minZ + rz * cellSize;
          for (let cx = tMinX; cx <= tMaxX; cx++) {
            const px = minX + cx * cellSize;
            if (
              distSqPointToSegment2D(px, pz, vA.x, vA.z, vB.x, vB.z) <= wallThresholdSq ||
              distSqPointToSegment2D(px, pz, vB.x, vB.z, vC.x, vC.z) <= wallThresholdSq ||
              distSqPointToSegment2D(px, pz, vC.x, vC.z, vA.x, vA.z) <= wallThresholdSq
            ) {
              const cellIdx = rz * cols + cx;
              if (topY > heights[cellIdx]) heights[cellIdx] = topY;
            }
          }
        }
        continue;
      }

      // Superficie horizontal o inclinada: interpolación baricéntrica exacta
      for (let rz = tMinZ; rz <= tMaxZ; rz++) {
        const pz = minZ + rz * cellSize;
        for (let cx = tMinX; cx <= tMaxX; cx++) {
          const px = minX + cx * cellSize;
          const w1 = ((vB.z - vC.z) * (px - vC.x) + (vC.x - vB.x) * (pz - vC.z)) / denom;
          const w2 = ((vC.z - vA.z) * (px - vC.x) + (vA.x - vC.x) * (pz - vC.z)) / denom;
          const w3 = 1 - w1 - w2;

          if (w1 >= -0.025 && w2 >= -0.025 && w3 >= -0.025) {
            const py = w1 * vA.y + w2 * vB.y + w3 * vC.y;
            const cellIdx = rz * cols + cx;
            if (py > heights[cellIdx]) heights[cellIdx] = py;
          }
        }
      }
    }
  });

  function getHeightAt(x, z) {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return -Infinity;
    const cx = Math.round((x - minX) / cellSize);
    const rz = Math.round((z - minZ) / cellSize);
    if (cx < 0 || cx >= cols || rz < 0 || rz >= rows) return -Infinity;
    return heights[rz * cols + cx];
  }

  /**
   * Evalúa los 5 puntos de apoyo bajo los pies del personaje.
   * Devuelve si hay placa debajo (`hasSurface`) y la altura máxima bajo la pisada (`surfaceY`).
   */
  function sampleFootprint(x, z, radius = 0.17) {
    const hCenter = getHeightAt(x, z);
    const h1 = getHeightAt(x - radius, z - radius);
    const h2 = getHeightAt(x + radius, z - radius);
    const h3 = getHeightAt(x - radius, z + radius);
    const h4 = getHeightAt(x + radius, z + radius);

    // Exigimos que todos los puntos de apoyo estén dentro de la superficie real para no caer
    const hasSurface =
      Number.isFinite(hCenter) &&
      Number.isFinite(h1) &&
      Number.isFinite(h2) &&
      Number.isFinite(h3) &&
      Number.isFinite(h4);

    if (!hasSurface) {
      return { hasSurface: false, surfaceY: 0 };
    }

    return {
      hasSurface: true,
      surfaceY: Math.max(hCenter, h1, h2, h3, h4),
    };
  }

  return {
    getHeightAt,
    sampleFootprint,
  };
}
