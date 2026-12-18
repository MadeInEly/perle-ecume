// =========================================================
// crabrace.js — la course de crabes (règles, jauge et dessin)
//
// Ton crabe avance tout seul, doucement. Appuie quand le curseur est
// dans la zone verte pour l'encourager ; à côté, il trébuche.
// Les couloirs sans joueur sont tenus par des crabes du coin.
//
// En coop, chacun chronomètre SON crabe et envoie sa position : le
// classement se fait au temps, donc une connexion lente ne pénalise pas.
// =========================================================

import { drawArt } from './creatures.js';
import { seededRandom } from './sprites.js';
import { hash } from './quests.js';
import { audio } from './audio.js';

export const CRABS = [
  { name: 'Pinceau', color: '#e4674f', dark: '#b84a3a' },
  { name: 'Biscotte', color: '#f0b04e', dark: '#c98836' },
  { name: 'Tourbillon', color: '#6fa8dc', dark: '#4f83b5' },
  { name: 'Moussaillon', color: '#8cc47a', dark: '#689c58' },
];

// Réglages : vitesse en % de la piste par seconde
const BASE = 3.4;       // vitesse sans encouragement
const CHEER = 2.1;      // gain quand on vise juste
const MAX_BOOST = 4.2;
const DECAY = 1.8;      // perte du gain, par seconde
const ZONE = 0.28;      // largeur de la zone verte
const AI_TIME = [18, 25]; // temps des crabes du coin, en secondes
const TIMEOUT = 45;     // on n'attend pas les amis plus longtemps
const ABANDON = 999;

const ART = ['.a......a.', 'aa.e..e.aa', 'a..a..a..a', '.aaaaaaaa.', '..aaaaaa..', '.bbbbbbbb.'];

/** Un crabe de 10×8 ; step alterne les pattes. */
export function drawCrab(ctx, x, y, crab, step) {
  const legs = step ? ['b.b....b.b', '..........'] : ['.b.b..b.b.', '..........'];
  drawArt(ctx, [...ART, ...legs], { a: crab.color, b: crab.dark, e: '#3b2f3f' }, x, y);
}

export class CrabRace {
  /**
   * @param o.ui        pour la jauge et la fenêtre de course
   * @param o.id        identifiant de la course (mêmes adversaires pour tous)
   * @param o.mine      numéro de notre crabe
   * @param o.lanes     fonction → tableau de 4 { name, pos, time } ou null (crabe du coin)
   * @param o.onSync    (pos, time) à envoyer aux amis
   * @param o.onEnd     (classement) ; classement = [{ lane, name, time, me }]
   */
  constructor(o) {
    Object.assign(this, o);
    this.act = null;
    this.done = false;
    this.t = -3;          // compte à rebours
    this.total = 0;
    this.syncTimer = 0;
    this.boost = 0;
    this.stumble = 0;
    this.time = null;     // notre temps d'arrivée
    this.shown = [0, 0, 0, 0];
    this.gaugeT = 0;
    this._moveZone();
    const rnd = seededRandom(hash('crabes' + o.id));
    this.ai = CRABS.map(() => ({ time: AI_TIME[0] + rnd() * (AI_TIME[1] - AI_TIME[0]), wave: rnd() * 6 }));
    this.ui.openRace(CRABS.map((c, i) => ({ color: c.color, text: this._name(i), me: i === this.mine })));
  }

  _name(i) {
    const lane = this.lanes()[i];
    return lane ? `${CRABS[i].name} (${lane.name})` : CRABS[i].name;
  }

  _moveZone() {
    this.start = Math.random() * (1 - ZONE);
  }

