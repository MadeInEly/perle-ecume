// =========================================================
// sprites.js — tout le pixel art est DESSINÉ EN CODE ici.
//
// Chaque sprite est un petit <canvas> hors écran, dessiné pixel par
// pixel avec fillRect(). Le rendu le recopie ensuite avec drawImage().
//
// 👉 Pour utiliser tes propres images plus tard : remplace le canvas
//    renvoyé par une fonction (ex. makeTree) par une Image chargée
//    depuis un fichier PNG de la même taille. Le reste du jeu ne
//    verra aucune différence.
// =========================================================

import { buildPlantSprites } from './garden.js';
import { drawBench } from './workshop.js';
import { PHASES, makeLighthouse } from './project.js';
import { SEASONS } from './seasons.js';
import { TILE } from './constants.js';

/** Palette douce et cohérente utilisée partout. */
export const PALETTE = {
  outline: '#3b2f3f',
  grass: '#8fcb6b', grassLight: '#a9da80', grassDark: '#73b259', grassEdge: '#5f9a4c',
  sand: '#f3e2ae', sandLight: '#fbf0cc', sandDark: '#e0c98a',
  path: '#dcc095', pathLight: '#ead4ae', pathDark: '#c4a476',
  water: '#6cb8db', waterLight: '#9bd3ea', waterDark: '#579fc8', foam: '#eaf8fc',
  wood: '#c08a5e', woodLight: '#d8a679', woodDark: '#8f5f3e',
  leaf: '#62b05a', leafLight: '#84c96c', leafDark: '#468f4b',
  palm: '#62b05a', palmDark: '#468f4b', // les palmiers restent verts toute l'année
  trunk: '#9a6a45', trunkLight: '#b5835a', trunkDark: '#76502f',
  rock: '#a9a9b8', rockLight: '#c9c9d4', rockDark: '#868699',
  wall: '#fbefd9', wallDark: '#e6d2b0',
  glass: '#a3dbee', glassLight: '#e4f6fc',
  door: '#a8714b', doorDark: '#86573a',
  flowerPink: '#f6a5c0', flowerYellow: '#ffe07a', flowerWhite: '#ffffff', flowerBlue: '#9ec3f5',
  shadow: 'rgba(40, 30, 60, 0.22)',
};
const P = PALETTE;
let theme = SEASONS.ete; // la saison en cours, choisie dans buildSprites()

/** Couleurs de toit disponibles pour les bâtiments. */
const ROOFS = {
  red:    ['#e27b6b', '#c25e52'],
  teal:   ['#6bb8b0', '#4f9a93'],
  blue:   ['#7d9ee0', '#5f7fc2'],
  yellow: ['#f2c766', '#d6a845'],
  green:  ['#8cc47a', '#6ea35e'],
  pink:   ['#ef9fb8', '#d27f9a'],
};

/** Hauteur du mur avant (en pixels) dans le sprite d'un bâtiment. */
const WALL_TOP = 30;

// ---------------------------------------------------------
// Petits outils
// ---------------------------------------------------------

/** Crée un canvas vide de w×h pixels et renvoie [canvas, contexte]. */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/** Générateur aléatoire "à graine" : mêmes graines = mêmes dessins à chaque lancement. */
export function seededRandom(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Éclaircit (amt > 0) ou assombrit (amt < 0) une couleur hexadécimale. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/** Remplit un disque pixelisé de centre (cx, cy) et de rayon r. */
function disc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Remplit une ellipse pixelisée. */
function ellipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/**
 * Ajoute automatiquement un contour de 1 pixel autour de tout ce qui
 * est déjà dessiné sur le canvas (style "pixel art" classique).
 */
function addOutline(canvas, color = P.outline) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0;
  ctx.fillStyle = color;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Renvoie une copie du canvas retournée horizontalement (miroir). */
function flipH(src) {
  const [c, ctx] = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// ---------------------------------------------------------
// Tuiles de sol (16×16)
// ---------------------------------------------------------

function makeGrass(seed, withFlowers) {
  const [c, x] = makeCanvas(TILE, TILE);
  const r = seededRandom(seed);
  x.fillStyle = P.grass;
  x.fillRect(0, 0, TILE, TILE);
  // Petites touffes d'herbe en forme de "v"
  for (let i = 0; i < 5; i++) {
    const px = 1 + Math.floor(r() * 13), py = 1 + Math.floor(r() * 13);
    x.fillStyle = P.grassDark;
    x.fillRect(px, py, 1, 1);
    x.fillRect(px + 2, py, 1, 1);
    x.fillRect(px + 1, py + 1, 1, 1);
  }
  // Reflets clairs
  for (let i = 0; i < 4; i++) {
    x.fillStyle = P.grassLight;
    x.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 2, 1);
  }
  if (withFlowers) {
    const colors = theme.flowers;
    for (let i = 0; i < 3; i++) {
      const fx = 2 + Math.floor(r() * 11), fy = 2 + Math.floor(r() * 11);
      const col = colors[Math.floor(r() * colors.length)];
      x.fillStyle = col;
      x.fillRect(fx - 1, fy, 3, 1);
      x.fillRect(fx, fy - 1, 1, 3);
      x.fillStyle = col === P.flowerYellow ? P.flowerWhite : P.flowerYellow;
      x.fillRect(fx, fy, 1, 1);
    }
  }
  return c;
}

function makeSand(seed) {
  const [c, x] = makeCanvas(TILE, TILE);
  const r = seededRandom(seed);
  x.fillStyle = P.sand;
  x.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < 7; i++) {
    x.fillStyle = r() < 0.6 ? P.sandDark : P.sandLight;
    x.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 1);
  }
  return c;
}

