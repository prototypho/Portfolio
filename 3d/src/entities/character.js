import * as THREE from 'three';
import { loadGLBModel } from '../utils/modelLoader.js';

/* ==========================================================================
   AJUSTE FINO DE ALTURA DE LOS PIES SOBRE EL SUELO
   Cambia `MODEL_Y_OFFSET` si deseas subir (+) o bajar (-) un poco las suelas
   del personaje respecto al piso (0.0 = suelas apoyadas exactamente en Y = 0).
   ========================================================================== */
export const MODEL_Y_OFFSET = 0.0; // [AJUSTABLE] Offset vertical extra del modelo sobre el suelo (ej. -0.02 o +0.02)

/* ==========================================================================
   CONFIGURACIÓN PRINCIPAL DEL PERSONAJE, FÍSICAS, ANIMACIONES Y CÁMARA
   Modifica libremente cualquiera de los valores marcados con [AJUSTABLE]
   ========================================================================== */
export const PLAYER_CONFIG = {
  // --- Escala visual, ajuste al suelo y ojos en 1ra persona ---
  characterHeight: 1.4,       // [AJUSTABLE] Altura total del personaje 3D sobre la placa (unidades/metros)
  modelYOffset: MODEL_Y_OFFSET, // [AJUSTABLE] Ajuste vertical fino de los pies respecto a Y = 0
  standingEyeRatio: 0.84,     // [AJUSTABLE] Altura relativa de los ojos estando de pie (0 a 1)
  crouchEyeRatio: 0.52,       // [AJUSTABLE] Altura relativa de los ojos al agacharse (1ra persona)
  slideEyeRatio: 0.36,        // [AJUSTABLE] Altura relativa de los ojos durante el slide (1ra persona)

  // --- Velocidades de desplazamiento horizontal ---
  walkSpeed: 6.5,             // [AJUSTABLE] Velocidad al caminar (W/A/S/D)
  runSpeed: 14.5,             // [AJUSTABLE] Velocidad al correr (Shift + W/A/S/D)
  crouchSpeed: 4.2,           // [AJUSTABLE] Velocidad al desplazarse agachado ('Crouchwalk')
  slideSpeed: 18.5,           // [AJUSTABLE] Velocidad / impulso inicial del slide (W + C)
  slideMinSpeed: 2.8,         // [AJUSTABLE] Velocidad residual al terminar la desaceleración del slide
  slideDecelCurve: 1.65,      // [AJUSTABLE] Curva de frenado del slide (mayor = frena más rápido al inicio)
  backwardSpeedFactor: 0.8,   // [AJUSTABLE] Multiplicador de velocidad al retroceder con S en 1ra persona
  turnSpeed: 2.6,             // [AJUSTABLE] Velocidad de giro con A/D en cámara de 1ra persona
  rotationLerpSpeed: 14,      // [AJUSTABLE] Suavidad de rotación del modelo 3D en 3ra persona

  // --- Salto y gravedad ---
  jumpForce: 9.6,             // [AJUSTABLE] Altura / fuerza vertical de salto (Espacio)
  gravity: 30.0,              // [AJUSTABLE] Fuerza de gravedad vertical

  // --- Estabilidad del loop y transiciones entre animaciones (0.12s - 0.15s) ---
  maxAnimationDelta: 0.05,    // [AJUSTABLE] Límite máximo de delta por frame para evitar saltos por caídas de FPS
  fadeDuration: 0.14,         // [AJUSTABLE] Tiempo de crossFade suave entre estados (recomendado: 0.12 - 0.15s)
  fastFadeDuration: 0.12,     // [AJUSTABLE] Tiempo de crossFade rápido para salto, agachado y slide

  // --- Multiplicador de velocidad de reproducción de cada clip ---
  timeScale: {
    idle: 1.0,                // [AJUSTABLE] Velocidad de reproducción del clip 'Idle'
    walking: 1.0,             // [AJUSTABLE] Velocidad de reproducción del clip 'Walking'
    run: 1.05,                // [AJUSTABLE] Velocidad de reproducción del clip 'Run'
    toCrouch: 1.25,           // [AJUSTABLE] Velocidad de reproducción del clip 'toCrouch' / 'InCrouch'
    crouch: 1.0,              // [AJUSTABLE] Velocidad de reproducción del clip 'Crouch' (quieto agachado)
    crouchWalk: 1.05,         // [AJUSTABLE] Velocidad de reproducción del clip 'Crouchwalk' (caminar agachado)
    crouchTo: 1.25,           // [AJUSTABLE] Velocidad de reproducción del clip 'Crouchto' (levantarse)
    runSlide: 1.05,           // [AJUSTABLE] Velocidad de reproducción del clip 'Slide' / 'runSlide'
    jump: 1.35,               // [AJUSTABLE] Velocidad de reproducción del clip 'Jump'
  },

  // --- Cámara en 3ra persona y zoom con rueda del mouse ---
  minDistance: 2.5,           // [AJUSTABLE] Distancia mínima de zoom (evita atravesar al personaje)
  maxDistance: 18.5,          // [AJUSTABLE] Distancia máxima de zoom (vista panorámica del escenario)
  defaultDistance: 7.5,       // [AJUSTABLE] Distancia inicial de la cámara al cargar
  zoomSmoothSpeed: 12,        // [AJUSTABLE] Suavidad del zoom con la rueda del mouse
  zoomStepFactor: 0.0014,     // [AJUSTABLE] Sensibilidad por paso de rueda del mouse
  cameraFollowSpeed: 10,      // [AJUSTABLE] Suavidad de seguimiento de la cámara al personaje
};

