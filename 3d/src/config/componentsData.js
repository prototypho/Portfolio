import { getLanguage, getTranslations, TRANSLATIONS } from '../i18n.js';

/* ==========================================================================
   DATOS EDITABLES DEL PORTAFOLIO (www.jr-developer.de)
   - Las URLs, rutas de miniaturas y logos se configuran aquí abajo.
   - Los textos traducidos (DE / EN / ES) viven centralizados en `src/i18n.js`.
   ========================================================================== */

/**
 * 1. PROYECTOS ONLINE (Mostrados al interactuar con la Tarjeta Gráfica / GPU)
 * - Coloca la captura de tu proyecto principal en `public/assets/proyecto-principal.jpg` (o .png / .webp).
 * - Cuando subas los otros dos proyectos, cambia `comingSoon: false` y completa `url` y `thumbnail`.
 */
export const PROJECTS = [
  {
    id: 'proyecto_principal',
    featured: true,                                      // [AJUSTABLE] Proyecto principal con miniatura destacada
    comingSoon: false,                                   // [AJUSTABLE] false = activo con botón externo
    title: 'JR Developer · Web & Portfolio',             // [AJUSTABLE] Título base (traducido en src/i18n.js)
    tag: 'Online',                                       // [AJUSTABLE]
    displayDomain: 'www.jr-developer.de',                // [AJUSTABLE] Dominio visible en la barra superior
    thumbnail: `${import.meta.env.BASE_URL}assets/proyecto-principal.jpg`,         // [AJUSTABLE] Captura en `public/assets/proyecto-principal.jpg`
    summary:
      'Plataforma oficial con arquitectura moderna, despliegue optimizado en servidor propio y experiencia 3D.',
    url: 'https://www.jr-developer.de',                  // [AJUSTABLE] Enlace que abre en nueva pestaña
    ctaLabel: 'Abrir proyecto ↗',
  },
  {
    id: 'proyecto_demo_2',
    featured: false,
    comingSoon: true,                                    // [AJUSTABLE] Cambia a `false` cuando publiques este proyecto
    title: 'Full-Stack Project #02',
    tag: 'Próximamente',
    thumbnail: `${import.meta.env.BASE_URL}assets/proyecto-2.jpg`,                 // [AJUSTABLE] Ruta opcional para futura miniatura
    summary: 'Aplicación web interactiva con panel de gestión y datos de demostración.',
    url: '',                                             // [AJUSTABLE] URL cuando esté online
    ctaLabel: 'Ver demo ↗',
  },
  {
    id: 'proyecto_demo_3',
    featured: false,
    comingSoon: true,                                    // [AJUSTABLE] Cambia a `false` cuando publiques este proyecto
    title: 'Automation & Dashboard #03',
    tag: 'Próximamente',
    thumbnail: `${import.meta.env.BASE_URL}assets/proyecto-3.jpg`,                 // [AJUSTABLE] Ruta opcional para futura miniatura
    summary: 'Sistema automatizado y visualización en tiempo real listo para próxima demo.',
    url: '',                                             // [AJUSTABLE] URL cuando esté online
    ctaLabel: 'Ver demo ↗',
  },
];

/**
 * 2. STACK TÉCNICO Y LENGUAJES (Mostrados al interactuar con la Memoria RAM)
 */
export const TECH_STACK = [
  { name: 'JavaScript (ES6+)', catKey: 'js', category: 'Language', badge: 'JS', logo: `${import.meta.env.BASE_URL}logos/javascript.svg` }, // [AJUSTABLE]
  { name: 'Python', catKey: 'py', category: 'Backend & Scripts', badge: 'PY', logo: '' },                        // [AJUSTABLE]
  { name: 'HTML5 & CSS3', catKey: 'htmlcss', category: 'Frontend UI', badge: 'UI', logo: `${import.meta.env.BASE_URL}logos/html5.svg` },   // [AJUSTABLE]
  { name: 'Three.js / WebGL', catKey: 'three', category: '3D Web', badge: '3D', logo: `${import.meta.env.BASE_URL}logos/threejs.svg` },    // [AJUSTABLE]
  { name: 'Node.js', catKey: 'node', category: 'Runtime & APIs', badge: 'ND', logo: '' },                        // [AJUSTABLE]
  { name: 'Nginx & Linux VPS', catKey: 'nginx', category: 'Infrastructure', badge: 'NX', logo: '' },             // [AJUSTABLE]
  { name: 'Vite', catKey: 'vite', category: 'Build Tool', badge: 'VT', logo: `${import.meta.env.BASE_URL}logos/vite.svg` },                // [AJUSTABLE]
  { name: 'Blender 3D', catKey: 'blender', category: '3D Modeling', badge: 'BL', logo: `${import.meta.env.BASE_URL}logos/blender.svg` },   // [AJUSTABLE]
];