function makePath(seed) {
  const [c, x] = makeCanvas(TILE, TILE);
  const r = seededRandom(seed);
  x.fillStyle = P.path;
  x.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < 4; i++) {
    const px = Math.floor(r() * 14), py = Math.floor(r() * 15);
    x.fillStyle = P.pathDark;
    x.fillRect(px, py + 1, 2, 1);
    x.fillStyle = P.pathLight;
    x.fillRect(px, py, 2, 1);
  }
  return c;
}

/** Eau animée : renvoie 3 images (frames) pour une variante. */
function makeWaterFrames(seed) {
  const r = seededRandom(seed);
  const waves = [];
  for (let i = 0; i < 3; i++) waves.push([Math.floor(r() * 12), 2 + Math.floor(r() * 12)]);
  const frames = [];
  for (let f = 0; f < 3; f++) {
    const [c, x] = makeCanvas(TILE, TILE);
    x.fillStyle = P.water;
    x.fillRect(0, 0, TILE, TILE);
    for (const [wx, wy] of waves) {
      const px = (wx + f * 2) % 13; // la vague glisse doucement vers la droite
      x.fillStyle = P.waterLight;
      x.fillRect(px, wy + 1, 1, 1);
      x.fillRect(px + 1, wy, 2, 1);
      x.fillRect(px + 3, wy + 1, 1, 1);
    }
    x.fillStyle = P.waterDark;
    x.fillRect((5 + f * 5) % 16, (seed * 3) % 16, 1, 1);
    frames.push(c);
  }
  return frames;
}

/** Ponton (planches) orienté nord-sud, posé par-dessus l'eau. */
function makeDock() {
  const [c, x] = makeCanvas(TILE, TILE);
  x.fillStyle = P.wood;
  x.fillRect(1, 0, 14, 16);
  x.fillStyle = P.woodDark;
  for (let y = 3; y < 16; y += 4) x.fillRect(1, y, 14, 1);   // joints des planches
  x.fillRect(1, 0, 1, 16);
  x.fillRect(14, 0, 1, 16);
  x.fillStyle = P.woodLight;
  for (let y = 0; y < 16; y += 4) x.fillRect(3, y + 1, 3, 1); // reflets
  return c;
}

/** Pont orienté est-ouest, avec rambardes en haut et en bas. */
function makeBridge() {
  const [c, x] = makeCanvas(TILE, TILE);
  x.fillStyle = P.wood;
  x.fillRect(0, 2, 16, 12);
  x.fillStyle = P.woodDark;
  for (let px = 3; px < 16; px += 4) x.fillRect(px, 2, 1, 12);
  x.fillRect(0, 1, 16, 2);   // rambarde haute
  x.fillRect(0, 13, 16, 2);  // rambarde basse
  x.fillStyle = P.woodLight;
  x.fillRect(0, 1, 16, 1);
  x.fillRect(0, 13, 16, 1);
  return c;
}

// ---------------------------------------------------------
// Objets du décor (arbres, palmiers, rochers)
// Chaque objet = { canvas, ox, oy } : (ox, oy) est le décalage de dessin
// par rapport au coin haut-gauche de sa case (les arbres dépassent).
// ---------------------------------------------------------

function makeTree() {
  const [c, x] = makeCanvas(24, 32);
  // Tronc
  x.fillStyle = P.trunk;
  x.fillRect(10, 18, 4, 12);
  x.fillRect(9, 28, 6, 2);
  x.fillStyle = P.trunkDark;
  x.fillRect(13, 18, 1, 12);
  x.fillRect(14, 28, 1, 2);
  // Feuillage : trois disques superposés pour le volume
  disc(x, 12, 12, 9, P.leafDark);
  disc(x, 11.5, 10.5, 7.5, P.leaf);
  disc(x, 10, 8, 4, P.leafLight);
  // Petites feuilles éparses
  const r = seededRandom(7);
  for (let i = 0; i < 16; i++) {
    const px = 5 + Math.floor(r() * 14), py = 4 + Math.floor(r() * 14);
    const dx = px + 0.5 - 12, dy = py + 0.5 - 12;
    if (dx * dx + dy * dy < 60) {
      x.fillStyle = r() < 0.5 ? P.leafDark : P.leafLight;
      x.fillRect(px, py, 1, 1);
    }
  }
  addOutline(c);
  return { canvas: c, ox: -4, oy: -16 };
}

