/**
 * Controles táctiles aislados para móviles/tablets.
 * - Joystick virtual (izquierda) -> simula keydown/keyup de KeyW/KeyA/KeyS/KeyD.
 * - Botones (derecha) -> Saltar (Space) e Interactuar (KeyF).
 * - Gestos sobre el canvas: los toques normales siguen llegando como pointer events nativos
 *   (hover/click de `interaction.js`); pellizcar con dos dedos despacha `wheel` (zoom del cameraController).
 * No modifica la lógica de movimiento: solo emite eventos que los sistemas actuales ya escuchan.
 */

const GOLD = '#d4af37';
const DEAD_ZONE = 0.28;   // [AJUSTABLE] Zona muerta del joystick (0-1)
const PINCH_FACTOR = 2.5; // [AJUSTABLE] Sensibilidad del zoom por pellizco

export function isTouchDevice() {
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

const KEY_INFO = {
  KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', Space: ' ',
};

function sendKey(type, code) {
  window.dispatchEvent(
    new KeyboardEvent(type, { code, key: KEY_INFO[code], bubbles: true, cancelable: true })
  );
}

function injectStyles() {
  if (document.getElementById('mobile-controls-style')) return;
  const style = document.createElement('style');
  style.id = 'mobile-controls-style';
  style.textContent = `
    .mc-root { position: fixed; inset: 0; pointer-events: none; z-index: 60; display: none;
      -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
    .mc-root.is-visible { display: block; }
    .mc-joy { position: absolute; left: max(22px, env(safe-area-inset-left));
      bottom: max(26px, env(safe-area-inset-bottom)); width: 124px; height: 124px; border-radius: 50%;
      background: radial-gradient(circle, rgba(0,0,0,.35), rgba(0,0,0,.6));
      border: 1px solid ${GOLD}88; box-shadow: 0 0 18px rgba(212,175,55,.15) inset;
      pointer-events: auto; touch-action: none; }
    .mc-knob { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px 0 0 -26px;
      border-radius: 50%; background: rgba(212,175,55,.85); border: 1px solid #fff3;
      box-shadow: 0 4px 14px rgba(0,0,0,.5); transition: transform .12s ease-out; }
    .mc-joy.is-active .mc-knob { transition: none; }
    .mc-btns { position: absolute; right: max(22px, env(safe-area-inset-right));
      bottom: max(30px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 14px;
      align-items: flex-end; }
    .mc-btn { pointer-events: auto; touch-action: none; min-width: 74px; height: 54px; padding: 0 14px;
      border-radius: 27px; border: 1px solid ${GOLD}; background: rgba(0,0,0,.55); color: ${GOLD};
      font: 600 12px/1 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase;
      backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
    .mc-btn.is-pressed { background: ${GOLD}; color: #000; }
  `;
  document.head.appendChild(style);
}

/**
 * @param {object} opts
 * @param {HTMLElement} opts.domElement - Canvas del renderer (para el zoom por pellizco)
 * @param {() => boolean} [opts.isBlocked] - Devuelve true mientras deban ocultarse (ej. pantalla de carga)
 */
export function createMobileControls({ domElement, isBlocked = () => false } = {}) {
  const noop = { update() {}, setVisible() {}, enabled: false };
  if (!isTouchDevice()) return noop;

  injectStyles();
  const lang = (document.documentElement.lang || navigator.language || 'es').slice(0, 2);
  const labels = {
    es: ['Saltar', 'Interactuar'], en: ['Jump', 'Interact'], de: ['Springen', 'Aktion'],
  }[lang] || ['Saltar', 'Interactuar'];

  const root = document.createElement('div');
  root.className = 'mc-root';
  root.innerHTML = `
    <div class="mc-joy" aria-hidden="true"><div class="mc-knob"></div></div>
    <div class="mc-btns">
      <button type="button" class="mc-btn" data-code="KeyF">${labels[1]}</button>
      <button type="button" class="mc-btn" data-code="Space">${labels[0]}</button>
    </div>`;
  document.body.appendChild(root);

  // Evitar que los toques sobre los controles lleguen al canvas/raycaster
  const stop = (e) => e.stopPropagation();
  root.addEventListener('pointerdown', stop);
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- Joystick ---------- */
  const joy = root.querySelector('.mc-joy');
  const knob = root.querySelector('.mc-knob');
  const held = new Set();
  let joyId = null;

  function setHeld(next) {
    for (const code of held) if (!next.has(code)) { sendKey('keyup', code); held.delete(code); }
    for (const code of next) if (!held.has(code)) { sendKey('keydown', code); held.add(code); }
  }

  function moveJoy(e) {
    const r = joy.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = e.clientX - (r.left + radius);
    let dy = e.clientY - (r.top + radius);
    const len = Math.hypot(dx, dy);
    const max = radius - 14;
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;

    const nx = dx / max;
    const ny = dy / max;
    const next = new Set();
    if (Math.hypot(nx, ny) > DEAD_ZONE) {
      if (ny < -DEAD_ZONE) next.add('KeyW');
      if (ny > DEAD_ZONE) next.add('KeyS');
      if (nx < -DEAD_ZONE) next.add('KeyA');
      if (nx > DEAD_ZONE) next.add('KeyD');
    }
    setHeld(next);
  }

  function endJoy(e) {
    if (e.pointerId !== joyId) return;
    joyId = null;
    joy.classList.remove('is-active');
    knob.style.transform = '';
    setHeld(new Set());
  }

  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    joy.classList.add('is-active');
    moveJoy(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
  joy.addEventListener('pointerup', endJoy);
  joy.addEventListener('pointercancel', endJoy);
  joy.addEventListener('lostpointercapture', endJoy);

  /* ---------- Botones ---------- */
  root.querySelectorAll('.mc-btn').forEach((btn) => {
    const code = btn.dataset.code;
    let pressed = false;
    const release = () => {
      if (!pressed) return;
      pressed = false;
      btn.classList.remove('is-pressed');
      sendKey('keyup', code);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      pressed = true;
      btn.classList.add('is-pressed');
      sendKey('keydown', code);
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  });

  /* ---------- Pellizco sobre el canvas -> wheel (zoom) ---------- */
  let pinchDist = 0;
  const touchDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  domElement?.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) pinchDist = touchDist(e.touches);
  }, { passive: true });
  domElement?.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !pinchDist) return;
    e.preventDefault();
    const d = touchDist(e.touches);
    domElement.dispatchEvent(new WheelEvent('wheel', {
      deltaY: (pinchDist - d) * PINCH_FACTOR, deltaMode: 0, bubbles: true, cancelable: true,
    }));
    pinchDist = d;
  }, { passive: false });
  domElement?.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinchDist = 0; });
  if (domElement) domElement.style.touchAction = 'none';

  /* ---------- Visibilidad ---------- */
  let visible = false;
  function setVisible(next) {
    next = Boolean(next);
    if (next === visible) return;
    visible = next;
    root.classList.toggle('is-visible', visible);
    if (!visible) {
      setHeld(new Set());
      root.querySelectorAll('.mc-btn.is-pressed').forEach((b) => b.dispatchEvent(new Event('pointercancel')));
    }
  }

  window.addEventListener('blur', () => setHeld(new Set()));

  return {
    enabled: true,
    setVisible,
    update() { setVisible(!isBlocked()); },
  };
}
