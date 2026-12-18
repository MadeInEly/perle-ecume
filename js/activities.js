// =========================================================
// activities.js — les activités qui "occupent" le joueur :
//   • Fishing  : la pêche
//   • NetSwing : le coup de filet
//   • Ricochet : les ricochets
//   • Gesture  : petits gestes (arroser, bricoler)
//
// Elles ont toutes la même forme, et game.js n'en lance qu'une à la fois :
//   update(dt, input) → fait avancer l'activité
//   done              → vrai quand elle est finie
//   act               → nom envoyé aux amis ('peche', 'filet', 'arrosage', 'atelier', 'pelle' ou null)
//   draw(ctx, cam)    → dessin propre à l'activité
// =========================================================

import { TILE, DIRS } from './constants.js';
import { FISH, pickSpecies } from './creatures.js';
import { audio } from './audio.js';

/** Ligne de pixels nets (ctx.stroke ferait des traits flous). */
function pixelLine(ctx, x0, y0, x1, y1, color) {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
  }
}

/** Rond dans l'eau qui s'élargit (t de 0 à 1). */
function ripple(ctx, x, y, t) {
  const r = Math.round(2 + t * 6);
  ctx.fillStyle = `rgba(255, 255, 255, ${0.8 * (1 - t)})`;
  ctx.fillRect(Math.round(x) - r, Math.round(y), 2, 1);
  ctx.fillRect(Math.round(x) + r - 1, Math.round(y), 2, 1);
  ctx.fillRect(Math.round(x) - r + 2, Math.round(y) - 2, r * 2 - 4, 1);
  ctx.fillRect(Math.round(x) - r + 2, Math.round(y) + 2, r * 2 - 4, 1);
}

// ---------------------------------------------------------
// Dessins partagés (ils servent aussi pour les amis en coop)
// ---------------------------------------------------------

/** Case où tombe le bouchon : 2 cases devant si c'est de l'eau, sinon 1. */
export function bobberTile(map, x, y, dir) {
  const d = DIRS[dir];
  const far = { x: x + d.x * 2, y: y + d.y * 2 };
  return map.inBounds(far.x, far.y) && map.groundAt(far.x, far.y) === 'water' ? far : { x: x + d.x, y: y + d.y };
}

const ROD_TIP = { right: [20, -5], left: [-5, -5], up: [13, -13], down: [13, 1] };
const ROD_HAND = { right: [11, 8], left: [4, 8], up: [12, 7], down: [12, 9] };

/** Canne, ligne et bouchon. dip = enfoncement du bouchon ; fly = 0→1 pendant le lancer. */
export function drawFishing(ctx, cam, body, map, time, { dip = 0, fly = 1 } = {}) {
  const bx = Math.round(body.px - cam.x), by = Math.round(body.py - cam.y);
  const [hx, hy] = ROD_HAND[body.dir], [tx, ty] = ROD_TIP[body.dir];
  pixelLine(ctx, bx + hx, by + hy, bx + tx, by + ty, '#8a5a3a');
  const t = bobberTile(map, body.x, body.y, body.dir);
  const endX = t.x * TILE + 8 - cam.x, endY = t.y * TILE + 8 - cam.y;
  const x = Math.round(bx + tx + (endX - bx - tx) * fly);
  const arc = Math.sin(fly * Math.PI) * 14;
  const bob = fly >= 1 ? Math.round(Math.sin(time * 2.5)) * 0.5 : 0;
  const y = Math.round(by + ty + (endY - by - ty) * fly - arc + bob + dip);
  pixelLine(ctx, bx + tx, by + ty, x, y - 3, 'rgba(255, 255, 255, 0.8)');
  if (fly < 1 || dip < 3) {
    ctx.fillStyle = '#e4574f';
    ctx.fillRect(x - 1, y - 3, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, y - 1, 3, dip > 0 ? 1 : 2);
  }
  if (fly >= 1) ripple(ctx, x, endY + 1, (time * (dip > 0 ? 2.5 : 0.5)) % 1);
}

