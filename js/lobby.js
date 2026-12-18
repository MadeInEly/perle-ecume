// =========================================================
// lobby.js — l'écran d'accueil
// On y choisit son prénom, ses couleurs, et comment jouer :
// seul, en créant une île en ligne, ou en rejoignant celle d'un ami.
// =========================================================

import { LookEditor, loadProfile, saveProfile, lookFromProfile } from './look.js';

export const LAST_ROOM_KEY = 'perle-ecume-dernier-salon';

export class Lobby {
  /**
   * @param opts.onlineReady vrai si Firebase est configuré
   * @param opts.localTest   vrai pour proposer le test à deux onglets
   */
  constructor({ onlineReady, localTest }) {
    const $ = (id) => document.getElementById(id);
    this.el = {
      root: $('lobby'), name: $('lobby-name'), solo: $('lobby-solo'), create: $('lobby-create'),
      code: $('lobby-code'), join: $('lobby-join'), resume: $('lobby-resume'),
      local: $('lobby-local'), status: $('lobby-status'), onlineInfo: $('lobby-online-info'),
    };

    // Profil enregistré (ou apparence au hasard la première fois)
    this.profile = loadProfile();
    this.el.name.value = this.profile.name;
    this.editor = new LookEditor($('lobby-look'), $('lobby-preview'), this.profile);
    $('lobby-random').addEventListener('click', () => this.editor.random());
    $('lobby-dress').addEventListener('click', () => {
      const hidden = $('lobby-look').classList.toggle('hidden');
      $('lobby-dress').textContent = hidden ? '👕 Changer d’apparence' : '👕 C’est parfait !';
    });

    // Coop en ligne disponible ?
    for (const b of [this.el.create, this.el.join, this.el.code]) b.disabled = !onlineReady;
    if (!onlineReady) {
      this.el.onlineInfo.textContent = 'La coop en ligne n’est pas encore configurée : suis le guide (GUIDE.md) pour l’activer.';
    }
    this.el.local.classList.toggle('hidden', !localTest);

    // Code dans l'adresse (lien d'invitation : ?salon=PLAGE-4821)
    const params = new URLSearchParams(window.location.search);
    if (params.get('salon')) this.el.code.value = params.get('salon');

    // Dernière île visitée
    const last = localStorage.getItem(LAST_ROOM_KEY);
    if (last && onlineReady && !params.get('salon')) {
      this.el.resume.textContent = `↩️ Retourner sur l’île ${last}`;
      this.el.resume.classList.remove('hidden');
      this.lastRoom = last;
    }
  }

  setStatus(text, isError = false) {
    this.el.status.textContent = text;
    this.el.status.classList.toggle('error', isError);
  }

  /**
   * Attend le choix du joueur. Renvoie une promesse :
   * { mode: 'solo' | 'online' | 'local', create, code, profile }
   */
  choose() {
    this.el.root.classList.remove('hidden');
    this._setBusy(false);
    return new Promise((resolve) => {
      const done = (choice) => {
        const name = this.el.name.value.trim().slice(0, 12);
        if (!name) {
          this.setStatus('Choisis d’abord un prénom 🙂', true);
          this.el.name.focus();
          return;
        }
        this.profile.name = name;
        saveProfile(this.profile);
        cleanup();
        this._setBusy(true);
        resolve({ ...choice, profile: { ...this.profile, look: lookFromProfile(this.profile) } });
      };
      const onSolo = () => done({ mode: 'solo' });
      const onCreate = () => done({ mode: 'online', create: true });
      const onJoin = () => {
        const code = this.el.code.value.trim();
        if (!code) { this.setStatus('Entre le code de l’île de ton ami.', true); return; }
        done({ mode: 'online', create: false, code });
      };
      const onResume = () => done({ mode: 'online', create: false, code: this.lastRoom });
      const onLocal = () => done({ mode: 'local' });
      const onKey = (e) => { if (e.key === 'Enter') onJoin(); };

      const binds = [
        [this.el.solo, 'click', onSolo], [this.el.create, 'click', onCreate],
        [this.el.join, 'click', onJoin], [this.el.resume, 'click', onResume],
        [this.el.local, 'click', onLocal], [this.el.code, 'keydown', onKey],
      ];
      binds.forEach(([el, ev, fn]) => el.addEventListener(ev, fn));
      const cleanup = () => binds.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn));
    });
  }

  _setBusy(busy) {
    this.el.root.classList.toggle('busy', busy);
  }

  hide() {
    this.el.root.classList.add('hidden');
  }
}
