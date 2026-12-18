// =========================================================
// quests.js — les quêtes du jour des habitants
//
// Chaque jour, chaque habitant demande quelque chose. Le choix dépend
// uniquement de la date : tous les joueurs d'une île voient donc les
// mêmes demandes, mais chacun les remplit de son côté.
//
// Pour ajouter une demande : une ligne dans REQUESTS suffit.
//   item, n : ce qu'il faut apporter ; ask : la demande ; thanks : le merci
// =========================================================

import { clock } from './clock.js';

const REQUESTS = {
  maelle: [
    { item: 'coquillage', n: 3, ask: 'Je fabrique un collier géant ! Tu m’apporterais 3 coquillages ?', thanks: 'Ils sont parfaits ! Ce collier sera le plus beau de la marée… plouf !' },
    { item: 'etoile', n: 1, ask: 'Je voudrais dessiner une étoile de mer. Tu pourrais m’en trouver une ?', thanks: 'Quel joli modèle ! Promis, je la remets à l’eau juste après.' },
    { item: 'sardine', n: 1, ask: 'J’ai une de ces envies de sardine… Tu m’en pêcherais une en mer ?', thanks: 'Miam ! Tu pêches presque aussi bien qu’une loutre.' },
    { item: 'galet', n: 3, ask: 'Je m’entraîne aux ricochets. Il me faudrait 3 galets plats !', thanks: 'Bien plats, bien lisses… Mon record va tomber à l’eau. Enfin, tu m’as comprise !' },
    { item: 'coco', n: 2, ask: 'Il paraît qu’une noix de coco, ça flotte. On vérifie ? Il m’en faut 2.', thanks: 'Génial, je lance l’expérience cet après-midi. Pour la science ! Plouf !' },
  ],
  pepin: [
    { item: 'branche', n: 4, ask: 'Ma bibliothèque penche un peu… hmm-hmm. Aurais-tu 4 branches ?', thanks: 'Merci… Mes livres vont enfin se tenir droits.' },
    { item: 'pomme', n: 3, ask: 'Je voudrais préparer une compote. Tu me cueillerais 3 pommes ?', thanks: 'Oh, elles sentent si bon… Je t’en garderai un bol.' },
    { item: 'gardon', n: 1, ask: 'J’écris un poème sur la rivière. J’aimerais voir un gardon de près…', thanks: 'Ses nageoires sont rouges comme un soir d’été. Voilà, j’ai mon premier vers.' },
    { item: 'cloporte', n: 1, ask: 'On dit que les cloportes sont timides, comme moi. Tu m’en présenterais un ?', thanks: 'Bonjour, toi… Je crois que nous allons bien nous entendre.' },
    { item: 'galet', n: 2, ask: 'Le vent fait voler mes pages. Il me faudrait 2 galets pour les tenir.', thanks: 'Voilà des presse-papiers très élégants… hmm-hmm. Merci.' },
  ],
  capucine: [
    { item: 'pomme', n: 4, ask: 'Grande course demain ! Il me faut du carburant : 4 pommes, hop hop !', thanks: 'Avec ça, je fais dix fois le tour de l’île ! Merci, merci !' },
    { item: 'coccinelle', n: 1, ask: 'Des pucerons sur mes salades ! Vite, une coccinelle à la rescousse !', thanks: 'Au travail, petite bête ! Mes salades te remercient, hop hop !' },
    { item: 'carotte', n: 1, ask: 'Je rêve d’une carotte du jardin… Tu m’en ferais pousser une ?', thanks: 'CROUNCH ! Oh là là, c’est la meilleure carotte de toute ma vie !' },
    { item: 'coco', n: 2, ask: 'Je cherche des haltères pour ma gymnastique. 2 noix de coco, ce serait parfait !', thanks: 'Et une, et deux ! Regarde-moi ces muscles !' },
    { item: 'branche', n: 3, ask: 'J’installe un parcours de saut ! Tu me trouverais 3 branches ?', thanks: 'Parfait ! Tu viendras l’essayer ? Hop, hop et re-hop !' },
  ],
};

/** Récompenses possibles. */
const REWARDS = [
  { 'graine-tournesol': 2 },
  { 'graine-fraise': 2 },
  { branche: 5 },
  { 'graine-tulipe': 3 },
  { coquillage: 5 },
  { etoile: 2 },
  { algue: 3 },
];

/** Transforme un texte en nombre, toujours le même pour le même texte. */
export function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h ^ (h >>> 13)) >>> 0;
}

/** La quête du jour d'un habitant : { item, n, ask, thanks, reward }. */
export function questOf(npcId) {
  const pool = REQUESTS[npcId];
  if (!pool) return null;
  const h = hash(clock.dayKey() + npcId);
  const q = pool[h % pool.length];
  let r = Math.floor(h / 97) % REWARDS.length;
  if (REWARDS[r][q.item]) r = (r + 1) % REWARDS.length; // pas la même chose que la demande !
  return { ...q, reward: REWARDS[r] };
}

/** Progression du jour, remise à zéro quand la date change : { day, done: { maelle: true }, bonus }. */
export function questProgress(records) {
  const day = clock.dayKey();
  if (!records.quests || records.quests.day !== day) records.quests = { day, done: {}, bonus: false };
  if (!records.quests.done) records.quests.done = {}; // Firebase ne garde pas les objets vides
  return records.quests;
}

/** Petit « ! » au-dessus d'un habitant qui attend quelque chose (vert = tu as ce qu'il faut). */
export function drawQuestMark(ctx, x, y, ready) {
  ctx.fillStyle = '#3b2f3f';
  ctx.fillRect(x - 2, y - 9, 5, 10);
  ctx.fillStyle = ready ? '#84e070' : '#ffd95a';
  ctx.fillRect(x - 1, y - 8, 3, 5);
  ctx.fillRect(x - 1, y - 2, 3, 2);
}
