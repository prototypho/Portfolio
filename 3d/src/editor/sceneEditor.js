import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PANELS_CATALOG, getPanelPreset } from '../config/componentsData.js';
import { PREFAB_CATEGORIES } from '../world/prefabs.js';
import { BOARD_THEMES } from '../world/boardThemes.js';
import { VOXEL_PALETTE, createVoxelBuilderTool } from './voxelBuilderTool.js';
import { injectEditorStyles } from './editorStyles.js';

/**
 * Inicializa el Modo Editor / Decoración interactivo (EXCLUSIVO PARA DEV).
 * Separa claramente en pestañas:
 * 1) Modelos GLB (leídos de `/api/models`).
 * 2) Prefabs procedurales Three.js (organizados en submenús por categoría).
 * 3) Temas / Relleno procedural de la placa madre.
 */
export function initSceneEditor({
  scene,
  camera,
  renderer,
  container,
  character,
  boardState,
  layoutManager,
  themeManager,
  voxelSystem,
  controls,
  cameraController,
  interactionSystem,
}) {
  if (!import.meta.env.DEV) return null;

  injectEditorStyles();

  let isEditorActive = false;
  let selectedEntry = null;
  let isDraggingGizmo = false;

  const domElement = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  // 1. Cámara libre OrbitControls
  const orbitControls = new OrbitControls(camera, domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.08;
  orbitControls.maxDistance = 140;
  orbitControls.minDistance = 1.0;
  orbitControls.enabled = false;

  // 2. TransformControls
  const transformControls = new TransformControls(camera, domElement);
  transformControls.setSize(0.9);
  transformControls.enabled = false;
  const gizmoHelper = transformControls.getHelper();
  gizmoHelper.visible = false;
  scene.add(gizmoHelper);

  transformControls.addEventListener('dragging-changed', (event) => {
    isDraggingGizmo = Boolean(event.value);
    orbitControls.enabled = isEditorActive && !isDraggingGizmo;

    if (!isDraggingGizmo && selectedEntry) {
      layoutManager.updateObjectCollider(selectedEntry.id);
      updateStatusReadout();
    }
  });

  transformControls.addEventListener('objectChange', () => {
    if (selectedEntry) {
      layoutManager.updateObjectCollider(selectedEntry.id);
      updateStatusReadout();
      updateActivationRing();
    }
  });

  // Aro visual en el suelo (solo en Modo Editor) para previsualizar la distancia de activación del Panel de Información
  const ringPoints = [];
  const RING_SEGMENTS = 64;
  for (let i = 0; i <= RING_SEGMENTS; i++) {
    const theta = (i / RING_SEGMENTS) * Math.PI * 2;
    ringPoints.push(new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)));
  }
  const activationRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPoints),
    new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  activationRing.name = 'DevEditorActivationRing';
  activationRing.visible = false;
  scene.add(activationRing);

  // 3. Interfaz del Editor con pestañas separadas (GLB | Prefabs | Temas)
  const devPill = document.createElement('button');
  devPill.type = 'button';
  devPill.className = 'dev-editor-pill';
  devPill.innerHTML = `<kbd>E</kbd> <span>Modo Editor (DEV)</span>`;
  devPill.addEventListener('click', () => setEditorActive(true));

  const panel = document.createElement('aside');
  panel.className = 'dev-editor-panel';
  panel.innerHTML = `
    <div class="dev-editor__header">
      <div class="dev-editor__title-wrap">
        <span class="dev-editor__tag">DEV</span>
        <h3 class="dev-editor__title">Modo Decoración</h3>
      </div>
      <button type="button" class="dev-editor__close" data-action="close" title="Salir (E)">Salir [E]</button>
    </div>

    <div class="dev-editor__toolbar">
      <button type="button" class="dev-editor__tool-btn is-active" data-mode="translate">Mover (G/T)</button>
      <button type="button" class="dev-editor__tool-btn" data-mode="rotate">Rotar (R)</button>
      <button type="button" class="dev-editor__tool-btn" data-mode="scale">Escalar (S)</button>
    </div>

    <div class="dev-editor__actions-row">
      <button type="button" class="dev-editor__tool-btn" data-action="deselect" disabled>Soltar (Esc)</button>
      <button type="button" class="dev-editor__tool-btn dev-editor__tool-btn--danger" data-action="delete" disabled>Borrar (Del)</button>
    </div>

    <div class="dev-editor__tabs" role="tablist">
      <button type="button" class="dev-editor__tab-btn is-active" data-tab="glb">GLB</button>
      <button type="button" class="dev-editor__tab-btn" data-tab="prefabs">Prefabs</button>
      <button type="button" class="dev-editor__tab-btn" data-tab="blocks">Bloques</button>
      <button type="button" class="dev-editor__tab-btn" data-tab="themes">Temas</button>
    </div>

    <div class="dev-editor__scroll">
      <!-- Pestaña 1: Modelos GLB dinámicos (/api/models) -->
      <div class="dev-editor__tab-pane is-active" data-pane="glb">
        <div class="dev-editor__section-header">
          <p class="dev-editor__section-title">Archivos en public/models/</p>
          <button
            type="button"
            class="dev-editor__refresh-btn"
            data-action="refresh-catalog"
            title="Volver a escanear public/models/"
          >↻ Actualizar</button>
        </div>
        <div class="dev-editor__catalog" data-role="catalog"></div>
        <form class="dev-editor__custom-form" data-role="custom-form">
          <input
            type="text"
            class="dev-editor__input"
            placeholder="/models/archivo.glb"
            aria-label="Ruta personalizada en /models/"
          />
          <button type="submit" class="dev-editor__tool-btn">+ Añadir</button>
        </form>
      </div>

      <!-- Pestaña 2: Prefabs procedurales por categoría y submenús -->
      <div class="dev-editor__tab-pane" data-pane="prefabs">
        <p class="dev-editor__section-title">Prefabs 3D Procedurales (Three.js)</p>
        <div class="dev-editor__catalog" data-role="prefabs-categories"></div>
      </div>

      <!-- Pestaña 3: Constructor de Bloques Voxel (InstancedMesh) -->
      <div class="dev-editor__tab-pane" data-pane="blocks">
        <div class="dev-editor__section-header">
          <p class="dev-editor__section-title">Constructor Voxel</p>
          <span class="dev-editor__tag"><span data-role="voxel-count">0</span> bloques</span>
        </div>

        <div class="dev-editor__voxel-card">
          <div class="dev-editor__field-row">
            <span class="dev-editor__field-label">Tamaño de cuadrícula</span>
            <div class="dev-editor__segmented-2">
              <button type="button" class="dev-editor__tool-btn is-active" data-voxel-grid="1">1.0u (Estándar)</button>
              <button type="button" class="dev-editor__tool-btn" data-voxel-grid="0.5">0.5u (Fino)</button>
            </div>
          </div>

          <div class="dev-editor__field-row">
            <span class="dev-editor__field-label">Tipo de material</span>
            <div class="dev-editor__segmented-3">
              <button type="button" class="dev-editor__tool-btn is-active" data-voxel-mat="matte">Mate</button>
              <button type="button" class="dev-editor__tool-btn" data-voxel-mat="metallic">Metálico</button>
              <button type="button" class="dev-editor__tool-btn" data-voxel-mat="neon">Neón</button>
            </div>
          </div>

          <div class="dev-editor__field-row">
            <div class="dev-editor__color-row">
              <span class="dev-editor__field-label">Color del bloque</span>
              <input
                type="color"
                class="dev-editor__color-picker"
                data-role="voxel-color-input"
                value="#00ff88"
                title="Selector de color libre"
              />
            </div>
            <div class="dev-editor__palette" data-role="voxel-palette"></div>
          </div>

          <div class="dev-editor__voxel-help">
            <strong>Clic izq.:</strong> Colocar bloque en la cara apuntada<br />
            <strong>Clic der.</strong> o <strong>Shift + Clic izq.:</strong> Eliminar bloque
          </div>

          <button
            type="button"
            class="dev-editor__tool-btn dev-editor__tool-btn--danger"
            data-action="clear-voxels-ask"
          >Limpiar bloques</button>

          <div class="dev-editor__confirm-row" data-role="clear-voxels-confirm">
            <button
              type="button"
              class="dev-editor__tool-btn dev-editor__tool-btn--danger"
              data-action="clear-voxels-yes"
            >¿Confirmar borrar todos?</button>
            <button
              type="button"
              class="dev-editor__tool-btn"
              data-action="clear-voxels-no"
            >Cancelar</button>
          </div>
        </div>
      </div>

      <!-- Pestaña 4: Temas / Relleno de la placa madre -->
      <div class="dev-editor__tab-pane" data-pane="themes">
        <p class="dev-editor__section-title">Ambiente y Relleno de Placa</p>
        <div class="dev-editor__themes-list" data-role="themes-list"></div>
      </div>

      <!-- Lista común de objetos colocados por el usuario (GLB + Prefabs) -->
      <div>
        <p class="dev-editor__section-title">Objetos colocados (<span data-role="count">0</span>)</p>
        <div class="dev-editor__placed-list" data-role="placed-list"></div>
      </div>

      <!-- Nueva sección: Panel de Información por proximidad (object.userData.infoPanel) -->
      <div class="dev-editor__interaction-card dev-editor__interaction-card--info" data-role="info-panel-card">
        <p class="dev-editor__section-title" style="margin:0; color:#7dd3fc;">
          Panel de Información
        </p>

        <label class="dev-editor__toggle-row" data-role="info-toggle-row">
          <span class="dev-editor__toggle-label">Mostrar panel al acercarse</span>
          <span class="dev-editor__switch">
            <input type="checkbox" data-role="info-enabled" />
            <span class="dev-editor__switch-track"></span>
          </span>
        </label>

        <div class="dev-editor__info-fields is-disabled" data-role="info-fields">
          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">Título</label>
            <input
              type="text"
              class="dev-editor__input"
              data-role="info-title"
              placeholder="Ej. Servidor Central"
              disabled
            />
          </div>

          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">Descripción corta</label>
            <textarea
              rows="2"
              class="dev-editor__textarea"
              data-role="info-desc"
              placeholder="Escribe la información que verá el jugador al acercarse..."
              disabled
            ></textarea>
          </div>

          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">URL de enlace o acción (opcional)</label>
            <input
              type="text"
              class="dev-editor__input"
              data-role="info-url"
              placeholder="https://ejemplo.com"
              disabled
            />
          </div>

          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">Distancia de activación (m / unidades)</label>
            <div class="dev-editor__distance-control">
              <input
                type="range"
                min="0.5"
                max="20"
                step="0.5"
                value="3"
                class="dev-editor__range"
                data-role="info-distance-range"
                disabled
              />
              <input
                type="number"
                min="0.5"
                max="35"
                step="0.5"
                value="3"
                class="dev-editor__input"
                data-role="info-distance"
                disabled
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Configuración avanzada/catálogo existente (panelId) del objeto seleccionado -->
      <div class="dev-editor__interaction-card" data-role="interaction-card">
        <p class="dev-editor__section-title" style="margin:0; color:var(--neon-green);">
          Plantilla de Catálogo (panelId)
        </p>
        <div class="dev-editor__field-row">
          <label class="dev-editor__field-label">Vincular a panel (panelId)</label>
          <select class="dev-editor__select" data-role="int-preset">
            <option value="">Sin panel (decoración / luz propia)</option>
            ${Object.values(PANELS_CATALOG)
              .map(
                (p) =>
                  `<option value="${p.panelId}">${p.panelId} — ${p.name}</option>`
              )
              .join('')}
            <option value="__custom__">Personalizado...</option>
          </select>
        </div>

        <div class="dev-editor__interaction-fields" data-role="int-fields">
          <div class="dev-editor__field-grid">
            <div class="dev-editor__field-row">
              <label class="dev-editor__field-label">panelId</label>
              <input
                type="text"
                class="dev-editor__input"
                data-role="int-panel-id"
                placeholder="ej. gpu_info"
              />
            </div>
            <div class="dev-editor__field-row">
              <label class="dev-editor__field-label">Distancia</label>
              <input
                type="number"
                step="0.2"
                min="0.5"
                max="35"
                class="dev-editor__input"
                data-role="int-distance"
                value="5.0"
              />
            </div>
          </div>

          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">Título (label)</label>
            <input
              type="text"
              class="dev-editor__input"
              data-role="int-label"
              placeholder="ej. Tarjeta Gráfica"
            />
          </div>

          <div class="dev-editor__field-row">
            <label class="dev-editor__field-label">Descripción opcional (vacío = usar del panelId)</label>
            <input
              type="text"
              class="dev-editor__input"
              data-role="int-desc"
              placeholder="Texto personalizado opcional..."
            />
          </div>
        </div>
      </div>
    </div>

    <div class="dev-editor__status" data-role="status">Elige un GLB, Prefab o Tema.</div>

    <div class="dev-editor__shortcuts">
      <kbd>G</kbd>/<kbd>T</kbd> Mover · <kbd>R</kbd> Rotar · <kbd>S</kbd> Escalar · <kbd>Del</kbd> Borrar · <kbd>Esc</kbd> Soltar
    </div>

    <div class="dev-editor__footer-btns">
      <button type="button" class="dev-editor__save-btn" data-action="save-scene" title="Guardar directamente en public/scene-layout.json">
        Guardar escena
      </button>
      <button type="button" class="dev-editor__export-btn" data-action="export" title="Descargar copia de scene-layout.json">
        Exportar JSON
      </button>
    </div>
  `;

  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  container.appendChild(devPill);
  container.appendChild(panel);

  const catalogEl = panel.querySelector('[data-role="catalog"]');
  const prefabsCategoriesEl = panel.querySelector('[data-role="prefabs-categories"]');
  const themesListEl = panel.querySelector('[data-role="themes-list"]');
  const placedListEl = panel.querySelector('[data-role="placed-list"]');
  const countEl = panel.querySelector('[data-role="count"]');
  const statusEl = panel.querySelector('[data-role="status"]');
  const customForm = panel.querySelector('[data-role="custom-form"]');
  const customInput = customForm.querySelector('input');
  const deselectBtn = panel.querySelector('[data-action="deselect"]');
  const deleteBtn = panel.querySelector('[data-action="delete"]');
  const modeButtons = Array.from(panel.querySelectorAll('[data-mode]'));
  const tabButtons = Array.from(panel.querySelectorAll('[data-tab]'));
  const tabPanes = Array.from(panel.querySelectorAll('[data-pane]'));

  const infoPanelCardEl = panel.querySelector('[data-role="info-panel-card"]');
  const infoToggleRowEl = panel.querySelector('[data-role="info-toggle-row"]');
  const infoEnabledCheckbox = panel.querySelector('[data-role="info-enabled"]');
  const infoFieldsEl = panel.querySelector('[data-role="info-fields"]');
  const infoTitleInput = panel.querySelector('[data-role="info-title"]');
  const infoDescInput = panel.querySelector('[data-role="info-desc"]');
  const infoUrlInput = panel.querySelector('[data-role="info-url"]');
  const infoDistanceRange = panel.querySelector('[data-role="info-distance-range"]');
  const infoDistanceInput = panel.querySelector('[data-role="info-distance"]');

  const interactionCardEl = panel.querySelector('[data-role="interaction-card"]');
  const intPresetSelect = panel.querySelector('[data-role="int-preset"]');
  const intFieldsEl = panel.querySelector('[data-role="int-fields"]');
  const intPanelIdInput = panel.querySelector('[data-role="int-panel-id"]');
  const intDistanceInput = panel.querySelector('[data-role="int-distance"]');
  const intLabelInput = panel.querySelector('[data-role="int-label"]');
  const intDescInput = panel.querySelector('[data-role="int-desc"]');

  // Referencias UI del Constructor de Bloques Voxel
  const voxelCountEl = panel.querySelector('[data-role="voxel-count"]');
  const voxelPaletteEl = panel.querySelector('[data-role="voxel-palette"]');
  const voxelColorInput = panel.querySelector('[data-role="voxel-color-input"]');
  const voxelGridBtns = Array.from(panel.querySelectorAll('[data-voxel-grid]'));
  const voxelMatBtns = Array.from(panel.querySelectorAll('[data-voxel-mat]'));
  const clearVoxelsAskBtn = panel.querySelector('[data-action="clear-voxels-ask"]');
  const clearVoxelsConfirmRow = panel.querySelector('[data-role="clear-voxels-confirm"]');
  const clearVoxelsYesBtn = panel.querySelector('[data-action="clear-voxels-yes"]');
  const clearVoxelsNoBtn = panel.querySelector('[data-action="clear-voxels-no"]');

  let activeTabId = 'glb';

  function updateVoxelCountUI() {
    if (voxelCountEl && voxelSystem) {
      voxelCountEl.textContent = String(voxelSystem.count);
    }
  }

  const voxelBuilder = voxelSystem
    ? createVoxelBuilderTool({
        scene,
        camera,
        domElement,
        voxelSystem,
        boardState,
        layoutGroup: layoutManager.layoutGroup,
        onBlocksChanged: (action) => {
          updateVoxelCountUI();
          setStatus(
            action === 'added'
              ? `Bloque colocado (${voxelSystem.count} en escena).`
              : `Bloque eliminado (${voxelSystem.count} en escena).`
          );
        },
      })
    : null;

  // Inicializar paleta de colores de bloques
  const swatchButtons = [];
  function syncActiveColorUI(hex) {
    const lower = hex.toLowerCase();
    voxelColorInput.value = lower;
    for (const sw of swatchButtons) {
      sw.classList.toggle('is-active', sw.dataset.hex.toLowerCase() === lower);
    }
  }

  VOXEL_PALETTE.forEach((item, idx) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'dev-editor__swatch';
    if (idx === 0) sw.classList.add('is-active');
    sw.style.backgroundColor = item.hex;
    sw.title = `${item.name} (${item.hex})`;
    sw.dataset.hex = item.hex;
    sw.addEventListener('click', () => {
      voxelBuilder?.setColor(item.hex);
      syncActiveColorUI(item.hex);
    });
    swatchButtons.push(sw);
    voxelPaletteEl.appendChild(sw);
  });

  voxelColorInput.addEventListener('input', () => {
    voxelBuilder?.setColor(voxelColorInput.value);
    syncActiveColorUI(voxelColorInput.value);
  });

  for (const btn of voxelGridBtns) {
    btn.addEventListener('click', () => {
      const size = parseFloat(btn.dataset.voxelGrid);
      voxelBuilder?.setGridSize(size);
      for (const b of voxelGridBtns) {
        b.classList.toggle('is-active', b === btn);
      }
      setStatus(`Cuadrícula de bloques: ${size}u`);
    });
  }

  for (const btn of voxelMatBtns) {
    btn.addEventListener('click', () => {
      const matType = btn.dataset.voxelMat;
      voxelBuilder?.setMaterialType(matType);
      for (const b of voxelMatBtns) {
        b.classList.toggle('is-active', b === btn);
      }
    });
  }

  // Confirmación en 2 pasos para "Limpiar bloques"
  clearVoxelsAskBtn.addEventListener('click', () => {
    if (!voxelSystem || voxelSystem.count === 0) {
      setStatus('No hay bloques para limpiar.');
      return;
    }
    clearVoxelsAskBtn.style.display = 'none';
    clearVoxelsConfirmRow.classList.add('is-visible');
  });

  function hideClearVoxelsConfirm() {
    clearVoxelsConfirmRow.classList.remove('is-visible');
    clearVoxelsAskBtn.style.display = '';
  }

  clearVoxelsNoBtn.addEventListener('click', () => {
    hideClearVoxelsConfirm();
  });

  clearVoxelsYesBtn.addEventListener('click', () => {
    voxelSystem?.clearAllBlocks();
    updateVoxelCountUI();
    hideClearVoxelsConfirm();
    setStatus('Todos los bloques han sido eliminados.');
  });

  // Navegación entre pestañas (GLB | Prefabs | Bloques | Temas)
  function switchTab(tabId) {
    activeTabId = tabId;
    for (const btn of tabButtons) {
      btn.classList.toggle('is-active', btn.dataset.tab === tabId);
    }
    for (const pane of tabPanes) {
      pane.classList.toggle('is-active', pane.dataset.pane === tabId);
    }

    hideClearVoxelsConfirm();

    const inBlocksMode = isEditorActive && activeTabId === 'blocks';
    voxelBuilder?.setActive(inBlocksMode);

    if (inBlocksMode) {
      // Desacoplar gizmo de objetos mientras se construye con bloques
      selectEntry(null);
      setStatus('Modo Bloques activo: clic izq. coloca, clic der. borra.');
    }
  }

  for (const btn of tabButtons) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }

  function setStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', isError);
  }

  function updateStatusReadout() {
    if (!selectedEntry) {
      deselectBtn.disabled = true;
      deleteBtn.disabled = true;
      return;
    }
    deselectBtn.disabled = false;
    deleteBtn.disabled = false;
    const p = selectedEntry.root.position;
    setStatus(
      `${selectedEntry.id} → [${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}]`
    );
  }

  function renderPlacedList() {
    const entries = layoutManager.getEntries();
    countEl.textContent = String(entries.length);
    placedListEl.innerHTML = '';

    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'color:#6b7280; font-size:0.75rem;';
      empty.textContent = 'Ningún objeto colocado aún.';
      placedListEl.appendChild(empty);
      return;
    }

    for (const entry of entries) {
      const row = document.createElement('div');
      row.className = 'dev-editor__placed-item';
      if (selectedEntry?.id === entry.id) {
        row.classList.add('is-selected');
      }

      const leftWrap = document.createElement('span');
      const kindBadge = document.createElement('span');
      const isPrefab = entry.itemType === 'prefab';
      kindBadge.className = `dev-editor__kind-tag ${
        isPrefab ? 'dev-editor__kind-tag--prefab' : ''
      }`;
      kindBadge.textContent = isPrefab ? 'PREFAB' : 'GLB';

      const label = document.createElement('span');
      const hasAutoInfo = Boolean(entry.root.userData?.infoPanel?.enabled);
      const hasInt = Boolean(entry.interactableTarget);
      const prefix = hasAutoInfo ? '💬 ' : hasInt ? '⚡ ' : '';
      label.textContent = `${prefix}${entry.id}`;

      leftWrap.appendChild(kindBadge);
      leftWrap.appendChild(label);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'dev-editor__placed-del';
      del.title = 'Eliminar objeto';
      del.textContent = '×';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteEntry(entry);
      });

      row.addEventListener('click', () => selectEntry(entry));
      row.appendChild(leftWrap);
      row.appendChild(del);
      placedListEl.appendChild(row);
    }
  }

  function setTransformMode(mode) {
    transformControls.setMode(mode);
    for (const btn of modeButtons) {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    }
  }

  function updateActivationRing() {
    const info = selectedEntry?.root?.userData?.infoPanel;
    if (!isEditorActive || !selectedEntry || !info?.enabled) {
      activationRing.visible = false;
      return;
    }

    const pos = selectedEntry.root.position;
    const box = selectedEntry.colliderBox;
    let baseHalfRadius = 0;
    if (box && !box.isEmpty()) {
      const sx = (box.max.x - box.min.x) * 0.5;
      const sz = (box.max.z - box.min.z) * 0.5;
      baseHalfRadius = Math.max(sx, sz);
    }

    const dist = Number(info.distance) > 0 ? Number(info.distance) : 3;
    const ringRadius = Math.max(0.4, baseHalfRadius + dist);
    const groundH = boardState.getHeightAt(pos.x, pos.z);
    const ringY = (Number.isFinite(groundH) ? groundH : pos.y) + 0.06;

    activationRing.position.set(pos.x, ringY, pos.z);
    activationRing.scale.set(ringRadius, 1, ringRadius);
    activationRing.visible = true;
  }

  function setInfoFieldsEnabledUI(isEnabled) {
    infoToggleRowEl.classList.toggle('is-checked', isEnabled);
    infoFieldsEl.classList.toggle('is-disabled', !isEnabled);
    infoTitleInput.disabled = !isEnabled;
    infoDescInput.disabled = !isEnabled;
    infoUrlInput.disabled = !isEnabled;
    infoDistanceRange.disabled = !isEnabled;
    infoDistanceInput.disabled = !isEnabled;
  }

  function syncInfoPanelForm(entry) {
    if (!entry) {
      infoPanelCardEl.classList.remove('is-visible');
      updateActivationRing();
      return;
    }

    infoPanelCardEl.classList.add('is-visible');
    const info = entry.root.userData?.infoPanel || null;
    const isEnabled = Boolean(info?.enabled);
    const dist = Number(info?.distance) > 0 ? Number(info.distance) : 3;

    infoEnabledCheckbox.checked = isEnabled;
    infoTitleInput.value = info?.title ?? '';
    infoDescInput.value = info?.description ?? '';
    infoUrlInput.value = info?.url ?? '';
    infoDistanceInput.value = String(dist);
    infoDistanceRange.value = String(THREE.MathUtils.clamp(dist, 0.5, 20));

    setInfoFieldsEnabledUI(isEnabled);
    updateActivationRing();
  }

  function applyInfoPanelFromForm({ focusTitleIfEmpty = false } = {}) {
    if (!selectedEntry) return;

    const enabled = Boolean(infoEnabledCheckbox.checked);
    setInfoFieldsEnabledUI(enabled);

    const parsedDist = parseFloat(infoDistanceInput.value);
    const distance = Number.isFinite(parsedDist) && parsedDist > 0 ? parsedDist : 3;
    infoDistanceRange.value = String(THREE.MathUtils.clamp(distance, 0.5, 20));

    const title = infoTitleInput.value;
    const description = infoDescInput.value;
    const url = infoUrlInput.value;

    const hasAnyContent =
      enabled ||
      title.trim() !== '' ||
      description.trim() !== '' ||
      url.trim() !== '';

    if (hasAnyContent) {
      layoutManager.setObjectInfoPanel(selectedEntry.id, {
        enabled,
        title,
        description,
        url,
        distance,
      });
    } else {
      layoutManager.setObjectInfoPanel(selectedEntry.id, null);
    }

    updateActivationRing();
    renderPlacedList();

    if (enabled) {
      setStatus(
        `Panel activo en ${selectedEntry.id} (distancia: ${distance}m).`
      );
      if (focusTitleIfEmpty && !title.trim()) {
        infoTitleInput.focus();
      }
    } else {
      setStatus(`Panel al acercarse desactivado en ${selectedEntry.id}.`);
    }
  }

  infoEnabledCheckbox.addEventListener('change', () => {
    applyInfoPanelFromForm({ focusTitleIfEmpty: infoEnabledCheckbox.checked });
  });

  for (const fieldEl of [infoTitleInput, infoDescInput, infoUrlInput]) {
    fieldEl.addEventListener('input', () => applyInfoPanelFromForm());
  }

  infoDistanceRange.addEventListener('input', () => {
    infoDistanceInput.value = infoDistanceRange.value;
    applyInfoPanelFromForm();
  });

  infoDistanceInput.addEventListener('input', () => {
    applyInfoPanelFromForm();
  });

  function syncInteractionForm(entry) {
    if (!entry) {
      interactionCardEl.classList.remove('is-visible');
      return;
    }

    interactionCardEl.classList.add('is-visible');
    const resolved =
      entry.interactableTarget?.type !== 'toggle_light' ? entry.interactableTarget : null;
    const raw =
      entry.interaction && typeof entry.interaction === 'object' ? entry.interaction : null;

    if (!resolved) {
      intPresetSelect.value = '';
      intFieldsEl.classList.remove('is-visible');
      intPanelIdInput.value = '';
      intLabelInput.value = '';
      intDistanceInput.value = '5.0';
      intDescInput.value = '';
      return;
    }

    const panelId = raw?.panelId ?? resolved.panelId ?? '';
    if (panelId && PANELS_CATALOG[panelId]) {
      intPresetSelect.value = panelId;
    } else {
      intPresetSelect.value = '__custom__';
    }

    intFieldsEl.classList.add('is-visible');
    intPanelIdInput.value = panelId;
    intLabelInput.value = raw?.label ?? resolved.name ?? '';
    intDistanceInput.value = String(raw?.distance ?? resolved.dist ?? 5.0);
    intDescInput.value = raw?.desc ?? '';
  }

  function applyInteractionFromForm() {
    if (!selectedEntry) return;

    const presetVal = intPresetSelect.value;
    if (!presetVal) {
      // Si es una lámpara con luz propia, dejar `undefined` conserva su encendido/apagado;
      // si es un GLB con auto-link por nombre, `false` desactiva el panel.
      const nextVal = selectedEntry.toggleLightFn ? undefined : false;
      layoutManager.setObjectInteraction(selectedEntry.id, nextVal);
      intFieldsEl.classList.remove('is-visible');
      renderPlacedList();
      setStatus(`Sin panel asignado en ${selectedEntry.id}.`);
      return;
    }

    intFieldsEl.classList.add('is-visible');

    const panelId = intPanelIdInput.value.trim();
    const label = intLabelInput.value.trim();
    const distNum = parseFloat(intDistanceInput.value);
    const distance = Number.isFinite(distNum) && distNum > 0 ? distNum : 5.0;
    const desc = intDescInput.value.trim();

    const nextInteraction = {
      label: label || getPanelPreset(panelId)?.name || selectedEntry.id,
      distance,
      panelId,
    };
    if (desc) {
      nextInteraction.desc = desc;
    }

    layoutManager.setObjectInteraction(selectedEntry.id, nextInteraction);
    renderPlacedList();
    setStatus(`Vinculado ${selectedEntry.id} → ${panelId || nextInteraction.label}`);
  }

  intPresetSelect.addEventListener('change', () => {
    if (!selectedEntry) return;
    const val = intPresetSelect.value;
    if (!val) {
      applyInteractionFromForm();
      return;
    }

    if (val !== '__custom__') {
      const preset = getPanelPreset(val);
      intPanelIdInput.value = val;
      if (preset) {
        intLabelInput.value = preset.name;
        intDistanceInput.value = String(preset.defaultDistance ?? 5.0);
      }
    } else if (PANELS_CATALOG[intPanelIdInput.value]) {
      intPanelIdInput.value = '';
    }

    applyInteractionFromForm();
  });

  for (const inputEl of [intPanelIdInput, intDistanceInput, intLabelInput, intDescInput]) {
    inputEl.addEventListener('input', () => {
      if (PANELS_CATALOG[intPanelIdInput.value.trim()]) {
        intPresetSelect.value = intPanelIdInput.value.trim();
      } else {
        intPresetSelect.value = '__custom__';
      }
      applyInteractionFromForm();
    });
  }

  function selectEntry(entry) {
    selectedEntry = entry || null;
    if (selectedEntry && isEditorActive) {
      transformControls.attach(selectedEntry.root);
      gizmoHelper.visible = true;
      updateStatusReadout();
    } else {
      transformControls.detach();
      gizmoHelper.visible = false;
      deselectBtn.disabled = true;
      deleteBtn.disabled = true;
      setStatus('Ningún objeto seleccionado.');
    }
    syncInfoPanelForm(selectedEntry);
    syncInteractionForm(selectedEntry);
    renderPlacedList();
  }

  function deleteEntry(entry) {
    if (!entry) return;
    const wasSelected = selectedEntry?.id === entry.id;
    if (wasSelected) {
      transformControls.detach();
      gizmoHelper.visible = false;
      selectedEntry = null;
      syncInfoPanelForm(null);
      syncInteractionForm(null);
    }
    layoutManager.removeObject(entry.id);
    deselectBtn.disabled = !selectedEntry;
    deleteBtn.disabled = !selectedEntry;
    setStatus(`Eliminado: ${entry.id}`);
    renderPlacedList();
  }

  function computeSpawnPosition() {
    const centerGround = boardState.getHeightAt(0, 0);
    const planeY = Number.isFinite(centerGround) ? centerGround : 0;

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const ray = new THREE.Ray(camera.position.clone(), camDir);
    const hitPoint = new THREE.Vector3();

    let targetX = 0;
    let targetZ = 0;

    if (ray.intersectPlane(plane, hitPoint) && camera.position.distanceTo(hitPoint) < 85) {
      const { bounds } = boardState;
      targetX = THREE.MathUtils.clamp(hitPoint.x, bounds.minX, bounds.maxX);
      targetZ = THREE.MathUtils.clamp(hitPoint.z, bounds.minZ, bounds.maxZ);
    }

    const surfaceH = boardState.getHeightAt(targetX, targetZ);
    const targetY = Number.isFinite(surfaceH) ? surfaceH : planeY;

    return [targetX, targetY, targetZ];
  }

  async function spawnCatalogModel(modelPath) {
    const cleanPath = modelPath.startsWith('/') ? modelPath : `${import.meta.env.BASE_URL}models/${modelPath}`;
    setStatus(`Cargando ${cleanPath}...`);

    try {
      const position = computeSpawnPosition();
      const entry = await layoutManager.addObject({
        model: cleanPath,
        position,
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
      });

      const initialSize = entry.colliderBox.getSize(new THREE.Vector3());
      const maxDim = Math.max(initialSize.x, initialSize.y, initialSize.z);
      if (maxDim > 16 || (maxDim > 0 && maxDim < 0.2)) {
        const fitScale = Number((6.0 / maxDim).toFixed(4));
        entry.root.scale.setScalar(fitScale);
        layoutManager.updateObjectCollider(entry.id);
      }

      selectEntry(entry);
    } catch (error) {
      console.error(`[SceneEditor] No se pudo colocar "${cleanPath}":`, error);
      setStatus(error?.message || `Error al cargar ${cleanPath}`, true);
    }
  }

  function spawnProceduralPrefab(prefabId) {
    try {
      const position = computeSpawnPosition();
      const entry = layoutManager.addPrefab({
        prefabId,
        position,
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
      });
      selectEntry(entry);
    } catch (error) {
      console.error(`[SceneEditor] No se pudo crear prefab "${prefabId}":`, error);
      setStatus(error?.message || `Error al crear prefab ${prefabId}`, true);
    }
  }

  // Poblar submenús desplegables de Prefabs por categoría
  function renderPrefabCategories() {
    prefabsCategoriesEl.innerHTML = '';

    PREFAB_CATEGORIES.forEach((cat, idx) => {
      const details = document.createElement('details');
      details.className = 'dev-editor__accordion';
      if (idx === 0) details.open = true;

      const summary = document.createElement('summary');
      summary.className = 'dev-editor__accordion-summary';
      summary.innerHTML = `
        <span>${cat.name} (${cat.items.length})</span>
        <span class="dev-editor__accordion-arrow">▸</span>
      `;

      const grid = document.createElement('div');
      grid.className = 'dev-editor__prefab-grid';

      for (const item of cat.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dev-editor__prefab-btn';
        btn.innerHTML = `
          <span class="dev-editor__prefab-title">${item.name}</span>
          <span class="dev-editor__prefab-id">${item.prefabId}</span>
        `;
        btn.addEventListener('click', () => spawnProceduralPrefab(item.prefabId));
        grid.appendChild(btn);
      }

      details.appendChild(summary);
      details.appendChild(grid);
      prefabsCategoriesEl.appendChild(details);
    });
  }

  // Poblar botones de Temas / Relleno de la placa madre
  function renderThemeButtons() {
    themesListEl.innerHTML = '';
    const activeTheme = themeManager?.currentTheme || 'standard';

    for (const theme of BOARD_THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dev-editor__theme-btn';
      btn.classList.toggle('is-active', theme.id === activeTheme);
      btn.innerHTML = `
        <div class="dev-editor__theme-top">
          <span>${theme.name}</span>
          <span class="dev-editor__theme-badge">● ACTIVO</span>
        </div>
        <span class="dev-editor__theme-desc">${theme.description}</span>
      `;
      btn.addEventListener('click', () => {
        if (!themeManager) return;
        themeManager.applyTheme(theme.id);
        renderThemeButtons();
        setStatus(`Tema aplicado: ${theme.name}`);
      });
      themesListEl.appendChild(btn);
    }
  }

  renderPrefabCategories();
  renderThemeButtons();

  async function refreshModelsCatalog({ silentStatus = false } = {}) {
    if (!import.meta.env.DEV) return;

    try {
      const response = await fetch('/api/models', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const models = await response.json();
      catalogEl.innerHTML = '';

      if (!Array.isArray(models) || models.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.style.cssText = 'color:#6b7280; font-size:0.75rem;';
        emptyMsg.textContent = 'No hay archivos .glb en public/models/.';
        catalogEl.appendChild(emptyMsg);
        return;
      }

      for (const item of models) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dev-editor__model-btn';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'dev-editor__model-name';
        nameSpan.textContent = item.name || item.file;

        const pathSpan = document.createElement('span');
        pathSpan.className = 'dev-editor__model-path';
        pathSpan.textContent = item.model;

        btn.appendChild(nameSpan);
        btn.appendChild(pathSpan);
        btn.addEventListener('click', () => {
          spawnCatalogModel(item.model);
        });
        catalogEl.appendChild(btn);
      }

      if (!silentStatus) {
        setStatus(`Catálogo actualizado (${models.length} modelos .glb).`);
      }
    } catch (error) {
      console.error('[SceneEditor] Error al obtener /api/models:', error);
      setStatus('No se pudo actualizar /api/models.', true);
    }
  }

  panel.querySelector('[data-action="refresh-catalog"]').addEventListener('click', () => {
    refreshModelsCatalog({ silentStatus: false });
  });

  customForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = customInput.value.trim();
    if (!val) return;
    const normalized = val.endsWith('.glb') ? val : `${val}.glb`;
    spawnCatalogModel(normalized);
    customInput.value = '';
  });

  panel.querySelector('[data-action="close"]').addEventListener('click', () => {
    setEditorActive(false);
  });

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => setTransformMode(btn.dataset.mode));
  }

  deselectBtn.addEventListener('click', () => selectEntry(null));
  deleteBtn.addEventListener('click', () => {
    if (selectedEntry) deleteEntry(selectedEntry);
  });

  function buildCurrentSerializedLayout() {
    const activeTheme = themeManager?.currentTheme || 'standard';
    const blocks = voxelSystem ? voxelSystem.serializeBlocks() : [];
    return layoutManager.serializeLayout({
      theme: activeTheme,
      blocks,
    });
  }

  // Guardar directamente en `public/scene-layout.json` (endpoint DEV `/api/save-layout`)
  panel.querySelector('[data-action="save-scene"]').addEventListener('click', async () => {
    const serialized = buildCurrentSerializedLayout();
    try {
      const response = await fetch('/api/save-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serialized),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `HTTP ${response.status}`);
      }
      setStatus(
        `Guardado en scene-layout.json (${serialized.objects.length} obj, ${serialized.blocks.length} bloques).`
      );
    } catch (error) {
      console.error('[SceneEditor] Error al guardar layout:', error);
      setStatus('No se pudo guardar directo; usa Exportar JSON.', true);
    }
  });

  // Exportar y descargar `scene-layout.json` (incluyendo `"theme"`, objetos con `userData.infoPanel` y `"blocks"`)
  panel.querySelector('[data-action="export"]').addEventListener('click', () => {
    const serialized = buildCurrentSerializedLayout();
    const jsonString = `${JSON.stringify(serialized, null, 2)}\n`;
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'scene-layout.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setStatus(
      `Exportado scene-layout.json (${serialized.objects.length} obj, ${serialized.blocks.length} bloques).`
    );
  });

  // 4. Selección de objetos (GLB y Prefabs) con Raycaster en el canvas
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerStartedOnGizmo = false;

  domElement.addEventListener('pointerdown', (event) => {
    if (!isEditorActive || activeTabId === 'blocks' || event.button !== 0) return;
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
    pointerStartedOnGizmo = Boolean(isDraggingGizmo || transformControls.axis !== null);
  });

  domElement.addEventListener('pointerup', (event) => {
    if (!isEditorActive || activeTabId === 'blocks' || event.button !== 0) return;
    if (pointerStartedOnGizmo || isDraggingGizmo || transformControls.axis !== null) {
      return;
    }

    const moveDist = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY);
    if (moveDist > 5) return;

    const rect = domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(layoutManager.layoutGroup.children, true);

    if (hits.length > 0) {
      const hitEntry = layoutManager.getEntryByObject(hits[0].object);
      if (hitEntry) {
        selectEntry(hitEntry);
        return;
      }
    }

    selectEntry(null);
  });

  // 5. Activación/desactivación del Modo Editor con `E` y atajos de teclado
  function setEditorActive(nextActive) {
    isEditorActive = Boolean(nextActive);

    if (isEditorActive) {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }

      controls.setEnabled(false);
      cameraController.setEnabled(false);
      interactionSystem.setEnabled(false);

      const charPos = character.group.position;
      orbitControls.target.set(charPos.x, charPos.y + 0.8, charPos.z);
      if (camera.position.distanceTo(orbitControls.target) < 2.2) {
        camera.position.set(charPos.x, charPos.y + 6, charPos.z + 9);
      }
      orbitControls.update();
      orbitControls.enabled = true;

      transformControls.enabled = true;
      if (selectedEntry) {
        transformControls.attach(selectedEntry.root);
        gizmoHelper.visible = true;
      }

      refreshModelsCatalog({ silentStatus: true });
      renderThemeButtons();
      renderPlacedList();
      updateVoxelCountUI();
      updateActivationRing();
      voxelBuilder?.setActive(activeTabId === 'blocks');
      panel.classList.add('is-open');
      devPill.classList.add('is-active');
    } else {
      voxelBuilder?.setActive(false);
      hideClearVoxelsConfirm();
      activationRing.visible = false;
      transformControls.detach();
      transformControls.enabled = false;
      gizmoHelper.visible = false;
      orbitControls.enabled = false;

      panel.classList.remove('is-open');
      devPill.classList.remove('is-active');

      controls.setEnabled(true);
      cameraController.setEnabled(true);
      interactionSystem.setEnabled(true);
    }
  }

  window.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      document.activeElement?.isContentEditable
    ) {
      if (event.key === 'Escape') {
        document.activeElement.blur();
      }
      return;
    }

    const key = event.key.toLowerCase();

    if ((event.code === 'KeyE' || key === 'e') && !event.repeat) {
      if (document.body.classList.contains('is-preloading')) return;
      event.preventDefault();
      setEditorActive(!isEditorActive);
      return;
    }

    if (!isEditorActive) return;

    if (key === 'g' || key === 't') {
      setTransformMode('translate');
    } else if (key === 'r') {
      setTransformMode('rotate');
    } else if (key === 's') {
      setTransformMode('scale');
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      if (selectedEntry) {
        event.preventDefault();
        deleteEntry(selectedEntry);
      }
    } else if (event.key === 'Escape') {
      selectEntry(null);
    }
  });

  function refreshAll() {
    renderThemeButtons();
    renderPlacedList();
    updateVoxelCountUI();
  }

  function update() {
    if (isEditorActive && orbitControls.enabled) {
      orbitControls.update();
    }
  }

  return {
    get isActive() {
      return isEditorActive;
    },
    setEditorActive,
    refreshList: refreshAll,
    update,
  };
}
