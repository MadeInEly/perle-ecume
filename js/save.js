// =========================================================
// save.js — sauvegarde dans le navigateur (localStorage)
//
// localStorage garde des textes même après avoir fermé le navigateur,
// pour CE site et CE navigateur. On y range la partie en JSON.
// (En coop, à l'étape 3, le monde partagé sera sauvegardé en ligne.)
// =========================================================

import { SAVE_KEY } from './constants.js';

export function saveGame(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: 1, savedAt: Date.now() }));
    return true;
  } catch (e) {
    console.warn('Sauvegarde impossible :', e);
    return false;
  }
}

/** Renvoie la sauvegarde, ou null s'il n'y en a pas (ou si elle est abîmée). */
export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn('Sauvegarde illisible, on repart de zéro :', e);
    return null;
  }
}

export function deleteSave() {
  localStorage.removeItem(SAVE_KEY);
}
