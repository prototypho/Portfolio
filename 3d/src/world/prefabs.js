import * as THREE from 'three';

/**
 * Habilita emisión y recepción de sombras en todas las mallas de un grupo procedural,
 * respetando flags explícitos (`userData.noCastShadow`).
 */
function enableShadows(root) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = !child.userData.noCastShadow;
      child.receiveShadow = true;
    }
  });
  return root;
}

/* ============================================================================
 * 1. SUELOS Y TERRENO
 * ============================================================================ */

function buildGrassBlock() {
  const group = new THREE.Group();

  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x38a169, roughness: 0.75 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x48bb78, roughness: 0.7 });

  const dirt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 3.2), dirtMat);
  dirt.position.y = 0.08;

  const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 3.3), grassMat);
  top.position.y = 0.21;

  group.add(dirt, top);

  // Briznas low-poly decorativas en las esquinas del bloque
  const bladeOffsets = [
    [-1.1, -1.0, 0.2],
    [1.0, -0.9, -0.3],
    [-0.8, 1.1, -0.15],
    [0.9, 0.8, 0.25],
    [0.1, -0.2, 0.1],
  ];
  const bladeGeo = new THREE.ConeGeometry(0.08, 0.28, 4);
  for (const [bx, bz, tilt] of bladeOffsets) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(bx, 0.38, bz);
    blade.rotation.z = tilt;
    group.add(blade);
  }

  return enableShadows(group);
}

function buildStonePath() {
  const group = new THREE.Group();

  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    flatShading: true,
  });
  const stoneLight = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.8,
    flatShading: true,
  });

  const stones = [
    { rTop: 0.62, rBot: 0.68, h: 0.1, x: -0.75, z: -0.65, seg: 6, rot: 0.2, mat: stoneLight },
    { rTop: 0.54, rBot: 0.6, h: 0.09, x: 0.65, z: -0.7, seg: 7, rot: 0.8, mat: stoneDark },
    { rTop: 0.7, rBot: 0.76, h: 0.11, x: 0.0, z: 0.05, seg: 6, rot: 0.5, mat: stoneLight },
    { rTop: 0.56, rBot: 0.62, h: 0.09, x: -0.7, z: 0.78, seg: 5, rot: 1.1, mat: stoneDark },
    { rTop: 0.6, rBot: 0.66, h: 0.1, x: 0.72, z: 0.72, seg: 6, rot: 0.4, mat: stoneLight },
  ];

  for (const s of stones) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, s.seg),
      s.mat
    );
    mesh.position.set(s.x, s.h / 2, s.z);
    mesh.rotation.y = s.rot;
    group.add(mesh);
  }

  return enableShadows(group);
}

function buildWoodPlatform() {
  const group = new THREE.Group();

  const plankMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.78 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.85 });

  // 4 patas/postes cortos de esquina
  const postGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
  for (const px of [-1.55, 1.55]) {
    for (const pz of [-1.55, 1.55]) {
      const post = new THREE.Mesh(postGeo, beamMat);
      post.position.set(px, 0.17, pz);
      group.add(post);
    }
  }

  // Vigas transversales
  const beamGeo = new THREE.BoxGeometry(3.4, 0.12, 0.18);
  for (const bz of [-1.35, 1.35]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0.28, bz);
    group.add(beam);
  }

  // Tablones superiores con separación sutil
  const plankCount = 6;
  const plankWidth = 3.5;
  const plankDepth = 0.52;
  const plankGeo = new THREE.BoxGeometry(plankWidth, 0.09, plankDepth);

  for (let i = 0; i < plankCount; i++) {
    const z = -1.42 + i * 0.57;
    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.set(0, 0.38, z);
    group.add(plank);
  }

  return enableShadows(group);
}

function buildWaterPuddle() {
  const group = new THREE.Group();

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.84,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.3,
    transparent: true,
    opacity: 0.45,
  });

  const lobes = [
    { r: 1.15, x: 0, z: 0, sx: 1.2, sz: 0.95 },
    { r: 0.82, x: 0.85, z: 0.35, sx: 1.0, sz: 0.9 },
    { r: 0.72, x: -0.78, z: -0.32, sx: 0.95, sz: 1.1 },
  ];

  for (const l of lobes) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(l.r * 1.06, l.r * 1.08, 0.02, 14), rimMat);
    rim.scale.set(l.sx, 1, l.sz);
    rim.position.set(l.x, 0.012, l.z);
    rim.userData.noCastShadow = true;

    const water = new THREE.Mesh(new THREE.CylinderGeometry(l.r, l.r, 0.028, 14), waterMat);
    water.scale.set(l.sx, 1, l.sz);
    water.position.set(l.x, 0.02, l.z);
    water.userData.noCastShadow = true;

    group.add(rim, water);
  }

  return enableShadows(group);
}

