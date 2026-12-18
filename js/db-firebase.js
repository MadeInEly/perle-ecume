// =========================================================
// db-firebase.js — accès à Firebase Realtime Database
//
// Le reste du jeu ne parle jamais directement à Firebase : il passe par
// ce petit "adaptateur", qui offre toujours les mêmes fonctions
// (set, get, onChild…). db-local.js offre exactement les mêmes, pour
// tester sans Internet. On peut ainsi changer de service sans tout réécrire.
//
// Le SDK Firebase est chargé depuis le CDN de Google, uniquement quand
// on choisit de jouer en ligne (aucune installation nécessaire).
// =========================================================

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

export async function createFirebaseDB(config) {
  const [appMod, authMod, db] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-database.js'),
  ]);

  const app = appMod.initializeApp(config);
  // Connexion "anonyme" : chaque navigateur reçoit un identifiant unique,
  // sans compte ni mot de passe.
  const cred = await authMod.signInAnonymously(authMod.getAuth(app));
  const database = db.getDatabase(app);
  const ref = (path) => db.ref(database, path);

  return {
    uid: cred.user.uid,
    local: false,

    set: (path, value) => db.set(ref(path), value),
    update: (path, values) => db.update(ref(path), values),
    remove: (path) => db.remove(ref(path)),
    push: (path, value) => db.push(ref(path), value),

    async get(path) {
      const snap = await db.get(ref(path));
      return snap.val();
    },

    /** Modification "atomique" : fn reçoit la valeur actuelle et renvoie la nouvelle (undefined = annuler). */
    async transaction(path, fn) {
      const res = await db.runTransaction(ref(path), fn);
      return { committed: res.committed, value: res.snapshot.val() };
    },

    /**
     * Écoute les enfants d'un chemin.
     * cbs = { added(key, value), changed(key, value), removed(key) }
     * opts.limitToLast = N : seulement les N derniers (pour le chat).
     */
    onChild(path, cbs, opts = {}) {
      let q = ref(path);
      if (opts.limitToLast) q = db.query(q, db.limitToLast(opts.limitToLast));
      const stops = [];
      if (cbs.added) stops.push(db.onChildAdded(q, (s) => cbs.added(s.key, s.val())));
      if (cbs.changed) stops.push(db.onChildChanged(q, (s) => cbs.changed(s.key, s.val())));
      if (cbs.removed) stops.push(db.onChildRemoved(q, (s) => cbs.removed(s.key)));
      return () => stops.forEach((stop) => stop());
    },

    /** Supprime automatiquement ce chemin si on perd la connexion (onglet fermé, réseau coupé…). */
    removeOnDisconnect: (path) => db.onDisconnect(ref(path)).remove(),
  };
}
