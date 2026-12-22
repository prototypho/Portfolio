import * as THREE from 'three';

/**
 * Genera una textura circular suave en memoria para que las estrellas
 * tengan un núcleo brillante y halo difuso sin cargar imágenes externas.
 */
function createStarSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const center = size / 2;
  const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.24, 'rgba(248, 250, 252, 0.85)');
  gradient.addColorStop(0.58, 'rgba(212, 175, 55, 0.22)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Crea una nube esférica de estrellas con colores cósmicos variados.
 */
function createStarLayer({ count, minRadius, maxRadius, size, sprite, opacity }) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  // Paleta corporativa de estrellas: Blanco limpio, Plateado/Silver y Dorado
  const palette = [
    new THREE.Color(0xf8fafc), // [AJUSTABLE] Blanco limpio
    new THREE.Color(0xe5e7eb), // [AJUSTABLE] Plateado claro
    new THREE.Color(0xc0c0c0), // [AJUSTABLE] Silver metálico
    new THREE.Color(0xf0c954), // [AJUSTABLE] Dorado champagne
    new THREE.Color(0xd4af37), // [AJUSTABLE] Dorado corporativo
  ];

  for (let i = 0; i < count; i++) {
    // Distribución uniforme en toda la esfera 360°
    const theta = Math.random() * Math.PI * 2;
    const cosPhi = 2 * Math.random() - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    const r = minRadius + Math.random() * (maxRadius - minRadius);

    const i3 = i * 3;
    positions[i3] = r * sinPhi * Math.cos(theta);
    positions[i3 + 1] = r * cosPhi;
    positions[i3 + 2] = r * sinPhi * Math.sin(theta);

    // Mayor probabilidad de estrellas blancas/azules y toques de cian/violeta/verde
    const pick =
      Math.random() < 0.55
        ? palette[0]
        : palette[1 + Math.floor(Math.random() * (palette.length - 1))];

    const brightness = 0.65 + Math.random() * 0.35;
    colors[i3] = pick.r * brightness;
    colors[i3 + 1] = pick.g * brightness;
    colors[i3 + 2] = pick.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.renderOrder = -1;
  return points;
}

/**
 * Crea la esfera invertida de espacio profundo con nebulosas y anillos cósmicos
 * animados mediante un ShaderMaterial ligero.
 */
function createCosmicNebulaDome() {
  const uniforms = {
    uTime: { value: 0 },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldDir;

    void main() {
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldDir;

    // Rotación 2D rápida
    mat2 rot2D(float a) {
      float s = sin(a);
      float c = cos(a);
      return mat2(c, -s, s, c);
    }

    void main() {
      vec3 dir = normalize(vWorldDir);

      // Eje cósmico inclinado para que los anillos y la nebulosa crucen el horizonte
      // (visibles tanto desde la cámara isométrica como a través de la rejilla frontal)
      vec3 d1 = dir;
      d1.yz = rot2D(0.58) * d1.yz;
      d1.xz = rot2D(uTime * 0.11) * d1.xz;

      vec3 d2 = dir;
      d2.xy = rot2D(-0.65) * d2.xy;
      d2.xz = rot2D(-uTime * 0.08) * d2.xz;

      // Color base: negro profundo / grafito oscuro (#0a0a0c -> #14151a)
      vec3 baseSpace = mix(vec3(0.022, 0.022, 0.028), vec3(0.052, 0.054, 0.066), clamp(dir.y * 0.5 + 0.5, 0.0, 1.0));

      // Ondas suaves para bruma espacial minimalista (sin bucles pesados)
      float waveA = sin(d1.x * 3.2 + sin(d1.z * 2.6 + uTime * 0.16)) * 0.5 + 0.5;
      float waveB = cos(d2.z * 2.8 - sin(d2.y * 3.4 - uTime * 0.12)) * 0.5 + 0.5;
      float nebulaMask = smoothstep(0.28, 0.96, waveA * waveB);

      // Anillos orbitales elegantes en dorado y plateado
      float angle1 = atan(d1.z, d1.x);
      float ringDist1 = abs(d1.y - sin(angle1 * 2.0 + uTime * 0.22) * 0.09);
      float ring1 = exp(-ringDist1 * 8.0);

      float angle2 = atan(d2.z, d2.x);
      float ringDist2 = abs(d2.y + 0.12 - cos(angle2 * 3.0 - uTime * 0.18) * 0.07);
      float ring2 = exp(-ringDist2 * 10.0);

      // Paleta corporativa: grafito plateado, silver brillante y dorado (#d4af37 / #f0c954)
      vec3 colGraphiteSilver = vec3(0.20, 0.21, 0.24);
      vec3 colSilver         = vec3(0.76, 0.78, 0.82);
      vec3 colGold           = vec3(0.83, 0.68, 0.22);
      vec3 colChampagne      = vec3(0.94, 0.79, 0.33);

      vec3 color = baseSpace;

      // Velo sutil plateado/grafito y reflejo cálido dorado en el horizonte
      color += colGraphiteSilver * nebulaMask * 0.26;
      color += colGold * pow(waveA, 2.6) * (1.0 - abs(d1.y)) * 0.12;

      // Anillos orbitales finos en dorado y plata
      float sweep1 = sin(angle1 + uTime * 0.26) * 0.5 + 0.5;
      vec3 ringCol1 = mix(colSilver, colGold, sweep1);
      color += ringCol1 * ring1 * 0.24;

      float sweep2 = cos(angle2 * 2.0 - uTime * 0.22) * 0.5 + 0.5;
      vec3 ringCol2 = mix(colGraphiteSilver, colChampagne, sweep2);
      color += ringCol2 * ring2 * 0.16;

      // Filamento fino central dorado/plateado
      float coreFilament = exp(-ringDist1 * 30.0) * (0.5 + 0.5 * sin(angle1 * 3.0 - uTime * 0.5));
      color += mix(colSilver, colChampagne, 0.55) * coreFilament * 0.24;

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const domeGeo = new THREE.SphereGeometry(460, 48, 32);
  const domeMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.renderOrder = -2;

  return { dome, uniforms };
}

/**
 * Construye la estructura modular de salida de ventilación / panel trasero de gabinete
 * en el borde frontal de la placa (z ≈ -9.58), abierta al fondo cósmico y con un
 * ventilador (cooler) circular con aro LED girando en el centro.
 */
function createExhaustVentPanel() {
  const ventGroup = new THREE.Group();
  // Ubicado sobre el borde z = -10 de la placa 20x20
  ventGroup.position.set(0, 0, -9.58);

  const totalWidth = 9.6;
  const totalHeight = 3.6;
  const frameDepth = 0.76;

  // Materiales metálicos grafito, plateado y LED dorado corporativo
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    metalness: 0.88,
    roughness: 0.26,
  });

  const louverMat = new THREE.MeshStandardMaterial({
    color: 0x26262c,
    metalness: 0.84,
    roughness: 0.3,
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x18181c,
    metalness: 0.72,
    roughness: 0.28,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf0c954,
    emissive: 0xd4af37,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  const silverAccentMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    emissive: 0xc0c0c0,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // 1. Marco exterior metálico
  const bottomBar = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth, 0.28, frameDepth),
    frameMat
  );
  bottomBar.position.set(0, 0.14, 0);
  bottomBar.castShadow = true;
  bottomBar.receiveShadow = true;

  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth, 0.32, frameDepth),
    frameMat
  );
  topBar.position.set(0, totalHeight - 0.16, 0);
  topBar.castShadow = true;
  topBar.receiveShadow = true;

  // Detalle luminoso fino en el cabezal del panel trasero
  const topLedStrip = new THREE.Mesh(
    new THREE.BoxGeometry(totalWidth - 0.8, 0.05, 0.06),
    silverAccentMat
  );
  topLedStrip.position.set(0, totalHeight - 0.16, frameDepth / 2 + 0.01);

  const pillarWidth = 0.34;
  const innerHeight = totalHeight - 0.6; // 3.0
  const centerY = 0.28 + innerHeight / 2; // 1.78

  const leftPillar = new THREE.Mesh(
    new THREE.BoxGeometry(pillarWidth, innerHeight, frameDepth),
    frameMat
  );
  leftPillar.position.set(-totalWidth / 2 + pillarWidth / 2, centerY, 0);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;

  const rightPillar = leftPillar.clone();
  rightPillar.position.x = totalWidth / 2 - pillarWidth / 2;

  // Columnas divisorias alrededor del ventilador central
  const dividerWidth = 0.26;
  const fanBayHalfWidth = 1.55;

  const leftDivider = new THREE.Mesh(
    new THREE.BoxGeometry(dividerWidth, innerHeight, frameDepth * 0.9),
    frameMat
  );
  leftDivider.position.set(-fanBayHalfWidth, centerY, 0);
  leftDivider.castShadow = true;
  leftDivider.receiveShadow = true;

  const rightDivider = leftDivider.clone();
  rightDivider.position.x = fanBayHalfWidth;

  ventGroup.add(
    bottomBar,
    topBar,
    topLedStrip,
    leftPillar,
    rightPillar,
    leftDivider,
    rightDivider
  );

  // 2. Ranuras / lamas horizontales abiertas a izquierda y derecha (dejan ver el universo detrás)
  const bayOuterEdge = totalWidth / 2 - pillarWidth; // 4.46
  const bayInnerEdge = fanBayHalfWidth + dividerWidth / 2; // 1.68
  const bayWidth = bayOuterEdge - bayInnerEdge; // 2.78
  const bayCenterOffset = (bayOuterEdge + bayInnerEdge) / 2; // 3.07

  const slatCount = 7;
  const slatGeo = new THREE.BoxGeometry(bayWidth + 0.04, 0.085, 0.34);
  const strutGeo = new THREE.BoxGeometry(0.06, innerHeight, 0.1);

  [-bayCenterOffset, bayCenterOffset].forEach((bayX) => {
    // Dos varillas verticales finas de soporte por rejilla
    [-bayWidth * 0.25, bayWidth * 0.25].forEach((offsetX) => {
      const strut = new THREE.Mesh(strutGeo, frameMat);
      strut.position.set(bayX + offsetX, centerY, -0.08);
      strut.castShadow = true;
      ventGroup.add(strut);
    });

    // Lamas horizontales espaciadas con amplias aberturas hacia el espacio exterior
    for (let i = 0; i < slatCount; i++) {
      const t = (i + 0.5) / slatCount;
      const y = 0.28 + t * innerHeight;
      const slat = new THREE.Mesh(slatGeo, louverMat);
      slat.position.set(bayX, y, 0.02);
      slat.rotation.x = 0.2; // Ligera inclinación realista de rejilla
      slat.castShadow = true;
      slat.receiveShadow = true;
      ventGroup.add(slat);
    }
  });

  // 3. Bahía central: Ventilador (cooler) circular + aro LED + cruceta trasera abierta
  const fanCenterY = centerY;
  const outerRingRadius = 1.36;

  // Carcasa circular del cooler
  const fanHousing = new THREE.Mesh(
    new THREE.TorusGeometry(outerRingRadius, 0.12, 16, 48),
    frameMat
  );
  fanHousing.position.set(0, fanCenterY, 0);
  fanHousing.castShadow = true;
  ventGroup.add(fanHousing);

  // Aro de luz LED verde neón (#00ff88) dentro del marco del cooler
  const ledRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.24, 0.04, 16, 48),
    ledMat
  );
  ledRing.position.set(0, fanCenterY, 0.08);
  ventGroup.add(ledRing);

  // Luz puntual cálida dorada emitida por el aro LED hacia la placa madre
  const fanGlowLight = new THREE.PointLight(0xd4af37, 0.85, 6.0);
  fanGlowLight.position.set(0, fanCenterY, 0.55);
  ventGroup.add(fanGlowLight);

  // Cruceta trasera fina que sujeta el motor dejando el fondo abierto al universo
  const rearGuardGeo = new THREE.BoxGeometry(outerRingRadius * 2, 0.06, 0.06);
  for (let i = 0; i < 2; i++) {
    const bar = new THREE.Mesh(rearGuardGeo, frameMat);
    bar.position.set(0, fanCenterY, -0.16);
    bar.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    ventGroup.add(bar);
  }

  // Rotor giratorio del ventilador (eje central + aspas inclinadas)
  const fanRotor = new THREE.Group();
  fanRotor.position.set(0, fanCenterY, 0);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.22, 24),
    frameMat
  );
  hub.rotation.x = Math.PI / 2;
  hub.castShadow = true;
  fanRotor.add(hub);

  const hubCapRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.025, 12, 24),
    ledMat
  );
  hubCapRing.position.z = 0.12;
  fanRotor.add(hubCapRing);

  const bladeCount = 7;
  const bladeLength = 0.86;
  const bladeGeo = new THREE.BoxGeometry(0.28, bladeLength, 0.035);
  // Desplazar geometría para que cada aspa nazca desde el borde del eje central
  bladeGeo.translate(0, 0.3 + bladeLength / 2, 0);

  for (let i = 0; i < bladeCount; i++) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = (i * Math.PI * 2) / bladeCount;

    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.y = 0.48; // Ángulo aerodinámico de las aspas
    blade.castShadow = true;

    bladeHolder.add(blade);
    fanRotor.add(bladeHolder);
  }

  ventGroup.add(fanRotor);

  // Caja de colisión sólida para que el personaje no atraviese la estructura
  const colliderBox = new THREE.Box3().setFromObject(ventGroup);

  return {
    ventGroup,
    fanRotor,
    colliderBox,
  };
}

