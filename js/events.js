// =========================================================
// events.js — les petits événements de l'île :
//   🎣 le concours de pêche (panneau près du ponton)
//   🦀 la course de crabes  (panneau de la plage sud-ouest)
//
// En coop, l'événement est écrit dans le monde partagé (world/contest
// et world/race). Chacun compte le temps restant avec SA propre horloge :
// les horloges des appareils ne sont jamais parfaitement à l'heure.
// =========================================================

import { clock } from './clock.js';
import { hash } from './quests.js';
import { seededRandom } from './sprites.js';
import { FISH } from './creatures.js';
import { ITEMS } from './items.js';
import { CrabRace, CRABS } from './crabrace.js';
import { audio } from './audio.js';

/** Durée du concours de pêche, en secondes. */
const CONTEST_TIME = 120;
/** Attente des amis avant le départ d'une course, en secondes. */
const RACE_WAIT = 20;

/** Les habitants participent aussi : nombre de prises et tailles (en cm). */
const RIVALS = [
  { name: 'Maëlle', catches: [7, 10], cm: [18, 45] },
  { name: 'Pépin', catches: [5, 7], cm: [15, 45] },
  { name: 'Capucine', catches: [6, 9], cm: [8, 25] },
];

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const between = (rnd, [a, b]) => Math.round(a + rnd() * (b - a));

/** Prises des habitants : calculées d'avance, les mêmes pour tous les joueurs. */
function rivalCatches(id) {
  return RIVALS.map((r) => {
    const rnd = seededRandom(hash(id + r.name));
    const list = Array.from({ length: between(rnd, r.catches) }, () => ({ at: 6 + rnd() * (CONTEST_TIME - 8), cm: between(rnd, r.cm) }));
    return { name: r.name, list };
  });
}

/**
 * @param g accès au jeu : { ui, net, uid, profile, player, inventory, records(), toastEmote(id),
 *          getActivity(), setActivity(a), save(), unlockHat(id), track(action) }
 */
