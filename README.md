# 🐚 Perle d'Écume

Un petit jeu de simulation de vie **cosy** en pixel art, sur une île côtière.
On s'y promène, on récolte, on pêche, on décore et on discute avec les habitants,
au rythme de l'heure réelle. Il se joue **seul ou à 2-4 amis en ligne**.

Tout est 100 % original : univers, personnages et graphismes dessinés en code.

> 🎉 **Version actuelle : 1.1.** Nouveau : le carnet 📖 (défis du jour et album), les perles
> et la boutique, enfin ouverte.

👉 **Pour le mettre en ligne et jouer entre amis, suis le [GUIDE.md](GUIDE.md).**

---

## 🎮 Contrôles

| Action | Clavier | Mobile |
|---|---|---|
| Marcher | Flèches, **ZQSD** (AZERTY) ou WASD (QWERTY) | Croix à gauche (on peut glisser le doigt) |
| Se tourner sans avancer | Appui **bref** sur une autre direction | Appui bref sur la croix |
| Courir | **Maj** maintenue | **B** maintenu |
| Parler, ramasser, secouer un arbre, pêcher, donner un coup de filet | **Espace**, **E** ou Entrée | **A** |
| Ouvrir le sac | **I** | **🎒** |
| Ouvrir le carnet | **J** (ou un clic sur l'onglet 📖) | Onglet **📖**, à droite |
| Annuler / passer | X ou Retour arrière | B |
| Émotes | **1** à **6** (ou via le menu) | **😊** |
| Écrire un message (coop) | **T**, puis Entrée pour envoyer | **💬** |
| Menu | **Échap**, **M** ou Tab | **☰** |

Les contrôles tactiles s'affichent tout seuls sur mobile. On peut les activer ou les
désactiver dans le menu › *Réglages*.

---

## 🏝️ La vie sur l'île

- **Ramasser** : coquillages et étoiles de mer sur la plage, branches au pied des arbres.
  De nouveaux objets apparaissent régulièrement.
- **Secouer les arbres** : les pommes (et les noix de coco des palmiers) tombent au sol.
  Elles repoussent 12 h plus tard (en temps réel).
- **Pêcher** 🎣 : face à l'eau, touche action › *Lancer la ligne*. Le bouchon tremble parfois
  pour rien : attends qu'il **plonge** (un « ! » s'affiche), puis appuie vite. 13 poissons,
  différents en mer et dans la rivière, selon l'heure et le mois.
- **Attraper des insectes** 🦋 : approche-toi **en marchant** (courir les fait fuir), puis
  touche action quand l'insecte est devant toi. 9 espèces, selon l'heure et le mois.
- **Ricochets** 🪨 : ramasse un galet plat sur la plage et place-toi face à la mer, par exemple
  sur la plage sud. Appuie quand le curseur est dans la zone verte : ça accélère à chaque rebond.
- **Jardiner** 🌱 : trouve des graines dans l'herbe (Capucine t'en offre pour commencer). Face à
  une case d'herbe, ouvre ton sac › *Planter*, puis touche action pour arroser. La plante ne
  pousse que si la terre est humide (12 h par arrosage), mais elle ne meurt jamais.
  Carotte 8 h, tulipe 12 h, fraise 16 h, tournesol 24 h. 🧪 Pour tester : `?jours=1`.
- **Atelier** 🔨 : l'établi est à droite de ta maison. 17 meubles et décorations à fabriquer
  avec tes trouvailles. Pour les installer, dehors ou dans ta chambre : sac › *Installer ici*. Pour les
  reprendre : touche action devant.
- **Cadeaux** 🎁 (coop) : à côté d'un ami, ouvre ton sac › *Offrir*. Si son sac est plein, le
  cadeau l'attend.
- **Quêtes du jour** 📜 : chaque habitant demande une chose par jour. Un « ! » jaune au-dessus
  de sa tête = il attend quelque chose ; vert = tu l'as dans ton sac. Les trois quêtes faites
  donnent une carte au trésor, et chacune 10 perles. La liste est dans le carnet › *Habitants*.
