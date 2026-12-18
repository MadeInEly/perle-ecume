// =========================================================
// audio.js — tous les sons du jeu, fabriqués en code (Web Audio)
//
//   • EFFETS   : bruits courts (pas, menus, pêche…) → audio.sfx('nom')
//   • AMBIANCE : vagues, rivière, vent, oiseaux, grillons
//   • MUSIQUE  : voir music.js
//
// Il n'y a aucun fichier audio. Pour utiliser les tiens, tu peux
// remplacer un effet dans SOUNDS par une lecture de fichier.
//
// Les navigateurs interdisent le son avant le premier clic ou la première
// touche : c'est l'écran titre qui « réveille » le son (audio.unlock).
// =========================================================

import { Music } from './music.js';

const SETTINGS_KEY = 'perle-ecume-son';

/** Volume réel de chaque cran, de 0 (coupé) à 4 (fort). */
const LEVELS = [0, 0.25, 0.5, 0.75, 1];
export const MAX_LEVEL = LEVELS.length - 1;

const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------
// Les effets. Deux briques suffisent :
//   a.tone({ f, to, dur, type, vol, at }) : une note (f → to en Hz)
//   a.noise({ f, to, dur, kind, q, vol, at }) : un souffle filtré
// « at » = retard en secondes.
// ---------------------------------------------------------
const SOUNDS = {
  // --- Menus et dialogues ---
  tic: (a) => a.tone({ f: 620, dur: 0.04, type: 'triangle', vol: 0.16 }),
  ok: (a) => { a.tone({ f: 520, dur: 0.06, type: 'triangle', vol: 0.22 }); a.tone({ f: 780, dur: 0.09, type: 'triangle', vol: 0.22, at: 0.05 }); },
  retour: (a) => { a.tone({ f: 520, dur: 0.06, type: 'triangle', vol: 0.2 }); a.tone({ f: 390, dur: 0.09, type: 'triangle', vol: 0.2, at: 0.05 }); },
  voix: (a, pitch = 1) => a.tone({ f: 300 * pitch * rand(0.92, 1.12), dur: 0.05, type: 'triangle', vol: 0.14 }),
  message: (a) => { a.tone({ f: 880, dur: 0.1, vol: 0.2 }); a.tone({ f: 1175, dur: 0.16, vol: 0.2, at: 0.09 }); },
  emote: (a) => a.tone({ f: 420, to: 840, dur: 0.12, vol: 0.2 }),

  // --- Pas, selon le sol ---
  'pas-herbe': (a) => a.noise({ f: rand(700, 1000), dur: 0.05, vol: 0.24 }),
  'pas-sable': (a) => a.noise({ f: rand(1500, 2100), dur: 0.07, q: 0.6, vol: 0.18 }),
  'pas-neige': (a) => { a.noise({ f: 2600, dur: 0.05, vol: 0.18 }); a.noise({ f: 1500, dur: 0.06, vol: 0.2, at: 0.045 }); },
  'pas-chemin': (a) => a.noise({ f: rand(420, 560), dur: 0.05, vol: 0.34 }),
  'pas-bois': (a) => a.tone({ f: rand(130, 165), to: 90, dur: 0.07, type: 'triangle', vol: 0.22 }),

  // --- Île ---
  ramasse: (a) => { a.tone({ f: 660, dur: 0.07, vol: 0.24 }); a.tone({ f: 990, dur: 0.14, vol: 0.24, at: 0.06 }); },
  feuilles: (a) => { for (let i = 0; i < 4; i++) a.noise({ f: rand(2200, 4200), dur: 0.1, q: 0.7, vol: 0.24, at: i * 0.07 }); },
  fruit: (a) => a.tone({ f: 190, to: 80, dur: 0.1, vol: 0.4, at: 0.3 }),
  plante: (a) => { a.noise({ f: 500, dur: 0.1, vol: 0.25 }); a.tone({ f: 440, to: 660, dur: 0.14, vol: 0.18, at: 0.1 }); },
  eau: (a) => { for (let i = 0; i < 6; i++) a.tone({ f: rand(700, 1300), to: rand(1300, 1900), dur: 0.05, vol: 0.12, at: i * 0.09 }); a.noise({ f: 3000, dur: 0.6, q: 0.5, vol: 0.05 }); },
  marteau: (a) => { a.noise({ f: 1400, dur: 0.03, vol: 0.3 }); a.tone({ f: 240, to: 150, dur: 0.07, type: 'triangle', vol: 0.3 }); },
  pelle: (a) => a.noise({ f: 900, to: 350, dur: 0.16, q: 0.8, vol: 0.3 }),
  porte: (a) => { a.tone({ f: 120, to: 80, dur: 0.12, type: 'triangle', vol: 0.4 }); a.tone({ f: 1320, dur: 0.3, vol: 0.08, at: 0.08 }); a.tone({ f: 1760, dur: 0.4, vol: 0.07, at: 0.16 }); },
  pose: (a) => a.tone({ f: 170, to: 95, dur: 0.1, type: 'triangle', vol: 0.35 }),

  // --- Pêche, filet, ricochets ---
  lancer: (a) => { a.noise({ f: 700, to: 2600, dur: 0.25, q: 1.2, vol: 0.14 }); SOUNDS.plouf(a, 0.5, 0.42); },
  touche: (a) => a.tone({ f: 340, to: 240, dur: 0.07, vol: 0.2 }),
  mord: (a) => { SOUNDS.plouf(a, 0.9); a.tone({ f: 990, dur: 0.07, type: 'triangle', vol: 0.28 }); a.tone({ f: 990, dur: 0.1, type: 'triangle', vol: 0.28, at: 0.09 }); },
  plouf: (a, v = 1, at = 0) => { a.noise({ f: 1500, to: 350, dur: 0.25, q: 0.7, vol: 0.32 * v, at }); a.tone({ f: 420, to: 130, dur: 0.14, vol: 0.22 * v, at }); },
  rebond: (a, n = 0) => { a.noise({ f: 2400, dur: 0.07, vol: 0.14 }); a.tone({ f: 440 * 2 ** (Math.min(n, 14) / 12), dur: 0.16, vol: 0.26 }); },
  filet: (a) => a.noise({ f: 900, to: 3200, dur: 0.2, q: 1.4, vol: 0.22 }),
  rate: (a) => { a.tone({ f: 330, dur: 0.12, type: 'triangle', vol: 0.2 }); a.tone({ f: 262, dur: 0.2, type: 'triangle', vol: 0.2, at: 0.11 }); },

  // --- Bonnes nouvelles ---
  reussite: (a) => a.melody([523, 659, 784, 1047], 0.09, 0.22),
  fanfare: (a) => { a.melody([523, 523, 523, 659, 784, 659, 784, 1047], 0.12, 0.24); a.melody([262, 262, 262, 330, 392, 330, 392, 523], 0.12, 0.2); },
  etoile: (a) => a.melody([1047, 1319, 1568, 2093, 2637], 0.07, 0.13),
  cadeau: (a) => a.melody([784, 988, 1175, 988, 1568], 0.1, 0.2),

  // --- Concours et course ---
  bip: (a) => a.tone({ f: 587, dur: 0.12, type: 'triangle', vol: 0.3 }),
  depart: (a) => a.tone({ f: 1175, dur: 0.35, type: 'triangle', vol: 0.32 }),
  hop: (a) => a.tone({ f: 500, to: 900, dur: 0.1, vol: 0.25 }),
  oups: (a) => a.tone({ f: 300, to: 160, dur: 0.22, type: 'triangle', vol: 0.28 }),
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.last = {};
    this.scene = { mood: 'titre', sea: 0.6, river: 0, inside: false, night: false, winter: false };
    this.settings = { music: 2, sfx: 3, ambience: 3, muted: false };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY))); } catch { /* réglages par défaut */ }
    this.music = new Music(this);
  }

  /** À appeler une fois : attend le premier geste du joueur pour démarrer le son. */
  init() {
    const wake = () => this.unlock();
    for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
  }

  unlock() {
    if (this.ctx) {
      // iOS met parfois le son en pause (appel, changement d'appli) : le geste suivant le relance
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return; // très vieux navigateur : le jeu reste muet
    const ctx = this.ctx = new Ctx();
    ctx.resume();

    // Chaque famille a son volume, puis un compresseur évite les saturations
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.bus = {};
    for (const name of ['music', 'sfx', 'ambience']) {
      this.bus[name] = ctx.createGain();
      this.bus[name].connect(this.master);
    }

    // Deux secondes de bruit blanc, réutilisées partout
    this.white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.white.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this._startAmbience();
    this._applySettings();
    this.music.start();
    setInterval(() => this._tick(), 250);
  }

  get running() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  // ---------------- Réglages ----------------

  _applySettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* tant pis */ }
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const max = { music: 0.55, sfx: 0.9, ambience: 0.6 };
    for (const name of Object.keys(max)) this.bus[name].gain.setTargetAtTime(LEVELS[this.settings[name]] * max[name], t, 0.05);
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 1, t, 0.03);
  }

  /** Change un volume d'un cran ; loop = revenir à 0 après le maximum. */
  nudge(name, d, loop = false) {
    const n = this.settings[name] + d;
    this.settings[name] = loop ? (n + LEVELS.length) % LEVELS.length : Math.max(0, Math.min(MAX_LEVEL, n));
    this.settings.muted = false;
    this._applySettings();
  }

  toggleMute() {
    this.settings.muted = !this.settings.muted;
    this._applySettings();
  }

  // ---------------- Effets ----------------

  sfx(name, ...args) {
    if (!this.running || !SOUNDS[name]) return;
    // Le même son deux fois au même instant serait juste plus fort
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < 0.04) return;
    this.last[name] = now;
    SOUNDS[name](this, ...args);
  }

  /** Enveloppe : monte vite, redescend doucement. */
  _env(vol, at, dur, bus) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.008 + dur);
    g.connect(this.bus[bus]);
    return g;
  }

  tone({ f, to = f, dur = 0.1, type = 'sine', vol = 0.2, at = 0, bus = 'sfx' }) {
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(this._env(vol, t, dur, bus));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise({ f, to = f, dur = 0.1, kind = 'bandpass', q = 1, vol = 0.2, at = 0, bus = 'sfx' }) {
    const t = this.ctx.currentTime + at;
    const s = this.ctx.createBufferSource();
    s.buffer = this.white;
    const filter = this.ctx.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, t);
    if (to !== f) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(filter);
    filter.connect(this._env(vol, t, dur, bus));
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  melody(notes, step, vol) {
    notes.forEach((f, i) => this.tone({ f, dur: step * (i === notes.length - 1 ? 4 : 1.6), type: 'triangle', vol, at: i * step }));
  }

  // ---------------- Ambiance ----------------

  /** Souffle continu et filtré, dont on règle ensuite le volume. */
  _loop(kind, freq, q, swell) {
    const { ctx } = this;
    const s = ctx.createBufferSource();
    s.buffer = this.white;
    s.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const wave = ctx.createGain(); // va-et-vient des vagues ou du vent
    wave.gain.value = swell ? 0.55 : 1;
    if (swell) {
      for (const [speed, depth] of [[swell, 0.3], [swell * 0.43, 0.15]]) {
        const lfo = ctx.createOscillator();
        const amount = ctx.createGain();
        lfo.frequency.value = speed;
        amount.gain.value = depth;
        lfo.connect(amount);
        amount.connect(wave.gain);
        lfo.start();
      }
    }
    const out = ctx.createGain();
    out.gain.value = 0;
    s.connect(filter);
    filter.connect(wave);
    wave.connect(out);
    out.connect(this.bus.ambience);
    s.start(0, Math.random());
    return out.gain;
  }

  _startAmbience() {
    this.loops = {
      sea: this._loop('lowpass', 520, 0.4, 0.13),
      river: this._loop('bandpass', 1100, 0.6, 0),
      wind: this._loop('bandpass', 380, 2.2, 0.09),
    };
    this.nextAnimal = this.ctx.currentTime + 3;
  }

  /** Décrit l'endroit et le moment (appelé par game.js et title.js). */
  setScene(scene) {
    Object.assign(this.scene, scene);
  }

  _tick() {
    if (!this.running) return;
    const { sea, river, inside, winter, night } = this.scene;
    const t = this.ctx.currentTime;
    const soft = inside ? 0.15 : 1; // dans la maison, tout est étouffé
    this.loops.sea.setTargetAtTime((0.06 + sea * 0.42) * soft, t, 0.6);
    this.loops.river.setTargetAtTime(river * 0.12 * soft, t, 0.6);
    this.loops.wind.setTargetAtTime((winter ? 0.3 : 0.05) * soft, t, 1.5);
    this.music.update(this.scene.mood);

    if (t < this.nextAnimal) return;
    this.nextAnimal = t + (night ? rand(1.2, 3) : rand(4, 11));
    if (inside) return;
    if (night) { if (!winter) this._cricket(); else if (Math.random() < 0.15) this._owl(); }
    else if (sea > 0.6 && Math.random() < 0.4) this._gull();
    else if (!winter || Math.random() < 0.3) this._bird();
  }

  _bird() {
    const base = rand(2000, 3000), n = 2 + Math.floor(rand(0, 4)), v = rand(0.02, 0.06);
    for (let i = 0; i < n; i++) this.tone({ f: base * rand(0.9, 1.15), to: base * rand(1, 1.4), dur: 0.07, vol: v, at: i * rand(0.1, 0.14), bus: 'ambience' });
  }

  _cricket() {
    const f = rand(3900, 4400), v = rand(0.012, 0.03);
    for (let i = 0; i < 3; i++) this.tone({ f, dur: 0.035, vol: v, at: i * 0.06, bus: 'ambience' });
  }

  _gull() {
    const v = rand(0.02, 0.045);
    for (let i = 0; i < 2 + Math.floor(rand(0, 2)); i++) this.tone({ f: 1250, to: 820, dur: 0.22, type: 'triangle', vol: v, at: i * 0.3, bus: 'ambience' });
  }

  _owl() {
    for (const at of [0, 0.45, 0.65]) this.tone({ f: 360, to: 330, dur: at ? 0.14 : 0.3, vol: 0.06, at, bus: 'ambience' });
  }
}

/** Le moteur de son, partagé par tout le jeu. */
export const audio = new AudioEngine();