function makePalm() {
  const [c, x] = makeCanvas(24, 32);
  // Tronc légèrement courbé, fait d'anneaux alternés
  for (let i = 0; i < 10; i++) {
    const y = 29 - i * 2;
    const tx = 10 + Math.round(Math.sin((i / 9) * 1.6) * 3);
    x.fillStyle = i % 2 ? P.trunk : P.trunkLight;
    x.fillRect(tx, y - 1, 3, 2);
  }
  // Palmes : des arcs de pixels qui retombent
  const top = { x: 13, y: 10 };
  const fronds = [[-8, 3], [-7, -3], [-1, -7], [7, -3], [8, 3], [3, 7], [-4, 7]];
  for (const [dx, dy] of fronds) {
    for (let t = 0; t <= 1.001; t += 0.07) {
      const droop = Math.abs(dx) > 5 ? 5 * t * t : 0;
      const fx = Math.round(top.x + dx * t), fy = Math.round(top.y + dy * t + droop);
      x.fillStyle = P.palmDark;
      x.fillRect(fx, fy + 1, 2, 1);
      x.fillStyle = P.palm;
      x.fillRect(fx, fy, 2, 1);
    }
  }
  // (les noix de coco sont dessinées à part, selon l'état du palmier)
  addOutline(c);
  return { canvas: c, ox: -4, oy: -16 };
}

/**
 * Fruit accroché à un arbre (4×4 avec contour).
 * Les positions sont relatives au coin haut-gauche de la case de l'arbre.
 */
function makeFruit(color) {
  const [c, x] = makeCanvas(4, 4);
  x.fillStyle = color;
  x.fillRect(1, 1, 2, 2);
  x.fillStyle = shade(color, 0.45);
  x.fillRect(1, 1, 1, 1);
  addOutline(c);
  return c;
}
export const FRUIT_SPOTS = {
  tree: [[1, -7], [10, -10], [8, -2]],
  palm: [[6, -6], [9, -5]],
};

function makeRock() {
  const [c, x] = makeCanvas(TILE, TILE);
  ellipse(x, 8, 10, 6, 4.5, P.rock);
  ellipse(x, 6.5, 8.5, 3, 2, P.rockLight);
  x.fillStyle = P.rockDark;
  x.fillRect(4, 13, 9, 1);
  x.fillRect(11, 11, 2, 2);
  addOutline(c);
  return { canvas: c, ox: 0, oy: 0 };
}

/** L'établi de l'atelier. */
function makeBench() {
  const [c, x] = makeCanvas(TILE, TILE);
  drawBench(x);
  addOutline(c);
  return { canvas: c, ox: 0, oy: -1 };
}

/** Panneau en bois avec une petite image (concours de pêche, course de crabes). */
function makeSign(art, colors) {
  const [c, x] = makeCanvas(TILE, 20);
  x.fillStyle = P.woodDark;
  x.fillRect(7, 12, 2, 7);
  x.fillStyle = P.wood;
  x.fillRect(1, 1, 14, 11);
  x.fillStyle = '#f6e6c6';
  x.fillRect(2, 2, 12, 9);
  art.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) if (colors[row[i]]) { x.fillStyle = colors[row[i]]; x.fillRect(3 + i, 3 + y, 1, 1); }
  });
  addOutline(c);
  return { canvas: c, ox: 0, oy: -4 };
}

/** Ombre ovale posée au sol sous les personnages et les arbres. */
function makeShadow(w, h) {
  const [c, x] = makeCanvas(w, h);
  ellipse(x, w / 2, h / 2, w / 2, h / 2, P.shadow);
  return c;
}

// ---------------------------------------------------------
// Bâtiments : dessinés selon leur taille en cases (b.w × b.h)
// Le toit dépasse d'une case au-dessus de l'emprise au sol.
// ---------------------------------------------------------