- **Carnet et défis du jour** 📖 : l'onglet sur le côté montre trois défis, différents chaque
  jour. Ils rapportent 10, 15 et 20 perles, plus 25 si les trois sont réussis. En coop, tout
  le monde a les mêmes défis, mais chacun avance de son côté.
- **Boutique** 🛍️ : « Le Coquillage », à l'est de la rivière. Tes perles y achètent des graines,
  5 chapeaux et 8 meubles introuvables ailleurs (4 en vitrine, qui changent chaque jour).
- **Album** : poissons, insectes, récoltes et trésors à compléter, avec un indice pour chaque case
  vide. Une page complète donne 60 perles ; l'album entier, un casque de scaphandre.
- **Le phare** 🏗️ : le chantier est au sud-ouest, au-dessus de la plage. Trois phases, des
  matériaux à apporter, et toute l'île peut participer. Une fois fini, il éclaire la nuit et la
  plage donne plus de trouvailles.
- **Chasse au trésor** 🗺️ : les cartes viennent des quêtes ou des bouteilles pêchées. Lis la
  carte depuis ton sac, va sur place et creuse avec la touche action : « froid », « tiède »,
  « brûlant »… 4 trésors décoratifs à trouver.
- **Ta chambre** 🏠 : touche action face à la maison au toit rouge. Installe tes meubles, et
  change le papier peint et le sol depuis le mur du fond. En coop, chaque joueur a sa chambre
  (8 au maximum par île) : on peut se rendre visite, mais pas emporter les affaires des autres.
- **Saisons** 🌸 : le décor suit le mois réel. Chaque saison a sa trouvaille (pétales, verre
  poli, champignons, boules de neige) et sa décoration à l'atelier. 🧪 Pour tester : `?mois=4`,
  `?mois=7`, `?mois=10` ou `?mois=1`.
- **Étoiles filantes** 🌠 : environ une nuit sur trois, entre 21 h et 5 h. Touche action quand
  une étoile passe pour faire un vœu (5 par nuit) : au matin, des éclats d'étoile attendent sur
  la plage. 🧪 Pour tester : `?heure=23&etoiles=1`, puis `?heure=10&jours=1`.
- **Concours de pêche** 🎣 : panneau près du ponton. Pendant 2 minutes, les centimètres de
  toutes tes prises s'additionnent, contre les habitants et tes amis.
- **Course de crabes** 🦀 : panneau de la plage sud-ouest. Choisis un crabe et appuie dans la
  zone verte pour l'encourager. En coop, les amis ont 20 secondes pour s'inscrire
  (menu › Rejoindre la course).
- **Apparence** 👕 (menu › Mon apparence, ou écran d'accueil) : peau, coupe, tenue, chapeau,
  lunettes… Trois chapeaux se gagnent (concours, course, album) et cinq s'achètent à la boutique.
- **Musique et sons** 🎵 : la mélodie change selon l'heure et le lieu, et on entend les vagues
  ou la rivière quand on s'en approche. Volumes dans le menu › *Réglages* (flèches gauche et
  droite, ou action pour passer au cran suivant).
- **Mes records** (menu) : ricochets, plus gros poissons, victoires.
- **Les habitants** : Maëlle la loutre, Pépin le hérisson et Capucine la lapine. Ils se
  promènent selon l'heure et rentrent dormir le soir.
- **Jour et nuit** : la lumière suit l'heure de ton appareil. 🧪 Pour tester la nuit, ajoute
  `?heure=22` à la fin de l'adresse. Et `?mois=7` pour voir les espèces de juillet
  (les deux ensemble : `?heure=22&mois=7`).
- **Sauvegarde** : automatique (toutes les 15 s et quand on quitte), dans le navigateur.
  « Nouvelle partie » dans le menu efface tout.

---

## 🤝 Jouer en coop

1. Sur l'écran d'accueil, choisis un prénom et une tenue, puis **✨ Créer une île en ligne**.
   Tu reçois un code (ex. `PLAGE-4821`).
2. Menu › **🔗 Inviter des amis** copie un lien du type `…/?salon=PLAGE-4821`.
3. Tes amis ouvrent ce lien et cliquent sur **Rejoindre**.

