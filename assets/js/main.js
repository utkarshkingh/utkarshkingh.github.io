/* Shared helpers, the guilloche band, seals and the resume. */
window.UK = (() => {
  'use strict';
  const root = document.documentElement;
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const fns = new Set();
  const fire = () => fns.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fire);
  new MutationObserver(fire).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // Layout size, not on-screen size: the demos also draw inside scaled, tilted mini windows
  const fit = c => {
    const rw = c.clientWidth, rh = c.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rw * d)), h = Math.max(1, Math.round(rh * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = c.getContext('2d');
    x.setTransform(d, 0, 0, d, 0, 0);
    return { x, w: rw, h: rh };
  };

  // What is showing: 'projects' (the desk) or the id of the open window or page.
  // desk.js announces changes with a 'viewchange' event.
  let view = 'projects';
  const lives = new Set();
  window.addEventListener('viewchange', e => { view = e.detail; lives.forEach(f => f()); });
  // cb(true) while el can be seen: its window is on the desk with nothing open, or maximised
  const live = (el, cb) => {
    const win = el.closest('.pw');
    const f = () => cb(view === 'projects' || (!!win && view === win.id));
    lives.add(f);
    f();
  };

  // Runs cb(true/false) as el enters or leaves the viewport
  const seen = (el, cb, margin = '120px') => {
    const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin });
    io.observe(el);
    return io;
  };

  // Rosette path for seals and marks: closed curves with integer petal counts
  const rosette = (cx, R, q, K, scale, inner) => {
    const out = [];
    for (let k = 0; k < K; k++) {
      const pts = [];
      for (let i = 0; i <= 360; i++) {
        const t = (i / 360) * Math.PI * 2;
        const v = (q.a * Math.sin(q.p1 * t + k * q.d) + q.b * Math.sin(q.p2 * t - k * q.d * 1.6)) / (q.a + q.b);
        const r = R * scale * (inner ? .7 + .22 * v : .74 + .2 * v);
        pts.push([cx + r * Math.cos(t), cx + r * Math.sin(t)]);
      }
      out.push(pts);
    }
    return out;
  };

  return {
    root, css, fit, seen, live, rosette,
    view: () => view,
    reduced: () => rm.matches,
    onTheme: f => fns.add(f),
    num: new Intl.NumberFormat('en-US'),
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  };
})();

