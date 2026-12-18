// =========================================================
// map.js — la carte de l'île, ses bâtiments et les collisions
//
// La carte est écrite en "ASCII art" : un caractère = une case.
// Tu peux la modifier directement ! Légende :
//
//   ~  eau            ,  sable          .  herbe
//   :  chemin         f  fleurs         =  ponton (au-dessus de l'eau)
//   b  pont           T  arbre          P  palmier (sur le sable)
//   R  rocher         E  établi (l'atelier)
//   C  panneau du concours de pêche        K  panneau de la course de crabes
//
// Les lignes trop courtes sont complétées avec de l'eau.
// Les bâtiments sont listés à part (BUILDINGS) avec leur position.
// =========================================================

import { roomAt, roomGround } from './house.js';

const RAW_MAP = [
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // 0
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // 1
  '~~~~,,,,,,,,,,,,,,,~~,,,,,,,,,,,,,,~~~~~', // 2
  '~~~,,P,,,,,,,,,,,,,~~,,,,,,P,,,,,,,,~~~~', // 3
  '~~,,,..............~~..............,,~~~', // 4
  '~~,,..T....T...f...~~..T....T......,,~~~', // 5
  '~,,...T.......f.R..~~..........T...,,~~~', // 6
  '~,,......::::::....~~....f..........,,~~', // 7
  '~,P......:....:::::bb::::::::.....T..,,~', // 8
  '~,,......:.........~~.......:.........,~', // 9
  '~,,......:....T....~~.......:....T...,,~', // 10
  '~,,..T.E.:.........~~.......:.........,~', // 11
  '~,,......:.........~~.......:.........,~', // 12
  '~,,......:....f....~~.......:......T..,~', // 13
  '~,P......::::::::::bb::::::::.........,~', // 14
  '~,,.......T.......,~~..T....:.........,~', // 15
  '~~,,...............~~.......:........,,~', // 16
  '~~,,..f....T.......~~.....T.:......R,,~~', // 17
  '~~~,,..............~~.......:......,,~~~', // 18
  '~~~,,,.............~~,......:.....,,~~~~', // 19
  '~~~~,,,,,,K,,,,,,,,~~,,,,,,,:,C,,,,~~~~~', // 20
  '~~~~~,,P,,,,,,,,,,,~~,,,,,,,=,,,,,~~~~~~', // 21
  '~~~~~~,,,,,,,,,,,~~~~~~~~~~~=~~~~~~~~~~~', // 22
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~', // 23
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~', // 24
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~=====~~~~~~~~', // 25
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // 26
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // 27
];

/** Ce que représente chaque caractère : type de sol + objet éventuel. */
const LEGEND = {
  '~': { ground: 'water' },
  ',': { ground: 'sand' },
  '.': { ground: 'grass' },
  ':': { ground: 'path' },
  'f': { ground: 'flowers' },
  '=': { ground: 'dock' },
  'b': { ground: 'bridge' },
  'T': { ground: 'grass', object: 'tree' },
  'P': { ground: 'sand', object: 'palm' },
  'R': { ground: 'grass', object: 'rock' },
  'E': { ground: 'grass', object: 'bench' },
  'C': { ground: 'sand', object: 'sign-peche' },
  'K': { ground: 'sand', object: 'sign-crabe' },
};

/**
 * Les bâtiments : x, y = case en haut à gauche de l'emprise au sol,
 * w × h = taille en cases. Le toit dépasse d'une case vers le haut.
 * roof : 'red', 'teal', 'blue' ou 'yellow'.
 */
export const BUILDINGS = [
  {
    id: 'maison', type: 'house', x: 3, y: 9, w: 4, h: 3, roof: 'red',
    name: 'La maison', // on y entre avec la touche action (voir house.js)
  },
  {
    id: 'boutique', type: 'shop', x: 23, y: 9, w: 4, h: 3, roof: 'teal',
    name: 'Boutique « Le Coquillage »',
    lines: [
      'La boutique est fermée pour le moment.',
      'Une pancarte indique : « Ouverture très bientôt ! »',
    ],
  },
  {
    id: 'maison-bleue', type: 'house', x: 31, y: 15, w: 4, h: 3, roof: 'blue',
    name: 'Maison bleue',
    lines: ['Personne n’habite ici… pour l’instant. Un futur voisin, peut-être ?'],
  },
  // Maisons des habitants : "owner" = identifiant de l'habitant (voir npc.js)
  { id: 'maison-maelle', type: 'house', x: 11, y: 16, w: 4, h: 3, roof: 'yellow', owner: 'maelle', name: 'Chez Maëlle' },
  { id: 'maison-pepin', type: 'house', x: 7, y: 4, w: 4, h: 3, roof: 'green', owner: 'pepin', name: 'Chez Pépin' },
  { id: 'maison-capucine', type: 'house', x: 30, y: 4, w: 4, h: 3, roof: 'pink', owner: 'capucine', name: 'Chez Capucine' },
  // L'objectif commun : un phare à construire ensemble (voir project.js)
  { id: 'phare', type: 'project', x: 5, y: 16, w: 3, h: 2, name: 'Le phare' },
];

