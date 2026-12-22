import * as THREE from 'three';

/**
 * Crea un código QR flotante con marco dorado y texto nítido en CanvasTexture.
 * Se alinea automáticamente a la esquina derecha de la placa base si se le pasa `box`.
 */
export function createFloatingQR(scene, {
    loadingManager,
    qrImageUrl = `${import.meta.env.BASE_URL}assets/qr.png`,
    linkUrl = 'https://www.jr-developer.de/card.html',
    labelText = 'Escanea para contactar',
    // [AJUSTABLE] Desplazamiento fino si quieres moverlo manualmente
    offsetX = 0,
    offsetY = 2.6,
    offsetZ = 0,
    scale = 1.0,
} = {}) {
    const group = new THREE.Group();
    group.name = 'FloatingQR';

    const textureLoader = new THREE.TextureLoader(loadingManager);

    // 1. Marco dorado elegante (#d4af37)
    const frameWidth = 2.2 * scale;
    const frameHeight = 2.2 * scale;
    const frameGeo = new THREE.BoxGeometry(frameWidth + 0.16, frameHeight + 0.16, 0.08);
    const frameMat = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.9,
        roughness: 0.25,
        emissive: 0xd4af37,
        emissiveIntensity: 0.15,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    group.add(frame);

    // 2. Plano blanco de fondo (para asegurar contraste al escanear)
    const bgGeo = new THREE.PlaneGeometry(frameWidth, frameHeight);
    const bgMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bgFront = new THREE.Mesh(bgGeo, bgMat);
    bgFront.position.z = 0.045;
    group.add(bgFront);

    // 3. Textura del QR (en ambas caras por si lo rodean)
    const qrTexture = textureLoader.load(qrImageUrl);
    qrTexture.colorSpace = THREE.SRGBColorSpace;
    const qrGeo = new THREE.PlaneGeometry(frameWidth * 0.9, frameHeight * 0.9);
    const qrMat = new THREE.MeshBasicMaterial({ map: qrTexture });

    const qrFront = new THREE.Mesh(qrGeo, qrMat);
    qrFront.position.z = 0.05;
    qrFront.userData.qrLink = linkUrl;
    group.add(qrFront);

    const bgBack = bgFront.clone();
    bgBack.rotation.y = Math.PI;
    bgBack.position.z = -0.045;
    group.add(bgBack);

    const qrBack = qrFront.clone();
    qrBack.rotation.y = Math.PI;
    qrBack.position.z = -0.05;
    qrBack.userData.qrLink = linkUrl;
    group.add(qrBack);

    // 4. Texto flotante arriba del QR (CanvasTexture ultra nítida)
    const labelMesh = createLabelMesh(labelText, scale);
    labelMesh.position.set(0, frameHeight * 0.68, 0);
    group.add(labelMesh);

    // Posición inicial por defecto (se actualiza en `alignToBoard`)
    let baseY = offsetY;
    group.position.set(offsetX, baseY, offsetZ);
    scene.add(group);

    // Raycaster simple para poder hacer clic en el QR y abrir el enlace
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handleClick = (event) => {
        pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, group.userData.camera || null);
        if (!group.userData.camera) return;
        const hits = raycaster.intersectObjects([qrFront, qrBack]);
        if (hits.length > 0 && linkUrl) {
            window.open(linkUrl, '_blank', 'noopener');
        }
    };
    window.addEventListener('click', handleClick);

    let elapsed = 0;

    return {
        group,
        setCamera(cam) {
            group.userData.camera = cam;
        },
        alignToBoard(box, centerSurfaceY) {
            // Parte de atrás de la placa (lado del ventilador/cooler) y hacia la derecha
            const backZ = box.min.z + 2.5;
            const rightX = box.max.x - 3.5;
            baseY = centerSurfaceY + offsetY;
            group.position.set(rightX + offsetX, baseY, backZ + offsetZ);
            // Totalmente de frente a la cámara inicial
            group.rotation.y = 0;
        },
        setLabel(newText) {
            const next = createLabelMesh(newText, scale);
            labelMesh.material.map?.dispose();
            labelMesh.material.map = next.material.map;
            labelMesh.material.needsUpdate = true;
        },
        update(delta) {
            elapsed += delta;
            // Levitación suave
            group.position.y = baseY + Math.sin(elapsed * 1.8) * 0.16;
            // Mantiene el frente con un balanceo muy sutil
            group.rotation.y = Math.sin(elapsed * 0.7) * 0.06;
        },
    };
}

function createLabelMesh(text, scale = 1.0) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fondo tipo pastilla glassmorphism negra con borde dorado
    ctx.fillStyle = 'rgba(10, 10, 12, 0.85)';
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(24, 24, canvas.width - 48, canvas.height - 48, 32);
    ctx.fill();
    ctx.stroke();

    // Texto blanco nítido
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.2 * scale, 0.6 * scale, 1);
    return sprite;
}