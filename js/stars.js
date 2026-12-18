// =========================================================
// stars.js — les étoiles filantes
//
// Certaines nuits (environ une sur trois), le ciel est plein d'étoiles
// filantes. Les autres nuits, il en passe une de temps en temps.
// Touche action pendant qu'une étoile passe = un vœu ; au matin, un
// éclat d'étoile par vœu attend sur la plage.
//
// Le passage des étoiles se calcule avec l'heure : en coop, tout le
// monde les voit donc presque au même moment, sans rien envoyer.
// 🧪 Pour tester : ?heure=23&etoiles=1
// =========================================================

import { clock, hourInRange } from './clock.js';
import { hash } from './quests.js';

export const MAX_WISHES = 5;      // vœux par nuit
const SLOT = 9;                   // une étoile possible toutes les 9 secondes
const DURATION = 2.2;             // durée du passage, en secondes
const forced = new URLSearchParams(window.location.search).has('etoiles');

export const isNight = () => hourInRange(clock.hour(), 21, 5);

/** Une nuit va du soir au matin : elle garde le même nom après minuit. */
export function nightKey() {
  const d = new Date(clock.now() - 12 * 3600 * 1000);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Est-ce une grande nuit d'étoiles filantes ? */
export function isStarNight() {
  return isNight() && (forced || hash('etoiles' + nightKey()) % 3 === 0);
}

/** L'étoile en train de passer : { id, t (0 à 1), seed }, ou null. */
export function currentStar() {
  if (!isNight()) return null;
  const s = clock.now() / 1000;
  const id = Math.floor(s / SLOT);
  const seed = hash('filante' + id);
  if (seed % 100 >= (isStarNight() ? 75 : 5)) return null;
  const t = (s - id * SLOT) / DURATION;
  return t < 1 ? { id, t, seed } : null;
}

/** Traînée lumineuse en diagonale, en haut de l'écran. */
export function drawStar(ctx, w, h) {
  const star = currentStar();
  if (!star) return;
  const { t, seed } = star;
  const dir = seed & 256 ? 1 : -1;
  const len = Math.min(w * 0.7, 190);
  const x0 = w * (0.4 + ((seed >>> 10) % 20) / 100) - (dir * len) / 2;
  const y0 = h * 0.06 + ((seed >>> 16) % 30);
  const x = x0 + dir * len * t, y = y0 + len * 0.42 * t;
  const fade = Math.min(1, t * 6, (1 - t) * 3);
  for (let i = 26; i >= 0; i--) {
    ctx.fillStyle = `rgba(255, 246, 200, ${fade * (1 - i / 27) * 0.9})`;
    const size = i < 3 ? 3 : i < 12 ? 2 : 1;
    ctx.fillRect(Math.round(x - dir * i * 1.8), Math.round(y - i * 0.76), size, size);
  }
  // Petite croix scintillante à l'avant
  ctx.fillStyle = `rgba(255, 255, 255, ${fade})`;
  const cx = Math.round(x) + 1, cy = Math.round(y) + 1;
  ctx.fillRect(cx - 4, cy, 9, 1);
  ctx.fillRect(cx, cy - 4, 1, 9);
}
