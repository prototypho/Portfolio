import * as THREE from 'three';
import './style.css';

import { loadingManager } from './utils/modelLoader.js';
import { createMotherboardWorld } from './world/motherboard.js';
import { createSceneLayoutManager } from './world/sceneLayout.js';
import { createBoardThemeManager } from './world/boardThemes.js';
import { createVoxelSystem } from './world/voxelSystem.js';
import { createEnvironment } from './environment.js';
import { createProgrammerCharacter } from './entities/character.js';
import { createControls } from './systems/controls.js';
import { createCameraController } from './systems/cameraController.js';
import { createInteractionSystem } from './systems/interaction.js';
import { createHUD } from './ui/hud.js';
import { createLoadingScreen } from './ui/loadingScreen.js';
import { createFloatingQR } from './world/floatingQR.js';
import { createTextDecalSystem } from './world/textDecalSystem.js';
import { createMobileControls } from './controls/mobileControls.js';

// 1. Escena, cámara y renderizador
const appContainer = document.getElementById('app') || document.body;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.06,
  1400
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
appContainer.appendChild(renderer.domElement);

// 2. Interfaz HUD (Panel de info + Badge flotante [F] + Controles <kbd>)
let interactionSystem = null;
const hud = createHUD({
  container: appContainer,
  onCloseInfo: () => interactionSystem?.clearClickedSelection(),
  onPromptInteract: () => interactionSystem?.openProximityPanel(),
});
// Ocultar el indicador pequeño legacy porque la pantalla de precarga completa cubre todo el inicio
hud.hideLoader();

// 3. Pantalla de precarga a pantalla completa vinculada a `THREE.LoadingManager`
let controls = null;
let cameraController = null;

const loadingScreen = createLoadingScreen({
  loadingManager,
  renderer,
  scene,
  camera,
  topRightContainer: hud.topBar,
  onBeforeCompile: () => {
    // Asegurar que la cámara apunte exactamente al personaje antes de `renderer.compile(scene, camera)`
    cameraController?.update(0.016);
  },
  onEnterExperience: () => {
    // Activar controles de movimiento, cámara e interacción únicamente cuando el usuario entra
    controls?.setEnabled(true);
    cameraController?.setInputEnabled(true);
    interactionSystem?.setEnabled(true);
  },
});

// 4. Entorno cósmico + rejilla frontal y personaje programador
const environment = createEnvironment(scene);
const walkableColliders = [];
const character = createProgrammerCharacter();
scene.add(character.group);
const floatingQR = createFloatingQR(scene, {
  loadingManager,
  qrImageUrl: `${import.meta.env.BASE_URL}assets/qr.png`,
  linkUrl: 'https://www.jr-developer.de/card.html',
  labelText: 'Scan / Kontakt',
  scale: 2.5,     // [AJUSTABLE] Más grande (antes era 1.0)
  offsetX: -10.2,     // Negativo = más cerca del centro/ventilador, Positivo = más a la derecha
  offsetY: 4.4,   // [AJUSTABLE] Altura sobre la placa
  offsetZ: 0,
});
floatingQR.setCamera(camera);

// 5. Escenario principal: carga `/models/motherboard.glb`, autoescala y calcula colisiones reales
let themeManager = null;

const { boardState, interactables, lights, syncPlaceholdersWithLinkedPanels } =
  createMotherboardWorld(scene, {
    onLoaded: ({ box, centerSurfaceY, spawnY }) => {
      environment.alignVentToBoard(box, centerSurfaceY);
      themeManager?.refreshOnBoardReady(centerSurfaceY);
      floatingQR.alignToBoard(box, centerSurfaceY);
      if (loadingScreen.isActive) {
        // Dejar al personaje plantado directamente sobre la placa detrás del overlay
        controls?.placeOnCenterSurface(centerSurfaceY);
      } else {
        controls?.spawnAboveCenter(spawnY);
      }
    },
    onError: () => {
      hud.showLoaderError('No se pudo cargar /models/motherboard.glb');
    },
  });

// 6. Sistema de bloques Voxel (`THREE.InstancedMesh`), objetos y temas (DEV y Producción)
const voxelSystem = createVoxelSystem({ scene });
let layoutManager = null;

themeManager = createBoardThemeManager({
  scene,
  lights,
  boardState,
  staticColliders: environment.colliders,
  getUserEntries: () => (layoutManager ? layoutManager.getEntries() : []),
});

layoutManager = createSceneLayoutManager({
  scene,
  staticColliders: environment.colliders,
  walkableColliders,
  onLayoutChange: (linkedPanels) => syncPlaceholdersWithLinkedPanels(linkedPanels),
  onThemeLoaded: (savedTheme) => themeManager.applyTheme(savedTheme),
  onBlocksLoaded: (savedBlocks) => voxelSystem.loadBlocks(savedBlocks),
});
const layoutLoadPromise = layoutManager.loadLayoutFromJSON(`${import.meta.env.BASE_URL}scene-layout.json`);

// 7. Sistemas de cámara (3ra / 1ra persona con tecla V), controles e interacción
cameraController = createCameraController({
  camera,
  character,
  domElement: renderer.domElement,
  onModeChange: (isFirstPerson) => hud.updateCameraMode(isFirstPerson),
});

controls = createControls({
  character,
  interactables,
  staticColliders: environment.colliders,
  walkableColliders,
  voxelSystem,
  boardState,
});

interactionSystem = createInteractionSystem({
  scene,
  camera,
  domElement: renderer.domElement,
  character,
  interactables,
  layoutManager,
  hud,
});
const textDecals = createTextDecalSystem({
  scene,
  camera,
  domElement: renderer.domElement,
});

// Mantener controles pausados mientras la pantalla de precarga está visible
if (loadingScreen.isActive) {
  controls.setEnabled(false);
  cameraController.setInputEnabled(false);
  interactionSystem.setEnabled(false);
}

const mobileControls = createMobileControls({ domElement: renderer.domElement, isBlocked: () => loadingScreen.isActive });

// 8. Modo Editor / Decoración (EXCLUSIVO PARA DESARROLLO: eliminado por completo en producción)
let sceneEditor = null;
if (import.meta.env.DEV) {
  import('./editor/sceneEditor.js').then(({ initSceneEditor }) => {
    sceneEditor = initSceneEditor({
      scene,
      camera,
      renderer,
      container: appContainer,
      character,
      boardState,
      layoutManager,
      themeManager,
      voxelSystem,
      controls,
      cameraController,
      interactionSystem,
    });
    layoutLoadPromise.then(() => sceneEditor?.refreshList());
  });
}

// 9. Ajuste responsivo de ventana
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 10. Bucle principal independiente de los FPS
const MAX_FRAME_DELTA = 0.05; // [AJUSTABLE] Tope máximo de delta por frame (evita saltos bruscos de animación/física)
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  // Limitar delta máximo (0.05s) para evitar tirones por caídas de FPS o cambio de pestaña
  const delta = Math.min(clock.getDelta(), MAX_FRAME_DELTA);

  environment.update(delta);
  floatingQR.update(delta);
  textDecals.update(delta);
  controls.update(delta, cameraController.isFirstPerson);
  character.update(delta);
  interactionSystem.update();
  cameraController.update(delta);
  mobileControls.update();

  if (import.meta.env.DEV) {
    sceneEditor?.update();
    // Si tu editor no expone isActive, puedes alternarlo con la tecla T más abajo
    const editorOpen = Boolean(sceneEditor?.isActive && !loadingScreen.isActive);
    textDecals.setVisible(editorOpen);
  }

  renderer.render(scene, camera);
}

animate();
