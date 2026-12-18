// =========================================================
// creatures.js — les poissons et les insectes de l'île
//
// Chaque espèce a ses heures et ses mois (en temps réel) :
//   hours  : liste de plages [de, à[ — ex. [[18, 6]] = de 18 h à 6 h
//   months : [premier mois, dernier mois] — ex. [11, 2] = novembre à février
// Sans hours ou months, l'espèce est là tout le temps.
//
// Pour ajouter une espèce : une entrée dans FISH ou BUGS suffit, elle
// devient automatiquement un objet du sac (voir items.js).
// =========================================================

import { clock, hourInRange } from './clock.js';

// ---------------------------------------------------------
// Dessins : un caractère = un pixel, '.' = transparent.
// Le même dessin sert à plusieurs espèces, avec d'autres couleurs.
// ---------------------------------------------------------
const ART = {
  poisson: [
    '....ff........',
    '..aaaaaa...f..',
    '.aaaaaaaa.ff..',
    'aeaaasaaaaff..',
    'aaaaasaaaaff..',
    'abbbbbbbaaff..',
    '.bbbbbbb..ff..',
    '..bbbb.....f..',
    '....f.........',
  ],
  fin: [
    '.....ff.......',
    '..aaaaaaaa..f.',
    'aeasasasaaaff.',
    'aaaaaaaaaaaff.',
    'abbbbbbbbaaff.',
    '..bbbbbb....f.',
  ],
  anguille: [
    '..aaa.........',
    '.aeaaa........',
    '.bbbaaa....aa.',
    '....baaa..aaa.',
    '.....baaaaaab.',
    '......bbbbbb..',
  ],
  rond: [
    '.....fff....',
    '...aaaaaa...',
    '..aaaaaaaa..',
    '.aeaaaaaaaf.',
    '.aaaasaaaaff',
    '.abbbbbbbaf.',
    '..bbbbbbbb..',
    '...bbbbbb...',
    '.....fff....',
  ],
  calamar: [
    '....aa....',
    '...aaaa...',
    '.faaaaaaf.',
    '..aasaaa..',
    '...aaaa...',
    '...aaaa...',
    '..eaaaae..',
    '...bbbb...',
    '..b.bb.b..',
    '.b..b.b.b.',
    '.b.b..b..b',
  ],
  hippocampe: [
    '...ff....',
    '..aaaa...',
    '.aeaaa...',
    'aaa.aaf..',
    '...aaaff.',
    '..bbaaf..',
    '..bbaa...',
    '..bbaa...',
    '...aaa...',
    '.a..aa...',
    '.aaaa....',
  ],
  ecrevisse: [
    '.aa....aa.',
    'aa.a..a.aa',
    'aaa....aaa',
    '.aa.aa.aa.',
    '..aeaaea..',
    '..aabbaa..',
    '.faabbaaf.',
    '..faaaaf..',
    '...abba...',
    '..aaaaaa..',
  ],
  algue: [
    '..a...a..',
    '..aa..a..',
    '...a.aa..',
    '.a.aaa.a.',
    '.aa.aa.a.',
    '..a.b.aa.',
    '..bbbbb..',
    '...bbb...',
  ],
  bouteille: [
    '....ss....',
    '....ss....',
    '....aa....',
    '...aaaa...',
    '..aabbaa..',
    '..abbbba..',
    '..abbbba..',
    '..abfbba..',
    '..abbbba..',
    '..aaaaaa..',
  ],
  // --- Insectes : deux images [ailes ouvertes, ailes fermées] ---
  papillon: [
    ['aa...aa', 'aba.aba', 'aaadaaa', '.aadaa.', 'ab.d.ba', '.a...a.'],
    ['.a...a.', '.aa.aa.', '.aadaa.', '..ada..', '.a.d.a.', '.......'],
  ],
  libellule: [
    ['...d...', 'bbbdbbb', '...d...', 'bbbdbbb', '...a...', '...a...', '...a...'],
    ['...d...', '.bbdbb.', 'b..d..b', '.bbdbb.', '...a...', '...a...', '...a...'],
  ],
  coccinelle: [
    ['..ddd..', '.aadaa.', 'abadaba', 'aaadaaa', '.badab.'],
    ['..ddd..', '.aadaa.', 'abadaba', 'aaadaaa', '.badab.'],
  ],
  cloporte: [
    ['..aaa..', '.ababa.', 'dababad', '.d.d.d.'],
    ['..aaa..', '.ababa.', 'dababad', 'd.d.d..'],
  ],
  scarabee: [
    ['..d.d..', '...d...', '.daaad.', '..bda..', '.daaad.', '..aaa..'],
    ['.d...d.', '...d...', '..aaa..', '.dbdad.', '..aaa..', '.daaad.'],
  ],
  luciole: [
    ['.b...b.', '.bbdbb.', '..ddd..', '...d...', '...g...', '...g...'],
    ['.......', '..ddd..', '.bdddb.', '...d...', '...g...', '...g...'],
  ],
};

