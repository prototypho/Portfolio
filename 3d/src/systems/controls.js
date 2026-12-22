import * as THREE from 'three';
import { PLAYER_CONFIG } from '../entities/character.js';

/* ==========================================================================
   PARÁMETROS FÍSICOS Y DE COLISIÓN DEL CONTROLADOR
   (Las velocidades principales, salto y gravedad se leen de `PLAYER_CONFIG`
    en `src/entities/character.js`)
   ========================================================================== */
const COLLIDER_WIDTH = 0.54;            // [AJUSTABLE] Ancho/profundidad de la caja de colisión del personaje
const COLLIDER_STANDING_HEIGHT = 1.38;  // [AJUSTABLE] Altura de colisión estando de pie
const COLLIDER_CROUCH_HEIGHT = 0.82;    // [AJUSTABLE] Altura de colisión estando agachado (permite pasar bajo techos bajos)
const COLLIDER_SLIDE_HEIGHT = 0.56;     // [AJUSTABLE] Altura de colisión durante el slide (`runSlide`)
const FOOT_HALF = 0.23;                 // [AJUSTABLE] Radio de apoyo de los pies sobre bordes de bloques
const PCB_MAX_STEP_HEIGHT = 0.62;       // [AJUSTABLE] Escalón máximo que sube caminando sobre relieves del PCB
const VOXEL_GROUND_STEP = 0.52;         // [AJUSTABLE] Escalón máximo sobre bloques sin saltar (0.5u sube caminando, 1.0u pide salto)
const VOXEL_AIR_LIP_STEP = 0.2;         // [AJUSTABLE] Holgura en bordes al aterrizar sobre un bloque
const COYOTE_TIME_WINDOW = 0.09;        // [AJUSTABLE] Margen en segundos para saltar tras salir de un borde
const JUMP_BUFFER_WINDOW = 0.1;         // [AJUSTABLE] Margen en segundos si se pulsa Espacio justo antes de tocar el suelo

const HALF_WIDTH = COLLIDER_WIDTH * 0.5;

/**
 * Normaliza una diferencia angular al rango [-PI, PI] para girar siempre por el camino más corto.
 */
function shortestAngleDiff(current, target) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

function isInteractiveTagFocused() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
}

/**
 * Gestiona las entradas de teclado (WASD/flechas, Shift para correr, C para agacharse o hacer slide,
 * Espacio para saltar), las cámaras en 1ra/3ra persona y las colisiones con la placa y bloques voxel.
 */