/**
 * Mapea las 9 animaciones del GLB respetando sus nombres exactos:
 * `Idle`, `Walking`, `Run`, `toCrouch` / `InCrouch`, `Crouch`, `Crouchwalk`, `Crouchto`, `Slide` / `runSlide`, `Jump`.
 */
function mapAnimationClips(animations) {
  const empty = {
    idle: null,
    walking: null,
    run: null,
    toCrouch: null,
    crouch: null,
    crouchWalk: null,
    crouchTo: null,
    runSlide: null,
    jump: null,
  };

  if (!Array.isArray(animations) || animations.length === 0) {
    return empty;
  }

  const normalize = (str = '') => str.trim().toLowerCase();

  const findExact = (...names) =>
    animations.find((clip) => names.includes(normalize(clip.name))) || null;

  const findRegex = (regex, excludeSet = new Set()) =>
    animations.find((clip) => !excludeSet.has(clip) && regex.test(clip.name.trim())) || null;

  // 1. Coincidencias específicas compuestas primero para evitar colisiones de nombres parciales
  const runSlide =
    findExact('slide', 'runslide', 'run_slide') || findRegex(/slide/i);

  const crouchWalk =
    findExact('crouchwalk', 'crouch_walk', 'crouchwalking') ||
    findRegex(/crouch[_-\s]?walk/i);

  const toCrouch =
    findExact('tocrouch', 'incrouch', 'to_crouch', 'in_crouch', 'standtocrouch') ||
    findRegex(/^(?:to|in)[_-\s]?crouch/i);

  const crouchTo =
    findExact('crouchto', 'crouch_to', 'crouchout', 'crouchtostand') ||
    findRegex(/crouch[_-\s]?(?:to|out)/i);

  const reservedSpecial = new Set(
    [runSlide, crouchWalk, toCrouch, crouchTo].filter(Boolean)
  );

  // 2. Clips base (`Idle`, `Walking`, `Run`, `Crouch`, `Jump`)
  const idle =
    findExact('idle') ||
    findRegex(/idle|stand|wait|breath|reposo|quieto/i, reservedSpecial) ||
    animations[0];

  const walking =
    findExact('walking', 'walk') ||
    findRegex(/walk|caminar/i, reservedSpecial);

  const run =
    findExact('run', 'running', 'sprint') ||
    findRegex(/\brun\b|running|sprint|correr/i, reservedSpecial);

  const crouch =
    findExact('crouch', 'crouching', 'crouchidle', 'crouch_idle') ||
    findRegex(/crouch|agach/i, reservedSpecial);

  const jump =
    findExact('jump', 'jumping') ||
    findRegex(/jump|leap|hop|salto|saltar/i, reservedSpecial);

  return {
    idle,
    walking,
    run,
    toCrouch,
    crouch,
    crouchWalk,
    crouchTo,
    runSlide,
    jump,
  };
}

/**
 * Calcula el `Box3` real del personaje evaluando la posición deformada por el esqueleto
 * (`SkinnedMesh.getVertexPosition`). `THREE.Box3.setFromObject` ignora el skinning y usa
 * la malla estática sin deformar, lo que provocaba que el personaje quedara flotando sobre Y = 0.
 */
