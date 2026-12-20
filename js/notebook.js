// =========================================================
// notebook.js — le carnet : l'onglet 📖 sur le côté de l'écran
//
// Trois pages : les défis du jour, les demandes des habitants, l'album.
// Le carnet ne calcule rien : il demande tout au jeu avec getData().
// =========================================================

import { ALBUM, DAILY_BONUS, PAGE_PEARLS, hintFor, itemName } from './challenges.js';
import { audio } from './audio.js';

const TABS = [['defis', 'Défis'], ['habitants', 'Habitants'], ['album', 'Album']];

/** Petit raccourci pour créer un élément HTML. */
function el(tag, className = '', text = '') {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

export class Notebook {
  /**
   * @param iconUrls images des objets (celles de l'interface)
   * @param getData  renvoie { pearls, challenges, bonus, villagers, questBonus, known(id) }
   * @param onTab    appelée quand on touche l'onglet
   */
  constructor(iconUrls, getData, onTab) {
    Object.assign(this, { iconUrls, getData, open: false, tab: 'defis', picked: null });
    this.panel = document.getElementById('notebook');
    this.body = document.getElementById('notebook-body');
    this.handle = document.getElementById('notebook-tab');
    this.handle.classList.remove('hidden');
    this.handle.addEventListener('pointerdown', (e) => { e.preventDefault(); onTab(); });
    const close = document.getElementById('notebook-close');
    close.onmousedown = (e) => e.preventDefault(); // ne garde pas le focus clavier
    close.onclick = () => this.hide();
    this.tabsEl = document.getElementById('notebook-tabs');
    for (const [id, label] of TABS) {
      const b = el('button', '', label);
      b.type = 'button';
      b.dataset.tab = id;
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => this.select(id);
      this.tabsEl.appendChild(b);
    }
    this.refresh();
  }

  show() {
    this.open = true;
    this.panel.classList.remove('hidden');
    this.refresh();
    this.body.scrollTop = 0;
    audio.sfx('ok');
  }

  hide() {
    this.open = false;
    this.panel.classList.add('hidden');
    audio.sfx('retour');
  }

  select(tab) {
    this.tab = tab;
    this.picked = null;
    this.refresh();
    this.body.scrollTop = 0;
    audio.sfx('tic');
  }

  /** Clavier : gauche / droite change de page, haut / bas fait défiler. */
  handleInput(input) {
    const i = TABS.findIndex(([id]) => id === this.tab);
    if (input.consume('left')) this.select(TABS[(i + TABS.length - 1) % TABS.length][0]);
    if (input.consume('right')) this.select(TABS[(i + 1) % TABS.length][0]);
    if (input.consume('up')) this.body.scrollTop -= 70;
    if (input.consume('down')) this.body.scrollTop += 70;
    if (['cancel', 'menu', 'notebook', 'action'].some((k) => input.consume(k))) this.hide();
  }

  /** Fait sursauter l'onglet : un défi vient d'avancer. */
  pulse() {
    this.handle.classList.remove('pulse');
    void this.handle.offsetWidth; // oblige le navigateur à rejouer l'animation
    this.handle.classList.add('pulse');
    this.refresh();
  }

  refresh() {
    const data = this.getData();
    const done = data.challenges.filter((c) => c.n >= c.goal).length;
    document.getElementById('notebook-count').textContent = done === data.challenges.length ? '✔' : `${done}/${data.challenges.length}`;
    if (!this.open) return;
    document.getElementById('notebook-pearls').textContent = data.pearls;
    for (const b of this.tabsEl.children) b.classList.toggle('selected', b.dataset.tab === this.tab);
    const scroll = this.body.scrollTop;
    this.body.replaceChildren(...this[`_${this.tab}`](data));
    this.body.scrollTop = scroll;
  }

  // ---------------- Les pages ----------------

  _line({ icon, text, info, n, goal, right }) {
    const done = n >= goal;
    const row = el('div', 'nb-row' + (done ? ' done' : ''));
    if (icon) {
      const img = el('img');
      img.src = this.iconUrls[icon];
      img.alt = '';
      row.appendChild(img);
    }
    const main = el('div', 'nb-main');
    main.appendChild(el('div', 'nb-text', text));
    if (info) main.appendChild(el('div', 'small-info', info));
    const bar = el('div', 'nb-bar');
    const fill = el('i');
    fill.style.width = `${Math.min(100, (n / goal) * 100)}%`;
    bar.appendChild(fill);
    main.appendChild(bar);
    row.append(main, el('div', 'nb-right', done ? '✔' : right));
    return row;
  }

  _defis(data) {
    return [
      el('p', 'small-info', 'Trois nouveaux défis chaque jour, à minuit.'),
      ...data.challenges.map((c) => this._line({ text: c.text, info: `${c.n} / ${c.goal}`, n: c.n, goal: c.goal, right: `+${c.reward}` })),
      el('p', 'nb-note', data.bonus ? `Les trois sont réussis : bonus de ${DAILY_BONUS} perles reçu !` : `Réussis les trois pour gagner ${DAILY_BONUS} perles de plus.`),
      el('p', 'small-info', 'Les perles se dépensent à la boutique, à l’est de la rivière.'),
    ];
  }

  _habitants(data) {
    return [
      ...data.villagers.map((v) => this._line({ icon: v.item, text: v.name, info: v.done ? 'Merci pour ton aide !' : `${v.ask} (${v.have}/${v.goal})`, n: v.done ? 1 : 0, goal: 1, right: `${v.have}/${v.goal}` })),
      el('p', 'nb-note', data.questBonus ? 'Tu as aidé tout le monde : carte au trésor reçue !' : 'Aide les trois pour recevoir une carte au trésor.'),
    ];
  }

  _album(data) {
    const info = el('div', 'nb-detail', 'Touche une case pour en savoir plus.');
    const describe = (id) => { info.textContent = data.known(id) ? itemName(id) : `??? ${hintFor(id)}`; };
    if (this.picked) describe(this.picked);
    const pages = ALBUM.map((page) => {
      const box = el('section', 'nb-page');
      const have = page.items.filter(data.known).length;
      box.appendChild(el('h3', '', `${page.name} ${have}/${page.items.length}${have === page.items.length ? ' ✔' : ''}`));
      const grid = el('div', 'nb-grid');
      for (const id of page.items) {
        const b = el('button', 'nb-cell' + (data.known(id) ? '' : ' unknown') + (this.picked === id ? ' selected' : ''));
        b.type = 'button';
        b.title = data.known(id) ? itemName(id) : '???';
        const img = el('img');
        img.src = this.iconUrls[id];
        img.alt = b.title;
        b.appendChild(img);
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = () => { this.picked = id; this.refresh(); };
        grid.appendChild(b);
      }
      box.appendChild(grid);
      return box;
    });
    return [info, ...pages, el('p', 'nb-note', `Une page complète rapporte ${PAGE_PEARLS} perles. Tout l’album : un casque de scaphandre !`)];
  }
}
