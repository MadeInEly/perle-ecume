// =========================================================
// game.js — le jeu lui-même : crée le monde et fait tourner la boucle.
//
// Il fonctionne en deux modes :
//  • SOLO  (net = null) : sauvegarde dans le navigateur ;
//  • COOP  (net = Network) : monde partagé, autres joueurs, chat.
// =========================================================

import { GAME_NAME, AUTOSAVE_INTERVAL, RUN_DURATION, TILE } from './constants.js';
import { WorldMap, BUILDINGS, SPAWN } from './map.js';
import { buildSprites, doorTile, EMOTES, CHAR_OY } from './sprites.js';
import { Player } from './player.js';
import { Input, setupTouchControls, isTouchDevice } from './input.js';
import { Renderer, lightAt } from './renderer.js';
import { UI } from './ui.js';
import { World } from './world.js';
import { Inventory } from './inventory.js';
import { ITEMS, buildItemIcons } from './items.js';
import { NPC, VILLAGERS } from './npc.js';
import { clock } from './clock.js';
import { Bugs } from './bugs.js';
import { FISH, BUGS } from './creatures.js';
import { PLANTS, newPlant, watered, isRipe, isDry, remainingText } from './garden.js';
import { FURNITURE, canCraft, craft } from './workshop.js';
import { questOf, questProgress, drawQuestMark } from './quests.js';
import { PHASES, projectKey, drawBeam } from './project.js';
import { canDig, hideTreasure, clueFor, warmth, pickTreasure } from './treasure.js';
import { Fishing, NetSwing, Ricochet, Gesture, drawFishing, drawNet, drawWatering, drawCrafting, drawDigging, waterAhead, MIN_WATER } from './activities.js';
import { season, currentSeason, drawAir } from './seasons.js';
import { isNight, isStarNight, nightKey, currentStar, drawStar, MAX_WISHES } from './stars.js';
import { roomAt, roomEntry, WALLS, FLOORS } from './house.js';
import { createEvents } from './events.js';
import { challengesOfDay, dailyProgress, advance, challengesDone, discover, pagesToReward, known, ALBUM, DAILY_BONUS, QUEST_PEARLS, PAGE_PEARLS } from './challenges.js';
import { Notebook } from './notebook.js';
import { createShop } from './shop.js';
import { audio, MAX_LEVEL } from './audio.js';
import { lookFromProfile, saveProfile } from './look.js';
import { saveGame, loadGame, deleteSave } from './save.js';

/**
 * Lance le jeu.
 * @param profile { name, look }
 * @param net     objet Network (coop) ou null (solo)
 */
