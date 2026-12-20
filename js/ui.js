// =========================================================
// ui.js — dialogues, menu, sac, notifications et horloge
// (en HTML par-dessus le canvas)
//
// On utilise du HTML plutôt que du texte dessiné sur le canvas :
// c'est plus simple, net à toutes les tailles, et les accents
// français s'affichent sans police pixel spéciale.
// =========================================================

import { TEXT_SPEED, INVENTORY_SIZE } from './constants.js';
import { ITEMS } from './items.js';
import { clock } from './clock.js';
import { LookEditor } from './look.js';
import { audio } from './audio.js';
import { season } from './seasons.js';

const INV_COLUMNS = 5;

/** Hauteur de voix de chaque habitant (1 = normal, plus grand = plus aigu). */
const VOICES = { 'Maëlle': 1.25, 'Pépin': 0.8, 'Capucine': 1.6 };

export class UI {
  constructor(itemIcons) {
    const $ = (id) => document.getElementById(id);
    this.el = {
      dialog: $('dialog'), name: $('dialog-name'), text: $('dialog-text'), next: $('dialog-next'),
      menu: $('menu'), menuTitle: $('menu-title'), menuList: $('menu-list'),
      inv: $('inventory'), invGrid: $('inv-grid'), invName: $('inv-name'), invDesc: $('inv-desc'),
      invActions: $('inv-actions'),
      toasts: $('toasts'),
      date: $('clock-date'), time: $('clock-time'), room: $('room-info'),
      chatBox: $('chat-box'), chatInput: $('chat-input'), chatSend: $('chat-send'), chatLog: $('chat-log'),
      overlay: $('overlay'),
      gauge: $('gauge'), gaugeZone: $('gauge-zone'), gaugeCursor: $('gauge-cursor'), gaugeLabel: $('gauge-label'),
    };
    this.chatOpen = false;
    this.overlays = new Map(); // clé -> { el, nameEl, bubbleEl }
    this.bubbles = new Map();  // clé -> { text, until }
    this._setupChat();
    // Les icônes deviennent des images HTML (data URL) pour le sac et les notifications
    this.iconUrls = {};
    for (const [id, canvas] of Object.entries(itemIcons)) this.iconUrls[id] = canvas.toDataURL();

    this.dialogOpen = false;
    this.menuOpen = false;
    this.invOpen = false;
    this.menuItems = [];
    this.menuIndex = 0;
    this.clockTimer = 0;
    this._buildInventoryGrid();
    this._updateClock();

    // Toucher / cliquer sur la boîte de dialogue la fait avancer
    this.el.dialog.addEventListener('pointerdown', (e) => { e.preventDefault(); this._advance(); });
  }

  /** Vrai si une fenêtre bloque les déplacements du joueur. */
  get busy() {
    return this.dialogOpen || this.menuOpen || this.invOpen || this.chatOpen || !!this.wardrobe || (!!this.notebook && this.notebook.open);
  }

  // =================== Chat ===================

