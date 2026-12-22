import {
  bindLanguageSwitcher,
  getTranslations,
  onLanguageChange,
  SUPPORTED_LANGUAGES,
} from '../i18n.js';

/* ==========================================================================
   CONFIGURACIÓN DE LA PANTALLA DE PRECARGA Y MÚSICA DE FONDO
   Modifica libremente cualquiera de los valores marcados con [AJUSTABLE]
   (Los textos traducidos para DE / EN / ES están en `src/i18n.js`)
   ========================================================================== */
export const LOADING_SCREEN_CONFIG = {
  logoSrc: `${import.meta.env.BASE_URL}logo.png`,                                     // [AJUSTABLE] Ruta de tu logo dentro de `public/` (ej. public/logo.png)
  logoAlt: 'Logo',                                          // [AJUSTABLE] Texto alternativo de la imagen del logo
  classicWebUrl: '/clasica/index.html',                     // [AJUSTABLE] Ruta explícita al index.html de la versión clásica estática
  musicSrc: `${import.meta.env.BASE_URL}assets/music.mp3`,                            // [AJUSTABLE] Ruta del archivo de música en `public/assets/music.mp3`
  musicVolume: 0.35,                                        // [AJUSTABLE] Volumen moderado de la música de fondo (0.0 a 1.0)
  musicLoop: true,                                          // [AJUSTABLE] Reproducir música de fondo en bucle continuo
  fadeOutDurationMs: 600,                                   // [AJUSTABLE] Duración del fade-out CSS al entrar (0.6s = 600ms)
  safetyTimeoutMs: 25000,                                   // [AJUSTABLE] Tiempo máximo de seguridad para desbloquear si falla la red
};

/**
 * Convierte una URL de recurso 3D en una descripción localizada según el idioma activo.
 */
function formatLoadingItemLabel(url = '', splashDict = getTranslations().splash) {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) {
    return splashDict.statusTextures;
  }

  const clean = url.split('?')[0].split('/').pop() || '';
  const lower = clean.toLowerCase();

  if (lower === 'scene-layout.json') return splashDict.statusLayout;
  if (lower === 'motherboard.glb') return splashDict.statusBoard;
  if (lower === 'character.glb' || lower === 'mikealger.glb') {
    return splashDict.statusCharacter;
  }

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const readable = clean
      .replace(/\.(glb|gltf)$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    return `${splashDict.statusModelPrefix} ${readable || clean}...`;
  }

  return splashDict.statusEnv;
}

/**
 * Gestiona la pantalla de precarga a pantalla completa vinculada a `THREE.LoadingManager`,
 * sincronizada en tiempo real con el sistema multi-idioma (`DE | EN | ES`).
 */
