import * as THREE from 'three';
import { PLAYER_CONFIG } from '../entities/character.js';

/* ==========================================================================
   AJUSTES DE ENCUADRE DE CÁMARA
   (Los límites `minDistance`, `maxDistance`, `defaultDistance` y `zoomSmoothSpeed`
    se configuran directamente en `PLAYER_CONFIG` dentro de `src/entities/character.js`)
   ========================================================================== */
const LOOK_HEIGHT_OFFSET = 0.72; // [AJUSTABLE] Altura del punto al que mira la cámara en 3ra persona
const CAMERA_BASE_HEIGHT = 4.3;  // [AJUSTABLE] Elevación base del vector de cámara en 3ra persona
const CAMERA_BASE_DEPTH = 6.6;   // [AJUSTABLE] Profundidad Z base del vector de cámara en 3ra persona

/**
 * Controla la alternancia con la tecla `V` entre:
 * - 3ra persona: vista de seguimiento suave con zoom fluido mediante la rueda del mouse (`wheel`).
 * - 1ra persona: cámara en los ojos del personaje mirando hacia su frente, ocultando la malla.
 */
export function createCameraController({
  camera,
  character,
  domElement = window,
  onModeChange,
}) {
  let isFirstPerson = false;
  let snapNextFrame = true;
  let enabled = true;
  let inputEnabled = true;

  // Dirección unitaria base desde el punto de mira del personaje hacia la cámara en 3ra persona
  const zoomDirection = new THREE.Vector3(
    0,
    CAMERA_BASE_HEIGHT - LOOK_HEIGHT_OFFSET,
    CAMERA_BASE_DEPTH
  ).normalize();

  let targetDistance = PLAYER_CONFIG.defaultDistance;
  let currentDistance = PLAYER_CONFIG.defaultDistance;

  const desiredPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  function setFirstPerson(nextValue) {
    isFirstPerson = nextValue;
    snapNextFrame = true;
    character.setFirstPersonVisibility(isFirstPerson);
    if (onModeChange) {
      onModeChange(isFirstPerson);
    }
  }

  function setEnabled(nextValue) {
    enabled = Boolean(nextValue);
    if (!enabled) {
      character.setFirstPersonVisibility(false);
    } else {
      snapNextFrame = true;
      character.setFirstPersonVisibility(isFirstPerson);
    }
  }

  function setInputEnabled(nextValue) {
    inputEnabled = Boolean(nextValue);
  }

  function toggleMode() {
    if (!enabled || !inputEnabled) return;
    setFirstPerson(!isFirstPerson);
  }

  // Zoom gradual con la rueda del mouse sobre el canvas (usa `minDistance` y `maxDistance` de `PLAYER_CONFIG`)
  const onWheel = (event) => {
    if (!enabled || !inputEnabled || isFirstPerson) return;

    event.preventDefault();

    const pixelDelta =
      event.deltaMode === 1
        ? event.deltaY * 36
        : event.deltaMode === 2
          ? event.deltaY * 360
          : event.deltaY;

    const clampedDelta = THREE.MathUtils.clamp(pixelDelta, -240, 240);
    const distanceStep = clampedDelta * PLAYER_CONFIG.zoomStepFactor * targetDistance;

    targetDistance = THREE.MathUtils.clamp(
      targetDistance + distanceStep,
      PLAYER_CONFIG.minDistance,
      PLAYER_CONFIG.maxDistance
    );
  };

  domElement.addEventListener('wheel', onWheel, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!enabled || !inputEnabled) return;
    if ((e.code === 'KeyV' || e.key.toLowerCase() === 'v') && !e.repeat) {
      toggleMode();
    }
  });

  function update(delta) {
    if (!enabled) return;
    const charPos = character.group.position;

    // Respetar cambios en caliente si se modifica `PLAYER_CONFIG.minDistance / maxDistance`
    targetDistance = THREE.MathUtils.clamp(
      targetDistance,
      PLAYER_CONFIG.minDistance,
      PLAYER_CONFIG.maxDistance
    );

    if (isFirstPerson) {
      const eyeY = charPos.y + character.eyeHeight;
      const angle = character.group.rotation.y;

      camera.position.set(charPos.x, eyeY, charPos.z);
      lookTarget.set(
        charPos.x + Math.sin(angle) * 6,
        eyeY - 0.05,
        charPos.z + Math.cos(angle) * 6
      );
      camera.lookAt(lookTarget);
    } else {
      lookTarget.set(charPos.x, charPos.y + LOOK_HEIGHT_OFFSET, charPos.z);

      if (snapNextFrame) {
        currentDistance = targetDistance;
      } else {
        const zoomSmooth = 1 - Math.exp(-PLAYER_CONFIG.zoomSmoothSpeed * delta);
        currentDistance = THREE.MathUtils.lerp(currentDistance, targetDistance, zoomSmooth);
      }

      desiredPos.copy(lookTarget).addScaledVector(zoomDirection, currentDistance);

      if (snapNextFrame) {
        camera.position.copy(desiredPos);
        snapNextFrame = false;
      } else {
        const followSmooth = 1 - Math.exp(-PLAYER_CONFIG.cameraFollowSpeed * delta);
        camera.position.lerp(desiredPos, followSmooth);
      }

      camera.lookAt(lookTarget);
    }
  }

  return {
    get isFirstPerson() {
      return isFirstPerson;
    },
    get zoomDistance() {
      return currentDistance;
    },
    get minDistance() {
      return PLAYER_CONFIG.minDistance;
    },
    get maxDistance() {
      return PLAYER_CONFIG.maxDistance;
    },
    toggleMode,
    setEnabled,
    setInputEnabled,
    update,
  };
}
