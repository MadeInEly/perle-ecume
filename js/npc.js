// =========================================================
// npc.js — les habitants de l'île
//
// Chaque habitant a :
//  • une apparence (look) : couleurs, oreilles, museau ;
//  • un emploi du temps (schedule) calé sur l'heure réelle :
//    à telle heure il flâne dans telle zone, la nuit il rentre chez lui ;
//  • des répliques selon le moment de la journée.
//
// Ils se déplacent case par case comme le joueur, en cherchant leur
// chemin (algorithme "BFS" : on explore les cases voisines en largeur
// jusqu'à trouver la destination).
// =========================================================

import { DIRS, NPC_WALK_DURATION } from './constants.js';
import { Player } from './player.js';
import { clock, hourInRange } from './clock.js';
import { currentSeason } from './seasons.js';
import { isStarNight } from './stars.js';
import { doorTile } from './sprites.js';

/** Zones de l'île où les habitants aiment flâner (rectangles en cases). */
export const AREAS = {
  'place':       { x: 9,  y: 9,  w: 9,  h: 6 },
  'plage-sud':   { x: 3,  y: 19, w: 15, h: 3 },
  'ponton':      { x: 24, y: 18, w: 9,  h: 4 },
  'foret':       { x: 2,  y: 4,  w: 12, h: 4 },
  'riviere':     { x: 13, y: 15, w: 6,  h: 4 },
  'prairie-est': { x: 21, y: 4,  w: 14, h: 4 },
  'boutique':    { x: 21, y: 12, w: 12, h: 3 },
};

/** Les habitants. "home" = id du bâtiment où ils dorment (voir map.js). */
export const VILLAGERS = [
  {
    id: 'maelle',
    name: 'Maëlle',
    species: 'loutre',
    home: 'maison-maelle',
    look: {
      skin: '#b8896a', hair: '#8c6244', ears: 'round', snout: '#ecd3b4',
      shirt: '#7cc4d8', pants: '#4e6c8c', shoes: '#6b4a3a',
    },
    schedule: [
      { from: 6, to: 11, area: 'plage-sud' },
      { from: 11, to: 17, area: 'ponton' },
      { from: 17, to: 22, area: 'place' },
      { from: 22, to: 6, home: true },
    ],
    lines: {
      morning: ['Oh, bonjour ! La marée est basse ce matin : parfait pour chercher des coquillages !'],
      afternoon: ['Le soleil tape fort, hein ? Je me ferais bien un petit plongeon… plouf !'],
      evening: ['Regarde comme la mer devient dorée le soir… C’est mon moment préféré.'],
      night: ['Il se fait tard ! Je vais bientôt rentrer me blottir sous ma couette.'],
      random: [
        'Tu savais que les étoiles de mer peuvent faire repousser leurs bras ? Fascinant !',
        'Un phare sur notre île, tu imagines ? Le chantier est juste au-dessus de la plage sud. Viens nous aider !',
        'Un jour, je construirai une barque et je ferai le tour de l’île à la rame !',
        'Si tu trouves de jolis coquillages, garde-les précieusement. On ne sait jamais… plouf !',
        'Le ponton, c’est l’endroit idéal pour pêcher. Attends que le bouchon plonge, pas avant !',
        'Mon record de ricochets ? Neuf ! Il faut des galets bien plats, on en trouve sur la plage.',
      ],
    },
  },
  {
    id: 'pepin',
    name: 'Pépin',
    species: 'hérisson',
    home: 'maison-pepin',
    look: {
      skin: '#ecd0a8', hair: '#8a6a52', ears: 'spiky', snout: '#f6e2c6',
      shirt: '#a3c96b', pants: '#7b6a5a', shoes: '#5b3d32',
    },
    schedule: [
      { from: 7, to: 12, area: 'foret' },
      { from: 12, to: 17, area: 'riviere' },
      { from: 17, to: 21, area: 'place' },
      { from: 21, to: 7, home: true },
    ],
    lines: {
      morning: ['Oh ! Tu m’as fait peur… Bonjour. Le matin, la forêt sent bon la mousse.'],
      afternoon: ['Je cherche un coin calme pour lire. Tu connais un arbre bien ombragé ?'],
      evening: ['Le soir, j’aime écouter la rivière couler sous le pont… hmm-hmm.'],
      night: ['Il fait nuit… Les chouettes vont bientôt chanter.'],
      random: [
        'Mes piquants ? Ne t’inquiète pas, ils sont tout doux… enfin, presque.',
        'J’écris un poème sur les feuilles qui tombent. Il n’a pas encore de fin.',
        'Il y a un établi juste à côté de ta maison. Avec quelques branches, on y fabrique des merveilles.',
        'Parfois, la mer ramène des bouteilles avec un message. J’en ai pêché une, un jour… hmm-hmm.',
        'Les papillons sont timides, comme moi. Approche-toi en marchant… jamais en courant.',
        'Secoue les arbres gentiment, d’accord ? Ce sont un peu des amis.',
        'Les branches qui tombent des arbres font de très bons meubles… hmm-hmm.',
      ],
    },
  },
  {
    id: 'capucine',
    name: 'Capucine',
    species: 'lapine',
    home: 'maison-capucine',
    look: {
      skin: '#f6eee6', hair: '#e6d6c6', ears: 'long', earInner: '#f6b8c8', snout: '#fffaf4',
      nose: '#e58aa6', shirt: '#f28cb0', pants: '#6a7fc0', shoes: '#8a5a8a',
    },
    schedule: [
      { from: 6, to: 10, area: 'prairie-est' },
      { from: 10, to: 19, area: 'boutique' },
      { from: 19, to: 23, area: 'place' },
      { from: 23, to: 6, home: true },
    ],
    lines: {
      morning: ['Debout, debout ! J’ai déjà fait trois fois le tour de l’île en courant ! Hop hop !'],
      afternoon: ['Tu as vu les fleurs près de la rivière ? Elles sont magnifiques aujourd’hui !'],
      evening: ['Une dernière petite course avant le coucher du soleil ? Allez, hop hop !'],
      night: ['Bâââille… Même les lapines pleines d’énergie ont besoin de dormir.'],
      random: [
        'Astuce : maintiens la touche de course pour aller plus vite. C’est bien plus rigolo !',
        'Les pommes, c’est mon carburant ! Secoue un arbre, tu verras.',
        'Un jour, j’ouvrirai un club de jardinage sur l’île !',
        'Une plante assoiffée ne meurt pas, elle boude ! Un coup d’arrosoir, et hop hop, ça repart.',
        'Je parie que je saute plus haut que le toit de la boutique. Hop hop !',
      ],
    },
  },
];