  _setupChat() {
    const send = () => {
      const text = this.el.chatInput.value.trim();
      this.closeChat();
      if (text && this.onChatSend) this.onChatSend(text);
    };
    this.el.chatInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') send();
      if (e.key === 'Escape') this.closeChat();
    });
    this.el.chatSend.addEventListener('pointerdown', (e) => { e.preventDefault(); send(); });
  }

  /** Ouvre la zone de saisie ; onSend(texte) est appelé à l'envoi. */
  openChat(onSend) {
    this.onChatSend = onSend;
    this.chatOpen = true;
    this.el.chatInput.value = '';
    this.el.chatBox.classList.remove('hidden');
    // Petit délai : sinon la touche qui a ouvert le chat s'écrirait dedans
    setTimeout(() => this.el.chatInput.focus(), 30);
  }

  closeChat() {
    this.chatOpen = false;
    this.el.chatBox.classList.add('hidden');
    this.el.chatInput.blur();
  }

  /** Ajoute une ligne à l'historique du chat (en haut à gauche). */
  addChatLine(name, text) {
    const line = document.createElement('div');
    line.className = 'chat-line';
    const b = document.createElement('b');
    b.textContent = name + ' : ';
    line.append(b, document.createTextNode(text));
    this.el.chatLog.appendChild(line);
    while (this.el.chatLog.children.length > 6) this.el.chatLog.firstChild.remove();
    setTimeout(() => line.classList.add('old'), 12000);
  }

  /** Bulle de texte au-dessus d'un personnage (clé = identifiant du joueur). */
  showBubble(key, text) {
    this.bubbles.set(key, { text, until: performance.now() + 5000 });
  }

  // =================== Étiquettes au-dessus des personnages ===================

  /**
   * Place les étiquettes de nom et les bulles de chat.
   * entries = [{ key, name (ou null), x, y }] en pixels de l'écran (au-dessus de la tête).
   */
  updateOverlays(entries) {
    const now = performance.now();
    const seen = new Set();
    for (const e of entries) {
      seen.add(e.key);
      let o = this.overlays.get(e.key);
      if (!o) {
        const el = document.createElement('div');
        el.className = 'ov';
        el.innerHTML = '<div class="bubble"></div><div class="nametag"></div>';
        this.el.overlay.appendChild(el);
        // undefined : force la première mise à jour (qui cache ce qui est vide)
        o = { el, bubbleEl: el.firstChild, nameEl: el.lastChild, name: undefined, text: undefined };
        this.overlays.set(e.key, o);
      }
      o.el.style.transform = `translate(${Math.round(e.x)}px, ${Math.round(e.y)}px) translate(-50%, -100%)`;
      if (o.name !== e.name) {
        o.name = e.name;
        o.nameEl.textContent = e.name || '';
        o.nameEl.classList.toggle('hidden', !e.name);
      }
      const bubble = this.bubbles.get(e.key);
      const text = bubble && bubble.until > now ? bubble.text : null;
      if (o.text !== text) {
        o.text = text;
        o.bubbleEl.textContent = text || '';
        o.bubbleEl.classList.toggle('hidden', !text);
      }
    }
    for (const [key, o] of this.overlays) {
      if (!seen.has(key)) {
        o.el.remove();
        this.overlays.delete(key);
      }
    }
  }

  /** Ligne d'info sous l'horloge (code de l'île, nombre de joueurs). */
  setRoomInfo(text) {
    this.el.room.textContent = text || '';
    this.el.room.classList.toggle('hidden', !text);
  }

  // =================== Jauge (ricochets) ===================

  /** pos, start et width vont de 0 à 1. */
  showGauge(pos, start, width, label) {
    this.el.gauge.classList.remove('hidden');
    this.el.gaugeZone.style.left = start * 100 + '%';
    this.el.gaugeZone.style.width = width * 100 + '%';
    this.el.gaugeCursor.style.left = pos * 100 + '%';
    this.el.gaugeLabel.textContent = label;
  }

  hideGauge() {
    this.el.gauge.classList.add('hidden');
  }

  // =================== Apparence ===================

  /** Ouvre l'éditeur d'apparence. onChange à chaque essai, onClose à la fin. */
  openWardrobe(profile, onChange, onClose) {
    const $ = (id) => document.getElementById(id);
    $('wardrobe').classList.remove('hidden');
    $('wardrobe').scrollTop = 0;
    this.wardrobe = { onClose, editor: new LookEditor($('wardrobe-rows'), $('wardrobe-preview'), profile, onChange) };
    for (const [id, action] of [['wardrobe-random', () => this.wardrobe.editor.random()], ['wardrobe-done', () => this.closeWardrobe()]]) {
      $(id).onmousedown = (e) => e.preventDefault(); // le bouton ne garde pas le focus clavier
      $(id).onclick = action;
    }
  }

  closeWardrobe() {
    const { onClose } = this.wardrobe;
    this.wardrobe = null;
    document.getElementById('wardrobe').classList.add('hidden');
    onClose();
  }

  // =================== Concours et course ===================

  /** Petit tableau sous l'horloge ; rows = [{ text, value, me }]. */
  showBoard(title, rows) {
    document.getElementById('board').classList.remove('hidden');
    document.body.classList.add('board-on');
    document.getElementById('board-title').textContent = title;
    document.getElementById('board-rows').replaceChildren(...rows.map((r) => {
      const el = document.createElement('div');
      el.className = 'board-row' + (r.me ? ' me' : '');
      for (const t of [r.text, r.value]) {
        const span = document.createElement('span');
        span.textContent = t;
        el.appendChild(span);
      }
      return el;
    }));
  }

  hideBoard() {
    document.getElementById('board').classList.add('hidden');
    document.body.classList.remove('board-on');
  }

  openRace(legend) {
    document.getElementById('race').classList.remove('hidden');
    document.body.classList.add('racing');
    document.getElementById('race-legend').replaceChildren(...legend.map((l) => {
      const el = document.createElement('span');
      if (l.me) el.className = 'me';
      const dot = document.createElement('i');
      dot.className = 'dot';
      dot.style.background = l.color;
      el.append(dot, l.text);
      return el;
    }));
  }

  drawRace(title, draw) {
    document.getElementById('race-title').textContent = title;
    const canvas = document.getElementById('race-track');
    draw(canvas.getContext('2d'), canvas.width, canvas.height);
  }

  closeRace() {
    document.getElementById('race').classList.add('hidden');
    document.body.classList.remove('racing');
  }

  // =================== Dialogues ===================

  /**
   * Affiche un dialogue de une ou plusieurs répliques.
   * @param lines   texte ou tableau de textes
   * @param name    nom affiché dans l'étiquette (facultatif)
   * @param onClose fonction appelée à la fermeture (facultatif)
   */
  showDialog(lines, name = null, onClose = null) {
    this.lines = Array.isArray(lines) ? lines : [lines];
    this.lineIndex = 0;
    this.onClose = onClose;
    this.dialogOpen = true;
    this.voice = VOICES[name] || 0; // 0 = pas de voix (panneaux, objets…)
    this.el.name.textContent = name || '';
    this.el.name.classList.toggle('hidden', !name);
    this.el.dialog.classList.remove('hidden');
    this._startLine();
  }

  _startLine() {
    this.fullText = this.lines[this.lineIndex];
    this.shown = 0;
    this.typing = true;
    this.el.text.textContent = '';
    this.el.next.classList.remove('visible');
  }

  /** Action : termine le texte en cours, ou passe à la réplique suivante. */
  _advance() {
    if (!this.dialogOpen) return;
    if (this.typing) {
      this.shown = this.fullText.length;
      return;
    }
    this.lineIndex++;
    audio.sfx('tic');
    if (this.lineIndex < this.lines.length) {
      this._startLine();
    } else {
      this.dialogOpen = false;
      this.el.dialog.classList.add('hidden');
      const cb = this.onClose;
      this.onClose = null;
      if (cb) cb();
    }
  }

  // =================== Menu ===================

  /**
   * Ouvre un menu. items = [{ label, action?, disabled?, icon? }]
   * label peut être une fonction (pour un texte qui change, ex. "Oui/Non").
   */
  openMenu(items, title = 'Menu') {
    this.menuItems = items;
    this.menuIndex = 0;
    this.menuOpen = true;
    this.el.menuTitle.textContent = title;
    this.el.menu.classList.remove('hidden');
    this._renderMenu();
  }

  /** Redessine le menu ouvert (une valeur a changé toute seule). */
  refreshMenu() {
    if (this.menuOpen) this._renderMenu();
  }

  /** Place la sélection sur la ligne i. */
  selectMenu(i) {
    this.menuIndex = i;
    this._renderMenu();
  }

  closeMenu() {
    this.menuOpen = false;
    this.el.menu.classList.add('hidden');
  }

  /** Petite question Oui / Non. */
  confirm(question, onYes) {
    this.openMenu([
      { label: 'Oui', action: () => { this.closeMenu(); onYes(); } },
      { label: 'Non', action: () => this.closeMenu() },
    ], question);
    this.menuIndex = 1; // "Non" sélectionné par défaut, par prudence
    this._renderMenu();
  }

  _renderMenu() {
    this._renderList(this.el.menuList, this.menuItems, this.menuIndex, (i) => {
      this.menuIndex = i;
      this._selectMenuItem();
    });
  }

  _selectMenuItem() {
    const item = this.menuItems[this.menuIndex];
    if (!item || item.disabled) return;
    audio.sfx('ok');
    if (item.action) item.action();
    if (this.menuOpen) this._renderMenu();
  }

  /** Remplit une liste <ul> d'options cliquables. */
  _renderList(ul, items, selected, onPick) {
    ul.innerHTML = '';
    items.forEach((item, i) => {
      const li = document.createElement('li');
      li.textContent = typeof item.label === 'function' ? item.label() : item.label;
      if (item.icon) { // icône d'un objet (atelier)
        const img = document.createElement('img');
        img.src = this.iconUrls[item.icon];
        li.prepend(img);
      }
      if (item.dot) { // pastille de couleur (choix du crabe)
        const dot = document.createElement('i');
        dot.className = 'dot';
        dot.style.background = item.dot;
        li.prepend(dot);
      }
      if (i === selected) li.classList.add('selected');
      if (item.disabled) li.classList.add('disabled');
      // 'click' et non 'pointerdown' : on peut faire défiler une longue liste au doigt
      li.addEventListener('click', () => onPick(i));
      ul.appendChild(li);
    });
    const sel = ul.children[selected];
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  // =================== Sac (inventaire) ===================

  _buildInventoryGrid() {
    this.slotEls = [];
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.innerHTML = '<img alt=""><span class="count"></span>';
      slot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.invIndex = i;
        this.invActions = null;
        this._renderInventory();
        this._openItemActions();
      });
      this.el.invGrid.appendChild(slot);
      this.slotEls.push(slot);
    }
  }

  /**
   * Ouvre le sac.
   * getActions(i) renvoie les actions possibles pour la case i : [{ label, action }]
   */
  openInventory(inventory, getActions) {
    this.inventory = inventory;
    this.getActions = getActions;
    this.invOpen = true;
    this.invIndex = this.invIndex || 0;
    this.invActions = null;
    this.el.inv.classList.remove('hidden');
    this._renderInventory();
  }

  closeInventory() {
    this.invOpen = false;
    this.invActions = null;
    this.el.inv.classList.add('hidden');
  }

  /** À appeler quand le contenu du sac change pendant qu'il est ouvert. */
  refreshInventory() {
    if (this.invOpen) this._renderInventory();
  }

  _renderInventory() {
    this.inventory.slots.forEach((s, i) => {
      const el = this.slotEls[i];
      const img = el.querySelector('img');
      el.classList.toggle('selected', i === this.invIndex);
      if (s) {
        img.src = this.iconUrls[s.id];
        img.style.visibility = 'visible';
        el.querySelector('.count').textContent = s.count > 1 ? s.count : '';
      } else {
        img.removeAttribute('src');
        img.style.visibility = 'hidden';
        el.querySelector('.count').textContent = '';
      }
    });
    const s = this.inventory.slots[this.invIndex];
    this.el.invName.textContent = s ? ITEMS[s.id].name : '';
    this.el.invDesc.textContent = s ? ITEMS[s.id].desc : 'Case vide.';

    const showActions = !!this.invActions;
    this.el.invActions.classList.toggle('hidden', !showActions);
    if (showActions) {
      this._renderList(this.el.invActions, this.invActions, this.invActionIndex, (i) => {
        this.invActionIndex = i;
        this._selectItemAction();
      });
    }
  }

  _openItemActions() {
    if (!this.inventory.slots[this.invIndex]) return;
    this.invActions = this.getActions(this.invIndex);
    this.invActionIndex = 0;
    this._renderInventory();
  }

  _selectItemAction() {
    const a = this.invActions && this.invActions[this.invActionIndex];
    this.invActions = null;
    audio.sfx('ok');
    if (a && a.action) a.action();
    if (this.invOpen) this._renderInventory();
  }

  _moveInventory(dx, dy) {
    const n = INVENTORY_SIZE;
    let i = this.invIndex + dx + dy * INV_COLUMNS;
    if (i < 0) i += n;
    if (i >= n) i -= n;
    this.invIndex = i;
    audio.sfx('tic');
    this._renderInventory();
  }

  // =================== Notifications ===================

  /** Petite bulle éphémère en haut de l'écran (ex. "+1 Coquillage"). */
  toast(text, itemId = null) {
    const div = document.createElement('div');
    div.className = 'toast';
    if (itemId) {
      const img = document.createElement('img');
      img.src = this.iconUrls[itemId];
      div.appendChild(img);
    }
    div.appendChild(document.createTextNode(text));
    this.el.toasts.appendChild(div);
    setTimeout(() => div.classList.add('fade'), 1400);
    setTimeout(() => div.remove(), 1900);
  }

  // =================== Boucle ===================

  /** Lit les touches quand une fenêtre est ouverte. */
  handleInput(input) {
    if (this.chatOpen) return; // le champ de texte gère lui-même ses touches
    if (this.dialogOpen) {
      if (input.consume('action') || input.consume('cancel')) this._advance();
      return;
    }
    if (this.notebook && this.notebook.open) { this.notebook.handleInput(input); return; }
    const back = () => {
      const yes = input.consume('cancel') || input.consume('menu') || input.consume('inventory');
      if (yes) audio.sfx('retour');
      return yes;
    };

    if (this.wardrobe) {
      const { editor } = this.wardrobe;
      if (input.consume('up')) editor.move(-1);
      if (input.consume('down')) editor.move(1);
      if (input.consume('left')) editor.step(editor.selected, -1);
      if (input.consume('right')) editor.step(editor.selected, 1);
      if (input.consume('action') || back()) this.closeWardrobe();
      return;
    }

    if (this.invOpen) {
      if (this.invActions) {
        const n = this.invActions.length;
        if (input.consume('up')) { this.invActionIndex = (this.invActionIndex - 1 + n) % n; this._renderInventory(); }
        if (input.consume('down')) { this.invActionIndex = (this.invActionIndex + 1) % n; this._renderInventory(); }
        if (input.consume('action')) this._selectItemAction();
        else if (back()) { this.invActions = null; this._renderInventory(); }
        return;
      }
      if (input.consume('left')) this._moveInventory(-1, 0);
      if (input.consume('right')) this._moveInventory(1, 0);
      if (input.consume('up')) this._moveInventory(0, -1);
      if (input.consume('down')) this._moveInventory(0, 1);
      if (input.consume('action')) this._openItemActions();
      else if (back()) this.closeInventory();
      return;
    }

    if (this.menuOpen) {
      const n = this.menuItems.length;
      if (input.consume('up')) { this.menuIndex = (this.menuIndex - 1 + n) % n; audio.sfx('tic'); this._renderMenu(); }
      if (input.consume('down')) { this.menuIndex = (this.menuIndex + 1) % n; audio.sfx('tic'); this._renderMenu(); }
      // Gauche / droite : pour les lignes réglables (volumes)
      for (const [key, d] of [['left', -1], ['right', 1]]) {
        const item = this.menuItems[this.menuIndex];
        if (input.consume(key) && item && item.adjust) { item.adjust(d); audio.sfx('ok'); this._renderMenu(); }
      }
      if (input.consume('action')) this._selectMenuItem();
      else if (back()) this.closeMenu();
    }
  }

  update(dt) {
    document.body.classList.toggle('window-open', this.busy); // l'onglet du carnet s'efface
    // Effet "machine à écrire"
    if (this.dialogOpen && this.typing) {
      this.shown += dt * TEXT_SPEED;
      const before = Math.floor((this.shown - dt * TEXT_SPEED) / 4);
      const n = Math.min(this.fullText.length, Math.floor(this.shown));
      if (this.voice && n < this.fullText.length && Math.floor(this.shown / 4) !== before) audio.sfx('voix', this.voice);
      this.el.text.textContent = this.fullText.slice(0, n);
      if (n >= this.fullText.length) {
        this.typing = false;
        this.el.next.classList.add('visible');
      }
    }
    // Horloge mise à jour toutes les secondes
    this.clockTimer -= dt;
    if (this.clockTimer <= 0) {
      this.clockTimer = 1;
      this._updateClock();
    }
  }

  _updateClock() {
    const now = clock.date();
    this.el.date.textContent = now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + season().icon;
    this.el.time.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
}