/**
 * 3. SERVICIOS PROFESIONALES (Mostrados en la pestaña "Servicios" del Escritorio y en el panel de Servicios)
 */
export const SERVICES_LIST = [
  {
    title: 'Desarrollo Web Estático & Full-Stack',       // [AJUSTABLE]
    tag: 'Web & APIs',                                   // [AJUSTABLE]
    summary: 'Sitios corporativos ultrarrápidos, aplicaciones a medida y despliegue en producción.', // [AJUSTABLE]
  },
  {
    title: 'Mantenimiento & Servidores',                 // [AJUSTABLE]
    tag: 'Nginx / VPS',                                  // [AJUSTABLE]
    summary: 'Optimización de rendimiento, actualizaciones, certificados SSL, copias y soporte técnico.', // [AJUSTABLE]
  },
  {
    title: 'Automatizaciones & Herramientas',            // [AJUSTABLE]
    tag: 'Python / Node',                                // [AJUSTABLE]
    summary: 'Scripts personalizados, integración de APIs y automatización de tareas repetitivas.', // [AJUSTABLE]
  },
  {
    title: 'Experiencias 3D Interactivas',               // [AJUSTABLE]
    tag: 'Three.js',                                     // [AJUSTABLE]
    summary: 'Escenarios 3D explorables en navegador que diferencian tu marca sin instalar nada.', // [AJUSTABLE]
  },
];

/**
 * 4. CONFIGURACIÓN DE LA WEB CLÁSICA (Mostrada en el Escritorio Gamer)
 */
export const CLASSIC_WEB_CONFIG = {
  url: '/clasica/index.html',                            // [AJUSTABLE] Enlace interno directo a la web clásica estática
  displayDomain: 'Versión Clásica · /clasica/index.html', // [AJUSTABLE] Etiqueta en la barra superior de la vista previa
  versionTag: 'v1.0 Clásica',                            // [AJUSTABLE] Etiqueta de versión
  thumbnail: `${import.meta.env.BASE_URL}images/jr-developer-v1.png`,              // [AJUSTABLE] Miniatura en `public/images/jr-developer-v1.png`
  ctaLabel: 'Ver web clásica →',                         // [AJUSTABLE] Texto del botón interno
};

/**
 * Configuración centralizada de la placa madre real (.glb).
 */
export const BOARD_CONFIG = {
  modelPath: `${import.meta.env.BASE_URL}models/motherboard.glb`,
  worldScaleMultiplier: 2.25, // [AJUSTABLE] Factor de ampliación del escenario respecto al tamaño original
  targetShortSide: 45,        // [AJUSTABLE] Escala objetivo del lado horizontal menor
  targetMaxSide: 72,          // [AJUSTABLE] Límite superior para placas alargadas
  margin: 0.75,               // [AJUSTABLE] Margen de seguridad interior respecto a los bordes
  showPlaceholders: false,    // [AJUSTABLE] Mostrar u ocultar cubos placeholder antiguos
};

// Colores corporativos en formato hexadecimal para Three.js y acentos de HUD
export const CORPORATE_COLORS = {
  gold: 0xd4af37,
  goldBright: 0xf0c954,
  silver: 0xc0c0c0,
  silverLight: 0xe5e7eb,
};

/**
 * Catálogo de paneles interactivos disponibles por `panelId`.
 */