// ---------------------------------------------------------
// Poissons
//  where  : 'mer', 'riviere' ou null (partout)
//  weight : plus c'est grand, plus c'est fréquent
//  size   : taille en cm [min, max]
//  window : temps (en secondes) pour réagir quand ça mord
// ---------------------------------------------------------
export const FISH = {
  sardine: {
    name: 'Sardine', desc: 'Petite, brillante, et jamais seule très longtemps.',
    where: 'mer', weight: 10, size: [12, 24], window: 0.9, art: 'fin',
    colors: { a: '#7fa6c9', b: '#e6eef4', s: '#5f86ab', f: '#6a8fb3' },
  },
  maquereau: {
    name: 'Maquereau', desc: 'On dirait qu’il porte une marinière.',
    where: 'mer', weight: 7, size: [22, 45], window: 0.75, hours: [[6, 20]], art: 'fin',
    colors: { a: '#4fa29a', b: '#dff0ea', s: '#2d6a6b', f: '#3d8580' },
  },
  dorade: {
    name: 'Dorade', desc: 'Un éclat doré entre les yeux, et l’air très fière.',
    where: 'mer', weight: 5, size: [25, 58], window: 0.65, hours: [[8, 19]], art: 'poisson',
    colors: { a: '#d8b06a', b: '#f7e6bd', s: '#f4d27a', f: '#c08d4c' },
  },
  bar: {
    name: 'Bar', desc: 'Un grand poisson argenté qui adore les vagues.',
    where: 'mer', weight: 5, size: [35, 85], window: 0.6, hours: [[17, 10]], art: 'fin',
    colors: { a: '#9aa6b5', b: '#eef1f4', s: '#8794a5', f: '#6f7c8e' },
  },
  calamar: {
    name: 'Calamar', desc: 'Il sort la nuit. Attention à l’encre !',
    where: 'mer', weight: 5, size: [15, 50], window: 0.6, hours: [[19, 6]], art: 'calamar',
    colors: { a: '#e9a3a0', b: '#f7cfc8', s: '#d98482', f: '#d98482' },
  },
  hippocampe: {
    name: 'Hippocampe', desc: 'Minuscule et majestueux. Une vraie rareté.',
    where: 'mer', weight: 1.5, size: [5, 15], window: 0.5, months: [4, 11], art: 'hippocampe',
    colors: { a: '#f2b84f', b: '#ffe3a1', f: '#e08a4a' },
  },
  'poisson-lune': {
    name: 'Poisson-lune', desc: 'Rond comme la lune, et un peu tête en l’air.',
    where: 'mer', weight: 1.2, size: [90, 210], window: 0.45, months: [6, 9], art: 'rond',
    colors: { a: '#8d9fc4', b: '#e8ecf8', s: '#b3c1de', f: '#6c7ea8' },
  },
  gardon: {
    name: 'Gardon', desc: 'Un petit habitué de la rivière, aux nageoires rouges.',
    where: 'riviere', weight: 10, size: [10, 28], window: 0.9, art: 'poisson',
    colors: { a: '#a9b98f', b: '#eef1dc', s: '#c3cfa8', f: '#d9705f' },
  },
  perche: {
    name: 'Perche', desc: 'Rayée et curieuse : elle mord à tout.',
    where: 'riviere', weight: 7, size: [15, 40], window: 0.75, hours: [[7, 19]], art: 'fin',
    colors: { a: '#8fae5a', b: '#f0ecc4', s: '#56733a', f: '#e08a4a' },
  },
  truite: {
    name: 'Truite', desc: 'Vive et tachetée. Elle préfère l’aube et le soir.',
    where: 'riviere', weight: 5, size: [20, 60], window: 0.6, hours: [[4, 10], [16, 21]], art: 'fin',
    colors: { a: '#b58a6a', b: '#f3ddc3', s: '#c9564e', f: '#8f6a50' },
  },
  carpe: {
    name: 'Carpe', desc: 'Une vieille dame tranquille, pleine de sagesse.',
    where: 'riviere', weight: 3, size: [35, 95], window: 0.6, art: 'poisson',
    colors: { a: '#c98a4b', b: '#f1d19a', s: '#b0713a', f: '#9c6236' },
  },
  anguille: {
    name: 'Anguille', desc: 'Elle glisse entre les doigts… et entre les rochers.',
    where: 'riviere', weight: 4, size: [40, 110], window: 0.5, hours: [[20, 6]], art: 'anguille',
    colors: { a: '#5e6b54', b: '#c9c79a' },
  },
  ecrevisse: {
    name: 'Écrevisse', desc: 'Elle marche à reculons, mais elle sait où elle va.',
    where: 'riviere', weight: 1.5, size: [6, 16], window: 0.45, art: 'ecrevisse',
    colors: { a: '#cf5f4e', b: '#ef9a7f', f: '#a84638' },
  },
  algue: {
    name: 'Algue', desc: 'Ce n’est pas un poisson. Mais c’est une très belle algue.',
    where: null, weight: 4, window: 1.1, art: 'algue', notAlive: true, catchText: 'Tu remontes… une algue.',
    colors: { a: '#5fa36a', b: '#3f7d55' },
  },
  bouteille: {
    name: 'Bouteille à la mer', desc: 'Il y a un papier roulé à l’intérieur… Ouvre-la depuis ton sac !',
    where: null, weight: 1.5, window: 1, art: 'bouteille', notAlive: true, catchText: 'Oh ! Une bouteille, avec un message dedans !',
    colors: { a: '#8fd0c0', b: '#fff6e6', s: '#b5835a', f: '#e4574f' },
  },
};