/** Rectangle occupé par la rivière (à ajuster si tu la déplaces sur la carte). */
const RIVER = { x: 18, y: 2, w: 3, h: 20 };

/** Case de départ du joueur. */
export const SPAWN = { x: 11, y: 13, dir: 'down' };

/** Textes affichés quand on inspecte un élément du décor (touche action). */
// (Les arbres et palmiers, eux, se secouent : voir main.js.)
const DESCRIPTIONS = {
  rock: ['Un rocher tout lisse, tiède sous le soleil.'],
  water: ['L’eau est claire et fraîche. De petites ombres de poissons filent sous la surface…'],
  flowers: ['De jolies fleurs sauvages. Elles sentent bon !'],
};

export class WorldMap {
  constructor(rows = RAW_MAP, buildings = BUILDINGS) {
    this.height = rows.length;
    this.width = Math.max(...rows.map((r) => r.length));
    this.ground = [];     // ground[y][x] = 'water' | 'sand' | ...
    this.objects = [];    // objects[y][x] = 'tree' | 'palm' | 'rock' | null
    this.buildingGrid = []; // buildingGrid[y][x] = bâtiment ou null

    for (let y = 0; y < this.height; y++) {
      const gRow = [], oRow = [], bRow = [];
      for (let x = 0; x < this.width; x++) {
        const ch = rows[y][x] ?? '~';
        const def = LEGEND[ch] || LEGEND['~'];
        gRow.push(def.ground);
        oRow.push(def.object || null);
        bRow.push(null);
      }
      this.ground.push(gRow);
      this.objects.push(oRow);
      this.buildingGrid.push(bRow);
    }

    // On "pose" les bâtiments : ils occupent leur emprise et
    // suppriment les objets qui se trouveraient dessous.
    this.buildings = buildings.map((b) => ({ ...b }));
    for (const b of this.buildings) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) {
          if (!this.inBounds(x, y)) continue;
          this.buildingGrid[y][x] = b;
          this.objects[y][x] = null;
        }
      }
    }
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** Type de sol d'une case (hors carte = eau). */
  groundAt(x, y) {
    if (roomAt(x)) return roomGround(x, y); // à l'intérieur de la maison
    return this.inBounds(x, y) ? this.ground[y][x] : 'water';
  }

  objectAt(x, y) {
    return this.inBounds(x, y) ? this.objects[y][x] : null;
  }

  buildingAt(x, y) {
    return this.inBounds(x, y) ? this.buildingGrid[y][x] : null;
  }

  /** Vrai pour l'eau et ce qui est construit au-dessus (ponton, pont). */
  isWaterLike(x, y) {
    const g = this.groundAt(x, y);
    return g === 'water' || g === 'dock' || g === 'bridge';
  }

  /** Vrai pour la rivière (sinon, l'eau est celle de la mer) : change les poissons. */
  isRiver(x, y) {
    return x >= RIVER.x && x < RIVER.x + RIVER.w && y >= RIVER.y && y < RIVER.y + RIVER.h;
  }

  /** Vrai si on ne peut PAS marcher sur cette case. */
  isSolid(x, y) {
    if (roomAt(x)) {
      const g = roomGround(x, y);
      return g === 'wall' || g === 'void' || (!!this.extraSolid && this.extraSolid(x, y));
    }
    if (!this.inBounds(x, y)) return true;
    if (this.ground[y][x] === 'water') return true;
    if (this.objects[y][x]) return true;
    if (this.buildingGrid[y][x]) return true;
    // Les meubles posés par les joueurs (branché par world.js)
    return !!this.extraSolid && this.extraSolid(x, y);
  }

  /** Ce qu'on voit quand on inspecte la case (x, y). Renvoie { name?, lines } ou null. */
  describe(x, y) {
    const b = this.buildingAt(x, y);
    if (b && b.lines) return { name: b.name, lines: b.lines };
    const o = this.objectAt(x, y);
    if (o && DESCRIPTIONS[o]) return { lines: DESCRIPTIONS[o] };
    const g = this.groundAt(x, y);
    if (DESCRIPTIONS[g]) return { lines: DESCRIPTIONS[g] };
    return null;
  }
}
