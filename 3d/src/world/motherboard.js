import * as THREE from 'three';
import { BOARD_CONFIG, COMPONENTS_DATA } from '../config/componentsData.js';
import { loadGLBModel } from '../utils/modelLoader.js';
import { buildSurfaceCollider } from './surfaceCollider.js';

/**
 * Configura la iluminación mejorada (HemisphereLight + DirectionalLights),
 * carga y autoescala `/models/motherboard.glb` apoyando su base en Y = 0,
 * y gestiona opcionalmente los cubos placeholder legacy si están habilitados.
 */
export function createMotherboardWorld(scene, { onProgress, onLoaded, onError } = {}) {
  // 1. Niebla atmosférica sutil en negro grafito e iluminación con reflejos plateados y dorados
  //    (calibrada para mantener total nitidez y visibilidad sobre character.glb y la placa base)
  scene.fog = new THREE.FogExp2(0x0a0a0c, 0.0024); // [AJUSTABLE] Densidad sutil de bruma de horizonte

  const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x141418, 0.8); // [AJUSTABLE] Luz ambiental blanca/plata y suelo grafito
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(0xd8dee9, 0.56); // [AJUSTABLE] Contraluz plateada/silver para relieves metálicos
  fillLight.position.set(-32, 26, -26);
  scene.add(fillLight);

  const goldRimLight = new THREE.DirectionalLight(0xf0c954, 0.34); // [AJUSTABLE] Reflejo cálido dorado sutil en bordes
  goldRimLight.position.set(-14, 20, 34);
  scene.add(goldRimLight);

  const dirLight = new THREE.DirectionalLight(0xfff7e6, 1.5); // [AJUSTABLE] Luz principal cálida limpia con sombras
  dirLight.position.set(28, 48, 24);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 135;
  const shadowExtent = 38;
  dirLight.shadow.camera.left = -shadowExtent;
  dirLight.shadow.camera.right = shadowExtent;
  dirLight.shadow.camera.top = shadowExtent;
  dirLight.shadow.camera.bottom = -shadowExtent;
  // Bias ajustado para evitar shadow acne en mallas doubleSided del GLB
  dirLight.shadow.bias = -0.0006;
  dirLight.shadow.normalBias = 0.045;
  scene.add(dirLight);

  // Estado dinámico de límites y colisión superficial de la placa
  const defaultHalf = BOARD_CONFIG.targetShortSide / 2 - BOARD_CONFIG.margin;
  const boardRoot = new THREE.Group();
  boardRoot.name = 'MotherboardRoot';

  const boardState = {
    isReady: false,
    boardRoot,
    centerSurfaceY: 0.67,
    bounds: {
      minX: -defaultHalf,
      maxX: defaultHalf,
      minZ: -defaultHalf,
      maxZ: defaultHalf,
    },
    getHeightAt: () => 0,
    sampleFootprint: () => ({ hasSurface: true, surfaceY: 0 }),
  };

  // 2. Cubos placeholder opcionales (desactivados por defecto cuando `showPlaceholders` es `false`)
  const shouldCreatePlaceholders = Boolean(BOARD_CONFIG.showPlaceholders);
  const interactables = shouldCreatePlaceholders
    ? COMPONENTS_DATA.map((data) => {
        const material = new THREE.MeshStandardMaterial({
          color: data.color,
          roughness: 0.38,
          metalness: 0.18,
        });

        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...data.size), material);
        mesh.position.set(...data.pos);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.componentId = data.id;

        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(data.size[0] + 0.3, 0.06, data.size[2] + 0.3),
          new THREE.MeshStandardMaterial({ color: 0x0f1713, roughness: 0.8 })
        );
        pad.position.set(data.pos[0], 0.03, data.pos[2]);
        pad.receiveShadow = true;
        scene.add(pad);
        scene.add(mesh);

        return {
          ...data,
          isPlaceholder: true,
          active: true,
          mesh,
          pad,
          box: new THREE.Box3().setFromObject(mesh),
          isHighlighted: false,
        };
      })
    : [];

  /**
   * Si `showPlaceholders === 'auto'`, oculta automáticamente cualquier cubo placeholder
   * cuyo `panelId` ya esté vinculado a un modelo `.glb` real en `scene-layout.json`.
   */
  function syncPlaceholdersWithLinkedPanels(linkedPanelIds = new Set()) {
    if (BOARD_CONFIG.showPlaceholders !== 'auto') return;
    for (const item of interactables) {
      const isReplacedByRealModel = Boolean(item.panelId && linkedPanelIds.has(item.panelId));
      item.active = !isReplacedByRealModel;
      item.mesh.visible = item.active;
      item.pad.visible = item.active;
      if (item.active) {
        item.box.setFromObject(item.mesh);
      } else {
        item.box.makeEmpty();
      }
    }
  }

  // 3. Carga del modelo 3D real `/models/motherboard.glb`
  scene.add(boardRoot);

  loadGLBModel(BOARD_CONFIG.modelPath, { onProgress })
    .then(({ model }) => {
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      model.updateMatrixWorld(true);
      const initialBox = new THREE.Box3().setFromObject(model);
      const initialSize = initialBox.getSize(new THREE.Vector3());

      const minHorizontal = Math.max(0.0001, Math.min(initialSize.x, initialSize.z));
      const maxHorizontal = Math.max(0.0001, Math.max(initialSize.x, initialSize.z));
      const autoScale = Math.min(
        BOARD_CONFIG.targetShortSide / minHorizontal,
        BOARD_CONFIG.targetMaxSide / maxHorizontal
      );

      model.scale.multiplyScalar(autoScale);
      model.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());

      model.position.x -= scaledCenter.x;
      model.position.z -= scaledCenter.z;
      model.position.y -= scaledBox.min.y;
      model.updateMatrixWorld(true);

      const finalBox = new THREE.Box3().setFromObject(model);
      boardRoot.add(model);

      const surfaceCollider = buildSurfaceCollider(model, finalBox);

      boardState.bounds = {
        minX: finalBox.min.x + BOARD_CONFIG.margin,
        maxX: finalBox.max.x - BOARD_CONFIG.margin,
        minZ: finalBox.min.z + BOARD_CONFIG.margin,
        maxZ: finalBox.max.z - BOARD_CONFIG.margin,
      };
      boardState.getHeightAt = surfaceCollider.getHeightAt;
      boardState.sampleFootprint = surfaceCollider.sampleFootprint;
      boardState.isReady = true;

      for (const item of interactables) {
        const h = surfaceCollider.getHeightAt(item.pos[0], item.pos[2]);
        const surfaceY = Number.isFinite(h) ? h : 0;
        item.pad.position.y = surfaceY + 0.03;
        item.mesh.position.y = surfaceY + item.size[1] / 2;
        if (item.active !== false) {
          item.box.setFromObject(item.mesh);
        }
      }

      const centerSample = surfaceCollider.sampleFootprint(0, 0);
      const centerSurfaceY = centerSample.hasSurface ? centerSample.surfaceY : finalBox.max.y;
      boardState.centerSurfaceY = centerSurfaceY;
      const spawnY = centerSurfaceY + 1.25;

      if (onLoaded) {
        onLoaded({
          box: finalBox,
          centerSurfaceY,
          spawnY,
        });
      }
    })
    .catch((error) => {
      console.error(
        '[MotherboardWorld] No se pudo inicializar motherboard.glb; activando superficie de respaldo en Y = 0.',
        error
      );

      const fallbackFloor = new THREE.Mesh(
        new THREE.BoxGeometry(45, 0.3, 45),
        new THREE.MeshStandardMaterial({ color: 0x18261f, roughness: 0.8 })
      );
      fallbackFloor.position.y = -0.1;
      fallbackFloor.receiveShadow = true;
      boardRoot.add(fallbackFloor);
      boardState.isReady = true;

      if (onError) {
        onError(error);
      }
    });

  return {
    boardState,
    interactables,
    lights: { hemiLight, fillLight, dirLight },
    syncPlaceholdersWithLinkedPanels,
  };
}