function makeBuilding(b) {
  const W = b.w * TILE, H = (b.h + 1) * TILE;
  const [c, x] = makeCanvas(W + 2, H + 2); // +2 : place pour le contour
  x.translate(1, 1);
  const [roof, roofDark] = ROOFS[b.roof] || ROOFS.red;
  const wallTop = WALL_TOP;

  // Cheminée (dessinée avant le toit, qui recouvre sa base)
  x.fillStyle = P.rockDark;
  x.fillRect(W - 22, 4, 7, 14);
  x.fillStyle = P.rock;
  x.fillRect(W - 22, 4, 7, 2);

  // Murs
  x.fillStyle = P.wall;
  x.fillRect(3, wallTop, W - 6, H - wallTop);
  x.fillStyle = P.wallDark;
  x.fillRect(3, H - 3, W - 6, 3);
  x.fillRect(W - 6, wallTop, 3, H - wallTop);

  // Toit en pente, avec des rangées de tuiles
  const roofTop = 6, roofBottom = wallTop + 5;
  for (let y = roofTop; y < roofBottom; y++) {
    const inset = Math.max(0, Math.floor((roofBottom - 1 - y) * 0.55));
    const isLine = (y - roofTop) % 5 === 4 || y >= roofBottom - 2;
    x.fillStyle = isLine ? roofDark : roof;
    x.fillRect(inset, y, W - inset * 2, 1);
  }
  if (theme.snow) {
    // Neige sur le haut du toit, avec un bord irrégulier
    for (let y = roofTop; y < roofTop + 14; y++) {
      const inset = Math.max(0, Math.floor((roofBottom - 1 - y) * 0.55));
      for (let i = inset; i < W - inset; i++) {
        const depth = 8 + Math.round(Math.sin(i * 0.55) * 2 + Math.sin(i * 0.21) * 2);
        if (y - roofTop > depth) continue;
        x.fillStyle = y - roofTop === depth ? '#c7d8e5' : '#f8fcfe';
        x.fillRect(i, y, 1, 1);
      }
    }
    x.fillStyle = '#f8fcfe';
    x.fillRect(W - 22, 3, 7, 3); // sur la cheminée
  }

  // Fenêtres
  const win = (wx, wy) => {
    x.fillStyle = P.door;
    x.fillRect(wx - 1, wy - 1, 14, 12);
    x.fillStyle = P.glass;
    x.fillRect(wx, wy, 12, 10);
    x.fillStyle = P.door;
    x.fillRect(wx + 5, wy, 2, 10);
    x.fillRect(wx, wy + 4, 12, 2);
    x.fillStyle = P.glassLight;
    x.fillRect(wx + 1, wy + 1, 2, 1);
    x.fillRect(wx + 7, wy + 6, 2, 1);
  };
  win(9, wallTop + 9);
  win(W - 22, wallTop + 9);

  // Porte (au centre, en bas)
  const dw = 12, dh = 17, dx = Math.floor((W - dw) / 2), dy = H - dh;
  x.fillStyle = P.doorDark;
  x.fillRect(dx - 1, dy - 1, dw + 2, dh + 1);
  x.fillStyle = P.door;
  x.fillRect(dx, dy, dw, dh);
  x.fillStyle = P.doorDark;
  x.fillRect(dx + 5, dy + 2, 2, dh - 4);
  x.fillStyle = P.flowerYellow;
  x.fillRect(dx + dw - 3, dy + 9, 2, 2); // poignée

  if (b.type === 'shop') {
    // Auvent rayé au-dessus de la porte
    for (let i = 0; i < 24; i++) {
      x.fillStyle = Math.floor(i / 4) % 2 ? P.wall : roof;
      x.fillRect(dx - 6 + i, dy - 7, 1, 5);
    }
    x.fillStyle = roofDark;
    x.fillRect(dx - 6, dy - 3, 24, 1);
    // Enseigne avec un coquillage
    x.fillStyle = P.wood;
    x.fillRect(dx - 2, wallTop + 1, 16, 7);
    x.fillStyle = P.flowerPink;
    x.fillRect(dx + 3, wallTop + 3, 6, 3);
    x.fillRect(dx + 4, wallTop + 2, 4, 1);
  }

  addOutline(c);
  return { canvas: c, ox: -1, oy: -TILE - 1 };
}

/**
 * Carreaux des fenêtres d'un bâtiment, en pixels du monde.
 * Sert à les "allumer" la nuit.
 */
export function windowPanes(b) {
  const W = b.w * TILE;
  const left = b.x * TILE, top = (b.y - 1) * TILE;
  const panes = [];
  for (const wx of [9, W - 22]) {
    const wy = WALL_TOP + 9;
    panes.push([left + wx, top + wy, 5, 4], [left + wx + 7, top + wy, 5, 4],
               [left + wx, top + wy + 6, 5, 4], [left + wx + 7, top + wy + 6, 5, 4]);
  }
  return panes;
}

/** Case juste devant la porte d'un bâtiment. */
export function doorTile(b) {
  return { x: b.x + Math.floor((b.w - 1) / 2), y: b.y + b.h };
}

// ---------------------------------------------------------
// Personnages : 4 directions × 3 frames
// frame 0 = immobile, 1 et 2 = un pied puis l'autre en avant
//
// Le personnage occupe une case de 16×16, mais son image fait 16×20 :
// les 4 pixels en plus, au-dessus, laissent la place aux oreilles des
// habitants. Il faut donc la dessiner 4 pixels plus haut (CHAR_OY).
// ---------------------------------------------------------

export const CHAR_OY = -4;

export const DEFAULT_LOOK = {
  skin: '#f5cfae',   // peau (ou fourrure pour les habitants)
  hair: '#6b4a3a',   // cheveux (ou fourrure plus foncée)
  shirt: '#f0a35e',
  pants: '#5a6fa8',
  shoes: '#5b3d32',
  eye: '#3b2f3f',
  blush: '#f4a1a1',
  nose: '#5b3d32',
  ears: null,        // null, 'round' (loutre), 'long' (lapin), 'spiky' (hérisson)
  snout: null,       // couleur du museau, ou null
  // Voir look.js pour les choix possibles
  hairStyle: 'court', top: 'uni', hat: 'aucun', hatColor: '#e46a5e', extra: 'rien',
};

/** Oreilles, vues de face ou de dos (dessinées avant la tête). */
function drawEarsFront(p, c, by) {
  if (c.ears === 'round') {
    p(3, 0 + by, 3, 3, c.hair); p(10, 0 + by, 3, 3, c.hair);
    p(4, 1 + by, 1, 1, c.earInner); p(11, 1 + by, 1, 1, c.earInner);
  } else if (c.ears === 'long') {
    p(4, -3 + by, 2, 6, c.skin); p(10, -3 + by, 2, 6, c.skin);
    p(5, -2 + by, 1, 4, c.earInner); p(10, -2 + by, 1, 4, c.earInner);
  } else if (c.ears === 'spiky') {
    p(2, 2 + by, 2, 2, c.hair); p(4, 0 + by, 2, 3, c.hair); p(7, -1 + by, 2, 3, c.hair);
    p(10, 0 + by, 2, 3, c.hair); p(12, 2 + by, 2, 2, c.hair);
  }
}

