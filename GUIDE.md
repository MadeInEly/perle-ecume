# 📘 Guide : mettre Perle d'Écume en ligne et jouer entre amis

Ce guide part de zéro. Compte environ **30 minutes** la première fois.
Tu n'as besoin que d'un navigateur : pas de logiciel à installer.

Il y a trois grandes étapes :

1. **GitHub** : héberger le jeu gratuitement → tu obtiens un lien.
2. **Firebase** : la base de données qui permet de jouer ensemble.
3. **Inviter tes amis** : leur envoyer le lien.

> 💡 Le mode **solo** marche dès l'étape 1. Firebase n'est nécessaire que pour la coop.

---

## 1. Mettre le jeu sur GitHub Pages

### 1.1 Créer un compte et un dépôt
1. Va sur <https://github.com> et crée un compte (gratuit).
2. En haut à droite, clique sur **+** › **New repository**.
3. **Repository name** : par exemple `perle-ecume` (sans espace ni accent).
4. Coche **Public** (obligatoire pour GitHub Pages gratuit).
5. Clique sur **Create repository**.

### 1.2 Envoyer les fichiers
1. Sur la page du dépôt, clique sur le lien **uploading an existing file**.
2. Glisse-dépose **le contenu** du dossier du jeu : `index.html`, `README.md`,
   `GUIDE.md`, `manifest.webmanifest` et les dossiers `css`, `js` et `icons`.
   ⚠️ Glisse les dossiers eux-mêmes, pas seulement les fichiers qu'ils contiennent :
   GitHub doit garder la structure `js/main.js`, `css/style.css`…
   (Le dossier `.claude`, s'il est là, ne sert qu'aux tests : inutile de l'envoyer.)
3. En bas, clique sur **Commit changes**.

### 1.3 Activer GitHub Pages
1. Dans le dépôt : **Settings** › **Pages** (menu de gauche).
2. **Source** : *Deploy from a branch*.
3. **Branch** : `main` et dossier `/ (root)`, puis **Save**.
4. Attends 1 à 2 minutes et recharge la page : ton lien apparaît, du genre
   `https://ton-pseudo.github.io/perle-ecume/`.

🎉 Ouvre-le : le jeu marche déjà en solo.

### Mettre à jour le jeu plus tard
Refais **Add file › Upload files** avec les fichiers modifiés : ils remplacent les anciens.
Le site se met à jour en 1 à 2 minutes (recharge avec **Ctrl + F5** pour voir la nouvelle version).

---

## 2. Activer la coop avec Firebase

Firebase est un service de Google. L'offre gratuite (« Spark ») suffit
largement pour quelques amis et **ne demande pas de carte bancaire**.

### 2.1 Créer le projet
1. Va sur <https://console.firebase.google.com> et connecte-toi avec un compte Google.
2. **Créer un projet** › nom : `perle-ecume` › tu peux désactiver Google Analytics
   (inutile ici) › **Créer le projet**.

### 2.2 Créer la base de données
1. Menu de gauche : **Créer** (ou *Build*) › **Realtime Database**.
   ⚠️ Bien *Realtime Database*, **pas** *Firestore*.
2. **Créer une base de données**.
3. Emplacement : **Belgique (europe-west1)** (le plus proche de la France).
4. Choisis **Démarrer en mode verrouillé**. On mettra les bonnes règles juste après.

### 2.3 Activer la connexion anonyme
Chaque joueur reçoit un identifiant invisible, sans compte ni mot de passe.
1. Menu de gauche : **Créer** › **Authentication** › **Commencer**.
2. Onglet **Mode de connexion** (*Sign-in method*) › **Anonyme** › **Activer** › **Enregistrer**.

### 2.4 Coller les règles de sécurité
Elles empêchent n'importe qui de tout effacer : chacun ne peut modifier que son
propre personnage et sa propre sauvegarde.

1. **Realtime Database** › onglet **Règles**.
2. Remplace tout le texte par celui-ci, puis clique sur **Publier** :

```json
{
  "rules": {
    "rooms": {
      "$room": {
        ".read": "auth != null",
        "meta": {
          ".write": "auth != null && !data.exists()"
        },
        "players": {
          "$uid": {
            ".write": "auth != null && auth.uid === $uid"
          }
        },
        "saves": {
          "$uid": {
            ".write": "auth != null && auth.uid === $uid"
          }
        },
        "world": {
          ".write": "auth != null && root.child('rooms').child($room).child('meta').exists()"
        },
        "npcs": {
          ".write": "auth != null"
        },
        "npcTalk": {
          ".write": "auth != null"
        },
        "chat": {
          "$msg": {
            ".write": "auth != null && !data.exists()",
            ".validate": "newData.child('uid').val() === auth.uid && newData.child('text').isString() && newData.child('text').val().length <= 120"
          }
        }
      }
    }
  }
}
```

En clair : il faut être connecté pour lire ; une île ne peut être créée qu'une fois ;
on ne touche qu'à son propre joueur ; et un message de chat ne peut être ni modifié,
ni signé du nom de quelqu'un d'autre, ni dépasser 120 caractères.

### 2.5 Relier le jeu à ton projet
1. Dans Firebase, clique sur la **roue dentée ⚙️** › **Paramètres du projet**.
2. En bas, section **Vos applications** › clique sur l'icône **`</>`** (Web).
3. Surnom : `perle-ecume` (ne coche **pas** *Firebase Hosting*) › **Enregistrer l'appli**.
4. Firebase affiche un bloc `const firebaseConfig = { ... }`. Garde la page ouverte.
5. Sur GitHub, ouvre `js/config.js` › clique sur le **crayon ✏️** pour le modifier.
6. Remplace les valeurs entre guillemets par les tiennes. Ça ressemble à ceci :

```js
export const firebaseConfig = {
  apiKey: 'AIzaSy...',
  authDomain: 'perle-ecume-xxxxx.firebaseapp.com',
  databaseURL: 'https://perle-ecume-xxxxx-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'perle-ecume-xxxxx',
  storageBucket: 'perle-ecume-xxxxx.appspot.com',
  messagingSenderId: '1234567890',
  appId: '1:1234567890:web:abcdef',
};
```

7. ⚠️ Vérifie que **`databaseURL`** est bien là. S'il manque dans le bloc donné par
   Firebase, copie-le depuis la page **Realtime Database** (l'adresse en haut, qui
   commence par `https://` et finit par `firebasedatabase.app`).
8. **Commit changes**.

> 🔐 **Est-ce grave que ces valeurs soient publiques ?** Non : elles servent juste à
> *trouver* ton projet, comme une adresse postale. Ce qui protège tes données, ce sont
> les **règles** de l'étape 2.4.

### 2.6 Autoriser ton site
Normalement c'est automatique, mais vérifie :
**Authentication** › **Paramètres** › **Domaines autorisés** : `ton-pseudo.github.io`
doit être dans la liste. Sinon, clique sur **Ajouter un domaine** et ajoute-le.

### 2.7 Tester
Ouvre ton jeu, recharge avec **Ctrl + F5**, et clique sur **✨ Créer une île en ligne**.
Si tu arrives sur l'île avec un code en haut à gauche (ex. `PLAGE-4821`), c'est gagné ! 🎉

---

## 3. Jouer avec tes amis

1. Crée une île : le jeu te donne un **code**.
2. Menu (**Échap** ou **☰**) › **🔗 Inviter des amis** : le lien d'invitation est copié.
   Il ressemble à `https://ton-pseudo.github.io/perle-ecume/?salon=PLAGE-4821`.
3. Envoie-le sur Discord, WhatsApp, SMS… Tes amis l'ouvrent, choisissent un prénom et
   une tenue, puis cliquent sur **Rejoindre** : le code est déjà rempli.
4. Pour revenir plus tard sur la même île, le bouton **↩️ Retourner sur l'île …** apparaît
   sur l'écran d'accueil. Sinon, retape simplement le code.

L'île est sauvegardée en ligne : objets au sol, arbres, insectes, jardin, meubles, chambres, phare, et le sac et les records
de chaque joueur.
Elle continue d'exister même quand tout le monde est parti.

### L'installer sur un téléphone
Sur la page du jeu, menu du navigateur › **Ajouter à l'écran d'accueil**. Le jeu s'ouvre alors
en plein écran, avec son icône.
⚠️ Sur iPhone, le jeu installé ne retrouve pas la partie solo commencée dans Safari : choisis
l'un ou l'autre dès le début.

### Bon à savoir
- **2 à 4 joueurs** recommandé (techniquement, ça marche aussi à plus).
- Le premier joueur arrivé « fait vivre » les habitants (c'est l'**hôte**). S'il s'en va
  ou met le jeu en arrière-plan, un autre joueur prend le relais tout seul.
- Les joueurs se traversent entre eux (pas de bousculade), mais pas les habitants.
- Si deux joueurs ramassent le même coquillage au même moment, un seul l'obtient.

---

## 4. Tester la coop tout seul

### Sur ton ordinateur, sans Firebase
Lance le jeu en local (voir README : `python -m http.server 8080`, puis
<http://localhost:8080>). Sur l'écran d'accueil, un bouton
**🧪 Tester la coop dans 2 onglets** apparaît : clique dessus dans **deux onglets**
côte à côte. Tu verras ton deuxième personnage dans l'autre onglet. Les données
restent dans ton navigateur, rien ne part sur Internet. (Ce bouton n'existe pas sur
GitHub Pages.)

### Avec Firebase
⚠️ Deux onglets du **même** navigateur partagent la même connexion Firebase : le jeu
les prend pour le même joueur. Pour tester à deux, utilise :
- une **fenêtre de navigation privée** (Ctrl + Maj + N) à côté de la fenêtre normale ;
- ou deux navigateurs différents (Chrome + Firefox) ;
- ou ton téléphone.

---

## 5. Problèmes fréquents

| Message ou souci | Solution |
|---|---|
| « La coop en ligne n'est pas encore configurée » | `js/config.js` contient encore `COLLE_TA_CLE_ICI` (étape 2.5). |
| « Accès refusé par Firebase : vérifie les règles » | Recolle les règles (étape 2.4) et clique bien sur **Publier**. |
| « Active la connexion Anonyme » | Étape 2.3. |
| « Aucune île ne porte le code … » | Vérifie le code : lettres, tiret et 4 chiffres (`PLAGE-4821`). |
| Rien ne se passe, écran figé | Ouvre la console (**F12** › Console) : le message en rouge dit ce qui coince. |
| Mes modifs n'apparaissent pas | **Ctrl + F5**, et attends 1 à 2 min après un envoi sur GitHub. |
| Page blanche en ouvrant `index.html` en double-cliquant | Normal : il faut un serveur (GitHub Pages ou `python -m http.server`). |
| Pas de son | Menu › *Réglages*, puis le volume de l'appareil. Sur iPhone, vérifie aussi le bouton silencieux. |
| Erreur `auth/unauthorized-domain` | Étape 2.6. |

### Effacer une île
Dans Firebase › **Realtime Database** › onglet **Données** : survole `rooms` › le code
de l'île › clique sur la **corbeille**. ⚠️ C'est définitif.
