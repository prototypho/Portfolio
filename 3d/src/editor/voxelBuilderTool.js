import * as THREE from 'three';

export const VOXEL_PALETTE = [
  { name: 'Verde PCB', hex: '#00ff88' },
  { name: 'Cian Neón', hex: '#22d3ee' },
  { name: 'Azul', hex: '#3b82f6' },
  { name: 'Violeta', hex: '#a855f7' },
  { name: 'Rojo / Coral', hex: '#f43f5e' },
  { name: 'Naranja', hex: '#ff6600' },
  { name: 'Oro / Amarillo', hex: '#facc15' },
  { name: 'Pasto', hex: '#48bb78' },
  { name: 'Piedra', hex: '#64748b' },
  { name: 'Cobre / Tierra', hex: '#b45309' },
  { name: 'Blanco', hex: '#f8fafc' },
  { name: 'Carbón', hex: '#1e293b' },
];

function round4(n) {
  return Number(n.toFixed(4));
}

function snapHorizontal(value, step) {
  return round4(Math.floor(value / step) * step + step * 0.5);
}

/**
 * Herramienta interactiva de construcción de bloques estilo Minecraft / Voxel
 * (EXCLUSIVA PARA DEV). Gestiona el cubo ghost semitransparente, el snap a cuadrícula
 * mediante `Raycaster` + normal de cara y la colocación/eliminación con el ratón.
 */
