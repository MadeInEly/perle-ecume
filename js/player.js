// =========================================================
// player.js — déplacement case par case façon RPG rétro
//
// Règles :
//  • Le perso est toujours SUR une case (x, y). Quand il bouge, il glisse
//    vers la case voisine et ne peut pas s'arrêter entre les deux.
//  • Appui bref sur une AUTRE direction : il se tourne sans avancer.
//  • Appui dans la direction où il regarde déjà : il avance tout de suite.
//  • Direction maintenue : il enchaîne les pas sans à-coups.
//  • Contre un obstacle : il "piétine" sur place.
// =========================================================

import { TILE, DIRS, WALK_DURATION, RUN_DURATION, TURN_DELAY } from './constants.js';
import { buildCharacterFrames } from './sprites.js';

export class Player {
  constructor(x, y, dir = 'down', look = {}) {
    this.x = x;               // case actuelle (ou case de départ pendant un pas)
    this.y = y;
    this.px = x * TILE;       // position en pixels, pour l'affichage
    this.py = y * TILE;
    this.dir = dir;

    this.moving = false;
    this.progress = 0;        // 0 → 1 pendant un pas
    this.toX = x;
    this.toY = y;
    this.stepDuration = WALK_DURATION;
    this.stepParity = 0;      // alterne pied gauche / pied droit

    this.turning = false;     // vient de se tourner : attend TURN_DELAY avant de marcher
    this.holdTime = 0;
    this.chain = false;       // vient de finir un pas : peut enchaîner sans délai
    this.bumping = false;     // marche contre un obstacle
    this.bumpTime = 0;
    this.walkDuration = WALK_DURATION; // les habitants marchent un peu plus lentement

    this.setLook(look);
  }

  /** Vrai si le personnage occupe cette case (ou s'y rend). */
  occupies(x, y) {
    return (this.x === x && this.y === y) || (this.moving && this.toX === x && this.toY === y);
  }

  /**
   * Pour les habitants (pilotés par le jeu, pas par une manette) :
   * fait immédiatement un pas dans la direction donnée, si c'est possible.
   * Renvoie true si le pas a commencé.
   */
  stepTowards(dir, isBlocked) {
    if (this.moving) return false;
    this.dir = dir;
    this._tryStep(0, false, isBlocked);
    this.bumping = false;
    this.bumpTime = 0;
    return this.moving;
  }

  /** Change l'apparence (couleurs) et reconstruit les sprites. */
  setLook(look) {
    this.look = look;
    this.frames = buildCharacterFrames(look);
  }

  /**
   * Met à jour le joueur.
   * @param dt        temps écoulé (secondes)
   * @param dir       direction maintenue ou null
   * @param running   vrai si on court
   * @param isBlocked fonction (x, y) => true si la case est bloquée
   */
  update(dt, dir, running, isBlocked) {
    let remaining = dt;

    // 1) Si un pas est en cours, on le continue
    if (this.moving) {
      this.progress += remaining / this.stepDuration;
      if (this.progress < 1) {
        this._updatePixels();
        return;
      }
      // Arrivée sur la nouvelle case. Le temps "en trop" sert au pas suivant.
      remaining = (this.progress - 1) * this.stepDuration;
      this.x = this.toX;
      this.y = this.toY;
      this.moving = false;
      this.progress = 0;
      this.chain = true;
      this._updatePixels();
    }

    // 2) Aucune direction : on s'arrête
    if (!dir) {
      this.turning = false;
      this.chain = false;
      this.bumping = false;
      this.bumpTime = 0;
      return;
    }

    const chaining = this.chain;
    this.chain = false;

    // 3) Nouvelle direction à l'arrêt : on se tourne seulement
    if (dir !== this.dir && !chaining) {
      this.dir = dir;
      this.turning = true;
      this.holdTime = 0;
      this.bumping = false;
      this.bumpTime = 0;
      return;
    }

    // 4) On vient de se tourner : il faut maintenir un peu pour marcher
    if (this.turning) {
      this.holdTime += remaining;
      if (this.holdTime < TURN_DELAY) return;
      this.turning = false;
    }

    this.dir = dir;
    this._tryStep(remaining, running, isBlocked);
  }

  _tryStep(leftover, running, isBlocked) {
    const d = DIRS[this.dir];
    const nx = this.x + d.x, ny = this.y + d.y;
    if (isBlocked(nx, ny)) {
      // Obstacle : animation de marche sur place
      this.bumping = true;
      this.bumpTime += leftover || 1 / 60;
      return;
    }
    this.bumping = false;
    this.bumpTime = 0;
    this.toX = nx;
    this.toY = ny;
    this.moving = true;
    this.stepDuration = running ? RUN_DURATION : this.walkDuration;
    this.progress = leftover / this.stepDuration;
    this.stepParity ^= 1;
    this._updatePixels();
  }

  /**
   * Pour les personnages pilotés à distance (autres joueurs, habitants vus
   * par un invité) : avance case par case vers la cible reçue du réseau.
   * target = { x, y, dir, run, speed } ou null.
   */
  followTarget(dt, target) {
    this.update(dt, null, false, () => false);
    if (this.moving || !target) return;
    const dx = target.x - this.x, dy = target.y - this.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    if (dist === 0) {
      if (target.dir) this.dir = target.dir;
      return;
    }
    if (dist > 3) {
      // Trop loin (réseau lent, téléportation…) : on saute directement
      this.teleport(target.x, target.y, target.dir || this.dir);
      return;
    }
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    let duration = target.run ? RUN_DURATION : (target.speed || WALK_DURATION);
    if (dist > 1) duration *= 0.75; // en retard : on rattrape un peu
    this.walkDuration = duration;
    this.stepTowards(dir, () => false);
  }

  /** Place directement le personnage sur une case (sans animation). */
  teleport(x, y, dir = this.dir) {
    this.x = this.toX = x;
    this.y = this.toY = y;
    this.dir = dir;
    this.moving = false;
    this.progress = 0;
    this._updatePixels();
  }

  /** Calcule la position en pixels entre la case de départ et d'arrivée. */
  _updatePixels() {
    const t = this.moving ? this.progress : 0;
    this.px = (this.x + (this.toX - this.x) * t) * TILE;
    this.py = (this.y + (this.toY - this.y) * t) * TILE;
  }

  /** Numéro de l'image à afficher (0 = immobile, 1 / 2 = pas). */
  get frame() {
    if (this.moving) return this.progress < 0.5 ? (this.stepParity ? 1 : 2) : 0;
    if (this.bumping) {
      const phase = (this.bumpTime / WALK_DURATION) % 2;
      return phase < 0.5 ? 1 : phase < 1 ? 0 : phase < 1.5 ? 2 : 0;
    }
    return 0;
  }

  /** L'image actuelle du personnage. */
  get sprite() {
    return this.frames[this.dir][this.frame];
  }

  /** Case devant le joueur (celle qu'il regarde). */
  get facingTile() {
    const d = DIRS[this.dir];
    return { x: this.x + d.x, y: this.y + d.y };
  }
}
