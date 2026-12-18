// =========================================================
// main.js — point d'entrée : écran titre, écran d'accueil, puis le jeu
// =========================================================

import { firebaseConfig, firebaseReady } from './config.js';
import { Lobby, LAST_ROOM_KEY } from './lobby.js';
import { Network } from './network.js';
import { startGame } from './game.js';
import { TitleScreen } from './title.js';
import { audio } from './audio.js';

// Le test "deux onglets" n'est proposé que sur ton ordinateur (pas sur GitHub Pages)
const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const LOCAL_TEST_CODE = 'TEST-0000';

// ---------- Son ----------
audio.init();
document.addEventListener('click', (e) => { if (e.target.closest('button')) audio.sfx('ok'); });
const muteButton = document.getElementById('mute');
const showMute = () => { muteButton.textContent = audio.settings.muted ? '🔇' : '🔊'; };
muteButton.addEventListener('click', () => { audio.toggleMute(); showMute(); });
showMute();

// ---------- Écran titre ----------
const title = new TitleScreen();
await title.waitForStart();

const lobby = new Lobby({ onlineReady: firebaseReady, localTest: isLocalhost });

/** Traduit les erreurs techniques en messages compréhensibles. */
function explain(err) {
  const msg = String((err && (err.code || err.message)) || err);
  if (msg.includes('PERMISSION_DENIED') || msg.includes('permission')) {
    return 'Accès refusé par Firebase : vérifie les règles de sécurité (voir GUIDE.md).';
  }
  if (msg.includes('operation-not-allowed') || msg.includes('admin-restricted')) {
    return 'Active la connexion « Anonyme » dans Firebase › Authentication (voir GUIDE.md).';
  }
  if (msg.includes('Failed to fetch') || msg.includes('network') || msg.includes('import')) {
    return 'Impossible de joindre Firebase : vérifie ta connexion Internet.';
  }
  return msg;
}

let choice;
let net = null;

// On reste sur l'écran d'accueil tant que la connexion n'a pas réussi
for (;;) {
  choice = await lobby.choose();
  if (choice.mode === 'solo') break;

  try {
    lobby.setStatus('Connexion à l’île…');
    // On ne charge le code réseau que si on en a besoin
    const db = choice.mode === 'local'
      ? await (await import('./db-local.js')).createLocalDB()
      : await (await import('./db-firebase.js')).createFirebaseDB(firebaseConfig);
    net = new Network(db, choice.profile);

    if (choice.mode === 'local') {
      net.code = LOCAL_TEST_CODE;
      if (!(await net.roomExists())) await net.createRoom(LOCAL_TEST_CODE);
    } else if (choice.create) {
      await net.createRoom();
    } else {
      net.code = Network.normalizeCode(choice.code);
      if (!(await net.roomExists())) throw new Error(`Aucune île ne porte le code « ${net.code} ». Vérifie-le !`);
    }
    if (choice.mode === 'online') localStorage.setItem(LAST_ROOM_KEY, net.code);
    break;
  } catch (err) {
    console.error(err);
    lobby.setStatus(explain(err), true);
    net = null;
  }
}

lobby.hide();
muteButton.classList.add('hidden'); // en jeu : menu › Réglages
title.stop();
await startGame({ profile: choice.profile, net });
