import * as THREE from 'three';
import { loadGLBModel, loadingManager } from '../utils/modelLoader.js';
import {
  inferPanelIdFromModelOrId,
  resolveLayoutInteraction,
} from '../config/componentsData.js';
import { createProceduralPrefab } from './prefabs.js';

function round4(value) {
  return Number(value.toFixed(4));
}

function generateItemId(baseName) {
  const base = baseName
    .split('/')
    .pop()
    .replace(/\.glb$/i, '')
    .replace(/[^a-z0-9_-]/gi, '_');
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}_${suffix}`;
}

function formatReadableName(idOrPath = '') {
  return idOrPath
    .split('/')
    .pop()
    .replace(/\.glb$/i, '')
    .replace(/_[a-z0-9]{5}$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Normaliza la estructura `object.userData.infoPanel`:
 * `{ enabled: boolean, title: string, description: string, url: string, distance: number }`
 */
export function normalizeInfoPanelConfig(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const distNum = Number(raw.distance);
  return {
    enabled: Boolean(raw.enabled),
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    url: typeof raw.url === 'string' ? raw.url : '',
    distance: Number.isFinite(distNum) && distNum > 0 ? round4(distNum) : 3,
  };
}

/**
 * Determina si un objeto `infoPanel` contiene configuración útil que deba persistirse en JSON.
 */
function hasPersistedInfoPanelData(info) {
  if (!info || typeof info !== 'object') return false;
  return Boolean(
    info.enabled ||
      info.title?.trim() ||
      info.description?.trim() ||
      info.url?.trim()
  );
}

/**
 * Gestor de objetos 3D colocados en la escena (`public/scene-layout.json`).
 * Soporta modelos `.glb`, prefabs procedurales (`"type": "prefab"`), `userData.infoPanel`,
 * interacciones de catálogo y tema activo (`"theme"`).
 */
export function createSceneLayoutManager({
  scene,
  staticColliders = [],
  walkableColliders = [],
  onLayoutChange,
  onThemeLoaded,
  onBlocksLoaded,
} = {}) {
  const layoutGroup = new THREE.Group();
  layoutGroup.name = 'SceneLayoutObjects';
  scene.add(layoutGroup);

  const itemsById = new Map();

  function notifyLayoutChange() {
    if (!onLayoutChange) return;
    const linkedPanels = new Set();
    for (const entry of itemsById.values()) {
      if (entry.interactableTarget?.panelId) {
        linkedPanels.add(entry.interactableTarget.panelId);
      }
    }
    onLayoutChange(linkedPanels);
  }

  function refreshEntryInteractable(entry) {
    const resolved = resolveLayoutInteraction(entry);
    const prevHighlighted = entry.interactableTarget?.isHighlighted ?? false;

    if (resolved) {
      entry.interactableTarget = {
        ...resolved,
        isLayoutObject: true,
        mesh: entry.root,
        box: entry.colliderBox,
        isHighlighted: prevHighlighted,
      };
      return;
    }

    // Si es un prefab de luz interactiva (ej. Lámpara de Pie) y no se desactivó explícitamente
    if (entry.toggleLightFn && entry.interaction !== false) {
      entry.interactableTarget = {
        id: entry.id,
        panelId: null,
        type: 'toggle_light',
        name: entry.lightLabel || 'Lámpara',
        promptVerb: 'Encender / Apagar',
        dist: 4.0,
        color: 0xfacc15,
        highlightColor: 0xff6600,
        onToggle: entry.toggleLightFn,
        isLayoutObject: true,
        mesh: entry.root,
        box: entry.colliderBox,
        isHighlighted: prevHighlighted,
      };
      return;
    }

    entry.interactableTarget = null;
  }

  function registerEntryCollider(colliderBox, collisionMode) {
    if (collisionMode === 'walkable') {
      walkableColliders.push(colliderBox);
    } else if (collisionMode !== 'none') {
      staticColliders.push(colliderBox);
    }
  }

  function unregisterEntryCollider(colliderBox, collisionMode) {
    const targetList = collisionMode === 'walkable' ? walkableColliders : staticColliders;
    const idx = targetList.indexOf(colliderBox);
    if (idx !== -1) {
      targetList.splice(idx, 1);
    }
  }

  /**
   * Carga un objeto `.glb`, activa sombras, normaliza su pivote en la base central,
   * restaura `object.userData.infoPanel` si existe y lo registra en la escena.
   */
  async function addObject({
    id,
    model,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
    interaction,
    infoPanel,
  }) {
    const itemId = id || generateItemId(model);
    const { model: gltfScene } = await loadGLBModel(model);

    let meshCount = 0;
    const clonedMaterials = new Map();
    const cloneMatOnce = (mat) => {
      if (!mat) return mat;
      if (!clonedMaterials.has(mat)) {
        clonedMaterials.set(mat, mat.clone());
      }
      return clonedMaterials.get(mat);
    };

    gltfScene.traverse((child) => {
      if (child.isMesh) {
        meshCount++;
        child.castShadow = true;
        child.receiveShadow = true;
        child.userData.layoutItemId = itemId;
        child.material = Array.isArray(child.material)
          ? child.material.map(cloneMatOnce)
          : cloneMatOnce(child.material);
      }
    });

    if (meshCount === 0) {
      throw new Error(`El modelo "${model}" no contiene mallas 3D renderizables.`);
    }

    gltfScene.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(gltfScene);
    if (!rawBox.isEmpty()) {
      const rawCenter = rawBox.getCenter(new THREE.Vector3());
      gltfScene.position.x -= rawCenter.x;
      gltfScene.position.y -= rawBox.min.y;
      gltfScene.position.z -= rawCenter.z;
    }

    const root = new THREE.Group();
    root.name = `LayoutItem_${itemId}`;
    root.userData.layoutItemId = itemId;
    root.userData.modelPath = model;

    const normalizedInfoPanel = normalizeInfoPanelConfig(infoPanel);
    if (normalizedInfoPanel) {
      root.userData.infoPanel = normalizedInfoPanel;
    }

    root.add(gltfScene);

    root.position.set(position[0] ?? 0, position[1] ?? 0, position[2] ?? 0);
    root.rotation.set(rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0);
    root.scale.set(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1);
    root.updateMatrixWorld(true);

    layoutGroup.add(root);

    const colliderBox = new THREE.Box3().setFromObject(root);
    registerEntryCollider(colliderBox, 'solid');

    const entry = {
      id: itemId,
      displayName: formatReadableName(model) || itemId,
      itemType: 'glb',
      model,
      prefabId: null,
      collisionMode: 'solid',
      root,
      colliderBox,
      interaction,
      interactableTarget: null,
    };

    refreshEntryInteractable(entry);
    itemsById.set(itemId, entry);
    notifyLayoutChange();

    return entry;
  }

  /**
   * Crea e inserta un prefab procedural de Three.js (`"type": "prefab"`) sin usar archivos externos,
   * restaurando también `object.userData.infoPanel` si fue configurado.
   */
  function addPrefab({
    id,
    prefabId,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
    interaction,
    infoPanel,
  }) {
    const itemId = id || generateItemId(prefabId);
    const { object3D, definition } = createProceduralPrefab(prefabId);

    object3D.traverse((child) => {
      if (child.isMesh) {
        child.userData.layoutItemId = itemId;
      }
    });

    const root = new THREE.Group();
    root.name = `PrefabItem_${itemId}`;
    root.userData.layoutItemId = itemId;
    root.userData.prefabId = prefabId;

    const normalizedInfoPanel = normalizeInfoPanelConfig(infoPanel);
    if (normalizedInfoPanel) {
      root.userData.infoPanel = normalizedInfoPanel;
    }

    root.add(object3D);

    root.position.set(position[0] ?? 0, position[1] ?? 0, position[2] ?? 0);
    root.rotation.set(rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0);
    root.scale.set(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1);
    root.updateMatrixWorld(true);

    layoutGroup.add(root);

    const collisionMode = definition.collisionMode || 'solid';
    const colliderBox = new THREE.Box3().setFromObject(root);
    registerEntryCollider(colliderBox, collisionMode);

    const entry = {
      id: itemId,
      displayName: definition.name || formatReadableName(prefabId) || itemId,
      itemType: 'prefab',
      model: '',
      prefabId,
      collisionMode,
      root,
      colliderBox,
      interaction,
      toggleLightFn: object3D.userData?.toggleLight || null,
      lightLabel: object3D.userData?.lightLabel || definition.name,
      interactableTarget: null,
    };

    refreshEntryInteractable(entry);
    itemsById.set(itemId, entry);
    notifyLayoutChange();

    return entry;
  }

  /**
   * Actualiza `object.userData.infoPanel` de un objeto colocado desde el Modo Editor.
   */
  function setObjectInfoPanel(rootOrId, nextInfoPanel) {
    const id = typeof rootOrId === 'string' ? rootOrId : rootOrId?.userData?.layoutItemId;
    if (!id) return null;
    const entry = itemsById.get(id);
    if (!entry) return null;

    const normalized = normalizeInfoPanelConfig(nextInfoPanel);
    if (normalized) {
      entry.root.userData.infoPanel = normalized;
    } else {
      delete entry.root.userData.infoPanel;
    }

    notifyLayoutChange();
    return entry;
  }

  /**
   * Actualiza la configuración de interacción de catálogo (`panelId`) de un objeto colocado.
   */
  function setObjectInteraction(rootOrId, nextInteraction) {
    const id = typeof rootOrId === 'string' ? rootOrId : rootOrId?.userData?.layoutItemId;
    if (!id) return null;
    const entry = itemsById.get(id);
    if (!entry) return null;

    entry.interaction = nextInteraction;
    refreshEntryInteractable(entry);
    notifyLayoutChange();
    return entry;
  }

  /**
   * Recalcula el Box3 de colisión cuando un objeto se mueve, rota o escala en el editor.
   */
  function updateObjectCollider(rootOrId) {
    const id = typeof rootOrId === 'string' ? rootOrId : rootOrId?.userData?.layoutItemId;
    if (!id) return;
    const entry = itemsById.get(id);
    if (!entry) return;
    entry.root.updateMatrixWorld(true);
    entry.colliderBox.setFromObject(entry.root);
  }

  /**
   * Elimina un objeto colocado de la escena y de las colisiones.
   */
  function removeObject(rootOrId) {
    const id = typeof rootOrId === 'string' ? rootOrId : rootOrId?.userData?.layoutItemId;
    if (!id) return false;
    const entry = itemsById.get(id);
    if (!entry) return false;

    layoutGroup.remove(entry.root);
    unregisterEntryCollider(entry.colliderBox, entry.collisionMode);

    entry.root.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose?.();
        if (entry.itemType === 'prefab') {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) m?.dispose?.();
        }
      }
    });

    itemsById.delete(id);
    notifyLayoutChange();
    return true;
  }

  /**
   * Carga `/scene-layout.json` al iniciar (compatible tanto con array legacy `[...]`
   * como con objeto raíz `{ "theme": "...", "objects": [...] }`), restaurando también
   * `object.userData.infoPanel` en cada objeto.
   */
  async function loadLayoutFromJSON(url = `${import.meta.env.BASE_URL}scene-layout.json`) {
    loadingManager.itemStart(url);
    let itemEnded = false;
    const finishLayoutItem = () => {
      if (!itemEnded) {
        itemEnded = true;
        loadingManager.itemEnd(url);
      }
    };

    try {
      const response = await fetch(url, {
        cache: import.meta.env?.DEV ? 'no-store' : 'default',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} al leer ${url}`);
      }

      const data = await response.json();
      let themeId = 'standard';
      let objectsList = [];
      let blocksList = [];

      if (Array.isArray(data)) {
        objectsList = data;
      } else if (data && typeof data === 'object') {
        if (typeof data.theme === 'string') {
          themeId = data.theme;
        }
        objectsList = Array.isArray(data.objects) ? data.objects : [];
        blocksList = Array.isArray(data.blocks) ? data.blocks : [];
      } else {
        console.warn(`[SceneLayout] Formato no reconocido en ${url}.`);
        finishLayoutItem();
        return [];
      }

      if (onBlocksLoaded) {
        onBlocksLoaded(blocksList);
      }

      // Iniciar la descarga de todos los modelos `.glb` en paralelo ANTES de cerrar `itemEnd(url)`
      // para que `THREE.LoadingManager` conozca el total real de modelos desde el primer instante.
      const loadTasks = objectsList.map(async (item) => {
        if (!item) return null;
        try {
          const restoredInfoPanel = item.userData?.infoPanel ?? item.infoPanel ?? null;
          const commonProps = {
            id: item.id,
            position: Array.isArray(item.position) ? item.position : [0, 0, 0],
            rotation: Array.isArray(item.rotation) ? item.rotation : [0, 0, 0],
            scale: Array.isArray(item.scale) ? item.scale : [1, 1, 1],
            interaction: item.interaction,
            infoPanel: restoredInfoPanel,
          };

          if (item.type === 'prefab' && typeof item.prefabId === 'string') {
            return addPrefab({
              ...commonProps,
              prefabId: item.prefabId,
            });
          }
          if (typeof item.model === 'string') {
            return await addObject({
              ...commonProps,
              model: item.model,
            });
          }
        } catch (itemError) {
          console.error(
            `[SceneLayout] No se pudo cargar "${item.id || item.prefabId || item.model}":`,
            itemError
          );
        }
        return null;
      });

      // Ya quedaron registrados todos los `gltfLoader.load(...)` en `loadingManager`
      finishLayoutItem();

      const results = await Promise.all(loadTasks);
      const loaded = results.filter(Boolean);

      if (onThemeLoaded) {
        onThemeLoaded(themeId);
      }

      return loaded;
    } catch (error) {
      console.error(`[SceneLayout] Error al cargar el layout desde "${url}":`, error);
      loadingManager.itemError(url);
      finishLayoutItem();
      return [];
    }
  }

  /**
   * Exporta el estado actual (tema activo + objetos `.glb`/prefabs con `userData.infoPanel` + bloques).
   */
  function serializeLayout({ theme = 'standard', blocks = [] } = {}) {
    const objects = [];

    for (const entry of itemsById.values()) {
      const { position, rotation, scale } = entry.root;
      const itemData =
        entry.itemType === 'prefab'
          ? {
              id: entry.id,
              type: 'prefab',
              prefabId: entry.prefabId,
              position: [round4(position.x), round4(position.y), round4(position.z)],
              rotation: [round4(rotation.x), round4(rotation.y), round4(rotation.z)],
              scale: [round4(scale.x), round4(scale.y), round4(scale.z)],
            }
          : {
              id: entry.id,
              model: entry.model,
              position: [round4(position.x), round4(position.y), round4(position.z)],
              rotation: [round4(rotation.x), round4(rotation.y), round4(rotation.z)],
              scale: [round4(scale.x), round4(scale.y), round4(scale.z)],
            };

      if (entry.interaction && typeof entry.interaction === 'object') {
        const cleanInteraction = {};
        if (entry.interaction.label?.trim()) {
          cleanInteraction.label = entry.interaction.label.trim();
        }
        cleanInteraction.distance =
          Number(entry.interaction.distance) > 0
            ? round4(Number(entry.interaction.distance))
            : 3.5;
        if (entry.interaction.panelId?.trim()) {
          cleanInteraction.panelId = entry.interaction.panelId.trim();
        }
        if (entry.interaction.desc?.trim()) {
          cleanInteraction.desc = entry.interaction.desc.trim();
        }
        itemData.interaction = cleanInteraction;
      } else if (
        entry.interaction === false &&
        (entry.toggleLightFn || inferPanelIdFromModelOrId(entry.model, entry.id))
      ) {
        itemData.interaction = false;
      }

      // Persistir `object.userData.infoPanel` si tiene datos configurados
      const infoPanel = normalizeInfoPanelConfig(entry.root.userData?.infoPanel);
      if (hasPersistedInfoPanelData(infoPanel)) {
        itemData.userData = {
          infoPanel: {
            enabled: infoPanel.enabled,
            title: infoPanel.title.trim(),
            description: infoPanel.description.trim(),
            url: infoPanel.url.trim(),
            distance: infoPanel.distance,
          },
        };
      }

      objects.push(itemData);
    }

    return {
      theme,
      objects,
      blocks,
    };
  }

  function getInteractiveTargets() {
    const targets = [];
    for (const entry of itemsById.values()) {
      // Si el objeto ya tiene activo su `userData.infoPanel` automático por proximidad,
      // omitir el flujo manual [F] para no duplicar paneles sobre el mismo objeto.
      if (entry.root.userData?.infoPanel?.enabled === true) {
        continue;
      }
      if (entry.interactableTarget) {
        targets.push(entry.interactableTarget);
      }
    }
    return targets;
  }

  function getEntries() {
    return Array.from(itemsById.values());
  }

  function getEntryByObject(obj) {
    let curr = obj;
    while (curr) {
      if (curr.userData?.layoutItemId && itemsById.has(curr.userData.layoutItemId)) {
        return itemsById.get(curr.userData.layoutItemId);
      }
      curr = curr.parent;
    }
    return null;
  }

  return {
    layoutGroup,
    addObject,
    addPrefab,
    setObjectInfoPanel,
    setObjectInteraction,
    removeObject,
    updateObjectCollider,
    loadLayoutFromJSON,
    serializeLayout,
    getInteractiveTargets,
    getEntries,
    getEntryByObject,
  };
}
