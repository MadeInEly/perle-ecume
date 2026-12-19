// =========================================================
// network.js — la coop : salons, joueurs, monde partagé, habitants, chat
//
// Organisation des données dans la base (une "île" = un salon) :
//
//   rooms/PLAGE-4821/
//     meta                  → date de création, créateur
//     players/{uid}         → nom, apparence, case, direction, émote… (en direct)
//     saves/{uid}           → sac et position de chaque joueur (sauvegarde)
//     world/items/{"x,y"}   → objets posés au sol
//     world/trees/{"x,y"}   → fruits restants et heure de repousse
//     world/plants/{"x,y"}  → jardin (espèce, pousse, dernier arrosage)
//     world/project/{k}     → matériaux donnés pour le phare
//     world/builders/{uid}  → qui a participé au chantier
//     world/homes/{h0…}     → chambre de chaque joueur (papier peint, sol)
//     world/contest         → concours de pêche : info, scores/{uid}
//     world/race            → course de crabes : info, lanes/{c0…c3}
//     world/gifts/{uid}/…   → cadeaux en attente pour un joueur
//     world/bugs/{id}       → insectes (espèce et case)
//     npcs/{id}             → position des habitants (écrite par "l'hôte")
//     npcTalk/{id}          → "quelqu'un parle à cet habitant, il doit s'arrêter"
//     chat/{id}             → messages
//
// L'HÔTE est le joueur arrivé en premier parmi ceux connectés. C'est lui
// qui fait vivre les habitants et apparaître les objets ; les autres
// recopient. S'il part, le suivant prend le relais automatiquement.
// =========================================================

/** Enlève les valeurs "undefined" (Firebase les refuse). */
const clean = (o) => JSON.parse(JSON.stringify(o));

const CODE_WORDS = ['PLAGE', 'CORAIL', 'VAGUE', 'MOUETTE', 'ECUME', 'LAGON', 'SABLE', 'PHARE', 'COQUILLE', 'MAREE'];

/** Un joueur sans nouvelles depuis ce délai est considéré parti (base locale uniquement). */
const STALE_MS = 35000;

export class Network {
  /**
   * @param db      adaptateur (db-firebase.js ou db-local.js)
   * @param profile { name, look }
   */
  constructor(db, profile) {
    this.db = db;
    this.uid = db.uid;
    this.profile = profile;
    this.code = null;
    this.players = new Map(); // uid -> données publiques
    this.handlers = {};
    this.joinedAt = 0;
  }

  // ---------------- Petits outils ----------------

  on(event, cb) {
    (this.handlers[event] = this.handlers[event] || []).push(cb);
  }

  _emit(event, ...args) {
    for (const cb of this.handlers[event] || []) cb(...args);
  }

  path(p) {
    return `rooms/${this.code}/${p}`;
  }

  /** Normalise un code tapé par un joueur : "plage 4821" → "PLAGE-4821". */
  static normalizeCode(text) {
    const t = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = t.match(/^([A-Z]+)(\d+)$/);
    return m ? `${m[1]}-${m[2]}` : t;
  }

  // ---------------- Salons ----------------

  async roomExists(code = this.code) {
    return !!(await this.db.get(`rooms/${code}/meta`));
  }

