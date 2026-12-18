// =========================================================
// config.js — configuration de Firebase (pour la coop en ligne)
//
// 👉 Suis le fichier GUIDE.md, partie « Configurer Firebase », puis
//    remplace l'objet ci-dessous par celui que Firebase te donne.
//
// Ces valeurs ne sont PAS secrètes : elles servent juste à dire au jeu
// quel projet Firebase utiliser. Ce qui protège tes données, ce sont les
// règles de sécurité (voir le guide).
//
// Tant que apiKey contient "COLLE", le jeu reste jouable en solo et
// les boutons de coop en ligne sont désactivés.
// =========================================================

export const firebaseConfig = {
  apiKey: 'COLLE_TA_CLE_ICI',
  authDomain: 'ton-projet.firebaseapp.com',
  databaseURL: 'https://ton-projet-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'ton-projet',
  storageBucket: 'ton-projet.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000',
};

/** Vrai si la configuration a été remplie. */
export const firebaseReady = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('COLLE');