/**
 * Inicializa las mejoras visuales del entorno:
 * 1) Universo profundo animado (domo con ShaderMaterial + doble capa de estrellas).
 * 2) Estructura de ventilación frontal con cooler LED giratorio y su colisión.
 */
export function createEnvironment(scene) {
  // 1. Universo cósmico
  const { dome, uniforms } = createCosmicNebulaDome();
  scene.add(dome);

  const starSprite = createStarSpriteTexture();
  const deepStars = createStarLayer({
    count: 2800,
    minRadius: 190,
    maxRadius: 410,
    size: 1.8,
    sprite: starSprite,
    opacity: 0.9,
  });

  const brightStars = createStarLayer({
    count: 600,
    minRadius: 135,
    maxRadius: 280,
    size: 2.9,
    sprite: starSprite,
    opacity: 0.95,
  });

  scene.add(deepStars, brightStars);

  // 2. Rejilla de ventilación frontal escalada acorde a la placa ampliada (2.25x)
  const { ventGroup, fanRotor, colliderBox } = createExhaustVentPanel();
  const ventScale = 2.25;
  ventGroup.scale.setScalar(ventScale);
  ventGroup.position.set(0, 0, -22.5 + 0.38 * ventScale);
  ventGroup.updateMatrixWorld(true);
  colliderBox.setFromObject(ventGroup);
  scene.add(ventGroup);

  function update(delta) {
    uniforms.uTime.value += delta;

    // Rotación lenta y fluida del campo estelar
    deepStars.rotation.y += delta * 0.022;
    deepStars.rotation.x += delta * 0.006;

    brightStars.rotation.y += delta * 0.034;
    brightStars.rotation.z -= delta * 0.008;

    // Giro continuo del cooler dentro de la rejilla
    fanRotor.rotation.z -= delta * 4.2;
  }

  /**
   * Ajusta la posición de la rejilla frontal al borde real (-Z) y altura superficial de la placa cargada.
   */
  function alignVentToBoard(boardBox, surfaceY = 0) {
    ventGroup.position.set(0, surfaceY, boardBox.min.z + 0.38 * ventGroup.scale.z);
    ventGroup.updateMatrixWorld(true);
    colliderBox.setFromObject(ventGroup);
  }

  return {
    colliders: [colliderBox],
    alignVentToBoard,
    update,
  };
}
