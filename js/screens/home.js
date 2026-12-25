'use strict';
// ── TITLE · STARTER · EXPLORE ───────────────────────────────────────────────

const STARTER_INFO = [
  [1,'Bulbasaur',['grass','poison']],[4,'Charmander',['fire']],[7,'Squirtle',['water']],
  [152,'Chikorita',['grass']],[155,'Cyndaquil',['fire']],[158,'Totodile',['water']],
  [252,'Treecko',['grass']],[255,'Torchic',['fire']],[258,'Mudkip',['water']],
  [387,'Turtwig',['grass']],[390,'Chimchar',['fire']],[393,'Piplup',['water']],
  [495,'Snivy',['grass']],[498,'Tepig',['fire']],[501,'Oshawott',['water']],
  [650,'Chespin',['grass']],[653,'Fennekin',['fire']],[656,'Froakie',['water']],
  [722,'Rowlet',['grass','flying']],[725,'Litten',['fire']],[728,'Popplio',['water']],
  [810,'Grookey',['grass']],[813,'Scorbunny',['fire']],[816,'Sobble',['water']],
  [906,'Sprigatito',['grass']],[909,'Fuecoco',['fire']],[912,'Quaxly',['water']],
];
const REGIONS = ['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea'];

// ── TITLE ──────────────────────────────────────────────────────────────────
UI.Screens.title = {
  render() {
    const slots = Array.from({length: Store.SLOTS}, (_, i) => {
      const d = Store.peek(i);
      if (!d || d.v !== 1) return `<div class="slot empty">
          <div class="slot-num">Slot ${i + 1}</div>
          <div class="row gap"><button class="btn btn-primary grow" data-act="newGame" data-arg="${i}">New adventure</button>
          <button class="btn btn-ghost" data-act="importSave" data-arg="${i}">${icon('import')} Restore</button></div>
        </div>`;
      const caught = Object.values(d.dex || {}).filter(x => x.c).length;
      return `<div class="slot">
          <div class="slot-head"><span class="slot-avatar">${esc(d.avatar)}</span>
            <div class="grow"><div class="slot-name">${esc(d.name)}</div>
            <div class="slot-meta">${d.badges.length} badges · ${caught} caught</div></div>
            <button class="icon-btn danger" data-act="deleteSlot" data-arg="${i}" aria-label="Delete">${icon('trash')}</button></div>
          <div class="slot-team">${d.team.map(m => `<img src="${API.icon(m.id)}" alt="">`).join('')}</div>
          <button class="btn btn-primary btn-block" data-act="continue" data-arg="${i}">Continue</button>
        </div>`;
    }).join('');
    return `<div class="title-hero">${Scene.svg('meadow', {night: isNight()})}
        <h1 class="logo">Pokémon<span>Journey</span></h1>
        <div class="title-cast"><img id="tc-0" alt=""><img id="tc-1" alt=""><img id="tc-2" alt=""></div>
      </div>
      <div class="slots">${slots}</div>
      <p class="fineprint">Fan-made game. Pokémon data from PokéAPI.</p>`;
  },
  after() {
    // Star the newest save's team, or a random starter trio
    const saved = Array.from({length: Store.SLOTS}, (_, i) => Store.peek(i)).find(d => d?.team?.length >= 3);
    const g = rand(0, 8) * 3, cast = saved ? saved.team.slice(0, 3) : STARTER_INFO.slice(g, g + 3).map(([id]) => ({id}));
    cast.forEach((m, i) => UI.sprite($('#tc-' + i), m, {scale: 1.1}));
  },
};

Act.newGame = async d => {
  const name = await UI.prompt({title: "What's your name, trainer?", value: 'Trainer', placeholder: 'Your name'});
  if (name === null) return;
  Store.create(+d.arg, name || 'Trainer');
  UI.go('starter');
};
Act.continue = d => {
  if (!Store.load(+d.arg)) { UI.toast('That save could not be loaded', 'bad'); return; }
  if (!G.team.length && !G.pc.length) UI.go('starter'); // left before choosing a partner
  else enterWorld();
};
Act.deleteSlot = async d => {
  const ok = await UI.confirm(`Delete save slot ${+d.arg + 1}? This cannot be undone.`, {ok: 'Delete', danger: true});
  if (ok) { Store.remove(+d.arg); UI.refresh(); }
};
function enterWorld() {
  const s = Store.checkStreak();
  Store.ensureQuests();
  UI.go('explore');
  if (s) setTimeout(() => UI.toast(`Day ${s.count} streak! +${s.balls} Poké Balls, +${s.coins} coins`, 'gold'), 400);
}

