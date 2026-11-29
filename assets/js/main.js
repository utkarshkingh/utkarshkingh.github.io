/* Shared helpers, navigation, the guilloche band and project seals. */
window.UK = (() => {
  'use strict';
  const root = document.documentElement;
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const fns = new Set();
  const fire = () => fns.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', fire);
  new MutationObserver(fire).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  const fit = c => {
    const r = c.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = c.getContext('2d');
    x.setTransform(d, 0, 0, d, 0, 0);
    return { x, w: r.width, h: r.height };
  };

  // Runs cb(true/false) as el enters or leaves the viewport
  const seen = (el, cb, margin = '120px') => {
    const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin });
    io.observe(el);
    return io;
  };

  return {
    root, css, fit, seen,
    reduced: () => rm.matches,
    onTheme: f => fns.add(f),
    rng: window.TA ? window.TA.rng : null,
    num: new Intl.NumberFormat('en-US'),
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
  };
})();

{
  'use strict';
  const { css, fit, seen, onTheme, reduced, clamp } = window.UK;

  /* ---------- Navigation state ---------- */
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const links = [...nav.querySelectorAll('nav a')];
  const map = { fraud: '#work', trading: '#work', diagram: '#work', more: '#more', contact: '#contact' };
  const navIO = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      const href = map[e.target.id];
      links.forEach(a => (a.getAttribute('href') === href ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(map).forEach(id => { const el = document.getElementById(id); if (el) navIO.observe(el); });

  /* ---------- Local time ---------- */
  const clock = document.getElementById('clock');
  const tf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' });
  const tick = () => { const d = new Date(); clock.textContent = tf.format(d); clock.dateTime = d.toISOString(); };
  tick();
  setInterval(tick, 15000);
  document.getElementById('yr').textContent = new Date().getFullYear();

  /* ---------- Microprint edges ---------- */
  const words = { fx: 'REAL-TIME FRAUD DETECTION', tr: 'AGENTIC TRADING ANALYST', dg: 'DIAGRAM TO CODE' };
  document.querySelectorAll('.plate').forEach(p => {
    const m = p.querySelector('.micro');
    if (m) m.textContent = `${words[p.id] || ''} UTKARSH SINGH GITHUB.COM/UTKARSHKINGH `.repeat(30);
  });

  /* ---------- Copy email ---------- */
  const copy = document.getElementById('copy'), toast = document.getElementById('toast');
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

  /* ---------- Guilloche band ---------- */
  // Each project has its own engraving, like denominations of a note.
  const SIG = {
    base:    { n1: 3, n2: 7,  n3: 2, a1: .58, a2: .42, d1: .105, d2: .205, e: .32 },
    fraud:   { n1: 6, n2: 15, n3: 3, a1: .46, a2: .54, d1: .07,  d2: .29,  e: .22 },
    trading: { n1: 2, n2: 5,  n3: 1, a1: .74, a2: .26, d1: .16,  d2: .11,  e: .42 },
    diagram: { n1: 4, n2: 9,  n3: 4, a1: .5,  a2: .5,  d1: .19,  d2: .19,  e: .16 },
  };
  const KEYS = Object.keys(SIG.base);
  const canvas = document.getElementById('band');
  const cur = { ...SIG.base };
  let target = SIG.base;
  let ph1 = 0, ph2 = 0, ph3 = 0, px = 0, py = 0, tx = 0, ty = 0;
  let t0 = 0, last = 0, raf = 0, onScreen = true, colours = null;

  const readColours = () => { colours = { blue: css('--blue'), rose: css('--rose'), k: parseFloat(css('--band-k')) || 1 }; };
  readColours();

  function draw(now) {
    const { x, w, h } = fit(canvas);
    x.clearRect(0, 0, w, h);
    const grad = x.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, colours.blue);
    grad.addColorStop(.36, colours.blue);
    grad.addColorStop(.5, colours.rose);
    grad.addColorStop(.64, colours.blue);
    grad.addColorStop(1, colours.blue);
    x.strokeStyle = grad;
    x.lineWidth = w < 700 ? .6 : .7;
    const K = w < 700 ? 20 : 26;
    const cy = h / 2, amp = h / 2 - 8;
    const step = w > 1600 ? 3 : 2;
    const tau = Math.PI * 2;
    const intro = reduced() ? 1 : (now - t0) / 1600;
    const s = cur;
    // Two families of lines whose phases run in opposite directions weave the lattice.
    for (const dir of [1, -1]) {
      for (let k = 0; k < K; k++) {
        const p = clamp(intro - k * .018 - (dir < 0 ? .12 : 0), 0, 1);
        if (p <= 0) continue;
        const reach = w * (1 - (1 - p) ** 3);
        const kk = dir * k;
        x.globalAlpha = Math.min(1, colours.k * (dir > 0 ? 1 : .55) * (.36 + .3 * ((k % 3) / 2)));
        x.beginPath();
        for (let X = 0; X <= reach + step; X += step) {
          const u = (X / w) * tau;
          const env = 1 - s.e + s.e * Math.cos(s.n3 * u + ph3 + kk * .05);
          const y = cy + amp * (1 + py * .1) * env *
            (s.a1 * Math.sin(s.n1 * u + ph1 + px * .9 + kk * s.d1) + s.a2 * Math.sin(s.n2 * u - ph2 + kk * s.d2)) / (s.a1 + s.a2);
          X ? x.lineTo(X, y) : x.moveTo(X, y);
        }
        x.stroke();
      }
    }
    x.globalAlpha = 1;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, now - (last || now)) / 1000;
    last = now;
    let moving = false;
    for (const k of KEYS) {
      const d = target[k] - cur[k];
      if (Math.abs(d) > 1e-4) { cur[k] += d * Math.min(1, dt * 3.2); moving = true; } else cur[k] = target[k];
    }
    px += (tx - px) * Math.min(1, dt * 2.5);
    py += (ty - py) * Math.min(1, dt * 2.5);
    if (!reduced()) { ph1 += dt * .16; ph2 += dt * .11; ph3 += dt * .05; }
    draw(now);
    if (onScreen && !document.hidden && (!reduced() || moving)) raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };

  seen(canvas, v => { onScreen = v; if (v) start(); }, '0px');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  window.addEventListener('resize', () => { if (!raf) draw(performance.now()); });
  onTheme(() => { readColours(); if (!raf) draw(performance.now()); });

  const hero = document.querySelector('.hero');
  hero.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    tx = clamp((e.clientX - r.left) / r.width - .5, -.5, .5);
    ty = clamp((e.clientY - r.top) / r.height - .5, -.5, .5);
    start();
  });
  hero.addEventListener('pointerleave', () => { tx = 0; ty = 0; start(); });

  const tocLinks = document.querySelectorAll('.toc a');
  const setSig = name => {
    target = SIG[name] || SIG.base;
    tocLinks.forEach(a => a.classList.toggle('on', a.dataset.sig === name));
    start();
  };
  tocLinks.forEach(a => {
    a.addEventListener('pointerenter', () => setSig(a.dataset.sig));
    a.addEventListener('focus', () => setSig(a.dataset.sig));
    a.addEventListener('pointerleave', () => setSig('base'));
    a.addEventListener('blur', () => setSig('base'));
  });

  t0 = performance.now();
  start();

  /* ---------- Rosette seals ---------- */
  const ROSE = {
    fraud:   { p1: 9, p2: 18, a: .55, b: .45, d: .2,  K: 16 },
    trading: { p1: 5, p2: 15, a: .7,  b: .3,  d: .26, K: 14 },
    diagram: { p1: 8, p2: 8,  a: .5,  b: .5,  d: .34, K: 12 },
  };
  const seals = [...document.querySelectorAll('.seal')];
  function drawSeal(c) {
    const { x, w } = fit(c);
    const q = ROSE[c.dataset.sig];
    const blue = css('--blue'), rose = css('--rose');
    x.clearRect(0, 0, w, w);
    const cx = w / 2, R = w / 2 - 1.5;
    x.lineWidth = .6;
    const ring = (scale, K, inner) => {
      for (let k = 0; k < K; k++) {
        x.strokeStyle = k === Math.floor(K / 2) || k === K - 1 ? rose : blue;
        x.globalAlpha = .75;
        x.beginPath();
        for (let i = 0; i <= 720; i++) {
          const t = (i / 720) * Math.PI * 2;
          const v = (q.a * Math.sin(q.p1 * t + k * q.d) + q.b * Math.sin(q.p2 * t - k * q.d * 1.6)) / (q.a + q.b);
          const r = R * scale * (inner ? .7 + .22 * v : .74 + .2 * v);
          const X = cx + r * Math.cos(t), Y = cx + r * Math.sin(t);
          i ? x.lineTo(X, Y) : x.moveTo(X, Y);
        }
        x.stroke();
      }
    };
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
  if (document.fonts) document.fonts.ready.then(() => { if (!raf) draw(performance.now()); });
}
