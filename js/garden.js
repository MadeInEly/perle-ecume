// =========================================================
// garden.js — le jardinage : plantes, pousse et dessins
//
// Une plante pousse en temps réel, mais SEULEMENT tant que sa terre est
// humide : un arrosage la fait pousser pendant WATER_HOURS heures.
// Elle ne meurt jamais : si on l'oublie, elle attend, tout simplement.
//
// État d'une plante (sauvegardé et partagé en coop) :
//   { type, g, wt, by }
//     g  : temps de pousse déjà acquis, en ms
//     wt : heure du dernier arrosage (0 = jamais arrosée)
//     by : prénom de celui ou celle qui l'a plantée
//
// 🧪 Pour tester sans attendre : ajoute ?jours=1 à l'adresse (avance d'un jour).
// =========================================================

import { clock } from './clock.js';
import { drawArt } from './creatures.js';

const HOUR = 3600 * 1000;

/** Combien d'heures la terre reste humide après un arrosage. */
export const WATER_HOURS = 12;

/**
 * Les plantes. hours = temps de pousse total ; amount = quantité récoltée.
 * Chaque plante crée deux objets : sa récolte (même identifiant) et ses
 * graines ("graine-" + identifiant). Voir items.js.
 */
export const PLANTS = {
  carotte: {
    name: 'Carotte', desc: 'Croquante et sucrée. Capucine en raffole.', seedName: 'Graines de carotte',
    hours: 8, amount: 2, edible: true, fem: true,
    colors: { o: '#f08a3c', a: '#c9652a', l: '#ffc07a', g: '#5fae55' }, seedColor: '#f08a3c',
    ripe: ['g..g..g', '.g.g.g.', '.ggggg.', '..ggg..', '..ooo..', '..oao..'],
    icon: ['..g.g.g..', '...ggg...', '..ooooo..', '..oolao..', '..ooooo..', '...aoo...', '...ooo...', '...oo....', '....o....'],
  },
  tulipe: {
    name: 'Tulipe', desc: 'Une fleur toute simple, qui se referme le soir.', seedName: 'Bulbes de tulipe',
    hours: 12, amount: 1, fem: true,
    colors: { p: '#f07a9c', q: '#ffb3c8', g: '#5fae55' }, seedColor: '#f07a9c',
    ripe: ['p.p.p', 'ppqpp', 'ppqpp', '.ppp.', '..g..', 'g.g.g', '.ggg.', '..g..'],
  },
  fraise: {
    name: 'Fraise', desc: 'Encore tiède de soleil. Difficile de n’en manger qu’une.', seedName: 'Graines de fraise',
    hours: 16, amount: 3, edible: true, fem: true,
    colors: { r: '#e4475a', y: '#ffe08a', g: '#5fae55' }, seedColor: '#e4475a',
    ripe: ['...ggg...', '.ggggggg.', 'ggrgggrgg', 'grrrgrrrg', '.grggrrg.', '..g.g.g..'],
    icon: ['...ggg...', '.ggggggg.', '.rrgrgrr.', 'rryrrryrr', 'rrrryrrrr', '.ryrrryr.', '..rryrr..', '...rrr...', '....r....'],
  },
  tournesol: {
    name: 'Tournesol', desc: 'Il suit le soleil toute la journée. Quelle patience !', seedName: 'Graines de tournesol',
    hours: 24, amount: 1,
    colors: { y: '#f7c948', b: '#7a4e2e', g: '#5fae55' }, seedColor: '#f7c948',
    ripe: ['..y.y..', '.yybyy.', 'yybbbyy', '.ybbby.', 'yybbbyy', '.yybyy.', '...g...', 'g..g...', '.ggg.gg', '...gg..', '...g...'],
  },
};

// ---------------------------------------------------------
// Pousse
// ---------------------------------------------------------

