// =========================================================
// clock.js — l'heure du jeu = l'heure réelle de ton ordinateur
//
// 🧪 Pour tester la nuit sans attendre, ajoute ?heure=22 à l'adresse
//    (ex. http://localhost:8080/?heure=22). L'horloge est alors décalée
//    pour commencer à 22 h, et continue d'avancer normalement.
//    Pareil pour le mois : ?mois=7 = juillet (on peut combiner : ?heure=22&mois=7).
// =========================================================

let offsetMs = 0;
const params = new URLSearchParams(window.location.search);
if (params.has('heure')) {
  const wanted = parseFloat(params.get('heure'));
  if (!Number.isNaN(wanted)) {
    const d = new Date();
    const current = d.getHours() + d.getMinutes() / 60;
    offsetMs = (wanted - current) * 3600 * 1000;
  }
}

// 🧪 ?jours=1 avance d'un jour (pour voir pousser le jardin sans attendre)
const days = parseFloat(params.get('jours'));
if (!Number.isNaN(days)) offsetMs += days * 24 * 3600 * 1000;

const testMonth = parseInt(params.get('mois'), 10);

export const clock = {
  /** Mois de 1 (janvier) à 12 (décembre), pour les espèces de saison. */
  month() {
    return testMonth >= 1 && testMonth <= 12 ? testMonth : this.date().getMonth() + 1;
  },

  /** Horodatage actuel en millisecondes (comme Date.now()). */
  now() {
    return Date.now() + offsetMs;
  },

  date() {
    return new Date(this.now());
  },

  /** Heure décimale : 14.5 = 14 h 30. */
  hour() {
    const d = this.date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  },

  /** Identifiant du jour, ex. "2026-12-18" (pour "déjà parlé aujourd'hui", etc.). */
  dayKey() {
    const d = this.date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  },

  /** Moment de la journée : 'morning', 'afternoon', 'evening' ou 'night'. */
  period() {
    const h = this.hour();
    if (h >= 5 && h < 11) return 'morning';
    if (h >= 11 && h < 17) return 'afternoon';
    if (h >= 17 && h < 21) return 'evening';
    return 'night';
  },
};

/** Vrai si l'heure h est dans [from, to[ — gère les plages qui passent minuit (ex. 22 → 6). */
export function hourInRange(h, from, to) {
  return from <= to ? h >= from && h < to : h >= from || h < to;
}