/* ============================================================================
 * 2. MUEBLES
 * ============================================================================ */

function buildDeskMinimal() {
  const group = new THREE.Group();

  const topMat = new THREE.MeshStandardMaterial({ color: 0xd69e66, roughness: 0.6 });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.35,
  });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.3), topMat);
  tableTop.position.y = 1.08;

  const legGeo = new THREE.BoxGeometry(0.1, 1.04, 0.1);
  for (const lx of [-1.18, 1.18]) {
    for (const lz of [-0.54, 0.54]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.52, lz);
      group.add(leg);
    }
  }

  // Deskpad minimalista encima
  const deskPad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.015, 0.62), padMat);
  deskPad.position.set(0, 1.138, 0.08);

  group.add(tableTop, deskPad);
  return enableShadows(group);
}

function buildChairSimple() {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa06b3b, roughness: 0.7 });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    metalness: 0.6,
    roughness: 0.4,
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.85), woodMat);
  seat.position.y = 0.68;

  const legGeo = new THREE.CylinderGeometry(0.04, 0.035, 0.66, 8);
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(lx, 0.33, lz);
      group.add(leg);
    }
  }

  const postGeo = new THREE.BoxGeometry(0.06, 0.62, 0.06);
  for (const px of [-0.33, 0.33]) {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, 1.0, -0.37);
    group.add(post);
  }

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.07), woodMat);
  backrest.position.set(0, 1.15, -0.37);

  group.add(seat, backrest);
  return enableShadows(group);
}

function buildBedBasic() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.75 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.8 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });

  // Base y patas
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 3.3), frameMat);
  base.position.y = 0.3;

  const legGeo = new THREE.BoxGeometry(0.14, 0.2, 0.14);
  for (const lx of [-0.94, 0.94]) {
    for (const lz of [-1.54, 1.54]) {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(lx, 0.1, lz);
      group.add(leg);
    }
  }

  // Cabecero
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.14), frameMat);
  headboard.position.set(0, 0.68, -1.58);

  // Colchón, manta y almohada
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.28, 3.06), mattressMat);
  mattress.position.set(0, 0.54, 0.04);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.29, 2.05), blanketMat);
  blanket.position.set(0, 0.555, 0.55);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.55), pillowMat);
  pillow.position.set(0, 0.74, -1.05);
  pillow.rotation.x = 0.12;

  group.add(base, headboard, mattress, blanket, pillow);
  return enableShadows(group);
}

function buildShelfLow() {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.72 });
  const bookColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xa855f7];

  const shelfGeo = new THREE.BoxGeometry(2.4, 0.08, 0.76);
  for (const sy of [0.12, 0.68, 1.24]) {
    const shelf = new THREE.Mesh(shelfGeo, woodMat);
    shelf.position.y = sy;
    group.add(shelf);
  }

  const sideGeo = new THREE.BoxGeometry(0.09, 1.28, 0.76);
  for (const sx of [-1.16, 1.16]) {
    const side = new THREE.Mesh(sideGeo, woodMat);
    side.position.set(sx, 0.64, 0);
    group.add(side);
  }

  // Libros low-poly decorativos en los estantes
  bookColors.forEach((hex, idx) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.4, 0.52),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 })
    );
    const shelfY = idx < 3 ? 0.16 : 0.72;
    const xOffset = idx < 3 ? -0.82 + idx * 0.15 : 0.35 + (idx - 3) * 0.16;
    book.position.set(xOffset, shelfY + 0.2, 0);
    if (idx === 2) book.rotation.z = -0.22;
    group.add(book);
  });

  return enableShadows(group);
}

/* ============================================================================
 * 3. NATURALEZA
 * ============================================================================ */

function buildTreeLowPoly() {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.88,
    flatShading: true,
  });
  const leafDark = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.75,
    flatShading: true,
  });
  const leafMid = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.75,
    flatShading: true,
  });
  const leafBright = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.72,
    flatShading: true,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.15, 6), trunkMat);
  trunk.position.y = 0.575;

  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.45, 7), leafDark);
  tier1.position.y = 1.65;

  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.98, 1.3, 7), leafMid);
  tier2.position.y = 2.45;
  tier2.rotation.y = 0.4;

  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.05, 7), leafBright);
  tier3.position.y = 3.18;
  tier3.rotation.y = 0.8;

  group.add(trunk, tier1, tier2, tier3);
  return enableShadows(group);
}