/** Oreilles, vues de profil (tourné vers la droite). */
function drawEarsSide(p, c, by) {
  if (c.ears === 'round') {
    p(6, 0 + by, 3, 3, c.hair); p(7, 1 + by, 1, 1, c.earInner);
  } else if (c.ears === 'long') {
    p(8, -2 + by, 2, 5, c.skin);
    p(6, -3 + by, 2, 6, c.skin); p(7, -2 + by, 1, 4, c.earInner);
  } else if (c.ears === 'spiky') {
    p(2, 4 + by, 2, 2, c.hair); p(3, 1 + by, 2, 3, c.hair); p(5, 0 + by, 2, 2, c.hair);
    p(8, -1 + by, 2, 3, c.hair); p(11, 0 + by, 2, 2, c.hair);
  }
}

/** Ce qui distingue chaque coupe de la coupe courte. view = 'front', 'back' ou 'side'. */
function drawHairStyle(p, c, by, view) {
  const h = c.hair, side = view === 'side';
  const q = (x, y, w, hh, col = h) => p(x, y + by, w, hh, col);
  switch (c.hairStyle) {
    case 'long':
      if (side) { q(4, 9, 3, 3); q(4, 12, 2, 1, c.hairDark); break; }
      if (view === 'back') { q(3, 8, 10, 4); q(4, 12, 8, 1, c.hairDark); break; }
      q(2, 5, 1, 6); q(13, 5, 1, 6); q(3, 9, 1, 3); q(12, 9, 1, 3);
      break;
    case 'couettes':
      if (side) { q(2, 6, 2, 4); q(3, 5, 1, 1, c.hatColor); q(2, 10, 1, 1, c.hairDark); break; }
      for (const [x, tie] of [[1, 2], [13, 13]]) { q(x, 6, 2, 4); q(tie, 5, 1, 1, c.hatColor); q(x, 9, 2, 1, c.hairDark); }
      break;
    case 'boucles':
      q(5, 1, 2, 1); q(8, 1, 3, 1); q(3, 2, 10, 1);
      if (side) { q(3, 3, 1, 6); q(4, 9, 2, 1); break; }
      q(2, 3, 1, 2); q(13, 3, 1, 2); q(2, 6, 1, 3); q(13, 6, 1, 3);
      if (view === 'back') q(3, 9, 10, 1);
      break;
    case 'chignon':
      if (side) { q(3, 0, 4, 3); q(4, 0, 1, 1, c.hairLight); break; }
      q(6, -1, 4, 3); q(7, -1, 1, 1, c.hairLight);
      break;
    case 'epis':
      q(4, 1, 1, 1); q(6, 0, 2, 2); q(9, 1, 2, 1); q(10, 0, 1, 1); q(12, 2, 1, 1);
      if (side) q(3, 4, 1, 3);
      break;
    case 'ras':
      if (side) { q(4, 5, 3, 4, c.skin); q(11, 5, 2, 1, c.skin); q(7, 6, 1, 2, c.skinDark); break; }
      if (view === 'back') { q(3, 6, 10, 2, c.skin); q(4, 8, 8, 2, c.skin); break; }
      q(4, 5, 8, 1, c.skin); q(3, 5, 1, 3, c.skin); q(12, 5, 1, 3, c.skin); q(3, 8, 1, 1, c.skin); q(12, 8, 1, 1, c.skin);
      break;
    default:
  }
}

/** Le vêtement du haut, par-dessus le t-shirt uni. */
function drawTop(p, c, by, side) {
  const x = side ? 5 : 4, w = side ? 6 : 8;
  if (c.top === 'rayures') { p(x, 11 + by, w, 1, '#fff6e6'); }
  if (c.top === 'salopette') {
    p(x + 1, 11 + by, w - 2, 1, c.pants);
    p(x, 12 + by, w, 1, c.pants);
    p(x + 1, 10 + by, 1, 1, c.pants);
    p(x + w - 2, 10 + by, 1, 1, c.pants);
  }
  if (c.top === 'robe') {
    p(x, 12 + by, w, 1, c.shirt);
    p(x - 1, 13 + by, w + 2, 1, c.shirtDark);
  }
  if (c.top === 'echarpe') {
    p(x, 10 + by, w, 1, c.hatColor);
    p(x + w - 3, 11 + by, 2, 2, c.hatColor);
  }
}

/** Lunettes et taches de rousseur (pas de dos). */
function drawExtra(p, c, by, side) {
  const eyes = side ? [10] : [6, 9];
  if (c.extra === 'taches') {
    for (const x of side ? [9, 11] : [5, 7, 8, 10]) p(x, 8 + by, 1, 1, c.skinDark);
    if (!side) { p(6, 7 + by, 1, 2, c.eye); p(9, 7 + by, 1, 2, c.eye); }
  }
  if (c.extra === 'lunettes') {
    if (side) { p(11, 7 + by, 1, 2, '#e4f6fc'); p(7, 7 + by, 3, 1, '#8a5a3a'); return; }
    p(5, 7 + by, 1, 2, '#e4f6fc'); p(10, 7 + by, 1, 2, '#e4f6fc');
    p(7, 7 + by, 2, 1, '#8a5a3a'); p(4, 7 + by, 1, 1, '#8a5a3a'); p(11, 7 + by, 1, 1, '#8a5a3a');
  }
  if (c.extra === 'soleil') {
    for (const e of eyes) {
      const x = e === 9 ? 9 : e - 1;
      p(x, 7 + by, 2, 2, '#3f3a52');
      p(x, 7 + by, 1, 1, '#8f8ab0');
    }
    if (side) p(7, 7 + by, 2, 1, '#3f3a52');
    else { p(4, 7 + by, 8, 1, '#3f3a52'); p(5, 7 + by, 1, 1, '#8f8ab0'); p(9, 7 + by, 1, 1, '#8f8ab0'); }
  }
}

