// =========================================================
// world.js — ce qui CHANGE sur l'île (contrairement à map.js, qui est fixe)
//  • les objets posés au sol (coquillages, branches, fruits tombés…)
//  • l'état des arbres (combien de fruits, quand ils repoussent)
//  • les plantes du jardin (voir garden.js)
//  • l'apparition régulière de nouveaux objets
//
// Tout ce qui est ici est sauvegardé (et sera partagé en coop à l'étape 3).
// =========================================================

import { FRUIT_REGROW_HOURS, SPAWN_INTERVAL } from './constants.js';
import { TREE_FRUIT, ITEMS } from './items.js';
import { PLANTS } from './garden.js';
import { PHASES, phaseOf } from './project.js';
import { clock } from './clock.js';
import { roomAt, MAX_ROOMS } from './house.js';
import { season } from './seasons.js';

/** Nombre de fruits sur un arbre "plein". */
const FULL_FRUITS = { tree: 3, palm: 2 };

/**
 * Règles d'apparition : combien d'exemplaires on vise sur l'île, et où.
 *  - 'sand'     : sur le sable libre
 *  - 'grass'    : n'importe où dans l'herbe
 *  - 'nearTree' : sur l'herbe juste à côté d'un arbre
 */
const SPAWN_RULES = [
  { id: 'coquillage', target: 7, where: 'sand' },
  { id: 'etoile', target: 2, where: 'sand' },
  { id: 'galet', target: 4, where: 'sand' },
  { id: 'branche', target: 6, where: 'nearTree' },
  // ids = un objet au hasard dans la liste (ici, toutes les sortes de graines)
  { ids: Object.keys(PLANTS).map((p) => 'graine-' + p), target: 3, where: 'grass' },
];

/** Cases autour d'un arbre où un fruit peut tomber, par ordre de préférence. */
const DROP_OFFSETS = [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, 2]];

