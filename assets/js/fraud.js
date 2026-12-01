/* Fraud detection demo. A simulated card network at about a million payments a second
   flows through the pipeline drawn from the repo's architecture; a sample of it is scored
   so the alert threshold, catch rate and alerts are computed live. Fraud patterns and mix
   follow producer/main.py; 0.60 is the threshold in inference/main.py. Scores are synthetic. */
{
  'use strict';
  const { css, fit, live: whenLive, onTheme, reduced, clamp } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('fx');
  if (plate && window.TA) {
    const R = window.TA.rng(1344);
    const gs = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(2 * Math.PI * R());
    const pick = a => a[Math.floor(R() * a.length)];

    const MERCH = ['Nordlicht Café', 'Kaufhalle Mitte', 'Orbit Books', 'Velo Werk', 'Atlas Fuel', 'Sora Sushi', 'Pixel Market',
      'Linden Pharmacy', 'Hafen Hardware', 'Mira Studio', 'Metro Tickets', 'Cloud Nine Games', 'Fjord Outdoor', 'Basil and Co'];
    const RISKY = ['QuickCash', 'GlobalDigital', 'FastMoneyX'];
    const PAT = { ato: 'Account takeover', card: 'Card testing', coll: 'Merchant collusion', geo: 'Unusual location' };
    const MEAN = { ato: .86, coll: .78, card: .66, geo: .5 };
    const FRAUD_RATE = .015, WINDOW = 20000, SHOW = matchMedia('(max-width: 600px)').matches ? 4 : 6;

    function make() {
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
        s = odd ? .4 + gs() * .14 : .06 + Math.abs(gs()) * .085;
      }
      return { amt, m, p, s: clamp(s, .005, .995) };
    }

    const sample = [];
    for (let i = 0; i < WINDOW; i++) sample.push(make());
    let thr = .6, flaggedShare = 0;

    const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
    const compact1 = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
    const list = $('fx-alerts'), rateEl = $('fx-rate'), flagEl = $('fx-flag');
    const pEl = $('fx-p'), rEl = $('fx-r'), range = $('fx-thr'), out = $('fx-thr-o'), dist = $('fx-dist');
    // The minimised window shows the same live numbers, the newest alert and a small pipeline,
    // all drawn at full size so they stay sharp
    const mini = plate.closest('.pw') && plate.closest('.pw').querySelector('.fx-mini');
    const mq = sel => mini && mini.querySelector(sel);
    const mRate = mq('[data-fx=rate]'), mFlag = mq('[data-fx=flag]'), mAlert = mq('.mi-alert'), mcv = mq('canvas');

    /* Latest alerts */
    const alerts = [];
    const row = (t, fresh) => {
      const li = document.createElement('li');
      if (fresh) li.className = 'new';
      li.innerHTML = `<span class="m"></span><span class="a"></span><span class="chip ${t.p ? 'fraud' : 'fa'}"></span><span class="s"></span>`;
      li.querySelector('.m').textContent = t.m;
      li.querySelector('.a').textContent = money.format(t.amt);
      li.querySelector('.chip').textContent = t.p ? PAT[t.p] : 'False alarm';
      li.querySelector('.s').textContent = t.s.toFixed(2);
      li.title = `Fraud score ${t.s.toFixed(2)}`;
      return li;
    };
    const miniAlert = (t, fresh) => {
      if (!mAlert || !t) return;
      const chip = document.createElement('span'), m = document.createElement('span'), a = document.createElement('span');
      chip.className = `chip ${t.p ? 'fraud' : 'fa'}`;
      chip.textContent = t.p ? PAT[t.p] : 'False alarm';
      m.className = 'm'; m.textContent = t.m;
      a.className = 'a'; a.textContent = money.format(t.amt);
      mAlert.replaceChildren(chip, m, a);
      if (fresh && !reduced()) { mAlert.classList.remove('new'); void mAlert.offsetWidth; mAlert.classList.add('new'); }
    };
    function seedAlerts() {
      alerts.length = 0;
      for (let i = sample.length - 1; i >= 0 && alerts.length < SHOW; i--) if (sample[i].s >= thr) alerts.push(sample[i]);
      list.replaceChildren(...alerts.map(t => row(t, false)));
      miniAlert(alerts[0], false);
    }
    function pushAlert(t) {
      alerts.unshift(t);
      if (alerts.length > SHOW) alerts.pop();
      const li = row(t, !reduced());
      list.prepend(li);
      while (list.children.length > SHOW) list.lastElementChild.remove();
      if (li.classList.contains('new')) requestAnimationFrame(() => requestAnimationFrame(() => li.classList.remove('new')));
      miniAlert(t, true);
    }

    /* Catch rate and alert quality over the scored sample */
    function stats() {
      let tp = 0, fp = 0, fn = 0;
      for (const t of sample) {
        const f = t.s >= thr;
        if (t.p) { if (f) tp++; else fn++; } else if (f) fp++;
      }
      rEl.textContent = tp + fn ? `${Math.round((tp / (tp + fn)) * 100)}%` : 'n/a';
      pEl.textContent = tp + fp ? `${Math.round((tp / (tp + fp)) * 100)}%` : 'n/a';
      flaggedShare = (tp + fp) / sample.length;
      drawDist();
    }

    const BINS = 40;
    function drawDist() {
      const { x, w: W, h: H } = fit(dist);
      if (W < 2) return;
      const ink3 = css('--ink-3'), rose = css('--rose'), blue = css('--blue'), line = css('--line');
      const a = new Array(BINS).fill(0), b = new Array(BINS).fill(0);
      for (const t of sample) (t.p ? b : a)[Math.min(BINS - 1, Math.floor(t.s * BINS))]++;
      const ma = Math.max(...a) || 1, mb = Math.max(...b) || 1;
      const base = H - 18, top = 12, bw = W / BINS;
      x.clearRect(0, 0, W, H);
      x.fillStyle = css('--blue-soft');
      x.fillRect(thr * W, top - 8, W - thr * W, base - top + 8);
      for (let i = 0; i < BINS; i++) {
        const ha = (a[i] / ma) * (base - top), hb = (b[i] / mb) * (base - top);
        x.globalAlpha = .4; x.fillStyle = ink3;
        x.fillRect(i * bw + .5, base - ha, bw - 1, ha);
        x.globalAlpha = .8; x.fillStyle = rose;
        x.fillRect(i * bw + bw * .22, base - hb, bw * .56, hb);
      }
      x.globalAlpha = 1;
      x.fillStyle = line; x.fillRect(0, base, W, 1);
      x.fillStyle = ink3; x.font = '12px Archivo, system-ui, sans-serif'; x.textBaseline = 'top';
      x.textAlign = 'left'; x.fillText('Safe', 0, base + 4);
      x.textAlign = 'right'; x.fillText('Likely fraud', W, base + 4);
      const tx = Math.round(thr * W) + .5;
      x.strokeStyle = blue; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(tx, top - 8); x.lineTo(tx, base); x.stroke();
      x.fillStyle = blue; x.beginPath(); x.arc(tx, top - 4, 4, 0, Math.PI * 2); x.fill();
    }

    function setThr(v) {
      thr = Math.round(clamp(v, .05, .95) * 100) / 100;
      range.value = thr;
      out.textContent = thr.toFixed(2);
      range.style.setProperty('--p', `${((thr - .05) / .9) * 100}%`);
      stats();
      seedAlerts();
      showRate();
    }
    range.addEventListener('input', () => setThr(+range.value));
    let drag = false;
    const fromX = e => { const r = dist.getBoundingClientRect(); setThr((e.clientX - r.left) / r.width); };
    dist.addEventListener('pointerdown', e => { drag = true; dist.setPointerCapture(e.pointerId); fromX(e); });
    dist.addEventListener('pointermove', e => { if (drag) fromX(e); });
    const end = () => { drag = false; };
    dist.addEventListener('pointerup', end);
    dist.addEventListener('pointercancel', end);

    /* Load: about 1.2 million payments a second, drifting like real traffic */
    let rate = 1.2e6;
    function showRate() {
      rateEl.textContent = compact.format(rate);
      flagEl.textContent = compact1.format(rate * flaggedShare);
      if (mRate) { mRate.textContent = rateEl.textContent; mFlag.textContent = flagEl.textContent; }
    }

    /* The pipeline: connectors, arrowheads and a particle stream drawn behind the cards */
    const flow = $('fx-flow'), cv = $('fx-cv');
    const N = sel => flow.querySelector(sel);
    const nodes = { src: N('.n-src'), kafka: N('.n-kafka'), spark: N('.n-spark'), ok: N('.n-ok'), alert: N('.n-alert'), air: N('.n-air'), mlf: N('.n-mlf') };
    let G = null;
    // Layout offsets, so the drawing stays right while the window is scaled or tilted
    const off = el => {
      let x = 0, y = 0;
      for (let e = el; e && e !== flow; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
      return { x, y };
    };
    function geom() {
      const b = {};
      for (const k in nodes) {
        const n = nodes[k], o = off(n), w = n.offsetWidth, h = n.offsetHeight;
        b[k] = { l: o.x, r: o.x + w, t: o.y, b: o.y + h, cx: o.x + w / 2, cy: o.y + h / 2 };
      }
      G = b;
    }
    const parts = [];
    let spawnAcc = 0, dash = 0, lastT = 0;
    const bez = (p0, p1, p2, p3, t) => {
      const u = 1 - t;
      return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
    };
    function branch(to) {
      const s = [G.spark.r, G.spark.cy], e = [to.l, to.cy], mx = (s[0] + e[0]) / 2;
      return [s, [mx, s[1]], [mx, e[1]], e];
    }
    function arrow(x, X, Y, ang, col) {
      x.fillStyle = col;
      x.beginPath();
      x.moveTo(X, Y);
      x.lineTo(X - 7 * Math.cos(ang) + 3.5 * Math.sin(ang), Y - 7 * Math.sin(ang) - 3.5 * Math.cos(ang));
      x.lineTo(X - 7 * Math.cos(ang) - 3.5 * Math.sin(ang), Y - 7 * Math.sin(ang) + 3.5 * Math.cos(ang));
      x.fill();
    }
    function render(now) {
      const { x, w, h } = fit(cv);
      if (!G || w < 2) return;
      x.clearRect(0, 0, w, h);
      const line = css('--line'), ink3 = css('--ink-3'), blue = css('--blue'), rose = css('--rose');
      const yMain = G.spark.cy;
      // Real-time path
      x.strokeStyle = line; x.lineWidth = 1.2; x.setLineDash([]);
      x.beginPath(); x.moveTo(G.src.r, G.src.cy); x.lineTo(G.kafka.l, G.kafka.cy);
      x.moveTo(G.kafka.r, G.kafka.cy); x.lineTo(G.spark.l, yMain); x.stroke();
      const bo = branch(G.ok), ba = branch(G.alert);
      for (const [bz, col] of [[bo, line], [ba, color(rose, .55)]]) {
        x.strokeStyle = col; x.beginPath(); x.moveTo(...bz[0]); x.bezierCurveTo(...bz[1], ...bz[2], ...bz[3]); x.stroke();
      }
      arrow(x, G.kafka.l, G.kafka.cy, 0, ink3);
      arrow(x, G.spark.l, yMain, 0, ink3);
      arrow(x, G.ok.l, G.ok.cy, 0, ink3);
      arrow(x, G.alert.l, G.alert.cy, 0, rose);
      // Training loop: Kafka feeds Airflow, Airflow registers a model, MLflow serves it to Spark
      x.strokeStyle = color(blue, .7); x.lineWidth = 1.1; x.setLineDash([4, 4]); x.lineDashOffset = -dash;
      x.beginPath();
      x.moveTo(G.kafka.cx, G.kafka.b); x.lineTo(G.air.cx, G.air.t);
      x.moveTo(G.air.r, G.air.cy); x.lineTo(G.mlf.l, G.mlf.cy);
      x.moveTo(G.mlf.cx, G.mlf.t); x.lineTo(G.spark.cx, G.spark.b);
      x.stroke(); x.setLineDash([]);
      arrow(x, G.air.cx, G.air.t, Math.PI / 2, blue);
      arrow(x, G.mlf.l, G.mlf.cy, 0, blue);
      arrow(x, G.spark.cx, G.spark.b, -Math.PI / 2, blue);
      // Payments: a dense stream, each dot standing for thousands of payments
      const legit = color(ink3, .55);
      for (const p of parts) {
        let X, Y;
        if (p.s < 1) { X = G.src.cx + (G.spark.cx - G.src.cx) * p.s; Y = (p.s < .5 ? G.src.cy : yMain) + p.j; }
        else {
          const bz = p.f ? ba : bo;
          [X, Y] = bez(bz[0], bz[1], bz[2], bz[3], Math.min(1, p.s - 1));
          Y += p.j * (1 - Math.min(1, p.s - 1));
        }
        x.fillStyle = p.f ? rose : legit;
        x.beginPath(); x.arc(X, Y, p.f ? 2.4 : 1.4, 0, Math.PI * 2); x.fill();
      }
    }
    /* The small pipeline in the minimised window */
    const mparts = [];
    let mAcc = 0;
    const NODES = ['Payments', 'Kafka', 'XGBoost'], OUTS = ['Approved', 'Fraud alert'];
    function miniRender(dt) {
      if (!mcv) return;
      const { x, w, h } = fit(mcv);
      if (w < 2 || h < 2) return;
      const line = css('--line'), ink = css('--ink'), ink3 = css('--ink-3'), rose = css('--rose'), plateC = css('--plate');
      const small = w < 240;
      if (dt) {
        mAcc += dt * (small ? 28 : 52);
        while (mAcc >= 1) { mAcc--; mparts.push({ s: 0, v: .5 + Math.random() * .2, j: (Math.random() - .5) * h * .18, f: Math.random() < .04 }); }
        for (const p of mparts) p.s += p.v * dt * (p.s >= 1 ? 1.4 : 1);
        for (let i = mparts.length - 1; i >= 0; i--) if (mparts[i].s >= 2) mparts.splice(i, 1);
      }
      x.clearRect(0, 0, w, h);
      x.font = '600 11px Archivo, system-ui, sans-serif';
      const PH = small ? 8 : 20, pw = t => small ? 8 : Math.ceil(x.measureText(t).width) + 16;
      const wo = Math.max(...OUTS.map(pw)), y0 = Math.round(h * .5), yo = Math.round(h * .22), ya = Math.round(h * .78);
      // Three stages spaced evenly between the left edge and the fork to the two outcomes
      const xe = w - wo - 1, ws = NODES.map(pw), gap = (xe - 1 - ws[0] - ws[1] - ws[2]) / 3;
      const xs = 1 + ws[0] / 2, xk = xs + ws[0] / 2 + gap + ws[1] / 2, xx = xk + ws[1] / 2 + gap + ws[2] / 2;
      const route = p => {
        if (p.s < 1) return [xs + (xx - xs) * p.s, y0 + p.j * (1 - p.s * .7)];
        const t = Math.min(1, p.s - 1), ye = p.f ? ya : yo, mx = (xx + xe) / 2;
        return bez([xx, y0], [mx, y0], [mx, ye], [xe + wo / 2, ye], t);
      };
      x.lineWidth = 1;
      x.strokeStyle = line;
      x.beginPath(); x.moveTo(xs, y0); x.lineTo(xx, y0);
      x.moveTo(xx, y0); x.bezierCurveTo((xx + xe) / 2, y0, (xx + xe) / 2, yo, xe, yo); x.stroke();
      x.strokeStyle = color(rose, .55);
      x.beginPath(); x.moveTo(xx, y0); x.bezierCurveTo((xx + xe) / 2, y0, (xx + xe) / 2, ya, xe, ya); x.stroke();
      const legit = color(ink3, .6);
      for (const p of mparts) {
        const [X, Y] = route(p);
        x.fillStyle = p.f ? rose : legit;
        x.beginPath(); x.arc(X, Y, p.f ? 2.2 : 1.3, 0, Math.PI * 2); x.fill();
      }
      const pill = (cx, cy, label, alert) => {
        const W2 = pw(label);
        x.beginPath(); x.roundRect(Math.round(cx - W2 / 2) + .5, Math.round(cy - PH / 2) + .5, W2 - 1, PH - 1, PH / 2);
        x.fillStyle = plateC; x.fill();
        x.strokeStyle = alert ? color(rose, .6) : line; x.stroke();
        if (small) return;
        x.fillStyle = alert ? rose : ink; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(label, Math.round(cx), Math.round(cy) + .5);
      };
      pill(xs, y0, NODES[0]); pill(xk, y0, NODES[1]); pill(xx, y0, NODES[2]);
      pill(xe + wo / 2, yo, OUTS[0]); pill(xe + wo / 2, ya, OUTS[1], true);
    }

    function color(c, a) { x0.fillStyle = c; const v = x0.fillStyle; return v.startsWith('#') ? v + Math.round(a * 255).toString(16).padStart(2, '0') : v.replace(/rgba?\(([^)]+)\)/, (m, g) => `rgba(${g.split(',').slice(0, 3).join(',')},${a})`); }
    const x0 = document.createElement('canvas').getContext('2d');

    let running = !reduced(), visible = false, raf = 0, tick = 0;
    function step(now) {
      raf = 0;
      if (!running || !visible || document.hidden) return;
      const dt = Math.min(50, now - (lastT || now)) / 1000;
      lastT = now;
      const span = Math.max(80, G.spark.cx - G.src.cx);
      spawnAcc += dt * (window.innerWidth < 700 ? 80 : 150);
      while (spawnAcc >= 1) {
        spawnAcc--;
        parts.push({ s: 0, v: (.85 + Math.random() * .3) * (300 / span), j: (Math.random() - .5) * 14, f: Math.random() < .035 });
      }
      for (const p of parts) p.s += p.v * dt * (p.s >= 1 ? 1.3 : 1);
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].s >= 2) parts.splice(i, 1);
      dash += dt * 14;
      render(now);
      miniRender(dt);
      raf = requestAnimationFrame(step);
    }
    function loop() {
      if (running && visible && !document.hidden && !raf) { lastT = 0; raf = requestAnimationFrame(step); }
    }
    // Every 0.9 s: score another slice of traffic, update the load and surface the newest alert
    setInterval(() => {
      if (!running || !visible || document.hidden) return;
      let newest = null;
      for (let i = 0; i < 400; i++) {
        const t = make();
        sample.push(t);
        if (t.s >= thr) newest = t;
      }
      sample.splice(0, sample.length - WINDOW);
      rate = clamp(rate + (Math.random() - .5) * 60000 + (1.2e6 - rate) * .1, 1.05e6, 1.38e6);
      if (++tick % 3 === 0) stats();
      showRate();
      if (newest) pushAlert(newest);
    }, 900);

    const btn = $('fx-play'), live = $('fx-live');
    const label = () => {
      btn.textContent = running ? 'Pause' : 'Play';
      btn.setAttribute('aria-pressed', String(!running));
      live.classList.toggle('on', running);
    };
    btn.addEventListener('click', () => { running = !running; label(); loop(); if (!running) render(); });
    whenLive(plate, v => { visible = v; if (v) { geom(); loop(); } });
    document.addEventListener('visibilitychange', loop);
    window.addEventListener('viewchange', () => requestAnimationFrame(() => { geom(); render(); drawDist(); }));
    const ro = new ResizeObserver(() => { geom(); render(); drawDist(); });
    ro.observe(flow);
    ro.observe(dist);
    if (mcv) new ResizeObserver(() => miniRender(0)).observe(mcv);
    onTheme(() => { render(); drawDist(); miniRender(0); });

    label();
    setThr(.6);
    geom();
    // A still frame of the stream for reduced motion or before it starts
    for (let i = 0; i < 70; i++) parts.push({ s: Math.random() * 2, v: .3, j: (Math.random() - .5) * 14, f: Math.random() < .035 });
    for (let i = 0; i < 46; i++) mparts.push({ s: Math.random() * 2, v: .55, j: (Math.random() - .5) * 12, f: Math.random() < .04 });
    render();
    miniRender(0);
  }
}
