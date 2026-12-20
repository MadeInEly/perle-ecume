// =========================================================
// shop.js — la boutique « Le Coquillage »
//
// On y dépense les perles gagnées avec les défis (challenges.js).
//   • Graines  : toujours en vente, prix dans SEED_PRICES
//   • Meubles  : ceux de workshop.js avec kind 'boutique' et un « price » ;
//                quelques-uns chaque jour, les mêmes pour toute l'île
//   • Chapeaux : ceux de look.js avec un « price »
// =========================================================

import { clock } from './clock.js';
import { hash } from './quests.js';
import { ITEMS } from './items.js';
import { FURNITURE } from './workshop.js';
import { HATS, lookFromProfile } from './look.js';
import { buildCharacterFrames } from './sprites.js';
import { audio } from './audio.js';

const SEED_PRICES = { 'graine-carotte': 4, 'graine-tulipe': 4, 'graine-fraise': 6, 'graine-tournesol': 8 };
/** Nombre de meubles en vitrine chaque jour. */
const DAILY_FURNITURE = 4;
const NAME = 'Boutique « Le Coquillage »';

/** Les meubles en vitrine aujourd'hui. */
export function furnitureOfDay() {
  const day = clock.dayKey();
  return Object.keys(FURNITURE).filter((id) => FURNITURE[id].kind === 'boutique')
    .sort((a, b) => hash(day + a) - hash(day + b)).slice(0, DAILY_FURNITURE);
}

/**
 * @param g accès au jeu : { ui, inventory, profile, pearls(), pay(n), hasHat(id), unlockHat(id), wearHat(id), save() }
 */
export function createShop(g) {
  const { ui, inventory } = g;
  const title = (text) => `${text} · ${g.pearls()} perles`;
  let visited = false;

  /** Notre portrait avec le chapeau, pour voir ce qu'il donne avant de l'acheter. */
  function hatPreview(id) {
    const frame = buildCharacterFrames({ ...lookFromProfile(g.profile), hat: id }).down[0];
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    c.getContext('2d').drawImage(frame, 0, 0);
    ui.iconUrls[`chapeau-${id}`] = c.toDataURL();
    return `chapeau-${id}`;
  }

  function open() {
    if (!visited) {
      visited = true;
      ui.showDialog('Un petit mot sur le comptoir : « Sers-toi, et laisse tes perles dans la coquille. Merci ! »', NAME, menu);
    } else menu();
  }

  function menu() {
    ui.openMenu([
      { label: 'Meubles du jour', icon: furnitureOfDay()[0], action: () => list('meubles') },
      { label: 'Chapeaux', icon: hatPreview('marin'), action: () => list('chapeaux') },
      { label: 'Graines', icon: 'graine-tulipe', action: () => list('graines') },
      { label: '✖ Sortir', action: () => ui.closeMenu() },
    ], title('Boutique'));
  }

  function list(kind, selected = 0) {
    const offers = {
      meubles: () => furnitureOfDay().map((id) => ({ kind, id, icon: id, name: ITEMS[id].name, desc: ITEMS[id].desc, price: FURNITURE[id].price })),
      chapeaux: () => HATS.filter((h) => h.price).map((h) => ({ kind, id: h.id, icon: hatPreview(h.id), name: h.name, price: h.price, owned: g.hasHat(h.id) })),
      graines: () => Object.entries(SEED_PRICES).map(([id, price]) => ({ kind, id, icon: id, name: ITEMS[id].name, price })),
    }[kind]();
    ui.openMenu([
      ...offers.map((o, i) => ({
        label: o.owned ? `${o.name} ✔` : `${o.name} : ${o.price}`,
        icon: o.icon,
        disabled: o.owned,
        action: () => detail(o, i),
      })),
      { label: '↩ Retour', action: menu },
    ], title({ meubles: 'Meubles du jour', chapeaux: 'Chapeaux', graines: 'Graines' }[kind]));
    ui.selectMenu(selected);
  }

  function detail(o, i) {
    const missing = o.price - g.pearls();
    ui.openMenu([
      {
        label: missing > 0 ? `Il te manque ${missing} perle${missing > 1 ? 's' : ''}` : `Acheter pour ${o.price} perles`,
        icon: o.icon,
        disabled: missing > 0,
        action: () => buy(o, i),
      },
      { label: '↩ Retour', action: () => list(o.kind, i) },
    ], o.name);
    if (missing > 0) ui.selectMenu(1);
  }

  function buy(o, i) {
    if (g.pearls() < o.price) return;
    if (o.kind === 'chapeaux') {
      if (!g.unlockHat(o.id)) { list(o.kind, i); return; }
      g.pay(o.price);
      audio.sfx('cadeau');
      g.save();
      ui.openMenu([
        { label: 'Le porter maintenant', icon: o.icon, action: () => { g.wearHat(o.id); list(o.kind, i); } },
        { label: 'Plus tard', action: () => list(o.kind, i) },
      ], `À toi : ${o.name} !`);
      return;
    }
    if (!inventory.exchange({}, { [o.id]: 1 })) {
      ui.toast('Ton sac est plein ! Fais un peu de place.');
      audio.sfx('rate');
      return;
    }
    g.pay(o.price);
    audio.sfx('cadeau');
    ui.toast(`+1 ${o.name}`, o.id);
    g.save();
    list(o.kind, i);
  }

  return { open };
}
