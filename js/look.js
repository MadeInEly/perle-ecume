// =========================================================
// look.js — l'apparence du joueur et l'éditeur pour la changer
//
// Le même éditeur sert sur l'écran d'accueil et pendant la partie.
// Pour ajouter une couleur : complète une des listes ci-dessous.
// Pour ajouter une coupe, un haut ou un chapeau : une entrée ici, et
// son dessin dans sprites.js (drawHairStyle, drawTop, drawHat).
// =========================================================

import { buildCharacterFrames, DEFAULT_LOOK } from './sprites.js';

const PROFILE_KEY = 'perle-ecume-profil';

const SKINS = ['#fbe0c8', '#f5cfae', '#e3ae84', '#c98d62', '#9c6644', '#6e452f'];
const HAIRS = ['#6b4a3a', '#2f2a35', '#d9a55a', '#c2573f', '#8a8fa8', '#f0e0c0', '#e58fb0', '#5f9ac2'];
const CLOTHES = ['#f0a35e', '#7cc4d8', '#a3c96b', '#f28cb0', '#b59ce0', '#f2d066', '#e46a5e', '#f3ead8'];
const PANTS = ['#5a6fa8', '#4d4a5e', '#8a6a52', '#6f9468', '#a35f74', '#cdbb98'];

const HAIR_STYLES = [
  { id: 'court', name: 'Court' }, { id: 'long', name: 'Long' }, { id: 'couettes', name: 'Couettes' },
  { id: 'boucles', name: 'Bouclé' }, { id: 'chignon', name: 'Chignon' }, { id: 'epis', name: 'En épis' },
  { id: 'ras', name: 'Très court' },
];
const TOPS = [
  { id: 'uni', name: 'T-shirt uni' }, { id: 'rayures', name: 'Marinière' }, { id: 'salopette', name: 'Salopette' },
  { id: 'robe', name: 'Robe' }, { id: 'echarpe', name: 'Écharpe' },
];
// unlock : chapeau à gagner, avec la façon de l'obtenir
export const HATS = [
  { id: 'aucun', name: 'Aucun' }, { id: 'paille', name: 'Chapeau de paille' }, { id: 'beret', name: 'Béret' },
  { id: 'bonnet', name: 'Bonnet à pompon' }, { id: 'casquette', name: 'Casquette' }, { id: 'fleur', name: 'Fleur' },
  { id: 'couronne', name: 'Couronne nacrée', unlock: 'gagne un concours de pêche' },
  { id: 'crabe', name: 'Chapeau crabe', unlock: 'gagne une course de crabes' },
  { id: 'scaphandre', name: 'Casque de scaphandre', unlock: 'complète l’album du carnet' },
  // price : en vente à la boutique, en perles (voir shop.js)
  { id: 'marin', name: 'Bonnet de marin', unlock: 'boutique', price: 90 },
  { id: 'chat', name: 'Oreilles de chat', unlock: 'boutique', price: 120 },
  { id: 'champignon', name: 'Chapeau champignon', unlock: 'boutique', price: 140 },
  { id: 'corsaire', name: 'Tricorne de corsaire', unlock: 'boutique', price: 160 },
  { id: 'etoiles', name: 'Chapeau des étoiles', unlock: 'boutique', price: 200 },
];
const EXTRAS = [
  { id: 'rien', name: 'Aucun' }, { id: 'lunettes', name: 'Lunettes rondes' },
  { id: 'soleil', name: 'Lunettes de soleil' }, { id: 'taches', name: 'Taches de rousseur' },
];

const ROWS = [
  { field: 'skin', label: 'Peau', colors: SKINS },
  { field: 'hairStyle', label: 'Coupe', options: HAIR_STYLES },
  { field: 'hair', label: 'Cheveux', colors: HAIRS },
  { field: 'top', label: 'Haut', options: TOPS },
  { field: 'shirt', label: 'Couleur du haut', colors: CLOTHES },
  { field: 'pants', label: 'Bas', colors: PANTS },
  { field: 'hat', label: 'Chapeau', options: HATS },
  { field: 'hatColor', label: 'Couleur du chapeau ou de l’écharpe', colors: CLOTHES },
  { field: 'extra', label: 'Visage', options: EXTRAS },
];

const DEFAULTS = {
  skin: DEFAULT_LOOK.skin, hairStyle: 'court', hair: HAIRS[0], top: 'uni', shirt: CLOTHES[0],
  pants: PANTS[0], hat: 'aucun', hatColor: CLOTHES[6], extra: 'rien',
};

const anyOf = (list) => list[Math.floor(Math.random() * list.length)];