function buildBushSmall() {
  const group = new THREE.Group();

  const bushMatA = new THREE.MeshStandardMaterial({
    color: 0x2f855a,
    roughness: 0.78,
    flatShading: true,
  });
  const bushMatB = new THREE.MeshStandardMaterial({
    color: 0x48bb78,
    roughness: 0.75,
    flatShading: true,
  });

  const puffs = [
    { r: 0.52, x: 0, y: 0.42, z: 0, mat: bushMatA },
    { r: 0.38, x: 0.38, y: 0.32, z: 0.18, mat: bushMatB },
    { r: 0.35, x: -0.36, y: 0.3, z: -0.15, mat: bushMatB },
  ];

  for (const p of puffs) {
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 0), p.mat);
    mesh.position.set(p.x, p.y, p.z);
    mesh.scale.y = 0.85;
    group.add(mesh);
  }

  return enableShadows(group);
}

function buildPottedPlant() {
  const group = new THREE.Group();

  const potMat = new THREE.MeshStandardMaterial({
    color: 0xc05621,
    roughness: 0.75,
    flatShading: true,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2514, roughness: 0.95 });
  const plantMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.65,
    flatShading: true,
  });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.58, 9), potMat);
  pot.position.y = 0.29;

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.45, 0.1, 9), potMat);
  rim.position.y = 0.56;

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 9), soilMat);
  soil.position.y = 0.59;

  group.add(pot, rim, soil);

  // Hojas estilizadas radiales
  const leafCount = 6;
  const leafGeo = new THREE.ConeGeometry(0.14, 0.72, 4);
  leafGeo.translate(0, 0.36, 0);

  for (let i = 0; i < leafCount; i++) {
    const holder = new THREE.Group();
    holder.position.y = 0.58;
    holder.rotation.y = (i * Math.PI * 2) / leafCount;

    const leaf = new THREE.Mesh(leafGeo, plantMat);
    leaf.rotation.z = 0.36 + (i % 2) * 0.16;
    leaf.scale.set(1, 1, 0.45);
    holder.add(leaf);
    group.add(holder);
  }

  return enableShadows(group);
}

/* ============================================================================
 * 4. LUCES Y CARTELES
 * ============================================================================ */

function buildFloorLamp() {
  const group = new THREE.Group();

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.28,
  });

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.95,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.08, 16), metalMat);
  base.position.y = 0.04;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.25, 10), metalMat);
  pole.position.y = 1.16;

  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.52, 0.55, 14, 1, true),
    shadeMat
  );
  shade.position.y = 2.38;

  const light = new THREE.PointLight(0xffb347, 3.2, 12);
  light.position.set(0, 2.22, 0);

  group.add(base, pole, shade, light);
  enableShadows(group);

  // Interacción opcional incorporada: prender y apagar la lámpara
  let isLampOn = true;
  group.userData.toggleLight = () => {
    isLampOn = !isLampOn;
    light.intensity = isLampOn ? 3.2 : 0;
    shadeMat.emissiveIntensity = isLampOn ? 0.95 : 0.04;
    shadeMat.userData.__origEmissiveHex = shadeMat.emissive.getHex();
    shadeMat.userData.__origEmissiveIntensity = shadeMat.emissiveIntensity;
    return isLampOn;
  };
  group.userData.isToggleableLight = true;
  group.userData.lightLabel = 'Lámpara de Pie';

  return group;
}

function buildNeonSign() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.75,
    roughness: 0.35,
  });
  const neonCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const neonPink = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Soportes
  const legGeo = new THREE.BoxGeometry(0.12, 0.85, 0.35);
  for (const lx of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, 0.425, 0);
    group.add(leg);
  }

  // Tablero oscuro
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 0.14), frameMat);
  board.position.y = 1.42;
  group.add(board);

  // Marco neón exterior
  const hBarGeo = new THREE.BoxGeometry(2.34, 0.06, 0.06);
  const topNeon = new THREE.Mesh(hBarGeo, neonCyan);
  topNeon.position.set(0, 1.96, 0.09);
  const botNeon = new THREE.Mesh(hBarGeo, neonCyan);
  botNeon.position.set(0, 0.88, 0.09);

  // Símbolo `</>` central en neón rosa/coral
  const slash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.06), neonPink);
  slash.position.set(0, 1.42, 0.09);
  slash.rotation.z = -0.35;

  const bracketSeg = new THREE.BoxGeometry(0.07, 0.36, 0.06);
  const leftTop = new THREE.Mesh(bracketSeg, neonCyan);
  leftTop.position.set(-0.55, 1.53, 0.09);
  leftTop.rotation.z = -0.72;
  const leftBot = new THREE.Mesh(bracketSeg, neonCyan);
  leftBot.position.set(-0.55, 1.31, 0.09);
  leftBot.rotation.z = 0.72;

  const rightTop = new THREE.Mesh(bracketSeg, neonCyan);
  rightTop.position.set(0.55, 1.53, 0.09);
  rightTop.rotation.z = 0.72;
  const rightBot = new THREE.Mesh(bracketSeg, neonCyan);
  rightBot.position.set(0.55, 1.31, 0.09);
  rightBot.rotation.z = -0.72;

  const glow = new THREE.PointLight(0x22d3ee, 2.0, 9);
  glow.position.set(0, 1.42, 0.65);

  group.add(topNeon, botNeon, slash, leftTop, leftBot, rightTop, rightBot, glow);
  return enableShadows(group);
}

