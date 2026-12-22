import {
  createLanguageSwitcher,
  getLanguage,
  getTranslations,
  onLanguageChange,
} from '../i18n.js';
import { localizeHudItem } from '../config/componentsData.js';

/* ==========================================================================
   CONFIGURACIÓN DEL PANEL DE CONTROLES (HUD)
   ========================================================================== */
export const HUD_CONTROLS_CONFIG = {
  startCollapsed: false,  // [AJUSTABLE] true = iniciar con el panel de controles oculto
  toggleShortcutKey: 'h', // [AJUSTABLE] Tecla rápida para mostrar / ocultar el panel de controles
};

/**
 * Escapa texto plano para insertarlo de forma segura en plantillas HTML.
 */
function escapeHTML(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normaliza una URL ingresada por el usuario para que sea segura y navegable.
 */
function normalizeActionHref(rawUrl = '') {
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Conecta un fallback inteligente de extensiones (.jpg, .png, .jpeg, .webp) para miniaturas
 * y muestra un recuadro limpio si la captura aún no fue subida a `public/`.
 */
function attachSmartThumbnailFallback(imgEl, wrapEl, rawThumbnailPath) {
  if (!imgEl || !wrapEl) return;

  const baseWithoutExt = rawThumbnailPath.replace(/\.(png|jpe?g|webp)$/i, '');
  const fallbackCandidates = ['.jpg', '.png', '.jpeg', '.webp']
    .map((ext) => `${baseWithoutExt}${ext}`)
    .filter((candidate) => candidate !== rawThumbnailPath);
  let fallbackIdx = 0;

  imgEl.addEventListener('error', () => {
    if (fallbackIdx < fallbackCandidates.length) {
      imgEl.src = fallbackCandidates[fallbackIdx++];
      return;
    }
    wrapEl.classList.add('is-missing');
  });
}

/**
 * Genera una lista compacta de tarjetas (usada para Servicios o Proyectos secundarios).
 */
function buildCompactCardsList(entries = [], hudCommon = getTranslations().hudCommon) {
  const list = document.createElement('div');
  list.className = 'hud-projects';

  for (const entry of entries) {
    const isSoon = Boolean(entry.comingSoon);
    const card = document.createElement('article');
    card.className = `hud-project-card${isSoon ? ' hud-project-card--soon' : ''}`;

    const safeHref = entry.url ? normalizeActionHref(entry.url) : '';
    card.innerHTML = `
      <div class="hud-project-card__top">
        <h3 class="hud-project-card__title">${escapeHTML(entry.title)}</h3>
        ${
          entry.tag
            ? `<span class="hud-project-card__tag${isSoon ? ' hud-project-card__tag--soon' : ''}">${escapeHTML(entry.tag)}</span>`
            : ''
        }
      </div>
      <p class="hud-project-card__summary">${escapeHTML(entry.summary || '')}</p>
      ${
        !isSoon && safeHref
          ? `<a href="${escapeHTML(safeHref)}" target="_blank" rel="noopener noreferrer" class="hud-project-card__link">${escapeHTML(entry.ctaLabel || hudCommon.openProject)}</a>`
          : ''
      }
    `;
    list.appendChild(card);
  }

  return list;
}

/**
 * Construye y actualiza los paneles HUD con soporte multi-idioma en tiempo real (`DE | EN | ES`):
 * - Barra superior derecha: selector discreto `DE | EN | ES` (+ botón de música si está activa).
 * - Tarjeta Gráfica (GPU): Proyecto principal con miniatura `/assets/proyecto-principal.jpg` + 2 espacios "Próximamente".
 * - Memoria RAM: Stack técnico y lenguajes de programación.
 * - Escritorio Principal: Miniatura de la web clásica (`/clasica/index.html`) + pestaña integrada de Servicios.
 */
export function createHUD({ container, onCloseInfo, onPromptInteract }) {
  // 0. Barra superior derecha con el selector discreto `DE | EN | ES` (y botón de música cuando aplica)
  const topBar = document.createElement('div');
  topBar.className = 'hud-topbar';
  const hudLangSwitcher = createLanguageSwitcher({ className: 'lang-switcher--hud' });
  topBar.appendChild(hudLangSwitcher);

  // 1. Panel de información de componentes (arriba a la izquierda)
  const infoPanel = document.createElement('aside');
  infoPanel.className = 'hud-info';
  infoPanel.setAttribute('aria-live', 'polite');
  infoPanel.innerHTML = `
    <div class="hud-info__header">
      <div class="hud-info__badge">
        <span class="hud-info__dot"></span>
        <h2 class="hud-info__title"></h2>
      </div>
      <button type="button" class="hud-info__close" title="Close (Esc)">×</button>
    </div>
    <p class="hud-info__subtitle"></p>
    <p class="hud-info__desc"></p>
    <div class="hud-info__extra" data-role="extra"></div>
  `;

  infoPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
  infoPanel.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  const titleEl = infoPanel.querySelector('.hud-info__title');
  const subtitleEl = infoPanel.querySelector('.hud-info__subtitle');
  const descEl = infoPanel.querySelector('.hud-info__desc');
  const extraEl = infoPanel.querySelector('[data-role="extra"]');
  const closeBtn = infoPanel.querySelector('.hud-info__close');

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onCloseInfo) onCloseInfo();
  });

  // 2. Panel de controles fijo (abajo a la izquierda) + botón compacto para reabrirlo al ocultarlo
  const controlsPanel = document.createElement('section');
  controlsPanel.className = 'hud-controls';
  controlsPanel.innerHTML = `
    <div class="hud-controls__header">
      <span class="hud-controls__label" data-role="controls-title"></span>
      <div class="hud-controls__header-right">
        <span class="hud-controls__mode" data-role="mode-badge"></span>
        <button
          type="button"
          class="hud-controls__toggle-btn"
          data-role="hide-controls"
        ></button>
      </div>
    </div>
    <div class="hud-controls__list" data-role="movement-rows"></div>
    <div class="hud-controls__list" style="margin-top: 6px;">
      <div class="hud-controls__row">
        <span class="hud-controls__keys"><kbd>Shift</kbd></span>
        <span class="hud-controls__text" data-role="row-run-crouch-slide"></span>
      </div>
      <div class="hud-controls__row">
        <span class="hud-controls__keys"><kbd data-role="key-space">Space</kbd></span>
        <span class="hud-controls__text" data-role="row-jump"></span>
      </div>
      <div class="hud-controls__row">
        <span class="hud-controls__keys"><kbd>V</kbd></span>
        <span class="hud-controls__text" data-role="camera-action"></span>
      </div>
      <div class="hud-controls__row">
        <span class="hud-controls__keys"><kbd>F</kbd></span>
        <span class="hud-controls__text" data-role="row-interact-hide"></span>
      </div>
    </div>
    <div class="hud-controls__hint" data-role="controls-tip"></div>
  `;

  controlsPanel.addEventListener('pointerdown', (e) => e.stopPropagation());

  const controlsTitleEl = controlsPanel.querySelector('[data-role="controls-title"]');
  const hideControlsBtn = controlsPanel.querySelector('[data-role="hide-controls"]');
  const modeBadgeEl = controlsPanel.querySelector('[data-role="mode-badge"]');
  const movementRowsEl = controlsPanel.querySelector('[data-role="movement-rows"]');
  const rowRunCrouchSlideEl = controlsPanel.querySelector('[data-role="row-run-crouch-slide"]');
  const keySpaceEl = controlsPanel.querySelector('[data-role="key-space"]');
  const rowJumpEl = controlsPanel.querySelector('[data-role="row-jump"]');
  const cameraActionEl = controlsPanel.querySelector('[data-role="camera-action"]');
  const rowInteractHideEl = controlsPanel.querySelector('[data-role="row-interact-hide"]');
  const controlsTipEl = controlsPanel.querySelector('[data-role="controls-tip"]');

  const reopenControlsBtn = document.createElement('button');
  reopenControlsBtn.type = 'button';
  reopenControlsBtn.className = 'hud-controls-reopen';
  reopenControlsBtn.innerHTML = `<kbd>H</kbd> <span data-role="reopen-text"></span>`;
  reopenControlsBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  const reopenTextEl = reopenControlsBtn.querySelector('[data-role="reopen-text"]');

  let controlsCollapsed = Boolean(HUD_CONTROLS_CONFIG.startCollapsed);
  let lastIsFirstPerson = false;

  function setControlsCollapsed(nextCollapsed) {
    controlsCollapsed = Boolean(nextCollapsed);
    controlsPanel.classList.toggle('is-collapsed', controlsCollapsed);
    reopenControlsBtn.classList.toggle('is-visible', controlsCollapsed);
  }

  hideControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setControlsCollapsed(true);
  });

  reopenControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setControlsCollapsed(false);
  });

  window.addEventListener('keydown', (event) => {
    if (document.body.classList.contains('is-preloading')) return;
    const tag = document.activeElement?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      document.activeElement?.isContentEditable
    ) {
      return;
    }
    const shortcut = (HUD_CONTROLS_CONFIG.toggleShortcutKey || 'h').toLowerCase();
    if (event.key.toLowerCase() === shortcut && !event.repeat) {
      setControlsCollapsed(!controlsCollapsed);
    }
  });

  setControlsCollapsed(controlsCollapsed);

  // 3. Indicador secundario de carga
  const loaderEl = document.createElement('div');
  loaderEl.className = 'hud-loader';
  loaderEl.innerHTML = `
    <span class="hud-loader__spinner"></span>
    <span class="hud-loader__text">...</span>
  `;
  const loaderTextEl = loaderEl.querySelector('.hud-loader__text');

  // 4. Botón/badge flotante minimalista de interacción por proximidad
  const promptBtn = document.createElement('button');
  promptBtn.type = 'button';
  promptBtn.className = 'hud-prompt';
  promptBtn.innerHTML = `
    <span class="hud-prompt__dot"></span>
    <kbd>F</kbd>
    <span class="hud-prompt__text"><span data-role="prompt-or-click"></span> <span data-role="prompt-verb"></span> <strong data-role="prompt-label"></strong></span>
  `;
  const promptOrClickEl = promptBtn.querySelector('[data-role="prompt-or-click"]');
  const promptVerbEl = promptBtn.querySelector('[data-role="prompt-verb"]');
  const promptLabelEl = promptBtn.querySelector('[data-role="prompt-label"]');

  promptBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  promptBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onPromptInteract) onPromptInteract();
  });

  container.appendChild(topBar);
  container.appendChild(infoPanel);
  container.appendChild(controlsPanel);
  container.appendChild(reopenControlsBtn);
  container.appendChild(loaderEl);
  container.appendChild(promptBtn);

  let currentRenderSignature = null;
  let currentPromptSignature = null;
  let lastRawInfoItem = null;
  let lastRawPromptItem = null;
  let activeStaticWebSubTab = 'web';

  /**
   * Construye el contenido especializado del HUD según `item.type` en el idioma activo.
   */
  function renderExtraContent(item) {
    extraEl.innerHTML = '';
    const { hudCommon } = getTranslations();

    // Caso 1: HUD de la Tarjeta Gráfica (GPU) -> Proyecto principal con miniatura + 2 slots "Próximamente"
    if (item.type === 'gpu_projects' && Array.isArray(item.projects) && item.projects.length > 0) {
      const featured = item.projects.find((p) => p.featured) || item.projects[0];
      const secondaryProjects = item.projects.filter((p) => p !== featured);

      const gpuWrap = document.createElement('div');
      gpuWrap.className = 'hud-gpu';

      const featUrl = normalizeActionHref(featured.url || 'https://www.jr-developer.de');
      const featDomain = featured.displayDomain || featured.title || 'Main Project';
      const featTag = featured.tag || hudCommon.onlineTag;
      const featThumb = featured.thumbnail || `${import.meta.env.BASE_URL}assets/proyecto-principal.jpg`;
      const featCta = featured.ctaLabel || hudCommon.openProject;

      const featuredBlock = document.createElement('div');
      featuredBlock.className = 'hud-static-preview';
      featuredBlock.innerHTML = `
        <a
          href="${escapeHTML(featUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          class="hud-static-preview__screen"
          title="${escapeHTML(featured.title)}"
        >
          <div class="hud-static-preview__topbar">
            <div class="hud-static-preview__dots">
              <span></span><span></span><span></span>
            </div>
            <code>${escapeHTML(featDomain)}</code>
            <span class="hud-static-preview__version">${escapeHTML(featTag)}</span>
          </div>
          <div class="hud-static-preview__thumb-wrap" data-role="gpu-thumb-wrap">
            <img
              class="hud-static-preview__thumb"
              src="${escapeHTML(featThumb)}"
              alt="${escapeHTML(featured.title)}"
              loading="lazy"
            />
            <div class="hud-static-preview__fallback">
              <strong>${escapeHTML(featured.title)}</strong>
              <span>${escapeHTML(hudCommon.saveScreenshotIn)} <code>public${escapeHTML(featThumb)}</code></span>
            </div>
          </div>
          <div class="hud-gpu__featured-meta">
            <h3 class="hud-gpu__featured-title">${escapeHTML(featured.title)}</h3>
            <p class="hud-gpu__featured-desc">${escapeHTML(featured.summary || '')}</p>
          </div>
        </a>
        <div class="hud-static-preview__btns">
          <a
            href="${escapeHTML(featUrl)}"
            target="_blank"
            rel="noopener noreferrer"
            class="hud-static-preview__btn hud-static-preview__btn--primary"
          >${escapeHTML(featCta)}</a>
        </div>
      `;

      attachSmartThumbnailFallback(
        featuredBlock.querySelector('.hud-static-preview__thumb'),
        featuredBlock.querySelector('[data-role="gpu-thumb-wrap"]'),
        featThumb
      );
      gpuWrap.appendChild(featuredBlock);

      if (secondaryProjects.length > 0) {
        const upcomingGrid = document.createElement('div');
        upcomingGrid.className = 'hud-gpu__upcoming-grid';

        for (const proj of secondaryProjects) {
          const isSoon = Boolean(proj.comingSoon);
          const safeHref = !isSoon && proj.url ? normalizeActionHref(proj.url) : '';
          const card = document.createElement('article');
          card.className = `hud-project-card${isSoon ? ' hud-project-card--soon' : ''}`;
          card.innerHTML = `
            <div class="hud-project-card__top">
              <h4 class="hud-project-card__title">${escapeHTML(proj.title)}</h4>
              <span class="hud-project-card__tag${isSoon ? ' hud-project-card__tag--soon' : ''}">
                ${escapeHTML(proj.tag || (isSoon ? hudCommon.comingSoonTag : hudCommon.onlineTag))}
              </span>
            </div>
            <p class="hud-project-card__summary">${escapeHTML(proj.summary || '')}</p>
            ${
              safeHref
                ? `<a href="${escapeHTML(safeHref)}" target="_blank" rel="noopener noreferrer" class="hud-project-card__link">${escapeHTML(proj.ctaLabel || hudCommon.viewDemo)}</a>`
                : ''
            }
          `;
          upcomingGrid.appendChild(card);
        }

        gpuWrap.appendChild(upcomingGrid);
      }

      extraEl.appendChild(gpuWrap);
      return;
    }

    // Caso 2: HUD de la Memoria RAM -> Lenguajes de programación y stack técnico (`TECH_STACK`)
    if (item.type === 'tech_stack' && Array.isArray(item.techStack)) {
      const grid = document.createElement('div');
      grid.className = 'hud-stack-grid';

      for (const tech of item.techStack) {
        const chip = document.createElement('div');
        chip.className = 'hud-stack-chip';

        const iconEl = document.createElement('div');
        iconEl.className = 'hud-stack-chip__icon';
        const fallbackBadge = tech.badge || tech.name.slice(0, 2).toUpperCase();

        if (tech.logo) {
          const img = document.createElement('img');
          img.src = tech.logo;
          img.alt = tech.name;
          img.loading = 'lazy';
          img.addEventListener('error', () => {
            iconEl.textContent = fallbackBadge;
          });
          iconEl.appendChild(img);
        } else {
          iconEl.textContent = fallbackBadge;
        }

        const textWrap = document.createElement('div');
        textWrap.className = 'hud-stack-chip__text';
        textWrap.innerHTML = `
          <span class="hud-stack-chip__name">${escapeHTML(tech.name)}</span>
          ${tech.category ? `<span class="hud-stack-chip__cat">${escapeHTML(tech.category)}</span>` : ''}
        `;

        chip.appendChild(iconEl);
        chip.appendChild(textWrap);
        grid.appendChild(chip);
      }

      extraEl.appendChild(grid);
      return;
    }

    // Caso 3: Lista de Servicios o Proyectos (`services` / `projects`)
    if (
      (item.type === 'services' && Array.isArray(item.services)) ||
      (item.type === 'projects' && Array.isArray(item.projects))
    ) {
      const entries = item.type === 'services' ? item.services : item.projects;
      extraEl.appendChild(buildCompactCardsList(entries, hudCommon));
      return;
    }

    // Caso 4: Logos visuales del motor 3D (`tech_logos`)
    if (item.type === 'tech_logos' && Array.isArray(item.techLogos)) {
      const grid = document.createElement('div');
      grid.className = 'hud-tech-grid';

      for (const tech of item.techLogos) {
        const slot = document.createElement('div');
        slot.className = 'hud-tech-slot';

        const iconWrap = document.createElement('div');
        iconWrap.className = 'hud-tech-slot__icon';

        if (tech.logo) {
          const img = document.createElement('img');
          img.src = tech.logo;
          img.alt = tech.name;
          img.loading = 'lazy';
          img.addEventListener('error', () => {
            iconWrap.textContent = tech.badge || tech.name.slice(0, 2).toUpperCase();
          });
          iconWrap.appendChild(img);
        } else {
          iconWrap.textContent = tech.badge || tech.name.slice(0, 2).toUpperCase();
        }

        const label = document.createElement('span');
        label.className = 'hud-tech-slot__name';
        label.textContent = tech.name;

        slot.appendChild(iconWrap);
        slot.appendChild(label);
        grid.appendChild(slot);
      }

      extraEl.appendChild(grid);
      return;
    }

    // Caso 5: Escritorio Gamer -> Miniatura de Web Clásica (`/clasica/index.html`) + Pestaña de Servicios
    if (item.type === 'static_web' && item.staticWeb) {
      const classicUrl = item.staticWeb.url || '/clasica/index.html';
      const domain = item.staticWeb.displayDomain || '/clasica/index.html';
      const versionTag = item.staticWeb.versionTag || 'v1.0';
      const thumbnail = item.staticWeb.thumbnail || `${import.meta.env.BASE_URL}images/jr-developer-v1.png`;
      const ctaLabel = item.staticWeb.ctaLabel || 'Ver web clásica →';
      const hasServicesTab = Array.isArray(item.services) && item.services.length > 0;
      const showWebFirst = !hasServicesTab || activeStaticWebSubTab !== 'services';

      const rootWrap = document.createElement('div');

      const previewPane = document.createElement('div');
      previewPane.className = `hud-tab-pane${showWebFirst ? ' is-active' : ''}`;
      previewPane.innerHTML = `
        <div class="hud-static-preview">
          <a
            href="${escapeHTML(classicUrl)}"
            class="hud-static-preview__screen"
            title="${escapeHTML(ctaLabel)}"
          >
            <div class="hud-static-preview__topbar">
              <div class="hud-static-preview__dots">
                <span></span><span></span><span></span>
              </div>
              <code>${escapeHTML(domain)}</code>
              <span class="hud-static-preview__version">${escapeHTML(versionTag)}</span>
            </div>
            <div class="hud-static-preview__thumb-wrap" data-role="thumb-wrap">
              <img
                class="hud-static-preview__thumb"
                src="${escapeHTML(thumbnail)}"
                alt="${escapeHTML(hudCommon.classicFallbackTitle)}"
                loading="lazy"
              />
              <div class="hud-static-preview__fallback">
                <strong>${escapeHTML(hudCommon.classicFallbackTitle)}</strong>
                <span>${escapeHTML(hudCommon.saveScreenshotIn)} <code>public${escapeHTML(thumbnail)}</code></span>
              </div>
            </div>
          </a>
          <div class="hud-static-preview__btns">
            <a
              href="${escapeHTML(classicUrl)}"
              class="hud-static-preview__btn hud-static-preview__btn--primary"
            >${escapeHTML(ctaLabel)}</a>
          </div>
        </div>
      `;

      attachSmartThumbnailFallback(
        previewPane.querySelector('.hud-static-preview__thumb'),
        previewPane.querySelector('[data-role="thumb-wrap"]'),
        thumbnail
      );

      if (hasServicesTab) {
        const tabsBar = document.createElement('div');
        tabsBar.className = 'hud-tabs';
        tabsBar.innerHTML = `
          <button type="button" class="hud-tabs__btn${showWebFirst ? ' is-active' : ''}" data-tab="web">${escapeHTML(hudCommon.tabClassicWeb)}</button>
          <button type="button" class="hud-tabs__btn${!showWebFirst ? ' is-active' : ''}" data-tab="services">${escapeHTML(hudCommon.tabServices)}</button>
        `;

        const servicesPane = document.createElement('div');
        servicesPane.className = `hud-tab-pane${!showWebFirst ? ' is-active' : ''}`;
        servicesPane.appendChild(buildCompactCardsList(item.services, hudCommon));

        const tabBtns = Array.from(tabsBar.querySelectorAll('.hud-tabs__btn'));
        tabBtns.forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            activeStaticWebSubTab = btn.dataset.tab;
            const showWeb = activeStaticWebSubTab === 'web';
            tabBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
            previewPane.classList.toggle('is-active', showWeb);
            servicesPane.classList.toggle('is-active', !showWeb);
          });
        });

        rootWrap.appendChild(tabsBar);
        rootWrap.appendChild(previewPane);
        rootWrap.appendChild(servicesPane);
      } else {
        rootWrap.appendChild(previewPane);
      }

      extraEl.appendChild(rootWrap);
      return;
    }

    // Caso 6: Botón/enlace de acción configurado desde el Modo Editor (`userData.infoPanel.url`)
    if (item.actionUrl) {
      const safeHref = normalizeActionHref(item.actionUrl);
      if (safeHref) {
        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'hud-info__actions';

        const isDefaultActionLabel =
          !item.actionLabel ||
          item.actionLabel === 'Abrir enlace' ||
          item.actionLabel === 'Open link' ||
          item.actionLabel === 'Link öffnen';

        const linkBtn = document.createElement('a');
        linkBtn.href = safeHref;
        linkBtn.target = '_blank';
        linkBtn.rel = 'noopener noreferrer';
        linkBtn.className = 'hud-info__action-btn';
        linkBtn.textContent = `${isDefaultActionLabel ? hudCommon.openLink : item.actionLabel} ↗`;

        actionsWrap.appendChild(linkBtn);
        extraEl.appendChild(actionsWrap);
      }
    }
  }

  function updateInteractionPrompt(rawItem) {
    lastRawPromptItem = rawItem || null;

    if (!rawItem) {
      if (currentPromptSignature !== null) {
        promptBtn.classList.remove('is-visible');
        currentPromptSignature = null;
      }
      return;
    }

    const lang = getLanguage();
    const t = getTranslations(lang);
    const item = localizeHudItem(rawItem, lang);

    const verb =
      item.type === 'toggle_light'
        ? t.prompt.toggleLight
        : t.prompt.viewInfoOf;
    const label = item.name || item.id;
    const sig = `${lang}|${verb}|${label}`;

    if (currentPromptSignature !== sig) {
      promptOrClickEl.textContent = t.prompt.orClick;
      promptVerbEl.textContent = verb;
      promptLabelEl.textContent = label;
      promptBtn.classList.add('is-visible');
      currentPromptSignature = sig;
    }
  }

  function updateInfoPanel(rawItem) {
    if (!rawItem) {
      lastRawInfoItem = null;
      activeStaticWebSubTab = 'web';
      if (currentRenderSignature !== null) {
        infoPanel.classList.remove('is-visible', 'hud-info--wide');
        currentRenderSignature = null;
      }
      return;
    }

    if (lastRawInfoItem?.id !== rawItem.id) {
      activeStaticWebSubTab = 'web';
    }
    lastRawInfoItem = rawItem;

    const lang = getLanguage();
    const { hudCommon } = getTranslations(lang);
    const item = localizeHudItem(rawItem, lang);

    const signature = `${lang}|${item.id}|${item.panelId || ''}|${item.type || ''}|${item.name}|${item.subtitle ?? ''}|${item.desc || ''}|${item.actionUrl || ''}`;
    if (currentRenderSignature !== signature) {
      const hexColor = `#${(item.color ?? 0xd4af37).toString(16).padStart(6, '0')}`;
      infoPanel.style.setProperty('--component-accent', hexColor);

      closeBtn.title = hudCommon.closeTitle;
      titleEl.textContent = item.name;

      const resolvedSubtitle =
        item.subtitle === '' ? '' : item.subtitle || hudCommon.systemComponent;
      subtitleEl.textContent = resolvedSubtitle;
      subtitleEl.style.display = resolvedSubtitle ? '' : 'none';

      descEl.textContent = item.desc || '';
      descEl.style.display = item.desc ? '' : 'none';

      const isRichPanel =
        item.type === 'gpu_projects' ||
        item.type === 'tech_stack' ||
        item.type === 'services' ||
        item.type === 'projects' ||
        item.type === 'tech_logos' ||
        item.type === 'static_web';
      infoPanel.classList.toggle('hud-info--wide', isRichPanel);

      renderExtraContent(item);

      closeBtn.classList.add('is-shown');
      infoPanel.classList.add('is-visible');

      currentRenderSignature = signature;
    }
  }

  function applyStaticControlsTranslations() {
    const { controls } = getTranslations();
    controlsTitleEl.textContent = controls.title;
    hideControlsBtn.textContent = controls.hideBtn;
    hideControlsBtn.title = controls.hideTitle;
    hideControlsBtn.setAttribute('aria-label', controls.hideTitle);

    reopenTextEl.textContent = controls.showBtn;
    reopenControlsBtn.title = controls.showTitle;

    rowRunCrouchSlideEl.innerHTML = controls.runCrouchSlideHtml;
    keySpaceEl.textContent = controls.spaceKey;
    rowJumpEl.textContent = controls.jumpBlocks;
    rowInteractHideEl.innerHTML = controls.interactAndHideHtml;
    controlsTipEl.innerHTML = controls.tipHtml;
  }

  function updateCameraMode(isFirstPerson) {
    lastIsFirstPerson = Boolean(isFirstPerson);
    const { controls } = getTranslations();

    if (lastIsFirstPerson) {
      modeBadgeEl.textContent = controls.modeFirstPerson;
      cameraActionEl.textContent = controls.switchToThird;
      movementRowsEl.innerHTML = `
        <div class="hud-controls__row">
          <span class="hud-controls__keys"><kbd>W</kbd><kbd>S</kbd></span>
          <span class="hud-controls__sep">/</span>
          <span class="hud-controls__keys"><kbd>↑</kbd><kbd>↓</kbd></span>
          <span class="hud-controls__text">${escapeHTML(controls.forwardBack)}</span>
        </div>
        <div class="hud-controls__row">
          <span class="hud-controls__keys"><kbd>A</kbd><kbd>D</kbd></span>
          <span class="hud-controls__sep">/</span>
          <span class="hud-controls__keys"><kbd>←</kbd><kbd>→</kbd></span>
          <span class="hud-controls__text">${escapeHTML(controls.turnLeftRight)}</span>
        </div>
      `;
    } else {
      modeBadgeEl.textContent = controls.modeThirdPerson;
      cameraActionEl.textContent = controls.switchToFirst;
      movementRowsEl.innerHTML = `
        <div class="hud-controls__row">
          <span class="hud-controls__keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
          <span class="hud-controls__sep">/</span>
          <span class="hud-controls__keys"><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></span>
          <span class="hud-controls__text">${escapeHTML(controls.moveBoard)}</span>
        </div>
        <div class="hud-controls__row">
          <span class="hud-controls__keys"><kbd>${escapeHTML(controls.wheelKey)}</kbd></span>
          <span class="hud-controls__text">${escapeHTML(controls.wheelZoom)}</span>
        </div>
      `;
    }
  }

  applyStaticControlsTranslations();
  updateCameraMode(false);

  // Actualizar en caliente todos los paneles y controles cuando el usuario cambia DE | EN | ES
  onLanguageChange(() => {
    applyStaticControlsTranslations();
    updateCameraMode(lastIsFirstPerson);

    if (lastRawPromptItem) {
      currentPromptSignature = null;
      updateInteractionPrompt(lastRawPromptItem);
    }
    if (lastRawInfoItem) {
      currentRenderSignature = null;
      updateInfoPanel(lastRawInfoItem);
    }
  });

  function updateLoadingProgress(percent) {
    const { splash } = getTranslations();
    if (typeof percent === 'number') {
      loaderTextEl.textContent = `${splash.statusBoard} ${percent}%`;
    } else {
      loaderTextEl.textContent = splash.statusBoard;
    }
  }

  function hideLoader() {
    loaderEl.classList.add('is-hidden');
  }

  function showLoaderError(message) {
    loaderEl.classList.add('is-error');
    loaderTextEl.textContent = message || getTranslations().hudCommon.boardLoadError;
  }

  return {
    topBar,
    updateInfoPanel,
    updateInteractionPrompt,
    updateCameraMode,
    updateLoadingProgress,
    hideLoader,
    showLoaderError,
  };
}
