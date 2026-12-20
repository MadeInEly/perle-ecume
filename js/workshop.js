// =========================================================
// workshop.js — l'atelier : meubles, décorations et recettes
//
// Pour ajouter un meuble : une entrée dans FURNITURE suffit, il apparaît
// tout seul dans le menu de l'établi et dans le sac.
//   needs : ingrédients { identifiant de l'objet : quantité }
//   kind  : 'meuble', 'deco' ou 'saison' (page du menu), 'tresor' (ne se fabrique
//           pas : on le trouve en creusant), 'prix' (à gagner, voir events.js)
//           ou 'boutique' (en vente contre des perles : price, voir shop.js)
//   flat  : posé à plat (on marche dessus), comme un tapis
//   glow  : éclaire la nuit
//   art   : dessin, 1 caractère = 1 pixel (16×16 maximum, en gardant
//           1 pixel libre autour pour le contour)
// =========================================================

import { drawArt } from './creatures.js';

/** Couleurs communes : bois (w, l clair, d foncé), pierre (k, m)… */
const C = {
  w: '#a8744a', l: '#d3a273', d: '#6b452c',
  k: '#a9adbf', m: '#8f94aa', n: '#fff6e6',
  r: '#e4574f', b: '#6fa8dc', g: '#5fae55', y: '#f7c948', p: '#f07a9c', o: '#f08a3c',
  q: '#ffd0dd', t: '#cf7650', u: '#e59a74', v: '#7cc4d8', c: '#6bb8b0', a: '#5fa36a', f: '#3f7d55', z: '#4d5590',
};