// ── STARTER ────────────────────────────────────────────────────────────────
UI.Screens.starter = {
  title: 'Choose your partner',
  render() {
    return `<p class="lead">Every great journey starts with a partner. Who will join you?</p>` +
      REGIONS.map((r, gi) => `<h4 class="section">${r}</h4><div class="starter-row">` +
        STARTER_INFO.slice(gi * 3, gi * 3 + 3).map(([id, name, ts]) => `
          <button class="starter" style="--tc:${TYPE_COLOR[ts[0]]}" data-act="pickStarter" data-arg="${id}">
            <img src="${API.art(id)}" alt="${name}" loading="lazy"><b>${name}</b>${UI.types(ts)}
          </button>`).join('') + `</div>`).join('');
  },
};
Act.pickStarter = async d => {
  const [id, name, ts] = STARTER_INFO.find(s => s[0] === +d.arg);
  const ok = await UI.confirm(`<img class="confirm-art" src="${API.art(id)}" alt="">${UI.types(ts)}<br>Do you want <b>${name}</b> as your partner?`,
    {ok: `Choose ${name}!`, title: name});
  if (!ok) return;
  try {
    const mon = await UI.busy(`${name} is getting ready…`, () => Factory.make(id, 5, {ivs: Engine.randIVs(Math.random, 12)}));
    Store.receive(mon);
    Store.save();
    SFX.levelup();
    enterWorld();
    UI.toast(`${name} is your partner! Your journey begins.`, 'gold');
  } catch (e) {
    UI.toast('Could not reach PokéAPI — check your connection', 'bad');
  }
};

// ── EXPLORE ────────────────────────────────────────────────────────────────
// What should the player do next? Shown as the goal card on Explore.
function nextGoal() {
  const i = GYMS.findIndex(g => !G.badges.includes(g.id));
  if (Store.badgeCount() >= LEAGUE.badges && !G.league.champion)
    return {title: 'The Pokémon League is open', sub: 'Beat the Elite Four and the Champion', art: icon('badge'), go: 'gyms'};
  if (i < 0) return G.league.legend ? {title: 'Climb the Battle Tower', sub: `Best floor so far: ${G.tower.best}`, art: icon('tower'), go: 'tower'}
    : {title: 'Find the Legend', sub: 'A silent trainer waits on the mountain', art: icon('badge'), go: 'gyms'};
  const g = GYMS[i], top = Math.max(...g.team.map(t => t[1])), gap = top - Store.topLevel();
  return {title: `Next badge: ${g.city} Gym`, art: UI.badgeImg(g), go: 'gyms',
    sub: gap > 2 ? `${g.leader}’s ace is Lv. ${top}. Train ${gap} more level${gap === 1 ? '' : 's'} to match it.` : `You’re strong enough to face ${g.leader} (Lv. ${top}).`};
}

UI.Screens.explore = {
  title: 'Explore',
  tab: 'explore',
  render() {
    const r = Store.currentRoute(), w = weatherAt(r.id);
    const hurt = G.team.some(m => m.hp < m.stats.hp || m.status || m.moves.some(v => v.pp < v.maxPp));
    const fainted = !G.team.some(m => m.hp > 0);
    const goal = nextGoal(), chain = G.chain.n, qDone = G.quests.list.filter(q => q.done).length;
    return `
      <section class="hero">
        ${Scene.svg(r.id, {night: isNight()})}${Scene.weather(w)}
        <div class="hero-chips"><span class="chip">${icon(isNight() && w === 'clear' ? 'moon' : w)}${isNight() && w === 'clear' ? 'Clear night' : WEATHER[w].name}</span>
          ${chain ? `<span class="chip chip-chain">${icon('link')}Chain ${chain} · 1 in ${Math.round(1 / shinyChance(chain))} shiny</span>` : ''}</div>
        <button class="hero-mon" data-act="leadCry" aria-label="${esc(Engine.displayName(G.team[0]))}"><i></i><img id="lead-img" alt=""></button>
      </section>
      <div class="place">
        <div class="row between"><div class="grow"><h2>${r.name}</h2><div class="muted small">Wild Pokémon Lv. ${r.lv[0]}–${r.lv[1]}</div></div>
          <button class="btn btn-ghost btn-sm" data-act="go" data-arg="map">${icon('map')} Travel</button></div>
        <div class="route-types">${r.types === 'all' ? '<span class="muted small">Every type appears here</span>' : UI.types(r.types)}</div>
        ${WEATHER[w].tip ? `<p class="wx-tip">${icon(w)}<span>${WEATHER[w].tip}</span></p>` : ''}
        <div class="grid2">
          <button class="btn btn-green btn-lg" data-act="wild" ${fainted ? 'disabled' : ''}>${icon('grass')} Wild Pokémon</button>
          <button class="btn btn-blue btn-lg" data-act="trainer" ${fainted ? 'disabled' : ''}>${icon('swords')} Trainer</button>
        </div>
      </div>

      <div class="party-strip">
        ${Array.from({length: 6}, (_, i) => { const m = G.team[i]; if (!m) return '<span class="ps empty"></span>';
          const pct = m.hp / m.stats.hp * 100;
          return `<button class="ps ${m.hp <= 0 ? 'ko' : ''}" data-act="monSheet" data-where="team" data-arg="${i}" aria-label="${esc(Engine.displayName(m))}, level ${m.level}">
            ${UI.dot(m)}<small>Lv.${m.level}</small><span class="hp"><span class="hp-fill" style="width:${pct}%;background:${UI.hpColor(pct)}"></span></span></button>`; }).join('')}
      </div>
      <button class="btn ${hurt ? 'btn-primary' : 'btn-ghost'} btn-block" data-act="heal" ${hurt ? '' : 'disabled'}>${icon('heart')} ${fainted ? 'Your team fainted. Heal at the Pokémon Center' : hurt ? 'Heal at the Pokémon Center' : 'Team fully healed'}</button>

      <button class="goal" data-act="go" data-arg="${goal.go}"><span class="goal-art">${goal.art}</span>
        <span class="grow"><b>${goal.title}</b><small>${goal.sub}</small></span>${icon('chevron')}</button>
      <div class="grid2 duo">
        <button class="goal" data-act="go" data-arg="daily"><span class="goal-art">${icon('calendar')}</span><span class="grow"><b>Daily quests</b><small>${qDone} of ${G.quests.list.length} done</small></span></button>
        <button class="goal" data-act="go" data-arg="tower"><span class="goal-art">${icon('tower')}</span><span class="grow"><b>Battle Tower</b><small>${Store.badgeCount() < TOWER.badges ? `Needs ${TOWER.badges} badges` : `Best floor ${G.tower.best}`}</small></span></button>
      </div>`;
  },
  after() { UI.sprite($('#lead-img'), G.team.find(m => m.hp > 0) || G.team[0], {scale: 1.25}); },
};
Act.leadCry = (d, el) => {
  SFX.cry((G.team.find(m => m.hp > 0) || G.team[0]).id);
  el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
};
Act.notices = async () => {
  const n = UI.notices();
  const v = await UI.choose({title: 'Status lights', cancel: 'Close', options: n.map((x, i) => ({value: i, disabled: !x.on,
    html: `<i class="led led-${x.id} ${x.on ? 'on' : ''}"></i><span class="choice-main"><span class="choice-label">${x.label}</span><span class="choice-sub">${x.on ? x.yes : x.no}</span></span>`}))});
  if (v === null) return;
  if (n[v].act) Act[n[v].act](); else UI.go(n[v].go);
};

