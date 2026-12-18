// =========================================================
// seasons.js — les quatre saisons, calées sur le mois réel
//
// Chaque saison change les couleurs du décor, ce qui vole dans l'air
// (pétales, feuilles, flocons) et une trouvaille à ramasser.
// 🧪 Pour tester : ?mois=4 (printemps), ?mois=7, ?mois=10, ?mois=1.
//
// Pour ajuster l'ambiance, change les couleurs de "palette" : elles
// remplacent celles de PALETTE dans sprites.js au lancement du jeu.
// =========================================================

import { clock } from './clock.js';

export const SEASONS = {
  printemps: {
    icon: '🌸', months: [3, 4, 5],
    hello: 'Le printemps est arrivé ! Les arbres sont en fleurs.',
    palette: {
      grass: '#9bd476', grassLight: '#bce893', grassDark: '#7cbc62', grassEdge: '#68a656',
      leaf: '#f3a9c4', leafLight: '#fbd0df', leafDark: '#d983a6',
    },
    flowers: ['#f6a5c0', '#ffffff', '#c9b0f2', '#ffe07a'],
    air: { kind: 'feuille', n: 14, colors: ['#fbd0df', '#f3a9c4'], speed: 11, drift: 9 },
    find: { id: 'petale', target: 4, where: 'nearTree' },
  },
  ete: {
    icon: '☀️', months: [6, 7, 8],
    hello: 'C’est l’été ! La mer dépose de jolis morceaux de verre poli sur la plage.',
    palette: {}, // les couleurs de base
    flowers: ['#f6a5c0', '#ffffff', '#9ec3f5', '#ffe07a'],
    air: null,
    find: { id: 'verre', target: 4, where: 'sand' },
  },
  automne: {
    icon: '🍂', months: [9, 10, 11],
    hello: 'L’automne est là ! Cherche les champignons au pied des arbres.',
    palette: {
      grass: '#c3bd68', grassLight: '#d9d285', grassDark: '#a59d50', grassEdge: '#8d8443',
      leaf: '#e58f45', leafLight: '#f5bd5c', leafDark: '#bf6538',
    },
    flowers: ['#e27b4f', '#f7c948', '#b0653f', '#f3e2ae'],
    air: { kind: 'feuille', n: 14, colors: ['#e58f45', '#f5bd5c', '#bf6538'], speed: 16, drift: 14 },
    find: { id: 'champignon', target: 4, where: 'nearTree' },
  },
  hiver: {
    icon: '❄️', months: [12, 1, 2],
    hello: 'L’hiver est là ! L’île est sous la neige. Et si on faisait un bonhomme ?',
    palette: {
      grass: '#e3edf4', grassLight: '#f8fcfe', grassDark: '#c7d8e5', grassEdge: '#aec3d4',
      leaf: '#b9d3cf', leafLight: '#f8fcfe', leafDark: '#6f9c90',
      water: '#6aaed4', waterLight: '#a3d3e8', waterDark: '#5796c0',
      sand: '#efe3c0', sandLight: '#fbf4dd', sandDark: '#d9caa2',
    },
    flowers: ['#9ec3f5', '#c9b0f2', '#7fa6df', '#f6a5c0'],
    snow: true, // neige sur les toits
    air: { kind: 'flocon', n: 34, colors: ['#ffffff', '#e8f3fb'], speed: 15, drift: 6 },
    find: { id: 'neige', target: 5, where: 'grass' },
  },
};

/** Identifiant de la saison actuelle : 'printemps', 'ete', 'automne' ou 'hiver'. */
export function currentSeason() {
  const m = clock.month();
  return Object.keys(SEASONS).find((id) => SEASONS[id].months.includes(m));
}

export const season = () => SEASONS[currentSeason()];

/**
 * Pétales, feuilles ou flocons, dessinés par-dessus l'île.
 * Aucune particule n'est mémorisée : leur position se calcule avec le temps.
 */
export function drawAir(ctx, cam, w, h, time) {
  const { air } = season();
  if (!air) return;
  const W = w + 20, H = h + 20;
  const wrap = (v, max) => ((v % max) + max) % max;
  const n = Math.round(air.n * Math.max(1, (w * h) / 45000)); // davantage sur un grand écran
  for (let i = 0; i < n; i++) {
    const a = i * 73.13, v = 0.7 + (i % 5) * 0.15;
    const sway = Math.sin(time * 1.3 + a) * air.drift;
    const x = Math.round(wrap(a * 7.7 + time * air.drift * 0.6 * v + sway - cam.x, W) - 10);
    const y = Math.round(wrap(a * 3.1 + time * air.speed * v - cam.y, H) - 10);
    const size = i % 4 === 0 ? 2 : 1;
    ctx.fillStyle = air.colors[i % air.colors.length];
    if (air.kind === 'flocon') ctx.fillRect(x, y, size, size);
    else if (Math.sin(time * 3 + a) > 0) ctx.fillRect(x, y, 3, 2); // la feuille tourne sur elle-même
    else ctx.fillRect(x, y, 2, 1);
  }
}