Ce qui est partagé : les objets au sol, les arbres, les insectes, le jardin, les meubles, les habitants, les émotes et le chat.
Chacun garde **son propre sac** sur chaque île. Tout est sauvegardé en ligne (Firebase) :
l'île existe toujours quand on revient.

La coop demande un petit réglage Firebase, gratuit, une seule fois : voir le
[GUIDE.md](GUIDE.md). En attendant, le mode solo marche sans rien configurer.

🧪 **Tester sans Firebase** : en local (`localhost`), le bouton *Tester la coop dans
2 onglets* simule une île en ligne entre deux onglets du même navigateur.

---

## 🖥️ Tester sur ton ordinateur

Le jeu utilise des *modules JavaScript* : il ne marche **pas** en double-cliquant sur
`index.html`, car le navigateur bloque les modules ouverts depuis un fichier. Il faut un
petit serveur local, au choix :

- **VS Code** : installe l'extension *Live Server*, clic droit sur `index.html` puis
  « Open with Live Server ».
- **Python** : dans le dossier du jeu, lance `python -m http.server 8080`, puis ouvre
  http://localhost:8080.

Sur GitHub Pages, tout marche directement, sans rien installer.

💡 Si une modification n'apparaît pas, le navigateur garde peut-être l'ancienne version
en mémoire : recharge avec **Ctrl + F5**.

---

## 📁 Organisation du code

```
index.html        la page (canvas + boîtes HTML de dialogue/menu/boutons)
css/style.css     l'apparence de l'interface
js/main.js        point d'entrée : écran titre, accueil puis lancement
js/title.js       écran titre : logo et survol de l'île
js/audio.js       effets sonores, ambiance, volumes
js/music.js       la musique : thème, ambiances, composition
icons/            icônes du jeu (onglet, écran d'accueil du téléphone)
manifest.webmanifest  permet d'ajouter le jeu à l'écran d'accueil
js/game.js        le jeu : chargement, interactions, menu, boucle
js/lobby.js       écran d'accueil (prénom, apparence, créer/rejoindre une île)
js/look.js        l'apparence : couleurs, coupes, hauts, chapeaux, éditeur
js/config.js      ⚙️ ta configuration Firebase (à remplir, voir GUIDE.md)
js/network.js     la coop : joueurs, monde partagé, habitants, chat
js/db-firebase.js connexion à Firebase
js/db-local.js    fausse base pour tester la coop dans 2 onglets
js/constants.js   réglages (vitesse de marche, délai pour se tourner…)
js/map.js         la carte en ASCII, les bâtiments, les collisions
js/player.js      le déplacement case par case
js/input.js       clavier + contrôles tactiles
js/renderer.js    dessin du monde, caméra, tri des objets
js/sprites.js     tout le pixel art, généré en code
js/ui.js          dialogues, menu, sac, notifications, horloge
js/clock.js       l'heure du jeu (= heure réelle)
js/items.js       la liste des objets et leurs icônes
js/inventory.js   le sac
js/world.js       objets au sol, arbres, apparitions
js/creatures.js   poissons et insectes : dessins, horaires, rareté
js/bugs.js        la vie des insectes sur l'île
js/garden.js      le jardin : plantes, temps de pousse, dessins
js/workshop.js    l'atelier : meubles et recettes
js/quests.js      les quêtes du jour
js/challenges.js  les défis du jour, les perles et l'album
js/notebook.js    le carnet (onglet 📖)
js/shop.js        la boutique : prix et vitrine du jour
js/project.js     le phare : phases, matériaux, dessins
js/treasure.js    la chasse au trésor : cachettes et indices
js/house.js       les chambres : taille, papiers peints, sols
js/seasons.js     les saisons : couleurs, flocons, trouvailles
js/stars.js       les étoiles filantes
js/events.js      concours de pêche et course : inscriptions, scores, prix
js/crabrace.js    la course de crabes : règles, vitesse, dessin
js/activities.js  pêche, filet, ricochets, gestes (arroser, bricoler)
js/npc.js         les habitants : apparence, emploi du temps, répliques
js/save.js        sauvegarde dans le navigateur
```