export function createEvents(g) {
  const { ui, net, inventory } = g;
  const startedAt = Date.now();

  let contest = null;  // { id, endsAt, rivals, scores: Map(uid -> { name, cm, n }) }
  let race = null;     // { id, state: 'open' | 'go', host, by, until }
  let lanes = [null, null, null, null];
  let resultTimer = 0;
  let boardTimer = 0;
  let prizeTimer = 0;

  const myLane = () => lanes.findIndex((l) => l && l.uid === g.uid);
  const left = () => (contest ? (contest.endsAt - Date.now()) / 1000 : 0);
  const contestLive = () => !!contest && left() > 0;
  const raceOpen = () => !!race && race.state === 'open' && Date.now() < race.until;

  // ---------------- Prix ----------------

  /** Prépare le prix du jour. Renvoie la phrase à afficher, ou null. */
  function reward(kind, won) {
    const records = g.records();
    const day = clock.dayKey();
    const key = `${kind}-${won ? 'or' : 'participation'}`;
    records.prizeDays = records.prizeDays || {};
    if (won) records[`${kind}Wins`] = (records[`${kind}Wins`] || 0) + 1;
    if (records.prizeDays[key] === day) return null; // un prix de chaque sorte par jour
    records.prizeDays[key] = day;
    const prize = won
      ? { id: kind === 'contest' ? 'coupe-peche' : 'coupe-crabe', n: 1 }
      : kind === 'contest' ? { id: 'graine-fraise', n: 2 } : { id: 'coquillage', n: 3 };
    records.prizes = [...(records.prizes || []), prize];
    return `Ton prix : ${prize.n} × ${ITEMS[prize.id].name} !`;
  }

  /** Range les prix dans le sac (ils attendent s'il est plein). */
  function deliverPrizes() {
    const records = g.records();
    while (records.prizes && records.prizes.length) {
      const p = records.prizes[0];
      if (!inventory.exchange({}, { [p.id]: p.n })) return;
      records.prizes = records.prizes.slice(1);
      ui.toast(`+${p.n} ${ITEMS[p.id].name}`, p.id);
      audio.sfx('ramasse');
      g.save();
    }
  }

  // ---------------- Concours de pêche ----------------

  function beginContest(info, duration = CONTEST_TIME) {
    contest = { id: info.id, endsAt: Date.now() + duration * 1000, rivals: rivalCatches(info.id), scores: new Map() };
    audio.sfx('depart');
    resultTimer = 1.5; // laisse arriver les derniers scores des amis
  }

  function ranking() {
    const elapsed = CONTEST_TIME - left();
    const rows = contest.rivals.map((r) => ({ name: r.name, cm: r.list.reduce((sum, c) => sum + (c.at <= elapsed ? c.cm : 0), 0) }));
    for (const [uid, s] of contest.scores) rows.push({ name: s.name, cm: s.cm, me: uid === g.uid });
    if (!contest.scores.has(g.uid)) rows.push({ name: g.profile.name, cm: 0, me: true });
    return rows.sort((a, b) => b.cm - a.cm);
  }

  function openContestSign() {
    if (contest) {
      ui.showDialog('Le concours est en cours ! Vite, à ta canne : les centimètres de chaque prise s’additionnent.', 'Concours de pêche');
      return;
    }
    const wins = g.records().contestWins || 0;
    ui.openMenu([
      {
        label: '🎣 Lancer un concours (2 min)',
        action: () => {
          ui.closeMenu();
          ui.showDialog([
            'Deux minutes, pas une de plus ! Pêche où tu veux : en mer ou dans la rivière.',
            'Les centimètres de toutes tes prises s’additionnent. Les poissons sont mesurés, puis relâchés. À vos cannes !',
          ], 'Concours de pêche', () => { // le chrono part quand on a fini de lire
            if (contest) return; // un ami vient d'en lancer un
            const info = { id: newId(), at: Date.now(), by: g.profile.name };
            beginContest(info);
            if (net) net.setContest(info);
          });
        },
      },
      {
        label: '❓ Règles',
        action: () => {
          ui.closeMenu();
          ui.showDialog([
            'Pendant 2 minutes, chaque poisson pêché te rapporte sa taille en centimètres. Les habitants participent aussi, et tous les joueurs de l’île.',
            `La première victoire du jour rapporte une coupe. Et ta toute première, un chapeau ! Tes victoires : ${wins}.`,
          ], 'Concours de pêche');
        },
      },
      { label: '✖ Plus tard', action: () => ui.closeMenu() },
    ], 'Concours de pêche');
  }

  /** Une prise pendant le concours. Renvoie faux s'il n'y a pas de concours. */
  function onCatch(def, size) {
    if (!contestLive()) return false;
    const mine = contest.scores.get(g.uid) || { name: g.profile.name, cm: 0, n: 0 };
    const score = { id: contest.id, name: g.profile.name, cm: mine.cm + size, n: mine.n + 1 };
    contest.scores.set(g.uid, score);
    if (net) net.setContestScore(g.uid, score);
    ui.toast(`${def.name} : +${size} cm !`);
    return true;
  }

  function finishContest() {
    const rows = ranking();
    const mine = contest.scores.get(g.uid);
    contest = null;
    ui.hideBoard();
    const podium = rows.slice(0, 3).map((r, i) => `${['🥇', '🥈', '🥉'][i]} ${r.name} : ${r.cm} cm`).join('\n');
    if (!mine) {
      ui.toast(`🎣 Fin du concours : ${rows[0].name} gagne avec ${rows[0].cm} cm !`);
      return;
    }
    g.track('evenement');
    const won = rows[0].me;
    const rank = rows.findIndex((r) => r.me) + 1;
    const lines = [podium, won ? 'Tu remportes le concours ! Toute l’île t’applaudit.' : `Tu finis à la ${rank}e place, avec ${mine.cm} cm. Bien joué !`];
    const prize = reward('contest', won);
    if (prize) lines.push(prize);
    if (won && g.unlockHat('couronne')) lines.push('Tu débloques aussi la Couronne nacrée ! Va voir « Mon apparence » dans le menu.');
    g.emote(won ? 'joie' : 'note');
    audio.sfx(won ? 'fanfare' : 'reussite');
    ui.showDialog(lines, '🎣 Résultats');
    g.save();
  }

  // ---------------- Course de crabes ----------------

  function openRaceSign() {
    if (raceOpen()) {
      if (myLane() < 0) { pickCrab(); return; }
      ui.openMenu([
        { label: '🏁 Partir maintenant', disabled: race.host !== g.uid, action: () => { ui.closeMenu(); launchRace(); } },
        { label: '⏳ Attendre encore', action: () => ui.closeMenu() },
      ], 'Course de crabes');
      return;
    }
    if (race && race.state === 'go' && Date.now() < race.until) {
      ui.showDialog('Une course est en cours. Les crabes ont besoin de calme, reviens dans un instant !', 'Course de crabes');
      return;
    }
    ui.openMenu([
      { label: '🦀 Faire la course', action: pickCrab },
      {
        label: '❓ Règles',
        action: () => {
          ui.closeMenu();
          ui.showDialog([
            'Choisis ton crabe, puis encourage-le : touche action quand le curseur est dans la zone verte. À côté, il trébuche !',
            net ? `Tes amis ont ${RACE_WAIT} secondes pour te rejoindre, d’ici ou depuis le menu.` : 'Trois crabes du coin courent contre toi.',
            `La première victoire du jour rapporte une coupe. Et ta toute première, un chapeau ! Tes victoires : ${g.records().raceWins || 0}.`,
          ], 'Course de crabes');
        },
      },
      { label: '✖ Plus tard', action: () => ui.closeMenu() },
    ], 'Course de crabes');
  }

  function pickCrab() {
    const open = raceOpen();
    ui.openMenu([
      ...CRABS.map((c, i) => {
        const taken = open && lanes[i];
        return { label: taken ? `${c.name} (${taken.name})` : c.name, dot: c.color, disabled: !!taken, action: () => { ui.closeMenu(); joinRace(i); } };
      }),
      { label: '✖ Annuler', action: () => ui.closeMenu() },
    ], 'Choisis ton crabe');
  }

  async function joinRace(i) {
    const lane = { uid: g.uid, name: g.profile.name, pos: 0 };
    if (!net) {
      lanes = [null, null, null, null];
      lanes[i] = lane;
      startRace(newId());
      return;
    }
    try {
      if (!raceOpen()) {
        const info = { id: newId(), state: 'open', at: Date.now(), by: g.profile.name, host: g.uid };
        lanes = [null, null, null, null];
        race = { ...info, until: Date.now() + RACE_WAIT * 1000 };
        await net.setRace(info);
      }
      if (await net.claimLane('c' + i, lane)) {
        lanes[i] = lane;
        if (race.state === 'go') race.mustStart = true; // départ donné pile à cet instant : on file !
      } else { ui.toast('Ce crabe vient d’être choisi !'); pickCrab(); }
    } catch {
      ui.toast('Connexion perdue : pas de course pour l’instant.');
    }
  }

  /** Donne le départ (pour tout le monde). */
  function launchRace() {
    if (!race || race.state !== 'open') return;
    const info = { id: race.id, state: 'go', at: Date.now(), by: race.by, host: race.host };
    race = { ...race, ...info, until: Date.now() + 45000, mustStart: myLane() >= 0 };
    net.setRaceInfo(info);
  }

  function startRace(id) {
    const mine = myLane();
    ui.hideGauge();
    g.setActivity(new CrabRace({
      ui, id, mine,
      lanes: () => lanes,
      onSync: (pos, time) => {
        lanes[mine] = { ...lanes[mine], pos, ...(time !== null ? { time: Math.round(time * 100) / 100 } : {}) };
        if (net) net.setLane('c' + mine, lanes[mine]);
      },
      onEnd: finishRace,
    }));
  }

  function finishRace(rows) {
    const won = rows[0].me;
    const rank = rows.findIndex((r) => r.me) + 1;
    const time = (t) => (t >= 900 ? 'abandon' : `${t.toFixed(1).replace('.', ',')} s`);
    const lines = [rows.map((r, i) => `${i + 1}. ${r.name} : ${time(r.time)}`).join('\n')];
    const mine = rows.find((r) => r.me);
    if (mine.time < 900) {
      g.track('evenement');
      const records = g.records();
      lines.push(won ? 'Ton crabe gagne la course ! Il fait un petit tour d’honneur, en travers.' : `${rank}e place ! Ton crabe n’a pas démérité.`);
      if (!records.raceBest || mine.time < records.raceBest) {
        records.raceBest = Math.round(mine.time * 10) / 10;
        lines.push('C’est ton meilleur temps !');
      }
      const prize = reward('race', won);
      if (prize) lines.push(prize);
      if (won && g.unlockHat('crabe')) lines.push('Tu débloques aussi le Chapeau crabe ! Va voir « Mon apparence » dans le menu.');
      g.emote(won ? 'joie' : 'note');
    }
    if (race) race.until = 0;
    audio.sfx(won ? 'fanfare' : 'reussite');
    ui.showDialog(lines, '🦀 Arrivée');
    g.save();
  }

  // ---------------- Réseau ----------------

  if (net) {
    net.listenEvents({
      contest: (info) => {
        if (contest && contest.id === info.id) return;
        // Juste après notre arrivée, l'événement peut dater : on regarde son âge
        const age = Date.now() - startedAt < 2500 ? Math.max(0, (Date.now() - info.at) / 1000) : 0;
        if (age > CONTEST_TIME - 5) return;
        beginContest(info, CONTEST_TIME - age);
        ui.toast(`🎣 ${info.by} lance un concours de pêche ! À vos cannes !`);
      },
      score: (uid, s) => {
        if (contest && s.id === contest.id && uid !== g.uid) contest.scores.set(uid, s);
      },
      race: (info) => {
        if (info.state === 'open') {
          if ((race && race.id === info.id) || (Date.now() - startedAt < 2500 && Date.now() - info.at > RACE_WAIT * 1000)) return;
          race = { ...info, until: Date.now() + (RACE_WAIT + 4) * 1000 };
          audio.sfx('message');
          ui.toast(`🦀 ${info.by} organise une course de crabes ! Menu › Rejoindre la course.`);
        } else if (race && race.id === info.id && race.state === 'open') {
          race = { ...race, state: 'go', until: Date.now() + 45000, mustStart: myLane() >= 0 };
        }
      },
      lane: (k, l) => {
        const i = Number(k.slice(1));
        if (l && l.uid === g.uid && lanes[i]) return; // c'est nous : on sait déjà
        lanes[i] = l;
      },
    });
  }

  // ---------------- Boucle ----------------

  function update(dt) {
    const free = !ui.busy && !g.getActivity();

    if (contest && left() <= 0) {
      resultTimer -= dt;
      if (resultTimer <= 0 && free) finishContest();
    }
    // L'organisateur donne le départ ; s'il est parti, un participant le donne 4 s plus tard
    if (race && race.state === 'open' && myLane() >= 0 && Date.now() >= race.until) launchRace();
    if (race && race.mustStart && !ui.busy) { race.mustStart = false; startRace(race.id); }

    prizeTimer -= dt;
    if (prizeTimer <= 0 && free) { prizeTimer = 2; deliverPrizes(); }

    boardTimer -= dt;
    if (boardTimer > 0) return;
    boardTimer = 0.25;
    if (contest) {
      const s = Math.max(0, Math.ceil(left()));
      ui.showBoard(`🎣 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, ranking().slice(0, 6).map((r) => ({ text: r.name, value: `${r.cm} cm`, me: r.me })));
    } else if (raceOpen()) {
      const s = Math.max(0, Math.ceil((race.until - Date.now()) / 1000));
      ui.showBoard(`🦀 Départ : ${s} s`, lanes.map((l, i) => l && { text: CRABS[i].name, value: l.name, me: l.uid === g.uid }).filter(Boolean));
    } else {
      ui.hideBoard();
    }
  }

  return {
    update, onCatch, contestLive,
    /** Faut-il une musique entraînante ? */
    get exciting() { return contestLive() || g.getActivity() instanceof CrabRace; },
    openContestSign, openRaceSign,
    /** Ligne à ajouter en haut du menu principal quand un ami organise une course. */
    menuItems: () => (raceOpen() && myLane() < 0 ? [{ label: '🦀 Rejoindre la course', action: pickCrab }] : []),
    recordLines: () => {
      const r = g.records();
      return [`Concours de pêche gagnés : ${r.contestWins || 0}. Courses de crabes gagnées : ${r.raceWins || 0}${r.raceBest ? ` (meilleur temps : ${String(r.raceBest).replace('.', ',')} s)` : ''}.`];
    },
  };
}
