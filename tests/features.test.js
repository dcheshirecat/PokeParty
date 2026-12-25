// Held items, weather, Battle Tower modifiers, catch chain, Pokédex milestones
// and backup codes. Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const disk = {};
const ctx = vm.createContext({console, Math, Date, setTimeout, TextEncoder, TextDecoder, Blob, Response, CompressionStream, DecompressionStream,
  btoa, atob, Uint8Array, localStorage: {getItem: k => disk[k] ?? null, setItem: (k, v) => { disk[k] = v; }, removeItem: k => { delete disk[k]; }},
  UI: {toast() {}}, API: {clearCache() {}}});
for (const f of ['js/data.js', 'js/engine.js', 'js/state.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, {filename: f});
const {Engine, ITEMS, TYPE_ITEMS, TYPES, ROUTES, ROUTE_WEATHER, WEATHER, weatherAt, shinyChance, chainIvFloor, DEX_REGIONS, BP_SHOP, Store, state} =
  vm.runInContext('({Engine, ITEMS, TYPE_ITEMS, TYPES, ROUTES, ROUTE_WEATHER, WEATHER, weatherAt, shinyChance, chainIvFloor, DEX_REGIONS, BP_SHOP, Store, state: () => G})', ctx);

const move = (o = {}) => ({id: 1, key: 'tackle', name: 'Tackle', type: 'normal', power: 40, acc: 100, pp: 35, maxPp: 35, cat: 'physical', prio: 0,
  target: 'selected-pokemon', ail: null, ailChance: 0, flinch: 0, drain: 0, heal: 0, crit: 0, minHits: null, maxHits: null, stats: [], statChance: 0, mcat: 'damage', ...o});
const mon = (o = {}, moves = [move()]) => Engine.createMon({id: 1, name: 'Testmon', types: o.types || ['normal'], bs: {hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80}, capture: 45, baseExp: 100, learnset: []},
  50, moves, {ivs: {hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15}, held: o.held});
const side = (key, m, extra = {}) => ({key, name: key, mon: m, vol: Engine.newVol(), ...extra});
const hit = (A, D, m) => Engine.damage(A, D, m, () => .5, {noCrit: true}).dmg;
const near = (a, b, tol = .04) => assert.ok(Math.abs(a / b - 1) < tol, `${a} vs ${b}`);

test('held items change damage', () => {
  const fire = move({type: 'fire', power: 90}), D = side('e', mon());
  const base = hit(side('p', mon()), D, fire);
  near(hit(side('p', mon({held: 'charcoal'})), D, fire), base * 1.2);
  assert.equal(hit(side('p', mon({held: 'mystic-water'})), D, fire), base);
  near(hit(side('p', mon({held: 'life-orb'})), D, fire), base * 1.3);
});

test('Life Orb costs HP after a hit, Leftovers restore it', () => {
  const A = side('p', mon({held: 'life-orb'})), D = side('e', mon({held: 'leftovers'}));
  Engine.runMove(A, D, 0, () => .5);
  assert.equal(A.mon.hp, A.mon.stats.hp - Math.floor(A.mon.stats.hp / 10));
  const before = D.mon.hp;
  Engine.endOfTurn([A, D]);
  assert.equal(D.mon.hp, Math.min(D.mon.stats.hp, before + Math.floor(D.mon.stats.hp / 16)));
});

test('Focus Sash saves a full-HP holder once per battle', () => {
  const ko = move({power: 5000}), A = side('p', mon({}, [ko])), D = side('e', mon({held: 'focus-sash'}));
  Engine.runMove(A, D, 0, () => .5);
  assert.equal(D.mon.hp, 1);
  D.mon.hp = D.mon.stats.hp;
  Engine.runMove(A, D, 0, () => .5);
  assert.equal(D.mon.hp, 0);
  assert.equal(D.mon.held, 'focus-sash', 'the item is kept');
});

test('Sitrus Berry triggers once at half HP and never revives', () => {
  const D = side('e', mon({held: 'sitrus-berry'})), A = side('p', mon({}, [move({power: 1})]));
  D.mon.hp = Math.floor(D.mon.stats.hp / 2);
  Engine.runMove(A, D, 0, () => .5);
  assert.ok(D.mon.hp > D.mon.stats.hp / 2);
  D.mon.hp = 20;
  Engine.runMove(A, D, 0, () => .5);
  assert.ok(D.mon.hp < 20);
  const K = side('e', mon({held: 'sitrus-berry'}));
  Engine.runMove(side('p', mon({}, [move({power: 5000})])), K, 0, () => .5);
  assert.equal(K.mon.hp, 0);
});

test('weather boosts, weakens and chips', () => {
  const water = move({type: 'water', power: 90}), at = w => ({field: {weather: w}});
  const clear = hit(side('p', mon(), at('clear')), side('e', mon()), water);
  near(hit(side('p', mon(), at('rain')), side('e', mon()), water), clear * 1.5);
  near(hit(side('p', mon(), at('sun')), side('e', mon()), water), clear * .5);
  const a = side('p', mon(), at('sand')), b = side('e', mon({types: ['rock']}), at('sand'));
  Engine.endOfTurn([a, b]);
  assert.ok(a.mon.hp < a.mon.stats.hp);
  assert.equal(b.mon.hp, b.mon.stats.hp);
});

test('Battle Tower charms scale damage both ways', () => {
  const m = move({power: 90}), base = hit(side('p', mon()), side('e', mon()), m);
  near(hit(side('p', mon(), {mod: {atk: 1.21, def: 1}}), side('e', mon()), m), base * 1.21);
  near(hit(side('e', mon()), side('p', mon(), {mod: {atk: 1, def: .81}}), m), base * .81);
});

test('every area always has valid weather', () => {
  for (const r of ROUTES) {
    assert.ok(ROUTE_WEATHER[r.id], r.id);
    const seen = new Set();
    for (let h = 0; h < 900; h += 3) { const w = weatherAt(r.id, 1.8e12 + h * 3600000); assert.ok(WEATHER[w], `${r.id}: ${w}`); seen.add(w); }
    assert.equal(seen.size, new Set(ROUTE_WEATHER[r.id]).size, `${r.id} should cycle through all of its weather`);
  }
});

test('chain, regions and item tables are consistent', () => {
  assert.equal(shinyChance(0), 1 / 400);
  assert.ok(shinyChance(40) > shinyChance(10));
  assert.equal(shinyChance(400), shinyChance(40));
  assert.ok(chainIvFloor(999) <= 20);
  assert.equal(DEX_REGIONS.reduce((s, r) => s + r.size, 0), 1025);
  TYPES.forEach(t => assert.equal(ITEMS[TYPE_ITEMS[t][0]].type, t));
  BP_SHOP.forEach(([id, bp]) => assert.ok(ITEMS[id] && bp > 0));
});

test('saves from before the update load with the new fields', () => {
  Store.create(0, 'Old');
  const old = JSON.parse(disk.pp_save_v1_0);
  old.team = [mon()]; delete old.team[0].held;
  ['chain', 'tower', 'dexRewards'].forEach(k => delete old[k]);
  disk.pp_save_v1_0 = JSON.stringify(old);
  assert.ok(Store.load(0));
  assert.equal(state().chain.n, 0);
  assert.equal(state().tower.best, 0);
  assert.equal(state().dexRewards.length, 0);
});

test('milestones pay out exactly once', () => {
  Store.create(1, 'Dex');
  const r = DEX_REGIONS[0];
  assert.equal(Store.claimMilestone(r, 0), null);
  for (let id = 1; id <= 16; id++) state().dex[id] = {n: 'x', t: ['normal'], c: true};
  assert.ok(Store.milestonesReady());
  const coins = state().coins;
  assert.ok(Store.claimMilestone(r, 0));
  assert.equal(state().coins, coins + 1000);
  assert.equal(Store.claimMilestone(r, 0), null);
});

test('backup codes round-trip and reject damage', async () => {
  Store.create(2, 'Zoë 🧢');
  state().team.push(mon({held: 'charcoal'}));
  const code = await Store.exportSave();
  const back = await Store.decodeSave(`  ${code.slice(0, 40)}\n${code.slice(40)} `);
  assert.equal(JSON.stringify(back), JSON.stringify(state()));
  for (const bad of ['', 'hello', code.slice(0, -30), 'PJ1:' + btoa('{"v":1}')]) await assert.rejects(() => Store.decodeSave(bad));
});
