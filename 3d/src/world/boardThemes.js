import * as THREE from 'three';
import { createProceduralPrefab } from './prefabs.js';

export const BOARD_THEMES = [
  {
    id: 'standard',
    name: 'Estándar / Limpia',
    description: 'Apariencia original de la placa madre con iluminación limpia sin rellenos extra.',
  },
  {
    id: 'rusty',
    name: 'Placa Oxidada / Retro',
    description: 'Iluminación cálida con neblina retro, manchas de óxido, cables sueltos y chatarra.',
  },
  {
    id: 'christmas',
    name: 'Placa Navideña',
    description: 'Nieve low-poly sobre el PCB, pino navideño iluminado con esferas, regalos y bruma fría.',
  },
  {
    id: 'summer',
    name: 'Placa de Verano',
    description: 'Luz solar brillante, zonas de césped, arbolitos y flores/arbustos por los bordes.',
  },
];

function enableThemeShadows(root) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = !child.userData.noCastShadow;
      child.receiveShadow = true;
    }
  });
  return root;
}

/**
 * Construye un pino navideño decorado con esferas de colores, estrella luminosa y regalos.
 */
function buildChristmasTreeFeature() {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.85,
    flatShading: true,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x0f5132,
    roughness: 0.72,
    flatShading: true,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    flatShading: true,
  });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.3, 7), trunkMat);
  trunk.position.y = 0.65;
  group.add(trunk);

  const tiers = [
    { r: 2.1, h: 2.0, y: 2.0 },
    { r: 1.65, h: 1.8, y: 3.25 },
    { r: 1.15, h: 1.5, y: 4.4 },
  ];

  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), pineMat);
    cone.position.y = t.y;
    cone.rotation.y = idx * 0.35;

    const snowRim = new THREE.Mesh(
      new THREE.CylinderGeometry(t.r * 0.96, t.r * 1.03, 0.14, 8),
      snowCapMat
    );
    snowRim.position.y = t.y - t.h / 2 + 0.08;
    snowRim.rotation.y = idx * 0.35;

    group.add(cone, snowRim);
  });

  // Estrella superior
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), starMat);
  star.position.y = 5.35;
  star.rotation.y = Math.PI / 4;
  group.add(star);

  // Esferas navideñas de colores alrededor de los niveles
  const baubleColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xa855f7, 0x22c55e];
  const baubleGeo = new THREE.SphereGeometry(0.15, 10, 8);
  const ornamentRings = [
    { y: 1.45, r: 1.72, count: 7 },
    { y: 2.7, r: 1.34, count: 6 },
    { y: 3.95, r: 0.9, count: 5 },
  ];

  let colorIdx = 0;
  for (const ring of ornamentRings) {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i * Math.PI * 2) / ring.count + ring.y;
      const hex = baubleColors[colorIdx++ % baubleColors.length];
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.2,
      });
      const orb = new THREE.Mesh(baubleGeo, mat);
      orb.position.set(Math.cos(angle) * ring.r, ring.y, Math.sin(angle) * ring.r);
      group.add(orb);
    }
  }

  // Cajas de regalo al pie del árbol
  const gifts = [
    { size: [0.65, 0.55, 0.65], pos: [1.15, 0.275, 0.7], boxCol: 0xdc2626, ribCol: 0xfacc15 },
    { size: [0.52, 0.44, 0.58], pos: [-1.05, 0.22, 0.85], boxCol: 0x2563eb, ribCol: 0xf8fafc },
    { size: [0.48, 0.4, 0.48], pos: [0.3, 0.2, 1.35], boxCol: 0x16a34a, ribCol: 0xef4444 },
  ];

  for (const g of gifts) {
    const giftBox = new THREE.Mesh(
      new THREE.BoxGeometry(...g.size),
      new THREE.MeshStandardMaterial({ color: g.boxCol, roughness: 0.5 })
    );
    giftBox.position.set(...g.pos);

    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(g.size[0] + 0.03, g.size[1] + 0.03, 0.1),
      new THREE.MeshStandardMaterial({ color: g.ribCol, roughness: 0.4 })
    );
    ribbon.position.set(...g.pos);

    group.add(giftBox, ribbon);
  }

  // Luz cálida navideña
  const warmGlow = new THREE.PointLight(0xffaa33, 4.2, 18);
  warmGlow.position.set(0, 3.4, 0);
  group.add(warmGlow);

  return enableThemeShadows(group);
}

