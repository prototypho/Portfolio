/**
 * Inyecta los estilos CSS del Modo Editor únicamente en entorno de desarrollo (DEV).
 * De esta forma ningún byte de CSS del editor se incluye en `npm run build`.
 */
export function injectEditorStyles() {
  if (!import.meta.env.DEV) return;
  if (document.getElementById('dev-scene-editor-styles')) return;

  const style = document.createElement('style');
  style.id = 'dev-scene-editor-styles';
  style.textContent = `
    .dev-editor-pill {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 35;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      background: rgba(13, 18, 26, 0.78);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(0, 255, 136, 0.4);
      border-radius: 999px;
      font-family: var(--font-mono);
      font-size: 0.75rem;
      color: #d1d5db;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
      transition: border-color 0.18s, transform 0.18s;
    }

    .dev-editor-pill:hover {
      border-color: var(--neon-green);
      transform: translateY(-1px);
    }

    .dev-editor-pill.is-active {
      display: none;
    }

    .dev-editor-panel {
      position: fixed;
      top: 20px;
      right: 20px;
      bottom: 20px;
      width: min(345px, calc(100vw - 40px));
      z-index: 40;
      display: none;
      flex-direction: column;
      gap: 10px;
      padding: 15px;
      background: rgba(11, 15, 23, 0.88);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(0, 255, 136, 0.45);
      border-radius: 14px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
      color: #f3f4f6;
      font-size: 0.82rem;
      overflow: hidden;
    }

    .dev-editor-panel.is-open {
      display: flex;
    }

    .dev-editor__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .dev-editor__title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .dev-editor__tag {
      font-family: var(--font-mono);
      font-size: 0.68rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(0, 255, 136, 0.18);
      color: var(--neon-green);
      border: 1px solid rgba(0, 255, 136, 0.4);
    }

    .dev-editor__title {
      margin: 0;
      font-size: 0.94rem;
      font-weight: 700;
    }

    .dev-editor__close {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #d1d5db;
      border-radius: 6px;
      padding: 3px 8px;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      cursor: pointer;
    }

    .dev-editor__close:hover {
      background: rgba(255, 255, 255, 0.18);
      color: #fff;
    }

    .dev-editor__toolbar {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }

    .dev-editor__tool-btn {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #d1d5db;
      padding: 6px;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
    }

    .dev-editor__tool-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
    }

    .dev-editor__tool-btn.is-active {
      background: rgba(0, 255, 136, 0.18);
      border-color: var(--neon-green);
      color: var(--neon-green);
    }

    .dev-editor__actions-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }

    .dev-editor__tool-btn--danger {
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.35);
    }

    .dev-editor__tool-btn--danger:hover:not(:disabled) {
      background: rgba(239, 68, 68, 0.2);
      border-color: #ef4444;
      color: #fecaca;
    }

    .dev-editor__tool-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    /* Barra de pestañas principales: GLB | Prefabs | Bloques | Temas */
    .dev-editor__tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px;
      padding: 3px;
      border-radius: 9px;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .dev-editor__tab-btn {
      background: transparent;
      border: 1px solid transparent;
      color: #9ca3af;
      padding: 6px 2px;
      border-radius: 7px;
      font-family: var(--font-mono);
      font-size: 0.67rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }

    .dev-editor__tab-btn:hover {
      color: #f3f4f6;
    }

    .dev-editor__tab-btn.is-active {
      background: rgba(0, 255, 136, 0.16);
      border-color: rgba(0, 255, 136, 0.45);
      color: var(--neon-green);
    }

    .dev-editor__tab-pane {
      display: none;
      flex-direction: column;
      gap: 8px;
    }

    .dev-editor__tab-pane.is-active {
      display: flex;
    }

    .dev-editor__section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 2px 0 4px;
    }

    .dev-editor__section-header .dev-editor__section-title {
      margin: 0;
    }

    .dev-editor__refresh-btn {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #d1d5db;
      border-radius: 6px;
      padding: 2px 8px;
      font-family: var(--font-mono);
      font-size: 0.68rem;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
    }

    .dev-editor__refresh-btn:hover {
      background: rgba(0, 255, 136, 0.14);
      border-color: var(--neon-green);
      color: var(--neon-green);
    }

    .dev-editor__section-title {
      margin: 2px 0 5px;
      font-family: var(--font-mono);
      font-size: 0.69rem;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: #9ca3af;
    }

    .dev-editor__scroll {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-right: 3px;
    }

    .dev-editor__catalog {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .dev-editor__model-btn {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      width: 100%;
      padding: 7px 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px;
      color: #f3f4f6;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }

    .dev-editor__model-btn:hover {
      background: rgba(0, 255, 136, 0.1);
      border-color: rgba(0, 255, 136, 0.45);
    }

    .dev-editor__model-name {
      font-weight: 600;
      font-size: 0.8rem;
    }

    .dev-editor__model-path {
      font-family: var(--font-mono);
      font-size: 0.67rem;
      color: #9ca3af;
    }

    /* Submenús desplegables por categoría de Prefabs */
    .dev-editor__accordion {
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.03);
      overflow: hidden;
    }

    .dev-editor__accordion-summary {
      list-style: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      font-weight: 700;
      font-size: 0.79rem;
      color: #e5e7eb;
      cursor: pointer;
      background: rgba(255, 255, 255, 0.04);
      user-select: none;
    }

    .dev-editor__accordion-summary::-webkit-details-marker {
      display: none;
    }

    .dev-editor__accordion-summary:hover {
      color: var(--neon-green);
      background: rgba(0, 255, 136, 0.08);
    }

    .dev-editor__accordion-arrow {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: #9ca3af;
      transition: transform 0.15s ease;
    }

    .dev-editor__accordion[open] .dev-editor__accordion-arrow {
      transform: rotate(90deg);
      color: var(--neon-green);
    }

    .dev-editor__prefab-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 8px;
    }

    .dev-editor__prefab-btn {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 7px 8px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #f3f4f6;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }

    .dev-editor__prefab-btn:hover {
      background: rgba(56, 189, 248, 0.14);
      border-color: rgba(56, 189, 248, 0.55);
    }

    .dev-editor__prefab-title {
      font-size: 0.76rem;
      font-weight: 600;
      line-height: 1.25;
    }

    .dev-editor__prefab-id {
      font-family: var(--font-mono);
      font-size: 0.62rem;
      color: #9ca3af;
    }

    /* Tarjetas de Temas / Relleno */
    .dev-editor__themes-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .dev-editor__theme-btn {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 3px;
      width: 100%;
      padding: 9px 11px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: #f3f4f6;
      text-align: left;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }

    .dev-editor__theme-btn:hover {
      background: rgba(255, 255, 255, 0.1);
    }

    .dev-editor__theme-btn.is-active {
      background: rgba(0, 255, 136, 0.15);
      border-color: var(--neon-green);
    }

    .dev-editor__theme-top {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 700;
      font-size: 0.81rem;
    }

    .dev-editor__theme-badge {
      font-family: var(--font-mono);
      font-size: 0.63rem;
      color: var(--neon-green);
      display: none;
    }

    .dev-editor__theme-btn.is-active .dev-editor__theme-badge {
      display: inline;
    }

    .dev-editor__theme-desc {
      font-size: 0.72rem;
      line-height: 1.35;
      color: #9ca3af;
    }

    /* Pestaña Constructor de Bloques (Voxel) */
    .dev-editor__voxel-card {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .dev-editor__segmented-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5px;
    }

    .dev-editor__segmented-3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5px;
    }

    .dev-editor__palette {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 6px;
    }

    .dev-editor__swatch {
      width: 100%;
      aspect-ratio: 1;
      border-radius: 6px;
      border: 2px solid rgba(255, 255, 255, 0.18);
      cursor: pointer;
      padding: 0;
      transition: transform 0.12s, border-color 0.12s;
    }

    .dev-editor__swatch:hover {
      transform: scale(1.08);
    }

    .dev-editor__swatch.is-active {
      border-color: #ffffff;
      box-shadow: 0 0 0 2px var(--neon-green);
    }

    .dev-editor__color-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .dev-editor__color-picker {
      width: 44px;
      height: 28px;
      padding: 0;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
    }

    .dev-editor__voxel-help {
      font-size: 0.72rem;
      line-height: 1.45;
      color: #cbd5e1;
      padding: 8px 9px;
      border-radius: 8px;
      background: rgba(0, 255, 136, 0.07);
      border: 1px solid rgba(0, 255, 136, 0.24);
    }

    .dev-editor__confirm-row {
      display: none;
      grid-template-columns: 1fr auto;
      gap: 6px;
    }

    .dev-editor__confirm-row.is-visible {
      display: grid;
    }

    .dev-editor__custom-form {
      display: flex;
      gap: 6px;
      margin-top: 2px;
    }

    .dev-editor__input {
      flex: 1;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 7px;
      padding: 6px 8px;
      color: #fff;
      font-family: var(--font-mono);
      font-size: 0.73rem;
      outline: none;
    }

    .dev-editor__input:focus {
      border-color: var(--neon-green);
    }

    .dev-editor__placed-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .dev-editor__placed-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 6px 9px;
      border-radius: 7px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-family: var(--font-mono);
      font-size: 0.71rem;
      cursor: pointer;
    }

    .dev-editor__placed-item.is-selected {
      background: rgba(0, 255, 136, 0.14);
      border-color: var(--neon-green);
      color: var(--neon-green);
    }

    .dev-editor__kind-tag {
      font-size: 0.61rem;
      padding: 1px 4px;
      border-radius: 4px;
      margin-right: 5px;
      background: rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
    }

    .dev-editor__kind-tag--prefab {
      background: rgba(56, 189, 248, 0.18);
      color: #7dd3fc;
    }

    .dev-editor__placed-del {
      background: transparent;
      border: none;
      color: #9ca3af;
      font-size: 0.9rem;
      cursor: pointer;
      padding: 0 4px;
    }

    .dev-editor__placed-del:hover {
      color: #ef4444;
    }

    .dev-editor__interaction-card {
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 10px;
      border-radius: 9px;
      background: rgba(0, 255, 136, 0.05);
      border: 1px solid rgba(0, 255, 136, 0.28);
    }

    .dev-editor__interaction-card--info {
      background: rgba(56, 189, 248, 0.06);
      border-color: rgba(56, 189, 248, 0.35);
    }

    .dev-editor__interaction-card.is-visible {
      display: flex;
    }

    /* Interruptor / Checkbox "Mostrar panel al acercarse" */
    .dev-editor__toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 7px 9px;
      border-radius: 8px;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(255, 255, 255, 0.12);
      cursor: pointer;
      user-select: none;
      transition: border-color 0.15s, background 0.15s;
    }

    .dev-editor__toggle-row:hover {
      border-color: rgba(0, 255, 136, 0.45);
    }

    .dev-editor__toggle-row.is-checked {
      background: rgba(0, 255, 136, 0.12);
      border-color: rgba(0, 255, 136, 0.48);
    }

    .dev-editor__toggle-label {
      font-size: 0.77rem;
      font-weight: 600;
      color: #f3f4f6;
    }

    .dev-editor__switch {
      position: relative;
      width: 36px;
      height: 20px;
      flex-shrink: 0;
    }

    .dev-editor__switch input {
      opacity: 0;
      width: 0;
      height: 0;
      position: absolute;
    }

    .dev-editor__switch-track {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.22);
      transition: background 0.18s, border-color 0.18s;
    }

    .dev-editor__switch-track::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #d1d5db;
      transition: transform 0.18s, background 0.18s;
    }

    .dev-editor__switch input:checked + .dev-editor__switch-track {
      background: rgba(0, 255, 136, 0.32);
      border-color: var(--neon-green);
    }

    .dev-editor__switch input:checked + .dev-editor__switch-track::after {
      transform: translateX(16px);
      background: var(--neon-green);
      box-shadow: 0 0 8px rgba(0, 255, 136, 0.7);
    }

    .dev-editor__info-fields {
      display: flex;
      flex-direction: column;
      gap: 7px;
      transition: opacity 0.15s ease;
    }

    .dev-editor__info-fields.is-disabled {
      opacity: 0.45;
    }

    .dev-editor__textarea {
      width: 100%;
      resize: vertical;
      min-height: 54px;
      max-height: 130px;
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 7px;
      padding: 6px 8px;
      color: #fff;
      font-family: var(--font-sans);
      font-size: 0.75rem;
      line-height: 1.38;
      outline: none;
    }

    .dev-editor__textarea:focus {
      border-color: var(--neon-green);
    }

    .dev-editor__input:disabled,
    .dev-editor__textarea:disabled,
    .dev-editor__range:disabled {
      cursor: not-allowed;
    }

    .dev-editor__distance-control {
      display: grid;
      grid-template-columns: 1fr 68px;
      align-items: center;
      gap: 8px;
    }

    .dev-editor__range {
      width: 100%;
      accent-color: var(--neon-green);
      cursor: pointer;
    }

    .dev-editor__interaction-fields {
      display: none;
      flex-direction: column;
      gap: 6px;
    }

    .dev-editor__interaction-fields.is-visible {
      display: flex;
    }

    .dev-editor__field-row {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .dev-editor__field-grid {
      display: grid;
      grid-template-columns: 1fr 82px;
      gap: 6px;
    }

    .dev-editor__field-label {
      font-family: var(--font-mono);
      font-size: 0.66rem;
      color: #9ca3af;
    }

    .dev-editor__select {
      width: 100%;
      background: rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 7px;
      padding: 6px 8px;
      color: #fff;
      font-family: var(--font-mono);
      font-size: 0.73rem;
      outline: none;
    }

    .dev-editor__select:focus {
      border-color: var(--neon-green);
    }

    .dev-editor__status {
      min-height: 18px;
      font-family: var(--font-mono);
      font-size: 0.71rem;
      color: #9ca3af;
    }

    .dev-editor__status.is-error {
      color: #fca5a5;
    }

    .dev-editor__shortcuts {
      font-size: 0.71rem;
      color: #9ca3af;
      line-height: 1.45;
      padding-top: 6px;
      border-top: 1px dashed rgba(255, 255, 255, 0.12);
    }

    .dev-editor__footer-btns {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }

    .dev-editor__save-btn {
      width: 100%;
      padding: 9px 10px;
      border-radius: 9px;
      border: 1px solid var(--neon-green);
      background: rgba(0, 255, 136, 0.22);
      color: var(--neon-green);
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
    }

    .dev-editor__save-btn:hover {
      background: rgba(0, 255, 136, 0.34);
    }

    .dev-editor__export-btn {
      width: 100%;
      padding: 9px 10px;
      border-radius: 9px;
      border: 1px solid rgba(56, 189, 248, 0.55);
      background: rgba(56, 189, 248, 0.14);
      color: #7dd3fc;
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
    }

    .dev-editor__export-btn:hover {
      background: rgba(56, 189, 248, 0.26);
    }

    .dev-editor__save-btn:active,
    .dev-editor__export-btn:active {
      transform: scale(0.99);
    }
  `;
  document.head.appendChild(style);
}
