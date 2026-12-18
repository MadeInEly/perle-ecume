// =========================================================
// renderer.js — dessin du monde sur le canvas
//
// Le canvas a une petite résolution "logique" (ex. 320×180 pixels)
// qui est agrandie par le CSS d'un facteur entier (×2 à ×6) avec
// image-rendering: pixelated → des pixels bien nets.
// =========================================================

import { TILE } from './constants.js';
import { ITEMS } from './items.js';
import { isDry, stageOf } from './garden.js';
import { drawRoom } from './house.js';
import { PALETTE as P, CHAR_OY, FRUIT_SPOTS, windowPanes } from './sprites.js';

/** Petit "hasard" stable par case : la même case a toujours la même variante. */
function tileHash(x, y) {
  return ((x * 374761393 + y * 668265263) ^ ((x * y) << 3)) >>> 0;
}

// ---------------------------------------------------------
// Lumière selon l'heure : couleur multipliée sur toute l'image.
// Blanc = aucune teinte. Modifie ces couleurs pour changer l'ambiance.
// ---------------------------------------------------------
const LIGHT_KEYS = [
  [0,    [78, 92, 158]],   // nuit
  [4.5,  [78, 92, 158]],
  [6,    [236, 186, 200]], // aube rosée
  [7.5,  [255, 255, 255]], // plein jour
  [17,   [255, 255, 255]],
  [19,   [250, 204, 160]], // fin d'après-midi dorée
  [20.5, [160, 140, 190]], // crépuscule violet
  [21.5, [78, 92, 158]],
  [24,   [78, 92, 158]],
];

/** Couleur de lumière [r, g, b] pour une heure décimale. */
export function lightAt(hour) {
  for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
    const [h0, c0] = LIGHT_KEYS[i], [h1, c1] = LIGHT_KEYS[i + 1];
    if (hour >= h0 && hour <= h1) {
      const t = (hour - h0) / (h1 - h0);
      return c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
    }
  }
  return [255, 255, 255];
}