function computeDeformedCharacterBox(root, vertexStride = 2) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  root.traverse((child) => {
    if (child.isSkinnedMesh && child.geometry?.attributes?.position) {
      child.skeleton?.update();
      const count = child.geometry.attributes.position.count;
      const step = count > 4000 ? vertexStride : 1;
      for (let i = 0; i < count; i += step) {
        child.getVertexPosition(i, v).applyMatrix4(child.matrixWorld);
        box.expandByPoint(v);
      }
      // Garantizar que el último vértice también se incluya
      if (count > 0) {
        child.getVertexPosition(count - 1, v).applyMatrix4(child.matrixWorld);
        box.expandByPoint(v);
      }
    } else if (child.isMesh && child.geometry?.attributes?.position) {
      const pos = child.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
        box.expandByPoint(v);
      }
    }
  });

  if (box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

/**
 * Recorta frames muertos iniciales (ej. NLA exportado desde frame 1 `t = 0.033s`) y filtra el
 * desplazamiento horizontal X/Z del hueso raíz / Hips (o de su contenedor Armature como `MikeAlger.position`)
 * para que todas las animaciones (`Walking`, `Run`, `Crouchwalk`, `Slide`, etc.) se reproduzcan
 * estrictamente "in place" sin teletransportarse hacia atrás al cerrar el bucle, conservando
 * intacto el movimiento vertical Y (agacharse, deslizarse y balanceo natural).
 */
function prepareClipsInPlace(model, animations, idleClip) {
  if (!Array.isArray(animations) || animations.length === 0) return;

  // 1. Eliminar desfase inicial (t[0] > 0) para que no haya pausa al reiniciar el bucle LoopRepeat
  for (const clip of animations) {
    clip.trim();
  }

  let hipsBone = null;
  const nodeByName = new Map();
  model.traverse((child) => {
    if (child.name) {
      nodeByName.set(child.name, child);
    }
    if (!hipsBone && !child.isMesh && /hips$/i.test(child.name)) {
      hipsBone = child;
    }
  });

  if (!hipsBone) return;

  const sampleMixer = new THREE.AnimationMixer(model);

  // 2. Medir la posición horizontal de referencia del hueso Hips en el frame 0 de `Idle`
  const refClip = idleClip || animations[0];
  const refAction = sampleMixer.clipAction(refClip);
  refAction.setLoop(THREE.LoopOnce, 1);
  refAction.clampWhenFinished = true;
  refAction.reset().play();
  sampleMixer.setTime(0);
  model.updateMatrixWorld(true);
  const anchorHips = new THREE.Vector3().setFromMatrixPosition(hipsBone.matrixWorld);
  sampleMixer.stopAllAction();
  sampleMixer.uncacheClip(refClip);

  const deltaWorld = new THREE.Vector3();
  const invParentMatrix = new THREE.Matrix4();

  // 3. Filtrar deriva horizontal (X/Z) en la pista `.position` que mueve el raíz / Hips en cada clip
  for (const clip of animations) {
    const positionTracks = clip.tracks.filter((track) => track.name.endsWith('.position'));
    let rootTrackInfo = null;
    let maxDisplacement = -1;

    for (const track of positionTracks) {
      const targetName = track.name.slice(0, track.name.lastIndexOf('.position'));
      const targetObj = nodeByName.get(targetName);
      if (!targetObj) continue;

      // Comprobar si `targetObj` es `hipsBone` o un nodo padre/Armature (ej. `MikeAlger`)
      let isHipsOrAncestor = false;
      let curr = hipsBone;
      while (curr) {
        if (curr === targetObj) {
          isHipsOrAncestor = true;
          break;
        }
        curr = curr.parent;
      }
      if (!isHipsOrAncestor) continue;

      const vals = track.values;
      let span = 0;
      for (let i = 3; i < vals.length; i += 3) {
        const dist = Math.hypot(
          vals[i] - vals[0],
          vals[i + 1] - vals[1],
          vals[i + 2] - vals[2]
        );
        if (dist > span) span = dist;
      }

      if (span > maxDisplacement) {
        maxDisplacement = span;
        rootTrackInfo = { track, targetObj };
      }
    }

    if (!rootTrackInfo) continue;

    const { track, targetObj } = rootTrackInfo;
    const times = track.times;
    const vals = track.values;
    const keyCount = times.length;
    if (keyCount === 0) continue;

    const isJumpClip = /jump/i.test(clip.name);
    const isSlideClip = /slide/i.test(clip.name);

    // Muestrear la posición global real de `hipsBone` en cada keyframe usando LoopOnce (evita wrap en t=duration)
    const action = sampleMixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();

    const sampledHips = new Array(keyCount);
    const parentInverses =
      targetObj.parent && targetObj.parent !== model ? new Array(keyCount) : null;

    for (let k = 0; k < keyCount; k++) {
      sampleMixer.setTime(times[k]);
      model.updateMatrixWorld(true);
      sampledHips[k] = new THREE.Vector3().setFromMatrixPosition(hipsBone.matrixWorld);
      if (parentInverses) {
        parentInverses[k] = invParentMatrix.copy(targetObj.parent.matrixWorld).invert().clone();
      }
    }

    sampleMixer.stopAllAction();
    sampleMixer.uncacheClip(clip);

    const firstHips = sampledHips[0];
    const lastHips = sampledHips[keyCount - 1];

    for (let k = 0; k < keyCount; k++) {
      const u = keyCount > 1 ? k / (keyCount - 1) : 0;
      const hp = sampledHips[k];

      // Conservar solo el balanceo lateral natural pequeño (< 3.5 cm), eliminando toda deriva neta X/Z
      const linearDriftX = THREE.MathUtils.lerp(firstHips.x, lastHips.x, u);
      const localSwayX = isSlideClip
        ? 0
        : THREE.MathUtils.clamp(hp.x - linearDriftX, -0.035, 0.035);

      const desiredX = anchorHips.x + localSwayX;
      const desiredZ = anchorHips.z;
      // En `Jump`, amortiguar solo el desplazamiento vertical extra del hueso porque `controls.js` ya eleva `position.y`
      const desiredY = isJumpClip
        ? firstHips.y + (hp.y - firstHips.y) * 0.15
        : hp.y;

      deltaWorld.set(desiredX - hp.x, desiredY - hp.y, desiredZ - hp.z);

      if (parentInverses) {
        deltaWorld.transformDirection(parentInverses[k]);
      }

      vals[k * 3] += deltaWorld.x;
      vals[k * 3 + 1] += deltaWorld.y;
      vals[k * 3 + 2] += deltaWorld.z;
    }
  }

  sampleMixer.uncacheRoot(model);
}

/**
 * Respaldo automático de skinning únicamente para GLBs antiguos exportados sin `gltf.skins`.
 * Si el GLB ya trae `SkinnedMesh` nativos (como `MikeAlger`), solo asegura `frustumCulled = false`.
 */
const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();
const _closest = new THREE.Vector3();

function distancePointToSegment(p, a, b) {
  _ab.subVectors(b, a);
  const lenSq = _ab.lengthSq();
  if (lenSq < 1e-10) return p.distanceTo(a);
  _ap.subVectors(p, a);
  const t = Math.max(0, Math.min(1, _ap.dot(_ab) / lenSq));
  _closest.copy(a).addScaledVector(_ab, t);
  return p.distanceTo(_closest);
}

function ensureSkinnedCharacterMeshes(model, animations) {
  if (!animations || animations.length === 0) return;

  let hasNativeSkinnedMesh = false;
  const plainMeshes = [];

  model.traverse((child) => {
    if (child.isSkinnedMesh) {
      hasNativeSkinnedMesh = true;
      child.frustumCulled = false;
    } else if (child.isMesh) {
      plainMeshes.push(child);
    }
  });

  if (hasNativeSkinnedMesh || plainMeshes.length === 0) {
    return;
  }

  model.updateMatrixWorld(true);
  const animatedNodeNames = new Set();
  for (const clip of animations) {
    for (const track of clip.tracks) {
      const dotIdx = track.name.indexOf('.');
      if (dotIdx > 0) animatedNodeNames.add(track.name.slice(0, dotIdx));
    }
  }

  const bones = [];
  model.traverse((child) => {
    if (!child.isMesh && animatedNodeNames.has(child.name)) {
      child.isBone = true;
      bones.push(child);
    }
  });

  if (bones.length < 6) return;

  const boneWorldPositions = bones.map((b) =>
    new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)
  );
  const segments = bones.map((bone, idx) => {
    const childBones = bone.children.filter((ch) => bones.includes(ch));
    const endPos =
      childBones.length > 0
        ? boneWorldPositions[bones.indexOf(childBones[0])]
        : boneWorldPositions[idx];
    const side = /left/i.test(bone.name) ? 1 : /right/i.test(bone.name) ? -1 : 0;
    return { idx, a: boneWorldPositions[idx], b: endPos, side };
  });

  const skeleton = new THREE.Skeleton(bones);
  const vWorld = new THREE.Vector3();

  for (const mesh of plainMeshes) {
    const parent = mesh.parent;
    const posAttr = mesh.geometry?.attributes?.position;
    if (!parent || !posAttr) continue;

    const vertexCount = posAttr.count;
    const skinIndices = new Uint16Array(vertexCount * 4);
    const skinWeights = new Float32Array(vertexCount * 4);

    for (let i = 0; i < vertexCount; i++) {
      vWorld.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      let best0 = 0;
      let best1 = 0;
      let d0 = Infinity;
      let d1 = Infinity;
      for (let s = 0; s < segments.length; s++) {
        const seg = segments[s];
        let d = distancePointToSegment(vWorld, seg.a, seg.b);
        if (seg.side === 1 && vWorld.x < -0.015) d += 0.25;
        else if (seg.side === -1 && vWorld.x > 0.015) d += 0.25;
        if (d < d0) {
          d1 = d0;
          best1 = best0;
          d0 = d;
          best0 = seg.idx;
        } else if (d < d1) {
          d1 = d;
          best1 = seg.idx;
        }
      }
      const w0 = 1 / Math.pow(d0 + 0.018, 3);
      const w1 = 1 / Math.pow(d1 + 0.018, 3);
      const sum = w0 + w1;
      skinIndices[i * 4] = best0;
      skinIndices[i * 4 + 1] = best1;
      skinWeights[i * 4] = w0 / sum;
      skinWeights[i * 4 + 1] = w1 / sum;
    }

    mesh.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
    mesh.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));

    const skinnedMesh = new THREE.SkinnedMesh(mesh.geometry, mesh.material);
    skinnedMesh.name = mesh.name;
    skinnedMesh.position.copy(mesh.position);
    skinnedMesh.quaternion.copy(mesh.quaternion);
    skinnedMesh.scale.copy(mesh.scale);
    skinnedMesh.castShadow = true;
    skinnedMesh.receiveShadow = true;
    skinnedMesh.frustumCulled = false;

    parent.remove(mesh);
    parent.add(skinnedMesh);
    skinnedMesh.updateMatrixWorld(true);
    skinnedMesh.bind(skeleton, skinnedMesh.matrixWorld);
  }
}