/** Filet à papillons. p = 0→1 (mouvement du coup de filet). */
export function drawNet(ctx, cam, body, p = 1) {
  const d = DIRS[body.dir];
  const x0 = Math.round(body.px - cam.x) + 8, y0 = Math.round(body.py - cam.y) + 8;
  const lift = Math.round((1 - p) * 14);
  const x1 = x0 + d.x * 14, y1 = y0 + d.y * 12 - lift;
  pixelLine(ctx, x0, y0, x1, y1, '#8a5a3a');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillRect(x1 - 3, y1 - 2, 7, 6);
  ctx.fillStyle = '#6bb8b0';
  ctx.fillRect(x1 - 3, y1 - 3, 7, 1);
  ctx.fillRect(x1 - 4, y1 - 2, 1, 5);
  ctx.fillRect(x1 + 4, y1 - 2, 1, 5);
}

/** Arrosoir penché vers la case devant, avec ses gouttes. */
export function drawWatering(ctx, cam, body, time) {
  const d = DIRS[body.dir];
  const x = Math.round(body.px - cam.x) + 5 + d.x * 9, y = Math.round(body.py - cam.y) + 3 + d.y * 7;
  const side = body.dir === 'left' ? -1 : 1;
  ctx.fillStyle = '#3b2f3f';
  ctx.fillRect(x - 1, y - 1, 8, 7);
  ctx.fillStyle = '#6bb8b0';
  ctx.fillRect(x, y, 6, 5);
  ctx.fillStyle = '#9fdcd4';
  ctx.fillRect(x + 1, y + 1, 2, 1);
  const sx = side > 0 ? x + 7 : x - 4;
  ctx.fillStyle = '#3b2f3f';
  ctx.fillRect(sx, y + 1, 3, 2);
  ctx.fillStyle = '#bfe8ff';
  for (let i = 0; i < 4; i++) {
    const t = (time * 3 + i * 0.25) % 1;
    ctx.fillRect(sx + (i % 3) + Math.round(side * t * 2), y + 4 + Math.round(t * 8), 1, 2);
  }
}

/** Petites étoiles de bricolage au-dessus de l'établi. */
export function drawCrafting(ctx, cam, body, time) {
  const d = DIRS[body.dir];
  const x = Math.round(body.px - cam.x) + 8 + d.x * 16, y = Math.round(body.py - cam.y) + 4 + d.y * 14;
  for (let i = 0; i < 5; i++) {
    const t = (time * 2.2 + i * 0.2) % 1;
    const a = i * 1.26;
    ctx.fillStyle = i % 2 ? '#ffe08a' : '#ffffff';
    ctx.fillRect(Math.round(x + Math.cos(a) * t * 11), Math.round(y - 4 - Math.abs(Math.sin(a)) * t * 11), 2, 2);
  }
}

/** Coup de pelle dans la case devant. */
export function drawDigging(ctx, cam, body, time) {
  const d = DIRS[body.dir];
  const push = Math.round(Math.abs(Math.sin(time * 7)) * 4);
  const x = Math.round(body.px - cam.x) + 8 + d.x * 14, y = Math.round(body.py - cam.y) + 11 + d.y * 13;
  ctx.fillStyle = '#8a6a48';
  ctx.fillRect(x - 5, y + 1, 11, 3);
  pixelLine(ctx, x, y - 12 + push, x, y - 2 + push, '#8a5a3a');
  ctx.fillStyle = '#3b2f3f';
  ctx.fillRect(x - 3, y - 14 + push, 7, 2);
  ctx.fillStyle = '#b9bccb';
  ctx.fillRect(x - 2, y - 3 + push, 5, 5);
  ctx.fillStyle = '#a98459';
  for (let i = 0; i < 4; i++) {
    const t = (time * 2 + i * 0.25) % 1;
    ctx.fillRect(Math.round(x + (i - 1.5) * t * 7), Math.round(y - Math.sin(t * Math.PI) * 9), 2, 2);
  }
}

// ---------------------------------------------------------
// 💧🔨 Un geste simple : une animation, puis onDone()
// ---------------------------------------------------------
/** Son de chaque geste, et toutes les combien de secondes il se répète. */
const GESTURE_SOUNDS = { arrosage: ['eau', 9], atelier: ['marteau', 0.3], pelle: ['pelle', 0.45] };

export class Gesture {
  constructor(player, act, duration, drawer, onDone) {
    Object.assign(this, { player, act, duration, drawer, onDone, t: 0, done: false });
  }

