// =========================================================
// items.js — la liste des objets du jeu et leurs icônes (16×16)
//
// Pour ajouter un objet : ajoute une entrée dans ITEMS, puis une
// fonction de dessin dans ICON_DRAWERS avec la même clé.
// =========================================================

import { TILE } from './constants.js';
import { FISH, BUGS, drawCreatureIcon } from './creatures.js';
import { PLANTS, drawProductIcon, drawSeedIcon } from './garden.js';
import { FURNITURE, drawFurnitureIcon } from './workshop.js';

export const ITEMS = {
  coquillage: {
    name: 'Coquillage',
    desc: 'Un joli coquillage rose, tout lisse.',
    stack: 10,
  },
  etoile: {
    name: 'Étoile de mer',
    desc: 'Une petite étoile de mer orange. Plutôt rare !',
    stack: 10,
  },
  branche: {
    name: 'Branche',
    desc: 'Une branche bien solide. Elle servira à l’atelier.',
    stack: 10,
  },
  pomme: {
    name: 'Pomme',
    desc: 'Une pomme croquante, cueillie sur l’île.',
    stack: 10,
    edible: true,
  },
  coco: {
    name: 'Noix de coco',
    desc: 'Une noix de coco bien lourde.',
    stack: 10,
    edible: true,
  },
  carte: {
    name: 'Carte au trésor',
    desc: 'Un vieux parchemin avec une croix rouge. Lis-la, puis creuse !',
    stack: 10,
  },
  // Trouvailles de saison (voir seasons.js) et éclats d'étoile (voir stars.js)
  petale: { name: 'Pétales de cerisier', desc: 'Une poignée de printemps, légère comme un souffle.', stack: 10 },
  verre: { name: 'Verre poli', desc: 'La mer l’a roulé pendant des années. Il brille comme un bonbon.', stack: 10 },
  champignon: { name: 'Champignon', desc: 'Son chapeau rouge à pois est bien trop joli pour être mangé.', stack: 10 },
  neige: { name: 'Boule de neige', desc: 'Étonnamment, elle ne fond pas dans ton sac. Mystère.', stack: 10 },
  eclat: { name: 'Éclat d’étoile', desc: 'Tiède et doré. Quelqu’un a dû faire un vœu.', stack: 10 },
  galet: {
    name: 'Galet plat',
    desc: 'Plat et lisse : parfait pour faire des ricochets !',
    stack: 10,
  },
};

// Les poissons et les insectes deviennent aussi des objets.
// live = vivant : on peut le relâcher.
for (const [id, d] of [...Object.entries(FISH), ...Object.entries(BUGS)]) {
  ITEMS[id] = { name: d.name, desc: d.desc, stack: 10, live: !d.notAlive };
}

// Les récoltes du jardin et leurs graines (plant = ce qui pousse quand on la plante)
for (const [id, d] of Object.entries(PLANTS)) {
  ITEMS[id] = { name: d.name, desc: d.desc, stack: 10, edible: !!d.edible };
  ITEMS['graine-' + id] = { name: d.seedName, desc: 'À planter dans l’herbe, puis à arroser.', stack: 10, plant: id };
}

// Les meubles : solid = on ne marche pas dessus une fois posé
for (const [id, d] of Object.entries(FURNITURE)) {
  ITEMS[id] = { name: d.name, desc: d.desc, stack: 10, furniture: true, solid: !d.flat, glow: !!d.glow };
}

/** Quel fruit donne chaque type d'arbre. */
export const TREE_FRUIT = { tree: 'pomme', palm: 'coco' };

// ---------------------------------------------------------
// Dessin des icônes
// ---------------------------------------------------------

