'use strict';
// ── BATTLE TOWER — endless floors, one boon between each. A run lives only in
//    memory; best floor and Battle Points are saved as soon as they're earned.
const Tower = (() => {
  let run = null; // {floor, bp, atk, def, boons}

  const bpFor = floor => 1 + Math.floor(floor / 3) + (floor % TOWER.bossEvery === 0 ? 5 : 0);

  async function begin() {
    G.team.forEach(Engine.healFull);
    run = {floor: 1, bp: 0, atk: 1, def: 1, boons: []};
    await fight();
  }
  async function fight() {
    try {
      const t = await UI.busy(`Floor ${run.floor}…`, () => Factory.towerTrainer(run.floor));
      Battle.start({kind: 'tower', foes: t.team, trainer: t, skill: run.floor < 3 ? 1 : 2, mod: {atk: run.atk, def: run.def},
        theme: battleTheme(t.team[t.team.length - 1].types[0]), label: `Tower · Floor ${run.floor}`, next, returnTo: 'tower'});
    } catch (e) {
      console.error(e);
      if (await UI.confirm('The next opponent couldn’t be loaded. Try again?', {ok: 'Try again', title: 'Connection problem'})) return fight();
      UI.toast(`Run ended. You kept ${run.bp} BP`, 'info');
      leave();
    }
  }
  function leave() { run = null; G.team.forEach(Engine.healFull); Store.save(); UI.go('tower'); }

  // Called by Battle when a floor is won / the run is lost
  function won() {
    const bp = bpFor(run.floor), record = run.floor > G.tower.best;
    run.bp += bp; G.tower.bp += bp;
    G.tower.best = Math.max(G.tower.best, run.floor);
    Store.quest('tower');
    return [`<b>+${bp} BP</b> · ${G.tower.bp} total`, record ? `New record: floor ${run.floor}` : ''];
  }
  function lost() {
    const r = run; run = null;
    return [`You reached floor ${r.floor}.`, `You earned <b>${r.bp} BP</b> this run.`, 'Your team has been healed.'];
  }

  // ── between floors ───────────────────────────────────────────────────────
  function boons() {
    const hurt = G.team.some(m => m.hp > 0 && m.hp < m.stats.hp), down = G.team.some(m => m.hp <= 0);
    const all = [
      {id: 'atk', icon: 'swords', label: 'Power charm', sub: 'Your moves deal 10% more damage this run', go: () => { run.atk *= 1.1; }},
      {id: 'def', icon: 'badge', label: 'Guard charm', sub: 'You take 10% less damage this run', go: () => { run.def *= .9; }},
      {id: 'bp', icon: 'star', label: `Bonus: +${2 + Math.floor(run.floor / 4)} BP`, sub: 'Take the points and press on', go: () => { const n = 2 + Math.floor(run.floor / 4); run.bp += n; G.tower.bp += n; }},
      {id: 'pp', icon: 'speed', label: 'Second wind', sub: 'Restores all PP and cures status', go: () => G.team.forEach(m => { m.moves.forEach(v => { v.pp = v.maxPp; }); m.status = null; m.sleep = 0; })},
    ].sort(() => Math.random() - .5);
    const rest = {id: 'rest', icon: 'heart', label: 'Rest', sub: 'Everyone standing recovers 50% HP', go: () => G.team.forEach(m => { if (m.hp > 0) m.hp = Math.min(m.stats.hp, m.hp + Math.ceil(m.stats.hp / 2)); })};
    const revive = {id: 'revive', icon: 'heart', label: 'Revival', sub: 'All fainted Pokémon return at half HP', go: () => G.team.forEach(m => { if (m.hp <= 0) { m.hp = Math.ceil(m.stats.hp / 2); m.status = null; m.sleep = 0; } })};
    return [...(down ? [revive] : []), ...(hurt ? [rest] : []), ...all].slice(0, 3);
  }
  async function next() {
    UI.go('tower');
    const full = run.floor % TOWER.bossEvery === 0;
    if (full) G.team.forEach(Engine.healFull);
    const list = boons(), upcoming = run.floor + 1, boss = upcoming % TOWER.bossEvery === 0;
    const team = `<span class="boon-team">${G.team.map(m => { const p = Math.max(0, m.hp / m.stats.hp * 100); return `<span class="ps ${m.hp <= 0 ? 'ko' : ''}">${UI.dot(m)}<span class="hp"><span class="hp-fill" style="width:${p}%;background:${UI.hpColor(p)}"></span></span></span>`; }).join('')}</span>`;
    const v = await UI.choose({title: `Choose a boon for floor ${upcoming}`, dismissable: false, cancel: null,
      text: `${team}${full ? 'Checkpoint! Your team was fully healed. ' : ''}${boss ? 'A Tower Ace is waiting upstairs.' : ''}`,
      options: [...list.map((b, i) => ({value: i, icon: icon(b.icon), label: b.label, sub: b.sub})),
        {value: -1, tone: 'muted', label: `Leave with ${run.bp} BP`}]});
    if (v < 0) return leave();
    list[v].go();
    SFX.heal();
    run.floor++;
    Store.save();
    fight();
  }
  return {begin, won, lost, bpFor, active: () => !!run};
})();

UI.Screens.tower = {
  title: 'Battle Tower', tab: 'more', parent: 'more',
  render() {
    const open = Store.badgeCount() >= TOWER.badges, t = G.tower;
    return `<section class="hero hero-tower">${Scene.svg('tower', {arena: '#4a63c4'})}
        <div class="hero-stats"><div><b>${t.best}</b><small>best floor</small></div><div><b>${t.bp}</b><small>Battle Points</small></div></div></section>
      <div class="place"><p>Climb floor by floor against tougher and tougher trainers. No bag allowed, but you pick a boon after every win. Every ${TOWER.bossEvery}th floor is a Tower Ace, then a full heal.</p>
        ${open ? '<button class="btn btn-primary btn-block btn-lg" data-act="towerStart">Start climbing</button>' : `<p class="wx-tip">${icon('lock')}<span>Earn ${TOWER.badges} badges to enter. You have ${Store.badgeCount()}.</span></p>`}</div>
      <h4 class="section">Exchange <span>${t.bp} BP</span></h4>
      ${BP_SHOP.map(([id, bp], i) => `<div class="item-row"><span class="item-pic">${UI.itemImg(id)}</span>
        <div class="grow"><b>${ITEMS[id].name}</b> ${Store.count(id) ? `<span class="muted small">own ${Store.count(id)}</span>` : ''}<div class="muted small">${ITEMS[id].desc}</div></div>
        <button class="btn btn-ghost btn-sm" data-act="bpBuy" data-arg="${i}" ${t.bp < bp ? 'disabled' : ''}>${bp} BP</button></div>`).join('')}`;
  },
};
Act.towerStart = async () => {
  if (Tower.active() || Store.badgeCount() < TOWER.badges) return;
  if (await UI.confirm('Your party is healed first and fights with the order it has now. Items stay outside.', {ok: 'Enter the tower', title: 'Ready to climb?'})) Tower.begin();
};
Act.bpBuy = d => {
  const [id, bp] = BP_SHOP[+d.arg];
  if (G.tower.bp < bp) return;
  G.tower.bp -= bp;
  Store.addItem(id);
  Store.save(); SFX.buy();
  UI.toast(`You got ${ITEMS[id].name}`);
  UI.refresh();
};
