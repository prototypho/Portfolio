/* ==========================================================================
   SISTEMA CENTRALIZADO DE MULTI-IDIOMA (i18n): ALEMÁN (por defecto), INGLÉS Y ESPAÑOL
   Modifica libremente cualquier texto dentro de `TRANSLATIONS` marcado con [AJUSTABLE]
   ========================================================================== */

export const SUPPORTED_LANGUAGES = ['de', 'en', 'es'];
export const DEFAULT_LANGUAGE = 'de'; // [AJUSTABLE] Idioma por defecto cuando no coincide 'es' ni 'en'
export const LANGUAGE_STORAGE_KEY = 'jr_lang';

export const TRANSLATIONS = {
  /* ========================================================================
     1. DEUTSCH (Idioma por defecto)
     ======================================================================== */
  de: {
    pageTitle: 'JR Developer · Interaktives 3D-Erlebnis', // [AJUSTABLE]

    splash: {
      headline: 'Willkommen in der neuen Ära der Websites', // [AJUSTABLE]
      loadingBtn: 'Wird geladen...',
      startMusicBtn: 'Mit Musik starten',
      startSilentBtn: 'Ohne Musik starten',
      classicLink: 'Zur klassischen Website →',
      statusEnv: '3D-Umgebung wird geladen...',
      statusTextures: '3D-Texturen werden verarbeitet...',
      statusLayout: 'Szenen-Layout wird geladen...',
      statusBoard: '3D-Motherboard wird geladen...',
      statusCharacter: 'Charakter & Animationen werden geladen...',
      statusModelPrefix: 'Lade',
      statusCompiling: '3D-Shader werden kompiliert...',
      statusChecking: 'Verbleibende Ressourcen werden geprüft...',
      statusReady: '3D-Umgebung bereit zum Erkunden',
      statusReadyPartial: 'Szene bereit (einige optionale Assets fehlen)',
    },

    audio: {
      musicOn: '🔊 Musik: An',
      musicOff: '🔇 Musik: Aus',
      toggleTitle: 'Hintergrundmusik stummschalten / aktivieren',
    },

    controls: {
      title: 'Steuerung',
      hideBtn: 'Ausblenden',
      hideTitle: 'Steuerung ausblenden (H)',
      showBtn: 'Steuerung anzeigen',
      showTitle: 'Steuerung anzeigen (H)',
      modeThirdPerson: 'Ansicht: 3. Person',
      modeFirstPerson: 'Ansicht: 1. Person',
      moveBoard: 'Auf dem Board bewegen',
      wheelKey: 'Mausrad',
      wheelZoom: 'Kamera rein- / rauszoomen',
      forwardBack: 'Vorwärts / Rückwärts',
      turnLeftRight: 'Links / Rechts drehen',
      runCrouchSlideHtml:
        'Rennen · <kbd>C</kbd> Ducken · <kbd>W</kbd>+<kbd>C</kbd> Rutschen',
      spaceKey: 'Leertaste',
      jumpBlocks: 'Springen / Blöcke erklimmen',
      switchToFirst: 'Zur 1.-Person-Kamera (Augen) wechseln',
      switchToThird: 'Zur 3.-Person-Kamera wechseln',
      interactAndHideHtml:
        'Info öffnen / schließen · <kbd>H</kbd> Ausblenden',
      tipHtml:
        '<strong>Tipp:</strong> Nähere dich einem beleuchteten Objekt und drücke <kbd>F</kbd> oder <strong>klicke</strong>.',
    },

    prompt: {
      orClick: 'oder Klick:',
      viewInfoOf: 'Info zu',
      toggleLight: 'Ein- / Ausschalten:',
    },

    hudCommon: {
      closeTitle: 'Schließen (Esc)',
      systemComponent: 'Systemkomponente',
      openLink: 'Link öffnen',
      openProject: 'Projekt öffnen ↗',
      viewDemo: 'Demo ansehen ↗',
      onlineTag: 'Online',
      comingSoonTag: 'Demnächst',
      tabClassicWeb: 'Klassische Web',
      tabServices: 'Leistungen',
      classicFallbackTitle: 'Klassische Website v1.0',
      saveScreenshotIn: 'Screenshot speichern unter',
      boardLoadError: 'Fehler beim Laden von /models/motherboard.glb',
      defaultLampName: 'Stehlampe',
    },

    techCategories: {
      js: 'Sprache',
      py: 'Backend & Skripte',
      htmlcss: 'Frontend UI',
      three: '3D Web',
      node: 'Runtime & APIs',
      nginx: 'Infrastruktur',
      vite: 'Build-Tool',
      blender: '3D-Modellierung',
    },

    panels: {
      gpu_info: {
        name: 'Online-Projekte',
        subtitle: 'Grafikkarte (GPU) · Web-Deployments',
        desc: 'Aktives Hauptprojekt und kommende Web-Anwendungen in Vorbereitung:',
        projects: [
          {
            title: 'JR Developer · Web & Portfolio', // [AJUSTABLE]
            tag: 'Online',
            summary:
              'Offizielle Plattform mit moderner Architektur, eigenem Server-Deployment und interaktivem 3D-Erlebnis.', // [AJUSTABLE]
            ctaLabel: 'Projekt öffnen ↗',
          },
          {
            title: 'Full-Stack-Projekt #02', // [AJUSTABLE]
            tag: 'Demnächst',
            summary:
              'Interaktive Webanwendung mit Verwaltungs-Dashboard und Demo-Daten in Vorbereitung.', // [AJUSTABLE]
            ctaLabel: 'Demo ansehen ↗',
          },
          {
            title: 'Automatisierung & Dashboard #03', // [AJUSTABLE]
            tag: 'Demnächst',
            summary:
              'Automatisiertes Workflows-System und Echtzeit-Visualisierung für die nächste Demo.', // [AJUSTABLE]
            ctaLabel: 'Demo ansehen ↗',
          },
        ],
      },

      ram_info: {
        name: 'Tech-Stack & Sprachen',
        subtitle: 'RAM-Speicher · Entwicklungstechnologien',
        desc: 'Programmiersprachen, Frameworks und Server-Infrastruktur in meinem Alltag:',
      },

      web_estatica_info: {
        name: 'JR Developer · Klassische Web & Leistungen',
        subtitle: 'Hauptstation · Statische Version v1.0',
        desc: 'Öffne direkt die klassische statische Version dieser Website oder entdecke meine Leistungen:',
        displayDomain: 'Klassische Version · /clasica/index.html',
        versionTag: 'v1.0 Klassisch',
        ctaLabel: 'Klassische Website ansehen →',
      },

      servicios_info: {
        name: 'Meine Leistungen',
        subtitle: 'Webentwicklung, Automatisierung & 3D',
        desc: 'Individuelle digitale Lösungen für Unternehmen, Marken und Projekte:',
      },

      trabajos_info: {
        name: 'Leistungen & Lösungen',
        subtitle: 'NVMe M.2 · Was ich für Sie entwickle',
        desc: 'Von ultraschnellen statischen Websites bis zu Automatisierungen und 3D-Erlebnissen:',
      },

      tecnologias_info: {
        name: 'Engine dieses 3D-Erlebnisses',
        subtitle: 'Interaktive Architektur · Visueller Stack',
        desc: 'Technologien und Werkzeuge, mit denen dieses begehbare Motherboard entwickelt wurde:',
      },

      cpu_info: {
        name: 'Architektur & Leistungen',
        subtitle: 'CPU · Entwicklungskern',
        desc: 'Softwarelösungen, Server-Infrastruktur und interaktive Web-Erlebnisse:',
      },
    },

    servicesList: [
      {
        title: 'Statische & Full-Stack Webentwicklung', // [AJUSTABLE]
        tag: 'Web & APIs',
        summary:
          'Ultraschnelle Unternehmenswebsites, maßgeschneiderte Web-Apps und sauberes Server-Deployment.', // [AJUSTABLE]
      },
      {
        title: 'Wartung & Server-Betreuung', // [AJUSTABLE]
        tag: 'Nginx / VPS',
        summary:
          'Performance-Optimierung, Sicherheits-Updates, SSL-Zertifikate, Backups und technischer Support.', // [AJUSTABLE]
      },
      {
        title: 'Automatisierungen & Tools', // [AJUSTABLE]
        tag: 'Python / Node',
        summary:
          'Individuelle Skripte, API-Integrationen und Automatisierung wiederkehrender Geschäftsprozesse.', // [AJUSTABLE]
      },
      {
        title: 'Interaktive 3D-Web-Erlebnisse', // [AJUSTABLE]
        tag: 'Three.js',
        summary:
          'Begehbare 3D-Szenen direkt im Browser, die Ihre Marke ohne Installation hervorheben.', // [AJUSTABLE]
      },
    ],
  },

  /* ========================================================================
     2. ENGLISH
     ======================================================================== */
  en: {
    pageTitle: 'JR Developer · Interactive 3D Experience', // [AJUSTABLE]

    splash: {
      headline: 'Welcome to the new era of websites', // [AJUSTABLE]
      loadingBtn: 'Loading...',
      startMusicBtn: 'Start with music',
      startSilentBtn: 'Enter without music',
      classicLink: 'Go to classic website →',
      statusEnv: 'Loading 3D environment...',
      statusTextures: 'Processing 3D textures...',
      statusLayout: 'Loading scene layout...',
      statusBoard: 'Loading 3D motherboard...',
      statusCharacter: 'Loading character & animations...',
      statusModelPrefix: 'Loading',
      statusCompiling: 'Compiling 3D shaders...',
      statusChecking: 'Checking remaining assets...',
      statusReady: '3D environment ready to explore',
      statusReadyPartial: 'Scene ready (some optional assets failed)',
    },

    audio: {
      musicOn: '🔊 Music: On',
      musicOff: '🔇 Music: Off',
      toggleTitle: 'Mute / Unmute background music',
    },

    controls: {
      title: 'Controls',
      hideBtn: 'Hide',
      hideTitle: 'Hide controls (H)',
      showBtn: 'Show controls',
      showTitle: 'Show controls (H)',
      modeThirdPerson: 'View: 3rd Person',
      modeFirstPerson: 'View: 1st Person',
      moveBoard: 'Move across the board',
      wheelKey: 'Wheel',
      wheelZoom: 'Zoom camera in / out',
      forwardBack: 'Forward / Backward',
      turnLeftRight: 'Turn left / right',
      runCrouchSlideHtml:
        'Run · <kbd>C</kbd> Crouch · <kbd>W</kbd>+<kbd>C</kbd> Slide',
      spaceKey: 'Space',
      jumpBlocks: 'Jump / Climb blocks',
      switchToFirst: 'Switch to 1st-person camera (eyes)',
      switchToThird: 'Switch to 3rd-person camera',
      interactAndHideHtml:
        'Open / close info · <kbd>H</kbd> Hide panel',
      tipHtml:
        '<strong>Tip:</strong> Approach a highlighted component and press <kbd>F</kbd> or <strong>click</strong>.',
    },

    prompt: {
      orClick: 'or click:',
      viewInfoOf: 'View info:',
      toggleLight: 'Turn on / off:',
    },

    hudCommon: {
      closeTitle: 'Close (Esc)',
      systemComponent: 'System component',
      openLink: 'Open link',
      openProject: 'Open project ↗',
      viewDemo: 'View demo ↗',
      onlineTag: 'Online',
      comingSoonTag: 'Coming soon',
      tabClassicWeb: 'Classic Web',
      tabServices: 'Services',
      classicFallbackTitle: 'Classic Website v1.0',
      saveScreenshotIn: 'Place screenshot in',
      boardLoadError: 'Failed to load /models/motherboard.glb',
      defaultLampName: 'Floor Lamp',
    },

    techCategories: {
      js: 'Language',
      py: 'Backend & Scripts',
      htmlcss: 'Frontend UI',
      three: '3D Web',
      node: 'Runtime & APIs',
      nginx: 'Infrastructure',
      vite: 'Build Tool',
      blender: '3D Modeling',
    },

    panels: {
      gpu_info: {
        name: 'Online Projects',
        subtitle: 'Graphics Card (GPU) · Live Web Deployments',
        desc: 'Featured live project and upcoming deployments in preparation:',
        projects: [
          {
            title: 'JR Developer · Web & Portfolio', // [AJUSTABLE]
            tag: 'Online',
            summary:
              'Official platform built with modern architecture, self-hosted deployment, and interactive 3D.', // [AJUSTABLE]
            ctaLabel: 'Open project ↗',
          },
          {
            title: 'Full-Stack Project #02', // [AJUSTABLE]
            tag: 'Coming soon',
            summary:
              'Interactive web application with management dashboard and demo dataset.', // [AJUSTABLE]
            ctaLabel: 'View demo ↗',
          },
          {
            title: 'Automation & Dashboard #03', // [AJUSTABLE]
            tag: 'Coming soon',
            summary:
              'Automated workflow system and real-time visualization ready for upcoming demo.', // [AJUSTABLE]
            ctaLabel: 'View demo ↗',
          },
        ],
      },

      ram_info: {
        name: 'Tech Stack & Languages',
        subtitle: 'RAM Memory · Development Stack',
        desc: 'Programming languages, runtimes, and infrastructure I use every day:',
      },

      web_estatica_info: {
        name: 'JR Developer · Classic Web & Services',
        subtitle: 'Main Workstation · Static Version v1.0',
        desc: 'Access the classic static version of the website directly or browse my services:',
        displayDomain: 'Classic Version · /clasica/index.html',
        versionTag: 'v1.0 Classic',
        ctaLabel: 'View classic website →',
      },

      servicios_info: {
        name: 'Professional Services',
        subtitle: 'Web Development, Automation & 3D',
        desc: 'Custom digital solutions for businesses, brands, and web projects:',
      },

      trabajos_info: {
        name: 'Services & Solutions',
        subtitle: 'NVMe M.2 · What I Build For You',
        desc: 'End-to-end development from ultra-fast static sites to automations and 3D environments:',
      },

      tecnologias_info: {
        name: '3D Experience Engine',
        subtitle: 'Interactive Architecture · Visual Stack',
        desc: 'Core technologies and tools used to build this explorable motherboard:',
      },

      cpu_info: {
        name: 'Architecture & Services',
        subtitle: 'CPU · Development Core',
        desc: 'Software engineering, server infrastructure, and interactive web experiences:',
      },
    },

    servicesList: [
      {
        title: 'Static & Full-Stack Web Development', // [AJUSTABLE]
        tag: 'Web & APIs',
        summary:
          'Ultra-fast corporate sites, custom web applications, and production server deployment.', // [AJUSTABLE]
      },
      {
        title: 'Maintenance & Server Management', // [AJUSTABLE]
        tag: 'Nginx / VPS',
        summary:
          'Performance tuning, updates, SSL certificates, backups, and ongoing technical support.', // [AJUSTABLE]
      },
      {
        title: 'Automations & Custom Tools', // [AJUSTABLE]
        tag: 'Python / Node',
        summary:
          'Tailored scripts, third-party API integrations, and workflow automation.', // [AJUSTABLE]
      },
      {
        title: 'Interactive 3D Web Experiences', // [AJUSTABLE]
        tag: 'Three.js',
        summary:
          'Explorable browser-based 3D worlds that make your brand stand out with zero installs.', // [AJUSTABLE]
      },
    ],
  },

  /* ========================================================================
     3. ESPAÑOL
     ======================================================================== */
  es: {
    pageTitle: 'JR Developer · Experiencia 3D Interactiva', // [AJUSTABLE]

    splash: {
      headline: 'Bienvenido a la nueva área de las páginas web', // [AJUSTABLE]
      loadingBtn: 'Cargando...',
      startMusicBtn: 'Empezar con música',
      startSilentBtn: 'Entrar sin música',
      classicLink: 'Ir a la web clásica →',
      statusEnv: 'Cargando entorno 3D...',
      statusTextures: 'Procesando texturas 3D...',
      statusLayout: 'Cargando distribución del escenario...',
      statusBoard: 'Cargando placa base 3D...',
      statusCharacter: 'Cargando personaje y animaciones...',
      statusModelPrefix: 'Cargando',
      statusCompiling: 'Compilando shaders 3D...',
      statusChecking: 'Verificando recursos restantes...',
      statusReady: 'Entorno 3D listo para explorar',
      statusReadyPartial: 'Escena lista (algunos recursos opcionales no cargaron)',
    },

    audio: {
      musicOn: '🔊 Música: On',
      musicOff: '🔇 Música: Off',
      toggleTitle: 'Silenciar / Activar música de fondo',
    },

    controls: {
      title: 'Controles',
      hideBtn: 'Ocultar',
      hideTitle: 'Ocultar controles (H)',
      showBtn: 'Mostrar controles',
      showTitle: 'Mostrar controles (H)',
      modeThirdPerson: 'Vista: 3ra Persona',
      modeFirstPerson: 'Vista: 1ra Persona',
      moveBoard: 'Moverse por la placa',
      wheelKey: 'Rueda',
      wheelZoom: 'Acercar / alejar zoom de cámara',
      forwardBack: 'Avanzar / Retroceder',
      turnLeftRight: 'Girar izquierda / derecha',
      runCrouchSlideHtml:
        'Correr · <kbd>C</kbd> Agacharse · <kbd>W</kbd>+<kbd>C</kbd> Slide',
      spaceKey: 'Espacio',
      jumpBlocks: 'Saltar / Subir bloques',
      switchToFirst: 'Cambiar a cámara en 1ra persona (ojos)',
      switchToThird: 'Cambiar a cámara en 3ra persona',
      interactAndHideHtml:
        'Abrir / cerrar info · <kbd>H</kbd> Ocultar panel',
      tipHtml:
        '<strong>Tip:</strong> Acércate a un componente iluminado y pulsa <kbd>F</kbd> o haz <strong>clic</strong>.',
    },

    prompt: {
      orClick: 'o clic:',
      viewInfoOf: 'Ver info de',
      toggleLight: 'Encender / Apagar',
    },

    hudCommon: {
      closeTitle: 'Cerrar (Esc)',
      systemComponent: 'Componente del sistema',
      openLink: 'Abrir enlace',
      openProject: 'Abrir proyecto ↗',
      viewDemo: 'Ver demo ↗',
      onlineTag: 'Online',
      comingSoonTag: 'Próximamente',
      tabClassicWeb: 'Web Clásica',
      tabServices: 'Servicios',
      classicFallbackTitle: 'Web Clásica v1.0',
      saveScreenshotIn: 'Guarda tu captura en',
      boardLoadError: 'No se pudo cargar /models/motherboard.glb',
      defaultLampName: 'Lámpara',
    },

    techCategories: {
      js: 'Lenguaje',
      py: 'Backend & Scripts',
      htmlcss: 'Frontend UI',
      three: '3D Web',
      node: 'Runtime & APIs',
      nginx: 'Infraestructura',
      vite: 'Build Tool',
      blender: 'Modelado GLB',
    },

    panels: {
      gpu_info: {
        name: 'Proyectos Online',
        subtitle: 'Tarjeta Gráfica (GPU) · Despliegues Web',
        desc: 'Proyecto principal activo y próximos lanzamientos en preparación:',
        projects: [
          {
            title: 'JR Developer · Web & Portafolio', // [AJUSTABLE]
            tag: 'Online',
            summary:
              'Plataforma oficial con arquitectura moderna, despliegue optimizado en servidor propio y experiencia 3D.', // [AJUSTABLE]
            ctaLabel: 'Abrir proyecto ↗',
          },
          {
            title: 'Proyecto Full-Stack #02', // [AJUSTABLE]
            tag: 'Próximamente',
            summary:
              'Aplicación web interactiva con panel de gestión y datos de demostración.', // [AJUSTABLE]
            ctaLabel: 'Ver demo ↗',
          },
          {
            title: 'Automatización & Dashboard #03', // [AJUSTABLE]
            tag: 'Próximamente',
            summary:
              'Sistema automatizado y visualización en tiempo real listo para próxima demo.', // [AJUSTABLE]
            ctaLabel: 'Ver demo ↗',
          },
        ],
      },

      ram_info: {
        name: 'Stack Técnico & Lenguajes',
        subtitle: 'Memoria RAM · Tecnologías de Desarrollo',
        desc: 'Lenguajes, entornos e infraestructura que utilizo en mis desarrollos:',
      },

      web_estatica_info: {
        name: 'JR Developer · Web Clásica & Servicios',
        subtitle: 'Estación Principal · Versión Estática v1.0',
        desc: 'Accede directamente a la versión clásica estática de la web o consulta los servicios disponibles:',
        displayDomain: 'Versión Clásica · /clasica/index.html',
        versionTag: 'v1.0 Clásica',
        ctaLabel: 'Ver web clásica →',
      },

      servicios_info: {
        name: 'Servicios Profesionales',
        subtitle: 'Soluciones Web, Automatización y 3D',
        desc: 'Servicios disponibles para empresas, marcas y proyectos digitales:',
      },

      trabajos_info: {
        name: 'Servicios & Soluciones',
        subtitle: 'Unidad NVMe M.2 · Qué Puedo Construir Para Ti',
        desc: 'Desarrollo integral desde sitios estáticos ultrarrápidos hasta automatizaciones y entornos 3D:',
      },

      tecnologias_info: {
        name: 'Motor de esta Experiencia 3D',
        subtitle: 'Arquitectura Interactiva · Stack Visual',
        desc: 'Herramientas utilizadas específicamente para construir esta placa madre explorable:',
      },

      cpu_info: {
        name: 'Arquitectura & Servicios',
        subtitle: 'CPU · Núcleo de Desarrollo',
        desc: 'Soluciones de software, infraestructura y experiencias interactivas:',
      },
    },

    servicesList: [
      {
        title: 'Desarrollo Web Estático & Full-Stack', // [AJUSTABLE]
        tag: 'Web & APIs',
        summary:
          'Sitios corporativos ultrarrápidos, aplicaciones a medida y despliegue en producción.', // [AJUSTABLE]
      },
      {
        title: 'Mantenimiento & Servidores', // [AJUSTABLE]
        tag: 'Nginx / VPS',
        summary:
          'Optimización de rendimiento, actualizaciones, certificados SSL, copias y soporte técnico.', // [AJUSTABLE]
      },
      {
        title: 'Automatizaciones & Herramientas', // [AJUSTABLE]
        tag: 'Python / Node',
        summary:
          'Scripts personalizados, integración de APIs y automatización de tareas repetitivas.', // [AJUSTABLE]
      },
      {
        title: 'Experiencias 3D Interactivas', // [AJUSTABLE]
        tag: 'Three.js',
        summary:
          'Escenarios 3D explorables en navegador que diferencian tu marca sin instalar nada.', // [AJUSTABLE]
      },
    ],
  },
};