// ---------------------------------------------------------
// Insectes (et autres petites bêtes)
//  place : 'fleurs', 'herbe', 'eau' (au bord) ou 'arbre' (au pied)
//  flies : vole (flotte au-dessus du sol) ; glow : brille la nuit
// ---------------------------------------------------------
export const BUGS = {
  'papillon-citron': {
    name: 'Papillon citron', desc: 'Jaune vif, comme un zeste de soleil.',
    place: 'fleurs', weight: 10, hours: [[7, 18]], months: [3, 10], flies: true, art: 'papillon',
    colors: { a: '#f7dc5f', b: '#f2a94e', d: '#5b4636' },
  },
  'papillon-azur': {
    name: 'Papillon azur', desc: 'Un petit morceau de ciel qui bat des ailes.',
    place: 'fleurs', weight: 3, hours: [[9, 17]], months: [5, 9], flies: true, art: 'papillon',
    colors: { a: '#6fa8f0', b: '#d3e6ff', d: '#3c4a75' },
  },
  'papillon-givre': {
    name: 'Papillon de givre', desc: 'On ne le voit qu’en hiver. Il paraît qu’il porte chance.',
    place: 'fleurs', weight: 5, hours: [[7, 18]], months: [11, 2], flies: true, art: 'papillon',
    colors: { a: '#eaf6ff', b: '#9fd2ee', d: '#6c7ea8' },
  },
  phalene: {
    name: 'Phalène', desc: 'Un papillon de nuit tout doux, couleur d’écorce.',
    place: 'arbre', weight: 8, hours: [[18, 6]], flies: true, art: 'papillon',
    colors: { a: '#b79c86', b: '#e6d3bd', d: '#5e4a40' },
  },
  coccinelle: {
    name: 'Coccinelle', desc: 'Fais un vœu avant qu’elle ne s’envole !',
    place: 'herbe', weight: 8, hours: [[8, 18]], art: 'coccinelle',
    colors: { a: '#e4574f', b: '#3b2f3f', d: '#3b2f3f' },
  },
  cloporte: {
    name: 'Cloporte', desc: 'Il se roule en boule quand il est timide.',
    place: 'arbre', weight: 5, art: 'cloporte',
    colors: { a: '#8b90a3', b: '#b3b8c8', d: '#555a6e' },
  },
  scarabee: {
    name: 'Scarabée émeraude', desc: 'Sa carapace brille comme un bijou.',
    place: 'arbre', weight: 3, hours: [[17, 2]], months: [4, 10], art: 'scarabee',
    colors: { a: '#3fa37a', b: '#9be8bd', d: '#2c4a44' },
  },
  libellule: {
    name: 'Libellule', desc: 'La reine des acrobaties au-dessus de l’eau.',
    place: 'eau', weight: 6, hours: [[8, 19]], months: [4, 10], flies: true, art: 'libellule',
    colors: { a: '#5cc0b8', b: '#d8f3f5', d: '#2f7f86' },
  },
  luciole: {
    name: 'Luciole', desc: 'Une petite lanterne qui se promène.',
    place: 'herbe', weight: 10, hours: [[20, 4]], months: [5, 9], flies: true, glow: true, art: 'luciole',
    colors: { a: '#4a4038', b: '#cfc6b6', d: '#4a4038', g: '#f4f36b' },
  },
};

