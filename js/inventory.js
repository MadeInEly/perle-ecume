// =========================================================
// inventory.js — le sac du joueur
// Un tableau de cases ; chaque case vaut null ou { id, count }.
// =========================================================

import { INVENTORY_SIZE } from './constants.js';
import { ITEMS } from './items.js';

export class Inventory {
  constructor(size = INVENTORY_SIZE) {
    this.slots = new Array(size).fill(null);
  }

  /**
   * Ajoute n objets. Complète d'abord les piles existantes, puis les cases vides.
   * Renvoie le nombre d'objets réellement ajoutés (0 si le sac est plein).
   */
  add(id, n = 1) {
    const max = ITEMS[id].stack;
    let left = n;
    for (const s of this.slots) {
      if (left === 0) break;
      if (s && s.id === id && s.count < max) {
        const k = Math.min(left, max - s.count);
        s.count += k;
        left -= k;
      }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) {
        const k = Math.min(left, max);
        this.slots[i] = { id, count: k };
        left -= k;
      }
    }
    return n - left;
  }

  /** Retire n objets de la case i. */
  removeAt(i, n = 1) {
    const s = this.slots[i];
    if (!s) return;
    s.count -= n;
    if (s.count <= 0) this.slots[i] = null;
  }

  /** Retire n objets de ce type, quelles que soient leurs cases. */
  remove(id, n = 1) {
    for (let i = this.slots.length - 1; i >= 0 && n > 0; i--) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const k = Math.min(n, s.count);
      this.removeAt(i, k);
      n -= k;
    }
  }

  /**
   * Échange : retire `out` et ajoute `into` (objets { id: quantité }).
   * Si tout ne rentre pas, rien ne change et on renvoie faux.
   */
  exchange(out, into) {
    const before = this.slots.map((s) => s && { ...s });
    for (const [id, n] of Object.entries(out)) this.remove(id, n);
    const ok = Object.entries(into).every(([id, n]) => this.add(id, n) === n);
    if (!ok) this.slots = before;
    return ok;
  }

  /** Combien d'objets de ce type au total ? */
  count(id) {
    return this.slots.reduce((sum, s) => sum + (s && s.id === id ? s.count : 0), 0);
  }

  toJSON() {
    return this.slots;
  }

  /**
   * Format compact pour la base en ligne : [{ i, id, count }].
   * (Firebase stocke mal les tableaux qui contiennent des cases vides.)
   */
  toCompact() {
    const out = [];
    this.slots.forEach((s, i) => { if (s) out.push({ i, id: s.id, count: s.count }); });
    return out;
  }

  loadCompact(list) {
    if (!list) return;
    const arr = Array.isArray(list) ? list : Object.values(list);
    this.slots = this.slots.map(() => null);
    for (const s of arr) {
      if (s && ITEMS[s.id] && s.count > 0 && s.i >= 0 && s.i < this.slots.length) {
        this.slots[s.i] = { id: s.id, count: s.count };
      }
    }
  }

  /** Recharge depuis une sauvegarde (en ignorant les objets inconnus). */
  load(slots) {
    if (!Array.isArray(slots)) return;
    this.slots = this.slots.map((_, i) => {
      const s = slots[i];
      return s && ITEMS[s.id] && s.count > 0 ? { id: s.id, count: s.count } : null;
    });
  }
}
