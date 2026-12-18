// =========================================================
// music.js — la musique, composée en direct par le jeu
//
// Chaque ambiance (MOODS) donne un tempo, une gamme et des suites
// d'accords. Le jeu invente une petite mélodie dessus, la répète avec des
// variations (forme A A B A), puis laisse un silence avant la suivante.
// Le THÈME du jeu, lui, est écrit note par note : il ouvre l'écran titre
// et revient de temps en temps pendant la journée.
//
// Les notes sont des degrés de la gamme : 0 = première note, 7 = la même
// une octave plus haut.
// =========================================================

const MAJEUR = [0, 2, 4, 5, 7, 9, 11];
const MINEUR = [0, 2, 3, 5, 7, 8, 10];
const LYDIEN = [0, 2, 4, 6, 7, 9, 11]; // un majeur un peu rêveur

/** 8 mesures de [temps, degré] et leurs accords. Change-les pour écrire ton propre thème ! */
const THEME = {
  chords: [0, 3, 1, 4, 0, 3, 4, 0],
  bars: [
    [[0, 4], [1.5, 5], [2, 7], [3, 4]],
    [[0, 5], [2, 3], [3, 2]],
    [[0, 1], [1.5, 3], [2, 5], [3, 6]],
    [[0, 8], [2, 4]],
    [[0, 4], [1.5, 5], [2, 7], [3, 4]],
    [[0, 5], [1, 7], [2, 9], [3, 7]],
    [[0, 8], [1, 6], [2, 4], [3, 1]],
    [[0, 2], [1.5, 1], [2, 0]],
  ],
};

const MOODS = {
  // root = note de base (60 = do), busy = densité de la mélodie, rest = silence après le morceau (s)
  titre:    { tempo: 80, root: 60, scale: MAJEUR, theme: 1, rest: [3, 5] },
  jour:     { tempo: 88, root: 62, scale: MAJEUR, theme: 0.25, busy: 0.6, rest: [14, 35], chords: [[0, 5, 3, 4], [0, 2, 3, 4], [3, 4, 0, 5]] },
  soir:     { tempo: 72, root: 65, scale: LYDIEN, theme: 0, busy: 0.45, rest: [15, 35], chords: [[0, 1, 0, 4], [5, 1, 0, 0]] },
  nuit:     { tempo: 58, root: 57, scale: MINEUR, theme: 0, busy: 0.3, rest: [20, 45], chords: [[0, 5, 2, 6], [0, 3, 5, 0]] },
  maison:   { tempo: 70, root: 60, scale: MAJEUR, theme: 0.3, busy: 0.4, rest: [12, 25], chords: [[0, 3, 0, 4], [5, 3, 0, 4]] },
  concours: { tempo: 132, root: 62, scale: MAJEUR, theme: 0, busy: 0.85, rest: [0, 0], bass: true, chords: [[0, 3, 4, 0], [0, 5, 3, 4]] },
};