export const FURNITURE = {
  tabouret: {
    name: 'Tabouret', desc: 'Petit, solide, et toujours prêt à rendre service.',
    kind: 'meuble', needs: { branche: 3 },
    art: ['..llllllll..', '.llllllllll.', '.wwwwwwwwww.', '..wd....dw..', '..w......w..', '..wddddddw..', '..w......w..', '..w......w..'],
  },
  chaise: {
    name: 'Chaise', desc: 'Parfaite pour regarder passer les nuages.',
    kind: 'meuble', needs: { branche: 4 },
    art: ['.wwwwwwww.', '.wllllllw.', '.wwwwwwww.', '.w.w..w.w.', '.wwwwwwww.', '.w......w.', '.llllllll.', '.llllllll.', '.wwwwwwww.', '.w......w.', '.w......w.', '.w......w.'],
  },
  table: {
    name: 'Table', desc: 'Assez grande pour un goûter à quatre.',
    kind: 'meuble', needs: { branche: 5 },
    art: ['.llllllllllll.', 'llllllllllllll', 'llllllllllllll', 'wwwwwwwwwwwwww', '.ww.dddddd.ww.', '.ww........ww.', '.ww........ww.', '.ww........ww.', '.ww........ww.'],
  },
  etagere: {
    name: 'Étagère', desc: 'Pour ranger des livres, ou des cailloux préférés.',
    kind: 'meuble', needs: { branche: 4, galet: 2 },
    art: ['wwwwwwwwwwww', 'wdrdbdggdydw', 'wrrdbbggdyyw', 'wrrdbbggdyyw', 'wllllllllllw', 'wddkddbbdddw', 'wdkkkdbbdpdw', 'wllllllllllw', 'wdppddddkkdw', 'wdppdoodkkdw', 'wwwwwwwwwwww', 'w..........w'],
  },
  lit: {
    name: 'Lit douillet', desc: 'Il sent le bois neuf et le tournesol séché.',
    kind: 'meuble', needs: { branche: 6, tournesol: 2 },
    art: ['wwwwwwwwwwww', 'wllllllllllw', 'wwwwwwwwwwww', 'wnnnnnnnnnnw', 'wnnnnnnnnnnw', 'wccccccccccw', 'wvvvvvvvvvvw', 'wccccccccccw', 'wccccccccccw', 'wvvvvvvvvvvw', 'wccccccccccw', 'wccccccccccw', 'wwwwwwwwwwww', 'w..........w'],
  },
  lampe: {
    name: 'Lampe coquillage', desc: 'Une lumière toute douce. Elle s’allume quand la nuit tombe.',
    kind: 'deco', needs: { coquillage: 3, branche: 1 }, glow: true,
    art: ['...pppppp...', '..ppqppqpp..', '.ppqppppqpp.', '.pppqppqppp.', '..yyyyyyyy..', '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....', '.....ww.....', '...wwwwww...'],
  },
  'pot-tulipe': {
    name: 'Pot de tulipe', desc: 'Un petit bout de printemps à emporter partout.',
    kind: 'deco', needs: { tulipe: 1, galet: 2 },
    art: ['..p.p.p..', '..ppqpp..', '..ppqpp..', '...ppp...', '....g....', '.g..g.g..', '..ggggg..', 'ttttttttt', '.ttttttt.', '.tuuuuut.', '.ttttttt.', '..ttttt..'],
  },
  bouquet: {
    name: 'Bouquet', desc: 'Tournesol et tulipe : ils s’entendent à merveille.',
    kind: 'deco', needs: { tulipe: 1, tournesol: 1, branche: 1 },
    art: ['..y...p..', '.yty.ppp.', '..y..ppp.', '.y.g..p..', 'yty.g.g..', '.y.ggg...', '..vvvvv..', '...vvv...', '..vvvvv..', '.vnnvvvv.', '.vnvvvvv.', '.vvvvvvv.', '..vvvvv..'],
  },
  tapis: {
    name: 'Tapis d’algues', desc: 'Tressé à la main. Il sent un peu la marée.',
    kind: 'deco', needs: { algue: 3 }, flat: true,
    art: ['ffffffffffffff', 'faaaaaaaaaaaaf', 'fannnnnnnnnnaf', 'fanaaaaaaaanaf', 'fanaaynnyaanaf', 'fanaannnnaanaf', 'fanaaynnyaanaf', 'fanaaaaaaaanaf', 'fannnnnnnnnnaf', 'faaaaaaaaaaaaf', 'ffffffffffffff'],
  },
  cairn: {
    name: 'Cairn', desc: 'Cinq galets en équilibre. Surtout, ne pas éternuer.',
    kind: 'deco', needs: { galet: 5 },
    art: ['....kkk....', '...knnkk...', '..kkkkkkk..', '...mmmmm...', '..mkkmmmm..', '.mmmmmmmmm.', '..kkkkkkk..', '.knnnkkkkk.', 'kkkkkkkkkkk', 'kkkkkkkkkkk'],
  },
  panier: {
    name: 'Panier de fruits', desc: 'Un goûter qui fait aussi très joli.',
    kind: 'deco', needs: { pomme: 2, fraise: 2, branche: 2 },
    art: ['.....dd.....', '...dd..dd...', '..d......d..', '.drr.gg.ood.', '.rrrrrrroorr', 'wwwwwwwwwwww', 'wlwlwlwlwlww', '.wwlwlwlwlw.', '.wlwlwlwlww.', '..wwwwwwww..'],
  },

  // --- Saisons et étoiles ---
  cerisier: {
    name: 'Petit cerisier', desc: 'Il reste en fleurs toute l’année. Ne lui demande pas comment.',
    kind: 'saison', needs: { petale: 4, branche: 1, galet: 1 },
    art: ['...pqqp....', '..pqqppqp..', '.ppqpppqqp.', '.pppppqppp.', '..pp.w.pp..', '.....ww....', '....ww.....', '....ww.....', 'kkkkkkkkkkk', '.mmmmmmmmm.', '..mmmmmmm..'],
  },
  vitrail: {
    name: 'Lanterne de verre', desc: 'La nuit, elle éclaire comme un coucher de soleil sous l’eau.',
    kind: 'saison', needs: { verre: 4, branche: 1 }, glow: true,
    art: ['....ww....', '...w..w...', '..wwwwww..', '.wcvcvccw.', '.wvnncvvw.', '.wcnyycvw.', '.wvcyyvcw.', '.wcvcvccw.', '.wwwwwwww.', '..w....w..'],
  },
  'tabouret-champi': {
    name: 'Tabouret champignon', desc: 'Moelleux. Un lutin l’a peut-être déjà réservé.',
    kind: 'saison', needs: { champignon: 4 },
    art: ['...rrrrrr...', '.rrnnrrrrrr.', 'rrrnnrrrnnrr', 'rnrrrrrrnnrr', 'rrrrrnnrrrrr', '.rrrrnnrrrr.', '...nnnnnn...', '...nnnnnu...', '...nnnnnu...', '..nnnnnnuu..'],
  },
  bonhomme: {
    name: 'Bonhomme de neige', desc: 'Il adore l’hiver, mais il supporte très bien l’été.',
    kind: 'saison', needs: { neige: 4, carotte: 1 },
    art: ['...dddddd...', '...dddddd...', '..dddddddd..', '...nnnnnn...', '...ndnndn...', '...nnoonn...', '...nnnnnn...', '..rrrrrrrr..', '..nnnnnrrn..', '.nnnndnrnnn.', '.nnnnnnnnnn.', '.nnnndnnnnn.', '..nnnnnnnn..'],
  },
  'lampe-etoile': {
    name: 'Lampe étoile', desc: 'Elle garde un vœu au chaud, et veille toute la nuit.',
    kind: 'saison', needs: { eclat: 3, branche: 1 }, glow: true,
    art: ['.....yy.....', '.....yy.....', '....yyyy....', 'yyyyynnyyyyy', '.yyynnnnyyy.', '..yynnnnyy..', '..yyynnyyy..', '..yyyyyyyy..', '.yyyy..yyyy.', '.yy..ww..yy.', '.....ww.....', '...wwwwww...'],
  },
  'tapis-nuit': {
    name: 'Tapis de nuit', desc: 'Un morceau de ciel à poser au pied du lit.',
    kind: 'saison', needs: { eclat: 2, algue: 2 }, flat: true,
    art: ['yyyyyyyyyyyyyy', 'yzzzzzzzzzzzzy', 'yzzyzzzzzzyzzy', 'yzzzzzyyzzzzzy', 'yzzzzyyyyzzzzy', 'yzzzyyyyyyzzzy', 'yzzzzyyyyzzzzy', 'yzzzzzyyzzzzzy', 'yzzyzzzzzzyzzy', 'yzzzzzzzzzzzzy', 'yyyyyyyyyyyyyy'],
  },

  // --- En vente à la boutique ---
  fauteuil: {
    name: 'Fauteuil moelleux', desc: 'On s’y assoit cinq minutes, on se relève deux heures plus tard.', kind: 'boutique', price: 80,
    art: ['..cccccccc..', '.cvvvvvvvvc.', '.cvcvvvvcvc.', '.cvvvvvvvvc.', '.cvcvvvvcvc.', 'cccvvvvvvccc', 'cvcccccccccv', 'cvcvvvvvvccv', 'cvcvvvvvvccv', 'cccccccccccc', 'cccccccccccc', '.ww......ww.'],
  },
  phonographe: {
    name: 'Phonographe', desc: 'Son pavillon a la forme d’une fleur. Il connaît toutes les chansons de marins.', kind: 'boutique', price: 120,
    art: ['.yyyy.......', 'yoooyyy.....', 'yooooyyyy...', 'yoooyyy.yy..', '.yyyy....y..', '.........y..', '..dddddd.y..', '.dkkkkkkdy..', 'wwwwwwwwwwww', 'wllllllllllw', 'wllwyywllllw', 'wwwwwwwwwwww', '.w........w.'],
  },
  horloge: {
    name: 'Horloge de bord', desc: 'Elle retarde un peu, mais toujours avec élégance.', kind: 'boutique', price: 90,
    art: ['...yyyy...', '.wwwwwwww.', 'wwnnnnnnww', 'wnnndnnnnw', 'wnnndnnnnw', 'wnnnddrnnw', 'wwnnnnnnww', '.wwwwwwww.', '.wddddddw.', '.wddyyddw.', '.wddyyddw.', '.wddddddw.', 'wwwwwwwwww'],
  },
  parasol: {
    name: 'Parasol rayé', desc: 'De l’ombre à emporter. Le sable n’est pas fourni.', kind: 'boutique', price: 60,
    art: ['......rr......', '...rrnnrrnn...', '..rrnnnrrnnn..', '.rrrnnnrrrnnn.', 'rrrnnnnrrrnnnn', 'r..n..rr..n..n', '......ww......', '......ww......', '......ww......', '......ww......', '......ww......', '......ww......', '....kkkkkk....'],
  },
  aquarium: {
    name: 'Aquarium', desc: 'Deux poissons de bois y tournent en rond. Très peu d’entretien.', kind: 'boutique', price: 110,
    art: ['kkkkkkkkkkkk', 'kvvvvvvvvvvk', 'kvbbbbbbbbbk', 'kbbbbboobobk', 'kbgbbooooobk', 'kbgbbboobobk', 'kbggbbbbbbbk', 'kbbgyybbbgbk', 'kbggyyybbggk', 'kllllllllllk', 'kkkkkkkkkkkk', '.ww......ww.'],
  },
  globe: {
    name: 'Globe terrestre', desc: 'L’île n’y figure pas. Quelqu’un l’a ajoutée au crayon.', kind: 'boutique', price: 100,
    art: ['....yyyy..', '..bbbbggy.', '.bggbbgggy', '.bgggbbggy', 'bbggbbbbby', 'bbbgbbggby', '.bbbbgggy.', '.bbbbbgby.', '..bbbbyy..', '....yy....', '....ww....', '..wwwwww..'],
  },
  'lampe-meduse': {
    name: 'Lampe méduse', desc: 'Elle flotte presque, et brille dès que la nuit tombe.', kind: 'boutique', price: 130, glow: true,
    art: ['...qqqqqq...', '..qqnnqqqq..', '.qqnnqqqqqq.', '.qqqqqqqqqq.', 'pqqqqqqqqqqp', 'pppppppppppp', '.p.q.pp.q.p.', '.p.q.p..q.p.', '..p.q.p.q...', '..p.q.p..q..', '....q....q..', '.kkkkkkkkkk.'],
  },
  'tapis-vague': {
    name: 'Tapis vague', desc: 'Marée haute dans le salon, mais les pieds au sec.', kind: 'boutique', price: 70, flat: true,
    art: ['nnnnnnnnnnnnnn', 'nbbbbbbbbbbbbn', 'nbvvbbbvvbbbvn', 'nvbbvbvbbvbvbn', 'nbbbbvbbbbvbbn', 'nbvvbbbvvbbbvn', 'nvbbvbvbbvbvbn', 'nbbbbvbbbbvbbn', 'nbbbbbbbbbbbbn', 'nnnnnnnnnnnnnn'],
  },

  // --- Prix à gagner ---
  'coupe-peche': {
    name: 'Coupe de pêche', desc: 'Premier prix du concours. Elle brille autant qu’une sardine.', kind: 'prix',
    art: ['.yyyyyyyyyy.', 'y.ynyyyyyy.y', 'y.ynybbyyy.y', 'y.yybbbbyy.y', '.yyyybbyyyy.', '...yyyyyy...', '....yyyy....', '.....yy.....', '.....yy.....', '...wwwwww...', '...wwwwww...'],
  },
  'coupe-crabe': {
    name: 'Coupe des crabes', desc: 'Gagnée en marchant de travers, mais avec panache.', kind: 'prix',
    art: ['.yyyyyyyyyy.', 'y.yryyyyry.y', 'y.yyrrrryy.y', 'y.yrrrrrry.y', '.yyyryyryyy.', '...yyyyyy...', '....yyyy....', '.....yy.....', '.....yy.....', '...wwwwww...', '...wwwwww...'],
  },

  // --- Trésors : impossibles à fabriquer ---
  ancre: {
    name: 'Vieille ancre', desc: 'Elle a dû retenir un bien grand bateau.', kind: 'tresor',
    art: ['....kkk....', '....k.k....', '....kkk....', '.kkkkkkkkk.', '....kmk....', '....kmk....', 'k...kmk...k', 'kk..kmk..kk', '.kk.kmk.kk.', '..kkkkkkk..', '....kkk....'],
  },
  coffre: {
    name: 'Coffre de corsaire', desc: 'Vide, mais il sent encore l’aventure.', kind: 'tresor',
    art: ['..wwwwwwww..', '.wllllllllw.', 'wllllllllllw', 'yyyyyyyyyyyy', 'wwwwwyywwwww', 'wlllwyywlllw', 'wllllwwllllw', 'wllllllllllw', 'yyyyyyyyyyyy'],
  },
  'longue-vue': {
    name: 'Longue-vue', desc: 'En plissant l’œil, on aperçoit presque l’île d’en face.', kind: 'tresor',
    art: ['.........yy.', '.......kkyy.', '.....wwkk...', '...yyww.....', '..kkyy......', '..kk.d......', '....ddd.....', '...d.d.d....', '..d..d..d...', '.d...d...d..'],
  },
  gouvernail: {
    name: 'Gouvernail', desc: 'Cap sur le goûter, moussaillon !', kind: 'tresor',
    art: ['.....w.....', '.w..www..w.', '..wwlllww..', '.wwl.w.lww.', '.wl..w..lw.', 'wwwwwywwwww', '.wl..w..lw.', '.wwl.w.lww.', '..wwlllww..', '.w..www..w.', '.....w.....'],
  },
};

