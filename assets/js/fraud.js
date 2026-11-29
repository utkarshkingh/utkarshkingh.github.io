/* Fraud detection demo: a simulated transaction stream scored against a live threshold.
   Fraud patterns and their mix follow producer/main.py in the repo; the inference
   threshold of 0.60 comes from inference/main.py. Scores are synthetic. */
{
  'use strict';
  const { css, fit, seen, onTheme, reduced, clamp, num } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('fx');
  if (plate && window.TA) {
    const R = window.TA.rng(1344);
    const gs = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(2 * Math.PI * R());
    const pick = a => a[Math.floor(R() * a.length)];

    const MERCH = ['Nordlicht Café', 'Kaufhalle Mitte', 'Orbit Books', 'Velo Werk', 'Atlas Fuel', 'Sora Sushi', 'Pixel Market',
      'Linden Pharmacy', 'Hafen Hardware', 'Mira Studio', 'Metro Tickets', 'Cloud Nine Games', 'Fjord Outdoor', 'Basil and Co'];
    const RISKY = ['QuickCash', 'GlobalDigital', 'FastMoneyX'];
    const PAT = { ato: 'Account takeover', card: 'Card testing', coll: 'Merchant collusion', geo: 'Geo anomaly' };
    const MEAN = { ato: .86, coll: .78, card: .66, geo: .5 };
    const FRAUD_RATE = .08, WINDOW = 4000, ROWS = matchMedia('(max-width: 600px)').matches ? 8 : 11;

    function make(time) {
      let p = null, amt, m, s;
      if (R() < FRAUD_RATE) {
        const q = R();
        p = q < .4 ? 'ato' : q < .7 ? 'card' : q < .9 ? 'coll' : 'geo';
        if (p === 'ato') { amt = 500 + R() * 4500; m = pick(RISKY); }
        else if (p === 'card') { amt = .01 + R() * 1.99; m = pick(MERCH); }
        else if (p === 'coll') { amt = 300 + R() * 1200; m = pick(RISKY); }
        else { amt = 40 + R() * 900; m = pick(MERCH); }
        s = MEAN[p] + gs() * .12;
      } else {
        amt = Math.min(9999, Math.exp(3.3 + gs() * 1.05));
        m = R() < .025 ? pick(RISKY) : pick(MERCH);
        const odd = RISKY.includes(m) || amt > 1800 || R() < .02;
        s = odd ? .44 + gs() * .14 : .06 + Math.abs(gs()) * .085;
      }
      return { time, amt, m, p, s: clamp(s, .005, .995) };
    }

    const all = [];
    const now0 = Date.now();
    for (let i = WINDOW; i > 0; i--) all.push(make(now0 - i * 480));
    let thr = .6;

    const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const feed = $('fx-feed'), nEl = $('fx-n'), aEl = $('fx-a');
    const pEl = $('fx-p'), rEl = $('fx-r'), kEl = $('fx-k'), pats = $('fx-pats');
    const range = $('fx-thr'), out = $('fx-thr-o'), dist = $('fx-dist');
    let alerts = all.reduce((n, t) => n + (t.s >= thr), 0);

    pats.innerHTML = Object.keys(PAT).map(k =>
      `<li data-k="${k}"><span>${PAT[k]}</span><span class="bar"><i style="--w:0%"></i></span><span class="v">0%</span></li>`).join('');

    function result(t) {
      const f = t.s >= thr;
      if (t.p && f) return ['caught', 'Caught', PAT[t.p]];
      if (t.p) return ['missed', 'Missed', PAT[t.p]];
      if (f) return ['false', 'False alarm', ''];
      return ['clear', 'Clear', ''];
    }
    function row(t, fresh) {
      const [cls, label, sub] = result(t);
      const tr = document.createElement('tr');
      tr.className = (t.s >= thr ? 'flag' : '') + (fresh ? ' new' : '');
      tr.innerHTML =
        `<td class="t-time">${clock.format(t.time)}</td>` +
        `<td>${t.m}</td>` +
        `<td class="r">${money.format(t.amt)}</td>` +
        `<td><span class="sc"><i style="--w:${(t.s * 100).toFixed(0)}%"></i>${t.s.toFixed(2)}</span></td>` +
        `<td><span class="res ${cls}">${label}${sub ? `<small>${sub}</small>` : ''}</span></td>`;
      return tr;
    }
    function renderFeed() {
      feed.replaceChildren(...all.slice(-ROWS).reverse().map(t => row(t, false)));
    }
    function pushRow(t) {
      const tr = row(t, !reduced());
      feed.prepend(tr);
      if (tr.classList.contains('new')) requestAnimationFrame(() => requestAnimationFrame(() => tr.classList.remove('new')));
      while (feed.children.length > ROWS) feed.lastElementChild.remove();
    }

    function stats() {
      const w = all.slice(-WINDOW);
      let tp = 0, fp = 0, fn = 0;
      const per = { ato: [0, 0], card: [0, 0], coll: [0, 0], geo: [0, 0] };
      for (const t of w) {
        const f = t.s >= thr;
        if (t.p) { per[t.p][1]++; if (f) { tp++; per[t.p][0]++; } else fn++; } else if (f) fp++;
      }
      pEl.textContent = tp + fp ? `${Math.round((tp / (tp + fp)) * 100)}%` : 'n/a';
      rEl.textContent = tp + fn ? `${Math.round((tp / (tp + fn)) * 100)}%` : 'n/a';
      kEl.textContent = Math.round(((tp + fp) / w.length) * 1000);
      for (const li of pats.children) {
        const [c, n] = per[li.dataset.k];
        const v = n ? Math.round((c / n) * 100) : 0;
        li.querySelector('i').style.setProperty('--w', `${v}%`);
        li.querySelector('.v').textContent = `${v}%`;
      }
      nEl.textContent = num.format(all.length);
      aEl.textContent = num.format(alerts);
      drawDist(w);
    }

    const BINS = 50;
    function drawDist(w = all.slice(-WINDOW)) {
      const { x, w: W, h: H } = fit(dist);
      const ink3 = css('--ink-3'), rose = css('--rose'), blue = css('--blue'), line = css('--line');
      const a = new Array(BINS).fill(0), b = new Array(BINS).fill(0);
      for (const t of w) (t.p ? b : a)[Math.min(BINS - 1, Math.floor(t.s * BINS))]++;
      const ma = Math.max(...a) || 1, mb = Math.max(...b) || 1;
      const base = H - 20, top = 10, bw = W / BINS;
      x.clearRect(0, 0, W, H);
      x.fillStyle = css('--blue-soft');
      x.fillRect(thr * W, top - 6, W - thr * W, base - top + 6);
      for (let i = 0; i < BINS; i++) {
        const ha = (a[i] / ma) * (base - top), hb = (b[i] / mb) * (base - top);
        x.globalAlpha = .42; x.fillStyle = ink3;
        x.fillRect(i * bw + .5, base - ha, bw - 1, ha);
        x.globalAlpha = .78; x.fillStyle = rose;
        x.fillRect(i * bw + bw * .22, base - hb, bw * .56, hb);
      }
      x.globalAlpha = 1;
      x.fillStyle = line; x.fillRect(0, base, W, 1);
      x.fillStyle = ink3; x.font = '12px Archivo, system-ui, sans-serif'; x.textBaseline = 'top';
      x.textAlign = 'left'; x.fillText('0', 0, base + 5);
      x.textAlign = 'center'; x.fillText('0.5', W / 2, base + 5);
      x.textAlign = 'right'; x.fillText('1', W, base + 5);
      const tx = Math.round(thr * W) + .5;
      x.strokeStyle = blue; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(tx, top - 6); x.lineTo(tx, base); x.stroke();
      x.fillStyle = blue; x.beginPath(); x.arc(tx, top - 2, 4, 0, Math.PI * 2); x.fill();
    }

    function setThr(v) {
      thr = Math.round(clamp(v, .05, .95) * 100) / 100;
      range.value = thr;
      out.textContent = thr.toFixed(2);
      range.style.setProperty('--p', `${((thr - .05) / .9) * 100}%`);
      alerts = all.reduce((n, t) => n + (t.s >= thr), 0);
      [...feed.children].forEach((tr, i) => {
        const t = all[all.length - 1 - i];
        if (t) tr.replaceWith(row(t, false));
      });
      stats();
    }
    range.addEventListener('input', () => setThr(+range.value));

    let drag = false;
    const fromX = e => { const r = dist.getBoundingClientRect(); setThr((e.clientX - r.left) / r.width); };
    dist.addEventListener('pointerdown', e => { drag = true; dist.setPointerCapture(e.pointerId); fromX(e); });
    dist.addEventListener('pointermove', e => { if (drag) fromX(e); });
    const end = () => { drag = false; };
    dist.addEventListener('pointerup', end);
    dist.addEventListener('pointercancel', end);

    /* Packets travelling through the pipeline */
    const pipe = $('fx-pipe');
    const nodes = [...pipe.querySelectorAll('.node[data-n]')].filter(n => !n.classList.contains('sub'));
    function packet(t) {
      if (reduced()) return 0;
      const pr = pipe.getBoundingClientRect();
      const cx = n => { const r = n.getBoundingClientRect(); return r.left - pr.left + r.width / 2 - 4.5; };
      const [a, , c, d] = nodes.map(cx);
      const el = document.createElement('span');
      el.className = 'pk';
      pipe.appendChild(el);
      const blue = css('--blue'), rose = css('--rose');
      const flagged = t.s >= thr;
      const k = flagged
        ? [{ transform: `translateX(${a}px)`, backgroundColor: blue }, { transform: `translateX(${c}px)`, backgroundColor: blue, offset: .62 },
           { transform: `translateX(${c}px)`, backgroundColor: rose, offset: .66 }, { transform: `translateX(${d}px)`, backgroundColor: rose }]
        : [{ transform: `translateX(${a}px)`, opacity: 1 }, { transform: `translateX(${c}px)`, opacity: 1, offset: .9 }, { transform: `translateX(${c}px)`, opacity: 0 }];
      const anim = el.animate(k, { duration: flagged ? 1500 : 1150, easing: 'cubic-bezier(.45,.05,.4,1)' });
      anim.onfinish = () => el.remove();
      return flagged ? 930 : 1030;
    }

    /* Stream loop */
    let running = !reduced(), started = running, visible = false, timer = 0;
    const btn = $('fx-play'), status = $('fx-status');
    const label = () => {
      btn.textContent = running ? 'Pause stream' : started ? 'Resume stream' : 'Start stream';
      btn.setAttribute('aria-pressed', String(!running));
      status.classList.toggle('live', running);
    };
    function step() {
      timer = 0;
      if (!running || !visible || document.hidden) return;
      const t = make(Date.now());
      const delay = packet(t);
      setTimeout(() => {
        all.push(t);
        if (all.length > 40000) all.splice(0, all.length - 40000);
        if (t.s >= thr) alerts++;
        pushRow(t);
        stats();
      }, delay);
      timer = setTimeout(step, 520);
    }
    const kick = () => { if (!timer && running && visible) timer = setTimeout(step, 200); };
    btn.addEventListener('click', () => { running = !running; started = true; label(); kick(); });
    seen(plate, v => { visible = v; kick(); }, '0px');
    document.addEventListener('visibilitychange', kick);
    label();

    renderFeed();
    setThr(.6);
    const ro = new ResizeObserver(() => drawDist());
    ro.observe(dist);
    onTheme(() => drawDist());
  }
}
