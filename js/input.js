// =========================================================
// input.js — clavier + contrôles tactiles
//
// On utilise event.code (position PHYSIQUE de la touche) :
// "KeyW" correspond à Z sur un clavier AZERTY et à W sur un QWERTY.
// Donc ZQSD (AZERTY) et WASD (QWERTY) marchent tous les deux.
// =========================================================

const KEY_DIRS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

const KEY_BUTTONS = {
  Space: 'action', KeyE: 'action', Enter: 'action', NumpadEnter: 'action',
  Escape: 'menu', Tab: 'menu',
  KeyX: 'cancel', Backspace: 'cancel',
  KeyI: 'inventory',
  KeyJ: 'notebook',
  KeyT: 'chat',
  // Touches 1 à 6 (rangée du haut) : émotes rapides
  Digit1: 'emote1', Digit2: 'emote2', Digit3: 'emote3', Digit4: 'emote4', Digit5: 'emote5', Digit6: 'emote6',
};

export class Input {
  constructor() {
    this.keyDirs = [];          // directions clavier enfoncées, la dernière = prioritaire
    this.touchDir = null;       // direction de la croix tactile
    this.held = new Set();      // boutons maintenus (ex. 'run')
    this.pressed = new Set();   // appuis "tout juste" de cette frame

    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
    // Si la fenêtre perd le focus, on relâche tout (évite un perso qui marche tout seul)
    window.addEventListener('blur', () => this.reset());
  }

  _onKey(e, down) {
    // On ignore les touches tapées dans un champ de texte (chat, prénom…)
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const dir = KEY_DIRS[e.code];
    let button = KEY_BUTTONS[e.code];
    if (!button && e.key && e.key.toLowerCase() === 'm') button = 'menu';
    const isRun = e.code === 'ShiftLeft' || e.code === 'ShiftRight';
    if (!dir && !button && !isRun) return;
    e.preventDefault(); // empêche la page de défiler avec les flèches / Espace

    if (dir) {
      if (down) {
        if (!this.keyDirs.includes(dir)) {
          this.keyDirs.push(dir);
          this.pressed.add(dir);
        }
      } else {
        this.keyDirs = this.keyDirs.filter((d) => d !== dir);
      }
    }
    if (button && down && !e.repeat) this.pressed.add(button);
    if (isRun) {
      if (down) this.held.add('run');
      else this.held.delete('run');
    }
  }

  /** Direction actuellement maintenue ('up', 'down', 'left', 'right' ou null). */
  get direction() {
    return this.touchDir || this.keyDirs[this.keyDirs.length - 1] || null;
  }

  /**
   * Comme direction, mais tient aussi compte d'un appui si bref que la
   * touche a déjà été relâchée avant la frame : il compte quand même.
   */
  get directionOrTap() {
    if (this.direction) return this.direction;
    for (const d of ['up', 'down', 'left', 'right']) if (this.pressed.has(d)) return d;
    return null;
  }

  setTouchDir(dir) {
    if (dir && dir !== this.touchDir) this.pressed.add(dir);
    this.touchDir = dir;
  }

  press(name) { this.pressed.add(name); }
  setHeld(name, on) { if (on) this.held.add(name); else this.held.delete(name); }
  isHeld(name) { return this.held.has(name); }

  /** Renvoie true (une seule fois) si le bouton vient d'être appuyé. */
  consume(name) {
    if (this.pressed.has(name)) {
      this.pressed.delete(name);
      return true;
    }
    return false;
  }

  /** À appeler à la fin de chaque frame. */
  endFrame() { this.pressed.clear(); }

  reset() {
    this.keyDirs = [];
    this.touchDir = null;
    this.held.clear();
    this.pressed.clear();
  }
}

/** Le joueur a-t-il un écran tactile comme moyen principal ? */
export function isTouchDevice() {
  return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

/**
 * Branche les contrôles tactiles HTML (#touch) sur l'objet Input.
 * La croix fonctionne en glissant le doigt : on peut passer d'une
 * direction à l'autre sans lever le doigt.
 */
export function setupTouchControls(input) {
  const dpad = document.getElementById('dpad');
  let dpadPointer = null;

  const updateDpad = (e) => {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    let dir = null;
    if (Math.hypot(dx, dy) > r.width * 0.12) { // petite zone morte au centre
      dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
    input.setTouchDir(dir);
    dpad.dataset.dir = dir || '';
  };
  const releaseDpad = (e) => {
    if (e.pointerId !== dpadPointer) return;
    dpadPointer = null;
    input.setTouchDir(null);
    dpad.dataset.dir = '';
  };

  dpad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dpadPointer = e.pointerId;
    dpad.setPointerCapture(e.pointerId); // on suit le doigt même s'il sort de la croix
    updateDpad(e);
  });
  dpad.addEventListener('pointermove', (e) => { if (e.pointerId === dpadPointer) updateDpad(e); });
  dpad.addEventListener('pointerup', releaseDpad);
  dpad.addEventListener('pointercancel', releaseDpad);

  // Boutons : A = action, B = annuler + courir (maintenu), ☰ = menu
  const bindButton = (id, onDown, onUp) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('active');
      onDown();
    });
    const up = () => { el.classList.remove('active'); if (onUp) onUp(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  bindButton('btn-a', () => input.press('action'));
  bindButton('btn-b', () => { input.press('cancel'); input.setHeld('run', true); }, () => input.setHeld('run', false));
  bindButton('btn-menu', () => input.press('menu'));
  bindButton('btn-bag', () => input.press('inventory'));
  bindButton('btn-emote', () => input.press('emoteMenu'));
  bindButton('btn-chat', () => input.press('chat'));

  // Bloque le menu contextuel (appui long) et le défilement de la page
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => {
    if (!e.target.closest || !e.target.closest('input, #menu, #wardrobe, #notebook-body')) e.preventDefault();
  }, { passive: false });
}