function battleTheme(type) { return {id: 'arena', color: TYPE_COLOR[type] || '#4a63c4'}; }
Act.wild = async () => {
  const route = Store.currentRoute();
  try {
    const foe = await UI.busy('Searching the tall grass…', () => Factory.wild(route));
    Battle.start({kind: 'wild', foes: [foe], skill: 0, route, label: route.name, again: Act.wild});
  } catch (e) { console.error(e); UI.toast('Connection problem. Try again', 'bad'); }
};
Act.trainer = async () => {
  const route = Store.currentRoute();
  try {
    const t = await UI.busy('Looking for a challenger…', () => Factory.routeTrainer(route));
    Battle.start({kind: 'trainer', foes: t.team, trainer: t, skill: t.skill, reward: t.reward, route, label: route.name, again: Act.trainer});
  } catch (e) { console.error(e); UI.toast('Connection problem. Try again', 'bad'); }
};
Act.heal = () => {
  G.team.forEach(Engine.healFull);
  Store.save();
  SFX.heal();
  UI.toast('Your Pokémon are fighting fit!', 'good');
  UI.refresh();
};

// ── MAP ────────────────────────────────────────────────────────────────────
UI.Screens.map = {
  title: 'World map', tab: 'explore', parent: 'explore',
  render() {
    const here = Store.currentRoute().id, night = isNight();
    return `<div class="atlas">${ROUTES.map(r => {
      const open = Store.routeUnlocked(r), w = weatherAt(r.id);
      return `<button class="area ${open ? '' : 'locked'} ${r.id === here ? 'here' : ''}" data-act="travel" data-arg="${r.id}" ${open ? '' : 'disabled'}>
        ${Scene.svg(r.id, {night})}
        <span class="area-text"><b>${r.name}</b><small>${open ? `Lv. ${r.lv[0]}–${r.lv[1]}` : `${icon('lock')} ${r.badges} badge${r.badges === 1 ? '' : 's'}`}</small></span>
        <span class="area-side">${r.id === here ? `<span class="chip chip-here">${icon('pin')}You are here</span>` : open ? `<span class="chip">${icon(w)}${WEATHER[w].name}</span>` : ''}</span>
      </button>`; }).join('')}</div>
      <p class="fineprint">Weather changes every ${WEATHER_HOURS} hours. It affects battles and which Pokémon appear.</p>`;
  },
};
Act.travel = async d => {
  if (d.arg === G.route) { UI.go('explore'); return; }
  if (G.chain.n > 1 && !await UI.confirm(`Leaving this area ends your catch chain of <b>${G.chain.n}</b>.`, {ok: 'Travel', title: 'Leave the area?'})) return;
  Store.chainBreak();
  G.route = d.arg;
  Store.save();
  UI.go('explore');
};