export class World {
  constructor(map) {
    this.map = map;
    this.items = new Map();  // "x,y" -> id de l'objet
    this.trees = new Map();  // "x,y" -> { fruits, regrowAt }
    this.plants = new Map(); // "x,y" -> état de la plante
    this.project = new Map(); // dons pour le phare : "phase-objet" -> quantité
    this.builders = new Map(); // bâtisseurs : identifiant -> { name, n }
    this.homes = new Map(); // chambres : "h0" -> { uid, name, wall, floor }
    this.shakes = new Map(); // "x,y" -> temps restant d'animation (non sauvegardé)
    this.spawnTimer = SPAWN_INTERVAL;
    // En coop : "tuyau" vers le réseau, pour publier nos changements (voir network.js)
    this.sink = null;

    // Listes des cases candidates pour les apparitions (calculées une fois)
    this.candidates = { sand: [], nearTree: [], grass: [] };
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.isSolid(x, y)) continue;
        const g = map.groundAt(x, y);
        if (g === 'sand') this.candidates.sand.push([x, y]);
        if (g === 'grass') this.candidates.grass.push([x, y]);
        const nearTree = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => map.objectAt(x + dx, y + dy) === 'tree');
        if ((g === 'grass' || g === 'flowers') && nearTree) this.candidates.nearTree.push([x, y]);
      }
    }
    // Un meuble posé devient un obstacle pour tout le monde
    map.extraSolid = (x, y) => {
      const id = this.itemAt(x, y);
      return !!id && !!ITEMS[id] && !!ITEMS[id].solid;
    };
  }

  key(x, y) {
    return `${x},${y}`;
  }

  // ---------------- Objets au sol ----------------

  itemAt(x, y) {
    return this.items.get(this.key(x, y)) || null;
  }

  placeItem(x, y, id) {
    const k = this.key(x, y);
    this.items.set(k, id);
    if (this.sink) this.sink.placeItem(k, id);
  }

  takeItem(x, y) {
    const k = this.key(x, y);
    const id = this.itemAt(x, y);
    this.items.delete(k);
    if (this.sink) this.sink.removeItem(k);
    return id;
  }

  // ---------------- Jardin ----------------

  plantAt(x, y) {
    return this.plants.get(this.key(x, y)) || null;
  }

  /** Plante, met à jour (arrosage) ou retire (state = null) une plante. */
  setPlant(x, y, state) {
    const k = this.key(x, y);
    this.applyRemotePlant(k, state);
    if (this.sink) this.sink.setPlant(k, state);
  }

  /** Peut-on planter ici ? */
  canPlantAt(x, y) {
    return this.map.groundAt(x, y) === 'grass' && this.canDropAt(x, y);
  }

  // ---------------- Objectif commun ----------------

  get projectPhase() {
    return phaseOf(this.project);
  }

  /**
   * Apporte n objets au chantier, sans dépasser max. Renvoie (promesse) la
   * quantité vraiment acceptée : un ami a pu compléter juste avant nous.
   */
  async contribute(k, n, max) {
    if (this.sink) return this.sink.contribute(k, n, max);
    const before = this.project.get(k) || 0;
    const after = Math.min(max, before + n);
    this.project.set(k, after);
    return after - before;
  }

  // ---------------- Chambres ----------------

  /** Chambre d'un joueur : { k: 'h0', i: 0, uid, name, wall, floor } ou null. */
  homeOf(uid) {
    for (const [k, h] of this.homes) if (h.uid === uid) return { ...h, k, i: Number(k.slice(1)) };
    return null;
  }

  /** Trouve (ou réserve) la chambre d'un joueur. Renvoie null s'il n'y a plus de place. */
  async claimHome(uid, name) {
    for (let i = 0; i < MAX_ROOMS && !this.homeOf(uid); i++) {
      const k = 'h' + i;
      if (this.homes.has(k)) continue;
      const home = { uid, name, wall: 'creme', floor: 'parquet' };
      if (!this.sink || await this.sink.claimHome(k, home)) this.homes.set(k, home);
    }
    return this.homeOf(uid);
  }

  /** Change le papier peint, le sol ou le nom d'une chambre. */
  updateHome(k, changes) {
    const home = { ...this.homes.get(k), ...changes };
    this.homes.set(k, home);
    if (this.sink) this.sink.setHome(k, home);
  }

  // ---------------- Changements reçus du réseau (on ne les republie pas) ----------------

  applyRemoteItem(k, id) {
    if (id) this.items.set(k, id);
    else this.items.delete(k);
  }

  applyRemoteTree(k, state) {
    if (state) this.trees.set(k, { fruits: state.fruits || 0, regrowAt: state.regrowAt || 0 });
    else this.trees.delete(k);
  }

  applyRemotePlant(k, state) {
    if (state && PLANTS[state.type]) this.plants.set(k, state);
    else this.plants.delete(k);
  }

  applyRemoteProject(k, n) {
    if (n) this.project.set(k, n);
    else this.project.delete(k);
  }

  /** Charge le monde complet reçu en arrivant sur une île en ligne. */
  applyRemoteWorld(data) {
    this.items = new Map(Object.entries((data && data.items) || {}));
    this.trees = new Map();
    for (const [k, s] of Object.entries((data && data.trees) || {})) this.applyRemoteTree(k, s);
    this.project = new Map(Object.entries((data && data.project) || {}));
    this.builders = new Map(Object.entries((data && data.builders) || {}));
    this.homes = new Map(Object.entries((data && data.homes) || {}));
    this.plants = new Map();
    for (const [k, s] of Object.entries((data && data.plants) || {})) this.applyRemotePlant(k, s);
  }

  /** Peut-on poser un objet ici ? (case praticable et libre) */
  canDropAt(x, y) {
    return !this.map.isSolid(x, y) && !this.itemAt(x, y) && !this.plantAt(x, y)
      && !['dock', 'bridge', 'mat', 'exit'].includes(this.map.groundAt(x, y));
  }

  // ---------------- Arbres ----------------

  /** État d'un arbre ou d'un palmier (les fruits repoussent avec le temps). */
  treeState(x, y) {
    const type = this.map.objectAt(x, y);
    const k = this.key(x, y);
    if (!this.trees.has(k)) this.trees.set(k, { fruits: FULL_FRUITS[type] || 0, regrowAt: 0 });
    const s = this.trees.get(k);
    if (s.fruits === 0 && s.regrowAt && clock.now() >= s.regrowAt) {
      s.fruits = FULL_FRUITS[type] || 0;
      s.regrowAt = 0;
    }
    return s;
  }

  /**
   * Secoue un arbre : ses fruits tombent sur les cases libres autour.
   * isFree(x, y) dit si une case est libre (pas de personnage dessus).
   * Renvoie la liste des objets tombés : [{ x, y, id }].
   */
  shakeTree(x, y, isFree) {
    const type = this.map.objectAt(x, y);
    this.shakes.set(this.key(x, y), 0.5);
    const state = this.treeState(x, y);
    const dropped = [];
    const spots = DROP_OFFSETS
      .map(([dx, dy]) => [x + dx, y + dy])
      .filter(([tx, ty]) => this.canDropAt(tx, ty) && isFree(tx, ty));

    if (state.fruits > 0) {
      const fruit = TREE_FRUIT[type];
      while (state.fruits > 0 && spots.length) {
        const [tx, ty] = spots.shift();
        this.placeItem(tx, ty, fruit);
        dropped.push({ x: tx, y: ty, id: fruit });
        state.fruits--;
      }
      if (state.fruits === 0) state.regrowAt = clock.now() + FRUIT_REGROW_HOURS * 3600 * 1000;
      if (this.sink) this.sink.setTree(this.key(x, y), state);
    } else if (type === 'tree' && spots.length && Math.random() < 0.25) {
      // Arbre sans fruits : parfois, une branche tombe
      const [tx, ty] = spots[0];
      this.placeItem(tx, ty, 'branche');
      dropped.push({ x: tx, y: ty, id: 'branche' });
    }
    return dropped;
  }

  /** Décalage horizontal (en pixels) d'un arbre en train d'être secoué. */
  shakeOffset(x, y, time) {
    const t = this.shakes.get(this.key(x, y));
    return t ? Math.round(Math.sin(time * 45) * 1.4) : 0;
  }

  // ---------------- Apparitions ----------------

  /**
   * Fait apparaître des objets là où il en manque.
   * fill = true : remplit tout d'un coup (nouvelle partie) ;
   * sinon un seul objet par règle, pour que ça reste discret.
   */
  spawnItems(isOccupied, fill = false) {
    const bonus = this.projectPhase >= PHASES.length ? 3 : 0; // phare terminé : plage plus généreuse
    for (const rule of [...SPAWN_RULES, season().find]) {
      const target = rule.target + (rule.where === 'sand' ? bonus : 0);
      const ids = rule.ids || [rule.id];
      let count = 0;
      // (ce qui décore une chambre ne compte pas)
      for (const [k, id] of this.items) if (ids.includes(id) && !roomAt(parseInt(k, 10))) count++;
      let toSpawn = fill ? target - count : Math.min(1, target - count);
      const list = this.candidates[rule.where];
      let tries = 0;
      while (toSpawn > 0 && tries < 60 && list.length) {
        tries++;
        const [x, y] = list[Math.floor(Math.random() * list.length)];
        if (!this.canDropAt(x, y) || isOccupied(x, y)) continue;
        this.placeItem(x, y, ids[Math.floor(Math.random() * ids.length)]);
        toSpawn--;
      }
    }
  }

  /** canSpawn = false : en coop, seul l'hôte fait apparaître des objets. */
  update(dt, isOccupied, canSpawn = true) {
    for (const [k, t] of this.shakes) {
      if (t - dt <= 0) this.shakes.delete(k);
      else this.shakes.set(k, t - dt);
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_INTERVAL;
      if (canSpawn) this.spawnItems(isOccupied);
    }
  }

  // ---------------- Sauvegarde ----------------

  serialize() {
    return {
      items: [...this.items.entries()],
      trees: [...this.trees.entries()],
      plants: [...this.plants.entries()],
      project: [...this.project.entries()],
      builders: [...this.builders.entries()],
      homes: [...this.homes.entries()],
    };
  }

  load(data) {
    if (!data) return;
    this.items = new Map();
    this.project = new Map(data.project || []);
    this.builders = new Map(data.builders || []);
    this.homes = new Map(data.homes || []);
    const misplaced = [];
    for (const [k, id] of data.items || []) {
      const [x, y] = k.split(',').map(Number);
      if (!ITEMS[id]) continue;
      if (this.map.isSolid(x, y)) misplaced.push([x, y, id]);
      else this.items.set(k, id);
    }
    this.trees = new Map(data.trees || []);
    this.plants = new Map();
    for (const [k, s] of data.plants || []) this.applyRemotePlant(k, s);
    // La carte a changé (nouveau bâtiment…) : on pousse les objets sur la case libre la plus proche
    for (const [x, y, id] of misplaced) {
      for (let r = 1; r < 8; r++) {
        const spot = this._ring(x, y, r).find(([a, b]) => this.canDropAt(a, b));
        if (spot) { this.items.set(this.key(...spot), id); break; }
      }
    }
  }

  /** Cases du carré de rayon r autour de (x, y). */
  _ring(x, y, r) {
    const out = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) out.push([x + dx, y + dy]);
    return out;
  }
}
