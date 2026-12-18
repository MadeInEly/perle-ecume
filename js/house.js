// =========================================================
// house.js — l'intérieur de la maison
//
// Astuce : les chambres sont dans le MÊME repère que l'île, mais très
// loin à droite (x ≥ 1000). Les objets posés, les déplacements et la
// coop y fonctionnent donc exactement comme dehors.
//
// Chaque joueur a sa chambre : "h0", "h1"… (voir world.homes).
// Pour ajouter un papier peint ou un sol : une entrée dans WALLS ou
// FLOORS suffit.
// =========================================================

import { TILE } from './constants.js';

const ROOM_X = 1000;     // première chambre
const ROOM_GAP = 100;    // distance entre deux chambres
export const MAX_ROOMS = 8;

const WALL_ROWS = 2;     // hauteur du mur du fond
const FLOOR = { w: 9, h: 6 };
const DOOR = 4;          // colonne de la porte

export const WALLS = {
  creme:   { name: 'Crème', a: '#fbefd9', b: '#f3e0bf', style: 'uni' },
  vagues:  { name: 'Vagues', a: '#bfe0ea', b: '#97c9da', style: 'vagues' },
  rayures: { name: 'Rayures roses', a: '#fbdbe3', b: '#f3c0ce', style: 'rayures' },
  foret:   { name: 'Forêt', a: '#b7d3a6', b: '#94b985', style: 'pois' },
  nuit:    { name: 'Nuit étoilée', a: '#5c6499', b: '#f7e3a1', style: 'pois' },
};

export const FLOORS = {
  parquet: { name: 'Parquet', a: '#d3a273', b: '#b98658', style: 'planches' },
  fonce:   { name: 'Bois foncé', a: '#a06f4c', b: '#835639', style: 'planches' },
  damier:  { name: 'Carrelage', a: '#f6efe2', b: '#b9d8dc', style: 'damier' },
  paille:  { name: 'Paille tressée', a: '#dccf93', b: '#c3b474', style: 'damier' },
  sable:   { name: 'Sable fin', a: '#f3e2ae', b: '#e0c98a', style: 'points' },
};

/** Rectangle complet (mur + sol) de la chambre numéro i, en cases. */
export function roomRect(i) {
  return { i, x: ROOM_X + i * ROOM_GAP, y: 0, w: FLOOR.w, h: WALL_ROWS + FLOOR.h };
}

/** La chambre la plus proche de cette colonne, ou null si on est sur l'île. */
export function roomAt(x) {
  if (x < ROOM_X - 1) return null;
  const i = Math.max(0, Math.round((x - ROOM_X - DOOR) / ROOM_GAP));
  return i < MAX_ROOMS ? roomRect(i) : null;
}

/** Sol d'une case de chambre : 'floor', 'mat' (paillasson), 'exit', 'wall' ou 'void'. */
export function roomGround(x, y) {
  const r = roomAt(x);
  if (!r) return 'void';
  const dx = x - r.x;
  if (dx === DOOR && y === r.h) return 'exit';
  if (dx < 0 || dx >= r.w || y < 0 || y >= r.h) return 'void';
  if (y < WALL_ROWS) return 'wall';
  return dx === DOOR && y === r.h - 1 ? 'mat' : 'floor';
}

/** Case où l'on arrive en entrant. */
export function roomEntry(i) {
  const r = roomRect(i);
  return { x: r.x + DOOR, y: r.h - 1 };
}

// ---------------------------------------------------------
// Dessin
// ---------------------------------------------------------

/** Dessine les murs et le sol d'une chambre. sky = couleur vue par la fenêtre. */
export function drawRoom(ctx, cam, room, home, sky) {
  const X = room.x * TILE - cam.x, Y = room.y * TILE - cam.y;
  const W = room.w * TILE, wallH = WALL_ROWS * TILE, H = room.h * TILE;
  const r = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(X + x, Y + y, w, h); };
  const wall = WALLS[home && home.wall] || WALLS.creme;
  const floor = FLOORS[home && home.floor] || FLOORS.parquet;

  // Encadrement de la pièce
  r('#3b2f3f', -5, -5, W + 10, H + 10);
  r('#8f5f3e', -4, -4, W + 8, H + 8);

  // Papier peint
  r(wall.a, 0, 0, W, wallH);
  if (wall.style === 'rayures') for (let x = 0; x < W; x += 8) r(wall.b, x, 0, 4, wallH);
  if (wall.style === 'pois') {
    for (let y = 3, n = 0; y < wallH - 4; y += 7, n++) {
      for (let x = n % 2 ? 8 : 3; x < W; x += 10) r(wall.b, x, y, 2, 2);
    }
  }
  if (wall.style === 'vagues') {
    for (let y = 4; y < wallH - 4; y += 7) {
      for (let x = 0; x < W; x += 8) { r(wall.b, x, y + 1, 4, 1); r(wall.b, x + 4, y, 4, 1); }
    }
  }
  r('#fff6e6', 0, wallH - 4, W, 3); // plinthe
  r('#8f5f3e', 0, wallH - 1, W, 1);

  // Deux fenêtres
  for (const x of [16, W - 42]) {
    r('#86573a', x, 5, 26, 18);
    for (const pane of [x + 2, x + 14]) {
      r(sky, pane, 7, 10, 14);
      r('rgba(255, 255, 255, 0.45)', pane + 1, 8, 3, 1);
    }
  }

  // Sol
  r(floor.a, 0, wallH, W, H - wallH);
  if (floor.style === 'planches') {
    for (let y = wallH + 7, n = 0; y < H; y += 8, n++) {
      r(floor.b, 0, y, W, 1);
      for (let x = n % 2 ? 12 : 30; x < W; x += 36) r(floor.b, x, y - 7, 1, 7);
    }
  }
  if (floor.style === 'damier') {
    for (let y = wallH; y < H; y += 8) for (let x = (y / 8) % 2 ? 8 : 0; x < W; x += 16) r(floor.b, x, y, 8, 8);
  }
  if (floor.style === 'points') {
    for (let i = 0; i < 90; i++) r(floor.b, (i * 37) % W, wallH + ((i * i * 7 + i * 11) % (H - wallH)), 1, 1);
  }
  r('rgba(40, 30, 60, 0.12)', 0, wallH, W, 3); // ombre du mur

  // Paillasson et ouverture de la porte
  const dx = DOOR * TILE;
  r('#6fa8a0', dx + 1, H - 12, 14, 10);
  r('#9cc9c0', dx + 3, H - 10, 10, 6);
  r('#fff3c4', dx, H, 16, 5);
}
