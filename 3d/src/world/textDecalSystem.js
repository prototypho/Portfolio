import * as THREE from 'three';

const STORAGE_KEY = 'jr3d_custom_texts_v1';

/**
 * Sistema ligero de Textos 3D / Decals para colocar sobre cualquier superficie
 * (suelo, carteles o caras de objetos) sin tocar sceneEditor.js.
 */
export function createTextDecalSystem({
    scene,
    camera,
    domElement,
    enabledInProd = true, // true = se ven los textos guardados en producción también
} = {}) {
    const group = new THREE.Group();
    group.name = 'CustomTextDecals';
    scene.add(group);

    const items = []; // { id, mesh, data, baseIntensity }
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let placementMode = false;
    let pendingConfig = null;
    let elapsed = 0;

    // --- Creación de textura y material ---
    function buildTextMesh(data) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        const lines = String(data.text || 'TEXTO').split('\n');
        const fontSize = 96;
        const paddingX = 64;
        const paddingY = 48;
        const lineHeight = fontSize * 1.25;

        ctx.font = `bold ${fontSize}px sans-serif`;
        const maxLineWidth = Math.max(
            ...lines.map((l) => ctx.measureText(l).width),
            200
        );

        canvas.width = Math.min(2048, Math.ceil(maxLineWidth + paddingX * 2));
        canvas.height = Math.min(1024, Math.ceil(lines.length * lineHeight + paddingY * 2));

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const color = data.color || '#d4af37';
        const isNeon = data.style === 'neon' || data.style === 'neon-pulse';

        if (isNeon) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 28;
        }

        ctx.fillStyle = color;
        const startY = canvas.height / 2 - ((lines.length - 1) * lineHeight) / 2;
        lines.forEach((line, idx) => {
            ctx.fillText(line, canvas.width / 2, startY + idx * lineHeight);
        });

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;

        const aspect = canvas.width / canvas.height;
        const scale = Number(data.scale) || 1.2;
        const height = scale * 0.8;
        const width = height * aspect;

        const geo = new THREE.PlaneGeometry(width, height);

        let mat;
        if (data.style === 'metallic') {
            mat = new THREE.MeshStandardMaterial({
                map: texture,
                transparent: true,
                depthWrite: false,
                metalness: 0.95,
                roughness: 0.2,
                side: THREE.DoubleSide,
            });
        } else if (isNeon) {
            mat = new THREE.MeshStandardMaterial({
                map: texture,
                emissiveMap: texture,
                emissive: new THREE.Color(color),
                emissiveIntensity: 1.8,
                transparent: true,
                depthWrite: false,
                roughness: 0.3,
                metalness: 0.1,
                side: THREE.DoubleSide,
            });
        } else {
            // solid
            mat = new THREE.MeshStandardMaterial({
                map: texture,
                transparent: true,
                depthWrite: false,
                roughness: 0.9,
                metalness: 0.0,
                side: THREE.DoubleSide,
            });
        }

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(data.position.x, data.position.y, data.position.z);
        mesh.rotation.set(data.rotation.x, data.rotation.y, data.rotation.z);
        mesh.userData.textDecalId = data.id;
        return mesh;
    }

    function addText(data, persist = true) {
        const entry = {
            id: data.id || `txt_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            text: data.text || 'TEXTO',
            color: data.color || '#d4af37',
            style: data.style || 'solid', // 'solid' | 'metallic' | 'neon' | 'neon-pulse'
            scale: Number(data.scale) || 1.2,
            position: { ...data.position },
            rotation: { ...data.rotation },
        };

        const mesh = buildTextMesh(entry);
        group.add(mesh);
        items.push({ id: entry.id, mesh, data: entry });

        if (persist) save();
        return entry;
    }

    function removeLast() {
        const last = items.pop();
        if (!last) return;
        group.remove(last.mesh);
        last.mesh.geometry?.dispose();
        last.mesh.material?.map?.dispose();
        last.mesh.material?.dispose();
        save();
    }

    function clearAll() {
        while (items.length > 0) removeLast();
    }

    function rotateLast(axis, deg) {
        const last = items[items.length - 1];
        if (!last) return;
        const rad = THREE.MathUtils.degToRad(deg);
        if (axis === 'z') last.mesh.rotation.z += rad;
        if (axis === 'y') last.mesh.rotation.y += rad;
        if (axis === 'x') last.mesh.rotation.x += rad;
        last.data.rotation = {
            x: last.mesh.rotation.x,
            y: last.mesh.rotation.y,
            z: last.mesh.rotation.z,
        };
        save();
    }

    function save() {
        try {
            const payload = items.map((i) => i.data);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch (e) {
            console.warn('No se pudo guardar los textos en localStorage:', e);
        }
    }

    function load() {
        if (!enabledInProd && !import.meta.env.DEV) return;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
                list.forEach((d) => addText(d, false));
            }
        } catch (e) {
            console.warn('No se pudieron cargar los textos:', e);
        }
    }

    // --- Colocación por clic sobre cualquier superficie ---
    function onPointerDown(event) {
        if (!placementMode || !pendingConfig) return;
        if (event.target !== domElement) return;

        const rect = domElement.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const targets = scene.children.filter(
            (obj) => obj !== group && obj.visible
        );
        const hits = raycaster.intersectObjects(targets, true);
        if (hits.length === 0) return;

        const hit = hits[0];
        const normal = hit.face
            ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
            : new THREE.Vector3(0, 1, 0);

        const pos = hit.point.clone().addScaledVector(normal, 0.03);
        const dummy = new THREE.Object3D();
        dummy.position.copy(pos);

        const orient = pendingConfig.orientation || 'auto';
        const spinRad = THREE.MathUtils.degToRad(Number(pendingConfig.spin) || 0);

        if (orient === 'floor' || (orient === 'auto' && Math.abs(normal.y) > 0.7)) {
            // Acostado plano en el suelo mirando hacia arriba y legible desde la cámara
            dummy.rotation.set(-Math.PI / 2, 0, spinRad);
        } else if (orient === 'front') {
            dummy.rotation.set(0, 0, spinRad);
        } else if (orient === 'back') {
            dummy.rotation.set(0, Math.PI, spinRad);
        } else if (orient === 'right') {
            dummy.rotation.set(0, Math.PI / 2, spinRad);
        } else if (orient === 'left') {
            dummy.rotation.set(0, -Math.PI / 2, spinRad);
        } else {
            // Auto para paredes / objetos inclinados
            dummy.lookAt(pos.clone().add(normal));
            dummy.rotateZ(spinRad);
        }

        addText({
            ...pendingConfig,
            position: { x: pos.x, y: pos.y, z: pos.z },
            rotation: { x: dummy.rotation.x, y: dummy.rotation.y, z: dummy.rotation.z },
        });

        placementMode = false;
        domElement.style.cursor = '';
    }

    domElement.addEventListener('pointerdown', onPointerDown);
    load();

    // --- Panel flotante mínimo (SOLO en modo DEV) ---
    let uiPanel = null;
    if (import.meta.env.DEV) {
        uiPanel = createMiniUI({
            onStartPlace: (cfg) => {
                pendingConfig = cfg;
                placementMode = true;
                domElement.style.cursor = 'crosshair';
            },
            onRotateLast: (axis, deg) => rotateLast(axis, deg),
            onUndo: () => removeLast(),
            onClear: () => clearAll(),
        });
        // Arranca oculto para no salir nunca en la pantalla de carga ni en modo normal
        uiPanel.style.display = 'none';
    }

    function setVisible(visible) {
        if (!uiPanel) return;
        uiPanel.style.display = visible ? 'block' : 'none';
        if (!visible && placementMode) {
            placementMode = false;
            domElement.style.cursor = '';
        }
    }

    return {
        group,
        addText,
        removeLast,
        clearAll,
        setVisible,
        update(delta) {
            elapsed += delta;
            for (const item of items) {
                if (item.data.style === 'neon-pulse') {
                    const pulse = 1.15 + (Math.sin(elapsed * 3.2) * 0.5 + 0.5) * 1.45;
                    item.mesh.material.emissiveIntensity = pulse;
                }
            }
        },
        dispose() {
            domElement.removeEventListener('pointerdown', onPointerDown);
            uiPanel?.remove();
        },
    };
}

function createMiniUI({ onStartPlace, onRotateLast, onUndo, onClear }) {
    const wrap = document.createElement('div');
    wrap.style.cssText = `
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    bottom: 16px;
    z-index: 9999;
    background: rgba(10, 10, 12, 0.92);
    border: 1px solid #d4af37;
    border-radius: 10px;
    padding: 10px 12px;
    color: #f8fafc;
    font-family: sans-serif;
    font-size: 12px;
    width: 280px;
    backdrop-filter: blur(8px);
    box-shadow: 0 8px 24px rgba(0,0,0,0.45);
    display: none;
  `;

    wrap.innerHTML = `
    <div style="color:#d4af37;font-weight:bold;margin-bottom:6px;letter-spacing:.5px;">TEXTO 3D (DEV)</div>
    <textarea id="td-input" rows="2" placeholder="Escribe tu texto..." style="width:100%;box-sizing:border-box;background:#16161a;color:#fff;border:1px solid #444;border-radius:6px;padding:6px;resize:vertical;margin-bottom:6px;">JR DEVELOPER</textarea>
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
      <input id="td-color" type="color" value="#d4af37" style="width:36px;height:26px;border:none;background:none;cursor:pointer;" />
      <select id="td-style" style="flex:1;background:#16161a;color:#fff;border:1px solid #444;border-radius:6px;padding:4px;">
        <option value="solid">Sólido</option>
        <option value="metallic">Metálico</option>
        <option value="neon">Neón luminoso</option>
        <option value="neon-pulse">Neón latente</option>
      </select>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
      <span style="color:#c0c0c0;width:68px;">Orientación</span>
      <select id="td-orient" style="flex:1;background:#16161a;color:#fff;border:1px solid #444;border-radius:6px;padding:4px;">
        <option value="auto">Auto (según cara)</option>
        <option value="floor">Suelo (plano arriba)</option>
        <option value="front">Pared Frente (+Z)</option>
        <option value="back">Pared Atrás (-Z)</option>
        <option value="right">Derecha (+X)</option>
        <option value="left">Izquierda (-X)</option>
      </select>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
      <span style="color:#c0c0c0;width:48px;">Tamaño</span>
      <input id="td-scale" type="range" min="0.4" max="4" step="0.1" value="1.2" style="flex:1;" />
    </div>
    <div style="display:flex;gap:6px;margin-bottom:8px;align-items:center;">
      <span style="color:#c0c0c0;width:48px;">Giro</span>
      <input id="td-spin" type="range" min="-180" max="180" step="15" value="0" style="flex:1;" />
      <span id="td-spin-val" style="color:#d4af37;width:32px;text-align:right;">0°</span>
    </div>
    <button id="td-place" style="width:100%;padding:6px;background:#d4af37;color:#0a0a0c;font-weight:bold;border:none;border-radius:6px;cursor:pointer;margin-bottom:6px;">Colocar (clic en superficie)</button>
    <div style="display:flex;gap:4px;margin-bottom:5px;">
      <button id="td-rot-l" style="flex:1;padding:4px;background:#1e1e24;color:#d4af37;border:1px solid #555;border-radius:6px;cursor:pointer;">↺ -90°</button>
      <button id="td-rot-r" style="flex:1;padding:4px;background:#1e1e24;color:#d4af37;border:1px solid #555;border-radius:6px;cursor:pointer;">↻ +90°</button>
      <button id="td-flip" style="flex:1;padding:4px;background:#1e1e24;color:#d4af37;border:1px solid #555;border-radius:6px;cursor:pointer;">⇅ Voltear</button>
    </div>
    <div style="display:flex;gap:6px;">
      <button id="td-undo" style="flex:1;padding:4px;background:#222;color:#e5e7eb;border:1px solid #555;border-radius:6px;cursor:pointer;">Deshacer</button>
      <button id="td-clear" style="flex:1;padding:4px;background:#222;color:#f87171;border:1px solid #555;border-radius:6px;cursor:pointer;">Borrar todo</button>
    </div>
  `;

    document.body.appendChild(wrap);

    const spinInput = wrap.querySelector('#td-spin');
    const spinVal = wrap.querySelector('#td-spin-val');
    spinInput.addEventListener('input', () => {
        spinVal.textContent = `${spinInput.value}°`;
    });

    wrap.querySelector('#td-place').addEventListener('click', () => {
        const text = wrap.querySelector('#td-input').value.trim();
        if (!text) return;
        onStartPlace({
            text,
            color: wrap.querySelector('#td-color').value,
            style: wrap.querySelector('#td-style').value,
            scale: Number(wrap.querySelector('#td-scale').value),
            orientation: wrap.querySelector('#td-orient').value,
            spin: Number(spinInput.value),
        });
    });

    wrap.querySelector('#td-rot-l').addEventListener('click', () => onRotateLast('z', 90));
    wrap.querySelector('#td-rot-r').addEventListener('click', () => onRotateLast('z', -90));
    wrap.querySelector('#td-flip').addEventListener('click', () => onRotateLast('y', 180));
    wrap.querySelector('#td-undo').addEventListener('click', onUndo);
    wrap.querySelector('#td-clear').addEventListener('click', onClear);

    return wrap;
}