// =========================================================
// title.js — l'écran titre : l'île vue d'en haut, et le logo
//
// Ce n'est pas une image : c'est la vraie île, avec l'heure et la saison
// du moment, et ta propre partie solo si tu en as une. Elle continue de
// vivre derrière l'écran d'accueil, jusqu'au lancement du jeu.
// =========================================================

import { TILE } from './constants.js';
import { WorldMap, BUILDINGS } from './map.js';
import { World } from './world.js';
import { NPC, VILLAGERS } from './npc.js';
import { Renderer } from './renderer.js';
import { buildSprites, seededRandom } from './sprites.js';
import { buildItemIcons } from './items.js';
import { currentSeason, drawAir, season } from './seasons.js';
import { drawStar, isNight } from './stars.js';
import { loadGame } from './save.js';
import { clock } from './clock.js';
import { audio } from './audio.js';

// Les lettres du logo (5×7, '#' = un pixel)
const LETTERS = {
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
};
const INK = '#3b2f3f';
const SHADES = ['#fff8ea', '#fff0d2', '#ffe3bb', '#ffd2ab', '#ffbfa6', '#f9aaa8', '#ee95a8']; // de haut en bas

/** Dessine le logo. Les lettres ondulent doucement, comme des bouées. */
function drawLogo(ctx, time) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const S = 2; // chaque pixel de lettre fait 2×2
  const cells = []; // [x, y, couleur]
  const place = (text, x0, y0, shift) => {
    let x = x0;
    [...text].forEach((ch, i) => {
      const bob = Math.round(Math.sin(time * 1.8 + (i + shift) * 0.7) * 1.4);
      if (ch === "'") { // l'apostrophe est une perle !
        for (let dy = 0; dy < 6; dy++) {
          for (let dx = 0; dx < 6; dx++) {
            if ((dx === 0 || dx === 5) && (dy === 0 || dy === 5)) continue;
            cells.push([x + dx, y0 + dy + bob, dx < 3 && dy < 3 ? '#ffffff' : dx + dy > 7 ? '#a9c9e0' : '#dceefa']);
          }
        }
        x += 9;
        return;
      }
      const rows = LETTERS[ch === 'É' ? 'E' : ch];
      rows.forEach((row, r) => [...row].forEach((c, k) => {
        if (c !== '#') return;
        for (let a = 0; a < S * S; a++) cells.push([x + k * S + (a % S), y0 + r * S + Math.floor(a / S) + bob, SHADES[r]]);
      }));
      if (ch === 'É') for (let a = 0; a < 8; a++) cells.push([x + 4 + Math.floor(a / 2) - Math.floor(a / 4), y0 - 5 + ((a % 2) + (a < 4 ? 1 : 0)) + bob, SHADES[0]]);
      x += 12;
    });
  };
  place('PERLE', 25, 4, 0);
  place("D'ÉCUME", 9, 27, 2);
  // Contour épais d'abord, puis les lettres par-dessus
  ctx.fillStyle = INK;
  for (const [x, y] of cells) ctx.fillRect(x - 1, y - 1, 3, 4);
  for (const [x, y, color] of cells) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }
}

export class TitleScreen {
  constructor() {
    this.map = new WorldMap();
    this.world = new World(this.map);
    this.npcs = VILLAGERS.map((def) => new NPC(def, this.map));
    this.renderer = new Renderer(document.getElementById('game'), buildSprites(BUILDINGS, season()), buildItemIcons());
    const save = loadGame();
    const taken = (x, y) => this.npcs.some((n) => n.occupies(x, y));
    if (save) this.world.load(save.world);
    else this.world.spawnItems(taken, true);
    for (const n of this.npcs) n.placeNow((x, y) => !taken(x, y));
    this.blocked = (x, y, self) => this.map.isSolid(x, y) || this.npcs.some((n) => n !== self && n.occupies(x, y));

    this.logo = document.getElementById('title-logo').getContext('2d');
    this.el = document.getElementById('title');
    this.time = seededRandom(Date.now() % 1000)() * 100; // on n'arrive pas toujours au même endroit
    this.last = performance.now();
    this.running = true;
    audio.setScene({ mood: 'titre', sea: 0.7, river: 0, inside: false, night: isNight(), winter: currentSeason() === 'hiver' });
    requestAnimationFrame((t) => this._frame(t));
  }

  /** Affiche le logo, et attend une touche ou un clic. */
  waitForStart() {
    this.el.classList.remove('hidden');
    return new Promise((resolve) => {
      const go = (e) => {
        if (e.type === 'keydown' && (e.repeat || ['Shift', 'Control', 'Alt', 'Meta', 'F5', 'F11', 'F12'].includes(e.key))) return;
        e.preventDefault();
        window.removeEventListener('keydown', go);
        this.el.removeEventListener('click', go);
        this.el.classList.add('hidden');
        audio.unlock();
        audio.sfx('reussite');
        resolve();
      };
      window.addEventListener('keydown', go);
      this.el.addEventListener('click', go);
    });
  }

  _frame(now) {
    if (!this.running) return;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.world.update(dt, () => false, false);
    for (const n of this.npcs) n.update(dt, this.blocked);

    // La caméra survole l'île en dessinant une grande ellipse
    const { map, renderer, time } = this;
    const target = {
      px: (map.width / 2 + Math.cos(time * 0.045) * 11) * TILE,
      py: (map.height / 2 + Math.sin(time * 0.045) * 8) * TILE,
    };
    renderer.updateCamera(map, target);
    renderer.draw({
      map,
      world: this.world,
      characters: this.npcs.filter((n) => !n.hidden),
      time,
      hour: clock.hour(),
      afterLight: (ctx, cam) => {
        drawAir(ctx, cam, renderer.width, renderer.height, time);
        drawStar(ctx, renderer.width, renderer.height);
      },
    });
    if (!this.el.classList.contains('hidden')) drawLogo(this.logo, time);
    requestAnimationFrame((t) => this._frame(t));
  }

  /** Le jeu prend la suite sur le même canvas. */
  stop() {
    this.running = false;
  }
}