/** Répliques de saison, ajoutées à celles de "random". */
const SEASON_LINES = {
  maelle: {
    printemps: 'Il pleut des pétales dans l’eau ! On dirait des petits bateaux roses.',
    ete: 'L’été, la mer est si bonne que j’oublie de rentrer. Ramasse le verre poli sur la plage, c’est joli. Plouf !',
    automne: 'Le vent d’automne fait de belles vagues. Parfait pour glisser, plouf !',
    hiver: 'L’eau est glacée ! Heureusement, j’ai une fourrure de compétition.',
  },
  pepin: {
    printemps: 'Les arbres sont en fleurs… J’ai commencé trois poèmes ce matin.',
    ete: 'Il fait chaud… Je cherche l’ombre, hmm-hmm. Et toi ?',
    automne: 'Ah, l’automne… Ma saison. Tu as vu les champignons au pied des arbres ?',
    hiver: 'D’habitude, les hérissons dorment en hiver. Mais la neige est trop belle pour la manquer.',
  },
  capucine: {
    printemps: 'C’est le moment de planter ! Hop hop, au jardin !',
    ete: 'Je cours tôt le matin, quand il fait frais. Tu viens demain ?',
    automne: 'Sauter dans les tas de feuilles, c’est du sport ! Si, si !',
    hiver: 'Il faut quatre boules de neige et une carotte pour un bonhomme. Surtout, garde la carotte loin de moi !',
  },
};

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

/**
 * Cherche un chemin de (sx, sy) à (tx, ty) sur la carte (obstacles fixes seulement).
 * Renvoie une liste de directions, ou null si c'est impossible.
 */