  update(dt) {
    const [sound, every] = GESTURE_SOUNDS[this.act] || [];
    if (sound && Math.floor(this.t / every) !== Math.floor((this.t - dt) / every)) audio.sfx(sound);
    this.t += dt;
    if (this.t < this.duration) return;
    this.done = true;
    this.onDone();
  }

  draw(ctx, cam) {
    this.drawer(ctx, cam, this.player, this.t);
  }
}

// ---------------------------------------------------------
// 🎣 La pêche
// Le bouchon tremble parfois pour de faux : il faut attendre qu'il
// PLONGE (un « ! » s'affiche) puis appuyer vite.
// ---------------------------------------------------------
export class Fishing {
  /** callbacks = { onBite(), onEnd(result) } ; result = { fish, size } ou { fail: texte } */
  constructor(player, map, callbacks) {
    this.player = player;
    this.map = map;
    this.cb = callbacks;
    this.act = 'peche';
    this.done = false;
    this.state = 'cast';
    audio.sfx('lancer');
    this.t = 0;
    this.time = 0;
    this.dip = 0;
    const b = bobberTile(map, player.x, player.y, player.dir);
    this.where = map.isRiver(b.x, b.y) ? 'riviere' : 'mer';
  }

  _wait() {
    this.state = 'wait';
    this.t = 1.5 + Math.random() * 3.5;
    this.dip = 0;
  }

  _end(result) {
    this.done = true;
    audio.sfx(result.fish ? 'plouf' : result.fail ? 'rate' : 'retour');
    this.cb.onEnd(result);
  }

  update(dt, input) {
    this.time += dt;
    this.t -= dt;
    const press = input.consume('action');
    const leave = input.consume('cancel') || input.consume('menu')
      || ['up', 'down', 'left', 'right'].some((d) => input.consume(d));

    if (this.state === 'cast') {
      this.castT = Math.min(1, (this.castT || 0) + dt / 0.45);
      if (this.castT < 1) return;
      this.nibbles = Math.floor(Math.random() * 3); // 0 à 2 fausses touches
      this._wait();
      return;
    }
    if (this.state === 'bite') {
      if (press) {
        const def = FISH[this.fish];
        // Petites tailles fréquentes, grosses prises rares
        const size = def.size ? Math.round(def.size[0] + (def.size[1] - def.size[0]) * Math.pow(Math.random(), 1.6)) : 0;
        this._end({ fish: this.fish, size });
      } else if (this.t <= 0) {
        this._end({ fail: 'Trop tard… il est parti avec l’appât !' });
      }
      return;
    }
    if (leave) return this._end({ cancel: true });
    if (press) {
      return this._end({ fail: this.state === 'nibble' ? 'Trop tôt ! Il ne faisait que goûter…' : 'Tu ramènes la ligne. Rien du tout !' });
    }
    if (this.t > 0) return;

    if (this.state === 'wait' && this.nibbles > 0) {
      this.nibbles--;
      this.state = 'nibble';
      audio.sfx('touche');
      this.t = 0.3;
      this.dip = 1;
    } else if (this.state === 'nibble') {
      this._wait();
      this.t *= 0.6;
    } else {
      this.fish = pickSpecies(FISH, (d) => !d.where || d.where === this.where);
      this.state = 'bite';
      audio.sfx('mord');
      this.t = FISH[this.fish].window;
      this.dip = 4;
      this.cb.onBite();
    }
  }

  draw(ctx, cam) {
    drawFishing(ctx, cam, this.player, this.map, this.time, { dip: this.dip, fly: this.state === 'cast' ? this.castT || 0 : 1 });
  }
}

// ---------------------------------------------------------
// 🦋 Le coup de filet : l'insecte a un court instant pour changer de case
// ---------------------------------------------------------
export class NetSwing {
  /** onHit() est appelé quand le filet touche le sol. */
  constructor(player, onHit) {
    this.player = player;
    this.onHit = onHit;
    this.act = 'filet';
    audio.sfx('filet');
    this.t = 0;
    this.done = false;
  }

  update(dt) {
    const before = this.t;
    this.t += dt;
    if (before < 0.22 && this.t >= 0.22) this.onHit();
    if (this.t >= 0.45) this.done = true;
  }