export async function startGame({ profile, net = null }) {
  const online = !!net;
  document.body.classList.toggle('online', online);
  document.getElementById('hud').classList.remove('hidden');

  // ---------- Création des différents modules ----------
  const map = new WorldMap();
  const sprites = buildSprites(BUILDINGS, season());
  const itemIcons = buildItemIcons();
  const renderer = new Renderer(document.getElementById('game'), sprites, itemIcons);
  const input = new Input();
  const ui = new UI(itemIcons);
  const world = new World(map);
  const inventory = new Inventory();
  const player = new Player(SPAWN.x, SPAWN.y, SPAWN.dir, profile.look);
  const npcs = VILLAGERS.map((def) => new NPC(def, map));
  const remotes = new Map(); // autres joueurs : uid -> { name, body }
  let amHost = !online;      // en solo, on fait tout soi-même
  const bugs = new Bugs(map);
  let activity = null;       // pêche, filet ou ricochets en cours (voir activities.js)
  const pendingGifts = [];   // cadeaux reçus, à ouvrir dès qu'on est disponible
  let giftTimer = 0;
  let records = { ricochet: 0, fish: {} }; // meilleurs scores et tailles

  // ---------- Collisions ----------
  // Les joueurs se traversent entre eux (plus simple en réseau), mais
  // personne ne traverse les habitants, et les habitants contournent tout le monde.

  /** Le joueur local ou un habitant occupe-t-il cette case ? `self` est ignoré. */
  function isOccupied(x, y, self = null) {
    if (self !== player && player.occupies(x, y)) return true;
    return npcs.some((n) => n !== self && n.occupies(x, y));
  }

  /** Quelqu'un (y compris un autre joueur) est-il sur cette case ? */
  function anyoneAt(x, y) {
    if (isOccupied(x, y)) return true;
    for (const r of remotes.values()) if (r.body.occupies(x, y)) return true;
    return false;
  }

  /** Case bloquée pour un personnage. */
  function isBlocked(x, y, self = player) {
    if (map.isSolid(x, y) || isOccupied(x, y, self)) return true;
    if (self !== player) for (const r of remotes.values()) if (r.body.occupies(x, y)) return true;
    return false;
  }

  // ---------- Chargement ----------
  let talked = {}; // habitant -> dernier jour où on lui a parlé
  let fillWorld = false;

  if (!online) {
    const save = loadGame();
    fillWorld = !save;
    if (save) {
      const p = save.player || {};
      if (Number.isInteger(p.x) && Number.isInteger(p.y) && !map.isSolid(p.x, p.y)) player.teleport(p.x, p.y, p.dir || 'down');
      inventory.load(save.inventory);
      world.load(save.world);
      records = { ...records, ...save.records };
      for (const [id, v] of Object.entries(save.npcs || {})) talked[id] = v.talkedDay;
    }
  } else {
    // Notre sac et notre position sur CETTE île
    const mine = await net.loadPlayer();
    if (mine) {
      if (Number.isInteger(mine.x) && Number.isInteger(mine.y) && !map.isSolid(mine.x, mine.y)) player.teleport(mine.x, mine.y, mine.dir || 'down');
      inventory.loadCompact(mine.inv);
      talked = mine.talked || {};
      records = { ...records, ...mine.records };
    }
    // Le monde partagé
    const w = await net.loadWorld();
    fillWorld = !w.items;
    world.applyRemoteWorld(w);
    world.sink = net.worldSink();
    net.listenWorld(world);
    for (const [id, state] of Object.entries(w.bugs || {})) bugs.apply(id, state);
    bugs.sink = net.bugSink();
    net.listenBugs(bugs);
    net.listenGifts((key, gift) => pendingGifts.push({ ...gift, key }));

    // Les autres joueurs
    net.on('player', (uid, data) => onRemotePlayer(uid, data));
    net.on('playerLeave', (uid) => {
      const r = remotes.get(uid);
      if (!r) return;
      remotes.delete(uid);
      ui.toast(`${r.name} a quitté l’île.`);
    });
    // Les habitants (positions envoyées par l'hôte)
    net.listenNpcs((id, state) => {
      const n = npcs.find((v) => v.def.id === id);
      if (n) n.remote = state;
    });
    net.listenNpcTalk((id, data) => {
      const n = npcs.find((v) => v.def.id === id);
      // On compte la durée avec NOTRE horloge (celles des joueurs peuvent différer)
      if (n) n.remoteTalk = data ? { dir: data.dir, until: Date.now() + 20000 } : null;
    });

    await net.join({ x: player.x, y: player.y, dir: player.dir });
    amHost = net.isHost();

    net.listenChat((msg) => {
      ui.addChatLine(msg.name, msg.text);
      // Pas de bulle pour les vieux messages déjà là en arrivant
      if (msg.ts < net.joinedAt - 3000) return;
      ui.showBubble(msg.uid === net.uid ? 'me' : msg.uid, msg.text);
      if (msg.uid !== net.uid) audio.sfx('message');
    });
  }

  for (const n of npcs) n.talkedDay = talked[n.def.id] || null;
  if (amHost) {
    for (const n of npcs) n.placeNow((x, y) => !anyoneAt(x, y));
    // Nouvelle île : on la remplit ; sinon on complète un peu ce qui a été ramassé
    world.spawnItems((x, y) => anyoneAt(x, y), fillWorld);
    bugs.fill((x, y) => anyoneAt(x, y));
  } else {
    for (const n of npcs) n.puppet = true;
  }

  /** Un autre joueur arrive ou bouge. */
  function onRemotePlayer(uid, data) {
    let r = remotes.get(uid);
    if (!r) {
      r = { uid, name: data.name, body: new Player(data.x, data.y, data.dir || 'down', data.look || {}), emoteTs: data.emote && data.emote.ts };
      r.lookKey = JSON.stringify(data.look || {});
      remotes.set(uid, r);
      ui.toast(`${data.name} est sur l’île !`);
      audio.sfx('message');
    }
    r.name = data.name;
    r.act = data.act || null; // 'peche', 'filet' ou rien
    r.target = { x: data.x, y: data.y, dir: data.dir, run: data.run };
    const lookKey = JSON.stringify(data.look || {});
    if (lookKey !== r.lookKey) { r.lookKey = lookKey; r.body.setLook(data.look || {}); }
    if (data.emote && data.emote.ts !== r.emoteTs) {
      r.emoteTs = data.emote.ts;
      r.body.emote = { id: data.emote.id, until: performance.now() / 1000 + 2.5 };
    }
  }

  // ---------- Sauvegarde ----------
  function talkedMap() {
    return Object.fromEntries(npcs.map((n) => [n.def.id, n.talkedDay]).filter(([, d]) => d));
  }

  function saveNow() {
    const pos = { x: player.moving ? player.toX : player.x, y: player.moving ? player.toY : player.y, dir: player.dir };
    if (online) {
      net.savePlayer({ ...pos, inv: inventory.toCompact(), talked: talkedMap(), records });
      return true;
    }
    return saveGame({
      player: pos,
      inventory: inventory.toJSON(),
      world: world.serialize(),
      records,
      npcs: Object.fromEntries(npcs.map((n) => [n.def.id, { talkedDay: n.talkedDay }])),
    });
  }
  // Sauvegarde quand on quitte ou cache la page (fermeture d'onglet, changement d'appli sur mobile…)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
    if (!online) return;
    net.setActive(!document.hidden); // laisse le rôle d'hôte à un joueur actif
    if (document.hidden && amHost) {
      // On lâche les habitants tout de suite : au retour, on repartira de
      // leur position la plus récente (s'ils ont bougé entre-temps).
      amHost = false;
      for (const n of npcs) n.puppet = true;
    }
  });
  window.addEventListener('pagehide', saveNow);

  // ---------- Contrôles tactiles ----------
  const savedTouch = localStorage.getItem('touchControls');
  let touchEnabled = savedTouch === null ? isTouchDevice() : savedTouch === '1';
  setupTouchControls(input);
  applyTouchSetting();

  function applyTouchSetting() {
    document.getElementById('touch').classList.toggle('hidden', !touchEnabled);
    document.body.classList.toggle('touch', touchEnabled);
  }

  function isRunning() {
    return player.moving && player.stepDuration === RUN_DURATION;
  }

  // ---------- Synchronisation de notre personnage ----------
  let lastSent = '';
  let lastSentAt = 0;
  function syncPlayer() {
    if (!online) return;
    const s = {
      x: player.moving ? player.toX : player.x,
      y: player.moving ? player.toY : player.y,
      dir: player.dir,
      run: isRunning(),
      act: activity ? activity.act : null,
    };
    const k = JSON.stringify(s);
    // Renvoyé toutes les 10 s même sans changement : si un message s'est perdu, ça se répare seul
    if (k !== lastSent || performance.now() - lastSentAt > 10000) {
      lastSent = k;
      lastSentAt = performance.now();
      net.sendState(s);
    }
  }

  /** L'hôte envoie la position des habitants quand elle change. */
  function syncNpcs() {
    if (!online || !amHost) return;
    for (const n of npcs) {
      const s = n.netState;
      const k = JSON.stringify(s);
      if (k !== n.lastSent) {
        n.lastSent = k;
        net.sendNpc(n.def.id, s);
      }
    }
  }

  /** L'hôte est parti ? Peut-être est-ce à nous de prendre le relais. */
  function checkHost() {
    if (!online) return;
    const nowHost = net.isHost();
    if (nowHost === amHost) return;
    amHost = nowHost;
    for (const n of npcs) {
      if (amHost) n.takeControl((x, y) => !anyoneAt(x, y));
      else n.puppet = true;
    }
  }

  // ---------- Émotes et chat ----------
  function doEmote(id) {
    player.emote = { id, until: performance.now() / 1000 + 2.5 };
    audio.sfx('emote');
    if (online) net.sendState({ emote: { id, ts: Date.now() } });
  }

  function openEmoteMenu() {
    ui.openMenu(EMOTES.map((e, i) => ({
      label: `${e.label}  (${i + 1})`,
      action: () => { ui.closeMenu(); doEmote(e.id); },
    })), 'Émotes');
  }

  function openChat() {
    if (!online) {
      ui.showDialog('Le chat sert à parler avec tes amis : il fonctionne sur une île en ligne.');
      return;
    }
    ui.openChat((text) => net.sendChat(text));
  }

  // ---------- Interactions (touche action) ----------

  /** Ramasse l'objet posé sur la case (x, y), s'il y en a un. */
  function tryPickup(x, y) {
    const id = world.itemAt(x, y);
    if (!id) return false;
    const room = currentRoom();
    if (room && room.home && room.home.uid !== myUid) {
      ui.showDialog(`${ITEMS[id].name}. C’est chez ${room.home.name} : on regarde, mais on n’emporte pas !`);
      return true;
    }
    if (inventory.add(id, 1) === 0) {
      ui.showDialog('Ton sac est plein ! Pose quelque chose depuis le sac pour faire de la place.');
      return true;
    }
    audio.sfx('ramasse');
    if (!ITEMS[id].furniture) track('ramasse');
    if (!online) {
      world.takeItem(x, y);
      ui.toast(`+1 ${ITEMS[id].name}`, id);
      return true;
    }
    // En ligne : on le retire tout de suite de l'écran, puis on demande au serveur
    // si on est bien le premier à l'avoir pris (sinon on le rend).
    const k = world.key(x, y);
    world.applyRemoteItem(k, null);
    ui.toast(`+1 ${ITEMS[id].name}`, id);
    net.takeItem(k, id).then((ok) => {
      if (!ok) {
        removeOne(id);
        track('ramasse', -1);
        ui.toast('Oups, quelqu’un l’a ramassé avant toi !');
      }
    }).catch(() => {
      removeOne(id);
      track('ramasse', -1);
      world.applyRemoteItem(k, id);
    });
    return true;
  }

  // ---------- Défis du jour, perles et album ----------

  function earnPearls(n, why) {
    records.pearls = (records.pearls || 0) + n;
    ui.toast(`${why} : +${n} perles`, 'perle');
  }

  /** Signale une action aux défis du jour (voir challenges.js). */
  function track(kind, n = 1, key = null) {
    const finished = advance(records, kind, n, key);
    if (!finished) return;
    if (n > 0 && kind !== 'pas') notebook.pulse();
    if (!finished.length) return;
    for (const c of finished) earnPearls(c.reward, 'Défi réussi');
    audio.sfx('reussite');
    const progress = dailyProgress(records);
    if (!progress.bonus && challengesDone(records) === challengesOfDay().length) {
      progress.bonus = true;
      earnPearls(DAILY_BONUS, 'Les 3 défis du jour');
      audio.sfx('fanfare');
    }
    notebook.pulse();
    saveNow();
  }

  /** Note dans l'album ce qui passe par le sac. Au chargement, on le fait en silence. */
  function updateAlbum(silent = false) {
    const fresh = discover(records, inventory.slots.filter(Boolean).map((s) => s.id));
    if (!silent) for (const id of fresh) ui.toast(`Album : ${ITEMS[id].name}`, id);
    const pages = pagesToReward(records);
    for (const page of pages) {
      records.albumPaid = { ...records.albumPaid, [page.id]: true };
      earnPearls(PAGE_PEARLS, `Page « ${page.name} » complète`);
      audio.sfx('fanfare');
    }
    if (pages.length && Object.keys(records.albumPaid).length === ALBUM.length && unlockHat('scaphandre')) {
      ui.toast('Album complet ! Le casque de scaphandre est à toi.');
    }
    if (pages.length) saveNow();
  }

  const notebook = new Notebook(ui.iconUrls, () => {
    const progress = dailyProgress(records);
    const quests = questProgress(records);
    return {
      pearls: records.pearls || 0,
      challenges: challengesOfDay().map((c) => ({ ...c, n: progress.n[c.id] || 0 })),
      bonus: progress.bonus,
      villagers: npcs.map((n) => {
        const q = questOf(n.def.id);
        return { name: n.name, ask: q.ask, item: q.item, goal: q.n, have: Math.min(q.n, inventory.count(q.item)), done: !!quests.done[n.def.id] };
      }),
      questBonus: quests.bonus,
      known: (id) => known(records, id),
    };
  }, () => input.press('notebook'));
  ui.notebook = notebook;
  document.getElementById('pearl-icon').src = ui.iconUrls.perle;

  function openNotebook() {
    if (claimQuestBonus()) return; // une carte au trésor attendait un peu de place dans le sac
    notebook.show();
  }

  const shop = createShop({
    ui, inventory, profile, unlockHat,
    pearls: () => records.pearls || 0,
    pay: (n) => { records.pearls -= n; },
    hasHat: (id) => (profile.unlocked || []).includes(id),
    wearHat: (id) => { profile.hat = id; applyLook(); },
    save: () => saveNow(),
  });

  function removeOne(id) {
    const i = inventory.slots.findIndex((s) => s && s.id === id);
    if (i >= 0) inventory.removeAt(i, 1);
    ui.refreshInventory();
  }

  // ---------- Pêche, filet, ricochets ----------

  /** Range une prise dans le sac. Renvoie faux si le sac est plein. */
  function keep(id) {
    const ok = inventory.add(id, 1) > 0;
    if (ok) { ui.toast(`+1 ${ITEMS[id].name}`, id); audio.sfx('ramasse'); }
    return ok;
  }

  function startFishing() {
    activity = new Fishing(player, map, {
      onBite: () => { player.emote = { id: 'exclam', until: performance.now() / 1000 + 0.8 }; },
      onEnd: (r) => {
        player.emote = null;
        if (r.cancel) return;
        if (r.fail) { ui.toast(r.fail); return; }
        const def = FISH[r.fish];
        if (r.size) {
          track('peche');
          track('peche-' + def.where);
          if (r.size >= 35) track('gros-poisson');
        }
        // Pendant un concours : on mesure, on relâche, et on repart vite
        if (r.size && events.onCatch(def, r.size)) {
          records.fish[r.fish] = Math.max(records.fish[r.fish] || 0, r.size);
          return;
        }
        if (events.contestLive()) { ui.toast(def.catchText); keep(r.fish); return; }
        const lines = [r.size ? `${def.name} : ${r.size} cm !` : def.catchText, def.desc];
        if (r.size && r.size > (records.fish[r.fish] || 0)) {
          audio.sfx('reussite');
          if (records.fish[r.fish]) lines[0] += ' C’est ton nouveau record !';
          else lines[0] += ' C’est la première fois que tu en pêches !';
          records.fish[r.fish] = r.size;
        }
        if (!keep(r.fish)) lines.push(def.notAlive ? 'Ton sac est plein : tu la laisses au bord de l’eau.' : 'Ton sac est plein : tu relâches ta prise.');
        ui.showDialog(lines, 'Pêche');
      },
    });
  }

  function startRicochet() {
    removeOne('galet');
    activity = new Ricochet(player, map, ui, (n) => {
      if (n) track('ricochet', n);
      const lines = [n === 0 ? 'Plouf ! Le galet coule à pic.' : `${n} ricochet${n > 1 ? 's' : ''} !${n >= 8 ? ' Magnifique !' : ''}`];
      if (n > records.ricochet) {
        records.ricochet = n;
        audio.sfx('reussite');
        lines.push('C’est ton nouveau record !');
      }
      ui.showDialog(lines, 'Ricochets');
    });
  }

  function swingNet() {
    activity = new NetSwing(player, () => {
      const f = player.facingTile;
      const bug = bugs.at(f.x, f.y) || bugs.at(player.x, player.y);
      if (!bug) { ui.toast('Raté ! Il a été plus rapide.'); audio.sfx('rate'); return; }
      bugs.catch(bug.id).then((mine) => {
        if (!mine) { ui.toast('Quelqu’un l’a attrapé avant toi !'); return; }
        audio.sfx('reussite');
        const def = BUGS[bug.type];
        track('insecte');
        const lines = [`Attrapé : ${def.name} !`, def.desc];
        if (!keep(bug.type)) {
          discover(records, [bug.type]);
          lines.push('Ton sac est plein : tu le laisses repartir.');
        }
        ui.showDialog(lines, 'Filet');
      }).catch(() => ui.toast('Connexion perdue… il s’est échappé.'));
    });
  }

  // ---------- Jardin ----------

  const isDoorstep = (x, y) => map.groundAt(x, y) === 'mat' || map.buildings.some((b) => { const d = doorTile(b); return d.x === x && d.y === y; });

  function plantSeed(i) {
    const { id } = inventory.slots[i];
    const { x, y } = player.facingTile;
    if (!world.canPlantAt(x, y) || anyoneAt(x, y) || isDoorstep(x, y)) {
      ui.showDialog('Impossible de planter ici. Place-toi face à une case d’herbe libre.');
      return;
    }
    inventory.removeAt(i, 1);
    world.setPlant(x, y, newPlant(ITEMS[id].plant, profile.name));
    ui.closeInventory();
    ui.toast('Planté ! Un petit coup d’arrosoir ?', id);
    audio.sfx('plante');
    track('jardin');
  }

  /** Touche action sur une plante : récolter, arroser ou regarder. */
  function usePlant(x, y) {
    const p = world.plantAt(x, y);
    const def = PLANTS[p.type];
    if (isRipe(p)) { harvest(x, y, p); return; }
    if (isDry(p)) {
      activity = new Gesture(player, 'arrosage', 0.8, drawWatering, () => {
        const now = world.plantAt(x, y); // un ami a pu la récolter entre-temps
        if (now) world.setPlant(x, y, watered(now));
        ui.toast('Arrosé ! La terre est bien humide.');
        track('jardin');
      });
      return;
    }
    const by = p.by && p.by !== profile.name ? `, planté par ${p.by}` : '';
    ui.openMenu([
      { label: '👍 Laisser pousser', action: () => ui.closeMenu() },
      {
        label: '🌱 Déterrer (rend la graine)',
        action: () => { ui.closeMenu(); takePlant(x, y, p, { ['graine-' + p.type]: 1 }, 'Déterré'); },
      },
    ], `${def.name} (${remainingText(p)}${by})`);
  }

  function harvest(x, y, p) {
    // Toujours au moins une graine rendue : on peut replanter à l'infini
    takePlant(x, y, p, { [p.type]: PLANTS[p.type].amount, ['graine-' + p.type]: Math.random() < 0.35 ? 2 : 1 }, 'Récolté');
  }

  /** Retire la plante et met `gain` dans le sac. En ligne, un seul joueur peut l'avoir. */
  async function takePlant(x, y, p, gain, word) {
    if (!inventory.exchange({}, gain)) {
      ui.showDialog('Ton sac est trop plein pour ça. Fais un peu de place et reviens !');
      return;
    }
    const k = world.key(x, y);
    world.applyRemotePlant(k, null);
    let mine = true;
    try {
      if (online) mine = await net.takePlant(k);
    } catch {
      mine = false;
      world.applyRemotePlant(k, p);
    }
    if (!mine) {
      for (const [id, n] of Object.entries(gain)) inventory.remove(id, n);
      ui.refreshInventory();
      ui.toast('Quelqu’un est passé juste avant toi !');
      return;
    }
    audio.sfx('ramasse');
    for (const [id, n] of Object.entries(gain)) ui.toast(`${word} : ${n} × ${ITEMS[id].name}`, id);
  }

  // ---------- Atelier ----------

  function openWorkshop(kind = null) {
    if (!kind) {
      ui.openMenu([
        { label: 'Meubles', icon: 'chaise', action: () => openWorkshop('meuble') },
        { label: 'Décorations', icon: 'lampe', action: () => openWorkshop('deco') },
        { label: 'Saisons et étoiles', icon: 'lampe-etoile', action: () => openWorkshop('saison') },
        { label: '✖ Fermer', action: () => ui.closeMenu() },
      ], '🔨 Atelier');
      return;
    }
    const items = Object.entries(FURNITURE).filter(([, f]) => f.kind === kind).map(([id, f]) => ({
      label: f.name + (canCraft(inventory, id) ? ' ✔' : ''),
      icon: id,
      action: () => openRecipe(id),
    }));
    items.push({ label: '↩ Retour', action: () => openWorkshop() });
    ui.openMenu(items, { meuble: 'Meubles', deco: 'Décorations', saison: 'Saisons et étoiles' }[kind]);
  }

  function openRecipe(id) {
    const f = FURNITURE[id];
    const ready = canCraft(inventory, id);
    ui.openMenu([
      {
        label: ready ? '🔨 Fabriquer' : '🔨 Il manque des matériaux',
        disabled: !ready,
        action: () => {
          ui.closeMenu();
          activity = new Gesture(player, 'atelier', 1, drawCrafting, () => {
            if (craft(inventory, id)) { audio.sfx('reussite'); track('fabrique'); ui.showDialog([`Et voilà : ${f.name} !`, f.desc], 'Atelier'); }
            else ui.showDialog('Ton sac est trop plein. Fais un peu de place et reviens !', 'Atelier');
          });
        },
      },
      // Les ingrédients, pour information : possédé / nécessaire
      ...Object.entries(f.needs).map(([item, n]) => ({
        label: `${ITEMS[item].name} : ${inventory.count(item)} / ${n}`, icon: item, disabled: inventory.count(item) < n,
      })),
      { label: '↩ Retour', action: () => openWorkshop(f.kind) },
    ], f.name);
    if (!ready) ui.selectMenu(Object.keys(f.needs).length + 1); // directement sur « Retour »
  }

  // ---------- Apparence ----------

  function openWardrobe() {
    ui.openWardrobe(profile, () => player.setLook(lookFromProfile(profile)), applyLook);
  }

  /** Enregistre l'apparence choisie et la montre aux autres. */
  function applyLook() {
    profile.look = lookFromProfile(profile);
    player.setLook(profile.look);
    saveProfile(profile);
    if (online) { net.profile.look = profile.look; net.sendState({ look: profile.look }); }
  }

  /** Débloque un chapeau. Renvoie faux si on l'avait déjà. */
  function unlockHat(id) {
    if ((profile.unlocked || []).includes(id)) return false;
    profile.unlocked = [...(profile.unlocked || []), id];
    saveProfile(profile);
    return true;
  }

  // ---------- La maison ----------

  const myUid = online ? net.uid : 'solo';
  let fade = 0; // petit fondu au noir quand on change d'endroit

  /** La chambre où l'on se trouve (home = sa déco et à qui elle est), ou null sur l'île. */
  function currentRoom() {
    const r = roomAt(player.x);
    if (r) r.home = world.homes.get('h' + r.i);
    return r;
  }

  /** Devant la maison : on entre chez soi, ou chez un ami. */
  function openHome() {
    const others = [...world.homes.values()].filter((h) => h.uid !== myUid);
    if (!others.length) { enterHome(myUid); return; }
    ui.openMenu([
      { label: '🏠 Chez moi', action: () => { ui.closeMenu(); enterHome(myUid); } },
      ...others.map((h) => ({ label: `🚪 Chez ${h.name}`, action: () => { ui.closeMenu(); enterHome(h.uid); } })),
      { label: '✖ Rester dehors', action: () => ui.closeMenu() },
    ], 'La maison');
  }

  async function enterHome(uid) {
    let home = world.homeOf(uid);
    const first = !home;
    if (first) {
      try { home = await world.claimHome(uid, profile.name); } catch { ui.toast('Connexion perdue : la porte reste fermée.'); return; }
      if (!home) { ui.showDialog('Toutes les chambres sont déjà prises !'); return; }
    } else if (uid === myUid && home.name !== profile.name) {
      world.updateHome(home.k, { name: profile.name });
    }
    if (player.moving) return; // on s'est éloigné pendant que le serveur répondait
    const spot = roomEntry(home.i);
    player.teleport(spot.x, spot.y, 'up');
    audio.sfx('porte');
    fade = 1;
    if (first) {
      ui.showDialog([
        'Voilà ta chambre ! Elle est un peu vide, mais elle est à toi.',
        'Installe tes meubles depuis ton sac. Face au mur du fond, la touche action change le papier peint et le sol.',
        'Pour sortir, passe par le paillasson, en bas.',
      ], 'Ta chambre');
    }
    saveNow();
  }

  function leaveHome() {
    const door = doorTile(map.buildings.find((b) => b.id === 'maison'));
    player.teleport(door.x, door.y, 'down');
    audio.sfx('porte');
    fade = 1;
    saveNow();
  }

  /** Face au mur de sa chambre : papier peint et sol. */
  function openDecor() {
    const { home, i } = currentRoom();
    if (!home || home.uid !== myUid) {
      ui.showDialog(`Le papier peint de ${home ? home.name : 'cette chambre'}. Très bon goût !`);
      return;
    }
    const pick = (title, list, field, selected = 0) => {
      const current = world.homes.get('h' + i)[field];
      ui.openMenu([
        ...Object.entries(list).map(([id, d], n) => ({
          label: d.name + (id === current ? ' ✔' : ''),
          action: () => { world.updateHome('h' + i, { [field]: id }); pick(title, list, field, n); },
        })),
        { label: '↩ Retour', action: openDecor },
      ], title);
      ui.selectMenu(selected);
    };
    ui.openMenu([
      { label: '🖼️ Papier peint', action: () => pick('Papier peint', WALLS, 'wall') },
      { label: '🟫 Sol', action: () => pick('Sol', FLOORS, 'floor') },
      { label: '👕 Mon apparence', action: () => { ui.closeMenu(); openWardrobe(); } },
      { label: '✖ Fermer', action: () => ui.closeMenu() },
    ], 'Ma chambre');
  }

  // ---------- Concours de pêche et course de crabes (voir events.js) ----------

  const events = createEvents({
    ui, net, profile, inventory, uid: myUid, unlockHat, track: (kind) => track(kind),
    records: () => records,
    getActivity: () => activity,
    setActivity: (a) => { activity = a; },
    emote: (id) => doEmote(id),
    save: () => saveNow(),
  });

  // ---------- Étoiles filantes ----------

  let lastStar = 0;        // dernière étoile à laquelle on a fait un vœu
  let announcedNight = ''; // nuit déjà annoncée

  /** Une étoile passe et on appuie sur action : un vœu ! Renvoie vrai si c'est le cas. */
  function tryWish() {
    const star = !currentRoom() && currentStar();
    if (!star || star.id === lastStar) return false;
    lastStar = star.id;
    const night = nightKey();
    if (!records.wish || records.wish.night !== night) {
      // Des éclats d'une nuit précédente pas encore tombés ? On les garde.
      records.wish = { night, n: 0, late: records.wish ? records.wish.n + (records.wish.late || 0) : 0 };
    }
    player.emote = { id: 'coeur', until: performance.now() / 1000 + 2 };
    audio.sfx('etoile');
    if (records.wish.n >= MAX_WISHES) {
      ui.toast('✨ Que c’est beau ! (Tu as déjà fait tous tes vœux cette nuit.)');
      return true;
    }
    records.wish.n++;
    ui.toast(`🌠 Vœu envoyé ! (${records.wish.n}/${MAX_WISHES})`);
    saveNow();
    return true;
  }

  /** Annonce les grandes nuits, et dépose les éclats au matin. */
  function updateStars() {
    if (isStarNight() && announcedNight !== nightKey()) {
      announcedNight = nightKey();
      ui.toast('🌠 Une pluie d’étoiles filantes ! Touche action quand une étoile passe.');
    }
    if (!records.wish || isNight()) return;
    const n = records.wish.n + (records.wish.late || 0);
    records.wish = null;
    const beach = world.candidates.sand.filter(([x, y]) => world.canDropAt(x, y) && !anyoneAt(x, y));
    for (let i = 0; i < n && beach.length; i++) {
      const [[x, y]] = beach.splice(Math.floor(Math.random() * beach.length), 1);
      world.placeItem(x, y, 'eclat');
    }
    saveNow();
    ui.showDialog(`Pendant la nuit, ${n > 1 ? `${n} éclats d’étoile sont tombés` : 'un éclat d’étoile est tombé'} sur la plage ! Va vite voir.`, '🌠 Tes vœux');
  }

  // ---------- Quêtes du jour ----------

  const rewardText = (gain) => Object.entries(gain).map(([id, n]) => `${n} × ${ITEMS[id].name}`).join(', ');

  /** Remet l'objet demandé à un habitant. */
  function deliverQuest(npc, q) {
    if (!inventory.exchange({ [q.item]: q.n }, q.reward)) {
      ui.showDialog('Oh, ton sac est trop plein pour ma surprise ! Fais un peu de place et reviens.', npc.name);
      return;
    }
    const progress = questProgress(records);
    progress.done[npc.def.id] = true;
    records.questsDone = (records.questsDone || 0) + 1;
    npc.body.emote = { id: 'coeur', until: performance.now() / 1000 + 2.5 };
    audio.sfx('reussite');
    earnPearls(QUEST_PEARLS, 'Coup de main');
    track('quete');
    ui.showDialog([q.thanks, `Tiens, c’est pour toi : ${rewardText(q.reward)} !`], npc.name, claimQuestBonus);
    saveNow();
  }

  /** Les trois quêtes du jour sont faites : une carte au trésor en bonus. */
  function claimQuestBonus() {
    const progress = questProgress(records);
    if (progress.bonus || !npcs.every((n) => progress.done[n.def.id])) return false;
    if (!inventory.exchange({}, { carte: 1 })) {
      ui.showDialog('Une carte au trésor t’attend ! Fais de la place dans ton sac, puis ouvre ton carnet.');
      return true;
    }
    progress.bonus = true;
    audio.sfx('fanfare');
    ui.showDialog(['Tu as aidé tout le monde aujourd’hui !', 'Pour te remercier, les habitants t’ont glissé une carte au trésor dans le sac. Ouvre-la vite !'], 'Quêtes du jour');
    saveNow();
    return true;
  }

  // ---------- Objectif commun : le phare ----------

  let seenPhase = world.projectPhase;

  function openProject() {
    const phase = world.projectPhase;
    const names = [...world.builders.values()].sort((a, b) => b.n - a.n).map((b) => b.name);
    if (phase >= PHASES.length) {
      ui.showDialog(['Le phare de l’île, construit pierre après pierre.', `Sur la plaque : « Merci à ${names.join(', ')}. »`], 'Le phare');
      return;
    }
    const rows = Object.entries(PHASES[phase].needs).map(([item, max]) => {
      const given = Math.min(max, world.project.get(projectKey(phase, item)) || 0);
      const have = inventory.count(item);
      return { item, max, given, have, can: Math.min(have, max - given) };
    });
    ui.openMenu([
      { label: '🤝 Donner tout ce que je peux', disabled: rows.every((r) => !r.can), action: () => giveToProject(phase, rows) },
      ...rows.map((r) => ({
        label: `${ITEMS[r.item].name} : ${r.given}/${r.max}${r.given >= r.max ? ' ✔' : ` (sac : ${r.have})`}`,
        icon: r.item,
        disabled: !r.can,
        action: () => giveToProject(phase, [r]),
      })),
      { label: '✖ Plus tard', action: () => ui.closeMenu() },
    ], `Le phare ${phase + 1}/${PHASES.length} : ${PHASES[phase].name}`);
  }

  async function giveToProject(phase, rows) {
    ui.closeMenu();
    let total = 0;
    for (const { item, max, can } of rows) {
      if (!can) continue;
      inventory.remove(item, can); // retiré tout de suite, rendu si le don échoue
      let accepted = 0;
      try { accepted = await world.contribute(projectKey(phase, item), can, max); } catch { ui.toast('Connexion perdue : rien n’a été donné.'); }
      if (accepted < can) inventory.add(item, can - accepted);
      total += accepted;
    }
    if (!total) return;
    const me = online ? net.uid : 'solo';
    const builder = { name: profile.name, n: ((world.builders.get(me) || {}).n || 0) + total };
    world.builders.set(me, builder);
    if (world.sink) world.sink.setBuilder(me, builder);
    ui.toast(`Merci ! ${total} matériau${total > 1 ? 'x' : ''} pour le phare.`);
    doEmote('joie');
    saveNow();
  }

  /** Une phase vient d'être finie (par nous ou par un ami) : on fête ça. */
  function celebratePhase() {
    const phase = world.projectPhase;
    seenPhase = phase;
    audio.sfx('fanfare');
    player.emote = { id: 'joie', until: performance.now() / 1000 + 3 };
    ui.showDialog(PHASES[phase - 1].done, phase >= PHASES.length ? '🎉 Le phare est fini !' : `🎉 ${PHASES[phase - 1].name}`);
  }

  // ---------- Chasse au trésor ----------

  function readMap() {
    let t = records.treasure;
    // Cachette devenue inaccessible (meuble ou plante dessus…) : on en choisit une autre
    if (!t || map.isSolid(t.x, t.y) || world.plantAt(t.x, t.y)) t = records.treasure = hideTreasure(world);
    ui.closeInventory();
    ui.showDialog([clueFor(map, t), 'Va sur place et creuse avec la touche action : tu sentiras si tu chauffes !'], 'Carte au trésor');
  }

  function dig(x, y) {
    activity = new Gesture(player, 'pelle', 0.9, drawDigging, () => {
      const t = records.treasure;
      if (t.x !== x || t.y !== y) { ui.toast(warmth(t, x, y)); return; }
      const found = records.found || (records.found = {});
      const id = pickTreasure(found);
      if (!inventory.exchange({ carte: 1 }, { [id]: 1, 'graine-tournesol': 1 })) {
        ui.showDialog('Il y a quelque chose, là-dessous ! Mais ton sac est trop plein. Fais de la place et reviens creuser ici.', 'Trésor');
        return;
      }
      found[id] = (found[id] || 0) + 1;
      audio.sfx('fanfare');
      records.treasure = null;
      player.emote = { id: 'joie', until: performance.now() / 1000 + 3 };
      ui.showDialog([`Clong ! Ta pelle touche quelque chose… ${ITEMS[id].name} !`, ITEMS[id].desc, 'Il y avait aussi une graine de tournesol, coincée dans un coin.'], '🎉 Trésor');
      saveNow();
    });
  }

  // ---------- Cadeaux ----------

  /** L'ami juste à côté de nous (ou devant nous), s'il y en a un. */
  function friendNear() {
    const f = player.facingTile;
    const list = [...remotes.values()];
    return list.find((r) => r.body.occupies(f.x, f.y))
      || list.find((r) => Math.abs(r.body.x - player.x) + Math.abs(r.body.y - player.y) <= 1) || null;
  }

  function openFriendMenu(friend) {
    ui.openMenu([
      { label: '🎁 Offrir un cadeau', action: () => { ui.closeMenu(); openInventory(); } },
      { label: '👋 Saluer', action: () => { ui.closeMenu(); doEmote('joie'); } },
      { label: '✖ Rien', action: () => ui.closeMenu() },
    ], friend.name);
  }

  function giveItem(i, n, friend) {
    const { id } = inventory.slots[i];
    if (friendNear() !== friend) {
      ui.showDialog(`${friend.name} est trop loin maintenant !`);
      return;
    }
    inventory.removeAt(i, n);
    ui.closeInventory();
    doEmote('coeur');
    net.sendGift(friend.uid, { id, n }).then(() => {
      ui.toast(`Offert à ${friend.name} : ${n} × ${ITEMS[id].name}`, id);
      saveNow();
    }).catch(() => {
      inventory.add(id, n);
      ui.toast('Connexion perdue : le cadeau est revenu dans ton sac.');
    });
  }

  /** Ouvre le premier cadeau en attente. */
  function openGift() {
    const g = pendingGifts[0];
    const n = Math.max(1, Math.min(10, Math.floor(g.n) || 1));
    if (!ITEMS[g.id]) { pendingGifts.shift(); net.removeGift(g.key); return; }
    if (!inventory.exchange({}, { [g.id]: n })) {
      giftTimer = 20; // on réessaiera : le cadeau n'est pas perdu
      ui.toast(`${g.from} t’offre un cadeau, mais ton sac est plein !`, g.id);
      return;
    }
    pendingGifts.shift();
    saveNow(); // d'abord dans notre sauvegarde, ensuite seulement on l'enlève de la base
    net.removeGift(g.key);
    audio.sfx('cadeau');
    ui.showDialog([`${g.from} t’offre ${n} × ${ITEMS[g.id].name} !`, ITEMS[g.id].desc], '🎁 Cadeau');
  }

  /** Face à l'eau : que veut-on faire ? */
  function openWaterMenu() {
    const enoughWater = waterAhead(map, player.x, player.y, player.dir) >= MIN_WATER;
    const stones = inventory.count('galet');
    let label = `🪨 Faire un ricochet (galets : ${stones})`;
    if (!enoughWater) label = '🪨 Ricochet : pas assez d’eau devant toi';
    else if (!stones) label = '🪨 Ricochet : trouve un galet plat';
    ui.openMenu([
      { label: '🎣 Lancer la ligne', action: () => { ui.closeMenu(); startFishing(); } },
      { label, disabled: !enoughWater || !stones, action: () => { ui.closeMenu(); startRicochet(); } },
      { label: '✖ Rien', action: () => ui.closeMenu() },
    ], 'Au bord de l’eau');
  }

  function showRecords() {
    const fish = Object.entries(records.fish).filter(([id]) => FISH[id]);
    const total = Object.values(FISH).filter((d) => d.size).length;
    const lines = [`Ricochets : ${records.ricochet || 'aucun pour l’instant'}.`, `Poissons pêchés : ${fish.length} espèces sur ${total}.`,
      `Quêtes accomplies : ${records.questsDone || 0}. Trésors trouvés : ${Object.values(records.found || {}).reduce((a, b) => a + b, 0)}.`,
      ...events.recordLines()];
    for (let i = 0; i < fish.length; i += 3) {
      lines.push(fish.slice(i, i + 3).map(([id, cm]) => `${FISH[id].name} : ${cm} cm`).join(' · '));
    }
    ui.showDialog(lines, 'Mes records');
  }

  function interact() {
    // Une étoile filante passe : le vœu d'abord, elle n'attend pas !
    if (tryWish()) return;

    // 0) Un insecte à portée de filet ?
    const ahead = player.facingTile;
    if (bugs.at(ahead.x, ahead.y) || bugs.at(player.x, player.y)) { swingNet(); return; }

    // 1) Un objet sous nos pieds ?
    if (tryPickup(player.x, player.y)) return;

    const { x, y } = player.facingTile;

    // 2) Un habitant devant nous ? On lui parle.
    const npc = npcs.find((n) => n.occupies(x, y));
    if (npc) {
      const lines = npc.talk(player);
      track('parle', 1, npc.def.id);
      // Première rencontre avec Capucine : elle offre de quoi commencer un jardin
      if (npc.def.id === 'capucine' && !records.graines
        && inventory.exchange({}, { 'graine-carotte': 2, 'graine-tulipe': 2 })) {
        records.graines = true;
        lines.push('Oh, tiens, j’ai des graines en trop ! Carottes et tulipes. Plante-les dans l’herbe et arrose-les bien, hop hop !');
        ui.toast('+2 Graines de carotte', 'graine-carotte');
        ui.toast('+2 Bulbes de tulipe', 'graine-tulipe');
      }
      // Quête du jour : il la rappelle, ou prend ce qu'on lui apporte
      const quest = questProgress(records).done[npc.def.id] ? null : questOf(npc.def.id);
      const ready = quest && inventory.count(quest.item) >= quest.n;
      if (quest) lines.push(ready ? 'Oh ! Mais c’est exactement ce que je cherchais, dans ton sac !' : `${quest.ask} (${inventory.count(quest.item)}/${quest.n})`);
      ui.showDialog(lines, npc.name, () => {
        npc.endTalk();
        if (online) net.sendNpcTalk(npc.def.id, null);
        if (ready) {
          ui.openMenu([
            { label: `Donner ${quest.n} × ${ITEMS[quest.item].name}`, icon: quest.item, action: () => { ui.closeMenu(); deliverQuest(npc, quest); } },
            { label: 'Plus tard', action: () => ui.closeMenu() },
          ], npc.name);
        }
      });
      if (online) net.sendNpcTalk(npc.def.id, { dir: npc.faceDir });
      return;
    }

    // 3) Un objet devant nous ?
    if (tryPickup(x, y)) return;

    // 3 bis) Une plante ? Un ami ? L'établi ?
    if (world.plantAt(x, y)) { usePlant(x, y); return; }
    const friend = [...remotes.values()].find((r) => r.body.occupies(x, y));
    if (friend) { openFriendMenu(friend); return; }
    if (map.objectAt(x, y) === 'bench') { openWorkshop(); return; }
    if (map.objectAt(x, y) === 'sign-peche') { events.openContestSign(); return; }
    if (map.objectAt(x, y) === 'sign-crabe') { events.openRaceSign(); return; }

    // 4) Un arbre ou un palmier ? On le secoue !
    const obj = map.objectAt(x, y);
    if (obj === 'tree' || obj === 'palm') {
      const dropped = world.shakeTree(x, y, (tx, ty) => !anyoneAt(tx, ty));
      audio.sfx('feuilles');
      track('arbre', 1, `${x}-${y}`);
      if (dropped.length) audio.sfx('fruit');
      return;
    }

    // 5) La maison d'un habitant ?
    const b = map.buildingAt(x, y);
    if (b && b.type === 'project') { openProject(); return; }
    if (b && b.id === 'maison') { openHome(); return; }
    if (b && b.type === 'shop') { shop.open(); return; }
    if (map.groundAt(x, y) === 'wall') { openDecor(); return; }
    if (b && b.owner) {
      const owner = npcs.find((n) => n.def.id === b.owner);
      const line = owner.hidden
        ? `Une douce lumière filtre par la fenêtre… ${owner.name} est chez ${owner.def.species === 'hérisson' ? 'lui' : 'elle'}. Chut, on ne dérange pas !`
        : `Personne ne répond. ${owner.name} doit se promener quelque part sur l’île.`;
      ui.showDialog(line, b.name);
      return;
    }

    // Une plante sous nos pieds
    if (world.plantAt(player.x, player.y)) { usePlant(player.x, player.y); return; }

    // 6) De l'eau : pêche ou ricochets
    if (map.groundAt(x, y) === 'water') {
      if (events.contestLive()) startFishing(); // pas de temps à perdre !
      else openWaterMenu();
      return;
    }

    // 7) En pleine chasse au trésor : on creuse !
    if (records.treasure && inventory.count('carte') && canDig(world, x, y)) { dig(x, y); return; }

    // 8) Sinon, une simple description
    const info = map.describe(x, y);
    if (info) ui.showDialog(info.lines, info.name);
  }

  // ---------- Sac ----------

  /** Pose l'objet de la case i du sac sous le joueur, ou devant lui. */
  function dropItem(i) {
    const s = inventory.slots[i];
    if (ITEMS[s.id].solid) {
      // Meuble : devant soi, et jamais là où il bloquerait le passage
      const { x, y } = player.facingTile;
      if (!world.canDropAt(x, y) || map.groundAt(x, y) === 'path' || anyoneAt(x, y) || isDoorstep(x, y)) {
        ui.showDialog(currentRoom()
          ? 'Un meuble se pose devant toi, sur une case libre, mais pas sur le paillasson.'
          : 'Un meuble se pose devant toi, sur l’herbe ou le sable, mais pas sur un chemin ni devant une porte.');
        return;
      }
      world.placeItem(x, y, s.id);
      audio.sfx('pose');
      inventory.removeAt(i, 1);
      ui.closeInventory();
      return;
    }
    const spots = [{ x: player.x, y: player.y }, player.facingTile];
    const spot = spots.find((p) => world.canDropAt(p.x, p.y) && !isOccupied(p.x, p.y, player));
    if (!spot) {
      ui.showDialog('Il n’y a pas de place pour poser ça ici.');
      return;
    }
    world.placeItem(spot.x, spot.y, s.id);
    if (!ITEMS[s.id].furniture) track('ramasse', -1); // reposer puis reprendre ne compte pas
    audio.sfx('pose');
    inventory.removeAt(i, 1);
    ui.refreshInventory();
  }

  function itemActions(i) {
    const s = inventory.slots[i];
    const actions = [];
    const friend = friendNear();
    if (friend) {
      actions.push({ label: `🎁 Offrir à ${friend.name}`, action: () => giveItem(i, 1, friend) });
      if (s.count > 1) actions.push({ label: `🎁 Offrir les ${s.count}`, action: () => giveItem(i, s.count, friend) });
    }
    if (s.id === 'carte') actions.push({ label: 'Lire la carte', action: readMap });
    if (s.id === 'bouteille') {
      actions.push({
        label: 'Ouvrir',
        action: () => {
          if (!inventory.exchange({ bouteille: 1 }, { carte: 1 })) { ui.showDialog('Ton sac est trop plein pour ça.'); return; }
          ui.refreshInventory();
          ui.showDialog('Pop ! Le papier se déroule… C’est une carte au trésor !', 'Bouteille à la mer');
        },
      });
    }
    if (ITEMS[s.id].plant) actions.push({ label: 'Planter', action: () => plantSeed(i) });
    if (ITEMS[s.id].edible) {
      actions.push({
        label: 'Manger',
        action: () => {
          inventory.removeAt(i, 1);
          ui.refreshInventory();
          ui.showDialog(s.id === 'coco' ? 'Tu bois le lait de coco… Rafraîchissant !' : s.id === 'fraise' ? 'Mmm… Elle fond sur la langue !' : 'Crounch ! Délicieux.');
        },
      });
    }
    if (ITEMS[s.id].live) {
      actions.push({
        label: 'Relâcher',
        action: () => {
          ui.toast(`${ITEMS[s.id].name} : liberté !`);
          inventory.removeAt(i, 1);
          ui.refreshInventory();
        },
      });
    }
    actions.push({ label: ITEMS[s.id].solid ? 'Installer ici' : 'Poser par terre', action: () => dropItem(i) });
    actions.push({ label: 'Annuler', action: () => {} });
    return actions;
  }

  function openInventory() {
    ui.openInventory(inventory, itemActions);
  }

  // ---------- Menu ----------
  function inviteLink() {
    return `${window.location.origin}${window.location.pathname}?salon=${net.code}`;
  }

  function openMainMenu() {
    const items = [...events.menuItems(), { label: '🎒 Mon sac', action: () => { ui.closeMenu(); openInventory(); } }];
    items.push({ label: '📖 Carnet et défis', action: () => { ui.closeMenu(); openNotebook(); } });
    items.push({ label: '👕 Mon apparence', action: () => { ui.closeMenu(); openWardrobe(); } });
    items.push({ label: '😊 Émotes', action: () => { ui.closeMenu(); openEmoteMenu(); } });
    if (online) {
      items.push({ label: '💬 Écrire un message', action: () => { ui.closeMenu(); openChat(); } });
      items.push({
        label: '🔗 Inviter des amis',
        action: () => {
          ui.closeMenu();
          const link = inviteLink();
          const copied = navigator.clipboard ? navigator.clipboard.writeText(link).then(() => true, () => false) : Promise.resolve(false);
          copied.then((ok) => ui.showDialog([
            `Le code de ton île est ${net.code}.`,
            ok ? 'Le lien d’invitation est copié : colle-le à tes amis !' : `Envoie ce lien à tes amis : ${link}`,
          ], 'Inviter des amis'));
        },
      });
    }
    items.push({ label: '🏆 Mes records', action: () => { ui.closeMenu(); showRecords(); } });
    items.push({
      label: '💾 Sauvegarder',
      action: () => { ui.closeMenu(); ui.toast(saveNow() ? 'Partie sauvegardée !' : 'Échec de la sauvegarde…'); },
    });
    items.push({ label: '⚙️ Réglages', action: openSettings });
    items.push({ label: '❓ Aide', action: () => { ui.closeMenu(); showHelp(); } });
    if (!online) {
      items.push({
        label: '🔄 Nouvelle partie',
        action: () => ui.confirm('Tout effacer et recommencer ?', () => {
          window.removeEventListener('pagehide', saveNow);
          deleteSave();
          window.location.reload();
        }),
      });
    }
    items.push({
      label: online ? '🚪 Quitter l’île' : '🏠 Retour à l’accueil',
      action: () => ui.confirm(online ? 'Quitter l’île ?' : 'Revenir à l’écran d’accueil ?', async () => {
        saveNow();
        if (online) await net.leave();
        window.location.href = window.location.pathname;
      }),
    });
    items.push({ label: '✖ Fermer', action: () => ui.closeMenu() });
    ui.openMenu(items);
  }

  /** Réglages : volumes, contrôles tactiles, plein écran. */
  function openSettings() {
    const volume = (label, name) => ({
      label: () => `${label} : ${audio.settings.muted || !audio.settings[name] ? 'coupé' : '●'.repeat(audio.settings[name]) + '○'.repeat(MAX_LEVEL - audio.settings[name])}`,
      action: () => audio.nudge(name, 1, true),
      adjust: (d) => audio.nudge(name, d),
    });
    const items = [
      volume('🎵 Musique', 'music'),
      volume('🔔 Effets', 'sfx'),
      volume('🌊 Ambiance', 'ambience'),
      { label: () => `🔇 Tout couper : ${audio.settings.muted ? 'Oui' : 'Non'}`, action: () => audio.toggleMute() },
      {
        label: () => `📱 Contrôles tactiles : ${touchEnabled ? 'Oui' : 'Non'}`,
        action: () => {
          touchEnabled = !touchEnabled;
          localStorage.setItem('touchControls', touchEnabled ? '1' : '0');
          applyTouchSetting();
        },
      },
    ];
    if (document.fullscreenEnabled) { // absent sur iPhone
      items.push({
        label: () => `🖥️ Plein écran : ${document.fullscreenElement ? 'Oui' : 'Non'}`,
        action: () => {
          const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
          change.then(() => ui.refreshMenu(), () => ui.toast('Ton navigateur refuse le plein écran.'));
        },
      });
    }
    items.push({ label: '↩ Retour', action: openMainMenu });
    ui.openMenu(items, 'Réglages');
  }

  // ---------- Ambiance sonore ----------

  /** À quel point une sorte d'eau est proche : 1 = juste à côté, 0 = à plus de 8 cases. */
  function waterNear(river) {
    let best = 9;
    for (let y = player.y - 8; y <= player.y + 8; y++) {
      for (let x = player.x - 8; x <= player.x + 8; x++) {
        if (map.groundAt(x, y) !== 'water' || map.isRiver(x, y) !== river) continue;
        best = Math.min(best, Math.hypot(x - player.x, y - player.y));
      }
    }
    return Math.max(0, 1 - (best - 1) / 8);
  }

  /** Dit au moteur de son où l'on est et quel moment il est (2 fois par seconde). */
  function updateSoundScene() {
    const inside = !!currentRoom();
    const h = clock.hour();
    const mood = events.exciting ? 'concours' : inside ? 'maison' : isNight() ? 'nuit' : h >= 18 || h < 7 ? 'soir' : 'jour';
    audio.setScene({
      mood, inside, night: isNight(), winter: currentSeason() === 'hiver',
      sea: inside ? 0 : waterNear(false), river: inside ? 0 : waterNear(true),
    });
  }

  /** Un bruit de pas à chaque nouvelle case, selon le sol. */
  let lastStep = player.stepParity;
  function updateSteps() {
    if (player.stepParity === lastStep) return;
    lastStep = player.stepParity;
    const ground = map.groundAt(player.toX, player.toY);
    const sound = { sand: 'sable', path: 'chemin', dock: 'bois', bridge: 'bois', grass: 'herbe', flowers: 'herbe' }[ground] || 'bois';
    track('pas');
    audio.sfx('pas-' + (sound === 'herbe' && season().snow ? 'neige' : sound));
  }

  function showHelp() {
    const controls = touchEnabled
      ? [
          'Glisse ton pouce sur la croix pour marcher. Un appui bref te fait juste te tourner.',
          'A : parler, ramasser, utiliser ce qui est devant toi. B maintenu : courir.',
          'L’onglet 📖, à droite : ton carnet. 🎒 : ton sac. 😊 : émotes.' + (online ? ' 💬 : écrire à tes amis.' : '') + ' ☰ : menu.',
        ]
      : [
          'Flèches ou ZQSD pour marcher. Un appui bref te fait juste te tourner.',
          'Espace ou E : parler, ramasser, utiliser ce qui est devant toi. Maj maintenue : courir.',
          'J ou l’onglet 📖 : ton carnet. I : ton sac. Touches 1 à 6 : émotes.' + (online ? ' T : écrire à tes amis.' : '') + ' Échap ou M : menu.',
        ];
    const topics = [
      ['🎮 Contrôles', controls],
      ['📖 Carnet et perles', ['L’onglet 📖, sur le côté, montre les défis du jour, les demandes des habitants et ton album.', 'Chaque défi réussi rapporte des perles, et les trois ensemble, un bonus. De nouveaux défis arrivent à minuit.']],
      ['🛍️ Boutique', ['De l’autre côté de la rivière, « Le Coquillage » vend des graines, des chapeaux et des meubles contre tes perles. La vitrine change chaque jour.']],
      ['🎣 Pêche', ['Face à l’eau, lance ta ligne. Attends que le bouchon plonge (!), puis réagis vite.', 'La mer et la rivière n’ont pas les mêmes poissons, et ils changent selon l’heure et le mois.']],
      ['🏆 Concours et courses', ['Près du ponton, un panneau lance un concours de pêche de 2 minutes : les centimètres de tes prises s’additionnent.', 'Sur la plage sud-ouest, un autre panneau lance une course de crabes. Appuie dans la zone verte pour encourager le tien.', 'On y gagne des coupes, et deux chapeaux !']],
      ['👕 Apparence', ['Change de coiffure, de tenue ou de chapeau quand tu veux, dans le menu.']],
      ['🦋 Insectes', ['Approche-toi en marchant, sinon ils s’enfuient, puis donne un coup de filet avec la touche action.']],
      ['🪨 Ricochets', ['Trouve un galet plat sur la plage et mets-toi face à la mer. Appuie quand le curseur est dans la zone verte.']],
      ['🌱 Jardin', [
        'Trouve des graines dans l’herbe (ou demande à Capucine). Face à une case d’herbe, ouvre ton sac et choisis « Planter ».',
        'Touche action sur la plante pour l’arroser. La terre reste humide 12 heures, et la plante ne pousse que si elle est humide.',
        'Quand elle est mûre, touche action pour la récolter. Tu récupères toujours au moins une graine.',
      ]],
      ['🔨 Atelier', ['L’établi est juste à droite de ta maison. Apporte-lui des branches, des galets, des coquillages, des fleurs…', 'Pour installer un meuble, ouvre ton sac. Pour le reprendre, touche action devant lui.']],
      ['📜 Quêtes du jour', ['Un « ! » au-dessus d’un habitant ? Il cherche quelque chose. Le « ! » devient vert quand tu l’as dans ton sac.', 'Les demandes changent chaque jour. Fais les trois pour gagner une carte au trésor.']],
      ['🏗️ Le phare', ['Le chantier est au sud-ouest, au-dessus de la plage. Apporte des matériaux : tous les joueurs de l’île peuvent participer.']],
      ['🗺️ Trésors', ['Les cartes viennent des quêtes, ou des bouteilles qu’on pêche. Lis la carte depuis ton sac, va sur place, puis creuse avec la touche action.']],
      ['🏠 Ta chambre', [
        'Touche action face à la maison au toit rouge pour entrer. Installe tes meubles depuis ton sac.',
        'Face au mur du fond, touche action pour changer le papier peint et le sol. Pour sortir, passe par le paillasson.'
          + (online ? ' Chaque joueur a sa chambre, et on peut se rendre visite.' : ''),
      ]],
      ['🌸 Saisons', ['Le décor suit le mois réel. Chaque saison a sa trouvaille : pétales, verre poli, champignons ou boules de neige. À l’établi, elles deviennent des décorations.']],
      ['🌠 Étoiles filantes', ['Certaines nuits, il en pleut ! Touche action pendant qu’une étoile passe pour faire un vœu (5 par nuit). Au matin, cherche des éclats d’étoile sur la plage.']],
      ['🎁 Cadeaux', ['Sur une île en ligne, mets-toi à côté d’un ami, ouvre ton sac et choisis « Offrir ».']],
    ];
    ui.openMenu([
      ...topics.map(([label, lines]) => ({ label, action: () => { ui.closeMenu(); ui.showDialog(lines, label); } })),
      { label: '✖ Fermer', action: () => ui.closeMenu() },
    ], 'Aide');
  }

  // ---------- Boucle de jeu ----------
  let lastTime = performance.now();
  let time = 0;
  let autosaveTimer = AUTOSAVE_INTERVAL;
  let infoTimer = 0;
  let starTimer = 1;
  let soundTimer = 0;
  let bookTimer = 1;

  function update(dt) {
    ui.update(dt);
    checkHost();

    // Le monde, les habitants et les autres joueurs vivent même quand une fenêtre est ouverte
    world.update(dt, (x, y) => anyoneAt(x, y), amHost);
    for (const n of npcs) n.update(dt, isBlocked);
    for (const r of remotes.values()) r.body.followTarget(dt, r.target);
    bugs.update(dt, (x, y) => anyoneAt(x, y), amHost);
    if (isRunning()) bugs.scare(player.x, player.y);

    autosaveTimer -= dt;
    if (autosaveTimer <= 0) {
      autosaveTimer = AUTOSAVE_INTERVAL;
      saveNow();
    }
    infoTimer -= dt;
    if (online && infoTimer <= 0) {
      infoTimer = 1;
      const n = net.playerCount;
      ui.setRoomInfo(`🏝️ ${net.code} · ${n} joueur${n > 1 ? 's' : ''}`);
    }
    events.update(dt);
    soundTimer -= dt;
    if (soundTimer <= 0) { soundTimer = 0.5; updateSoundScene(); }
    bookTimer -= dt;
    if (bookTimer <= 0) { bookTimer = 1; updateAlbum(); if (!notebook.open) notebook.refresh(); }
    if (fade > 0) fade -= dt * 2.5;
    starTimer -= dt;
    if (starTimer <= 0 && !ui.busy && !activity) { starTimer = 1; updateStars(); }
    // Sur le seuil de la chambre : on sort
    if (!player.moving && map.groundAt(player.x, player.y) === 'exit') leaveHome();

    giftTimer -= dt;
    if (pendingGifts.length && giftTimer <= 0 && !ui.busy && !activity && !events.contestLive()) openGift();
    if (world.projectPhase > seenPhase && !ui.busy && !activity) celebratePhase();

    if (ui.busy) {
      ui.handleInput(input);
      // On termine quand même un pas en cours, sans en commencer d'autre
      player.update(dt, null, false, isBlocked);
      return;
    }

    if (activity) {
      activity.update(dt, input);
      if (activity && activity.done) activity = null;
      player.update(dt, null, false, isBlocked);
      return;
    }

    if (input.consume('menu')) { openMainMenu(); return; }
    if (input.consume('inventory')) { openInventory(); return; }
    if (input.consume('notebook')) { openNotebook(); return; }
    if (input.consume('emoteMenu')) { openEmoteMenu(); return; }
    if (input.consume('chat')) { openChat(); return; }
    for (let i = 0; i < EMOTES.length; i++) if (input.consume('emote' + (i + 1))) doEmote(EMOTES[i].id);
    if (input.consume('action') && !player.moving) {
      interact();
      return;
    }
    player.update(dt, input.directionOrTap, input.isHeld('run'), isBlocked);
  }

  /** Noms et bulles au-dessus des têtes (en HTML, alignés sur le canvas). */
  function updateOverlays() {
    const rect = renderer.canvas.getBoundingClientRect();
    const s = renderer.scale, cam = renderer.camera;
    const at = (body) => ({
      x: rect.left + (body.px - cam.x + TILE / 2) * s,
      y: rect.top + (body.py - cam.y + CHAR_OY - (body.emote && body.emote.until > performance.now() / 1000 ? 13 : 0)) * s,
    });
    const entries = [{ key: 'me', name: null, ...at(player) }];
    const here = roomAt(player.x);
    for (const r of remotes.values()) {
      const there = roomAt(r.body.x);
      if ((here && here.i) !== (there && there.i)) continue; // pas au même endroit que nous
      entries.push({ key: r.uid, name: r.name, ...at(r.body) });
    }
    ui.updateOverlays(entries);
  }

  /** Halo des lampes posées sur l'île, quand il fait sombre. */
  function drawLamps(ctx, cam, room) {
    const [r, g, b] = lightAt(clock.hour());
    const dark = 1 - (r + g + b) / 765;
    if (dark < 0.15) return;
    if (!room && world.projectPhase >= PHASES.length) drawBeam(ctx, cam, map.buildings.find((b) => b.type === 'project'), time, Math.min(1, dark * 2));
    for (const [k, id] of world.items) {
      if (!ITEMS[id].glow) continue;
      const [tx, ty] = k.split(',').map(Number);
      const inRoom = roomAt(tx);
      if ((room && room.i) !== (inRoom && inRoom.i)) continue;
      const cx = tx * TILE - cam.x + 8, cy = ty * TILE - cam.y + 5;
      for (const [radius, alpha] of [[26, 0.1], [18, 0.14], [10, 0.22]]) {
        ctx.fillStyle = `rgba(255, 214, 130, ${alpha * Math.min(1, dark * 2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** « ! » au-dessus des habitants qui attendent quelque chose de nous. */
  function drawQuestMarks(ctx, cam) {
    const { done } = questProgress(records);
    for (const n of npcs) {
      if (n.hidden || done[n.def.id] || (n.body.emote && n.body.emote.until > performance.now() / 1000)) continue;
      const q = questOf(n.def.id);
      const bob = Math.round(Math.sin(time * 4) * 0.8);
      drawQuestMark(ctx, Math.round(n.px - cam.x) + 8, Math.round(n.py - cam.y) + CHAR_OY - 2 + bob, inventory.count(q.item) >= q.n);
    }
  }

  /** Insectes, cannes à pêche et filets, à dessiner avec les personnages. */
  function extras() {
    const list = bugs.drawables(time);
    const front = (body) => body.py + TILE + (body.dir === 'up' ? -1 : 1); // de dos : derrière le perso
    if (activity) list.push({ y: front(player) + (activity.act === 'atelier' ? TILE : 0), draw: (ctx, cam) => activity && activity.draw(ctx, cam) });
    for (const { act, body } of remotes.values()) {
      if (!act || body.moving) continue;
      if (act === 'peche') list.push({ y: front(body), draw: (ctx, cam) => drawFishing(ctx, cam, body, map, time) });
      if (act === 'pelle') list.push({ y: front(body), draw: (ctx, cam) => drawDigging(ctx, cam, body, time) });
      if (act === 'arrosage') list.push({ y: front(body), draw: (ctx, cam) => drawWatering(ctx, cam, body, time) });
      if (act === 'atelier') list.push({ y: front(body) + TILE, draw: (ctx, cam) => drawCrafting(ctx, cam, body, time) });
      if (act === 'filet') list.push({ y: front(body), draw: (ctx, cam) => drawNet(ctx, cam, body) });
    }
    return list;
  }

  function frame(now) {
    // dt plafonné : si l'onglet a été en pause, on ne "saute" pas.
    // Et jamais négatif : la toute première frame peut avoir un "now" un peu plus ancien.
    const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;
    time += dt;

    update(dt);
    updateSteps();
    syncPlayer();
    syncNpcs();
    const room = currentRoom();
    if (room) {
      room.lit = [...world.items].some(([k, id]) => {
        const tx = parseInt(k, 10);
        return ITEMS[id] && ITEMS[id].glow && tx >= room.x && tx < room.x + room.w;
      });
    }
    renderer.updateCamera(map, player, room);
    renderer.draw({
      map,
      world,
      characters: [player, ...npcs.filter((n) => !n.hidden), ...[...remotes.values()].map((r) => r.body)],
      time,
      hour: clock.hour(),
      room,
      extras: extras(),
      afterLight: (ctx, cam) => {
        drawLamps(ctx, cam, room);
        if (!room) {
          bugs.drawGlow(ctx, cam, time);
          drawAir(ctx, cam, renderer.width, renderer.height, time);
          drawStar(ctx, renderer.width, renderer.height);
          drawQuestMarks(ctx, cam);
        }
        if (fade > 0) {
          ctx.fillStyle = `rgba(43, 34, 51, ${Math.min(1, fade)})`;
          ctx.fillRect(0, 0, renderer.width, renderer.height);
        }
      },
    });
    updateOverlays();
    input.endFrame();

    requestAnimationFrame(frame);
  }

  // Message d'accueil, puis c'est parti !
  if (online) {
    ui.showDialog([
      `Bienvenue sur l’île ${net.code} !`,
      fillWorld
        ? 'Ton île est prête. Invite tes amis avec le menu (« Inviter des amis ») : ils n’ont qu’à ouvrir le lien.'
        : 'Tes amis sont peut-être déjà là. Dis-leur bonjour avec une émote ou un message !',
    ]);
  } else if (fillWorld) {
    ui.showDialog([
      `Bienvenue sur l’île de ${GAME_NAME} !`,
      touchEnabled
        ? 'Glisse ton pouce sur la croix pour te promener. A sert à tout : parler, ramasser, secouer les arbres…'
        : 'Promène-toi avec les flèches ou ZQSD. Espace sert à tout : parler, ramasser, secouer les arbres…',
      'Trois habitants vivent ici : Maëlle, Pépin et Capucine. Va leur dire bonjour !',
      'Le menu (Échap) contient l’aide. Ta partie se sauvegarde toute seule. Bonne balade !',
    ]);
  } else {
    ui.toast('Bon retour sur l’île !');
  }
  updateAlbum(true);
  if (records.season !== currentSeason()) {
    records.season = currentSeason();
    ui.toast(`${season().icon} ${season().hello}`);
  }
  requestAnimationFrame(frame);

  // Accès depuis la console du navigateur, pratique pour déboguer (ex. : game.player.x)
  window.game = { bugs, get activity() { return activity; }, get records() { return records; }, map, world, player, npcs, remotes, inventory, input, ui, renderer, clock, net, save: saveNow, isHost: () => amHost };
}