  /** Crée une nouvelle île avec un code libre (ou le code imposé). */
  async createRoom(forcedCode = null) {
    for (let i = 0; i < 10; i++) {
      const word = CODE_WORDS[Math.floor(Math.random() * CODE_WORDS.length)];
      const code = forcedCode || `${word}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      if (!forcedCode && (await this.roomExists(code))) continue;
      this.code = code;
      await this.db.set(this.path('meta'), { createdAt: Date.now(), by: this.profile.name });
      return code;
    }
    throw new Error('Impossible de trouver un code libre, réessaie.');
  }

  /** Entre sur l'île : on s'annonce, et on écoute les autres joueurs. */
  async join(state) {
    this.joinedAt = Date.now();
    this.state = state;
    this.leaving = false; // vrai quand la page se ferme : plus rien à envoyer
    // À brancher AVANT _announce : la page qui se ferme ne doit pas se réannoncer
    window.addEventListener('pagehide', () => { this.leaving = true; });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) { this.leaving = false; this._announce(); } // retour par le bouton « précédent »
    });
    await this._announce();

    const onPlayer = (uid, data) => {
      if (!data.name) { // fiche incomplète : la nôtre se répare, celle d'un autre s'ignore
        if (uid === this.uid) this._announce();
        return;
      }
      this.players.set(uid, data);
      if (uid !== this.uid && this._isFresh(data)) this._emit('player', uid, data);
    };
    this.db.onChild(this.path('players'), {
      added: onPlayer,
      changed: onPlayer,
      removed: (uid) => {
        // Après une coupure, le serveur a pu nous croire partis : on se représente
        if (uid === this.uid) { this._announce(); return; }
        this.players.delete(uid);
        this._emit('playerLeave', uid);
      },
    });

    // Battement de cœur : prouve qu'on est toujours là (utile surtout en local)
    this.heartbeat = setInterval(() => {
      this.sendState({});
      if (this.db.local) {
        for (const [uid, data] of this.players) {
          if (uid !== this.uid && !this._isFresh(data)) {
            this.players.delete(uid);
            this._emit('playerLeave', uid);
          }
        }
      }
    }, 10000);
  }

  /** Écrit notre fiche complète, effacée automatiquement à la déconnexion. */
  async _announce() {
    if (this.leaving) return;
    const me = clean({
      name: this.profile.name, look: this.profile.look, ...this.state,
      active: !document.hidden, joinedAt: this.joinedAt, ts: Date.now(),
    });
    this.players.set(this.uid, me);
    const path = this.path(`players/${this.uid}`);
    await this.db.set(path, me);
    this.db.removeOnDisconnect(path);
  }

  /** Avec Firebase, la déconnexion est gérée par le serveur ; en local, on regarde l'heure. */
  _isFresh(data, uid = null) {
    if (uid === this.uid) return true; // nous, on est forcément là !
    return !this.db.local || Date.now() - (data.ts || 0) < STALE_MS;
  }

  /** Envoie notre état (position, direction, émote…). */
  sendState(state) {
    if (this.leaving) return undefined;
    Object.assign(this.state, state); // gardé pour pouvoir se représenter
    return this.db.update(this.path(`players/${this.uid}`), clean({ ...state, ts: Date.now() }));
  }

  /** Nombre de joueurs connectés (nous compris). */
  get playerCount() {
    let n = 0;
    for (const [uid, data] of this.players) if (this._isFresh(data, uid)) n++;
    return n;
  }

  /**
   * Sommes-nous l'hôte ?
   * = arrivé le plus tôt parmi les joueurs connectés ET dont la fenêtre est
   * au premier plan. (Un onglet en arrière-plan, ou un téléphone verrouillé,
   * est mis en pause par le navigateur : il ne pourrait plus faire vivre l'île.)
   */
  isHost() {
    const pick = (onlyActive) => {
      let best = null;
      for (const [uid, data] of this.players) {
        if (!this._isFresh(data, uid)) continue;
        if (onlyActive && data.active === false) continue;
        if (!best || data.joinedAt < best.joinedAt || (data.joinedAt === best.joinedAt && uid < best.uid)) {
          best = { uid, joinedAt: data.joinedAt };
        }
      }
      return best;
    };
    const best = pick(true) || pick(false);
    return !best || best.uid === this.uid;
  }

  /** Prévient les autres quand notre fenêtre passe au premier plan ou en arrière-plan. */
  setActive(active) {
    const me = this.players.get(this.uid);
    if (me) me.active = active;
    return this.sendState({ active });
  }

  leave() {
    this.leaving = true; // sinon, on se réannoncerait en voyant notre fiche disparaître
    clearInterval(this.heartbeat);
    return this.db.remove(this.path(`players/${this.uid}`));
  }

  // ---------------- Monde partagé ----------------

  async loadWorld() {
    return (await this.db.get(this.path('world'))) || {};
  }

  /** Recopie en direct les changements du monde faits par les autres joueurs. */
  listenWorld(world) {
    this.db.onChild(this.path('world/items'), {
      added: (k, id) => world.applyRemoteItem(k, id),
      changed: (k, id) => world.applyRemoteItem(k, id),
      removed: (k) => world.applyRemoteItem(k, null),
    });
    this.db.onChild(this.path('world/trees'), {
      added: (k, s) => world.applyRemoteTree(k, s),
      changed: (k, s) => world.applyRemoteTree(k, s),
      removed: (k) => world.applyRemoteTree(k, null),
    });
    this.db.onChild(this.path('world/plants'), {
      added: (k, s) => world.applyRemotePlant(k, s),
      changed: (k, s) => world.applyRemotePlant(k, s),
      removed: (k) => world.applyRemotePlant(k, null),
    });
    const project = (k, n) => world.applyRemoteProject(k, n);
    this.db.onChild(this.path('world/project'), { added: project, changed: project, removed: (k) => project(k, 0) });
    const builder = (uid, b) => world.builders.set(uid, b);
    this.db.onChild(this.path('world/builders'), { added: builder, changed: builder });
    const home = (k, h) => world.homes.set(k, h);
    this.db.onChild(this.path('world/homes'), { added: home, changed: home });
  }

  /** Retire une donnée du monde ; vrai seulement pour LE joueur qui l'a eue en premier. */
  async _take(path) {
    let took = false;
    const res = await this.db.transaction(this.path(path), (current) => {
      took = current !== null;
      return null;
    });
    return res.committed && took;
  }

  takePlant(k) {
    return this._take(`world/plants/${k}`);
  }

  /** "Tuyau" que world.js utilise pour publier ses propres changements. */
  worldSink() {
    return {
      placeItem: (k, id) => this.db.set(this.path(`world/items/${k}`), id),
      removeItem: (k) => this.db.remove(this.path(`world/items/${k}`)),
      setHome: (k, h) => this.db.set(this.path(`world/homes/${k}`), clean(h)),
      // Transaction : deux joueurs ne peuvent pas prendre la même chambre
      claimHome: async (k, h) => {
        const res = await this.db.transaction(this.path(`world/homes/${k}`), (current) => (current === null ? clean(h) : undefined));
        return res.committed;
      },
      setBuilder: (uid, b) => this.db.set(this.path(`world/builders/${uid}`), clean(b)),
      // Transaction : deux dons en même temps s'additionnent, sans dépasser max
      contribute: async (k, n, max) => {
        let added = 0;
        const res = await this.db.transaction(this.path(`world/project/${k}`), (current) => {
          const after = Math.min(max, (current || 0) + n);
          added = after - (current || 0);
          return after;
        });
        return res.committed ? added : 0;
      },
      setPlant: (k, s) => (s ? this.db.set(this.path(`world/plants/${k}`), clean(s)) : this.db.remove(this.path(`world/plants/${k}`))),
      setTree: (k, s) => this.db.set(this.path(`world/trees/${k}`), clean(s)),
    };
  }

  /**
   * Ramasse un objet SANS risque de doublon : si deux joueurs appuient en même
   * temps, la "transaction" garantit qu'un seul des deux l'obtient.
   */
  async takeItem(k, id) {
    let took = false;
    const res = await this.db.transaction(this.path(`world/items/${k}`), (current) => {
      if (current === id) { took = true; return null; }
      took = false;
      // Firebase appelle parfois d'abord avec null (valeur pas encore connue) :
      // on renvoie null, et il recommence avec la vraie valeur si besoin.
      return current === null ? null : undefined;
    });
    return res.committed && took;
  }

  // ---------------- Insectes ----------------

  listenBugs(bugs) {
    const apply = (id, state) => bugs.apply(id, state);
    this.db.onChild(this.path('world/bugs'), { added: apply, changed: apply, removed: (id) => apply(id, null) });
  }

  bugSink() {
    return {
      set: (id, state) => this.db.set(this.path(`world/bugs/${id}`), clean(state)),
      remove: (id) => this.db.remove(this.path(`world/bugs/${id}`)),
      // Même principe que takeItem : un seul joueur peut l'attraper
      take: (id) => this._take(`world/bugs/${id}`),
    };
  }

  // ---------------- Concours et course (voir events.js) ----------------

  listenEvents({ contest, score, race, lane }) {
    const info = (cb) => (k, v) => { if (k === 'info') cb(v); };
    this.db.onChild(this.path('world/contest'), { added: info(contest), changed: info(contest) });
    this.db.onChild(this.path('world/contest/scores'), { added: score, changed: score });
    this.db.onChild(this.path('world/race'), { added: info(race), changed: info(race) });
    this.db.onChild(this.path('world/race/lanes'), { added: lane, changed: lane, removed: (k) => lane(k, null) });
  }

  // Un nouvel événement remplace entièrement l'ancien (scores et couloirs compris)
  setContest(info) { return this.db.set(this.path('world/contest'), { info: clean(info) }); }
  setContestScore(uid, s) { return this.db.set(this.path(`world/contest/scores/${uid}`), clean(s)); }
  setRace(info) { return this.db.set(this.path('world/race'), { info: clean(info) }); }
  setRaceInfo(info) { return this.db.set(this.path('world/race/info'), clean(info)); }
  setLane(k, l) { return this.db.set(this.path(`world/race/lanes/${k}`), clean(l)); }

  /** Réserve un couloir : deux joueurs ne peuvent pas prendre le même crabe. */
  async claimLane(k, l) {
    const res = await this.db.transaction(this.path(`world/race/lanes/${k}`), (current) => (current === null ? clean(l) : undefined));
    return res.committed;
  }

  // ---------------- Cadeaux ----------------

  /** Envoie un cadeau { id, n } à un autre joueur. */
  sendGift(toUid, gift) {
    return this.db.push(this.path(`world/gifts/${toUid}`), clean({ ...gift, from: this.profile.name }));
  }

  /** cb(clé, cadeau) pour chaque cadeau reçu, y compris ceux arrivés en notre absence. */
  listenGifts(cb) {
    this.db.onChild(this.path(`world/gifts/${this.uid}`), { added: cb });
  }

  removeGift(key) {
    return this.db.remove(this.path(`world/gifts/${this.uid}/${key}`));
  }

  // ---------------- Habitants ----------------

  sendNpc(id, state) {
    return this.db.set(this.path(`npcs/${id}`), clean(state));
  }

  listenNpcs(cb) {
    this.db.onChild(this.path('npcs'), { added: cb, changed: cb });
  }

  /** Prévient l'hôte qu'on parle à un habitant (data = { dir }) ou qu'on a fini (null). */
  sendNpcTalk(id, data) {
    return data ? this.db.set(this.path(`npcTalk/${id}`), clean(data)) : this.db.remove(this.path(`npcTalk/${id}`));
  }

  listenNpcTalk(cb) {
    this.db.onChild(this.path('npcTalk'), {
      added: cb,
      changed: cb,
      removed: (id) => cb(id, null),
    });
  }

  // ---------------- Chat ----------------

  sendChat(text) {
    return this.db.push(this.path('chat'), { uid: this.uid, name: this.profile.name, text: text.slice(0, 120), ts: Date.now() });
  }

  listenChat(cb) {
    this.db.onChild(this.path('chat'), { added: (k, msg) => cb(msg) }, { limitToLast: 20 });
  }

  // ---------------- Sauvegarde du joueur ----------------

  savePlayer(data) {
    return this.db.set(this.path(`saves/${this.uid}`), clean(data));
  }

  loadPlayer() {
    return this.db.get(this.path(`saves/${this.uid}`));
  }
}
