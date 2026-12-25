'use strict';
// ── POKÉDEX ─────────────────────────────────────────────────────────────────

UI.Screens.dex = {
  title: 'Pokédex', tab: 'more', parent: 'more',
  render(p) {
    const r = DEX_REGIONS[+p.r || 0], pr = Store.regionProgress(r), total = caughtCount(G);
    const tile = id => {
      const e = G.dex[id];
      if (!e) return `<span class="dex-tile none" data-q="${id}"><b>?</b><small>${String(id).padStart(4, '0')}</small></span>`;
      return `<button class="dex-tile ${e.c ? 'got' : 'seen'}" style="--tc:${TYPE_COLOR[e.t[0]]}" data-act="dexEntry" data-arg="${id}" data-q="${id} ${esc(e.n.toLowerCase())}">
        ${UI.dot({id, shiny: e.s})}<small>${String(id).padStart(4, '0')}</small><span>${esc(e.n)}</span>${e.s ? '<i class="corner shiny-star">★</i>' : ''}</button>`;
    };
    return `<div class="chips">${DEX_REGIONS.map((x, i) => `<button class="${x === r ? 'on' : ''}" data-act="go" data-arg="dex" data-r="${i}">${x.name}${DEX_MILESTONES.some((_, k) => Store.milestoneReady(x, k)) ? '<i class="led led-green on"></i>' : ''}</button>`).join('')}</div>
      <div class="panel"><div class="row between"><b>${r.name}: ${pr.caught} of ${r.size} caught</b><span class="muted small">${total}/1025 overall</span></div>
        <div class="xp big"><div class="xp-fill" style="width:${pr.caught / r.size * 100}%"></div></div>
        <div class="miles">${DEX_MILESTONES.map((m, i) => { const need = Math.ceil(r.size * m.frac), done = G.dexRewards.includes(Store.milestoneKey(r, i)), ready = Store.milestoneReady(r, i);
          return `<button class="mile ${done ? 'done' : ready ? 'ready' : ''}" data-act="claimDex" data-r="${DEX_REGIONS.indexOf(r)}" data-i="${i}" ${ready ? '' : 'disabled'}>
            <b>${done ? 'Claimed' : ready ? 'Claim' : `Catch ${need}`}</b><small>${UI.rewardText(m.reward)}</small></button>`; }).join('')}</div></div>
      <label class="search wide">${icon('search')}<input id="dex-search" placeholder="Search ${r.name} by name or number" autocomplete="off"></label>
      <div class="dex-grid">${Array.from({length: r.size}, (_, i) => tile(r.from + i)).join('')}</div>`;
  },
  after(root) {
    const inp = $('#dex-search', root);
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase();
      $$('.dex-tile', root).forEach(t => { t.style.display = !q || t.dataset.q.includes(q) ? '' : 'none'; });
    });
    $('.chips .on', root)?.scrollIntoView({block: 'nearest', inline: 'center'});
  },
};
Act.claimDex = d => {
  const txt = Store.claimMilestone(DEX_REGIONS[+d.r], +d.i);
  if (!txt) return;
  Store.save(); Store.checkAchievements(); SFX.win();
  UI.toast(`Milestone reward: ${txt}`, 'gold');
  UI.refresh();
};

Act.dexEntry = async d => {
  const id = +d.arg, e = G.dex[id];
  let sp;
  try { sp = await UI.busy('Opening entry…', () => API.species(id)); }
  catch (err) { UI.toast('Could not load this entry', 'bad'); return; }
  const total = Object.values(sp.bs).reduce((a, b) => a + b, 0);
  const evoNames = await Promise.all(sp.evos.map(async ev => {
    const t = await API.species(ev.to).catch(() => null);
    return t ? `${esc(t.name)} — ${ev.method === 'level' ? 'Lv. ' + ev.level : ITEMS[ev.item].name}` : null;
  }));
  SFX.cry(id);
  UI.sheet({title: `#${String(id).padStart(4, '0')} ${esc(sp.name)}`, cls: 'tall', html: `
    <div class="sum-head" style="--tc:${TYPE_COLOR[sp.types[0]]}">
      <img class="sum-art ${e.c ? '' : 'silhouette'}" src="${API.art(id, e.s)}" alt="">
      <div class="grow"><div class="sum-name">${esc(sp.name)}</div><div class="muted small">${esc(sp.genus)}</div>
        <div class="row gap-s" style="margin-top:6px">${UI.types(sp.types)}</div>
        <div class="muted small" style="margin-top:6px">${e.c ? 'Caught' : 'Seen'}${sp.legendary ? ' · Legendary' : ''}</div></div>
    </div>
    ${sp.flavor ? `<p class="flavor">${esc(sp.flavor)}</p>` : ''}
    <h4 class="section">Base stats <span class="muted">${total}</span></h4>
    <div class="stat-table no-iv">${STAT_ROWS.map(([k, l]) => `<div class="st-label">${l}</div>
      <div class="st-bar"><i style="width:${Math.min(100, sp.bs[k] / 1.8)}%"></i></div><div class="st-val">${sp.bs[k]}</div>`).join('')}</div>
    <h4 class="section">Evolution</h4>
    <p class="muted">${evoNames.filter(Boolean).join('<br>') || 'Does not evolve further.'}</p>
    <p class="muted small">Catch rate: ${sp.capture}/255</p>`});
};