/** Les chapeaux. */
function drawHat(p, c, by, view) {
  const col = c.hatColor, dark = shade(col, -0.2);
  const q = (x, y, w, h, color) => p(x, y + by, w, h, color);
  switch (c.hat) {
    case 'paille':
      q(5, -1, 6, 3, '#f0d088'); q(5, 1, 6, 1, col); q(2, 2, 12, 1, '#f0d088'); q(3, 3, 10, 1, '#d3ad62');
      break;
    case 'beret':
      q(8, -1, 1, 1, dark); q(5, 0, 7, 1, col); q(3, 1, 10, 1, col); q(3, 2, 10, 1, dark);
      break;
    case 'bonnet':
      q(7, -2, 2, 2, '#fff6e6'); q(5, 0, 6, 1, col); q(4, 1, 8, 1, col); q(3, 2, 10, 1, col); q(3, 3, 10, 1, '#fff6e6');
      break;
    case 'casquette':
      q(5, 0, 6, 1, col); q(4, 1, 8, 1, col); q(3, 2, 10, 1, col);
      if (view === 'front') q(4, 3, 8, 2, dark);
      else if (view === 'side') q(10, 3, 4, 1, dark);
      else q(3, 3, 10, 1, dark);
      break;
    case 'fleur': {
      const x = view === 'front' ? 10 : view === 'back' ? 3 : 7;
      q(x, 2, 3, 1, col); q(x + 1, 1, 1, 3, col); q(x + 1, 2, 1, 1, '#ffe07a');
      break;
    }
    case 'couronne':
      q(4, 1, 8, 2, '#f7c948'); q(4, 0, 1, 1, '#f7c948'); q(7, -1, 2, 2, '#f7c948'); q(11, 0, 1, 1, '#f7c948');
      q(7, 1, 2, 1, '#f6a5c0'); q(5, 1, 1, 1, '#eaf8fc'); q(10, 1, 1, 1, '#eaf8fc');
      break;
    case 'crabe':
      q(4, 0, 8, 2, '#e4674f'); q(3, 2, 10, 1, '#b84a3a'); q(2, -1, 2, 2, '#e4674f'); q(12, -1, 2, 2, '#e4674f');
      if (view !== 'back') { q(6, -1, 1, 1, '#ffffff'); q(9, -1, 1, 1, '#ffffff'); q(6, 0, 1, 1, '#3b2f3f'); q(9, 0, 1, 1, '#3b2f3f'); }
      break;
    case 'scaphandre': // le casque entoure la tête, avec un hublot devant
      q(6, -2, 4, 1, '#f0c96a'); q(4, -1, 8, 2, '#d9a441'); q(3, 1, 10, 2, '#d9a441'); q(5, -1, 3, 1, '#f0c96a');
      if (view === 'back') { q(3, 3, 10, 6, '#d9a441'); q(5, 4, 6, 1, '#b07f2c'); }
      else if (view === 'side') { q(3, 3, 5, 6, '#d9a441'); q(8, 3, 5, 1, '#b07f2c'); }
      else { q(2, 3, 2, 6, '#d9a441'); q(12, 3, 2, 6, '#d9a441'); q(4, 3, 8, 1, '#b07f2c'); }
      q(4, 9, 8, 1, '#b07f2c');
      break;
    case 'marin':
      q(4, -1, 8, 2, '#fff6e6'); q(3, 1, 10, 1, '#fff6e6'); q(3, 2, 10, 1, '#4d5590');
      if (view === 'front') q(7, 1, 2, 2, '#f7c948');
      if (view === 'back') { q(6, 3, 1, 2, '#4d5590'); q(9, 3, 1, 2, '#4d5590'); }
      break;
    case 'chat':
      if (view === 'side') { q(6, 0, 3, 2, col); q(7, -2, 1, 2, col); break; }
      q(3, 0, 3, 3, col); q(4, -1, 1, 1, col); q(10, 0, 3, 3, col); q(11, -1, 1, 1, col);
      if (view === 'front') { q(4, 1, 1, 2, '#ffd0dd'); q(11, 1, 1, 2, '#ffd0dd'); }
      break;
    case 'champignon':
      q(5, -3, 6, 1, '#e4574f'); q(3, -2, 10, 2, '#e4574f'); q(2, 0, 12, 2, '#e4574f'); q(3, 2, 10, 1, '#fff1d8');
      q(5, -2, 2, 2, '#fff6e6'); q(9, -1, 2, 2, '#fff6e6'); q(3, 0, 1, 1, '#fff6e6'); q(12, 1, 1, 1, '#fff6e6');
      break;
    case 'corsaire':
      q(4, -2, 8, 3, '#3f3a52'); q(2, 0, 12, 2, '#3f3a52'); q(1, -1, 2, 2, '#3f3a52'); q(13, -1, 2, 2, '#3f3a52');
      q(2, 2, 12, 1, '#f7c948');
      if (view !== 'back') { q(7, -1, 2, 2, '#fff6e6'); q(view === 'side' ? 5 : 11, -3, 1, 3, '#e4574f'); }
      break;
    case 'etoiles':
      q(8, -3, 2, 1, '#4d5590'); q(6, -2, 4, 2, '#4d5590'); q(5, 0, 6, 2, '#4d5590'); q(2, 2, 12, 1, '#3a4070');
      q(7, -1, 1, 1, '#ffe07a'); q(9, 1, 1, 1, '#ffe07a'); q(5, 1, 1, 1, '#ffe07a');
      break;
    default:
  }
}