export const PANELS_CATALOG = {
  gpu_info: {
    panelId: 'gpu_info',
    type: 'gpu_projects',
    name: 'Proyectos Online',
    subtitle: 'Tarjeta Gráfica (GPU) · Despliegues Web',
    desc: 'Proyecto principal activo y próximos lanzamientos en preparación:',
    color: CORPORATE_COLORS.gold,
    highlightColor: CORPORATE_COLORS.goldBright,
    defaultDistance: 5.8,
    projects: PROJECTS,
  },
  ram_info: {
    panelId: 'ram_info',
    type: 'tech_stack',
    name: 'Stack Técnico & Lenguajes',
    subtitle: 'Memoria RAM · Tecnologías de Desarrollo',
    desc: 'Lenguajes, entornos e infraestructura que utilizo en mis desarrollos:',
    color: CORPORATE_COLORS.silverLight,
    highlightColor: CORPORATE_COLORS.gold,
    defaultDistance: 5.2,
    techStack: TECH_STACK,
  },
  web_estatica_info: {
    panelId: 'web_estatica_info',
    type: 'static_web',
    name: 'JR Developer · Web Clásica & Servicios',
    subtitle: 'Estación Principal · Versión Estática v1.0',
    desc: 'Accede directamente a la versión clásica estática de la web o consulta los servicios disponibles:',
    color: CORPORATE_COLORS.gold,
    highlightColor: CORPORATE_COLORS.goldBright,
    defaultDistance: 5.8,
    staticWeb: CLASSIC_WEB_CONFIG,
    services: SERVICES_LIST,
  },
  servicios_info: {
    panelId: 'servicios_info',
    type: 'services',
    name: 'Servicios Profesionales',
    subtitle: 'Soluciones Web, Automatización y 3D',
    desc: 'Servicios disponibles para empresas, marcas y proyectos digitales:',
    color: CORPORATE_COLORS.gold,
    highlightColor: CORPORATE_COLORS.goldBright,
    defaultDistance: 5.2,
    services: SERVICES_LIST,
  },
  trabajos_info: {
    panelId: 'trabajos_info',
    type: 'services',
    name: 'Servicios & Soluciones',
    subtitle: 'Unidad NVMe M.2 · Qué Puedo Construir Para Ti',
    desc: 'Desarrollo integral desde sitios estáticos ultrarrápidos hasta automatizaciones y entornos 3D:',
    color: CORPORATE_COLORS.gold,
    highlightColor: CORPORATE_COLORS.goldBright,
    defaultDistance: 5.0,
    services: SERVICES_LIST,
  },
  tecnologias_info: {
    panelId: 'tecnologias_info',
    type: 'tech_logos',
    name: 'Motor de esta Experiencia 3D',
    subtitle: 'Arquitectura Interactiva · Stack Visual',
    desc: 'Herramientas utilizadas específicamente para construir esta placa madre explorable:',
    color: CORPORATE_COLORS.silver,
    highlightColor: CORPORATE_COLORS.gold,
    defaultDistance: 5.4,
    techLogos: [
      { name: 'Three.js', logo: `${import.meta.env.BASE_URL}logos/threejs.svg`, badge: '3D' },
      { name: 'JavaScript', logo: `${import.meta.env.BASE_URL}logos/javascript.svg`, badge: 'JS' },
      { name: 'Vite', logo: `${import.meta.env.BASE_URL}logos/vite.svg`, badge: 'VT' },
      { name: 'HTML5', logo: `${import.meta.env.BASE_URL}logos/html5.svg`, badge: 'H5' },
      { name: 'CSS3', logo: `${import.meta.env.BASE_URL}logos/css3.svg`, badge: 'C3' },
      { name: 'Blender', logo: `${import.meta.env.BASE_URL}logos/blender.svg`, badge: 'BL' },
    ],
  },
  cpu_info: {
    panelId: 'cpu_info',
    type: 'services',
    name: 'Arquitectura & Servicios',
    subtitle: 'CPU · Núcleo de Desarrollo',
    desc: 'Soluciones de software, infraestructura y experiencias interactivas:',
    color: CORPORATE_COLORS.gold,
    highlightColor: CORPORATE_COLORS.goldBright,
    defaultDistance: 4.8,
    services: SERVICES_LIST,
  },
};

// Alias cortos por compatibilidad
const PANEL_ALIASES = {
  cpu: 'cpu_info',
  gpu: 'gpu_info',
  ram: 'ram_info',
  trabajos: 'trabajos_info',
  servicios: 'servicios_info',
  tecnologias: 'tecnologias_info',
  web_estatica: 'web_estatica_info',
};