  draw(ctx, cam) {
    drawNet(ctx, cam, this.player, Math.min(1, this.t / 0.22));
  }
}

// ---------------------------------------------------------
// 🪨 Les ricochets : appuyer quand le curseur est dans la zone verte.
// À chaque rebond, le curseur accélère et la zone rétrécit.
// ---------------------------------------------------------

/** Nombre de cases d'eau libre devant le joueur. */
export function waterAhead(map, x, y, dir) {
  const d = DIRS[dir];
  let n = 0;
  while (n < 8 && map.inBounds(x + d.x * (n + 1), y + d.y * (n + 1)) && map.groundAt(x + d.x * (n + 1), y + d.y * (n + 1)) === 'water') n++;
  return n;
}

export const MIN_WATER = 4;
const HOP_TIME = 0.35;

export class Ricochet {
  /** onEnd(nombre de rebonds) ; ui sert à afficher la jauge. */
  constructor(player, map, ui, onEnd) {
    this.player = player;
    this.ui = ui;
    this.onEnd = onEnd;
    this.act = null;
    this.done = false;
    this.hops = 0;
    this.length = waterAhead(map, player.x, player.y, player.dir) * TILE - 6;
    this.pos = 8;       // distance parcourue par le galet, en pixels
    this.ripples = [];
    this.state = 'aim';
    this._newRound();
  }

  _newRound() {
    this.state = 'aim';
    this.t = 0;
    this.width = Math.max(0.1, 0.34 - this.hops * 0.025);
    this.start = Math.random() * (1 - this.width);
    this.speed = 0.9 + this.hops * 0.13; // traversées de la jauge par seconde
  }

  get cursor() {
    const p = (this.t * this.speed) % 2;
    return p < 1 ? p : 2 - p; // va-et-vient
  }

  update(dt, input) {
    this.t += dt;
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 0.8);

    if (this.state === 'aim') {
      const c = this.cursor;
      const pressed = input.consume('action');
      if (pressed || this.t * this.speed > 4) {
        const ok = pressed && c >= this.start && c <= this.start + this.width;
        this.state = ok ? 'hop' : 'sink';
        this.t = 0;
        this.from = this.pos;
        // Chaque rebond couvre une partie de l'eau restante : on ne sort jamais de l'écran
        this.to = this.pos + (this.length - this.pos) * (this.hops === 0 ? 0.28 : 0.17);
      }
      this.ui.showGauge(c, this.start, this.width, this.hops ? `${this.hops} rebond${this.hops > 1 ? 's' : ''}` : 'Vise la zone verte !');
      return;
    }
    const p = Math.min(1, this.t / HOP_TIME);
    this.pos = this.from + (this.to - this.from) * p;
    if (this.state === 'end') {
      if (this.t > 0.6) {
        this.done = true;
        this.ui.hideGauge();
        this.onEnd(this.hops);
      }
      return;
    }
    if (p < 1) return;
    this.ripples.push({ ...this._point(), t: 0 });
    if (this.state === 'hop') {
      this.hops++;
      audio.sfx('rebond', this.hops);
      this._newRound();
    } else {
      this.state = 'end';
      audio.sfx('plouf');
      this.t = 0;
      this.from = this.to;
    }
  }

  _point() {
    const d = DIRS[this.player.dir];
    return { x: this.player.px + 8 + d.x * this.pos, y: this.player.py + 10 + d.y * this.pos };
  }

  draw(ctx, cam) {
    for (const r of this.ripples) ripple(ctx, r.x - cam.x, r.y - cam.y, r.t / 0.8);
    if (this.state === 'end') return; // plouf, il a coulé
    const { x, y } = this._point();
    const arc = this.state === 'aim' ? (this.hops ? 3 + Math.sin(this.t * 8) : 4) : Math.sin(Math.min(1, this.t / HOP_TIME) * Math.PI) * 8;
    ctx.fillStyle = '#3b2f3f';
    ctx.fillRect(Math.round(x - cam.x) - 2, Math.round(y - cam.y - arc) - 1, 5, 3);
    ctx.fillStyle = '#b9bccb';
    ctx.fillRect(Math.round(x - cam.x) - 1, Math.round(y - cam.y - arc) - 1, 3, 2);
  }
}