{
  'use strict';
  const { css, fit, seen, onTheme, reduced, clamp, rosette, view } = window.UK;
  const $ = id => document.getElementById(id);

  /* ---------- Local time ---------- */
  const clock = $('clock');
  const tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
  const tick = () => { const d = new Date(); clock.textContent = tf.format(d); clock.dateTime = d.toISOString(); };
  tick();
  setInterval(tick, 15000);
  $('yr').textContent = new Date().getFullYear();

  /* ---------- Microprint edges ---------- */
  const words = { fx: 'REAL-TIME FRAUD DETECTION', tr: 'AGENTIC TRADING BOT', dg: 'DIAGRAM TO CODE' };
  document.querySelectorAll('.plate').forEach(p => {
    const m = p.querySelector('.micro');
    if (m) m.textContent = `${words[p.id] || ''} UTKARSH SINGH GITHUB.COM/UTKARSHKINGH `.repeat(30);
  });

  /* ---------- Copy email ---------- */
  const copy = $('copy'), toast = $('toast');
  let tId = 0;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('theutkarshsingh@gmail.com');
      toast.textContent = 'Copied';
    } catch (e) {
      toast.textContent = 'Select the address above to copy it';
    }
    clearTimeout(tId);
    tId = setTimeout(() => { toast.textContent = ''; }, 2400);
  });

  /* ---------- Pixel cursor with a fading pixel trail ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const sprite = (rows, s = 2) => {
    let r = '';
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '#') r += `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="#1b2230"/>`;
      if (ch === '.') r += `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="#ffffff"/>`;
    }));
    const w = Math.max(...rows.map(x => x.length)) * s, h = rows.length * s;
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${r}</svg>`)}")`;
  };
  const ARROW = ['#', '##', '#.#', '#..#', '#...#', '#....#', '#.....#', '#......#', '#.......#', '#........#', '#.....#####', '#..#..#', '#.# #..#', '##  #..#', '#    #..#', '      ##'];
  const HAND = ['    ##', '   #..#', '   #..#', '   #..#', '   #..###', '   #..#..##', '   #..#..#.#', '## #..#..#..#', '#..#........#', '#...........#', ' #..........#', ' #.........#', '  #........#', '  #.......#', '   #......#', '   ########'];
  if (fine.matches) {
    const root = document.documentElement;
    root.style.setProperty('--cur-arrow', `${sprite(ARROW)} 0 0, default`);
    root.style.setProperty('--cur-hand', `${sprite(HAND)} 8 0, pointer`);
    root.classList.add('pix');
    const tc = document.createElement('canvas');
    tc.className = 'trail';
    tc.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tc);
    const pts = [];
    let traf = 0, tcol = css('--blue');
    onTheme(() => { tcol = css('--blue'); });
    const G = 4, LIFE = 450;
    const draw = now => {
      traf = 0;
      const { x, w, h } = fit(tc);
      x.clearRect(0, 0, w, h);
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      x.fillStyle = tcol;
      for (const p of pts) { x.globalAlpha = (1 - (now - p.t) / LIFE) * .8; x.fillRect(p.x, p.y, G, G); }
      x.globalAlpha = 1;
      if (pts.length) traf = requestAnimationFrame(draw);
    };
    let lx = -1, ly = -1;
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || reduced()) return;
      if (e.target.closest && e.target.closest('#band-box, input, textarea, .dist')) return;
      const x = Math.round(e.clientX / G) * G + 6, y = Math.round(e.clientY / G) * G + 10;
      if (x === lx && y === ly) return;
      lx = x; ly = y;
      pts.push({ x, y, t: performance.now() });
      if (pts.length > 60) pts.shift();
      if (!traf) traf = requestAnimationFrame(draw);
    }, { passive: true });
  }

  /* ---------- Guilloche band ---------- */
  // Each project has its own engraving, like denominations of a note.
  const SIG = {
    base:    { n1: 3, n2: 7,  n3: 2, a1: .58, a2: .42, d1: .105, d2: .205, e: .32 },
    fraud:   { n1: 6, n2: 15, n3: 3, a1: .46, a2: .54, d1: .07,  d2: .29,  e: .22 },
    trading: { n1: 2, n2: 5,  n3: 1, a1: .74, a2: .26, d1: .16,  d2: .11,  e: .42 },
    diagram: { n1: 4, n2: 9,  n3: 4, a1: .5,  a2: .5,  d1: .19,  d2: .19,  e: .16 },
  };
  const canvas = $('band');
  // Switching engraving crossfades from one lattice to the other. (Blending the frequencies instead
  // sweeps every line sideways at a speed that grows with the drift, which read as the wave rushing.)
  let from = SIG.base, to = SIG.base, mix = 1;
  let ph1 = 0, ph2 = 0, ph3 = 0, px = 0, py = 0, tx = 0, ty = 0, drift = 0;
  const lens = { x: 0, y: 0, tx: 0, ty: 0, s: 0, ts: 0 };
  let t0 = 0, last = 0, raf = 0, onScreen = true, colours = null;

  const readColours = () => { colours = { blue: css('--blue'), rose: css('--rose'), k: parseFloat(css('--band-k')) || 1 }; };
  readColours();

  function lattice(x, w, h, s, fade, intro) {
    const K = w < 700 ? 20 : 26;
    const cy = h / 2, amp = h / 2 - 8;
    const step = w > 1100 ? 3 : 2;
    const tau = Math.PI * 2;
    const L = lens.s, sig2 = 2 * 62 * 62, mag = .45 * L;
    // Two families of lines whose phases run in opposite directions weave the lattice.
    for (const dir of [1, -1]) {
      for (let k = 0; k < K; k++) {
        const p = clamp(intro - k * .018 - (dir < 0 ? .12 : 0), 0, 1);
        if (p <= 0) continue;
        const reach = w * (1 - (1 - p) ** 3);
        const kk = dir * k;
        x.globalAlpha = fade * Math.min(1, colours.k * (dir > 0 ? 1 : .55) * (.36 + .3 * ((k % 3) / 2)));
        x.beginPath();
        for (let X = 0; X <= reach + step; X += step) {
          const u = (X / w) * tau + drift;
          const env = 1 - s.e + s.e * Math.cos(s.n3 * u + ph3 + kk * .05);
          let y = cy + amp * (1 + py * .1) * env *
            (s.a1 * Math.sin(s.n1 * u + ph1 + px * .5 + kk * s.d1) + s.a2 * Math.sin(s.n2 * u - ph2 + kk * s.d2)) / (s.a1 + s.a2);
          let xx = X;
          if (L > .01) {
            // A loupe: lines swell away from the cursor, as under a magnifier
            const dx = X - lens.x, dy = y - lens.y, f = Math.exp(-(dx * dx + dy * dy) / sig2);
            xx = X + dx * mag * f;
            y += dy * mag * f;
          }
          X ? x.lineTo(xx, y) : x.moveTo(xx, y);
        }
        x.stroke();
      }
    }
  }

  function draw(now) {
    const { x, w, h } = fit(canvas);
    if (w < 2) return;
    x.clearRect(0, 0, w, h);
    const grad = x.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, colours.blue);
    grad.addColorStop(.36, colours.blue);
    grad.addColorStop(.5, colours.rose);
    grad.addColorStop(.64, colours.blue);
    grad.addColorStop(1, colours.blue);
    x.strokeStyle = grad;
    x.lineWidth = w < 700 ? .6 : .7;
    const intro = reduced() ? 1 : (now - t0) / 1600;
    const m = mix * mix * (3 - 2 * mix);
    if (m < 1) lattice(x, w, h, from, 1 - m, intro);
    if (m > 0) lattice(x, w, h, to, m, intro);
    x.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, now - (last || now)) / 1000;
    last = now;
    let moving = false;
    if (mix < 1) { mix = Math.min(1, mix + dt / 1.2); moving = true; }
    // Everything that follows the pointer eases in slowly, so the engraving drifts rather than jumps
    const e = Math.min(1, dt * 2.4);
    px += (tx - px) * Math.min(1, dt * .7);
    py += (ty - py) * Math.min(1, dt * .7);
    if (Math.abs(tx - px) + Math.abs(ty - py) > .002) moving = true;
    lens.x += (lens.tx - lens.x) * e; lens.y += (lens.ty - lens.y) * e;
    lens.s += (lens.ts - lens.s) * Math.min(1, dt * 2);
    if (Math.abs(lens.ts - lens.s) > .005 || Math.abs(lens.tx - lens.x) > .5) moving = true;
    // The whole engraving travels right to left at a steady pace, and slowly re-weaves itself.
    // Every frequency is a whole number, so the drift can wrap at a full turn without a seam.
    if (!reduced()) {
      const w = canvas.clientWidth || 1200;
      drift = (drift + dt * (46 / w) * Math.PI * 2) % (Math.PI * 2);
      ph1 += dt * .05; ph2 -= dt * .035; ph3 += dt * .02;
    }
    draw(now);
    if (onScreen && view() === 'projects' && !document.hidden && (!reduced() || moving)) raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

  seen(canvas, v => { onScreen = v; if (v) start(); }, '0px');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  window.addEventListener('resize', () => { if (!raf) draw(performance.now()); });
  window.addEventListener('viewchange', e => { if (e.detail === 'projects') start(); });
  onTheme(() => { readColours(); if (!raf) draw(performance.now()); });

  const hero = $('desk');
  hero.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    tx = clamp((e.clientX - r.left) / r.width - .5, -.5, .5);
    ty = clamp((e.clientY - r.top) / r.height - .5, -.5, .5);
    const inBand = e.clientY >= r.top && e.clientY <= r.bottom;
    if (inBand && e.pointerType === 'mouse') {
      lens.tx = e.clientX - r.left; lens.ty = e.clientY - r.top; lens.ts = 1;
      if (lens.s < .02) { lens.x = lens.tx; lens.y = lens.ty; }
    } else lens.ts = 0;
    start();
  });
  hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; lens.ts = 0; start(); });

  // The band re-engraves itself for the project under the pointer (desk.js calls this)
  window.UK.sig = name => {
    const next = SIG[name] || SIG.base;
    if (next === to) return;
    if (mix >= .5) from = to;
    to = next;
    mix = 0;
    start();
  };

  t0 = performance.now();
  start();

  /* ---------- Rosette seals on the project headers ---------- */
  const ROSE = {
    fraud:   { p1: 9, p2: 18, a: .55, b: .45, d: .2,  K: 16 },
    trading: { p1: 5, p2: 15, a: .7,  b: .3,  d: .26, K: 14 },
    diagram: { p1: 8, p2: 8,  a: .5,  b: .5,  d: .34, K: 12 },
    contact: { p1: 11, p2: 22, a: .55, b: .45, d: .14, K: 22 },
  };
  const seals = [...document.querySelectorAll('.seal')];
  function drawSeal(c) {
    const { x, w } = fit(c);
    if (w < 2) return;
    const q = ROSE[c.dataset.sig];
    const blue = css('--blue'), rose = css('--rose');
    x.clearRect(0, 0, w, w);
    const cx = w / 2, R = w / 2 - 1.5;
    x.lineWidth = .6;
    const ring = (scale, K, inner) => rosette(cx, R, q, K, scale, inner).forEach((pts, k) => {
      x.strokeStyle = k === Math.floor(K / 2) || k === K - 1 ? rose : blue;
      x.globalAlpha = .75;
      x.beginPath();
      pts.forEach(([X, Y], i) => (i ? x.lineTo(X, Y) : x.moveTo(X, Y)));
      x.stroke();
    });
    ring(1, q.K, false);
    ring(.46, Math.round(q.K * .6), true);
    x.globalAlpha = 1;
    x.strokeStyle = blue;
    x.beginPath(); x.arc(cx, cx, R, 0, Math.PI * 2); x.stroke();
  }
  const sealsAll = () => seals.forEach(drawSeal);
  sealsAll();
  onTheme(sealsAll);
  window.addEventListener('resize', sealsAll);
  window.addEventListener('viewchange', () => requestAnimationFrame(sealsAll));
  // The contact seal turns gently with the cursor
  const big = document.querySelector('.big-seal');
  if (big && fine.matches) {
    document.addEventListener('pointermove', e => {
      if (view() !== 'contact' || reduced()) return;
      const r = big.getBoundingClientRect();
      const a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
      big.style.transform = `rotate(${(a * 180) / Math.PI / 3}deg)`;
    }, { passive: true });
  }
  if (document.fonts) document.fonts.ready.then(() => { if (!raf) draw(performance.now()); });

  /* ---------- Resume: logos or seals, and durations ---------- */
  // Each entry shows its organisation's logo when the file named in data-logo exists
  // (assets/logos/<name>.png). Until then it shows a seal engraved with the initials.
  const MARKS = [
    { p1: 7, p2: 14, a: .6, b: .4, d: .22 }, { p1: 6, p2: 12, a: .5, b: .5, d: .3 },
    { p1: 9, p2: 9, a: .55, b: .45, d: .26 }, { p1: 5, p2: 10, a: .65, b: .35, d: .2 },
    { p1: 8, p2: 16, a: .5, b: .5, d: .24 }, { p1: 6, p2: 18, a: .6, b: .4, d: .18 },
  ];
  const NS = 'http://www.w3.org/2000/svg';
  const seal = m => {
    const q = MARKS[+m.dataset.sig % MARKS.length], S = 52, cx = S / 2, R = S / 2 - 1;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${S} ${S}`);
    svg.setAttribute('aria-hidden', 'true');
    const d = rosette(cx, R, q, 9, 1, false).map(pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z').join('');
    const mono = m.dataset.mono;
    svg.innerHTML =
      `<circle cx="${cx}" cy="${cx}" r="${R}" fill="var(--paper)" stroke="var(--blue)" stroke-width=".8"/>` +
      `<path d="${d}" fill="none" stroke="var(--blue)" stroke-width=".45" opacity=".75"/>` +
      `<circle cx="${cx}" cy="${cx}" r="${R * .56}" fill="var(--paper)" stroke="var(--blue)" stroke-width=".6"/>` +
      `<text x="${cx}" y="${cx}" text-anchor="middle" dominant-baseline="central" fill="var(--ink)" ` +
      `style="font: 650 ${mono.length > 2 ? 9.5 : 12}px var(--sans); font-stretch: 112%; letter-spacing: .02em"></text>`;
    svg.querySelector('text').textContent = mono;
    m.replaceChildren(svg);
  };
  const marks = [...document.querySelectorAll('.cv-mark')];
  marks.forEach(seal);
  let logosAsked = false;
  const loadLogos = () => {
    if (logosAsked) return;
    logosAsked = true;
    marks.forEach(m => {
      if (!m.dataset.logo) return;
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.onload = () => { m.replaceChildren(img); m.classList.add('logo'); };
      img.src = m.dataset.logo;
    });
  };
  if (view() === 'resume') loadLogos();
  window.addEventListener('viewchange', e => { if (e.detail === 'resume') loadLogos(); });

  const months = s => {
    if (s === 'now') { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); }
    const [y, mo] = s.split('-').map(Number);
    return y * 12 + mo - 1;
  };
  document.querySelectorAll('.cv-row').forEach(r => {
    const n = months(r.dataset.to) - months(r.dataset.from) + 1, y = Math.floor(n / 12), m = n % 12;
    const parts = [];
    if (y) parts.push(`${y} yr${y > 1 ? 's' : ''}`);
    if (m) parts.push(`${m} mo${m > 1 ? 's' : ''}`);
    const el = r.querySelector('.cv-dur');
    if (el) el.textContent = parts.join(' ');
  });
}