/**
 * Carga el personaje 3D desde `/models/character.glb`, alinea sus pies exactamente
 * en `Y = 0` (`+ MODEL_Y_OFFSET`), filtra el desplazamiento horizontal del hueso raíz
 * para eliminar teletransportes al cerrar bucles, y gestiona las 9 animaciones con
 * `THREE.AnimationMixer` usando transiciones suaves sin reiniciar pistas activas.
 */
export function createProgrammerCharacter({
  modelPath = `${import.meta.env.BASE_URL}models/character.glb`,
  facingOffsetY = 0,
} = {}) {
  const character = new THREE.Group();
  character.name = 'PlayerCharacter';

  const visualRoot = new THREE.Group();
  visualRoot.name = 'PlayerVisualRoot';
  character.add(visualRoot);

  const modelPivot = new THREE.Group();
  visualRoot.add(modelPivot);

  let fullScaledHeight = PLAYER_CONFIG.characterHeight;
  let currentEyeHeight = PLAYER_CONFIG.characterHeight * PLAYER_CONFIG.standingEyeRatio;
  let targetEyeHeight = currentEyeHeight;
  let isFirstPerson = false;

  // Estado de THREE.AnimationMixer y catálogo de las 9 acciones
  let mixer = null;
  const actions = {
    idle: null,
    walking: null,
    run: null,
    toCrouch: null,
    crouch: null,
    crouchWalk: null,
    crouchTo: null,
    runSlide: null,
    jump: null,
  };

  let activeAction = null;
  let activeKey = null;

  // Acciones salientes en `fadeOut` para detenerlas limpiamente cuando su peso llegue a 0
  const fadingOutActions = new Map();

  // Estado lógico actual recibido desde `controls.js`
  let desiredMoving = false;
  let desiredRunning = false;
  let desiredGrounded = true;
  let desiredCrouched = false;
  let desiredSliding = false;

  // Banderas de clips no cíclicos (`LoopOnce`)
  let isJumpClipActive = false;
  let isSlideClipActive = false;
  let isCrouchTransitionActive = false;

  let onSlideClipFinishedCallback = null;
  let walkPhase = 0;

  function hardStopAction(action) {
    if (!action) return;
    action.stopFading();
    action.stop();
    action.enabled = false;
    action.setEffectiveWeight(0);
    fadingOutActions.delete(action);
  }

  function getActionTimeScale(key) {
    return PLAYER_CONFIG.timeScale[key] ?? 1.0;
  }

  function isOneShotKey(key) {
    return (
      key === 'jump' ||
      key === 'runSlide' ||
      key === 'toCrouch' ||
      key === 'crouchTo'
    );
  }

  /**
   * Cambia suavemente a `nextKey` (crossFade de `0.12s - 0.15s`):
   * - Nunca llama a `reset()` ni `play()` si `nextKey` ya es la acción activa en bucle.
   * - Si una pista en bucle seguía desvaneciéndose (`isRunning()`) y el jugador vuelve a ella
   *   antes de que termine el `fadeOut`, retoma su reproducción continua sin reiniciar su tiempo (`reset()`).
   */
  function switchToAction(nextKey, duration = PLAYER_CONFIG.fadeDuration) {
    const nextAction = actions[nextKey];
    if (!nextAction || !mixer) return false;

    const oneShot = isOneShotKey(nextKey);

    // Si la animación en bucle ya es la activa, no reiniciar ni tocar sus pesos
    if (nextKey === activeKey && nextAction === activeAction && !oneShot) {
      return true;
    }

    const previousAction = activeAction;

    // 1. Detener acciones antiguas que no sean ni la saliente actual ni la entrante
    for (const action of Object.values(actions)) {
      if (action && action !== nextAction && action !== previousAction) {
        hardStopAction(action);
      }
    }

    // 2. Desvanecer suavemente (`fadeOut`) la acción saliente sin cortarla de golpe
    let hasOutgoingFade = false;
    if (previousAction && previousAction !== nextAction && previousAction.isRunning()) {
      const prevWeight = previousAction.getEffectiveWeight();
      if (duration > 0 && prevWeight > 0.01) {
        previousAction.stopFading();
        previousAction.setEffectiveWeight(prevWeight);
        previousAction.fadeOut(duration);
        fadingOutActions.set(previousAction, duration);
        hasOutgoingFade = true;
      } else {
        hardStopAction(previousAction);
      }
    }

    // 3. Activar o retomar `nextAction` con `fadeIn` suave
    fadingOutActions.delete(nextAction);
    const wasStillRunningMidFade = !oneShot && nextAction.isRunning();
    const resumeWeight = wasStillRunningMidFade
      ? nextAction.getEffectiveWeight()
      : 0;

    nextAction.stopFading();
    if (!wasStillRunningMidFade) {
      // Solo reiniciar desde t=0 si estaba detenida o si es una acción puntual (Jump / Slide / toCrouch)
      nextAction.reset();
    }

    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(getActionTimeScale(nextKey));

    if (hasOutgoingFade && duration > 0) {
      if (wasStillRunningMidFade && resumeWeight > 0.01) {
        // Interpolar desde su peso actual hasta 1 sin salto de pose ni reset de frame
        nextAction.setEffectiveWeight(1);
        nextAction._scheduleFading(duration, resumeWeight, 1);
      } else {
        nextAction.setEffectiveWeight(1);
        nextAction.fadeIn(duration);
      }
    } else {
      nextAction.setEffectiveWeight(1);
    }

    if (!nextAction.isRunning()) {
      nextAction.play();
    }

    activeAction = nextAction;
    activeKey = nextKey;
    return true;
  }

  /**
   * Determina la animación cíclica correspondiente al estado actual del jugador:
   * - Agachado + moviéndose -> `crouchWalk` ('Crouchwalk', o 'Crouch' si no existiera)
   * - Agachado + quieto     -> `crouch` ('Crouch')
   * - De pie + Shift + mov  -> `run` ('Run')
   * - De pie + moviéndose   -> `walking` ('Walking')
   * - De pie + quieto       -> `idle` ('Idle')
   */
  function resolveBaseLocomotionKey() {
    if (desiredCrouched) {
      if (desiredMoving && actions.crouchWalk) return 'crouchWalk';
      if (actions.crouch) return 'crouch';
    }
    if (desiredMoving) {
      if (desiredRunning && actions.run) return 'run';
      if (actions.walking) return 'walking';
      if (actions.run) return 'run';
    }
    return 'idle';
  }

  function transitionToBaseLocomotion(duration = PLAYER_CONFIG.fadeDuration) {
    const targetKey = resolveBaseLocomotionKey();
    if (actions[targetKey]) {
      switchToAction(targetKey, duration);
    }
  }

  loadGLBModel(modelPath)
    .then(({ model, animations }) => {
      console.log(
        '[Character GLB Clips]',
        animations.map((a) => a.name)
      );

      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      if (facingOffsetY !== 0) {
        model.rotation.y += facingOffsetY;
      }

      ensureSkinnedCharacterMeshes(model, animations);

      const clips = mapAnimationClips(animations);

      // 1. Filtrar el desplazamiento horizontal X/Z del hueso Hips / raíz para reproducción "in place"
      prepareClipsInPlace(model, animations, clips.idle);

      // 2. Configurar AnimationMixer y aplicar frame 0 de `Idle` ANTES de medir Box3,
      //    para medir la altura real de las suelas ya deformadas por el esqueleto
      if (animations && animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);

        const registerAction = (key, clip, loopOnce = false) => {
          if (!clip) return;
          const action = mixer.clipAction(clip);
          if (loopOnce) {
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
          } else {
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.clampWhenFinished = false;
          }
          hardStopAction(action);
          actions[key] = action;
        };

        registerAction('idle', clips.idle, false);
        registerAction('walking', clips.walking, false);
        registerAction('run', clips.run, false);
        registerAction('toCrouch', clips.toCrouch, true);
        registerAction('crouch', clips.crouch, false);
        registerAction('crouchWalk', clips.crouchWalk, false);
        registerAction('crouchTo', clips.crouchTo, true);
        registerAction('runSlide', clips.runSlide, true);
        registerAction('jump', clips.jump, true);

        // Aplicar pose inicial `Idle` para calcular el Box3 exacto con los pies en el suelo
        const poseAction = actions.idle || Object.values(actions).find(Boolean);
        if (poseAction) {
          poseAction.reset();
          poseAction.enabled = true;
          poseAction.setEffectiveWeight(1);
          poseAction.play();
          mixer.update(0);
        }
      }

      // 3. Calcular Box3 real de los vértices deformados (`SkinnedMesh`), escalar y apoyar pies en Y = 0
      const rawDeformedBox = computeDeformedCharacterBox(model);
      const rawSize = rawDeformedBox.getSize(new THREE.Vector3());

      if (rawSize.y > 0.0001) {
        const autoScale = PLAYER_CONFIG.characterHeight / rawSize.y;
        model.scale.multiplyScalar(autoScale);
      }

      const scaledDeformedBox = computeDeformedCharacterBox(model);
      const scaledCenter = scaledDeformedBox.getCenter(new THREE.Vector3());
      const scaledSize = scaledDeformedBox.getSize(new THREE.Vector3());

      // Centrar X/Z y alinear `min.y` exactamente a `Y = 0` (+ `PLAYER_CONFIG.modelYOffset`)
      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z;
      model.position.y += -scaledDeformedBox.min.y + PLAYER_CONFIG.modelYOffset;
      model.updateMatrixWorld(true);

      if (scaledSize.y > 0.2) {
        fullScaledHeight = scaledSize.y;
        currentEyeHeight = fullScaledHeight * PLAYER_CONFIG.standingEyeRatio;
        targetEyeHeight = currentEyeHeight;
      }

      modelPivot.add(model);
      visualRoot.visible = !isFirstPerson;

      if (mixer) {
        mixer.addEventListener('finished', (event) => {
          const finishedAction = event.action;

          if (actions.toCrouch && finishedAction === actions.toCrouch) {
            isCrouchTransitionActive = false;
            transitionToBaseLocomotion(PLAYER_CONFIG.fastFadeDuration);
            return;
          }

          if (actions.crouchTo && finishedAction === actions.crouchTo) {
            isCrouchTransitionActive = false;
            transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
            return;
          }

          if (actions.runSlide && finishedAction === actions.runSlide) {
            isSlideClipActive = false;
            desiredSliding = false;
            if (onSlideClipFinishedCallback) {
              onSlideClipFinishedCallback();
            }
            transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
            return;
          }

          if (actions.jump && finishedAction === actions.jump) {
            isJumpClipActive = false;
            transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
          }
        });

        // Dejar activa la animación inicial correspondiente sin reinicios posteriores
        const startKey = resolveBaseLocomotionKey();
        const startAction = actions[startKey] || actions.idle;
        if (startAction) {
          for (const act of Object.values(actions)) {
            if (act && act !== startAction) hardStopAction(act);
          }
          startAction.enabled = true;
          startAction.setEffectiveTimeScale(getActionTimeScale(startKey));
          startAction.setEffectiveWeight(1);
          if (!startAction.isRunning()) {
            startAction.play();
          }
          activeAction = startAction;
          activeKey = startKey;
        }
      }
    })
    .catch((error) => {
      console.error(`[Character] No se pudo cargar "${modelPath}":`, error);

      const fallbackMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 0.96, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x00ff88, roughness: 0.5 })
      );
      fallbackMesh.position.y = 0.7;
      fallbackMesh.castShadow = true;
      fallbackMesh.receiveShadow = true;
      modelPivot.add(fallbackMesh);
    });

  function setFirstPersonVisibility(nextFirstPerson) {
    isFirstPerson = Boolean(nextFirstPerson);
    visualRoot.visible = !isFirstPerson;
  }

  function getEffectiveClipDuration(key, fallbackSeconds = 1.1) {
    const action = actions[key];
    if (!action) return fallbackSeconds;
    const rawDuration = action.getClip().duration;
    const scale = Math.max(0.1, getActionTimeScale(key));
    return rawDuration / scale;
  }

  function setOnSlideFinished(callback) {
    onSlideClipFinishedCallback = typeof callback === 'function' ? callback : null;
  }

  /**
   * Evalúa cambios de estado (solo actúa cuando el estado objetivo cambia realmente).
   */
  function setAnimationState({
    isMoving = false,
    isRunning = false,
    isGrounded = true,
    isCrouched = false,
    isSliding = false,
    justJumped = false,
    justSlid = false,
    crouchTransition = null,
  } = {}) {
    const wasGrounded = desiredGrounded;

    desiredMoving = Boolean(isMoving);
    desiredRunning = Boolean(isRunning);
    desiredGrounded = Boolean(isGrounded);
    desiredCrouched = Boolean(isCrouched);
    desiredSliding = Boolean(isSliding);

    if (desiredSliding) {
      targetEyeHeight = fullScaledHeight * PLAYER_CONFIG.slideEyeRatio;
    } else if (desiredCrouched) {
      targetEyeHeight = fullScaledHeight * PLAYER_CONFIG.crouchEyeRatio;
    } else {
      targetEyeHeight = fullScaledHeight * PLAYER_CONFIG.standingEyeRatio;
    }

    if (!mixer) return;

    // 1. Salto (`Jump`)
    if (justJumped) {
      isSlideClipActive = false;
      isCrouchTransitionActive = false;
      if (actions.jump) {
        isJumpClipActive = true;
        switchToAction('jump', PLAYER_CONFIG.fastFadeDuration);
        return;
      }
    }

    if (isJumpClipActive) {
      if (!wasGrounded && desiredGrounded) {
        isJumpClipActive = false;
        transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
      }
      return;
    }

    // 2. Deslizamiento (`Slide`)
    if (justSlid) {
      isCrouchTransitionActive = false;
      if (actions.runSlide) {
        isSlideClipActive = true;
        switchToAction('runSlide', PLAYER_CONFIG.fastFadeDuration);
        return;
      }
    }

    if (isSlideClipActive) {
      if (!desiredSliding) {
        isSlideClipActive = false;
        transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
      }
      return;
    }

    // 3. Transiciones puntuales de agachado (`toCrouch` / `InCrouch` y `Crouchto`)
    if (crouchTransition === 'enter') {
      if (actions.toCrouch) {
        isCrouchTransitionActive = true;
        switchToAction('toCrouch', PLAYER_CONFIG.fastFadeDuration);
        return;
      }
      isCrouchTransitionActive = false;
      transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
      return;
    } else if (crouchTransition === 'exit') {
      if (actions.crouchTo) {
        isCrouchTransitionActive = true;
        switchToAction('crouchTo', PLAYER_CONFIG.fastFadeDuration);
        return;
      }
      isCrouchTransitionActive = false;
      transitionToBaseLocomotion(PLAYER_CONFIG.fadeDuration);
      return;
    }

    if (isCrouchTransitionActive) {
      return;
    }

    // 4. Locomoción cíclica: solo cambia cuando `targetKey !== activeKey`
    const targetKey = resolveBaseLocomotionKey();
    if (targetKey !== activeKey && actions[targetKey]) {
      switchToAction(targetKey, PLAYER_CONFIG.fadeDuration);
    }
  }

  /**
   * Actualiza el `AnimationMixer` limitando `delta` (`Math.min(delta, 0.05)`) para evitar
   * saltos bruscos de tiempo tras caídas de FPS o cambios de pestaña.
   */
  function update(delta) {
    const safeDelta = Math.min(Math.max(0, delta), PLAYER_CONFIG.maxAnimationDelta);

    currentEyeHeight = THREE.MathUtils.lerp(
      currentEyeHeight,
      targetEyeHeight,
      Math.min(1, safeDelta * 12)
    );

    if (mixer) {
      mixer.update(safeDelta);

      if (fadingOutActions.size > 0) {
        for (const [action, remaining] of fadingOutActions.entries()) {
          const nextRemaining = remaining - safeDelta;
          if (
            nextRemaining <= 0 ||
            !action.isRunning() ||
            action.getEffectiveWeight() <= 0.001
          ) {
            if (action !== activeAction) {
              hardStopAction(action);
            } else {
              fadingOutActions.delete(action);
            }
          } else {
            fadingOutActions.set(action, nextRemaining);
          }
        }
      }
      return;
    }

    if (desiredMoving && desiredGrounded) {
      walkPhase += safeDelta * 13.5;
      modelPivot.position.y = Math.abs(Math.sin(walkPhase)) * 0.044;
      modelPivot.rotation.z = Math.sin(walkPhase) * 0.04;
      modelPivot.rotation.x = THREE.MathUtils.lerp(
        modelPivot.rotation.x,
        0.045,
        Math.min(1, safeDelta * 10)
      );
    } else {
      const damping = Math.min(1, safeDelta * 12);
      modelPivot.position.y = THREE.MathUtils.lerp(modelPivot.position.y, 0, damping);
      modelPivot.rotation.z = THREE.MathUtils.lerp(modelPivot.rotation.z, 0, damping);
      modelPivot.rotation.x = THREE.MathUtils.lerp(modelPivot.rotation.x, 0, damping);
    }
  }

  function updateAnimation(isMoving, delta) {
    setAnimationState({ isMoving, isGrounded: desiredGrounded });
    update(delta);
  }

  return {
    group: character,
    get eyeHeight() {
      return currentEyeHeight;
    },
    setFirstPersonVisibility,
    getEffectiveClipDuration,
    setOnSlideFinished,
    setAnimationState,
    update,
    updateAnimation,
  };
}