function isValidLang(code) {
  return SUPPORTED_LANGUAGES.includes(code);
}

/**
 * Detecta el idioma inicial sin APIs externas:
 * 1) Preferencia guardada previamente en `localStorage`.
 * 2) Idioma principal de `navigator.languages` / `navigator.language`:
 *    - `es*` -> `'es'`
 *    - `en*` -> `'en'`
 *    - Cualquier otro (incluido `de*`) -> `'de'` (alemán por defecto).
 */
export function detectInitialLanguage() {
  try {
    const saved = globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && isValidLang(saved)) {
      return saved;
    }
  } catch {
    // Ignorar errores de acceso a localStorage en modos privados estrictos
  }

  const nav = globalThis.navigator;
  const candidates =
    Array.isArray(nav?.languages) && nav.languages.length > 0
      ? nav.languages
      : [nav?.language || ''];

  const primary = String(candidates[0] || '').trim().toLowerCase();
  if (primary.startsWith('es')) return 'es';
  if (primary.startsWith('en')) return 'en';
  return DEFAULT_LANGUAGE;
}

let currentLanguage = detectInitialLanguage();
const listeners = new Set();

function syncDocumentLangAttribute(lang) {
  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.lang = lang;
    }
    const dict = TRANSLATIONS[lang];
    if (dict?.pageTitle && 'title' in document) {
      document.title = dict.pageTitle;
    }
  }
}