/** Rythmes possibles d'une mesure (en temps), du plus calme au plus vif. */
const RHYTHMS = [[0], [0, 2], [0, 2, 3], [0, 1.5, 2], [0, 1, 2, 3], [0, 0.5, 1, 2, 3], [0, 0.5, 1.5, 2, 2.5, 3]];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class Music {
  constructor(engine) {
    this.engine = engine;
    this.mood = null;
    this.piece = null;
  }

  /** Branche les effets propres à la musique (un léger écho). */
  start() {
    const { ctx, bus } = this.engine;
    this.out = ctx.createGain();
    this.out.connect(bus.music);
    const delay = ctx.createDelay(1), back = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = 0.36;
    back.gain.value = 0.3;
    wet.gain.value = 0.22;
    this.out.connect(delay);
    delay.connect(back);
    back.connect(delay);
    delay.connect(wet);
    wet.connect(bus.music);
    this.next = ctx.currentTime + 0.4;
  }

  /** Appelé 4 fois par seconde : prépare les mesures un peu à l'avance. */
  update(mood) {
    const now = this.engine.ctx.currentTime;
    if (mood !== this.mood) {
      const first = this.mood === null;
      this.mood = mood;
      this.piece = null;
      // Nouvelle ambiance : courte pause, sauf pour le concours qui démarre tout de suite
      this.next = first || mood === 'concours' ? Math.max(this.next, now + 0.1) : Math.max(this.next, now + 2.5);
      if (mood === 'concours') this.next = now + 0.1;
    }
    if (this.next < now) this.next = now + 0.1; // retour d'une mise en pause
    while (this.next < now + 0.8) this._bar();
  }

  /** Joue une mesure, puis passe à la suivante. */
  _bar() {
    const m = MOODS[this.mood];
    if (!this.piece) this.piece = this._compose(m);
    const bar = this.piece.bars[this.piece.i++];
    const beat = 60 / m.tempo;
    const t0 = this.next;

    for (const [at, degree] of bar.lead) this._pluck(this._hz(m, degree + 7), t0 + at * beat + Math.random() * 0.012, 0.2, 1.1);
    // Accompagnement : l'accord en arpège, posé sur une basse
    this._pluck(this._hz(m, bar.chord - 7), t0, 0.24, 1.8);
    if (m.bass) for (const at of [1, 2, 3]) this._pluck(this._hz(m, bar.chord - (at === 2 ? 3 : 7)), t0 + at * beat, 0.16, 0.4);
    [0, 2, 4, 2].forEach((d, i) => this._pluck(this._hz(m, bar.chord + d), t0 + (i + 0.5) * beat, 0.07, 0.9));
    this._pad([0, 2, 4].map((d) => this._hz(m, bar.chord + d)), t0, beat * 4.2);

    this.next = t0 + beat * 4;
    if (this.piece.i >= this.piece.bars.length) {
      this.piece = null;
      this.next += m.rest[0] + Math.random() * (m.rest[1] - m.rest[0]);
    }
  }

  _compose(m) {
    if (Math.random() < m.theme) {
      const bars = THEME.bars.map((lead, i) => ({ lead, chord: THEME.chords[i] }));
      return { i: 0, bars: [...bars, ...bars] };
    }
    const a = this._phrase(m), b = this._phrase(m);
    return { i: 0, bars: [...a, ...this._vary(a), ...b, ...a] };
  }

  /** Quatre mesures : notes de l'accord sur les temps forts, pas voisins entre les deux. */
  _phrase(m) {
    const chords = pick(m.chords);
    let last = pick([2, 4]);
    return chords.map((chord, i) => {
      const max = Math.max(1, Math.round(m.busy * RHYTHMS.length));
      const rhythm = i === 3 ? [0] : RHYTHMS[Math.min(RHYTHMS.length - 1, Math.floor(Math.random() * (max + 1)))];
      const lead = rhythm.map((at) => {
        if (at % 2 === 0) {
          // La note de l'accord la plus proche de la précédente
          const near = [-7, 0, 7].flatMap((o) => [0, 2, 4].map((d) => chord + d + o)).filter((d) => d >= -1 && d <= 9 && d !== last);
          near.sort((x, y) => Math.abs(x - last) - Math.abs(y - last));
          last = near[Math.random() < 0.65 ? 0 : 1];
        } else {
          last = Math.max(-1, Math.min(9, last + pick([-1, 1])));
        }
        return [at, last];
      });
      return { lead, chord };
    });
  }

  /** Même phrase, avec une autre fin. */
  _vary(phrase) {
    const bars = phrase.map((b) => ({ ...b }));
    const end = bars[3];
    bars[3] = { ...end, lead: [[0, end.lead[0][1]], [2, end.chord + 2], [3, end.chord + 4]] };
    return bars;
  }

  _hz(m, degree) {
    const n = m.scale.length;
    const octave = Math.floor(degree / n);
    const midi = m.root + octave * 12 + m.scale[((degree % n) + n) % n];
    return 440 * 2 ** ((midi - 69) / 12);
  }

  /** Note pincée, entre la boîte à musique et le marimba. */
  _pluck(f, t, vol, dur) {
    const { ctx } = this.engine;
    for (const [mult, type, v, d] of [[1, 'triangle', vol, dur], [4, 'sine', vol * 0.14, dur * 0.25]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.value = f * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.out);
      o.start(t);
      o.stop(t + d + 0.02);
    }
  }

  /** Nappe très douce derrière la mélodie. */
  _pad(freqs, t, dur) {
    const { ctx } = this.engine;
    for (const f of freqs) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g);
      g.connect(this.out);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }
}