/** Vue de face (down) ou de dos (up). */
function drawFront(p, f, c, back) {
  const by = f === 0 ? 0 : -1; // le corps rebondit d'1 pixel pendant le pas
  drawEarsFront(p, c, by);

  // Jambes
  if (f === 0) {
    p(5, 13, 2, 1, c.pants); p(9, 13, 2, 1, c.pants);
    p(5, 14, 2, 1, c.shoes); p(9, 14, 2, 1, c.shoes);
  } else {
    const fwd = f === 1 ? 5 : 9, lifted = f === 1 ? 9 : 5;
    p(fwd, 12, 2, 2, c.pants); p(fwd, 14, 2, 1, c.shoes);
    p(lifted, 12, 2, 1, c.pants); p(lifted, 13, 2, 1, c.shoes);
  }
  // Corps et bras
  p(4, 10 + by, 8, 3, c.shirt);
  p(4, 12 + by, 8, 1, c.shirtDark);
  p(3, 10 + by, 1, 2, c.shirt); p(3, 12 + by, 1, 1, c.skin);
  p(12, 10 + by, 1, 2, c.shirt); p(12, 12 + by, 1, 1, c.skin);
  drawTop(p, c, by, false);

  if (back) {
    // Arrière de la tête : que des cheveux
    p(4, 2 + by, 8, 1, c.hair);
    p(3, 3 + by, 10, 6, c.hair);
    p(4, 8 + by, 8, 1, c.hairDark);
    p(5, 9 + by, 6, 1, c.skin); // nuque
    p(5, 3 + by, 3, 1, c.hairLight);
  } else {
    p(4, 4 + by, 8, 6, c.skin);                         // visage
    p(4, 2 + by, 8, 1, c.hair); p(3, 3 + by, 10, 2, c.hair); // dessus
    p(4, 5 + by, 2, 1, c.hair); p(9, 5 + by, 3, 1, c.hair);  // frange
    p(3, 5 + by, 1, 4, c.hair); p(12, 5 + by, 1, 4, c.hair); // côtés
    p(5, 3 + by, 3, 1, c.hairLight);                    // reflet
    p(6, 7 + by, 1, 2, c.eye); p(9, 7 + by, 1, 2, c.eye);    // yeux
    p(5, 9 + by, 1, 1, c.blush); p(10, 9 + by, 1, 1, c.blush); // joues
    if (c.snout) {                                      // museau des habitants
      p(7, 8 + by, 2, 2, c.snout);
      p(7, 8 + by, 2, 1, c.nose);
    }
  }
  drawHairStyle(p, c, by, back ? 'back' : 'front');
  if (!back) drawExtra(p, c, by, false);
  drawHat(p, c, by, back ? 'back' : 'front');
}

/** Vue de profil, tournée vers la droite (la gauche = miroir). */
function drawSide(p, f, c) {
  const by = f === 0 ? 0 : -1;
  // Jambes
  if (f === 0) {
    p(6, 13, 4, 1, c.pants);
    p(6, 14, 5, 1, c.shoes);
  } else if (f === 1) {
    p(5, 12, 2, 1, c.pants); p(4, 13, 2, 1, c.shoes);   // jambe arrière
    p(8, 12, 2, 2, c.pants); p(8, 14, 3, 1, c.shoes);   // jambe avant
  } else {
    p(9, 12, 2, 1, c.pants); p(10, 13, 2, 1, c.shoes);
    p(6, 12, 2, 2, c.pants); p(6, 14, 3, 1, c.shoes);
  }
  // Corps
  p(5, 10 + by, 6, 3, c.shirt);
  p(5, 12 + by, 6, 1, c.shirtDark);
  drawTop(p, c, by, true);
  // Bras qui se balance
  const ax = f === 1 ? 8 : f === 2 ? 6 : 7;
  p(ax, 10 + by, 2, 2, c.shirtDark);
  p(ax, 12 + by, 2, 1, c.skin);
  // Tête
  drawEarsSide(p, c, by);
  p(6, 4 + by, 7, 6, c.skin);
  p(5, 2 + by, 7, 1, c.hair);
  p(4, 3 + by, 9, 2, c.hair);
  p(4, 5 + by, 3, 4, c.hair);      // cheveux à l'arrière
  p(11, 5 + by, 2, 1, c.hair);     // mèche devant
  p(6, 3 + by, 3, 1, c.hairLight);
  p(10, 7 + by, 1, 2, c.eye);
  p(11, 9 + by, 1, 1, c.blush);
  if (c.snout) {
    p(12, 7 + by, 2, 2, c.snout);
    p(13, 7 + by, 1, 1, c.nose);
  }
  drawHairStyle(p, c, by, 'side');
  drawExtra(p, c, by, true);
  drawHat(p, c, by, 'side');
}