export function drawFurnitureIcon(ctx, id) {
  const { art } = FURNITURE[id];
  // Posé en bas de la case, pour que ça ne flotte pas au-dessus du sol
  const y = FURNITURE[id].flat ? Math.floor((16 - art.length) / 2) : 15 - art.length;
  drawArt(ctx, art, C, Math.floor((16 - art[0].length) / 2), y);
}

/** Dessin de l'établi (objet de la carte, caractère E dans map.js). */
export function drawBench(ctx) {
  drawArt(ctx, [
    '...kkkk.......',
    '...kkkk...nn..',
    '.....w...nkk..',
    '.lllllwllkkll.',
    'llllllllllllll',
    'wwwwwwwwwwwwww',
    '.wwddddddddww.',
    '.ww........ww.',
    '.wwllllllllww.',
    '.ww........ww.',
    '.ww........ww.',
  ], C, 1, 4);
}

/** Le sac contient-il tous les ingrédients ? */
export function canCraft(inventory, id) {
  return Object.entries(FURNITURE[id].needs).every(([item, n]) => inventory.count(item) >= n);
}

/** Fabrique l'objet. Renvoie faux (sans rien consommer) s'il n'y a pas la place. */
export function craft(inventory, id) {
  if (!canCraft(inventory, id)) return false;
  return inventory.exchange(FURNITURE[id].needs, { [id]: 1 });
}