const OUTLINE = '#3b2f3f';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Contour automatique de 1 pixel (même principe que dans sprites.js). */
function outline(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const d = ctx.getImageData(0, 0, w, h).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  ctx.fillStyle = OUTLINE;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

const ICON_DRAWERS = {
  coquillage(ctx) {
    // Éventail : un demi-disque avec des stries
    for (let y = 4; y <= 10; y++) {
      for (let x = 2; x <= 13; x++) {
        const dx = x + 0.5 - 8, dy = y + 0.5 - 10.5;
        if (dx * dx + dy * dy <= 36) px(ctx, x, y, 1, 1, '#f6a5c0');
      }
    }
    for (const x of [5, 8, 11]) px(ctx, x, 5, 1, 6, '#d97f9c');
    px(ctx, 6, 11, 5, 2, '#e38fab');
    px(ctx, 6, 5, 1, 2, '#fde0ea');
  },
  etoile(ctx) {
    const c = '#f4a25a', l = '#ffd08a';
    px(ctx, 6, 6, 4, 4, c);           // centre
    px(ctx, 7, 2, 2, 4, c);           // bras du haut
    px(ctx, 2, 7, 4, 2, c);           // bras gauche
    px(ctx, 10, 7, 4, 2, c);          // bras droit
    px(ctx, 4, 10, 2, 2, c); px(ctx, 3, 12, 2, 1, c);   // bras bas-gauche
    px(ctx, 10, 10, 2, 2, c); px(ctx, 11, 12, 2, 1, c); // bras bas-droit
    px(ctx, 7, 7, 1, 1, l); px(ctx, 8, 4, 1, 1, l); px(ctx, 4, 7, 1, 1, l); px(ctx, 11, 8, 1, 1, l);
  },
  branche(ctx) {
    for (let i = 0; i < 10; i++) px(ctx, 3 + i, 12 - i, 2, 2, '#9a6a45');
    for (let i = 0; i < 10; i++) px(ctx, 4 + i, 12 - i, 1, 1, '#b5835a');
    px(ctx, 7, 6, 1, 3, '#9a6a45');   // petite brindille
    px(ctx, 5, 5, 3, 2, '#62b05a');   // feuille
    px(ctx, 5, 5, 1, 1, '#84c96c');
  },
  pomme(ctx) {
    circle(ctx, 8, 9.5, 4.6, '#e4574f');
    px(ctx, 5, 7, 2, 2, '#f39a8f');
    px(ctx, 8, 3, 1, 3, '#76502f');
    px(ctx, 9, 3, 2, 2, '#62b05a');
  },
  coco(ctx) {
    circle(ctx, 8, 9, 5, '#7a4e2e');
    px(ctx, 6, 6, 2, 1, '#9a6a45');
    px(ctx, 7, 8, 1, 1, '#4a2e1c'); px(ctx, 9, 8, 1, 1, '#4a2e1c'); px(ctx, 8, 10, 1, 1, '#4a2e1c');
  },
};

ICON_DRAWERS.carte = (ctx) => {
  px(ctx, 2, 3, 12, 10, '#f1deb0');
  px(ctx, 2, 3, 2, 10, '#d9bd84');
  px(ctx, 12, 3, 2, 10, '#d9bd84');
  for (const [x, y] of [[5, 10], [6, 9], [7, 7]]) px(ctx, x, y, 1, 1, '#8a5a3a'); // pointillés
  for (const [x, y] of [[8, 4], [10, 4], [9, 5], [8, 6], [10, 6]]) px(ctx, x, y, 1, 1, '#e4574f'); // croix
};
ICON_DRAWERS.petale = (ctx) => {
  for (const [x, y] of [[3, 4], [9, 3], [6, 8], [11, 9], [3, 11]]) {
    px(ctx, x, y, 3, 2, '#f3a9c4');
    px(ctx, x, y, 2, 1, '#fbd0df');
  }
};
ICON_DRAWERS.verre = (ctx) => {
  px(ctx, 4, 5, 7, 7, '#6fcab5');
  px(ctx, 3, 7, 10, 4, '#6fcab5');
  px(ctx, 5, 6, 4, 2, '#c4f0e4');
  px(ctx, 5, 11, 6, 1, '#4ba392');
};
ICON_DRAWERS.champignon = (ctx) => {
  px(ctx, 6, 9, 4, 5, '#fff1d8');
  px(ctx, 9, 9, 1, 5, '#dcc7a2');
  px(ctx, 4, 3, 8, 2, '#e4574f');
  px(ctx, 2, 5, 12, 4, '#e4574f');
  for (const [x, y] of [[4, 6], [8, 4], [11, 6]]) px(ctx, x, y, 2, 2, '#fff6e6');
};
ICON_DRAWERS.neige = (ctx) => {
  circle(ctx, 8, 9, 4.8, '#f8fcfe');
  px(ctx, 5, 12, 6, 1, '#c7d8e5');
  px(ctx, 10, 9, 2, 3, '#dbe8f1');
};
ICON_DRAWERS.eclat = (ctx) => {
  px(ctx, 7, 2, 2, 12, '#ffd95a');
  px(ctx, 2, 7, 12, 2, '#ffd95a');
  px(ctx, 5, 5, 6, 6, '#ffe99a');
  px(ctx, 7, 7, 2, 2, '#ffffff');
};
ICON_DRAWERS.galet = (ctx) => {
  px(ctx, 4, 8, 8, 5, '#a9adbf');
  px(ctx, 2, 9, 12, 3, '#a9adbf');
  px(ctx, 5, 9, 5, 1, '#d5d8e3');
  px(ctx, 4, 12, 8, 1, '#888da3');
};

// La perle n'est pas un objet du sac : elle sert de monnaie (carnet, boutique)
ICON_DRAWERS.perle = (ctx) => {
  circle(ctx, 8, 8, 5, '#e9eef8');
  px(ctx, 5, 5, 3, 2, '#ffffff');
  px(ctx, 9, 10, 2, 2, '#c3b5dc');
  px(ctx, 7, 12, 3, 1, '#f3c1d4');
};

for (const id of Object.keys(PLANTS)) {
  ICON_DRAWERS[id] = (ctx) => drawProductIcon(ctx, id);
  ICON_DRAWERS['graine-' + id] = (ctx) => drawSeedIcon(ctx, id);
}
for (const id of Object.keys(FURNITURE)) ICON_DRAWERS[id] = (ctx) => drawFurnitureIcon(ctx, id);

/** Crée toutes les icônes : { coquillage: canvas, ... } */
export function buildItemIcons() {
  const icons = {};
  for (const id of [...Object.keys(ITEMS), 'perle']) {
    const c = document.createElement('canvas');
    c.width = TILE;
    c.height = TILE;
    const draw = ICON_DRAWERS[id] || ((ctx) => drawCreatureIcon(ctx, id));
    draw(c.getContext('2d'));
    outline(c);
    icons[id] = c;
  }
  return icons;
}