// Reglas automáticas de vinculación por nombre de archivo `.glb` o `id` del objeto en `scene-layout.json`
const AUTO_LINK_PATTERNS = [
  { regex: /(?:^|[/\-_])(gpu|grafica|graphics_card|rtx|gtx)(?:[\-_.]|$)/i, panelId: 'gpu_info' },
  { regex: /(?:^|[/\-_])(ram|memoria_ram|dimm)(?:[\-_.]|$)/i, panelId: 'ram_info' },
  { regex: /(?:^|[/\-_])(cpu|procesador|ryzen|intel)(?:[\-_.]|$)/i, panelId: 'cpu_info' },
  { regex: /(?:^|[/\-_])(nvme|nmve|ssd)(?:[\-_.]|$)/i, panelId: 'trabajos_info' },
];

export function getPanelPreset(panelId) {
  if (!panelId) return null;
  const normalized = PANEL_ALIASES[panelId] || panelId;
  return PANELS_CATALOG[normalized] || null;
}

export function inferPanelIdFromModelOrId(modelPath = '', itemId = '') {
  const filename = modelPath.split('/').pop() || '';
  for (const rule of AUTO_LINK_PATTERNS) {
    if (rule.regex.test(filename) || rule.regex.test(itemId)) {
      return rule.panelId;
    }
  }
  return null;
}

// Etiquetas legacy guardadas en `scene-layout.json` que deben traducirse automáticamente según el idioma activo
const DEFAULT_CATALOG_LABELS = new Set([
  'Mis Trabajos Realizados',
  'Tecnologías y Lenguajes',
  'Web Clásica · Versión 1.0',
  'jr-developer.de · Versión 1.0',
  'Tarjeta Gráfica',
  'Tarjeta Gráfica (GPU)',
  'Memoria RAM',
  'CPU',
]);

for (const langDict of Object.values(TRANSLATIONS)) {
  for (const p of Object.values(langDict.panels || {})) {
    if (p?.name) DEFAULT_CATALOG_LABELS.add(p.name);
  }
}

/**
 * Devuelve una copia localizada del contenido de un ítem del HUD (`gpu_info`, `ram_info`,
 * `web_estatica_info`, `servicios_info`, `trabajos_info`, `tecnologias_info`, `cpu_info`)
 * en el idioma activo (`de`, `en` o `es`).
 */
export function localizeHudItem(item, lang = getLanguage()) {
  if (!item) return null;

  const t = getTranslations(lang);

  // Interruptor de lámpara procedural
  if (item.type === 'toggle_light') {
    const isDefaultLamp =
      !item.name ||
      item.name === 'Lámpara' ||
      item.name === 'Lámpara de Pie' ||
      item.name === 'Stehlampe' ||
      item.name === 'Floor Lamp';
    return {
      ...item,
      name: isDefaultLamp ? t.hudCommon.defaultLampName : item.name,
      promptVerb: t.prompt.toggleLight,
    };
  }

  const normalizedId = PANEL_ALIASES[item.panelId] || item.panelId;
  const panelTrans = normalizedId ? t.panels?.[normalizedId] : null;
  if (!panelTrans) {
    return item;
  }

  const useTranslatedName =
    !item.hasCustomLabel || DEFAULT_CATALOG_LABELS.has(item.name);

  const localized = {
    ...item,
    name: useTranslatedName ? panelTrans.name : item.name,
    subtitle: item.hasCustomSubtitle ? item.subtitle : panelTrans.subtitle,
    desc: item.hasCustomDesc ? item.desc : panelTrans.desc,
  };

  if (localized.type === 'gpu_projects' && Array.isArray(localized.projects)) {
    const transProjects = panelTrans.projects || [];
    localized.projects = localized.projects.map((proj, idx) => {
      const tp = transProjects[idx];
      if (!tp) return proj;
      return {
        ...proj,
        title: tp.title || proj.title,
        tag: proj.comingSoon ? tp.tag || t.hudCommon.comingSoonTag : tp.tag || t.hudCommon.onlineTag,
        summary: tp.summary || proj.summary,
        ctaLabel: tp.ctaLabel || proj.ctaLabel,
      };
    });
  }

  if (localized.type === 'tech_stack' && Array.isArray(localized.techStack)) {
    localized.techStack = localized.techStack.map((tech) => ({
      ...tech,
      category: (tech.catKey && t.techCategories?.[tech.catKey]) || tech.category,
    }));
  }

  if (Array.isArray(localized.services) && Array.isArray(t.servicesList)) {
    localized.services = t.servicesList;
  }

  if (localized.type === 'static_web' && localized.staticWeb) {
    localized.staticWeb = {
      ...localized.staticWeb,
      displayDomain: panelTrans.displayDomain || localized.staticWeb.displayDomain,
      versionTag: panelTrans.versionTag || localized.staticWeb.versionTag,
      ctaLabel: panelTrans.ctaLabel || localized.staticWeb.ctaLabel,
    };
  }

  return localized;
}

