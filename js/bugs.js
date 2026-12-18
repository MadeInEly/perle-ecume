// =========================================================
// bugs.js — les insectes qui se promènent sur l'île
//
//  • Ils apparaissent selon l'heure, le mois et l'endroit.
//  • Ils changent de case de temps en temps.
//  • Ils s'enfuient si quelqu'un COURT près d'eux : il faut marcher !
//
// En coop, l'hôte les fait apparaître et bouger, et tout le monde voit
// les mêmes. Le premier qui donne un coup de filet l'attrape.
// =========================================================

import { TILE } from './constants.js';
import { BUGS, isActive, pickSpecies, buildBugSprites } from './creatures.js';

const MAX_BUGS = 6;
const SPAWN_EVERY = 9;   // secondes entre deux apparitions
const SCARE_DISTANCE = 3; // en cases

export class Bugs {
  constructor(map) {
    this.map = map;
    this.list = new Map(); // id -> { id, type, x, y, px, py, timer, phase }
    this.leaving = [];     // insectes en train de s'envoler (animation)
    this.spawnTimer = SPAWN_EVERY;
    this.sink = null;      // réseau (coop), voir Network.bugSink()
    this.sprites = buildBugSprites();
    this.places = this._findPlaces();
  }

  /** Liste des cases possibles pour chaque type d'endroit. */
  _findPlaces() {
    const { map } = this;
    const places = { fleurs: [], herbe: [], eau: [], arbre: [] };
    const near = (x, y, r, test) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (test(x + dx, y + dy)) return true;
      return false;
    };
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const g = map.groundAt(x, y);
        if (map.isSolid(x, y) || g === 'dock' || g === 'bridge') continue;
        const green = g === 'grass' || g === 'flowers';
        if (green) places.herbe.push([x, y]);
        if (green && near(x, y, 2, (a, b) => map.groundAt(a, b) === 'flowers')) places.fleurs.push([x, y]);
        if (green && near(x, y, 1, (a, b) => map.objectAt(a, b) === 'tree')) places.arbre.push([x, y]);
        if (near(x, y, 1, (a, b) => map.groundAt(a, b) === 'water')) places.eau.push([x, y]);
      }
    }
    return places;
  }

  at(x, y) {
    for (const b of this.list.values()) if (b.x === x && b.y === y) return b;
    return null;
  }

  /** Ajoute, déplace ou retire un insecte (chez nous ou reçu du réseau). */
  apply(id, state) {
    const b = this.list.get(id);
    if (!state) {
      if (b) {
        this.list.delete(id);
        this.leaving.push({ ...b, t: 0, side: Math.random() < 0.5 ? -1 : 1 });
      }
    } else if (b) {
      b.x = state.x;
      b.y = state.y;
    } else if (BUGS[state.type]) {
      this.list.set(id, {
        id, type: state.type, x: state.x, y: state.y, px: state.x * TILE, py: state.y * TILE,
        timer: 2 + Math.random() * 4, phase: Math.random() * 6,
      });
    }
  }

  _publish(id, state) {
    this.apply(id, state);
    if (!this.sink) return;
    if (state) this.sink.set(id, state);
    else this.sink.remove(id);
  }

  /** Fait apparaître un insecte de saison à un endroit libre. */
  spawn(isOccupied) {
    const type = pickSpecies(BUGS, () => true);
    if (!type) return;
    const spots = this.places[BUGS[type].place];
    for (let i = 0; i < 20; i++) {
      const [x, y] = spots[Math.floor(Math.random() * spots.length)];
      if (isOccupied(x, y) || this.at(x, y)) continue;
      this._publish('b' + Math.random().toString(36).slice(2, 9), { type, x, y });
      return;
    }
  }

  /** Remplit l'île au chargement. */
  fill(isOccupied, n = 4) {
    while (this.list.size < n) {
      const before = this.list.size;
      this.spawn(isOccupied);
      if (this.list.size === before) return;
    }
  }

  /** Quelqu'un court en (x, y) : les insectes proches s'enfuient. */
  scare(x, y) {
    for (const b of [...this.list.values()]) {
      if (Math.hypot(b.x - x, b.y - y) < SCARE_DISTANCE) this._publish(b.id, null);
    }
  }

  /** Essaie d'attraper un insecte. Renvoie une promesse : true si c'est bien nous qui l'avons. */
  async catch(id) {
    if (!this.list.has(id)) return false;
    this.list.delete(id); // pas d'animation de fuite : il est dans le filet
    return this.sink ? this.sink.take(id) : true;
  }

  /** inCharge = vrai en solo ou si on est l'hôte : c'est nous qui les faisons vivre. */
  update(dt, isOccupied, inCharge) {
    for (const b of this.list.values()) {
      const k = Math.min(1, dt * 3);
      b.px += (b.x * TILE - b.px) * k;
      b.py += (b.y * TILE - b.py) * k;
    }
    for (const b of this.leaving) b.t += dt;
    this.leaving = this.leaving.filter((b) => b.t < 1);
    if (!inCharge) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_EVERY;
      if (this.list.size < MAX_BUGS) this.spawn(isOccupied);
    }
    for (const b of [...this.list.values()]) {
      b.timer -= dt;
      if (b.timer > 0) continue;
      b.timer = 2.5 + Math.random() * 4;
      const def = BUGS[b.type];
      if (!isActive(def)) { this._publish(b.id, null); continue; } // ce n'est plus son heure
      const next = this.places[def.place].filter(([x, y]) =>
        Math.abs(x - b.x) <= 2 && Math.abs(y - b.y) <= 2 && !this.at(x, y) && !isOccupied(x, y));
      if (next.length) {
        const [x, y] = next[Math.floor(Math.random() * next.length)];
        this._publish(b.id, { type: b.type, x, y });
      }
    }
  }

  // ---------------- Dessin ----------------

  _draw(ctx, cam, b, time, lift = 0, shift = 0) {
    const def = BUGS[b.type];
    const flap = Math.floor(time * (def.flies ? 7 : 2) + b.phase) % 2;
    const height = (def.flies ? 5 + Math.sin(time * 3 + b.phase) * 2 : 0) + lift;
    const x = Math.round(b.px - cam.x + 4.5 + shift), y = Math.round(b.py - cam.y + 7 - height);
    ctx.drawImage(this.sprites[b.type][flap], x, y);
  }

  /** Éléments à trier avec les personnages (voir renderer.js). */
  drawables(time) {
    return [
      ...[...this.list.values()].map((b) => ({ y: b.py + TILE - 2, draw: (ctx, cam) => this._draw(ctx, cam, b, time) })),
      ...this.leaving.map((b) => ({
        y: b.py + TILE * 4,
        draw: (ctx, cam) => {
          ctx.globalAlpha = 1 - b.t;
          this._draw(ctx, cam, b, time * 2, b.t * 40, b.side * b.t * 24);
          ctx.globalAlpha = 1;
        },
      })),
    ];
  }

  /** Halo des lucioles, dessiné APRÈS l'obscurité de la nuit. */
  drawGlow(ctx, cam, time) {
    for (const b of this.list.values()) {
      if (!BUGS[b.type].glow) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.5 + b.phase);
      const x = Math.round(b.px - cam.x + 8), y = Math.round(b.py - cam.y + 7 - Math.sin(time * 3 + b.phase) * 2);
      ctx.fillStyle = `rgba(244, 243, 107, ${0.12 + 0.16 * pulse})`;
      ctx.fillRect(x - 5, y - 3, 11, 7);
      ctx.fillRect(x - 3, y - 5, 7, 11);
      ctx.fillStyle = `rgba(255, 255, 190, ${0.5 + 0.5 * pulse})`;
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }
}