function buildStreetPost() {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.82,
    roughness: 0.32,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xffb703,
    emissiveIntensity: 1.7,
    roughness: 0.2,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.35, 8), ironMat);
  plinth.position.y = 0.175;

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 2.75, 8), ironMat);
  post.position.y = 1.7;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.09), ironMat);
  arm.position.set(0.35, 3.05, 0);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 8), ironMat);
  hood.position.set(0.7, 3.02, 0);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bulbMat);
  bulb.position.set(0.7, 2.88, 0);

  const light = new THREE.PointLight(0xffcf66, 3.0, 13);
  light.position.set(0.7, 2.75, 0);

  group.add(plinth, post, arm, hood, bulb, light);
  return enableShadows(group);
}

/* ============================================================================
 * CATÁLOGO DE PREFABS ORGANIZADO POR CATEGORÍAS Y SUBMENÚS
 * ============================================================================ */

export const PREFAB_CATEGORIES = [
  {
    id: 'terrain',
    name: 'Suelos y Terreno',
    items: [
      {
        prefabId: 'grass_block',
        name: 'Bloque de Césped',
        collisionMode: 'walkable',
        create: buildGrassBlock,
      },
      {
        prefabId: 'stone_path',
        name: 'Camino de Piedra / Baldosa',
        collisionMode: 'walkable',
        create: buildStonePath,
      },
      {
        prefabId: 'wood_platform',
        name: 'Plataforma Elevada de Madera',
        collisionMode: 'walkable',
        create: buildWoodPlatform,
      },
      {
        prefabId: 'water_puddle',
        name: 'Charco / Agua Estilizada',
        collisionMode: 'none',
        create: buildWaterPuddle,
      },
    ],
  },
  {
    id: 'furniture',
    name: 'Muebles',
    items: [
      {
        prefabId: 'desk_minimal',
        name: 'Escritorio Minimalista',
        collisionMode: 'solid',
        create: buildDeskMinimal,
      },
      {
        prefabId: 'chair_simple',
        name: 'Silla Simple',
        collisionMode: 'solid',
        create: buildChairSimple,
      },
      {
        prefabId: 'bed_basic',
        name: 'Cama Básica',
        collisionMode: 'solid',
        create: buildBedBasic,
      },
      {
        prefabId: 'shelf_low',
        name: 'Estantería Baja',
        collisionMode: 'solid',
        create: buildShelfLow,
      },
    ],
  },
  {
    id: 'nature',
    name: 'Naturaleza',
    items: [
      {
        prefabId: 'tree_lowpoly',
        name: 'Arbolito Low-Poly',
        collisionMode: 'solid',
        create: buildTreeLowPoly,
      },
      {
        prefabId: 'bush_small',
        name: 'Arbusto / Yuyo Pequeño',
        collisionMode: 'solid',
        create: buildBushSmall,
      },
      {
        prefabId: 'potted_plant',
        name: 'Maceta con Planta',
        collisionMode: 'solid',
        create: buildPottedPlant,
      },
    ],
  },
  {
    id: 'lights',
    name: 'Luces y Carteles',
    items: [
      {
        prefabId: 'floor_lamp',
        name: 'Lámpara de Pie Interactiva',
        collisionMode: 'solid',
        create: buildFloorLamp,
      },
      {
        prefabId: 'neon_sign',
        name: 'Cartel Luminoso / Neón',
        collisionMode: 'solid',
        create: buildNeonSign,
      },
      {
        prefabId: 'street_post',
        name: 'Poste de Luz Pequeño',
        collisionMode: 'solid',
        create: buildStreetPost,
      },
    ],
  },
];

const PREFABS_BY_ID = new Map();
for (const category of PREFAB_CATEGORIES) {
  for (const item of category.items) {
    PREFABS_BY_ID.set(item.prefabId, { ...item, categoryId: category.id });
  }
}

export function getPrefabDefinition(prefabId) {
  return PREFABS_BY_ID.get(prefabId) || null;
}

/**
 * Instancia un prefab procedural por su `prefabId`.
 */
export function createProceduralPrefab(prefabId) {
  const def = PREFABS_BY_ID.get(prefabId);
  if (!def) {
    throw new Error(`[Prefabs] No existe ningún prefab con prefabId="${prefabId}".`);
  }
  const object3D = def.create();
  return {
    object3D,
    definition: def,
  };
}
