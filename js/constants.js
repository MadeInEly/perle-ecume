// =========================================================
// constants.js — réglages globaux du jeu
// Modifie ces valeurs pour changer le "ressenti" du jeu.
// =========================================================

/** Taille d'une tuile en pixels "logiques" (avant agrandissement). */
export const TILE = 16;

/** Durée (en secondes) pour marcher d'une case à la suivante. */
export const WALK_DURATION = 0.25;

/** Durée d'un pas quand on court (Maj ou bouton B maintenu). */
export const RUN_DURATION = 0.13;

/**
 * Temps pendant lequel il faut maintenir une direction APRÈS s'être tourné
 * pour commencer à marcher. Un appui plus court = on se tourne seulement.
 */
export const TURN_DELAY = 0.09;

/** Vitesse d'affichage du texte des dialogues (caractères par seconde). */
export const TEXT_SPEED = 45;

/** Les 4 directions et leur déplacement en cases. */
export const DIRS = {
  up:    { x: 0,  y: -1 },
  down:  { x: 0,  y: 1 },
  left:  { x: -1, y: 0 },
  right: { x: 1,  y: 0 },
};

/** Nom du jeu (affiché dans les dialogues). Change-le librement ! */
export const GAME_NAME = "Perle d'Écume";

/** Durée d'un pas pour les habitants (ils flânent, donc un peu plus lents). */
export const NPC_WALK_DURATION = 0.34;

/** Nombre de cases dans le sac. */
export const INVENTORY_SIZE = 25;

/** Heures (réelles) avant que les fruits repoussent sur un arbre secoué. */
export const FRUIT_REGROW_HOURS = 12;

/** Toutes les combien de secondes de nouveaux objets peuvent apparaître au sol. */
export const SPAWN_INTERVAL = 90;

/** Clé utilisée pour la sauvegarde dans le navigateur (localStorage). */
export const SAVE_KEY = 'perle-ecume-sauvegarde-v1';

/** Sauvegarde automatique toutes les N secondes. */
export const AUTOSAVE_INTERVAL = 15;
