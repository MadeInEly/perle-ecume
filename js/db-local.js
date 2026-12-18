// =========================================================
// db-local.js — une "fausse" base de données, pour tester la coop
// entre deux onglets du même navigateur, sans Internet ni Firebase.
//
// Toutes les données sont rangées dans le localStorage (partagé par
// les onglets du même site). Quand un onglet écrit, les autres sont
// prévenus par l'événement "storage" et comparent les données.
//
// Elle offre exactement les mêmes fonctions que db-firebase.js.
// ⚠️ Uniquement pour tester : elle ne relie PAS des ordinateurs différents.
// =========================================================

const STORE_KEY = 'perle-ecume-db-locale';

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function readAll() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}

function getAt(tree, path) {
  let node = tree;
  for (const part of path.split('/')) {
    if (node == null || typeof node !== 'object') return null;
    node = node[part];
  }
  return node === undefined ? null : node;
}

/** Écrit (ou efface si value vaut null) à un chemin "a/b/c". */
function setAt(tree, path, value) {
  const parts = path.split('/');
  const last = parts.pop();
  let node = tree;
  const chain = [];
  for (const part of parts) {
    if (node[part] == null || typeof node[part] !== 'object') {
      if (value === null) return; // rien à effacer
      node[part] = {};
    }
    chain.push([node, part]);
    node = node[part];
  }
  if (value === null) delete node[last];
  else node[last] = clone(value);
  // Comme Firebase : un objet vide disparaît
  for (let i = chain.length - 1; i >= 0; i--) {
    const [parent, key] = chain[i];
    if (Object.keys(parent[key]).length === 0) delete parent[key];
  }
}

export async function createLocalDB() {
  // Un identifiant différent par ONGLET (sessionStorage n'est pas partagé entre onglets)
  let uid = sessionStorage.getItem('perle-uid-local');
  if (!uid) {
    uid = 'local-' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('perle-uid-local', uid);
  }

  const listeners = new Set();

  /** Compare l'ancien et le nouvel état de chaque chemin écouté. */
  function notify() {
    const tree = readAll();
    for (const l of listeners) {
      const now = getAt(tree, l.path) || {};
      const before = l.snapshot;
      for (const [k, v] of Object.entries(now)) {
        if (!(k in before)) l.cbs.added && l.cbs.added(k, clone(v));
        else if (JSON.stringify(before[k]) !== JSON.stringify(v)) l.cbs.changed && l.cbs.changed(k, clone(v));
      }
      for (const k of Object.keys(before)) if (!(k in now)) l.cbs.removed && l.cbs.removed(k);
      l.snapshot = clone(now);
    }
  }

  function write(path, value) {
    const tree = readAll();
    setAt(tree, path, value);
    localStorage.setItem(STORE_KEY, JSON.stringify(tree));
    notify(); // l'onglet qui écrit n'a pas d'événement "storage" : on se prévient soi-même
  }

  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) notify(); });

  return {
    uid,
    local: true,

    async set(path, value) { write(path, value); },
    async update(path, values) {
      const tree = readAll();
      for (const [k, v] of Object.entries(values)) setAt(tree, `${path}/${k}`, v);
      localStorage.setItem(STORE_KEY, JSON.stringify(tree));
      notify();
    },
    async remove(path) { write(path, null); },
    async push(path, value) {
      // Clé qui se trie dans l'ordre chronologique, comme celles de Firebase
      const key = Date.now().toString(36).padStart(10, '0') + Math.random().toString(36).slice(2, 6);
      write(`${path}/${key}`, value);
      return { key };
    },
    async get(path) { return clone(getAt(readAll(), path)); },

    async transaction(path, fn) {
      const current = getAt(readAll(), path);
      const next = fn(clone(current));
      if (next === undefined) return { committed: false, value: current };
      write(path, next);
      return { committed: true, value: next };
    },

    onChild(path, cbs, opts = {}) {
      const l = { path, cbs, snapshot: {} };
      // Premier passage : on annonce ce qui existe déjà (comme Firebase)
      const now = getAt(readAll(), path) || {};
      let keys = Object.keys(now).sort();
      if (opts.limitToLast) keys = keys.slice(-opts.limitToLast);
      for (const k of keys) cbs.added && cbs.added(k, clone(now[k]));
      l.snapshot = clone(now);
      listeners.add(l);
      return () => listeners.delete(l);
    },

    removeOnDisconnect(path) {
      window.addEventListener('pagehide', () => write(path, null));
    },
  };
}