export function createVoxelBuilderTool({
  scene,
  camera,
  domElement,
  voxelSystem,
  boardState,
  layoutGroup,
  onBlocksChanged,
}) {
  if (!import.meta.env.DEV) return null;

  let active = false;
  let gridSize = 1.0;
  let selectedColor = '#00ff88';
  let selectedType = 'matte';
  let shiftHeld = false;

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const lastClientPos = { x: null, y: null };
  const worldNormal = new THREE.Vector3();

  // Cubo Ghost (relleno semitransparente + bordes wireframe)
  const ghostGroup = new THREE.Group();
  ghostGroup.name = 'DevVoxelGhostPreview';
  ghostGroup.visible = false;

  const ghostFillMat = new THREE.MeshBasicMaterial({
    color: selectedColor,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const ghostFillMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostFillMat);
  ghostFillMesh.renderOrder = 10;

  const ghostEdgesMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
  });
  const ghostEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)),
    ghostEdgesMat
  );
  ghostEdges.renderOrder = 11;

  ghostGroup.add(ghostFillMesh, ghostEdges);
  scene.add(ghostGroup);

  // Estado del cálculo actual bajo el cursor
  let currentPlacement = null; // { x, y, z, size }
  let currentHoveredBlock = null; // bloque existente apuntado

  function getRaycastTargets() {
    const targets = [...voxelSystem.getActiveMeshes()];
    if (boardState?.boardRoot) {
      targets.push(boardState.boardRoot);
    }
    if (layoutGroup) {
      targets.push(layoutGroup);
    }
    return targets;
  }

  function updateGhostAppearance(isErasePreview) {
    if (isErasePreview && currentHoveredBlock) {
      ghostFillMat.color.setHex(0xef4444);
      ghostFillMat.opacity = 0.42;
      ghostEdgesMat.color.setHex(0xfca5a5);
      ghostGroup.position.set(
        currentHoveredBlock.x,
        currentHoveredBlock.y,
        currentHoveredBlock.z
      );
      ghostGroup.scale.setScalar(currentHoveredBlock.size * 1.02);
      ghostGroup.visible = true;
      return;
    }

    if (currentPlacement) {
      ghostFillMat.color.set(selectedColor);
      ghostFillMat.opacity = 0.36;
      ghostEdgesMat.color.setHex(0xffffff);
      ghostGroup.position.set(
        currentPlacement.x,
        currentPlacement.y,
        currentPlacement.z
      );
      ghostGroup.scale.setScalar(currentPlacement.size);
      ghostGroup.visible = true;
      return;
    }

    ghostGroup.visible = false;
  }

  /**
   * Lanza un rayo desde las coordenadas del cursor y calcula la celda exacta
   * donde colocar el próximo bloque (o qué bloque existente eliminar).
   */
  function updateHoverFromClientCoords(clientX, clientY) {
    if (!active) {
      ghostGroup.visible = false;
      currentPlacement = null;
      currentHoveredBlock = null;
      return;
    }

    const rect = domElement.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      ghostGroup.visible = false;
      currentPlacement = null;
      currentHoveredBlock = null;
      return;
    }

    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(getRaycastTargets(), true);

    currentPlacement = null;
    currentHoveredBlock = null;

    if (hits.length === 0) {
      ghostGroup.visible = false;
      return;
    }

    const hit = hits[0];
    const step = gridSize;
    const baseY = Number.isFinite(boardState?.centerSurfaceY)
      ? boardState.centerSurfaceY
      : 0.67;

    if (hit.face) {
      worldNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    } else {
      worldNormal.set(0, 1, 0);
    }

    // Caso A: El rayo impactó contra un bloque existente de `InstancedMesh`
    if (hit.object.userData?.isVoxelInstancedMesh && hit.instanceId !== undefined) {
      const hitBlock = voxelSystem.getBlockByInstance(
        hit.object.userData.voxelType,
        hit.instanceId
      );

      if (hitBlock) {
        currentHoveredBlock = hitBlock;

        // Normal ortogonal exacta (±1 en un único eje)
        const nxAxis = Math.abs(worldNormal.x);
        const nyAxis = Math.abs(worldNormal.y);
        const nzAxis = Math.abs(worldNormal.z);

        let ax = 0;
        let ay = 0;
        let az = 0;
        if (nxAxis >= nyAxis && nxAxis >= nzAxis) {
          ax = Math.sign(worldNormal.x) || 1;
        } else if (nyAxis >= nxAxis && nyAxis >= nzAxis) {
          ay = Math.sign(worldNormal.y) || 1;
        } else {
          az = Math.sign(worldNormal.z) || 1;
        }

        if (Math.abs(hitBlock.size - step) < 0.001) {
          // Misma escala de cuadrícula: encaje perfecto cara con cara
          currentPlacement = {
            x: round4(hitBlock.x + ax * step),
            y: round4(hitBlock.y + ay * step),
            z: round4(hitBlock.z + az * step),
            size: step,
          };
        } else {
          // Escalas mixtas (ej. bloque de 0.5 sobre bloque de 1.0)
          const centerOffset = (hitBlock.size + step) * 0.5;
          const px = hit.point.x + ax * 0.01;
          const py = hit.point.y + ay * 0.01;
          const pz = hit.point.z + az * 0.01;

          const tx = ax !== 0 ? round4(hitBlock.x + ax * centerOffset) : snapHorizontal(px, step);
          const tz = az !== 0 ? round4(hitBlock.z + az * centerOffset) : snapHorizontal(pz, step);
          const iy = Math.floor((py - baseY + 0.04) / step);
          const ty =
            ay !== 0
              ? round4(hitBlock.y + ay * centerOffset)
              : round4(baseY + iy * step + step * 0.5);

          currentPlacement = { x: tx, y: ty, z: tz, size: step };
        }
      }
    } else {
      // Caso B: El rayo impactó sobre la placa madre o una plataforma
      const p = hit.point;
      const nudgedX = p.x + worldNormal.x * 0.02;
      const nudgedY = p.y + worldNormal.y * 0.02;
      const nudgedZ = p.z + worldNormal.z * 0.02;

      const sx = snapHorizontal(nudgedX, step);
      const sz = snapHorizontal(nudgedZ, step);
      const iy = Math.max(0, Math.floor((nudgedY - baseY + 0.08) / step));
      const sy = round4(baseY + iy * step + step * 0.5);

      currentPlacement = {
        x: sx,
        y: sy,
        z: sz,
        size: step,
      };
    }

    updateGhostAppearance(shiftHeld && Boolean(currentHoveredBlock));
  }

  function refreshCurrentHover() {
    if (lastClientPos.x !== null && lastClientPos.y !== null) {
      updateHoverFromClientCoords(lastClientPos.x, lastClientPos.y);
    }
  }

  // Eventos de ratón y teclado exclusivos cuando la pestaña "Bloques" está activa
  let downX = 0;
  let downY = 0;

  domElement.addEventListener('pointermove', (event) => {
    lastClientPos.x = event.clientX;
    lastClientPos.y = event.clientY;
    shiftHeld = event.shiftKey;
    if (!active) return;
    updateHoverFromClientCoords(event.clientX, event.clientY);
  });

  domElement.addEventListener('pointerdown', (event) => {
    if (!active) return;
    downX = event.clientX;
    downY = event.clientY;
    shiftHeld = event.shiftKey;
  });

  domElement.addEventListener('pointerup', (event) => {
    if (!active) return;
    shiftHeld = event.shiftKey;

    // Si el usuario arrastró el ratón para orbitar/desplazar la cámara, no poner ni borrar bloques
    const dragDist = Math.hypot(event.clientX - downX, event.clientY - downY);
    if (dragDist > 5) return;

    updateHoverFromClientCoords(event.clientX, event.clientY);

    const isRightClick = event.button === 2;
    const isShiftLeftClick = event.button === 0 && event.shiftKey;

    if (isRightClick || isShiftLeftClick) {
      if (currentHoveredBlock) {
        voxelSystem.removeBlockByKey(currentHoveredBlock.key);
        if (onBlocksChanged) onBlocksChanged('removed');
        refreshCurrentHover();
      }
      return;
    }

    if (event.button === 0 && currentPlacement) {
      voxelSystem.addBlock({
        x: currentPlacement.x,
        y: currentPlacement.y,
        z: currentPlacement.z,
        size: currentPlacement.size,
        color: selectedColor,
        type: selectedType,
      });
      if (onBlocksChanged) onBlocksChanged('added');
      refreshCurrentHover();
    }
  });

  // Evitar menú contextual del navegador al borrar bloques con clic derecho
  domElement.addEventListener('contextmenu', (event) => {
    if (!active) return;
    event.preventDefault();
  });

  window.addEventListener('keydown', (event) => {
    if (!active) return;
    if (event.key === 'Shift') {
      shiftHeld = true;
      updateGhostAppearance(Boolean(currentHoveredBlock));
    }
  });

  window.addEventListener('keyup', (event) => {
    if (!active) return;
    if (event.key === 'Shift') {
      shiftHeld = false;
      updateGhostAppearance(false);
    }
  });

  function setActive(nextActive) {
    active = Boolean(nextActive);
    if (!active) {
      ghostGroup.visible = false;
      currentPlacement = null;
      currentHoveredBlock = null;
    } else {
      refreshCurrentHover();
    }
  }

  function setGridSize(nextSize) {
    const num = Number(nextSize);
    if (num > 0) {
      gridSize = num;
      refreshCurrentHover();
    }
  }

  function setColor(hex) {
    if (typeof hex === 'string' && hex.startsWith('#')) {
      selectedColor = hex;
      updateGhostAppearance(shiftHeld && Boolean(currentHoveredBlock));
    }
  }

  function setMaterialType(type) {
    selectedType = type;
  }

  return {
    get isActive() {
      return active;
    },
    get gridSize() {
      return gridSize;
    },
    get selectedColor() {
      return selectedColor;
    },
    get selectedType() {
      return selectedType;
    },
    setActive,
    setGridSize,
    setColor,
    setMaterialType,
  };
}