syncDocumentLangAttribute(currentLanguage);

export function getLanguage() {
  return currentLanguage;
}

export function getTranslations(lang = currentLanguage) {
  return TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANGUAGE];
}

/**
 * Cambia el idioma activo al instante, guarda la preferencia en `localStorage`,
 * actualiza `<html lang="...">` y notifica a todos los componentes suscritos.
 */
export function setLanguage(nextLang) {
  const normalized = String(nextLang || '').trim().toLowerCase();
  if (!isValidLang(normalized)) return currentLanguage;

  try {
    globalThis.localStorage?.setItem(LANGUAGE_STORAGE_KEY, normalized);
  } catch {
    // Ignorar si localStorage no está disponible
  }

  const changed = normalized !== currentLanguage;
  currentLanguage = normalized;
  syncDocumentLangAttribute(currentLanguage);

  if (changed) {
    const dict = getTranslations(currentLanguage);
    for (const listener of listeners) {
      listener(currentLanguage, dict);
    }
  }

  return currentLanguage;
}

/**
 * Suscribe una función para actualizar textos en vivo cuando el usuario cambia de idioma.
 */
export function onLanguageChange(callback) {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/**
 * Construye o enlaza un selector minimalista `DE | EN | ES` sincronizado automáticamente.
 */
export function bindLanguageSwitcher(containerEl) {
  if (!containerEl) return () => {};

  const buttons = Array.from(containerEl.querySelectorAll('[data-lang]'));

  const syncActiveState = (activeLang) => {
    for (const btn of buttons) {
      const isMatch = btn.dataset.lang === activeLang;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    }
  };

  containerEl.addEventListener('pointerdown', (e) => e.stopPropagation());

  for (const btn of buttons) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setLanguage(btn.dataset.lang);
      syncActiveState(currentLanguage);
    });
  }

  syncActiveState(currentLanguage);
  return onLanguageChange((newLang) => syncActiveState(newLang));
}

export function createLanguageSwitcher({ className = '' } = {}) {
  const nav = document.createElement('div');
  nav.className = `lang-switcher${className ? ` ${className}` : ''}`;
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Language / Sprache / Idioma');

  nav.innerHTML = SUPPORTED_LANGUAGES.map(
    (code, idx) => `
      ${idx > 0 ? '<span class="lang-switcher__sep">|</span>' : ''}
      <button type="button" class="lang-switcher__btn" data-lang="${code}">${code.toUpperCase()}</button>
    `
  ).join('');

  bindLanguageSwitcher(nav);
  return nav;
}