/** Temps de pousse acquis à cet instant (en ms). */
function grown(p) {
  const bonus = p.wt ? Math.max(0, Math.min(clock.now() - p.wt, WATER_HOURS * HOUR)) : 0;
  return (p.g || 0) + bonus;
}

export function newPlant(type, by) {
  return { type, g: 0, wt: 0, by };
}

/** La même plante, arrosée maintenant. */
export function watered(p) {
  return { ...p, g: grown(p), wt: clock.now() };
}

export function isRipe(p) {
  return grown(p) >= PLANTS[p.type].hours * HOUR;
}

export function isDry(p) {
  return !p.wt || clock.now() - p.wt >= WATER_HOURS * HOUR;
}

/** Aspect : 0 = graine, 1 = pousse, 2 = jeune plante, 3 = mûre. */
export function stageOf(p) {
  const t = grown(p) / (PLANTS[p.type].hours * HOUR);
  if (t >= 1) return 3;
  if (t >= 0.5) return 2;
  return t > 0.05 ? 1 : 0;
}

/** Phrase sur le temps restant. */
export function remainingText(p) {
  const left = PLANTS[p.type].hours * HOUR - grown(p);
  const wet = WATER_HOURS * HOUR - (clock.now() - p.wt);
  if (left > wet) return `à arroser dans ${duration(wet)}`;
  return `prête dans ${duration(left)}`;
}

function duration(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.round(min / 60)} h`;
}

// ---------------------------------------------------------
// Dessins
// ---------------------------------------------------------

const YOUNG = {
  1: ['g...g', '.g.g.', '..g..', '..g..'],
  2: ['..g..g..', '.gg.gg..', 'g.ggg.gg', '.gggggg.', '...gg...', '...gg...'],
};

/** Images 16×16 : { carotte: { dry: [4 stades], wet: [4 stades] }, ... } */
export function buildPlantSprites() {
  const make = (def, stage, soil, soilLight) => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    // Petit tas de terre
    ctx.fillStyle = soil;
    ctx.fillRect(3, 11, 10, 4);
    ctx.fillRect(2, 12, 12, 2);
    ctx.fillStyle = soilLight;
    ctx.fillRect(4, 11, 3, 1);
    ctx.fillRect(9, 12, 2, 1);
    if (stage === 0) {
      ctx.fillStyle = '#f1deb0';
      ctx.fillRect(6, 12, 1, 1);
      ctx.fillRect(9, 13, 1, 1);
    } else {
      const rows = stage === 3 ? def.ripe : YOUNG[stage];
      drawArt(ctx, rows, def.colors, Math.floor((16 - rows[0].length) / 2), 13 - rows.length);
    }
    return c;
  };
  const out = {};
  for (const [id, def] of Object.entries(PLANTS)) {
    out[id] = {
      dry: [0, 1, 2, 3].map((s) => make(def, s, '#b08a62', '#c9a67c')),
      wet: [0, 1, 2, 3].map((s) => make(def, s, '#6e4d38', '#86614a')),
    };
  }
  return out;
}

function drawCentered(ctx, rows, colors) {
  drawArt(ctx, rows, colors, Math.floor((16 - rows[0].length) / 2), Math.floor((16 - rows.length) / 2));
}

/** Icône de la récolte (pour le sac). */
export function drawProductIcon(ctx, id) {
  const def = PLANTS[id];
  drawCentered(ctx, def.icon || def.ripe, def.colors);
}

/** Icône du sachet de graines, avec une pastille de couleur. */
export function drawSeedIcon(ctx, id) {
  drawCentered(ctx, [
    'wwwwwwwwww',
    'ssssssssss',
    'wwwwwwwwww',
    'wwwccccwww',
    'wwccccccww',
    'wwccccccww',
    'wwwccccwww',
    'wwwwggwwww',
    'wwwgggwwww',
    'wwwwwwwwww',
  ], { w: '#f7eedb', s: '#d9c39a', c: PLANTS[id].seedColor, g: '#5fae55' });
}