/**
 * Gestiona los temas visuales ("Relleno Prefab") de la placa madre.
 * Limpia siempre sus propios objetos y colisiones temporales antes de aplicar otro tema,
 * dejando intactos todos los modelos `.glb` y prefabs colocados manualmente por el usuario.
 */
export function createBoardThemeManager({
  scene,
  lights,
  boardState,
  staticColliders = [],
  getUserEntries = () => [],
}) {
  const themeGroup = new THREE.Group();
  themeGroup.name = 'BoardThemeDecorations';
  scene.add(themeGroup);

  const activeThemeColliders = [];
  let currentThemeId = 'standard';
  let basePcbY = 0.67;

  // Guardar valores originales de iluminación y niebla para restaurarlos en el tema "standard"
  const baseLighting = {
    hemiSky: lights.hemiLight.color.getHex(),
    hemiGround: lights.hemiLight.groundColor.getHex(),
    hemiIntensity: lights.hemiLight.intensity,
    fillColor: lights.fillLight.color.getHex(),
    fillIntensity: lights.fillLight.intensity,
    dirColor: lights.dirLight.color.getHex(),
    dirIntensity: lights.dirLight.intensity,
    baseFog: scene.fog,
  };

  function clearThemeDecorations() {
    // 1. Quitar únicamente los colisionadores generados por el tema anterior
    for (const box of activeThemeColliders) {
      const idx = staticColliders.indexOf(box);
      if (idx !== -1) {
        staticColliders.splice(idx, 1);
      }
    }
    activeThemeColliders.length = 0;

    // 2. Liberar geometrías y materiales temporales del tema anterior
    themeGroup.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose?.();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          m?.dispose?.();
        }
      }
    });
    themeGroup.clear();
  }

  function surfaceYAt(x, z) {
    if (!boardState?.isReady) return basePcbY;
    const h = boardState.getHeightAt(x, z);
    // Evitar colocar parches de suelo encima de torres altas del PCB; limitar cerca del nivel base
    if (!Number.isFinite(h)) return basePcbY;
    return Math.min(h, basePcbY + 0.45);
  }

  /**
   * Comprueba que una coordenada decorativa no tape el punto de spawn central (0, 0)
   * ni se superponga con los objetos `.glb` o prefabs colocados por el usuario.
   */
  function isSpotClear(x, z, radius = 2.5) {
    if (Math.hypot(x, z) < 3.6 + radius * 0.5) return false;
    const testPoint = new THREE.Vector3(x, basePcbY + 0.5, z);
    for (const entry of getUserEntries()) {
      if (!entry.colliderBox || entry.colliderBox.isEmpty()) continue;
      if (entry.colliderBox.distanceToPoint(testPoint) < radius) {
        return false;
      }
    }
    return true;
  }

  function addThemeSolidProp(obj3D) {
    obj3D.updateMatrixWorld(true);
    themeGroup.add(obj3D);
    const box = new THREE.Box3().setFromObject(obj3D);
    staticColliders.push(box);
    activeThemeColliders.push(box);
  }

  function applyAtmosphere(themeId) {
    if (themeId === 'rusty') {
      lights.hemiLight.color.setHex(0xfde68a);
      lights.hemiLight.groundColor.setHex(0x29170d);
      lights.hemiLight.intensity = 0.62;
      lights.fillLight.color.setHex(0xd97706);
      lights.fillLight.intensity = 0.46;
      lights.dirLight.color.setHex(0xffb26b);
      lights.dirLight.intensity = 1.32;
      scene.fog = new THREE.FogExp2(0x1c120c, 0.0058);
    } else if (themeId === 'christmas') {
      lights.hemiLight.color.setHex(0xe0f2fe);
      lights.hemiLight.groundColor.setHex(0x1e293b);
      lights.hemiLight.intensity = 0.8;
      lights.fillLight.color.setHex(0x818cf8);
      lights.fillLight.intensity = 0.52;
      lights.dirLight.color.setHex(0xdbeafe);
      lights.dirLight.intensity = 1.12;
      scene.fog = new THREE.FogExp2(0x0b1727, 0.0038);
    } else if (themeId === 'summer') {
      lights.hemiLight.color.setHex(0xfef9c3);
      lights.hemiLight.groundColor.setHex(0x14532d);
      lights.hemiLight.intensity = 0.92;
      lights.fillLight.color.setHex(0x38bdf8);
      lights.fillLight.intensity = 0.56;
      lights.dirLight.color.setHex(0xfff7ed);
      lights.dirLight.intensity = 1.78;
      scene.fog = null;
    } else {
      // Estándar / Limpia
      lights.hemiLight.color.setHex(baseLighting.hemiSky);
      lights.hemiLight.groundColor.setHex(baseLighting.hemiGround);
      lights.hemiLight.intensity = baseLighting.hemiIntensity;
      lights.fillLight.color.setHex(baseLighting.fillColor);
      lights.fillLight.intensity = baseLighting.fillIntensity;
      lights.dirLight.color.setHex(baseLighting.dirColor);
      lights.dirLight.intensity = baseLighting.dirIntensity;
      scene.fog = baseLighting.baseFog;
    }
  }

  function populateRustyTheme() {
    const rustMats = [
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.96, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.94, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.98, flatShading: true }),
    ];
    const scrapMetalMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      metalness: 0.72,
      roughness: 0.62,
      flatShading: true,
    });

    // 1. Parches sutiles de óxido repartidos sobre el PCB
    const patchSpots = [
      [-18, -15, 2.8, 1.9, 0.3],
      [-6, -13, 2.2, 2.5, 1.1],
      [11, -12, 3.1, 2.1, 0.6],
      [21, -8, 2.4, 2.9, 1.8],
      [-21, 9, 2.7, 2.0, 0.9],
      [4, 11, 2.9, 2.2, 2.1],
      [19, 14, 3.2, 2.4, 0.4],
      [-3, 17, 2.3, 1.8, 1.4],
      [26, -15, 2.6, 2.1, 0.7],
    ];

    patchSpots.forEach(([x, z, sx, sz, rot], idx) => {
      const y = surfaceYAt(x, z);
      const patch = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1.1, 0.04, 7),
        rustMats[idx % rustMats.length]
      );
      patch.scale.set(sx, 1, sz);
      patch.position.set(x, y + 0.02, z);
      patch.rotation.y = rot;
      patch.userData.noCastShadow = true;
      patch.receiveShadow = true;
      themeGroup.add(patch);
    });

    // 2. Cables retro sueltos sobre la placa
    const wireSpecs = [
      {
        color: 0xb45309,
        pts: [
          [-20, 0.05, -6],
          [-16, 0.22, -3.5],
          [-12, 0.05, -5],
          [-9, 0.06, -2],
        ],
      },
      {
        color: 0x991b1b,
        pts: [
          [7, 0.05, -9],
          [11, 0.28, -10.5],
          [15, 0.06, -8.2],
          [18, 0.05, -11],
        ],
      },
      {
        color: 0x374151,
        pts: [
          [3, 0.05, 13],
          [7.5, 0.18, 15.5],
          [12, 0.05, 13.8],
        ],
      },
    ];

    for (const w of wireSpecs) {
      const worldPts = w.pts.map(([px, dy, pz]) => new THREE.Vector3(px, surfaceYAt(px, pz) + dy, pz));
      const curve = new THREE.CatmullRomCurve3(worldPts);
      const wire = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 20, 0.075, 6, false),
        new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.7 })
      );
      enableThemeShadows(wire);
      themeGroup.add(wire);
    }

    // 3. Chatarra procedural (tuercas hexagonales oxidadas, condensadores volcados y chapas)
    const scrapSpots = [
      [-17, -11],
      [9, -15],
      [20, 15],
      [-20, 15],
      [6, 16],
    ];

    scrapSpots.forEach(([sx, sz], idx) => {
      if (!isSpotClear(sx, sz, 1.4)) return;
      const y = surfaceYAt(sx, sz);
      const cluster = new THREE.Group();
      cluster.position.set(sx, y, sz);

      // Tuerca / tornillo hexagonal grande
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.26, 6), scrapMetalMat);
      nut.position.set(0, 0.13, 0);
      nut.rotation.y = idx;

      // Condensador inclinado
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10),
        rustMats[(idx + 1) % rustMats.length]
      );
      cap.position.set(0.6, 0.24, 0.3);
      cap.rotation.z = 1.38;
      cap.rotation.y = idx * 0.7;

      // Chapa metálica torcida
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.75), scrapMetalMat);
      plate.position.set(-0.45, 0.08, -0.35);
      plate.rotation.set(0.08, idx * 0.5, -0.1);

      cluster.add(nut, cap, plate);
      enableThemeShadows(cluster);
      themeGroup.add(cluster);
    });
  }

  function populateChristmasTheme() {
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.7,
      flatShading: true,
    });

    // 1. Parches de nieve low-poly repartidos por la placa
    const snowPatches = [
      [-22, -14, 3.4, 2.6],
      [-7, -15, 2.9, 2.2],
      [9, -12, 3.8, 3.0],
      [23, -10, 3.1, 2.5],
      [-20, 10, 2.8, 2.4],
      [3, 12, 3.3, 2.3],
      [18, 14, 3.6, 2.7],
      [-2, -6, 2.2, 1.8],
      [26, 15, 2.9, 2.4],
      [-25, -4, 2.5, 2.1],
    ];

    snowPatches.forEach(([x, z, sx, sz], i) => {
      const y = surfaceYAt(x, z);
      const drift = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.11, 8), snowMat);
      drift.scale.set(sx, 1, sz);
      drift.position.set(x, y + 0.04, z);
      drift.rotation.y = i * 0.6;
      drift.receiveShadow = true;
      themeGroup.add(drift);
    });

    // 2. Pino navideño principal con esferas de colores y regalos en una zona despejada
    const treeCandidates = [
      [8.5, -11.5],
      [-5.5, -13.5],
      [7.0, 12.5],
    ];
    for (const [tx, tz] of treeCandidates) {
      if (isSpotClear(tx, tz, 2.4)) {
        const xmasTree = buildChristmasTreeFeature();
        xmasTree.position.set(tx, surfaceYAt(tx, tz), tz);
        addThemeSolidProp(xmasTree);
        break;
      }
    }

    // 3. Postes de luz cálidos decorativos en esquinas despejadas
    const lanternSpots = [
      [-21, -13, 0.6],
      [22, -13, -2.4],
      [19, 15, -2.0],
    ];
    for (const [lx, lz, rotY] of lanternSpots) {
      if (!isSpotClear(lx, lz, 1.5)) continue;
      const { object3D: post } = createProceduralPrefab('street_post');
      post.position.set(lx, surfaceYAt(lx, lz), lz);
      post.rotation.y = rotY;
      addThemeSolidProp(post);
    }
  }

  function populateSummerTheme() {
    // 1. Zonas de césped estilizado por los bordes
    const grassZones = [
      [-23, -15, 1.3, 1.1],
      [19, -15, 1.4, 1.1],
      [24, 15, 1.3, 1.2],
      [-22, 15, 1.35, 1.1],
      [4, 16, 1.2, 1.0],
    ];

    for (const [gx, gz, sx, sz] of grassZones) {
      if (!isSpotClear(gx, gz, 1.8)) continue;
      const { object3D: grass } = createProceduralPrefab('grass_block');
      grass.position.set(gx, surfaceYAt(gx, gz), gz);
      grass.scale.set(sx, 0.65, sz);
      themeGroup.add(grass);
    }

    // 2. Arbolitos de verano en bordes despejados
    const treeSpots = [
      [-23.5, -15.2, 1.05],
      [19.5, -15.0, 1.15],
      [24.5, 15.2, 0.95],
      [-22.5, 15.4, 1.0],
    ];

    for (const [tx, tz, scl] of treeSpots) {
      if (!isSpotClear(tx, tz, 1.6)) continue;
      const { object3D: tree } = createProceduralPrefab('tree_lowpoly');
      tree.position.set(tx, surfaceYAt(tx, tz), tz);
      tree.scale.setScalar(scl);
      tree.rotation.y = tx + tz;
      addThemeSolidProp(tree);
    }

    // 3. Arbustos, yuyitos y florecillas low-poly repartidos por el perímetro
    const bushSpots = [
      [-26, -9, 0.85],
      [-15, -17, 0.75],
      [9, -16.5, 0.9],
      [27, -4, 0.8],
      [27, 11, 0.75],
      [13, 17, 0.85],
      [-3, 17.5, 0.7],
      [-18, 17, 0.8],
      [-25, 9, 0.75],
    ];

    const flowerColors = [0xfacc15, 0xf472b6, 0xfb923c, 0x38bdf8];
    const flowerGeo = new THREE.DodecahedronGeometry(0.11, 0);

    bushSpots.forEach(([bx, bz, scl], idx) => {
      if (!isSpotClear(bx, bz, 1.1)) return;
      const { object3D: bush } = createProceduralPrefab('bush_small');
      bush.position.set(bx, surfaceYAt(bx, bz), bz);
      bush.scale.setScalar(scl);
      bush.rotation.y = idx * 1.1;

      // Añadir pequeñas flores de verano sobre el arbusto
      const flMat = new THREE.MeshStandardMaterial({
        color: flowerColors[idx % flowerColors.length],
        roughness: 0.5,
      });
      for (const [fx, fy, fz] of [
        [0.18, 0.62, 0.14],
        [-0.2, 0.52, -0.1],
      ]) {
        const flower = new THREE.Mesh(flowerGeo, flMat);
        flower.position.set(fx, fy, fz);
        bush.add(flower);
      }

      themeGroup.add(bush);
    });
  }

  /**
   * Activa un tema por su `id`, limpiando siempre el relleno del tema anterior
   * sin alterar ningún modelo `.glb` ni prefab colocado por el usuario.
   */
  function applyTheme(themeId = 'standard') {
    const valid = BOARD_THEMES.some((t) => t.id === themeId) ? themeId : 'standard';
    currentThemeId = valid;

    clearThemeDecorations();
    applyAtmosphere(valid);

    if (!boardState?.isReady) {
      // Si la placa .glb aún está terminando de cargar, se poblará en `refreshOnBoardReady()`
      return currentThemeId;
    }

    if (valid === 'rusty') {
      populateRustyTheme();
    } else if (valid === 'christmas') {
      populateChristmasTheme();
    } else if (valid === 'summer') {
      populateSummerTheme();
    }

    return currentThemeId;
  }

  function refreshOnBoardReady(centerSurfaceY) {
    if (Number.isFinite(centerSurfaceY)) {
      basePcbY = centerSurfaceY;
    }
    if (currentThemeId !== 'standard') {
      applyTheme(currentThemeId);
    }
  }

  return {
    get currentTheme() {
      return currentThemeId;
    },
    applyTheme,
    refreshOnBoardReady,
  };
}