/**
 * Construit toutes les images d'un personnage à partir de ses couleurs.
 * Renvoie { down: [3 canvas], up: [...], left: [...], right: [...] }.
 */
export function buildCharacterFrames(look = {}) {
  const c = { ...DEFAULT_LOOK, ...look };
  c.shirtDark = shade(c.shirt, -0.18);
  c.hairDark = shade(c.hair, -0.2);
  c.hairLight = shade(c.hair, 0.3);
  c.skinDark = shade(c.skin, -0.16);
  c.earInner = c.earInner || shade(c.skin, -0.15);

  const frames = { down: [], up: [], left: [], right: [] };
  for (let f = 0; f < 3; f++) {
    for (const dir of ['down', 'up', 'right']) {
      const [cv, ctx] = makeCanvas(TILE, TILE - CHAR_OY);
      ctx.translate(0, -CHAR_OY); // on dessine comme sur 16×16, décalé de 4 px vers le bas
      const p = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
      if (dir === 'right') drawSide(p, f, c);
      else drawFront(p, f, c, dir === 'up');
      addOutline(cv);
      frames[dir].push(cv);
    }
    frames.left.push(flipH(frames.right[f]));
  }
  return frames;
}

// ---------------------------------------------------------
// Émotes : petites bulles au-dessus de la tête (13×13)
// Chaque icône est un dessin de 7×7 : '#' = pixel coloré, '.' = vide.
// ---------------------------------------------------------

export const EMOTES = [
  { id: 'coeur',    label: '❤️ Cœur',       color: '#e4574f', art: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'] },
  { id: 'joie',     label: '😊 Joie',       color: '#3b2f3f', art: ['.......', '.#...#.', '#.#.#.#', '.......', '.#...#.', '..###..', '.......'] },
  { id: 'note',     label: '🎵 Chanson',    color: '#5f7fc2', art: ['..####.', '..#..#.', '..#..#.', '..#..#.', '.##.##.', '###.###', '.#...#.'] },
  { id: 'exclam',   label: '❗ Surprise',   color: '#e27b6b', art: ['...#...', '..###..', '..###..', '...#...', '...#...', '.......', '...#...'] },
  { id: 'question', label: '❓ Question',   color: '#6bb8b0', art: ['..###..', '.#...#.', '.....#.', '....#..', '...#...', '.......', '...#...'] },
  { id: 'dodo',     label: '💤 Fatigue',    color: '#7d9ee0', art: ['.....##', '......#', '.##..##', '..#....', '.##....', '.......', '.......'] },
];

function makeEmote(e) {
  const [c, x] = makeCanvas(13, 13);
  x.fillStyle = '#ffffff';
  x.fillRect(2, 1, 9, 9);
  x.fillRect(1, 2, 11, 7);
  x.fillRect(5, 10, 3, 1);   // petite pointe de la bulle
  x.fillRect(6, 11, 1, 1);
  addOutline(c);
  x.fillStyle = e.color;
  e.art.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') x.fillRect(3 + i, 2 + y, 1, 1);
  });
  return c;
}

// ---------------------------------------------------------
// Construction de toute la banque d'images au démarrage
// ---------------------------------------------------------

export function buildSprites(buildings, season = SEASONS.ete) {
  theme = season;
  Object.assign(P, season.palette); // les couleurs du décor changent avec la saison
  const sprites = {
    ground: {
      grass:   [1, 2, 3, 4].map((s) => makeGrass(s, false)),
      flowers: [11, 12].map((s) => makeGrass(s, true)),
      sand:    [21, 22, 23].map((s) => makeSand(s)),
      path:    [31, 32, 33].map((s) => makePath(s)),
    },
    water: [41, 42, 43].map((s) => makeWaterFrames(s)), // [variante][frame]
    dock: makeDock(),
    bridge: makeBridge(),
    objects: {
      tree: makeTree(),
      palm: makePalm(),
      rock: makeRock(),
      bench: makeBench(),
      'sign-peche': makeSign(['..........', '..aaaa..a.', '.aeaaaaaa.', '.aaaaaaaa.', '..bbbb..a.', '..........'], { a: '#6fa8dc', b: '#4f83b5', e: '#3b2f3f' }),
      'sign-crabe': makeSign(['.a......a.', 'aa.e..e.aa', '.aaaaaaaa.', '..aaaaaa..', '.b.b..b.b.'], { a: '#e4674f', b: '#b84a3a', e: '#3b2f3f' }),
    },
    shadows: {
      small: makeShadow(10, 3),
      big: makeShadow(14, 4),
    },
    fruits: {
      tree: makeFruit('#e4574f'), // pomme
      palm: makeFruit('#7a4e2e'), // noix de coco
    },
    plants: buildPlantSprites(),
    buildings: new Map(),
    emotes: Object.fromEntries(EMOTES.map((e) => [e.id, makeEmote(e)])),
  };
  for (const b of buildings) if (b.type !== 'project') sprites.buildings.set(b.id, makeBuilding(b));
  // Le phare : une image par phase du chantier
  sprites.lighthouse = [...PHASES, null].map((_, phase) => makeLighthouse(phase, addOutline));
  return sprites;
}