/**
 * Resuelve la configuración final de interacción para un objeto de `scene-layout.json`.
 * Devuelve `null` si el objeto es puramente decorativo.
 */
export function resolveLayoutInteraction(entry) {
  if (entry.interaction === false) {
    return null;
  }

  const rawInteraction =
    entry.interaction && typeof entry.interaction === 'object' ? entry.interaction : null;

  const inferredPanelId = !rawInteraction
    ? inferPanelIdFromModelOrId(entry.model, entry.id)
    : null;

  if (!rawInteraction && !inferredPanelId) {
    return null;
  }

  const panelId = rawInteraction?.panelId || inferredPanelId || '';
  const preset = getPanelPreset(panelId);

  const rawLabel = rawInteraction?.label?.trim() || '';
  const hasCustomLabel = Boolean(rawLabel && !DEFAULT_CATALOG_LABELS.has(rawLabel));
  const hasCustomSubtitle = Boolean(rawInteraction?.subtitle?.trim());
  const hasCustomDesc = Boolean(rawInteraction?.desc?.trim());

  const label = hasCustomLabel ? rawLabel : preset?.name || rawLabel || entry.id;
  const subtitle =
    rawInteraction?.subtitle?.trim() ||
    preset?.subtitle ||
    (panelId ? `Panel: ${panelId}` : 'Objeto interactivo');
  const desc =
    rawInteraction?.desc?.trim() ||
    preset?.desc ||
    `Interactuando con ${label}.`;
  const dist =
    Number(rawInteraction?.distance) > 0
      ? Number(rawInteraction.distance)
      : preset?.defaultDistance ?? 4.5;

  const baseTarget = {
    id: entry.id,
    panelId: preset?.panelId || panelId || null,
    type: preset?.type || 'default',
    name: label,
    subtitle,
    desc,
    hasCustomLabel,
    hasCustomSubtitle,
    hasCustomDesc,
    dist,
    color: preset?.color ?? CORPORATE_COLORS.gold,
    highlightColor: preset?.highlightColor ?? CORPORATE_COLORS.goldBright,
    projects: preset?.projects || null,
    techStack: preset?.techStack || null,
    techLogos: preset?.techLogos || null,
    staticWeb: preset?.staticWeb || null,
    services: preset?.services || null,
  };

  return localizeHudItem(baseTarget);
}

/**
 * Cubos placeholder originales (solo se instancian si `BOARD_CONFIG.showPlaceholders` es `true` o `'auto'`).
 */
export const COMPONENTS_DATA = [
  {
    id: 'cpu',
    panelId: 'cpu_info',
    name: PANELS_CATALOG.cpu_info.name,
    subtitle: PANELS_CATALOG.cpu_info.subtitle,
    desc: PANELS_CATALOG.cpu_info.desc,
    size: [3, 0.6, 3],
    pos: [-4, 0.3, -4],
    color: PANELS_CATALOG.cpu_info.color,
    highlightColor: PANELS_CATALOG.cpu_info.highlightColor,
    dist: 3.2,
  },
  {
    id: 'gpu',
    panelId: 'gpu_info',
    name: PANELS_CATALOG.gpu_info.name,
    subtitle: PANELS_CATALOG.gpu_info.subtitle,
    desc: PANELS_CATALOG.gpu_info.desc,
    size: [6, 1.2, 2],
    pos: [3, 0.6, 3],
    color: PANELS_CATALOG.gpu_info.color,
    highlightColor: PANELS_CATALOG.gpu_info.highlightColor,
    dist: 4.5,
  },
  {
    id: 'ram',
    panelId: 'ram_info',
    name: PANELS_CATALOG.ram_info.name,
    subtitle: PANELS_CATALOG.ram_info.subtitle,
    desc: PANELS_CATALOG.ram_info.desc,
    size: [1, 1.5, 5],
    pos: [5, 0.75, -4],
    color: PANELS_CATALOG.ram_info.color,
    highlightColor: PANELS_CATALOG.gpu_info.highlightColor,
    dist: 3.8,
  },
];