export function createLoadingScreen({
  loadingManager,
  renderer,
  scene,
  camera,
  topRightContainer,
  onBeforeCompile,
  onEnterExperience,
}) {
  document.body.classList.add('is-preloading');

  let overlay = document.getElementById('loading-screen');
  if (!overlay) {
    const t = getTranslations().splash;
    overlay = document.createElement('div');
    overlay.id = 'loading-screen';
    overlay.className = 'splash-screen';
    overlay.innerHTML = `
      <div class="splash-screen__backdrop-glow"></div>
      <div class="splash-screen__card">
        <div class="splash-screen__lang-row">
          <div class="lang-switcher" role="group" aria-label="Sprache / Language / Idioma" data-role="splash-lang-switcher">
            ${SUPPORTED_LANGUAGES.map(
              (code, idx) =>
                `${idx > 0 ? '<span class="lang-switcher__sep">|</span>' : ''}<button type="button" class="lang-switcher__btn" data-lang="${code}">${code.toUpperCase()}</button>`
            ).join('')}
          </div>
        </div>
        <div class="splash-screen__logo" data-role="logo-wrap">
          <img
            src="${LOADING_SCREEN_CONFIG.logoSrc}"
            alt="${LOADING_SCREEN_CONFIG.logoAlt}"
            class="splash-screen__logo-img"
            data-role="logo-img"
          />
          <div class="splash-screen__logo-placeholder" data-role="logo-fallback">
            <span class="splash-screen__logo-dot"></span>
            <span>LOGO</span>
          </div>
        </div>
        <h1 class="splash-screen__title" data-role="headline">${t.headline}</h1>
        <div class="splash-screen__progress-block">
          <div class="splash-screen__progress-meta">
            <span class="splash-screen__status" data-role="status">${t.statusEnv}</span>
            <span class="splash-screen__percent" data-role="percent">0%</span>
          </div>
          <div class="splash-screen__bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-role="progressbar">
            <div class="splash-screen__bar-fill" data-role="bar-fill"></div>
          </div>
        </div>
        <div class="splash-screen__actions">
          <button type="button" class="splash-screen__btn splash-screen__btn--primary" data-role="btn-music" disabled>
            ${t.loadingBtn}
          </button>
          <button type="button" class="splash-screen__btn splash-screen__btn--secondary" data-role="btn-silent" disabled>
            ${t.startSilentBtn}
          </button>
          <div class="splash-screen__divider"></div>
          <a href="${LOADING_SCREEN_CONFIG.classicWebUrl}" class="splash-screen__classic-link" data-role="link-classic">
            ${t.classicLink}
          </a>
        </div>
      </div>
    `;
    document.body.prepend(overlay);
  }

  const splashLangSwitcherEl = overlay.querySelector('[data-role="splash-lang-switcher"]');
  const logoWrapEl = overlay.querySelector('[data-role="logo-wrap"]');
  const logoImgEl = overlay.querySelector('[data-role="logo-img"]');
  const headlineEl = overlay.querySelector('[data-role="headline"]');
  const statusEl = overlay.querySelector('[data-role="status"]');
  const percentEl = overlay.querySelector('[data-role="percent"]');
  const progressbarEl = overlay.querySelector('[data-role="progressbar"]');
  const barFillEl = overlay.querySelector('[data-role="bar-fill"]');
  const btnMusic = overlay.querySelector('[data-role="btn-music"]');
  const btnSilent = overlay.querySelector('[data-role="btn-silent"]');
  const linkClassic = overlay.querySelector('[data-role="link-classic"]');

  const unbindSplashLang = bindLanguageSwitcher(splashLangSwitcherEl);

  if (linkClassic) {
    linkClassic.href = LOADING_SCREEN_CONFIG.classicWebUrl;
  }

  if (logoImgEl && logoWrapEl) {
    logoImgEl.alt = LOADING_SCREEN_CONFIG.logoAlt;
    if (logoImgEl.getAttribute('src') !== LOADING_SCREEN_CONFIG.logoSrc) {
      logoImgEl.src = LOADING_SCREEN_CONFIG.logoSrc;
    }
    const showFallbackLogo = () => logoWrapEl.classList.add('is-placeholder');
    const showRealLogo = () => logoWrapEl.classList.remove('is-placeholder');

    logoImgEl.addEventListener('error', showFallbackLogo);
    logoImgEl.addEventListener('load', showRealLogo);

    if (logoImgEl.complete && logoImgEl.naturalWidth === 0) {
      showFallbackLogo();
    }
  }

  const bgAudio = new Audio();
  bgAudio.src = LOADING_SCREEN_CONFIG.musicSrc;
  bgAudio.loop = LOADING_SCREEN_CONFIG.musicLoop;
  bgAudio.volume = LOADING_SCREEN_CONFIG.musicVolume;
  bgAudio.preload = 'auto';

  let displayedPercent = 0;
  let isPreloadFinished = false;
  let isCompilingShaders = false;
  let lastAssetUrl = '';
  let hasEntered = false;
  const failedAssets = new Set();

  function resolveCurrentStatusText(splashDict) {
    if (isPreloadFinished) {
      return failedAssets.size > 0
        ? splashDict.statusReadyPartial
        : splashDict.statusReady;
    }
    if (isCompilingShaders) {
      return splashDict.statusCompiling;
    }
    if (lastAssetUrl) {
      return formatLoadingItemLabel(lastAssetUrl, splashDict);
    }
    return splashDict.statusEnv;
  }

  function applySplashTranslations() {
    const { splash } = getTranslations();
    if (headlineEl) headlineEl.textContent = splash.headline;
    if (statusEl) statusEl.textContent = resolveCurrentStatusText(splash);
    if (btnMusic) {
      btnMusic.textContent = isPreloadFinished ? splash.startMusicBtn : splash.loadingBtn;
    }
    if (btnSilent) btnSilent.textContent = splash.startSilentBtn;
    if (linkClassic) linkClassic.textContent = splash.classicLink;
  }

  applySplashTranslations();

  const unsubscribeLang = onLanguageChange(() => {
    if (!hasEntered) {
      applySplashTranslations();
    }
  });

  function setProgressUI(percentValue, statusText) {
    const clamped = Math.max(0, Math.min(100, Math.round(percentValue)));
    displayedPercent = Math.max(displayedPercent, clamped);

    if (percentEl) percentEl.textContent = `${displayedPercent}%`;
    if (barFillEl) barFillEl.style.width = `${displayedPercent}%`;
    if (progressbarEl) {
      progressbarEl.setAttribute('aria-valuenow', String(displayedPercent));
    }
    if (statusText && statusEl) {
      statusEl.textContent = statusText;
    }
  }

  function unlockEntryButtons() {
    if (isPreloadFinished) return;
    isPreloadFinished = true;
    isCompilingShaders = false;
    clearTimeout(safetyTimer);

    const { splash } = getTranslations();
    setProgressUI(100, resolveCurrentStatusText(splash));
    overlay.classList.add('is-ready');

    if (btnMusic) {
      btnMusic.disabled = false;
      btnMusic.textContent = splash.startMusicBtn;
    }
    if (btnSilent) {
      btnSilent.disabled = false;
    }
  }

  function finalizeAndCompileShaders() {
    if (isPreloadFinished) return;
    isCompilingShaders = true;

    setProgressUI(99, getTranslations().splash.statusCompiling);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          if (onBeforeCompile) {
            onBeforeCompile();
          }
          scene.updateMatrixWorld(true);
          camera.updateMatrixWorld(true);

          renderer.compile(scene, camera);
          renderer.render(scene, camera);
        } catch (compileErr) {
          console.warn('[LoadingScreen] Aviso durante renderer.compile:', compileErr);
        }

        unlockEntryButtons();
      });
    });
  }

  loadingManager.onStart = (url, itemsLoaded, itemsTotal) => {
    if (isPreloadFinished) return;
    lastAssetUrl = url;
    const pct = itemsTotal > 0 ? (itemsLoaded / itemsTotal) * 100 : 0;
    setProgressUI(Math.min(95, pct), formatLoadingItemLabel(url));
  };

  loadingManager.onProgress = (url, itemsLoaded, itemsTotal) => {
    if (isPreloadFinished) return;
    lastAssetUrl = url;
    const pct = itemsTotal > 0 ? (itemsLoaded / itemsTotal) * 100 : 0;
    setProgressUI(Math.min(98, pct), formatLoadingItemLabel(url));
  };

  loadingManager.onError = (url) => {
    failedAssets.add(url);
    console.warn(`[LoadingManager] Error al cargar recurso "${url}". Continuando sin bloquear.`);
    if (!isPreloadFinished && statusEl) {
      statusEl.textContent = getTranslations().splash.statusChecking;
    }
  };

  loadingManager.onLoad = () => {
    if (isPreloadFinished) return;
    finalizeAndCompileShaders();
  };

  const safetyTimer = setTimeout(() => {
    if (!isPreloadFinished) {
      console.warn('[LoadingScreen] Tiempo máximo de espera alcanzado; habilitando entrada.');
      finalizeAndCompileShaders();
    }
  }, LOADING_SCREEN_CONFIG.safetyTimeoutMs);

  /**
   * Monta el botón discreto de música junto al selector `DE | EN | ES` en la esquina superior derecha.
   */
  function mountAudioTogglePill() {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'hud-audio-toggle';

    const syncLabel = () => {
      const { audio } = getTranslations();
      toggleBtn.title = audio.toggleTitle;
      toggleBtn.textContent = bgAudio.muted ? audio.musicOff : audio.musicOn;
      toggleBtn.classList.toggle('is-muted', bgAudio.muted);
    };

    syncLabel();
    onLanguageChange(syncLabel);

    toggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bgAudio.muted = !bgAudio.muted;
      syncLabel();
    });

    const host = topRightContainer || document.querySelector('.hud-topbar') || document.body;
    host.prepend(toggleBtn);
  }

  function enterExperience({ withMusic = false } = {}) {
    if (!isPreloadFinished || hasEntered) return;
    hasEntered = true;
    unbindSplashLang();
    unsubscribeLang();

    if (withMusic) {
      bgAudio.volume = LOADING_SCREEN_CONFIG.musicVolume;
      const playPromise = bgAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            mountAudioTogglePill();
          })
          .catch((err) => {
            console.warn(
              `[Audio] No se pudo reproducir "${LOADING_SCREEN_CONFIG.musicSrc}". Coloca tu archivo MP3 en public${LOADING_SCREEN_CONFIG.musicSrc}.`,
              err
            );
          });
      }
    }

    overlay.style.setProperty(
      '--splash-fade-duration',
      `${LOADING_SCREEN_CONFIG.fadeOutDurationMs}ms`
    );
    overlay.classList.add('is-fading-out');
    document.body.classList.remove('is-preloading');

    if (onEnterExperience) {
      onEnterExperience({ withMusic, audio: bgAudio });
    }

    setTimeout(() => {
      overlay.remove();
    }, LOADING_SCREEN_CONFIG.fadeOutDurationMs + 60);
  }

  btnMusic?.addEventListener('click', () => enterExperience({ withMusic: true }));
  btnSilent?.addEventListener('click', () => enterExperience({ withMusic: false }));

  return {
    get isActive() {
      return !hasEntered;
    },
    audio: bgAudio,
  };
}