// ---------------------------------------------------------
// Outils
// ---------------------------------------------------------

/** Cette espèce est-elle de sortie en ce moment ? */
export function isActive(def) {
  const month = clock.month();
  if (def.months) {
    const [a, b] = def.months;
    if (a <= b ? month < a || month > b : month < a && month > b) return false;
  }
  return !def.hours || def.hours.some(([from, to]) => hourInRange(clock.hour(), from, to));
}

/** Tire une espèce au hasard selon son "weight". Renvoie son identifiant ou null. */
export function pickSpecies(table, filter) {
  const list = Object.entries(table).filter(([, d]) => isActive(d) && filter(d));
  let r = Math.random() * list.reduce((sum, [, d]) => sum + d.weight, 0);
  for (const [id, d] of list) {
    r -= d.weight;
    if (r <= 0) return id;
  }
  return null;
}

export function drawArt(ctx, rows, colors, ox, oy, scale = 1) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = ch === 'e' ? '#3b2f3f' : (colors[ch] || colors.a); // e = œil
      ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }
  });
}

/** Dessine l'icône 16×16 d'une espèce (pour le sac). */
export function drawCreatureIcon(ctx, id) {
  const def = FISH[id] || BUGS[id];
  const isBug = !!BUGS[id];
  const rows = isBug ? ART[def.art][0] : ART[def.art];
  const scale = isBug ? 2 : 1;
  const w = rows[0].length * scale, h = rows.length * scale;
  drawArt(ctx, rows, def.colors, Math.floor((16 - w) / 2), Math.floor((16 - h) / 2), scale);
}

/** Petits dessins des insectes dans le monde : { id: [image1, image2] } */
export function buildBugSprites() {
  const out = {};
  for (const [id, def] of Object.entries(BUGS)) {
    out[id] = ART[def.art].map((rows) => {
      const c = document.createElement('canvas');
      c.width = 7;
      c.height = 7;
      drawArt(c.getContext('2d'), rows, def.colors, 0, 0);
      return c;
    });
  }
  return out;
}
