// =========================================================
// challenges.js — les défis du jour, les perles et l'album
//
// Chaque jour, trois défis sont tirés : un par groupe (facile, moyen,
// difficile). Le tirage dépend de la date : tous les joueurs d'une île
// ont les mêmes, mais chacun avance et gagne ses perles de son côté.
//
// Pour ajouter un défi : une ligne dans CHALLENGES suffit, avec un
// « kind » déjà signalé par le jeu (voir les appels à track() dans game.js).
// =========================================================

import { clock } from './clock.js';
import { hash } from './quests.js';
import { ITEMS } from './items.js';
import { FISH, BUGS } from './creatures.js';
import { PLANTS } from './garden.js';
import { FURNITURE } from './workshop.js';

/** Perles gagnées par défi de chaque groupe, puis bonus si les trois sont faits. */
const REWARDS = [10, 15, 20];
export const DAILY_BONUS = 25;
/** Perles pour une quête d'habitant, et pour une page d'album terminée. */
export const QUEST_PEARLS = 10;
export const PAGE_PEARLS = 60;

/** kind : l'action comptée ; goal : combien de fois. */
const CHALLENGES = [
  [ // facile
    { id: 'ramasse', kind: 'ramasse', goal: 8, text: 'Ramasse 8 trouvailles par terre' },
    { id: 'arbres', kind: 'arbre', goal: 5, text: 'Secoue 5 arbres différents' },
    { id: 'balade', kind: 'pas', goal: 300, text: 'Promène-toi : 300 pas' },
    { id: 'bonjour', kind: 'parle', goal: 3, text: 'Dis bonjour à 3 habitants' },
  ],
  [ // moyen
    { id: 'peche', kind: 'peche', goal: 3, text: 'Pêche 3 poissons' },
    { id: 'mer', kind: 'peche-mer', goal: 2, text: 'Pêche 2 poissons en mer' },
    { id: 'riviere', kind: 'peche-riviere', goal: 2, text: 'Pêche 2 poissons dans la rivière' },
    { id: 'filet', kind: 'insecte', goal: 2, text: 'Attrape 2 insectes' },
    { id: 'jardin', kind: 'jardin', goal: 3, text: 'Plante ou arrose 3 fois' },
  ],
  [ // difficile
    { id: 'ricochets', kind: 'ricochet', goal: 12, text: 'Fais 12 ricochets en tout' },
    { id: 'atelier', kind: 'fabrique', goal: 1, text: 'Fabrique un objet à l’atelier' },
    { id: 'quetes', kind: 'quete', goal: 2, text: 'Aide 2 habitants' },
    { id: 'gros', kind: 'gros-poisson', goal: 1, text: 'Pêche un poisson de 35 cm ou plus' },
    { id: 'fete', kind: 'evenement', goal: 1, text: 'Participe à un concours ou à une course' },
  ],
];

/** Les trois défis d'aujourd'hui : [{ id, kind, goal, text, reward }]. */
export function challengesOfDay() {
  const day = clock.dayKey();
  return CHALLENGES.map((group, i) => ({ ...group[hash(`${day}-defi-${i}`) % group.length], reward: REWARDS[i] }));
}

/** Progression du jour, remise à zéro quand la date change : { day, n: { defi: 2 }, seen, bonus }. */
export function dailyProgress(records) {
  const day = clock.dayKey();
  if (!records.daily || records.daily.day !== day) records.daily = { day, bonus: false };
  const d = records.daily;
  d.n = d.n || {};       // Firebase ne garde pas les objets vides
  d.seen = d.seen || {};
  return d;
}

/**
 * Une action vient d'avoir lieu.
 * @param n   de combien on avance (négatif : on annule)
 * @param key pour les défis « différents » : la même clé ne compte qu'une fois
 * @returns la liste des défis qui viennent d'être réussis, ou null si rien n'a bougé
 */
export function advance(records, kind, n = 1, key = null) {
  const progress = dailyProgress(records);
  const list = challengesOfDay().filter((c) => c.kind === kind && (progress.n[c.id] || 0) < c.goal);
  if (!list.length) return null;
  if (key) {
    const k = `${kind}-${key}`;
    if (progress.seen[k]) return null;
    progress.seen[k] = true;
  }
  return list.filter((c) => {
    progress.n[c.id] = Math.min(c.goal, Math.max(0, (progress.n[c.id] || 0) + n));
    return progress.n[c.id] >= c.goal;
  });
}