  update(dt, input) {
    const before = this.t;
    this.t += dt;
    if (before < 0 && Math.floor(before) !== Math.floor(this.t)) audio.sfx(this.t >= 0 ? 'depart' : 'bip');
    this.total += dt;
    const press = input.consume('action');
    const lanes = this.lanes();

    if (input.consume('menu') && this.time === null) this.time = ABANDON;

    if (this.t >= 0 && this.time === null) {
      this.gaugeT += dt;
      const p = (this.gaugeT * 1.05) % 2, cursor = p < 1 ? p : 2 - p;
      if (press) {
        if (cursor >= this.start && cursor <= this.start + ZONE) {
          this.boost = Math.min(MAX_BOOST, this.boost + CHEER);
          this.cheer = 0.5;
          audio.sfx('hop');
        } else {
          this.stumble = 0.6;
          audio.sfx('oups');
          this.boost *= 0.5;
        }
        this._moveZone();
      }
      this.boost = Math.max(0, this.boost - DECAY * dt);
      this.stumble = Math.max(0, this.stumble - dt);
      this.cheer = Math.max(0, (this.cheer || 0) - dt);
      this.shown[this.mine] += (BASE + this.boost) * (this.stumble > 0 ? 0.35 : 1) * dt;
      if (this.shown[this.mine] >= 100) {
        this.shown[this.mine] = 100;
        this.time = this.t;
      }
      this.ui.showGauge(cursor, this.start, ZONE, this.stumble > 0 ? 'Oups, il trébuche !' : this.cheer > 0 ? 'Allez, allez !' : 'Encourage-le dans le vert !');
    } else {
      this.ui.hideGauge();
    }

    // Les autres
    for (let i = 0; i < 4; i++) {
      if (i === this.mine) continue;
      if (lanes[i]) {
        const target = lanes[i].time ? 100 : lanes[i].pos || 0;
        this.shown[i] += (target - this.shown[i]) * Math.min(1, dt * 3);
      } else if (this.t > 0) {
        const k = Math.min(1, this.t / this.ai[i].time);
        this.shown[i] = Math.max(this.shown[i], 100 * k + Math.sin(this.t * 1.4 + this.ai[i].wave) * 5 * k * (1 - k) * 2);
      }
    }

    this.syncTimer -= dt;
    if (this.syncTimer <= 0 || (this.time !== null && !this.sentEnd)) {
      this.syncTimer = 0.4;
      if (!this.sentEnd) this.onSync(Math.round(this.shown[this.mine] * 10) / 10, this.time);
      if (this.time !== null) this.sentEnd = true;
    }

    const title = this.t < 0 ? `Départ dans ${Math.ceil(-this.t)}…` : this.time === null ? 'Course de crabes' : 'On attend les autres…';
    this.ui.drawRace(title, (ctx, w, h) => this._drawTrack(ctx, w, h));

    if (this.time === null) return;
    this.after = (this.after || 0) + dt;
    const waiting = lanes.some((l, i) => l && i !== this.mine && !l.time);
    if (this.after > 1 && (!waiting || this.total > TIMEOUT)) this._finish(lanes);
  }

  _finish(lanes) {
    this.done = true;
    this.ui.closeRace();
    this.ui.hideGauge();
    const ranking = CRABS.map((c, i) => ({
      lane: i,
      me: i === this.mine,
      name: this._name(i),
      time: i === this.mine ? this.time : lanes[i] ? lanes[i].time || ABANDON : this.ai[i].time,
    })).sort((a, b) => a.time - b.time);
    this.onEnd(ranking);
  }

  _drawTrack(ctx, w, h) {
    ctx.fillStyle = '#f3e2ae';
    ctx.fillRect(0, 0, w, h);
    const laneH = h / 4;
    for (let i = 0; i < 4; i++) {
      const y = Math.round(i * laneH);
      if (i === this.mine) {
        ctx.fillStyle = '#fbf0cc';
        ctx.fillRect(0, y, w, laneH);
      }
      ctx.fillStyle = '#e0c98a';
      for (let x = i * 5; x < w; x += 17) ctx.fillRect(x, y + 4 + ((x * 7) % 10), 1, 1);
      if (i) ctx.fillRect(0, y, w, 1);
    }
    // Ligne d'arrivée en damier
    for (let y = 0; y < h; y += 3) {
      for (let k = 0; k < 2; k++) {
        ctx.fillStyle = (y / 3 + k) % 2 ? '#3b2f3f' : '#ffffff';
        ctx.fillRect(w - 18 + k * 3, y, 3, 3);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = Math.round(4 + (this.shown[i] / 100) * (w - 24));
      const moving = this.t > 0 && this.shown[i] < 100;
      const step = moving && Math.floor(this.t * 9 + i) % 2;
      const wobble = i === this.mine && this.stumble > 0 ? Math.round(Math.sin(this.t * 40)) : 0;
      const y = Math.round(i * laneH + (laneH - 8) / 2) + wobble;
      ctx.fillStyle = 'rgba(40, 30, 60, 0.2)';
      ctx.fillRect(x + 1, y + 7, 8, 1);
      drawCrab(ctx, x, y, CRABS[i], step);
      if (i === this.mine && this.cheer > 0) {
        ctx.fillStyle = '#e4574f'; // petit cœur
        ctx.fillRect(x + 11, y - 2, 2, 2);
        ctx.fillRect(x + 14, y - 2, 2, 2);
        ctx.fillRect(x + 11, y, 5, 1);
        ctx.fillRect(x + 12, y + 1, 3, 1);
        ctx.fillRect(x + 13, y + 2, 1, 1);
      }
    }
  }

  draw() { /* rien sur l'île : tout est dans la fenêtre de course */ }
}
