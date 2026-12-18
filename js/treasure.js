// =========================================================
// treasure.js — la chasse au trésor
//
// Une carte au trésor donne un indice (« au nord-est du ponton… »).
// On creuse ensuite avec la touche action : « froid », « tiède »,
// « brûlant »… jusqu'à tomber dessus.
// =========================================================

import { SPAWN } from './map.js';
import { findPath } from './npc.js';
import { FURNITURE } from './workshop.js';

/** Repères utilisés dans les indices : de = texte après la direction. */
function landmarks(map) {
  const names = {
    maison: 'de ta maison', boutique: 'de la boutique', 'maison-bleue': 'de la maison bleue',
    'maison-maelle': 'de chez Maëlle', 'maison-pepin': 'de chez Pépin', 'maison-capucine': 'de chez Capucine', phare: 'du phare',
  };
  const list = map.buildings.filter((b) => names[b.id]).map((b) => ({ x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2, de: names[b.id] }));
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) if (map.objectAt(x, y) === 'bench') list.push({ x, y, de: 'de l’établi' });
  }
  list.push({ x: 28, y: 22, de: 'du ponton' });
  return list;
}

/** Peut-on creuser cette case ? */
export function canDig(world, x, y) {
  const g = world.map.groundAt(x, y);
  return (g === 'sand' || g === 'grass') && world.canDropAt(x, y);
}

/** Choisit une cachette accessible à pied. Renvoie { x, y } ou null. */
export function hideTreasure(world) {
  const { map } = world;
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(Math.random() * map.width), y = Math.floor(Math.random() * map.height);
    if (canDig(world, x, y) && findPath(map, SPAWN.x, SPAWN.y, x, y)) return { x, y };
  }
  return null;
}

/** Phrase de la carte : direction et distance depuis le repère le plus proche. */
export function clueFor(map, t) {
  const far = (l) => Math.hypot(l.x - t.x, l.y - t.y);
  const l = landmarks(map).sort((a, b) => far(a) - far(b))[0];
  const dx = t.x - l.x, dy = t.y - l.y;
  const ns = Math.abs(dy) * 2 >= Math.abs(dx) ? (dy < 0 ? 'nord' : 'sud') : '';
  const eo = Math.abs(dx) * 2 >= Math.abs(dy) ? (dx < 0 ? 'ouest' : 'est') : '';
  const dir = ns && eo ? `au ${ns}-${eo}` : ns ? `au ${ns}` : `à l’${eo}`;
  const d = far(l);
  const how = d <= 3.5 ? 'à quelques pas' : d <= 7 ? 'à une demi-douzaine de pas' : 'à une bonne dizaine de pas';
  return `« ${how[0].toUpperCase()}${how.slice(1)} ${dir} ${l.de}, sous ${map.groundAt(t.x, t.y) === 'sand' ? 'le sable' : 'l’herbe'}… »`;
}

/** Réaction quand on creuse à côté. */
export function warmth(t, x, y) {
  const d = Math.max(Math.abs(t.x - x), Math.abs(t.y - y));
  if (d <= 1) return 'Brûlant ! C’est juste à côté !';
  if (d <= 3) return 'Chaud… Le trésor est tout près.';
  if (d <= 6) return 'Tiède. Tu es sur la bonne piste.';
  return 'Froid… Rien par ici.';
}

/** Un trésor au hasard, de préférence un qu'on n'a pas encore. found = { id: nombre }. */
export function pickTreasure(found) {
  const ids = Object.keys(FURNITURE).filter((id) => FURNITURE[id].kind === 'tresor');
  const least = Math.min(...ids.map((id) => found[id] || 0));
  const pool = ids.filter((id) => (found[id] || 0) === least);
  return pool[Math.floor(Math.random() * pool.length)];
}