/**
 * Inyecta un uniform aditivo `uHighlightGlow` en materiales que ya usan `emissiveMap`
 * (como `ramen_vending_machine.glb`), para sumar el brillo naranja a todo el chasis
 * sin apagar ni oscurecer las pantallas/luces propias de su textura emisiva.
 */
function ensureEmissiveMapHighlightUniform(mat) {
  if (mat.userData.__highlightUniform) {
    return mat.userData.__highlightUniform;
  }

  const uniform = { value: new THREE.Color(0x000000) };
  mat.userData.__highlightUniform = uniform;

  const prevOnBeforeCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) prevOnBeforeCompile(shader, renderer);
    shader.uniforms.uHighlightGlow = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uHighlightGlow;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHighlightGlow;'
      );
  };

  mat.customProgramCacheKey = () => 'emissive-map-additive-highlight';
  mat.needsUpdate = true;
  return uniform;
}

/**
 * Actualiza el estado visual (color/brillo) de un componente placeholder o modelo `.glb`
 * preservando las texturas y materiales emisivos originales que traiga el `.glb`.
 */
export function setComponentHighlight(item, highlighted) {
  if (item.isHighlighted === highlighted) return;
  item.isHighlighted = highlighted;

  const targetHex = highlighted ? item.highlightColor ?? 0xd4af37 : item.color ?? 0xd4af37;
  const targetObject = item.mesh || item.root;
  if (!targetObject) return;

  if (targetObject.isMesh && targetObject.material && item.isPlaceholder) {
    targetObject.material.color.setHex(targetHex);
    targetObject.material.emissive.setHex(highlighted ? targetHex : 0x000000);
    targetObject.material.emissiveIntensity = highlighted ? 0.22 : 0;
  } else {
    const traversedMaterials = new Set();
    targetObject.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of materials) {
        if (!mat.emissive || traversedMaterials.has(mat)) continue;
        traversedMaterials.add(mat);

        // Si el modelo tiene una textura emisiva propia (`emissiveMap`), sumar el brillo
        // naranja aditivamente en el shader para no oscurecer sus luces ni bloquear el chasis.
        if (mat.emissiveMap) {
          const glowUniform = ensureEmissiveMapHighlightUniform(mat);
          if (highlighted) {
            glowUniform.value.setHex(targetHex).multiplyScalar(0.28);
          } else {
            glowUniform.value.setHex(0x000000);
          }
          continue;
        }

        if (mat.userData.__origEmissiveHex === undefined) {
          mat.userData.__origEmissiveHex = mat.emissive.getHex();
          mat.userData.__origEmissiveIntensity = mat.emissiveIntensity ?? 1;
        }
        if (highlighted) {
          mat.emissive.setHex(targetHex);
          mat.emissiveIntensity = 0.28;
        } else {
          mat.emissive.setHex(mat.userData.__origEmissiveHex);
          mat.emissiveIntensity = mat.userData.__origEmissiveIntensity;
        }
      }
    });
  }
}