/** Les choix possibles d'une ligne (les chapeaux à gagner n'y sont qu'une fois gagnés). */
function choices(row, profile) {
  if (row.colors) return row.colors;
  return row.options.filter((o) => !o.unlock || (profile.unlocked || []).includes(o.id)).map((o) => o.id);
}

/** Tire une apparence au hasard. */
export function randomize(profile) {
  for (const row of ROWS) profile[row.field] = anyOf(choices(row, profile));
  if (Math.random() < 0.5) profile.hat = 'aucun';
  if (Math.random() < 0.6) profile.extra = 'rien';
}

/** Profil enregistré dans ce navigateur, complété avec les valeurs par défaut. */
export function loadProfile() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(PROFILE_KEY)); } catch { /* rien */ }
  if (saved) return { ...DEFAULTS, ...saved };
  const fresh = { name: '', ...DEFAULTS };
  randomize(fresh);
  return fresh;
}

export function saveProfile(profile) {
  const { look, ...rest } = profile; // look se recalcule, inutile de l'enregistrer
  localStorage.setItem(PROFILE_KEY, JSON.stringify(rest));
}

/** Transforme le profil en apparence pour sprites.js. */
export function lookFromProfile(p) {
  return Object.fromEntries(ROWS.map(({ field }) => [field, p[field] || DEFAULTS[field]]));
}

export class LookEditor {
  /**
   * @param rowsEl   élément HTML où mettre les lignes de choix
   * @param canvas   aperçu (16×20) ; un clic dessus fait tourner le personnage
   * @param profile  modifié directement
   * @param onChange appelée à chaque changement
   */
  constructor(rowsEl, canvas, profile, onChange = () => {}) {
    Object.assign(this, { rowsEl, canvas, profile, onChange, selected: -1, view: 0 });
    canvas.onclick = () => { this.view = (this.view + 1) % 4; this.preview(); };
    this.render();
  }

  preview() {
    const frames = buildCharacterFrames(lookFromProfile(this.profile));
    const frame = frames[['down', 'right', 'up', 'left'][this.view]][0];
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, frame.width, frame.height);
    ctx.drawImage(frame, 0, 0);
  }

  render() {
    this.rowsEl.innerHTML = '';
    ROWS.forEach((row, r) => {
      const el = document.createElement('div');
      el.className = 'look-row' + (r === this.selected ? ' selected' : '');
      const label = document.createElement('div');
      label.className = 'swatch-label';
      label.textContent = row.label;
      el.appendChild(label);
      el.appendChild(row.colors ? this._swatches(row) : this._stepper(row, r));
      this.rowsEl.appendChild(el);
    });
    const locked = HATS.filter((h) => h.unlock && !(this.profile.unlocked || []).includes(h.id));
    if (locked.length) {
      const hint = document.createElement('p');
      hint.className = 'small-info';
      const texts = locked.filter((h) => !h.price).map((h) => `${h.name} : ${h.unlock}`);
      if (locked.some((h) => h.price)) texts.push('D’autres chapeaux sont en vente à la boutique');
      hint.textContent = '🔒 ' + texts.join('. ') + '.';
      this.rowsEl.appendChild(hint);
    }
    this.preview();
  }

  _button(className, text, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    b.addEventListener('mousedown', (e) => e.preventDefault()); // ne garde pas le focus clavier
    b.addEventListener('click', onClick);
    return b;
  }

  _swatches(row) {
    const box = document.createElement('div');
    box.className = 'swatches';
    for (const c of row.colors) {
      const b = this._button('swatch' + (c === this.profile[row.field] ? ' selected' : ''), '', () => this._set(row, c));
      b.style.background = c;
      box.appendChild(b);
    }
    return box;
  }

  _stepper(row, r) {
    const box = document.createElement('div');
    box.className = 'stepper';
    const name = document.createElement('span');
    name.textContent = (row.options.find((o) => o.id === this.profile[row.field]) || row.options[0]).name;
    box.append(this._button('step', '◀', () => this.step(r, -1)), name, this._button('step', '▶', () => this.step(r, 1)));
    return box;
  }

  _set(row, value) {
    this.profile[row.field] = value;
    this.render();
    this.onChange();
  }

  /** Passe au choix suivant (d = 1) ou précédent (d = -1) de la ligne r. */
  step(r, d) {
    const row = ROWS[r];
    if (!row) return;
    const list = choices(row, this.profile);
    this._set(row, list[(list.indexOf(this.profile[row.field]) + d + list.length) % list.length]);
  }

  /** Au clavier : change de ligne. */
  move(d) {
    this.selected = (this.selected + d + ROWS.length) % ROWS.length;
    this.render();
    this.rowsEl.children[this.selected].scrollIntoView({ block: 'nearest' });
  }

  random() {
    randomize(this.profile);
    this.render();
    this.onChange();
  }
}
