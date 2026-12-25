'use strict';
// ── SHOP & BAG ──────────────────────────────────────────────────────────────

const ITEM_GROUPS = {balls: ['Balls', ['ball']], medicine: ['Medicine', ['heal', 'cure', 'revive']], held: ['Held items', ['hold']], evolve: ['Training', ['candy', 'evo']]};

UI.Screens.shop = {
  title: 'Shop',
  tab: 'shop',
  render(p) {
    const tab = p.tab || 'buy', cat = p.cat || 'balls', kinds = ITEM_GROUPS[cat][1];
    const b = (on, attrs, label) => `<button class="${on ? 'on' : ''}" data-act="go" data-arg="shop" ${attrs}>${label}</button>`;
    const nav = `<div class="seg">${b(tab === 'buy', `data-tab="buy" data-cat="${cat}"`, 'Buy')}${b(tab === 'bag', `data-tab="bag" data-cat="${cat}"`, 'My bag')}</div>
      <div class="chips">${Object.entries(ITEM_GROUPS).map(([k, [label]]) => b(k === cat, `data-tab="${tab}" data-cat="${k}"`, label)).join('')}</div>`;
    if (tab === 'bag') {
      const ids = Object.keys(G.bag).filter(id => kinds.includes(ITEMS[id]?.kind) && G.bag[id] > 0);
      return nav + (ids.map(id => `<div class="item-row"><span class="item-pic">${UI.itemImg(id)}</span>
        <div class="grow"><b>${ITEMS[id].name}</b> <span class="muted">×${G.bag[id]}</span><div class="muted small">${ITEMS[id].desc}</div></div>
        ${ITEMS[id].kind !== 'ball' ? `<button class="btn btn-ghost btn-sm" data-act="useBagItem" data-arg="${id}">${ITEMS[id].kind === 'hold' ? 'Give' : 'Use'}</button>` : ''}</div>`).join('')
        || '<p class="empty-note">Nothing here yet.</p>');
    }
    const badges = Store.badgeCount();
    const ids = Object.keys(ITEMS).filter(id => ITEMS[id].price && kinds.includes(ITEMS[id].kind));
    return nav + ids.map(id => {
      const it = ITEMS[id], locked = badges < it.badges;
      return `<div class="item-row ${locked ? 'locked' : ''}"><span class="item-pic">${UI.itemImg(id)}</span>
        <div class="grow"><b>${it.name}</b> ${Store.count(id) ? `<span class="muted small">own ${Store.count(id)}</span>` : ''}
          <div class="muted small">${locked ? `Unlocks with ${it.badges} badge${it.badges === 1 ? '' : 's'}` : it.desc}</div></div>
        ${locked ? icon('lock') : `<div class="buy-col"><span class="price"><span class="coin-ic"></span>${UI.coinStr(it.price)}</span>
          <div class="row gap-s nowrap">${it.price <= 1200 ? `<button class="btn btn-ghost btn-sm" data-act="buy" data-arg="${id}" data-n="5" ${G.coins < it.price * 5 ? 'disabled' : ''}>×5</button>` : ''}
          <button class="btn btn-green btn-sm" data-act="buy" data-arg="${id}" data-n="1" ${G.coins < it.price ? 'disabled' : ''}>Buy</button></div></div>`}
      </div>`;
    }).join('') + (cat === 'held' ? '<p class="fineprint">Leftovers, Life Orb, Focus Sash and Lucky Egg are sold at the Battle Tower.</p>' : '');
  },
};

Act.buy = d => {
  const it = ITEMS[d.arg], n = +d.n || 1, cost = it.price * n;
  if (G.coins < cost || Store.badgeCount() < it.badges) return;
  G.coins -= cost;
  Store.addItem(d.arg, n);
  // Classic bonus: a free Premier-style extra ball for bulk ball purchases
  if (it.kind === 'ball' && n >= 5) Store.addItem('poke-ball', 1);
  Store.save();
  SFX.buy();
  UI.toast(`Bought ${n}× ${it.name}${it.kind === 'ball' && n >= 5 ? ' (+1 bonus Poké Ball!)' : ''}`);
  UI.refresh();
};

Act.useBagItem = async d => {
  const id = d.arg, it = ITEMS[id];
  const pool = ['evo', 'hold'].includes(it.kind) ? G.team.concat(G.pc) : G.team;
  const opts = await UI.busy('Checking…', () => Promise.all(pool.map(async (m, i) => {
    let ok = false;
    if (it.kind === 'evo') ok = (await Progress.evoOptions(m)).some(e => e.method === 'item' && e.item === id);
    else ok = it.kind === 'hold' ? m.held !== id : itemValidFor(id, m);
    return {value: i, disabled: !ok, html: `${UI.monImg(m, 'choice-mon')}<span class="choice-main"><span class="choice-label">${esc(Engine.displayName(m))} <small>Lv.${m.level}</small></span>
      <span class="choice-sub">${it.kind === 'evo' ? (ok ? 'Compatible' : 'No effect') : it.kind === 'hold' ? (ITEMS[m.held] ? 'Holding ' + ITEMS[m.held].name : 'Holding nothing') : UI.hpBar(m)}</span></span>`};
  })));
  const i = await UI.choose({title: `${it.kind === 'hold' ? 'Give' : 'Use'} ${it.name} ${it.kind === 'hold' ? 'to' : 'on'}…`, options: opts});
  if (i === null) return;
  const m = pool[i];
  if (it.kind === 'evo') {
    const e = (await Progress.evoOptions(m)).find(x => x.method === 'item' && x.item === id);
    if (!e) return;
    Store.useItem(id);
    if (!await Progress.evolve(m, e.to)) Store.addItem(id);
    Store.save();
  } else if (it.kind === 'hold') {
    Store.unequip(m); Store.useItem(id); m.held = id;
    Store.save(); Store.checkAchievements();
    UI.toast(`${Engine.displayName(m)} is now holding ${it.name}`);
  } else await useItemOn(m, id);
  UI.refresh();
};