/** Combien de défis du jour sont réussis ? */
export function challengesDone(records) {
  const progress = dailyProgress(records);
  return challengesOfDay().filter((c) => (progress.n[c.id] || 0) >= c.goal).length;
}

// ---------------------------------------------------------
// L'album de collection
// ---------------------------------------------------------

const fishOf = (where) => Object.keys(FISH).filter((id) => FISH[id].where === where);

/** Les pages de l'album. Une nouvelle espèce s'y ajoute toute seule. */
export const ALBUM = [
  { id: 'mer', name: 'Poissons de mer', items: fishOf('mer') },
  { id: 'riviere', name: 'Poissons de rivière', items: fishOf('riviere') },
  { id: 'insectes', name: 'Insectes', items: Object.keys(BUGS) },
  { id: 'recoltes', name: 'Fruits et récoltes', items: ['pomme', 'coco', ...Object.keys(PLANTS)] },
  { id: 'trouvailles', name: 'Trouvailles', items: ['coquillage', 'etoile', 'galet', 'algue', 'petale', 'verre', 'champignon', 'neige', 'eclat'] },
  { id: 'tresors', name: 'Trésors', items: Object.keys(FURNITURE).filter((id) => FURNITURE[id].kind === 'tresor') },
];
const ALBUM_IDS = new Set(ALBUM.flatMap((p) => p.items));

/** A-t-on déjà eu cet objet ? (les anciens records comptent aussi) */
export function known(records, id) {
  return !!((records.album && records.album[id]) || (records.fish && records.fish[id]) || (records.found && records.found[id]));
}

/** Ajoute à l'album tout ce qui est nouveau dans cette liste. Renvoie les nouveautés. */
export function discover(records, ids) {
  const fresh = [...new Set(ids)].filter((id) => ALBUM_IDS.has(id) && !known(records, id));
  if (fresh.length) records.album = { ...records.album, ...Object.fromEntries(fresh.map((id) => [id, true])) };
  return fresh;
}

/** Les pages complètes dont la récompense n'a pas encore été donnée. */
export function pagesToReward(records) {
  const paid = records.albumPaid || {};
  return ALBUM.filter((p) => !paid[p.id] && p.items.every((id) => known(records, id)));
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const PLACES = { fleurs: 'Près des fleurs', arbre: 'Sur les arbres', herbe: 'Dans l’herbe', eau: 'Au bord de l’eau' };
const HINTS = {
  pomme: 'Secoue un arbre', coco: 'Secoue un palmier', coquillage: 'Sur la plage', etoile: 'Sur la plage, plutôt rare',
  galet: 'Sur la plage', algue: 'Parfois au bout de ta ligne', petale: 'Au pied des arbres, au printemps', verre: 'Sur la plage, en été',
  champignon: 'Au pied des arbres, en automne', neige: 'Dans l’herbe, en hiver', eclat: 'Fais un vœu une nuit d’étoiles filantes',
};

/** Un indice pour trouver un objet qu'on n'a pas encore. */
export function hintFor(id) {
  if (HINTS[id]) return `${HINTS[id]}.`;
  if (PLANTS[id]) return 'À faire pousser dans ton jardin.';
  const def = FISH[id] || BUGS[id];
  if (!def) return 'Avec une carte au trésor et une pelle.';
  let text = FISH[id] ? (def.where === 'mer' ? 'En mer' : 'Dans la rivière') : PLACES[def.place];
  if (def.hours) text += ', ' + def.hours.map(([a, b]) => `de ${a} h à ${b} h`).join(' et ');
  if (def.months) text += `, de ${MONTHS[def.months[0] - 1]} à ${MONTHS[def.months[1] - 1]}`.replace('de avril', 'd’avril').replace('de août', 'd’août').replace('de octobre', 'd’octobre');
  return `${text}.`;
}

export const itemName = (id) => ITEMS[id].name;
