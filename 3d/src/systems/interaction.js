import * as THREE from 'three';
import { setComponentHighlight } from '../world/motherboard.js';

/**
 * Sistema de interacción y paneles de información en modo recorrido:
 * 1) Paneles directos por proximidad (`object.userData.infoPanel?.enabled === true`):
 *    - En cada frame comprueba la distancia del personaje a todos los objetos con
 *      `userData.infoPanel?.enabled === true`.
 *    - Si está dentro de `distance` (por defecto ~3), abre automáticamente el panel UI
 *      con el título, descripción y enlace del objeto más cercano.
 *    - Al alejarse fuera de `distance`, oculta el panel automáticamente.
 * 2) Objetos interactivos de catálogo (`interaction` / `panelId` y luces interactivas):
 *    - Mantiene el flujo en dos pasos: resaltado naranja + badge `[F] o clic` -> apertura con `F` o clic.
 */
export function createInteractionSystem({
  scene = null,
  camera,
  domElement,
  character,
  interactables = [],
  layoutManager,
  hud,
}) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tempCenter = new THREE.Vector3();
  const tempWorldPos = new THREE.Vector3();

  let proximityItem = null;
  let openedItem = null;
  let openedInProximity = false;
  const openedAtCharPos = new THREE.Vector3();

  // Seguimiento de objetos con `userData.infoPanel.enabled === true`
  let activeAutoCandidate = null;
  let dismissedAutoObject = null;
  const autoHighlightByObject = new WeakMap();
  let lastHighlightedAutoState = null;

  let enabled = true;

  function getAutoHighlightState(obj) {
    let state = autoHighlightByObject.get(obj);
    if (!state) {
      state = {
        mesh: obj,
        color: 0xd4af37,
        highlightColor: 0xf0c954,
        isHighlighted: false,
      };
      autoHighlightByObject.set(obj, state);
    }
    return state;
  }

  function clearAutoHighlight() {
    if (lastHighlightedAutoState) {
      setComponentHighlight(lastHighlightedAutoState, false);
      lastHighlightedAutoState = null;
    }
  }

  function getAllActiveTargets() {
    const activePlaceholders = interactables.filter((item) => item.active !== false);
    const layoutTargets = layoutManager ? layoutManager.getInteractiveTargets() : [];
    return [...layoutTargets, ...activePlaceholders];
  }

  /**
   * Recolecta todos los objetos de la escena que tengan `object.userData.infoPanel?.enabled === true`.
   */
  function collectEnabledInfoPanelCandidates() {
    const candidates = [];
    const seenObjects = new Set();

    if (layoutManager) {
      for (const entry of layoutManager.getEntries()) {
        const info = entry.root?.userData?.infoPanel;
        if (info?.enabled === true) {
          seenObjects.add(entry.root);
          candidates.push({
            id: entry.id,
            fallbackName: entry.displayName || entry.id,
            object: entry.root,
            box: entry.colliderBox,
            infoPanel: info,
          });
        }
      }
    }

    // Soportar también cualquier otro Object3D en `scene` con `userData.infoPanel?.enabled === true`
    if (scene) {
      scene.traverse((obj) => {
        if (obj.isBone || seenObjects.has(obj)) return;
        const info = obj.userData?.infoPanel;
        if (info?.enabled === true) {
          seenObjects.add(obj);
          candidates.push({
            id: obj.uuid,
            fallbackName: obj.name || 'Información',
            object: obj,
            box: null,
            infoPanel: info,
          });
        }
      });
    }

    return candidates;
  }

  function findTargetFromHitObject(hitObj, activeTargets) {
    let curr = hitObj;
    while (curr) {
      const compId = curr.userData?.componentId;
      const layoutId = curr.userData?.layoutItemId;
      if (layoutId) {
        const match = activeTargets.find((t) => t.isLayoutObject && t.id === layoutId);
        if (match) return match;
      }
      if (compId) {
        const match = activeTargets.find((t) => !t.isLayoutObject && t.id === compId);
        if (match) return match;
      }
      curr = curr.parent;
    }
    return null;
  }

  function findAutoCandidateFromHitObject(hitObj, autoCandidates) {
    let curr = hitObj;
    while (curr) {
      const found = autoCandidates.find((c) => c.object === curr);
      if (found) return found;
      curr = curr.parent;
    }
    return null;
  }

  function openPanelFor(item) {
    if (!item || !enabled) return;
    if (item.type === 'toggle_light' && typeof item.onToggle === 'function') {
      item.onToggle();
      return;
    }
    openedItem = item;
    openedInProximity = item === proximityItem;
    openedAtCharPos.copy(character.group.position);
  }

  function closePanel() {
    if (openedItem) {
      openedItem = null;
      openedInProximity = false;
      return;
    }
    // Si hay un panel automático de `userData.infoPanel` visible y el usuario pulsa × o Esc,
    // cerrarlo temporalmente hasta que salga del rango o se acerque a otro objeto.
    if (activeAutoCandidate) {
      dismissedAutoObject = activeAutoCandidate.object;
    }
  }

  function openProximityPanel() {
    if (!enabled || !proximityItem) return;
    openPanelFor(proximityItem);
  }

  function setEnabled(nextValue) {
    enabled = Boolean(nextValue);
    if (!enabled) {
      proximityItem = null;
      activeAutoCandidate = null;
      dismissedAutoObject = null;
      openedItem = null;
      openedInProximity = false;
      domElement.style.cursor = 'default';
      clearAutoHighlight();
      for (const item of getAllActiveTargets()) {
        setComponentHighlight(item, false);
      }
      hud.updateInteractionPrompt(null);
      hud.updateInfoPanel(null);
    }
  }

  function intersectInteractiveObjects(event) {
    const activeTargets = getAllActiveTargets();
    const autoCandidates = collectEnabledInfoPanelCandidates();
    if (activeTargets.length === 0 && autoCandidates.length === 0) {
      return { hitTarget: null, hitAuto: null };
    }

    const rect = domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const meshes = [
      ...activeTargets.map((item) => item.mesh),
      ...autoCandidates.map((c) => c.object),
    ];
    const hits = raycaster.intersectObjects(meshes, true);

    if (hits.length === 0) {
      return { hitTarget: null, hitAuto: null };
    }

    const firstObj = hits[0].object;
    return {
      hitTarget: findTargetFromHitObject(firstObj, activeTargets),
      hitAuto: findAutoCandidateFromHitObject(firstObj, autoCandidates),
    };
  }

  // Cambiar cursor al pasar el ratón sobre un objeto interactivo
  domElement.addEventListener('pointermove', (event) => {
    if (!enabled) return;
    const { hitTarget, hitAuto } = intersectInteractiveObjects(event);
    domElement.style.cursor = hitTarget || hitAuto ? 'pointer' : 'default';
  });

  // Abrir el panel al hacer clic sobre el objeto 3D (o cerrar el panel manual al clicar vacío)
  domElement.addEventListener('pointerdown', (event) => {
    if (!enabled || event.button !== 0) return;
    const { hitTarget, hitAuto } = intersectInteractiveObjects(event);
    if (hitTarget) {
      openPanelFor(hitTarget);
    } else if (hitAuto) {
      dismissedAutoObject = null;
      if (activeAutoCandidate?.object !== hitAuto.object) {
        openPanelFor(buildAutoHudItem(hitAuto));
      }
    } else if (openedItem) {
      openedItem = null;
      openedInProximity = false;
    }
  });

  // Tecla `F` para abrir/cerrar el panel del objeto cercano y `Escape` para cerrar
  window.addEventListener('keydown', (event) => {
    if (!enabled) return;

    const tag = document.activeElement?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      document.activeElement?.isContentEditable
    ) {
      return;
    }

    if ((event.code === 'KeyF' || event.key.toLowerCase() === 'f') && !event.repeat) {
      if (openedItem) {
        if (proximityItem && openedItem !== proximityItem) {
          openPanelFor(proximityItem);
        } else {
          openedItem = null;
          openedInProximity = false;
        }
      } else if (proximityItem) {
        openPanelFor(proximityItem);
      } else if (activeAutoCandidate && dismissedAutoObject === activeAutoCandidate.object) {
        dismissedAutoObject = null;
      }
      return;
    }

    if (event.key === 'Escape') {
      closePanel();
    }
  });

  function computeDistanceToTarget(charPos, item) {
    const originDist = charPos.distanceTo(item.mesh.position);
    if (item.box && !item.box.isEmpty()) {
      item.box.getCenter(tempCenter);
      const centerDist = charPos.distanceTo(tempCenter);
      const surfaceDist = item.box.distanceToPoint(charPos) + 1.1;
      return Math.min(originDist, centerDist, surfaceDist);
    }
    return originDist;
  }

  /**
   * Calcula la distancia real desde el personaje hasta un objeto con `userData.infoPanel`
   * considerando tanto su origen como la superficie de su Bounding Box 3D (para objetos grandes).
   */
  function computeDistanceToInfoCandidate(charPos, candidate) {
    candidate.object.getWorldPosition(tempWorldPos);
    const centerDist = charPos.distanceTo(tempWorldPos);
    if (candidate.box && !candidate.box.isEmpty()) {
      const boxDist = candidate.box.distanceToPoint(charPos);
      return {
        effectiveDist: Math.min(centerDist, boxDist),
        centerDist,
      };
    }
    return {
      effectiveDist: centerDist,
      centerDist,
    };
  }

  function buildAutoHudItem(candidate) {
    const info = candidate.infoPanel;
    const cleanTitle = info.title?.trim() || candidate.fallbackName || 'Información';
    const cleanDesc = info.description?.trim() || '';
    const cleanUrl = info.url?.trim() || '';

    return {
      id: `info_${candidate.id}`,
      type: 'user_info_panel',
      name: cleanTitle,
      subtitle: '',
      desc: cleanDesc,
      actionUrl: cleanUrl,
      actionLabel: 'Abrir enlace',
      color: 0xd4af37,
      highlightColor: 0xf0c954,
      mesh: candidate.object,
    };
  }

  function update() {
    if (!enabled) return;

    const charPos = character.group.position;

    // 1. Comprobar todos los objetos con `object.userData.infoPanel?.enabled === true`
    //    y elegir el más cercano dentro de su distancia de activación.
    const autoCandidates = collectEnabledInfoPanelCandidates();
    let closestAuto = null;
    let bestEffectiveDist = Infinity;
    let bestCenterDist = Infinity;

    for (const candidate of autoCandidates) {
      const rawDist = Number(candidate.infoPanel.distance);
      const activationDistance = Number.isFinite(rawDist) && rawDist > 0 ? rawDist : 3;
      const { effectiveDist, centerDist } = computeDistanceToInfoCandidate(charPos, candidate);

      if (effectiveDist <= activationDistance) {
        if (
          effectiveDist < bestEffectiveDist - 1e-4 ||
          (Math.abs(effectiveDist - bestEffectiveDist) <= 1e-4 && centerDist < bestCenterDist)
        ) {
          bestEffectiveDist = effectiveDist;
          bestCenterDist = centerDist;
          closestAuto = candidate;
        }
      }
    }

    activeAutoCandidate = closestAuto;

    // Si el personaje salió del rango o ahora el más cercano es otro objeto, limpiar cierre manual previo
    if (!activeAutoCandidate) {
      dismissedAutoObject = null;
    } else if (dismissedAutoObject && dismissedAutoObject !== activeAutoCandidate.object) {
      dismissedAutoObject = null;
    }

    // Resaltar suavemente el objeto con `infoPanel` activo en rango y restaurar al alejarse
    if (activeAutoCandidate) {
      const nextHighlightState = getAutoHighlightState(activeAutoCandidate.object);
      if (lastHighlightedAutoState && lastHighlightedAutoState !== nextHighlightState) {
        setComponentHighlight(lastHighlightedAutoState, false);
      }
      setComponentHighlight(nextHighlightState, true);
      lastHighlightedAutoState = nextHighlightState;
    } else {
      clearAutoHighlight();
    }

    const autoHudItem =
      activeAutoCandidate && activeAutoCandidate.object !== dismissedAutoObject
        ? buildAutoHudItem(activeAutoCandidate)
        : null;

    // 2. Mantener sistema de dos pasos ([F] / clic) para objetos de catálogo y lámparas
    const activeTargets = getAllActiveTargets();

    if (openedItem && openedItem.type !== 'user_info_panel' && !activeTargets.includes(openedItem)) {
      openedItem = null;
      openedInProximity = false;
    }

    let closestInRange = null;
    let minDistance = Infinity;

    for (const item of activeTargets) {
      const dist = computeDistanceToTarget(charPos, item);
      if (dist <= item.dist && dist < minDistance) {
        minDistance = dist;
        closestInRange = item;
      }
    }

    proximityItem = closestInRange;

    if (openedItem) {
      if (openedInProximity) {
        if (proximityItem !== openedItem) {
          openedItem = null;
          openedInProximity = false;
        }
      } else if (
        charPos.distanceTo(openedAtCharPos) > 0.75 ||
        (proximityItem && proximityItem !== openedItem)
      ) {
        openedItem = null;
        openedInProximity = false;
      }
    }

    for (const item of activeTargets) {
      const shouldHighlight = item === proximityItem || item === openedItem;
      setComponentHighlight(item, shouldHighlight);
    }

    // 3. Mostrar el panel activo:
    //    - Si hay un `autoHudItem` por proximidad (`userData.infoPanel.enabled === true`), se muestra
    //      automáticamente al entrar en su distancia y se oculta automáticamente al salir.
    //    - Si el jugador abrió explícitamente un panel de catálogo con [F] o clic, tiene prioridad mientras siga en su sitio.
    const visiblePanel = openedItem || autoHudItem;
    const promptTarget = !visiblePanel ? proximityItem : null;

    hud.updateInteractionPrompt(promptTarget);
    hud.updateInfoPanel(visiblePanel);
  }

  return {
    update,
    clearClickedSelection: closePanel,
    openProximityPanel,
    setEnabled,
  };
}