export class Renderer {
  constructor(canvas, sprites, itemIcons) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = sprites;
    this.itemIcons = itemIcons;
    this.camera = { x: 0, y: 0 };
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Choisit le facteur d'agrandissement selon la taille de l'écran. */
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    // On vise environ 9 cases dans la plus petite dimension de l'écran.
    this.scale = Math.max(2, Math.min(6, Math.round(Math.min(w, h) / (TILE * 9))));
    this.width = Math.ceil(w / this.scale);
    this.height = Math.ceil(h / this.scale);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = this.width * this.scale + 'px';
    this.canvas.style.height = this.height * this.scale + 'px';
    this.ctx.imageSmoothingEnabled = false; // réinitialisé à chaque redimensionnement
  }

  /** Place la caméra centrée sur le joueur, sans sortir de la carte (ou de la chambre). */
  updateCamera(map, target, room = null) {
    const mw = map.width * TILE, mh = map.height * TILE;
    let cx = Math.round(target.px + TILE / 2 - this.width / 2);
    let cy = Math.round(target.py + TILE / 2 - this.height / 2);
    if (room) {
      const M = 8; // marge autour des murs
      const fit = (c, start, size, view) => (size > view ? Math.max(start, Math.min(c, start + size - view)) : Math.round(start + (size - view) / 2));
      this.camera.x = fit(cx, room.x * TILE - M, room.w * TILE + M * 2, this.width);
      this.camera.y = fit(cy, room.y * TILE - M, room.h * TILE + M * 2, this.height);
      return;
    }
    cx = mw > this.width ? Math.max(0, Math.min(cx, mw - this.width)) : Math.round((mw - this.width) / 2);
    cy = mh > this.height ? Math.max(0, Math.min(cy, mh - this.height)) : Math.round((mh - this.height) / 2);
    this.camera.x = cx;
    this.camera.y = cy;
  }

  /**
   * Dessine une image complète.
   * scene = { map, world, characters, time, hour, room }
   *  - room       : chambre où l'on se trouve ({ x, y, w, h, home, lit }), ou null sur l'île
   *  - characters : le joueur, les habitants (et plus tard les autres joueurs)
   *  - hour       : heure décimale, pour la lumière
   *  - extras     : autres éléments triés avec les personnages [{ y, draw(ctx, cam) }]
   *  - afterLight : fonction de dessin appelée après l'obscurité (lucioles…)
   */
  draw(scene) {
    const { map, world, characters, time, hour, extras = [], afterLight = null, room = null } = scene;
    const ctx = this.ctx;
    const cam = this.camera;
    const tx0 = Math.floor(cam.x / TILE) - 1;
    const ty0 = Math.floor(cam.y / TILE) - 1;
    const tx1 = Math.floor((cam.x + this.width) / TILE) + 1;
    const ty1 = Math.floor((cam.y + this.height) / TILE) + 2; // +2 : les arbres dépassent vers le haut

    // 1) Le sol
    const waterFrame = Math.abs(Math.floor(time / 0.6)) % 3;
    if (room) {
      ctx.fillStyle = '#2b2233';
      ctx.fillRect(0, 0, this.width, this.height);
      const light = lightAt(hour);
      const sky = [168, 220, 240].map((v, i) => Math.round((v * light[i]) / 255));
      drawRoom(ctx, cam, room, room.home, `rgb(${sky.join(', ')})`);
    }
    for (let ty = ty0; ty <= ty1 && !room; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        this._drawGround(map, tx, ty, tx * TILE - cam.x, ty * TILE - cam.y, waterFrame, time);
      }
    }

    // 2) Les objets posés au sol (ils sont plats : dessinés avant le reste).
    //    Les meubles et les plantes ont de la hauteur : ils vont dans la liste triée.
    const list = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const sx = tx * TILE - cam.x, sy = ty * TILE - cam.y;
        const plant = world.plantAt(tx, ty);
        if (plant) {
          const img = this.sprites.plants[plant.type][isDry(plant) ? 'dry' : 'wet'][stageOf(plant)];
          list.push({ y: (ty + 1) * TILE - 3, draw: () => ctx.drawImage(img, sx, sy) });
        }
        const id = world.itemAt(tx, ty);
        if (!id) continue;
        const item = ITEMS[id];
        if (item.solid) {
          list.push({
            y: (ty + 1) * TILE,
            draw: () => {
              ctx.drawImage(this.sprites.shadows.big, sx + 1, sy + 12);
              ctx.drawImage(this.itemIcons[id], sx, sy - 2);
            },
          });
          continue;
        }
        if (item.furniture) { ctx.drawImage(this.itemIcons[id], sx, sy); continue; } // tapis
        ctx.drawImage(this.sprites.shadows.small, sx + 3, sy + 13);
        ctx.drawImage(this.itemIcons[id], sx, sy - 1);
      }
    }

    // 3) Tout ce qui a de la hauteur, trié de haut en bas (le plus bas passe devant)
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const type = map.objectAt(tx, ty);
        if (!type) continue;
        list.push({ y: (ty + 1) * TILE, draw: () => this._drawObject(map, world, type, tx, ty, time) });
      }
    }
    for (const b of map.buildings) {
      const project = b.type === 'project';
      if (b.x + b.w < tx0 || b.x > tx1 || b.y + b.h < ty0 || b.y - (project ? 6 : 1) > ty1) continue;
      const spr = project ? this.sprites.lighthouse[world.projectPhase] : this.sprites.buildings.get(b.id);
      list.push({
        y: (b.y + b.h) * TILE,
        draw: () => ctx.drawImage(spr.canvas, b.x * TILE - cam.x + spr.ox, b.y * TILE - cam.y + spr.oy),
      });
    }
    for (const ch of characters) {
      list.push({
        y: ch.py + TILE,
        draw: () => {
          const sx = Math.round(ch.px - cam.x), sy = Math.round(ch.py - cam.y);
          ctx.drawImage(this.sprites.shadows.small, sx + 3, sy + 13);
          ctx.drawImage(ch.sprite, sx, sy + CHAR_OY);
        },
      });
    }
    for (const e of extras) list.push({ y: e.y, draw: () => e.draw(ctx, cam) });
    list.sort((a, b) => a.y - b.y); // tri stable : à égalité, l'ordre d'ajout est gardé
    for (const item of list) item.draw();

    // 4) La lumière du moment, puis les fenêtres allumées le soir
    this._drawLighting(map, hour, tx0, ty0, tx1, ty1, room);

    if (afterLight) afterLight(ctx, cam);

    // 5) Les émotes, par-dessus tout (bien visibles même la nuit)
    const now = performance.now() / 1000;
    for (const ch of characters) {
      if (!ch.emote || ch.emote.until < now) continue;
      const img = this.sprites.emotes[ch.emote.id];
      if (!img) continue;
      const bob = Math.round(Math.sin(now * 6) * 0.8);
      ctx.drawImage(img, Math.round(ch.px - cam.x) + 2, Math.round(ch.py - cam.y) + CHAR_OY - 12 + bob);
    }
  }

  _drawObject(map, world, type, tx, ty, time) {
    const ctx = this.ctx;
    const cam = this.camera;
    const spr = this.sprites.objects[type];
    const shake = world.shakeOffset(tx, ty, time);
    const sx = tx * TILE - cam.x, sy = ty * TILE - cam.y;
    if (type !== 'rock') ctx.drawImage(this.sprites.shadows.big, sx + 1, sy + 12);
    ctx.drawImage(spr.canvas, sx + spr.ox + shake, sy + spr.oy);
    // Fruits encore accrochés
    if (type === 'tree' || type === 'palm') {
      const fruits = world.treeState(tx, ty).fruits;
      const spots = FRUIT_SPOTS[type];
      for (let i = 0; i < Math.min(fruits, spots.length); i++) {
        ctx.drawImage(this.sprites.fruits[type], sx + spots[i][0] + shake, sy + spots[i][1]);
      }
    }
  }

  _drawLighting(map, hour, tx0, ty0, tx1, ty1, room) {
    const ctx = this.ctx;
    let [r, g, b] = lightAt(hour);
    if (room && r + g + b < 765) {
      // Dans une chambre, la nuit est plus douce, et bien claire si une lampe est posée
      const k = room.lit ? 0.75 : 0.4;
      [r, g, b] = [r + (255 - r) * k, g + (240 - g) * k, b + (215 - b) * k].map(Math.round);
    }
    if (r === 255 && g === 255 && b === 255) return; // plein jour : rien à faire

    // "multiply" assombrit et teinte toute l'image d'un coup
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'source-over';

    // Plus il fait sombre, plus les fenêtres brillent
    const darkness = 1 - (r + g + b) / (3 * 255);
    if (darkness < 0.15) return;
    ctx.globalAlpha = Math.min(1, darkness * 2);
    ctx.fillStyle = '#ffe29a';
    for (const bd of map.buildings) {
      if (bd.type === 'project') continue;
      if (bd.x + bd.w < tx0 || bd.x > tx1 || bd.y + bd.h < ty0 || bd.y - 1 > ty1) continue;
      for (const [x, y, w, h] of windowPanes(bd)) ctx.fillRect(x - this.camera.x, y - this.camera.y, w, h);
    }
    ctx.globalAlpha = 1;
  }

  _drawGround(map, tx, ty, sx, sy, waterFrame, time) {
    const ctx = this.ctx;
    const S = this.sprites;
    const g = map.groundAt(tx, ty);
    const h = tileHash(tx, ty);

    if (g === 'water' || g === 'dock' || g === 'bridge') {
      ctx.drawImage(S.water[h % S.water.length][waterFrame], sx, sy);
      this._drawFoam(map, tx, ty, sx, sy, time);
      if (g === 'dock') ctx.drawImage(S.dock, sx, sy);
      else if (g === 'bridge') ctx.drawImage(S.bridge, sx, sy);
      return;
    }

    const variants = S.ground[g];
    ctx.drawImage(variants[h % variants.length], sx, sy);

    // Petite "marche" d'herbe au-dessus du sable : donne du relief
    if (g === 'grass' || g === 'flowers') {
      ctx.fillStyle = P.grassEdge;
      if (map.groundAt(tx, ty + 1) === 'sand') ctx.fillRect(sx, sy + 14, 16, 2);
      if (map.groundAt(tx - 1, ty) === 'sand') ctx.fillRect(sx, sy, 1, 16);
      if (map.groundAt(tx + 1, ty) === 'sand') ctx.fillRect(sx + 15, sy, 1, 16);
    }
  }

  /** Écume blanche le long des rivages, qui "respire" doucement. */
  _drawFoam(map, tx, ty, sx, sy, time) {
    const ctx = this.ctx;
    const wide = Math.sin(time * 2 + (tx + ty) * 0.7) > 0;
    const t = wide ? 2 : 1;
    ctx.fillStyle = P.foam;
    if (!map.isWaterLike(tx, ty - 1)) ctx.fillRect(sx, sy, 16, t);
    if (!map.isWaterLike(tx, ty + 1)) ctx.fillRect(sx, sy + 16 - t, 16, t);
    if (!map.isWaterLike(tx - 1, ty)) ctx.fillRect(sx, sy, t, 16);
    if (!map.isWaterLike(tx + 1, ty)) ctx.fillRect(sx + 16 - t, sy, t, 16);
  }
}