export function findPath(map, sx, sy, tx, ty) {
  if (map.isSolid(tx, ty)) return null;
  const key = (x, y) => y * map.width + x;
  const cameFrom = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      // On remonte le chemin à l'envers
      const path = [];
      let k = key(x, y);
      while (cameFrom.get(k)) {
        const step = cameFrom.get(k);
        path.unshift(step.dir);
        k = step.from;
      }
      return path;
    }
    for (const [dir, d] of Object.entries(DIRS)) {
      const nx = x + d.x, ny = y + d.y;
      const nk = key(nx, ny);
      if (cameFrom.has(nk) || map.isSolid(nx, ny)) continue;
      cameFrom.set(nk, { from: key(x, y), dir });
      queue.push([nx, ny]);
    }
  }
  return null;
}

export class NPC {
  constructor(def, map) {
    this.def = def;
    this.map = map;
    this.body = new Player(0, 0, 'down', def.look);
    this.body.walkDuration = NPC_WALK_DURATION;
    this.homeBuilding = map.buildings.find((b) => b.id === def.home);
    this.hidden = false;      // vrai quand l'habitant est chez lui
    this.path = [];
    this.waitTimer = Math.random() * 2;
    this.blockedCount = 0;
    this.talking = false;
    this.faceDir = null;
    this.slot = null;
    this.talkedDay = null;    // dernier jour où on lui a parlé

    // --- Coop ---
    this.puppet = false;      // vrai si c'est l'hôte qui le pilote (on ne fait que recopier)
    this.remote = null;       // dernier état reçu de l'hôte { x, y, dir, hidden }
    this.remoteTalk = null;   // un autre joueur lui parle { dir, until }
    this.lastSent = '';
  }

  /** État à envoyer aux autres joueurs (quand on est l'hôte). */
  get netState() {
    const b = this.body;
    return { x: b.moving ? b.toX : b.x, y: b.moving ? b.toY : b.y, dir: b.dir, hidden: this.hidden };
  }

  /** On devient l'hôte : l'habitant reprend sa vie à partir du dernier état connu. */
  takeControl(isFree) {
    this.puppet = false;
    this.path = [];
    this.waitTimer = 1;
    if (!this.remote) {
      this.placeNow(isFree);
    } else {
      this.hidden = !!this.remote.hidden;
      if (!this.hidden) this.body.teleport(this.remote.x, this.remote.y, this.remote.dir);
    }
  }

  /** Mise à jour d'un habitant "marionnette" (piloté par l'hôte). */
  _updatePuppet(dt) {
    const r = this.remote;
    this.hidden = !r || !!r.hidden;
    if (this.hidden) return;
    if (this.talking && !this.body.moving) {
      this.body.update(dt, null, false, () => false);
      if (this.faceDir) this.body.dir = this.faceDir;
      return;
    }
    this.body.followTarget(dt, { ...r, speed: NPC_WALK_DURATION });
  }

  // Raccourcis pour que le rendu traite un habitant comme le joueur
  get x() { return this.body.x; }
  get y() { return this.body.y; }
  get px() { return this.body.px; }
  get py() { return this.body.py; }
  get sprite() { return this.body.sprite; }
  get name() { return this.def.name; }

  occupies(x, y) {
    return !this.hidden && this.body.occupies(x, y);
  }

  /** Créneau de l'emploi du temps correspondant à l'heure actuelle. */
  currentSlot() {
    const h = clock.hour();
    return this.def.schedule.find((s) => hourInRange(h, s.from, s.to)) || this.def.schedule[0];
  }

  /** Une case praticable au hasard dans une zone. */
  randomTileIn(area, isFree) {
    for (let i = 0; i < 40; i++) {
      const x = area.x + Math.floor(Math.random() * area.w);
      const y = area.y + Math.floor(Math.random() * area.h);
      if (!this.map.isSolid(x, y) && isFree(x, y)) return { x, y };
    }
    return null;
  }

  /** Place l'habitant directement à sa position du moment (au chargement du jeu). */
  placeNow(isFree) {
    this.slot = this.currentSlot();
    if (this.slot.home) {
      this.hidden = true;
      return;
    }
    const spot = this.randomTileIn(AREAS[this.slot.area], isFree);
    if (spot) this.body.teleport(spot.x, spot.y, 'down');
    else this.hidden = true;
  }

