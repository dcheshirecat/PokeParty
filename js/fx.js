'use strict';
// ════════════════════════════════════════════════════════════════════════════
//  FX — canvas particle effects for battle moves. One recipe per type.
// ════════════════════════════════════════════════════════════════════════════
const FX = (() => {
  const TAU = Math.PI * 2;
  let cv, cx, W = 0, H = 0, parts = [], raf = 0, last = 0;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // shape · colors · gravity (px/s²) · size
  const LOOK = {
    normal:{s:'star', c:['#fff','#ffe9a8'], g:0, z:9}, fighting:{s:'star', c:['#ffb199','#e8452c','#fff'], g:0, z:11},
    flying:{s:'slash', c:['#fff','#bfe0ff'], g:0, z:15}, poison:{s:'bubble', c:['#c77be6','#8b3fb0','#e7b8f7'], g:-60, z:8},
    ground:{s:'chunk', c:['#d9a066','#a8693a','#f0cc94'], g:620, z:9}, rock:{s:'chunk', c:['#b7a27a','#84704d','#dccfae'], g:760, z:12},
    bug:{s:'dot', c:['#c3dd3c','#7ea01c','#f4ff9b'], g:0, z:5}, ghost:{s:'wisp', c:['#8a63c7','#4b2d80','#d0b3ff'], g:-90, z:12},
    steel:{s:'spark', c:['#fff','#a9c6d6','#dff3ff'], g:180, z:10}, fire:{s:'wisp', c:['#ffd84a','#ff8a2b','#ff4d2e'], g:-230, z:13},
    water:{s:'drop', c:['#5aa9ff','#bfe2ff','#2d74e0'], g:420, z:8}, grass:{s:'leaf', c:['#58c04d','#a5e06b','#2f8a3e'], g:120, z:10},
    electric:{s:'spark', c:['#fff36b','#ffd21f','#fff'], g:0, z:12}, psychic:{s:'ring', c:['#ff7ab8','#ffc1e2','#c86bff'], g:0, z:20},
    ice:{s:'shard', c:['#bff4ff','#7fd6ee','#fff'], g:160, z:11}, dragon:{s:'wisp', c:['#7d5cff','#38c6d9','#c4b5ff'], g:-60, z:14},
    dark:{s:'slash', c:['#3b3346','#77677f','#e2574b'], g:0, z:17}, fairy:{s:'star', c:['#ffc1ec','#fff','#ffe28a'], g:-40, z:9},
  };

  function size() {
    const host = cv.parentElement, dpr = Math.min(2, devicePixelRatio || 1);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function add(p) { parts.push({t: 0, vx: 0, vy: 0, g: 0, r: rnd(0, TAU), vr: rnd(-7, 7), ...p}); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function draw(p) {
    const k = p.t / p.life, z = p.z * (p.s === 'ring' ? .3 + k * 1.5 : 1 - k * .55);
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.s === 'drop' ? Math.atan2(p.vy, p.vx) + Math.PI / 2 : p.r);
    cx.globalAlpha = Math.min(1, (1 - k) * 1.8); cx.fillStyle = cx.strokeStyle = p.c;
    cx.beginPath();
    switch (p.s) {
      case 'star': for (let i = 0; i < 8; i++) { const q = i % 2 ? z * .4 : z; cx.lineTo(Math.cos(i * TAU / 8) * q, Math.sin(i * TAU / 8) * q); } cx.fill(); break;
      case 'chunk': cx.moveTo(-z * .7, -z * .4); cx.lineTo(z * .3, -z * .8); cx.lineTo(z * .8, z * .2); cx.lineTo(0, z * .7); cx.fill(); break;
      case 'shard': cx.moveTo(0, -z); cx.lineTo(z * .35, 0); cx.lineTo(0, z); cx.lineTo(-z * .35, 0); cx.fill(); break;
      case 'leaf': cx.moveTo(0, -z); cx.quadraticCurveTo(z * .8, 0, 0, z); cx.quadraticCurveTo(-z * .8, 0, 0, -z); cx.fill(); break;
      case 'drop': cx.moveTo(0, -z * 1.3); cx.quadraticCurveTo(z * .9, z * .4, 0, z * .7); cx.quadraticCurveTo(-z * .9, z * .4, 0, -z * 1.3); cx.fill(); break;
      case 'slash': cx.moveTo(-z * 1.6, 0); cx.quadraticCurveTo(0, -z * .55, z * 1.6, 0); cx.quadraticCurveTo(0, -z * .15, -z * 1.6, 0); cx.fill(); break;
      case 'spark': cx.lineWidth = 2.5; cx.moveTo(-z, z * .3); cx.lineTo(-z * .2, -z * .3); cx.lineTo(z * .1, z * .3); cx.lineTo(z, -z * .3); cx.stroke(); break;
      case 'ring': cx.lineWidth = 3; cx.ellipse(0, 0, z, z, 0, 0, TAU); cx.stroke(); break;
      case 'bubble': cx.arc(0, 0, z, 0, TAU); cx.globalAlpha *= .8; cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-z * .3, -z * .3, z * .25, 0, TAU); cx.fill(); break;
      case 'bolt': cx.rotate(-p.r); cx.lineWidth = p.z; cx.lineJoin = 'round'; p.pts.forEach(([x, y]) => cx.lineTo(x - p.x, y - p.y)); cx.stroke(); break;
      default: cx.arc(0, 0, z * (p.s === 'wisp' ? .75 : 1), 0, TAU); cx.fill();
    }
    cx.restore();
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    cx.clearRect(0, 0, W, H);
    parts = parts.filter(p => (p.t += dt) < p.life);
    for (const p of parts) { if (p.t < 0) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; draw(p); }
    if (parts.length) raf = requestAnimationFrame(frame); else { raf = 0; cx.clearRect(0, 0, W, H); }
  }
  // Center of an element in canvas coordinates
  function at(node) {
    const a = node.getBoundingClientRect(), b = cv.getBoundingClientRect();
    return {x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2};
  }
  function burst(p, type, n = 16, power = 1) {
    const L = LOOK[type] || LOOK.normal, rings = L.s === 'ring';
    for (let i = 0; i < (rings ? 4 : n); i++) {
      const a = rnd(0, TAU), v = rnd(50, 190) * power;
      add({x: p.x + (rings ? 0 : rnd(-14, 14)), y: p.y + (rings ? 0 : rnd(-14, 14)), vx: rings ? 0 : Math.cos(a) * v, vy: rings ? 0 : Math.sin(a) * v, g: L.g, s: L.s, c: pick(L.c),
        z: L.z * rnd(.6, 1.3) * (rings ? 1.8 : 1), life: rnd(.32, .62), t: rings ? -i * .08 : 0});
    }
  }

  // Plays a move from one battler to the other; resolves when it lands
  async function move(mv, fromEl, toEl, speed = 1) {
    if (!cv || reduced()) return;
    size();
    const type = LOOK[mv.type] ? mv.type : 'normal', L = LOOK[type], a = at(fromEl), b = at(toEl);
    if (mv.cat === 'special') {
      const T = .4 / speed;
      if (type === 'electric') {
        for (let k = 0; k < 4; k++) {
          const pts = Array.from({length: 9}, (_, i) => [a.x + (b.x - a.x) * i / 8 + (i % 8 ? rnd(-17, 17) : 0), a.y + (b.y - a.y) * i / 8 + (i % 8 ? rnd(-17, 17) : 0)]);
          add({x: a.x, y: a.y, pts, s: 'bolt', c: k % 2 ? '#fff' : '#ffd21f', z: k % 2 ? 2.5 : 5, life: .16, t: -k * .08 / speed, vr: 0});
        }
      } else for (let i = 0; i < 26; i++) {
        const j = rnd(-13, 13);
        add({x: a.x + j, y: a.y + rnd(-13, 13), vx: (b.x - a.x) / T, vy: (b.y - a.y) / T, s: L.s, c: pick(L.c), z: L.z * rnd(.55, 1.150), life: T, t: -i * .009 / speed});
      }
      await sleep((T + .06) * 1000);
      burst(b, type, 20);
    } else {
      burst(b, type, 16, 1.150);
      add({x: b.x, y: b.y, s: 'star', c: '#fff', z: 42, life: .18, vr: 0});
      await sleep(70 / speed);
    }
  }
  const pop = (node, type, n, power) => { if (cv && !reduced()) { size(); burst(at(node), type, n, power); } };
  function init(canvas) { cv = canvas; cx = cv.getContext('2d'); }
  return {init, move, pop};
})();
