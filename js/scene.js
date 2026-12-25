'use strict';
// ════════════════════════════════════════════════════════════════════════════
//  SCENE — draws the landscape for every area as a layered SVG, plus the
//  animated weather overlay. The same scene backs Explore, the map and battles.
//  Coordinates: 400×400, horizon near y=215, characters stand on y≈300.
// ════════════════════════════════════════════════════════════════════════════
const Scene = (() => {
  let uid = 0;
  function rng(seed) {
    let a = 0;
    for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 2654435761) >>> 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const f = n => Math.round(n * 10) / 10;
  const times = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');
  const poly = (pts, c, extra = '') => `<polygon points="${pts.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}" fill="${c}" ${extra}/>`;
  const ell = (x, y, rx, ry, c, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${c}" ${extra}/>`;
  const rect = (x, y, w, h, c, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}" ${extra}/>`;
  const line = (d, c, w, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;

  // ── building blocks ──────────────────────────────────────────────────────
  function hills(r, y, amp, n, c) { // soft rolling ridge
    const step = 440 / n;
    let x = -20, d = `M-20 400V${f(y)}`;
    for (let i = 0; i < n; i++) { const p = y - amp * (.35 + r() * .65); d += `Q${f(x + step / 2)} ${f(p - amp * .5)} ${f(x + step)} ${f(y - amp * r() * .3)}`; x += step; }
    return `<path d="${d}V400Z" fill="${c}"/>`;
  }
  function peaks(r, y, amp, n, c, cap) { // jagged mountains, optional snow caps
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = -30 + 460 / n * (i + .5) + (r() - .5) * 30, h = amp * (.55 + r() * .45), w = h * (.75 + r() * .3);
      out += poly([[x - w, y], [x, y - h], [x + w, y]], c) + poly([[x, y - h], [x + w, y], [x + w * .15, y]], '#000', 'opacity=".09"');
      if (cap) out += poly([[x, y - h], [x + w * .3, y - h * .7], [x + w * .12, y - h * .75], [x, y - h * .64], [x - w * .14, y - h * .76], [x - w * .3, y - h * .7]], cap);
    }
    return out;
  }
  const pine = (x, y, s, c, snow) => rect(x - s * .06, y - s * .15, s * .12, s * .17, '#5b4030')
    + [[.34, 0, .5], [.27, .27, .75], [.19, .52, 1]].map(([w, lo, hi]) => poly([[x - s * w, y - s * (.12 + lo * .85)], [x, y - s * (.12 + hi * .85)], [x + s * w, y - s * (.12 + lo * .85)]], c)).join('')
    + (snow ? poly([[x - s * .1, y - s * .77], [x, y - s * .97], [x + s * .1, y - s * .77]], '#fff') : '');
  const tree = (x, y, s, c, trunk = '#7a5236') => rect(x - s * .06, y - s * .4, s * .12, s * .42, trunk)
    + ell(x, y - s * .62, s * .34, s * .32, c) + ell(x - s * .2, y - s * .48, s * .2, s * .18, c) + ell(x + s * .2, y - s * .48, s * .2, s * .18, c)
    + ell(x - s * .1, y - s * .72, s * .13, s * .1, '#fff', 'opacity=".22"');
  const rock = (x, y, s, c) => poly([[x - s * .55, y], [x - s * .4, y - s * .4], [x - s * .05, y - s * .62], [x + s * .35, y - s * .42], [x + s * .55, y]], c)
    + poly([[x - s * .05, y - s * .62], [x + s * .35, y - s * .42], [x + s * .55, y], [x + s * .1, y]], '#000', 'opacity=".14"');
  const tuft = (x, y, s, c) => `<path d="M${f(x - s)} ${f(y)}q${f(s * .1)} ${f(-s * .9)} ${f(-s * .3)} ${f(-s * 1.4)}q${f(s)} ${f(s * .5)} ${f(s * 1.1)} ${f(s * 1.2)}q0 ${f(-s * 1.4)} ${f(s * .4)} ${f(-s * 2)}q${f(s * .5)} ${f(s)} ${f(s * .3)} ${f(s * 2)}q${f(s * .4)} ${f(-s)} ${f(s * 1.1)} ${f(-s * 1.3)}q${f(-s * .4)} ${f(s * .7)} ${f(-s * .5)} ${f(s * 1.6)}z" fill="${c}"/>`;
  const flower = (x, y, s, c) => times(5, i => ell(x + Math.cos(i * 1.257) * s * .6, y + Math.sin(i * 1.257) * s * .45, s * .42, s * .32, c)) + ell(x, y, s * .32, s * .26, '#ffd84a');
  const shroom = (x, y, s, c) => rect(x - s * .14, y - s * .5, s * .28, s * .5, '#fdf1e0', `rx="${f(s * .1)}"`)
    + `<path d="M${f(x - s * .5)} ${f(y - s * .42)}a${f(s * .5)} ${f(s * .48)} 0 0 1 ${f(s)} 0z" fill="${c}"/>` + ell(x - s * .15, y - s * .62, s * .09, s * .07, '#fff') + ell(x + s * .18, y - s * .56, s * .07, s * .055, '#fff');
  const crystal = (x, y, s, c) => poly([[x - s * .2, y], [x - s * .26, y - s * .7], [x, y - s], [x + s * .24, y - s * .66], [x + s * .2, y]], c) + poly([[x, y - s], [x + s * .24, y - s * .66], [x + s * .2, y], [x + s * .03, y]], '#fff', 'opacity=".25"');
  const cloud = (x, y, s, o = .85) => `<g fill="#fff" opacity="${o}">${ell(x, y, s, s * .3, '#fff')}${ell(x - s * .3, y - s * .22, s * .36, s * .3, '#fff')}${ell(x + s * .25, y - s * .28, s * .44, s * .38, '#fff')}</g>`;
  const column = (x, y, w, h, c, broken) => rect(x - w * .7, y - w * .3, w * 1.4, w * .3, c) + rect(x - w / 2, y - h, w, h, c)
    + (broken ? poly([[x - w / 2, y - h + 1], [x - w * .2, y - h - w * .5], [x + w * .1, y - h - w * .1], [x + w / 2, y - h + 1]], c) : rect(x - w * .75, y - h - w * .35, w * 1.5, w * .38, c))
    + rect(x + w * .12, y - h, w * .38, h, '#000', 'opacity=".16"');
  const ground = (c, dark) => `<path d="M-10 236Q200 212 410 236V410H-10Z" fill="${c}"/><path d="M-10 330Q200 300 410 330V410H-10Z" fill="${dark}" opacity=".5"/>`;
  const scatter = (r, n, y0, y1, fn) => Array.from({length: n}, () => [10 + r() * 380, y0 + r() * (y1 - y0)]).sort((a, b) => a[1] - b[1]).map(([x, y]) => fn(x, y, .6 + (y - y0) / Math.max(1, y1 - y0))).join('');
  // Trees frame the edges so the middle stays clear for Pokémon
  const edges = (r, n, y0, y1, fn) => Array.from({length: n}, (_, i) => [i % 2 ? 400 - r() * 105 : r() * 105, y0 + (y1 - y0) * i / n]).map(([x, y]) => fn(x, y)).join('');

  // ── areas ────────────────────────────────────────────────────────────────
  // Each returns {sky:[top, bottom], body, light?} — `light` stays bright at night.
  const AREAS = {
    meadow: r => ({sky: ['#5fbdf2', '#d9f3ff'], body: cloud(90, 92, 38) + cloud(300, 66, 50) + cloud(210, 128, 26, .6)
      + hills(r, 218, 46, 4, '#a9dcb0') + hills(r, 226, 30, 5, '#83cc86') + edges(r, 7, 226, 244, (x, y) => tree(x, y, 40 + r() * 26, r() < .5 ? '#4aa65a' : '#5ab868')) + ground('#8bd46b', '#6abf55')
      + scatter(r, 20, 250, 392, (x, y, s) => r() < .5 ? flower(x, y, 5 * s, pick2(r, ['#ff8fa3', '#fff', '#ffc94a', '#b79bff'])) : tuft(x, y, 5 * s, '#5cb04c'))}),
    forest: r => ({sky: ['#8fcfb0', '#e9f7d4'], body: times(13, i => pine(i * 34 - 4, 226, 120 + r() * 50, '#8cc4a0')) + times(11, i => pine(i * 41 - 8, 234, 110 + r() * 45, '#5a9f78'))
      + ground('#6fae58', '#4f9148') + edges(r, 10, 236, 288, (x, y) => pine(x, y, 120 + r() * 60, r() < .5 ? '#2f7a52' : '#3b8a5c'))
      + scatter(r, 15, 262, 392, (x, y, s) => r() < .3 ? shroom(x, y, 13 * s, pick2(r, ['#e4573d', '#d98a3c'])) : tuft(x, y, 6 * s, '#3f8544'))
      + '<path d="M150 0 90 400H190L235 0zM280 0 260 400H330L330 0z" fill="#fffbd0" opacity=".13"/>'}),
    cliffs: r => ({sky: ['#f6a96a', '#ffecc8'], body: cloud(120, 80, 34, .6) + cloud(310, 112, 28, .5)
      + times(6, i => { const x = i * 76 - 20, h = 60 + r() * 70, w = 62 + r() * 20; return poly([[x, 230], [x + 6, 230 - h], [x + w - 6, 230 - h], [x + w, 230]], '#dc9a68') + rect(x + 5, 230 - h * .7, w - 10, 6, '#fff', 'opacity=".2"') + rect(x + 4, 230 - h * .4, w - 8, 5, '#000', 'opacity=".07"'); })
      + times(4, i => { const x = [-40, 52, 292, 350][i], h = [120, 62, 74, 138][i], w = 92; return poly([[x, 246], [x + 10, 246 - h], [x + w - 12, 246 - h * .94], [x + w, 246]], '#b9683f') + poly([[x + w * .6, 246], [x + w * .62, 246 - h * .97], [x + w - 12, 246 - h * .94], [x + w, 246]], '#000', 'opacity=".12"') + rect(x + 8, 246 - h * .66, w - 16, 5, '#fff', 'opacity=".16"'); })
      + ground('#e0b077', '#c98f58') + scatter(r, 12, 256, 392, (x, y, s) => r() < .6 ? rock(x, y, 20 * s, '#a9734b') : tuft(x, y, 5 * s, '#a8a04a'))}),
    shore: r => ({sky: ['#3ea8ec', '#d3f1ff'], body: cloud(80, 88, 44) + cloud(290, 110, 32, .8) + hills(r, 190, 26, 3, '#8fc9c8')
      + rect(-10, 186, 420, 80, '#2f93d6') + times(16, () => { const x = r() * 400, y = 194 + r() * 46; return line(`M${f(x)} ${f(y)}h${f(12 + r() * 22)}`, '#fff', 1.6, 'opacity=".5"'); })
      + poly([[292, 178], [292, 142], [322, 178]], '#fff') + poly([[288, 178], [288, 150], [270, 178]], '#ff6b57') + `<path d="M264 182h64l-9 12h-46z" fill="#7a4a2e"/>`
      + '<path d="M-10 262Q90 232 210 246T410 240V410H-10Z" fill="#fff" opacity=".85"/><path d="M-10 270Q90 240 210 254T410 248V410H-10Z" fill="#f4dfa6"/><path d="M-10 340Q200 312 410 340V410H-10Z" fill="#e3c581" opacity=".6"/>'
      + palm(28, 286, 138) + palm(380, 268, 104) + scatter(r, 10, 280, 392, (x, y, s) => r() < .5 ? ell(x, y, 5 * s, 2.6 * s, '#ff9d8a') : rock(x, y, 11 * s, '#c9ab74'))}),
    works: r => ({sky: ['#7b8fb5', '#d9e2ef'], body: cloud(110, 70, 40, .4) + cloud(280, 96, 46, .4)
      + times(7, i => rect(i * 60 - 6, 150 + r() * 40, 48, 90, '#a7b4cd')) + chimney(70, 236, 118) + chimney(108, 236, 92) + chimney(334, 236, 126)
      + rect(0, 196, 146, 44, '#5b6b8c') + times(6, i => rect(10 + i * 23, 206, 13, 11, '#ffd95a')) + rect(270, 186, 140, 54, '#647598') + times(5, i => rect(282 + i * 25, 198, 14, 12, i % 2 ? '#ffd95a' : '#8fa1c2'))
      + pylon(210, 238, 108) + line('M-10 118Q100 160 210 138T410 130', '#46536f', 1.5) + ground('#9aa6b8', '#7e8ba1')
      + times(9, i => poly([[i * 52 - 30, 252], [i * 52 - 4, 252], [i * 52 - 12, 262], [i * 52 - 38, 262]], '#ffcb33')) + scatter(r, 9, 284, 392, (x, y, s) => rect(x, y, 26 * s, 3 * s, '#6d7990', 'rx="1"')),
      light: times(6, i => rect(10 + i * 23, 206, 13, 11, '#ffe27a')) + times(3, i => rect(282 + i * 50, 198, 14, 12, '#ffe27a'))}),
    ruins: r => ({sky: ['#5c4a94', '#e4a6bd'], body: '<circle cx="292" cy="92" r="34" fill="#ffe9d2" opacity=".9"/>' + peaks(r, 226, 74, 6, '#8d75b5')
      + column(56, 236, 20, 96, '#a193c4') + column(108, 236, 18, 62, '#a193c4', true) + column(300, 236, 18, 84, '#a193c4', true) + column(348, 236, 20, 110, '#a193c4') + rect(330, 116, 80, 12, '#a193c4')
      + ground('#8c7ba6', '#6e5e8c') + column(20, 276, 30, 126, '#6f6096', true) + column(384, 272, 28, 86, '#6f6096', true)
      + scatter(r, 12, 262, 392, (x, y, s) => r() < .55 ? poly([[x, y], [x + 20 * s, y - 2], [x + 25 * s, y + 6 * s], [x + 3, y + 8 * s]], '#a99bc2') : tuft(x, y, 6 * s, '#5d7a6a')),
      light: [[82, 214], [322, 206], [212, 190]].map(([x, y]) => `<g>${ell(x, y, 7, 9, '#9fe9ff', 'opacity=".35"')}${ell(x, y + 1, 3.5, 5, '#e6fbff')}</g>`).join('')}),
    volcano: r => ({sky: ['#6e2430', '#ffae6b'], body: ell(200, 60, 120, 34, '#4d2230', 'opacity=".55"') + ell(270, 44, 90, 26, '#4d2230', 'opacity=".5"') + ell(130, 40, 84, 22, '#4d2230', 'opacity=".45"')
      + poly([[60, 236], [168, 88], [232, 88], [340, 236]], '#7b3f3c') + poly([[212, 88], [232, 88], [340, 236], [250, 236]], '#000', 'opacity=".15"') + '<path d="M168 88h64l-10 14-8-6-6 40-10-34-8 20-6-22z" fill="#ff8a2b"/><path d="M178 88h44l-8 7-10-3-8 8-8-8z" fill="#ffd84a"/>'
      + peaks(r, 240, 62, 7, '#59302f') + ground('#6b4540', '#4d2f2e')
      + '<path d="M-10 296q70-16 108 0t92 4 90-8 130 6v9q-60-10-124 0t-96 4-100-4-100 0z" fill="#ff7a2b"/><path d="M-10 299q70-14 108 0t92 4 90-8 130 6v3q-60-10-124 0t-96 4-100-4-100 0z" fill="#ffd257"/>'
      + scatter(r, 11, 256, 288, (x, y, s) => rock(x, y, 18 * s, '#4c302f')) + scatter(r, 9, 330, 394, (x, y, s) => rock(x, y, 22 * s, '#3d2526')),
      light: '<path d="M178 88h44l-8 7-10-3-8 8-8-8z" fill="#ffe27a"/><path d="M-10 299q70-14 108 0t92 4 90-8 130 6v3q-60-10-124 0t-96 4-100-4-100 0z" fill="#ffd257"/>'}),
    summit: r => ({sky: ['#6fa9de', '#eef8ff'], body: cloud(320, 80, 36, .7) + peaks(r, 226, 150, 4, '#91afd0', '#fff') + peaks(r, 240, 92, 6, '#7293ba', '#f4faff')
      + ground('#f3f9ff', '#d2e2f1') + edges(r, 9, 238, 280, (x, y) => pine(x, y, 74 + r() * 44, '#3f7286', true)) + scatter(r, 11, 268, 392, (x, y, s) => r() < .5 ? rock(x, y, 16 * s, '#a9bfd6') : ell(x, y, 26 * s, 3.5 * s, '#c9dcee'))}),
    glade: r => ({sky: ['#b59cf0', '#ffe3f2'], body: cloud(90, 80, 36, .7) + cloud(300, 104, 42, .6) + hills(r, 220, 44, 4, '#dcb5ea') + hills(r, 230, 26, 5, '#c39ae0')
      + edges(r, 9, 230, 262, (x, y) => tree(x, y, 74 + r() * 34, pick2(r, ['#ff9fcb', '#f7b3dc', '#e58fd0']), '#8a5f78')) + ground('#a5dba0', '#86c98e')
      + scatter(r, 18, 256, 392, (x, y, s) => r() < .4 ? shroom(x, y, 14 * s, pick2(r, ['#9c7bf0', '#ff83b3', '#62c5d8'])) : flower(x, y, 5 * s, pick2(r, ['#fff', '#ffd1e8', '#d9c6ff']))),
      light: times(16, () => { const x = 20 + r() * 360, y = 110 + r() * 200; return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.5 + r() * 2)}" fill="#fff6b8" class="twinkle" style="animation-delay:${f(r() * 3)}s"/>`; })}),
    trench: r => ({sky: ['#0f6fa8', '#0c3f6e'], indoor: true, body: '<path d="M70 0 10 400H130L130 0zM190 0 170 400H280L236 0zM300 0 330 400H400L346 0z" fill="#9fe8ff" opacity=".1"/>'
      + peaks(r, 240, 96, 5, '#0d4a78') + hills(r, 238, 40, 5, '#0f3c62') + ground('#2f6f86', '#235a72')
      + edges(r, 8, 240, 296, (x, y) => coral(x, y, 40 + r() * 34, pick2(r, ['#ff7f8f', '#ffb25c', '#c07be8', '#4fd0b3']))) + scatter(r, 9, 280, 392, (x, y, s) => r() < .5 ? rock(x, y, 18 * s, '#1f4b60') : ell(x, y, 6 * s, 3 * s, '#ffd9a8'))
      + times(18, () => `<circle cx="${f(r() * 400)}" cy="${f(30 + r() * 300)}" r="${f(1.5 + r() * 4)}" fill="none" stroke="#c9f4ff" stroke-width="1.2" opacity=".55"/>`)}),
    road: r => ({sky: ['#7b6bd0', '#ffd6a1'], body: cloud(80, 96, 40, .55) + cloud(320, 78, 46, .5) + peaks(r, 226, 92, 5, '#a58fcf')
      + rect(150, 140, 100, 96, '#f3e6d0') + poly([[138, 142], [200, 100], [262, 142]], '#d6453d') + times(4, i => rect(158 + i * 24, 152, 10, 84, '#cbb99c')) + rect(186, 196, 28, 40, '#6b4a55') + '<circle cx="200" cy="126" r="8" fill="#ffd84a"/>'
      + rect(118, 168, 32, 68, '#dfcfb4') + rect(250, 168, 32, 68, '#dfcfb4') + poly([[114, 170], [134, 148], [154, 170]], '#b53530') + poly([[246, 170], [266, 148], [286, 170]], '#b53530')
      + ground('#9fbf74', '#80a65f') + '<path d="M180 224h40l78 186H102z" fill="#ead9b4"/><path d="M196 224h8l20 186h-48z" fill="#d6453d" opacity=".85"/>'
      + banner(66, 262, 96) + banner(334, 262, 96) + banner(16, 300, 130) + banner(384, 300, 130) + scatter(r, 6, 300, 392, (x, y, s) => x > 90 && x < 310 ? '' : tuft(x, y, 7 * s, '#6d9550'))}),
    rift: r => ({sky: ['#120a33', '#6b3fa8'], indoor: true, body: times(46, () => `<circle cx="${f(r() * 400)}" cy="${f(r() * 230)}" r="${f(.6 + r() * 1.5)}" fill="#fff" opacity="${f(.4 + r() * .6)}"/>`)
      + '<circle cx="96" cy="92" r="38" fill="#ff9ec4"/><path d="M96 54a38 38 0 0 1 0 76 52 52 0 0 0 0-76z" fill="#000" opacity=".2"/><ellipse cx="96" cy="94" rx="64" ry="12" fill="none" stroke="#ffe0b0" stroke-width="4" transform="rotate(-14 96 94)"/><circle cx="318" cy="66" r="16" fill="#7fe0e6"/>'
      + '<path d="M-10 150Q120 96 230 156T410 120v44Q300 190 220 190T-10 196z" fill="#d47bff" opacity=".22"/>' + island(300, 176, 52) + island(180, 204, 30) + island(40, 206, 40)
      + ground('#4a3a86', '#35286a') + edges(r, 9, 240, 300, (x, y) => crystal(x, y, 36 + r() * 46, pick2(r, ['#7fe0e6', '#c79bff', '#ff9ec4']))) + scatter(r, 8, 300, 392, (x, y, s) => crystal(x, y, 13 * s, '#9a86e0'))}),
    center: r => ({sky: ['#ffd7d0', '#fff3ee'], indoor: true, body: ground('#f3e4dd', '#e6d0c7')}),
  };
  const pick2 = (r, a) => a[Math.floor(r() * a.length)];
  const palm = (x, y, s) => line(`M${x} ${y}q${f(s * .1)} ${f(-s * .5)} ${f(s * .02)} ${f(-s)}`, '#9a6a42', f(s * .07))
    + [[-.5, -.02], [-.42, -.28], [.05, -.38], [.48, -.24], [.5, .04]].map(([dx, dy]) => `<path d="M${f(x + s * .02)} ${f(y - s)}q${f(s * dx * .5)} ${f(s * (dy - .16))} ${f(s * dx)} ${f(s * (dy + .16))}q${f(-s * dx * .4)} ${f(-s * .1)} ${f(-s * dx)} ${f(-s * (dy + .16))}z" fill="#3fa35c"/>`).join('');
  const chimney = (x, y, h) => poly([[x - 11, y], [x - 7, y - h], [x + 7, y - h], [x + 11, y]], '#71809f') + rect(x - 8, y - h + 8, 16, 7, '#e2574b') + ell(x + 8, y - h - 12, 13, 8, '#fff', 'opacity=".55"') + ell(x + 26, y - h - 24, 18, 10, '#fff', 'opacity=".4"');
  const pylon = (x, y, h) => line(`M${x - 18} ${y}L${x - 4} ${y - h}h8L${x + 18} ${y}M${x - 15} ${y - h * .22}h30M${x - 24} ${y - h * .72}h48M${x - 18} ${y - h * .88}h36M${x - 14} ${y - h * .25}L${x + 8} ${y - h * .7}M${x + 14} ${y - h * .25}L${x - 8} ${y - h * .7}`, '#46536f', 2.5);
  const coral = (x, y, s, c) => line(`M${f(x)} ${f(y)}v${f(-s)}M${f(x)} ${f(y - s * .3)}q${f(-s * .4)} 0 ${f(-s * .38)} ${f(-s * .5)}M${f(x)} ${f(y - s * .45)}q${f(s * .4)} 0 ${f(s * .36)} ${f(-s * .5)}`, c, f(s * .15));
  const banner = (x, y, h) => rect(x - 2, y - h, 4, h, '#6a5470') + `<path d="M${x - 14} ${y - h + 6}h28v${f(h * .5)}l-14-10-14 10z" fill="#3d62c9"/><circle cx="${x}" cy="${f(y - h * .72)}" r="6" fill="#ffd84a"/>`;
  const island = (x, y, s) => poly([[x - s, y], [x + s, y], [x + s * .35, y + s * .55], [x - s * .1, y + s * .85], [x - s * .5, y + s * .4]], '#3b2c74') + ell(x, y, s, s * .18, '#7fcf9a');

  // Indoor stadium in the opponent's type color
  function arena(color) {
    const r = rng('arena');
    return {sky: ['#18202e', color], indoor: true, body: `<rect width="400" height="240" fill="#0d1420" opacity=".45"/>`
      + times(4, k => `<path d="M-10 ${150 + k * 20}Q200 ${120 + k * 22} 410 ${150 + k * 20}V${172 + k * 20}Q200 ${142 + k * 22} -10 ${172 + k * 20}Z" fill="${k % 2 ? '#253047' : '#2d3a55'}"/>` + times(26, i => { const x = i * 16 + (k % 2) * 8, t = (x - 200) / 210; return ell(x, 156 + k * 20 - (1 - t * t) * 15, 4.5, 5.5, pick2(r, ['#f2b89c', '#c9835f', '#ffd84a', '#e2574b', '#7fb2ff', '#fff']), 'opacity=".75"'); }))
      + [70, 200, 330].map(x => `<path d="M${x - 14} 40h28l60 200h-148z" fill="#fff" opacity=".09"/>` + rect(x - 20, 34, 40, 9, '#eef4ff', 'rx="3"')).join('')
      + `<path d="M-10 236Q200 214 410 236V410H-10Z" fill="#e8dcc6"/><path d="M-10 236Q200 214 410 236V262Q200 238 -10 262Z" fill="${color}"/>`
      + `<g fill="none" stroke="${color}" stroke-width="5" opacity=".75"><ellipse cx="200" cy="318" rx="86" ry="30"/><path d="M-10 318h124M286 318h124"/><ellipse cx="200" cy="318" rx="24" ry="9" fill="#fff"/></g>`};
  }

  // opts: {night, arena: '#color', cls}
  function svg(id, {night = false, arena: color = null, cls = ''} = {}) {
    const n = 'sc' + (++uid), r = rng(id);
    const a = color ? arena(color) : (AREAS[id] || AREAS.meadow)(r);
    const dark = night && !a.indoor;
    const stars = dark ? times(34, () => `<circle cx="${f(r() * 400)}" cy="${f(r() * 170)}" r="${f(.5 + r() * 1.1)}" fill="#fff" opacity="${f(.4 + r() * .6)}"/>`) + '<path d="M62 124a22 22 0 1 0 20 32 18 18 0 0 1-20-32z" fill="#fff3c4"/>' : '';
    return `<svg class="scene ${cls}" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a.sky[0]}"/><stop offset=".58" stop-color="${a.sky[1]}"/></linearGradient></defs>
      <rect width="400" height="400" fill="url(#${n})"/>${a.body}
      ${dark ? `<rect width="400" height="400" fill="#26357e" style="mix-blend-mode:multiply" opacity=".72"/>${stars}` : ''}${a.light || ''}</svg>`;
  }

  // ── weather overlay ──────────────────────────────────────────────────────
  function weather(kind) {
    const n = {rain: 34, snow: 34, sand: 22}[kind];
    if (kind === 'sun') return '<div class="wx wx-sun"></div>';
    if (!n) return '';
    const r = rng('wx' + kind);
    return `<div class="wx wx-${kind}">${times(n, () => `<i style="left:${f(r() * 110 - 5)}%;top:${f(r() * 100)}%;animation-delay:-${f(r() * 4)}s;--z:${f(.6 + r() * .8)}"></i>`)}</div>`;
  }
  return {svg, weather};
})();
