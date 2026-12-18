// =========================================================
// project.js — l'objectif commun de l'île : construire le phare
//
// Le chantier avance en plusieurs phases. Tout le monde apporte des
// matériaux ; les dons sont enregistrés dans le monde partagé sous la
// forme "phase-objet" → quantité (ex. "0-galet" → 7).
// Change les quantités de PHASES pour un chantier plus ou moins long.
// =========================================================

import { TILE } from './constants.js';

export const PHASES = [
  {
    name: 'Les fondations', needs: { galet: 10, branche: 10 },
    done: 'Les fondations sont prêtes ! On devine déjà la taille du futur phare.',
  },
  {
    name: 'La tour', needs: { galet: 15, branche: 15, coquillage: 10 },
    done: 'La tour est debout ! De là-haut, on doit voir toute l’île. Il ne manque que la lumière.',
  },
  {
    name: 'La lanterne', needs: { coquillage: 10, etoile: 5, tournesol: 2 },
    done: 'Le phare de l’île est terminé ! Chaque nuit, sa lumière veillera sur vous. Et la mer, reconnaissante, laissera plus de trésors sur la plage.',
  },
];

export const projectKey = (phase, item) => `${phase}-${item}`;

/** Phase en cours (0, 1, 2…) ; PHASES.length = chantier terminé. */
export function phaseOf(given) {
  for (let i = 0; i < PHASES.length; i++) {
    const ok = Object.entries(PHASES[i].needs).every(([item, n]) => (given.get(projectKey(i, item)) || 0) >= n);
    if (!ok) return i;
  }
  return PHASES.length;
}

// ---------------------------------------------------------
// Dessins du phare, un par phase (emprise au sol : 3×2 cases)
// ---------------------------------------------------------

const W = 48, H = 104;       // taille de l'image, sans le contour
const LAMP_Y = 22;           // hauteur de la lanterne dans l'image

/** Dessine le phare à la phase donnée. Renvoie { canvas, ox, oy } comme les autres bâtiments. */
export function makeLighthouse(phase, addOutline) {
  const c = document.createElement('canvas');
  c.width = W + 2;
  c.height = H + 2;
  const x = c.getContext('2d');
  x.translate(1, 1);
  const r = (color, a, b, w, h) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
  const bottom = H;

  // Tour : plus étroite en haut. top = première ligne dessinée.
  const tower = (top) => {
    for (let y = top; y < bottom - 12; y++) {
      const half = Math.round(10 + ((y - 34) / (bottom - 46)) * 5);
      const stripe = Math.floor((y - 34) / 13) % 2 === 0;
      r(stripe ? '#fbf3e4' : '#e07a6e', 24 - half, y, half * 2, 1);
      r(stripe ? '#e3d5bf' : '#bf5f56', 24 + half - 5, y, 5, 1); // ombre à droite
    }
  };
  const base = () => {
    r('#a9adbf', 5, bottom - 14, 38, 14);
    r('#8f94aa', 5, bottom - 4, 38, 4);
    for (const [a, b] of [[8, 12], [18, 12], [29, 12], [13, 7], [24, 7], [35, 7]]) r('#c9ccd9', a, bottom - b, 7, 3);
  };

  if (phase === 0) {
    // Terrain vague : piquets, corde, tas de matériaux et pancarte
    for (const a of [2, 43]) { r('#a8744a', a, bottom - 14, 3, 14); r('#a8744a', a, bottom - 30, 3, 10); }
    r('#f4e1b8', 5, bottom - 11, 38, 1);
    r('#f4e1b8', 5, bottom - 27, 38, 1);
    r('#c9a67c', 6, bottom - 8, 36, 7);
    r('#a9adbf', 9, bottom - 9, 8, 5); r('#c9ccd9', 10, bottom - 9, 4, 2);
    r('#a8744a', 30, bottom - 8, 10, 2); r('#d3a273', 29, bottom - 6, 12, 2);
    r('#6b452c', 23, bottom - 14, 2, 10);
    r('#d3a273', 17, bottom - 24, 14, 11);
    r('#6b452c', 20, bottom - 21, 8, 1); r('#6b452c', 20, bottom - 18, 6, 1);
  } else if (phase === 1) {
    base();
    r('#8f94aa', 12, bottom - 18, 24, 4);
    for (const a of [3, 43]) r('#a8744a', a, bottom - 36, 2, 36); // échafaudage
    r('#d3a273', 3, bottom - 26, 42, 2);
    r('#d3a273', 3, bottom - 36, 42, 2);
  } else {
    tower(phase === 2 ? 40 : 34);
    base();
    // Porte et fenêtres
    r('#6b452c', 19, bottom - 22, 10, 22);
    r('#a8744a', 20, bottom - 21, 8, 21);
    r('#f7c948', 25, bottom - 11, 2, 2);
    r('#5c8fb5', 21, 64, 6, 7); r('#a8dcf0', 22, 65, 4, 3);
    r('#5c8fb5', 21, 46, 6, 7); r('#a8dcf0', 22, 47, 4, 3);
    if (phase === 2) {
      for (const a of [8, 38]) r('#a8744a', a, 34, 2, bottom - 48);
      r('#d3a273', 6, 40, 36, 2);
      r('#d3a273', 6, 60, 36, 2);
    } else {
      r('#6b7a8f', 10, 31, 28, 3);          // galerie
      for (let a = 10; a < 38; a += 4) r('#6b7a8f', a, 26, 1, 5);
      r('#6b7a8f', 10, 25, 28, 1);
      r('#ffe9a0', 16, 15, 16, 16);          // lanterne vitrée
      r('#fffbe0', 20, 19, 8, 8);
      for (const a of [16, 23, 31]) r('#6b7a8f', a, 15, 1, 16);
      for (let i = 0; i < 8; i++) r(i < 5 ? '#e07a6e' : '#bf5f56', 21 - i, 6 + i, 6 + i * 2, 1); // toit
      r('#f7c948', 23, 2, 2, 4);
    }
  }
  addOutline(c);
  return { canvas: c, ox: -1, oy: 2 * TILE - H - 1 };
}

/** Faisceau tournant du phare terminé. strength : 0 (jour) à 1 (nuit noire). */
export function drawBeam(ctx, cam, b, time, strength) {
  const x = b.x * TILE + 24 - cam.x, y = (b.y + b.h) * TILE - H + LAMP_Y - cam.y;
  ctx.fillStyle = `rgba(255, 240, 170, ${0.5 * strength})`;
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 240, 170, ${0.16 * strength})`;
  for (const side of [0, Math.PI]) {
    const a = time * 0.5 + side;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 0.13) * 420, y + Math.sin(a - 0.13) * 260);
    ctx.lineTo(x + Math.cos(a + 0.13) * 420, y + Math.sin(a + 0.13) * 260);
    ctx.fill();
  }
}