  /**
   * Mise à jour à chaque frame.
   * isBlocked(x, y, self) : case bloquée pour ce personnage (carte + autres persos).
   */
  update(dt, isBlocked) {
    if (this.puppet) {
      this._updatePuppet(dt);
      return;
    }
    const b = this.body;
    const blocked = (x, y) => isBlocked(x, y, this);

    // Changement de créneau horaire → nouveau programme
    const slot = this.currentSlot();
    if (slot !== this.slot) {
      this.slot = slot;
      this.path = [];
    }

    // Faire la suite d'un pas déjà commencé
    b.update(dt, null, false, blocked);
    if (b.moving) return;

    // En pleine conversation (avec nous ou un autre joueur) : on le regarde et on ne bouge plus
    if (this.talking) {
      if (this.faceDir) b.dir = this.faceDir;
      return;
    }
    if (this.remoteTalk && this.remoteTalk.until > Date.now()) {
      b.dir = this.remoteTalk.dir;
      return;
    }

    const door = doorTile(this.homeBuilding);

    // Chez soi : on ressort quand ce n'est plus l'heure de dormir
    if (this.hidden) {
      if (!slot.home && !blocked(door.x, door.y)) {
        this.hidden = false;
        b.teleport(door.x, door.y, 'down');
        this.waitTimer = 1;
      }
      return;
    }

    if (this.waitTimer > 0) {
      this.waitTimer -= dt;
      return;
    }

    // Plus de chemin : on choisit une nouvelle destination
    if (this.path.length === 0) {
      if (slot.home && b.x === door.x && b.y === door.y) {
        this.hidden = true; // il entre chez lui
        return;
      }
      const target = slot.home ? door : this.randomTileIn(AREAS[slot.area], (x, y) => !blocked(x, y));
      this.path = (target && findPath(this.map, b.x, b.y, target.x, target.y)) || [];
      if (this.path.length === 0) {
        this.waitTimer = 1 + Math.random() * 2;
        return;
      }
    }

    // Avancer d'une case sur le chemin
    const dir = this.path[0];
    const d = DIRS[dir];
    if (blocked(b.x + d.x, b.y + d.y)) {
      // Quelqu'un est sur le chemin : on attend un peu, puis on change d'idée
      b.dir = dir;
      this.waitTimer = 0.5;
      if (++this.blockedCount > 4) {
        this.path = [];
        this.blockedCount = 0;
      }
      return;
    }
    this.blockedCount = 0;
    if (b.stepTowards(dir, blocked)) {
      this.path.shift();
      if (this.path.length === 0 && !slot.home) {
        // Arrivé : petite pause, et parfois on regarde autour de soi
        this.waitTimer = 1.5 + Math.random() * 4;
        if (Math.random() < 0.4) b.dir = Object.keys(DIRS)[Math.floor(Math.random() * 4)];
        // De temps en temps, une petite chanson 🎵
        if (Math.random() < 0.12) b.emote = { id: 'note', until: performance.now() / 1000 + 2.5 };
      }
    }
  }

  /** Commence une conversation avec le joueur ; renvoie les répliques. */
  talk(player) {
    this.talking = true;
    this.faceDir = OPPOSITE[player.dir];
    const L = this.def.lines;
    const today = clock.dayKey();
    let line;
    if (this.talkedDay !== today) {
      // Première conversation de la journée : réplique selon le moment
      const pool = L[clock.period()] || L.random;
      line = pool[Math.floor(Math.random() * pool.length)];
      this.talkedDay = today;
    } else {
      const pool = [...L.random, (SEASON_LINES[this.def.id] || {})[currentSeason()]].filter(Boolean);
      line = pool[Math.floor(Math.random() * pool.length)];
    }
    if (isStarNight()) line = 'Regarde le ciel ! Quand une étoile passe, fais vite un vœu. On raconte qu’elle laisse un éclat sur la plage…';
    return [line];
  }

  endTalk() {
    this.talking = false;
    this.faceDir = null;
    this.waitTimer = 1.5;
  }
}
