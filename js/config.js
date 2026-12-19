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
  apiKey: 'AIzaSyD2BeeFV5CCCEw-ccs_uSiAOgR7wSIoAAU',
  authDomain: 'perle-ecume.firebaseapp.com',
  databaseURL: 'https://perle-ecume-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'perle-ecume',
  storageBucket: 'perle-ecume.firebasestorage.app',
  messagingSenderId: '958648095136',
  appId: '1:958648095136:web:46385b4d802ed8dcdf94c5',
};

/** Vrai si la configuration a été remplie. */
export const firebaseReady = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('COLLE');
