/* Agentic trading demo: simulated prices, the repo's 5-strategy ensemble computed live. */
{
  'use strict';
  const { css, seen, onTheme, reduced } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('tr');
  if (plate && window.TA) {
    const TA = window.TA;
    const FIRST = { up: 7, range: 10, down: 5 };
    const used = new Set();
    const NAMES = { trend: 'Trend', momentum: 'Momentum', mean_reversion: 'Mean reversion', volatility: 'Volatility', statistical: 'Statistical' };
    const LABEL = { bullish: 'Bullish', neutral: 'Neutral', bearish: 'Bearish' };
    const NEXT = { bullish: 'neutral', neutral: 'bearish', bearish: 'bullish' };
    const minus = s => s.replace('-', '−');

    let regime = 'up', seed = FIRST.up, bars = [], an = null, over = {}, runId = 0;
    used.add('up');

    const strats = $('tr-strats'), hint = $('tr-hint'), sigEl = $('tr-sig'), confEl = $('tr-conf');
    const steps = [...$('tr-trace').children];
    const runBtn = $('tr-run'), newBtn = $('tr-new');
    const svg = $('tr-svg'), tip = $('tr-tip'), chartBox = $('tr-chart');

    strats.innerHTML = Object.keys(NAMES).map(k =>
      `<li><span>${NAMES[k]}</span><span class="w">${Math.round(TA.WEIGHTS[k] * 100)}%</span>` +
      `<button type="button" class="pill neutral" data-k="${k}">Neutral</button></li>`).join('');
    const pills = [...strats.querySelectorAll('.pill')];

    function merged() {
      const s = { ...an.signals };
      for (const k in over) s[k] = over[k];
      return s;
    }
    function renderSignals() {
      const s = merged();
      pills.forEach(p => {
        const k = p.dataset.k, v = s[k];
        p.className = `pill ${v}${k in over ? ' over' : ''}`;
        p.textContent = LABEL[v];
        p.setAttribute('aria-label', `${NAMES[k]}: ${LABEL[v]}${k in over ? ', overridden' : ''}. Change signal`);
      });
      const e = TA.ensemble(s);
      sigEl.className = e.overall;
      sigEl.textContent = LABEL[e.overall];
      confEl.textContent = `${e.confidence}% confidence`;
      const n = Object.keys(over).length;
      if (n) {
        hint.innerHTML = `${n} signal${n > 1 ? 's' : ''} overridden. <button type="button" id="tr-reset">Back to computed signals</button>`;
        $('tr-reset').addEventListener('click', () => { over = {}; renderSignals(); });
      } else {
        hint.textContent = 'Tap a strategy to override its signal and watch the weighted vote change.';
      }
    }
    strats.addEventListener('click', e => {
      const p = e.target.closest('.pill');
      if (!p || !an) return;
      const k = p.dataset.k, next = NEXT[merged()[k]];
      if (next === an.signals[k]) delete over[k]; else over[k] = next;
      renderSignals();
    });

    function renderRisk() {
      const r = an.risk;
      $('tr-var').textContent = minus(`${(r.var95 * 100).toFixed(2)}%`);
      $('tr-shp').textContent = minus(r.sharpe.toFixed(2));
      $('tr-mdd').textContent = minus(`${(r.mdd * 100).toFixed(1)}%`);
      $('tr-vol').textContent = `${(r.annVol * 100).toFixed(1)}%`;
    }

    /* Chart, drawn at real pixel size */
    let geo = null;
    function drawChart(animate) {
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H || !an) return;
      const c = bars.map(b => b.c), n = c.length;
      const { e21, e55, bbMid, bbSd } = an.series;
      const up = bbMid.map((m, i) => m + 2 * bbSd[i]), lo = bbMid.map((m, i) => m - 2 * bbSd[i]);
      const vals = c.concat(up.filter(Number.isFinite), lo.filter(Number.isFinite));
      let hi = Math.max(...vals), lw = Math.min(...vals);
      const pad = (hi - lw) * .06; hi += pad; lw -= pad;
      const narrow = W < 520;
      const pr = narrow ? 34 : 44, pt = 8, pb = 24;
      const X = i => (i / (n - 1)) * (W - pr);
      const Y = v => pt + ((hi - v) / (hi - lw)) * (H - pt - pb);
      const path = a => {
        let d = '', on = false;
        a.forEach((v, i) => {
          if (!Number.isFinite(v)) { on = false; return; }
          d += `${on ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`;
          on = true;
        });
        return d;
      };
      let band = '';
      const idx = bbMid.map((v, i) => (Number.isFinite(v) ? i : -1)).filter(i => i >= 0);
      if (idx.length) {
        band = idx.map((i, j) => `${j ? 'L' : 'M'}${X(i).toFixed(1)},${Y(up[i]).toFixed(1)}`).join('') +
          idx.slice().reverse().map(i => `L${X(i).toFixed(1)},${Y(lo[i]).toFixed(1)}`).join('') + 'Z';
      }
      const span = hi - lw, stepRaw = span / (narrow ? 3 : 4);
      const mag = 10 ** Math.floor(Math.log10(stepRaw));
      const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => m >= stepRaw) || stepRaw;
      let ticks = '';
      for (let v = Math.ceil(lw / st) * st; v <= hi; v += st) {
        const y = Y(v).toFixed(1);
        ticks += `<line x1="0" x2="${W - pr}" y1="${y}" y2="${y}" stroke="var(--line-2)"/>` +
          `<text x="${W - pr + 8}" y="${y}" dy=".35em">${Math.round(v * 10) / 10}</text>`;
      }
      const xl = narrow ? [[0, '1 yr ago', 'start'], [n - 1, 'Today', 'end']]
        : [[0, '12 months ago', 'start'], [Math.round((n - 1) / 2), '6 months ago', 'middle'], [n - 1, 'Today', 'end']];
      const xt = xl.map(([i, t, a]) => `<text x="${X(i)}" y="${H - 6}" text-anchor="${a}">${t}</text>`).join('');
      svg.innerHTML =
        ticks +
        `<path d="${band}" fill="var(--blue-soft)"/>` +
        `<path d="${path(e55)}" fill="none" stroke="var(--blue)" stroke-width="1.2" stroke-dasharray="4 3" opacity=".8"/>` +
        `<path d="${path(e21)}" fill="none" stroke="var(--blue)" stroke-width="1.4"/>` +
        `<path id="tr-price" d="${path(c)}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round" pathLength="1"/>` +
        `<circle cx="${X(n - 1)}" cy="${Y(c[n - 1])}" r="3.5" fill="var(--ink)"/>` +
        xt +
        `<g id="tr-x" opacity="0"><line y1="${pt}" y2="${H - pb}" stroke="var(--ink-3)" stroke-dasharray="2 3"/><circle r="4" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5"/></g>`;
      geo = { X, Y, n, c, W: W - pr };
      if (animate && !reduced()) {
        const p = $('tr-price');
        p.style.strokeDasharray = '1';
        p.style.strokeDashoffset = '1';
        p.getBoundingClientRect();
        p.style.transition = 'stroke-dashoffset .9s cubic-bezier(.3,.6,.2,1)';
        p.style.strokeDashoffset = '0';
      }
    }
    chartBox.addEventListener('pointermove', e => {
      if (!geo) return;
      const r = svg.getBoundingClientRect();
      const i = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / geo.W)) * (geo.n - 1));
      const g = $('tr-x');
      const x = geo.X(i), y = geo.Y(geo.c[i]);
      g.setAttribute('opacity', '1');
      g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x);
      g.querySelector('circle').setAttribute('cx', x); g.querySelector('circle').setAttribute('cy', y);
      const ago = geo.n - 1 - i;
      tip.textContent = `${ago ? `${ago} trading day${ago > 1 ? 's' : ''} ago` : 'Today'}: ${geo.c[i].toFixed(1)}`;
      tip.style.left = `${Math.min(Math.max(x, 70), r.width - 70)}px`;
      tip.style.top = `${y}px`;
      tip.style.opacity = '1';
    });
    chartBox.addEventListener('pointerleave', () => { tip.style.opacity = '0'; const g = $('tr-x'); if (g) g.setAttribute('opacity', '0'); });

    /* The agent run */
    const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
    const mark = (i, s) => { steps[i].className = s; };
    async function run(fresh) {
      const id = ++runId;
      runBtn.disabled = true;
      steps.forEach((_, i) => mark(i, ''));
      sigEl.className = 'neutral'; sigEl.textContent = 'Analysing'; confEl.textContent = '';
      mark(0, 'run');
      if (fresh) { bars = TA.simulate(regime, seed); an = TA.analyse(bars); over = {}; drawChart(true); }
      await wait(650); if (id !== runId) return;
      mark(0, 'done'); mark(1, 'run');
      await wait(700); if (id !== runId) return;
      over = {}; renderSignals(); sigEl.className = 'neutral'; sigEl.textContent = 'Analysing'; confEl.textContent = '';
      mark(1, 'done'); mark(2, 'run');
      await wait(480); if (id !== runId) return;
      renderRisk();
      mark(2, 'done'); mark(3, 'run');
      await wait(380); if (id !== runId) return;
      mark(3, 'done');
      renderSignals();
      runBtn.disabled = false;
    }

    plate.querySelectorAll('[data-reg]').forEach(b => b.addEventListener('click', () => {
      regime = b.dataset.reg;
      plate.querySelectorAll('[data-reg]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      seed = used.has(regime) ? Math.floor(Math.random() * 1e9) : FIRST[regime];
      used.add(regime);
      run(true);
    }));
    newBtn.addEventListener('click', () => { seed = Math.floor(Math.random() * 1e9); run(true); });
    runBtn.addEventListener('click', () => run(false));

    // Open mid-use: computed results are on screen before the first run plays.
    bars = TA.simulate(regime, seed);
    an = TA.analyse(bars);
    steps.forEach((_, i) => mark(i, 'done'));
    renderSignals();
    renderRisk();
    drawChart(false);
    let played = false;
    seen(plate, v => { if (v && !played) { played = true; run(false); } }, '-20% 0px');
    const ro = new ResizeObserver(() => drawChart(false));
    ro.observe(svg);
    onTheme(() => drawChart(false));
  }
}