export function createControls({
  character,
  interactables,
  staticColliders = [],
  walkableColliders = [],
  voxelSystem = null,
  boardState,
}) {
  const keys = Object.create(null);
  let enabled = true;
  let velocityY = 0;
  let isGrounded = false;
  let coyoteTimer = 0;
  let jumpBufferTimer = 0;

  // Estados de agachado (`C`) y deslizamiento (`W + C` / `Shift + W + C`)
  let isCrouched = false;
  let pendingCrouchPress = false;

  let isSliding = false;
  let slideTimer = 0;
  let slideTotalDuration = 1.1;
  let slideDirX = 0;
  let slideDirZ = 1;

  // Si el clip `runSlide` termina en el AnimationMixer, sincronizar el fin físico del slide
  character.setOnSlideFinished?.(() => {
    isSliding = false;
    slideTimer = 0;
  });

  function getActiveColliderHeight() {
    if (isSliding) return COLLIDER_SLIDE_HEIGHT;
    if (isCrouched) return COLLIDER_CROUCH_HEIGHT;
    return COLLIDER_STANDING_HEIGHT;
  }

  const onKeyDown = (e) => {
    if (!enabled || isInteractiveTagFocused()) return;

    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) {
        jumpBufferTimer = JUMP_BUFFER_WINDOW;
      }
      keys['space'] = true;
      return;
    }

    if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys['shift'] = true;
      return;
    }

    const lower = e.key.toLowerCase();
    if ((e.code === 'KeyC' || lower === 'c') && !e.repeat) {
      pendingCrouchPress = true;
    }

    keys[lower] = true;
  };

  const onKeyUp = (e) => {
    if (e.code === 'Space' || e.key === ' ') {
      keys['space'] = false;
      return;
    }
    if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys['shift'] = false;
      return;
    }
    keys[e.key.toLowerCase()] = false;
  };

  const clearKeys = () => {
    for (const k of Object.keys(keys)) {
      keys[k] = false;
    }
    jumpBufferTimer = 0;
    pendingCrouchPress = false;
  };

  function setEnabled(nextValue) {
    enabled = Boolean(nextValue);
    if (!enabled) {
      clearKeys();
      isSliding = false;
      slideTimer = 0;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearKeys);

  const colliderBox = new THREE.Box3();
  const colliderCenter = new THREE.Vector3();
  const colliderSizeVec = new THREE.Vector3(
    COLLIDER_WIDTH,
    COLLIDER_STANDING_HEIGHT,
    COLLIDER_WIDTH
  );

  character.group.position.set(0, 1.5, 0);

  function spawnAboveCenter(spawnY) {
    character.group.position.set(0, spawnY, 0);
    velocityY = 0;
    isGrounded = false;
    isCrouched = false;
    isSliding = false;
    slideTimer = 0;
  }

  /**
   * Apoya al personaje directamente sobre la altura de superficie central (`centerSurfaceY`)
   * para que ya esté plantado en reposo sobre la placa detrás de la pantalla de precarga.
   */
  function placeOnCenterSurface(surfaceY) {
    character.group.position.set(0, surfaceY, 0);
    velocityY = 0;
    isGrounded = true;
    isCrouched = false;
    isSliding = false;
    slideTimer = 0;
  }

  /**
   * Calcula la altura de suelo alcanzable en `(x, z)` combinando PCB, plataformas y bloques voxel.
   */
  function getReachableFloorY(x, z, baseSurfaceY, referenceY, maxVoxelStep) {
    let topY = baseSurfaceY;

    for (const box of walkableColliders) {
      if (
        !box.isEmpty() &&
        x >= box.min.x - 0.14 &&
        x <= box.max.x + 0.14 &&
        z >= box.min.z - 0.14 &&
        z <= box.max.z + 0.14
      ) {
        if (box.max.y <= referenceY + PCB_MAX_STEP_HEIGHT && box.max.y > topY) {
          topY = box.max.y;
        }
      }
    }

    if (voxelSystem && voxelSystem.count > 0) {
      const nearbyBlocks = voxelSystem.queryBlocksNearXZ(
        x,
        z,
        FOOT_HALF + 0.6,
        FOOT_HALF + 0.6
      );
      for (const b of nearbyBlocks) {
        const half = b.size * 0.5;
        if (
          x + FOOT_HALF > b.x - half &&
          x - FOOT_HALF < b.x + half &&
          z + FOOT_HALF > b.z - half &&
          z - FOOT_HALF < b.z + half
        ) {
          const blockTop = b.y + half;
          if (blockTop <= referenceY + maxVoxelStep && blockTop > topY) {
            topY = blockTop;
          }
        }
      }
    }

    return topY;
  }

  /**
   * Verifica colisión lateral contra bloques voxel usando la altura actual del personaje
   * (de pie, agachado o deslizándose).
   */
  function hitsVoxelWall(x, footY, z, bodyHeight) {
    if (!voxelSystem || voxelSystem.count === 0) return false;

    const charMinY = footY + 0.025;
    const charMaxY = footY + bodyHeight - 0.02;
    const nearbyBlocks = voxelSystem.queryBlocksNearXZ(
      x,
      z,
      HALF_WIDTH + 0.6,
      HALF_WIDTH + 0.6
    );

    for (const b of nearbyBlocks) {
      const half = b.size * 0.5;
      if (
        x + HALF_WIDTH > b.x - half &&
        x - HALF_WIDTH < b.x + half &&
        z + HALF_WIDTH > b.z - half &&
        z - HALF_WIDTH < b.z + half &&
        charMaxY > b.y - half &&
        charMinY < b.y + half
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Comprueba si hay espacio libre sobre la cabeza para levantarse desde estado agachado.
   */
  function hasHeadroomToStand(x, footY, z) {
    return !hitsVoxelWall(x, footY, z, COLLIDER_STANDING_HEIGHT);
  }

  /**
   * Detecta el techo más bajo de bloques sobre la cabeza del personaje al saltar.
   */
  function findLowestCeilingBlockBottom(x, z, currentHeadY, nextHeadY) {
    if (!voxelSystem || voxelSystem.count === 0) return Infinity;

    let lowestBottom = Infinity;
    const nearbyBlocks = voxelSystem.queryBlocksNearXZ(
      x,
      z,
      FOOT_HALF + 0.6,
      FOOT_HALF + 0.6
    );

    for (const b of nearbyBlocks) {
      const half = b.size * 0.5;
      if (
        x + FOOT_HALF > b.x - half &&
        x - FOOT_HALF < b.x + half &&
        z + FOOT_HALF > b.z - half &&
        z - FOOT_HALF < b.z + half
      ) {
        const blockBottom = b.y - half;
        if (
          currentHeadY <= blockBottom + 0.08 &&
          nextHeadY > blockBottom &&
          blockBottom < lowestBottom
        ) {
          lowestBottom = blockBottom;
        }
      }
    }
    return lowestBottom;
  }

  /**
   * Comprueba si la posición horizontal `(x, z)` es transitable.
   */
  function canWalkTo(x, z, currentY) {
    const { bounds } = boardState;
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) {
      return false;
    }

    const footprint = boardState.sampleFootprint(x, z);
    if (!footprint.hasSurface) {
      return false;
    }

    if (footprint.surfaceY - currentY > PCB_MAX_STEP_HEIGHT) {
      return false;
    }

    const voxelStepAllowance = isGrounded ? VOXEL_GROUND_STEP : VOXEL_AIR_LIP_STEP;
    const candidateFloorY = getReachableFloorY(
      x,
      z,
      footprint.surfaceY,
      currentY,
      voxelStepAllowance
    );

    const testFootY = Math.max(currentY, candidateFloorY);
    const activeHeight = getActiveColliderHeight();

    if (hitsVoxelWall(x, testFootY, z, activeHeight)) {
      return false;
    }

    colliderSizeVec.set(COLLIDER_WIDTH, activeHeight, COLLIDER_WIDTH);
    colliderCenter.set(x, testFootY + activeHeight * 0.5, z);
    colliderBox.setFromCenterAndSize(colliderCenter, colliderSizeVec);

    return (
      !interactables.some((item) => colliderBox.intersectsBox(item.box)) &&
      !staticColliders.some((box) => colliderBox.intersectsBox(box))
    );
  }

  function update(delta, isFirstPerson) {
    if (!boardState.isReady || !enabled) {
      character.setAnimationState({
        isMoving: false,
        isRunning: false,
        isGrounded: true,
        isCrouched: false,
        isSliding: false,
      });
      return;
    }

    if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - delta);
    if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - delta);

    const up = Boolean(keys['w'] || keys['arrowup']);
    const down = Boolean(keys['s'] || keys['arrowdown']);
    const left = Boolean(keys['a'] || keys['arrowleft']);
    const right = Boolean(keys['d'] || keys['arrowright']);
    const shiftHeld = Boolean(keys['shift']);

    const pos = character.group.position;
    const { bounds } = boardState;

    let crouchTransition = null;
    let justSlid = false;

    // 1. Procesar tecla `C` (Slide si avanza con W; Toggle Agacharse si está quieto o sin avanzar con W)
    if (pendingCrouchPress) {
      pendingCrouchPress = false;

      if (isGrounded && !isSliding) {
        if (!isCrouched && up) {
          // Iniciar Slide (`runSlide`) con impulso hacia adelante
          let slideAngle = character.group.rotation.y;
          if (!isFirstPerson) {
            const rawX = (right ? 1 : 0) - (left ? 1 : 0);
            const rawZ = (down ? 1 : 0) - (up ? 1 : 0);
            if (rawX !== 0 || rawZ !== 0) {
              slideAngle = Math.atan2(rawX, rawZ);
            }
          }

          character.group.rotation.y = slideAngle;
          slideDirX = Math.sin(slideAngle);
          slideDirZ = Math.cos(slideAngle);

          slideTotalDuration = character.getEffectiveClipDuration
            ? character.getEffectiveClipDuration('runSlide', 1.15)
            : 1.15;
          slideTimer = slideTotalDuration;
          isSliding = true;
          isCrouched = false;
          justSlid = true;
        } else if (!isCrouched) {
          // De pie -> Agachado (`toCrouch` -> `Crouch`)
          isCrouched = true;
          crouchTransition = 'enter';
        } else if (hasHeadroomToStand(pos.x, pos.y, pos.z)) {
          // Agachado -> De pie (`Crouchto` -> `Idle`)
          isCrouched = false;
          crouchTransition = 'exit';
        }
      }
    }

    // 2. Calcular desplazamiento horizontal (Slide con desaceleración suave vs Locomoción normal)
    let dx = 0;
    let dz = 0;
    let isTurningInPlace = false;
    let isRunningNow = false;

    if (isSliding) {
      slideTimer -= delta;
      if (slideTimer <= 0) {
        isSliding = false;
        slideTimer = 0;
      } else {
        const progress = THREE.MathUtils.clamp(
          1 - slideTimer / Math.max(0.05, slideTotalDuration),
          0,
          1
        );
        const easeFactor = Math.pow(1 - progress, PLAYER_CONFIG.slideDecelCurve);
        const currentSlideSpeed = THREE.MathUtils.lerp(
          PLAYER_CONFIG.slideMinSpeed,
          PLAYER_CONFIG.slideSpeed,
          easeFactor
        );

        dx = slideDirX * currentSlideSpeed * delta;
        dz = slideDirZ * currentSlideSpeed * delta;
      }
    }

    if (!isSliding) {
      // Seleccionar velocidad activa desde `PLAYER_CONFIG`
      let targetMoveSpeed = PLAYER_CONFIG.walkSpeed;
      if (isCrouched) {
        targetMoveSpeed = PLAYER_CONFIG.crouchSpeed;
      } else if (shiftHeld) {
        targetMoveSpeed = PLAYER_CONFIG.runSpeed;
      }

      if (isFirstPerson) {
        const turnInput = (left ? 1 : 0) - (right ? 1 : 0);
        const forwardInput = (up ? 1 : 0) - (down ? 1 : 0);

        if (turnInput !== 0) {
          character.group.rotation.y += turnInput * PLAYER_CONFIG.turnSpeed * delta;
          isTurningInPlace = forwardInput === 0 && !isCrouched;
        }

        if (forwardInput !== 0) {
          const angle = character.group.rotation.y;
          const canSprintForward = forwardInput > 0 && shiftHeld && !isCrouched;
          isRunningNow = canSprintForward;

          const activeSpeed =
            forwardInput < 0
              ? (isCrouched ? PLAYER_CONFIG.crouchSpeed : PLAYER_CONFIG.walkSpeed) *
                PLAYER_CONFIG.backwardSpeedFactor
              : targetMoveSpeed;

          dx = Math.sin(angle) * forwardInput * activeSpeed * delta;
          dz = Math.cos(angle) * forwardInput * activeSpeed * delta;
        }
      } else {
        let inputX = (right ? 1 : 0) - (left ? 1 : 0);
        let inputZ = (down ? 1 : 0) - (up ? 1 : 0);

        if (inputX !== 0 || inputZ !== 0) {
          const length = Math.hypot(inputX, inputZ);
          inputX /= length;
          inputZ /= length;

          isRunningNow = shiftHeld && !isCrouched;

          dx = inputX * targetMoveSpeed * delta;
          dz = inputZ * targetMoveSpeed * delta;

          const targetAngle = Math.atan2(inputX, inputZ);
          const angleDiff = shortestAngleDiff(character.group.rotation.y, targetAngle);
          character.group.rotation.y +=
            angleDiff * Math.min(1, PLAYER_CONFIG.rotationLerpSpeed * delta);
        }
      }
    }

    // 3. Aplicar movimiento horizontal con deslizamiento en paredes por eje
    let moved = false;

    if (dx !== 0) {
      const nextX = THREE.MathUtils.clamp(pos.x + dx, bounds.minX, bounds.maxX);
      if (canWalkTo(nextX, pos.z, pos.y)) {
        pos.x = nextX;
        moved = true;
      }
    }

    if (dz !== 0) {
      const nextZ = THREE.MathUtils.clamp(pos.z + dz, bounds.minZ, bounds.maxZ);
      if (canWalkTo(pos.x, nextZ, pos.y)) {
        pos.z = nextZ;
        moved = true;
      }
    }

    // Si durante un slide choca de frente contra un muro sin poder avanzar en ningún eje, finalizar el impulso suavemente
    if (isSliding && !moved && (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4)) {
      slideTimer = Math.min(slideTimer, 0.12);
    }

    // 4. Salto con Espacio (cancela agachado/slide si hay espacio sobre la cabeza)
    let justJumped = false;
    if (
      jumpBufferTimer > 0 &&
      (isGrounded || coyoteTimer > 0) &&
      hasHeadroomToStand(pos.x, pos.y, pos.z)
    ) {
      velocityY = PLAYER_CONFIG.jumpForce;
      isGrounded = false;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      isSliding = false;
      slideTimer = 0;
      isCrouched = false;
      crouchTransition = null;
      justJumped = true;
    }

    // 5. Física vertical: gravedad (`PLAYER_CONFIG.gravity`), techos y aterrizaje suave
    const currentFoot = boardState.sampleFootprint(pos.x, pos.z);
    const rawPcbY = currentFoot.hasSurface ? currentFoot.surfaceY : 0;
    const stepAllowance = isGrounded ? VOXEL_GROUND_STEP : VOXEL_AIR_LIP_STEP;
    const groundY = getReachableFloorY(pos.x, pos.z, rawPcbY, pos.y, stepAllowance);
    const activeBodyHeight = getActiveColliderHeight();

    if (velocityY > 0) {
      isGrounded = false;
      velocityY -= PLAYER_CONFIG.gravity * delta;
      let nextY = pos.y + velocityY * delta;

      const ceilingBottom = findLowestCeilingBlockBottom(
        pos.x,
        pos.z,
        pos.y + activeBodyHeight,
        nextY + activeBodyHeight
      );
      if (Number.isFinite(ceilingBottom)) {
        nextY = Math.max(groundY, ceilingBottom - activeBodyHeight - 0.01);
        velocityY = 0;
      }

      pos.y = nextY;
    } else if (!isGrounded || pos.y > groundY + 0.08) {
      isGrounded = false;
      velocityY -= PLAYER_CONFIG.gravity * delta;
      const nextY = pos.y + velocityY * delta;

      if (nextY <= groundY) {
        pos.y = groundY;
        velocityY = 0;
        isGrounded = true;
        coyoteTimer = COYOTE_TIME_WINDOW;
      } else {
        pos.y = nextY;
      }
    } else {
      isGrounded = true;
      coyoteTimer = COYOTE_TIME_WINDOW;
      velocityY = 0;
      pos.y = THREE.MathUtils.lerp(pos.y, groundY, Math.min(1, delta * 24));
      if (Math.abs(pos.y - groundY) < 0.0025) {
        pos.y = groundY;
      }
    }

    // 6. Comunicar estado completo al controlador de animaciones del personaje
    character.setAnimationState({
      isMoving: (moved && isGrounded) || (isTurningInPlace && isGrounded),
      isRunning: isRunningNow && moved && isGrounded,
      isGrounded,
      isCrouched,
      isSliding,
      justJumped,
      justSlid,
      crouchTransition,
    });
  }

  return {
    update,
    spawnAboveCenter,
    placeOnCenterSurface,
    setEnabled,
  };
}