### Modifier les habitants
Dans `js/npc.js`, la liste `VILLAGERS` contient leurs couleurs, leurs horaires et leurs
répliques. Tu peux changer leurs phrases ou en ajouter un quatrième (il lui faudra une
maison avec `owner` dans `js/map.js`).

### Ajouter un poisson ou un insecte
Dans `js/creatures.js`, copie une entrée de `FISH` ou `BUGS`, puis change son nom, ses
couleurs, ses heures et ses mois. Elle apparaît toute seule dans le jeu et dans le sac.

### Ajouter une plante ou un meuble
Même principe : une entrée dans `PLANTS` (`js/garden.js`) ou dans `FURNITURE`
(`js/workshop.js`) suffit. Les dessins sont des lignes de texte : un caractère = un pixel.

### Ajouter une quête, régler le phare
Une quête = une ligne dans `REQUESTS` (`js/quests.js`). Les quantités demandées pour le phare
sont dans `PHASES` (`js/project.js`) : baisse-les si vous n'êtes que deux.

### Ajouter un défi, changer les prix
Un défi = une ligne dans `CHALLENGES` (`js/challenges.js`) ; les perles gagnées sont juste
au-dessus. Pour la boutique : le prix des graines est dans `js/shop.js`, celui des meubles dans
`js/workshop.js` (`price`), celui des chapeaux dans `js/look.js` (`price`).

### Ajuster les saisons et les chambres
Les couleurs de chaque saison sont dans `SEASONS` (`js/seasons.js`). Pour un nouveau papier
peint ou un nouveau sol, ajoute une ligne dans `WALLS` ou `FLOORS` (`js/house.js`).

### Ajouter une couleur ou un chapeau
Dans `js/look.js`, ajoute une couleur à une liste (`HAIRS`, `CLOTHES`…) et c'est fait. Une
nouvelle coupe ou un nouveau chapeau demande aussi son dessin dans `js/sprites.js`
(`drawHairStyle`, `drawHat`).

### Régler le concours et la course
La durée du concours et le niveau des habitants sont en haut de `js/events.js`
(`CONTEST_TIME`, `RIVALS`), les vitesses des crabes en haut de `js/crabrace.js`.

### Changer la musique et les sons
Le thème est écrit note par note dans `THEME` (`js/music.js`), et chaque moment de la journée a
son tempo et ses accords dans `MOODS`. Les effets sont dans `SOUNDS` (`js/audio.js`) : pour
essayer, change une fréquence (`f`, en hertz) ou une durée (`dur`, en secondes).

### Modifier la carte
Ouvre `js/map.js` : la carte est dessinée avec des caractères (`~` eau, `.` herbe,
`T` arbre…). Change un caractère, recharge la page, et c'est fait.

### Utiliser tes propres images
Dans `js/sprites.js`, chaque fonction `makeXxx()` renvoie un canvas. Remplace-le par une
image PNG de même taille (tuiles de 16×16, arbres de 24×32, personnages de 16×20 par frame : 16×16 + 4 pixels en haut pour les oreilles).

---

## 🗺️ Feuille de route

- [x] **1. Moteur** : carte, déplacement case par case, collisions, tactile
- [x] **2. Monde vivant** : ramassage, inventaire, habitants, jour/nuit, sauvegarde locale
- [x] **3. Coop en ligne** : salons, joueurs en temps réel, monde partagé, émotes, chat
- [x] **4. Activités**, par lots :
  - [x] Lot 1 : pêche, insectes, ricochets
  - [x] Lot 2 : jardinage, atelier, cadeaux entre amis
  - [x] Lot 3 : quêtes du jour, objectif commun, chasse au trésor
  - [x] Lot 4 : saisons, étoiles filantes, intérieur de maison
  - [x] Lot 5 : concours de pêche, course de crabes, apparence complète
- [x] **5. Finitions** : musique et sons, écran titre, réglages, icône
- [ ] **6. Nouvelles activités**, par lots :
  - [x] Lot 6 : carnet, défis du jour, perles et boutique, album
  - [ ] Lot 7 : course autour de l'île, boules de neige et ballons d'eau
  - [ ] Lot 8 : cache-cache, poisson géant, trésor en morceaux
  - [ ] Lot 9 : feu de camp, concert sur la plage
