/* Agentic trading demo. Simulated daily candles; the repo's five strategies, price levels,
   stop-loss and position sizing are computed live (ta-core.js). The agent is re-run every
   day on the data it had then, and its paper orders are drawn on the chart. */
{
  'use strict';
  const { seen, onTheme, reduced } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('tr');
  if (plate && window.TA) {
    const TA = window.TA;
    const FIRST = { up: 26, range: 196, down: 13 };
    const used = new Set(['up']);
    const STRATS = [
      ['trend', 'Trend', 'EMA 8/21/55, ADX'],
      ['momentum', 'Momentum', 'RSI, MACD, 1-month return'],
      ['mean_reversion', 'Mean reversion', 'Bollinger bands, z-score'],
      ['volatility', 'Volatility', 'Volatility regime'],
      ['statistical', 'Statistical', 'Hurst exponent'],
    ];
    const LABEL = { bullish: 'Bullish', neutral: 'Neutral', bearish: 'Bearish' };
    const SHOWN = 120, FROM = 130, CAPITAL = 1000000;
    const inr = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const int = new Intl.NumberFormat('en-IN');
    const pct = v => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%`;

    let regime = 'up', seed = FIRST.up, bars = [], res = null, runId = 0;
    const svg = $('tr-svg'), tip = $('tr-tip'), chartBox = $('tr-chart');
    const steps = [...$('tr-steps').children];
    const algos = $('tr-algos'), runBtn = $('tr-run');

    algos.innerHTML = STRATS.map(([k, n, a]) => `<li><span>${n}<small>${a}</small></span><span class="sig neutral" data-k="${k}">Neutral</span></li>`).join('');
    const sigEls = [...algos.querySelectorAll('.sig')];

    const ago = t => { const d = bars.length - 1 - t; return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`; };

    function decision() {
      const n = bars.length - 1, e = res.last.e;
      const boughtToday = res.orders.some(o => o.t === n && o.side === 'Buy' && o.type === 'Market');
      const soldToday = res.trades.some(t => t.exitT === n);
      if (boughtToday) return ['Buy', 'buy'];
      if (soldToday && !res.pos) return ['Sell', 'sell'];
      if (res.pos) return ['Hold', 'hold'];
      return [e.overall === 'bearish' ? 'Stay out' : 'Wait', 'neutral'];
    }

    function renderDecision() {
      const [word, cls] = decision(), e = res.last.e, p = res.pos;
      $('tr-dec').textContent = word;
      $('tr-dec').className = cls;
      $('tr-conf').textContent = `${LABEL[e.overall]} signal, ${e.confidence}% confidence`;
      const lv = $('tr-levels');
      if (p) {
        lv.innerHTML =
          `<div class="lv tg"><span>Target</span><b>${inr.format(p.target)}<small>${pct(p.target / p.entry - 1)}</small></b></div>` +
          `<div class="lv sl"><span>Stop-loss</span><b>${inr.format(p.stop)}<small>${pct(p.stop / p.entry - 1)}</small></b></div>`;
      } else {
        lv.innerHTML = `<p class="lv note">No open position. The agent buys only on a bullish call with at least 50% confidence.</p>`;
      }
    }
    function renderSignals() {
      const s = res.last.a.signals;
      sigEls.forEach(el => { const v = s[el.dataset.k]; el.className = `sig ${v}`; el.textContent = LABEL[v]; });
    }
    function renderRisk() {
      const r = res.last.a.risk;
      $('tr-risk').textContent = `Worst expected daily loss ${Math.abs(r.var95 * 100).toFixed(1)}%, deepest drop ${Math.abs(r.mdd * 100).toFixed(0)}%`;
    }
    function renderOrderStep() {
      const n = bars.length - 1, today = res.orders.filter(o => o.t === n && o.status !== 'Cancelled');
      const buy = today.find(o => o.side === 'Buy'), sell = today.find(o => o.side === 'Sell' && o.status === 'Filled');
      let txt;
      if (buy) txt = `Bought ${int.format(buy.qty)} shares at market, with a take-profit and a stop-loss`;
      else if (sell) txt = `Sold ${int.format(sell.qty)} shares`;
      else if (res.pos) txt = 'No new order. Take-profit and stop-loss are working';
      else txt = 'No order today';
      $('tr-order').textContent = txt;
    }
    function renderOrders(flash) {
      const rows = res.orders.filter(o => o.status !== 'Cancelled').slice().sort((a, b) => b.t - a.t).slice(0, 5);
      $('tr-orders').innerHTML = rows.map((o, i) =>
        `<tr${flash && o.t === bars.length - 1 ? ' class="new"' : ''}><td>${ago(o.t)}</td>` +
        `<td><span class="${o.side.toLowerCase()}">${o.side}</span><span class="ty">${o.type}</span></td>` +
        `<td class="r c-sh">${int.format(o.qty)}</td><td class="r">${inr.format(o.px)}</td>` +
        `<td class="${o.status === 'Open' ? 'open' : ''}">${o.status === 'Open' ? 'Working' : 'Filled'}</td></tr>`).join('');
      const n = res.trades.length, wins = res.trades.filter(t => t.ret > 0).length;
      const net = res.trades.reduce((a, t) => a * (1 + t.ret), 1) - 1;
      $('tr-summary').textContent = n ? `${n} closed trade${n > 1 ? 's' : ''}, ${wins} profitable, ${pct(net)} overall` : 'No closed trades yet';
    }

    /* Candlestick chart at real pixel size */
    let geo = null;
    function drawChart() {
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H || !res) return;
      const n = bars.length, s0 = n - SHOWN, view = bars.slice(s0);
      const e21 = res.last.a.series.e21.slice(s0);
      const p = res.pos;
      const narrow = W < 520;
      const gutter = narrow ? 70 : 92, pt = 14, pb = 22;
      const plotW = W - gutter;
      let hi = Math.max(...view.map(b => b.h)), lo = Math.min(...view.map(b => b.l));
      if (p) { hi = Math.max(hi, p.target); lo = Math.min(lo, p.stop); }
      const pad = (hi - lo) * .06; hi += pad; lo -= pad;
      const slot = plotW / SHOWN, bw = Math.max(1, Math.min(7, slot * .62));
      const X = i => (i + .5) * slot;
      const Y = v => pt + ((hi - v) / (hi - lo)) * (H - pt - pb);
      let g = '';
      // light grid
      const span = hi - lo, raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw));
      const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => m >= raw);
      for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) {
        g += `<line x1="0" x2="${plotW}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line-2)"/>` +
          `<text x="4" y="${(Y(v) - 4).toFixed(1)}">${Math.round(v)}</text>`;
      }
      // position zones from entry to the right edge
      if (p && p.i >= s0) {
        const x0 = X(p.i - s0), x1 = plotW;
        g += `<rect x="${x0}" y="${Y(p.target)}" width="${x1 - x0}" height="${Y(p.entry) - Y(p.target)}" fill="var(--blue-soft)"/>` +
          `<rect x="${x0}" y="${Y(p.entry)}" width="${x1 - x0}" height="${Y(p.stop) - Y(p.entry)}" fill="var(--rose-soft)"/>`;
      }
      // candles
      view.forEach((b, i) => {
        const up = b.c >= b.o, col = up ? 'var(--blue)' : 'var(--rose)';
        const x = X(i), yo = Y(b.o), yc = Y(b.c);
        g += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(b.h).toFixed(1)}" y2="${Y(b.l).toFixed(1)}" stroke="${col}" stroke-width="1"/>` +
          `<rect x="${(x - bw / 2).toFixed(1)}" y="${Math.min(yo, yc).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(yc - yo)).toFixed(1)}" fill="${col}" opacity="${up ? .9 : .85}"/>`;
      });
      // 21-day average
      g += `<path d="${e21.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink-2)" stroke-width="1.3" opacity=".75"/>`;
      // level lines, with tags in the right gutter nudged apart so they never overlap
      const tags = p
        ? [[p.target, 'Target', 'var(--blue)', false], [p.entry, 'Entry', 'var(--ink-2)', true], [p.stop, 'Stop', 'var(--rose)', true]]
        : [[view[view.length - 1].c, 'Last', 'var(--ink-2)', true]];
      const xs = p && p.i >= s0 ? X(p.i - s0) : plotW - 1;
      const ty = tags.map(t => Y(t[0]));
      for (let k = 1; k < ty.length; k++) if (ty[k] - ty[k - 1] < 23) ty[k] = ty[k - 1] + 23;
      tags.forEach(([v, label, fill, dash], k) => {
        const y = Y(v), yy = ty[k];
        if (p) g += `<line x1="${xs}" x2="${plotW}" y1="${y}" y2="${y}" stroke="${fill}" stroke-width="1.2"${dash ? ' stroke-dasharray="4 3"' : ''}/>`;
        g += `<g class="tag"><path d="M${plotW},${y}L${plotW + 4},${yy}" stroke="${fill}"/><rect x="${plotW + 4}" y="${yy - 10}" width="${gutter - 6}" height="20" rx="3" fill="${fill}"/>` +
          `<text x="${plotW + 10}" y="${yy + 4}">${label}${narrow ? '' : ' ' + inr.format(v)}</text></g>`;
      });
      // the agent's executed orders
      res.orders.filter(o => o.status === 'Filled' && o.t >= s0).forEach(o => {
        const i = o.t - s0, x = X(i), b = bars[o.t];
        if (o.side === 'Buy') {
          const y = Y(b.l) + 6;
          g += `<path class="mk" data-t="${o.t}" d="M${x},${y}l5.5,9h-11z" fill="var(--blue)" stroke="var(--plate)" stroke-width="1"/>`;
        } else {
          const y = Y(b.h) - 6;
          g += `<path class="mk" data-t="${o.t}" d="M${x},${y}l5.5,-9h-11z" fill="var(--rose)" stroke="var(--plate)" stroke-width="1"/>`;
        }
      });
      g += `<text x="0" y="${H - 5}">6 months ago</text><text x="${plotW}" y="${H - 5}" text-anchor="end">Today</text>`;
      g += `<g id="tr-x" opacity="0"><line y1="${pt}" y2="${H - pb}" stroke="var(--ink-3)" stroke-dasharray="2 3"/></g>`;
      svg.innerHTML = g;
      geo = { X, slot, s0, plotW };
    }
    chartBox.addEventListener('pointermove', e => {
      if (!geo) return;
      const r = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(SHOWN - 1, Math.floor((e.clientX - r.left) / geo.slot)));
      if (e.clientX - r.left > geo.plotW) { tip.style.opacity = '0'; return; }
      const t = geo.s0 + i, b = bars[t], x = geo.X(i);
      const g = $('tr-x');
      g.setAttribute('opacity', '1');
      g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x);
      const o = res.orders.filter(q => q.t === t && q.status === 'Filled').map(q => `${q.side === 'Buy' ? 'Bought' : 'Sold'} at ${inr.format(q.px)}`);
      tip.textContent = `${ago(t)}: close ${inr.format(b.c)}${o.length ? `. ${o.join(', ')}` : ''}`;
      tip.style.left = `${Math.min(Math.max(x, 110), r.width - 110)}px`;
      tip.style.top = `${(e.clientY - r.top)}px`;
      tip.style.opacity = '1';
    });
    chartBox.addEventListener('pointerleave', () => { tip.style.opacity = '0'; const g = $('tr-x'); if (g) g.setAttribute('opacity', '0'); });

    function compute() {
      bars = TA.simulate(regime, seed);
      res = TA.paperTrade(bars, FROM, CAPITAL);
    }
    function renderAll(flash) {
      renderSignals(); renderRisk(); renderOrderStep(); renderDecision(); renderOrders(flash); drawChart();
    }

    /* The agent run, step by step */
    const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
    const mark = (i, s) => { steps[i].className = s; };
    async function run(fresh) {
      const id = ++runId;
      runBtn.disabled = true;
      if (fresh) { compute(); drawChart(); renderOrders(false); }
      steps.forEach((_, i) => mark(i, ''));
      sigEls.forEach(el => { el.style.opacity = '0'; });
      $('tr-risk').textContent = ''; $('tr-order').textContent = '';
      $('tr-dec').textContent = 'Thinking'; $('tr-dec').className = 'neutral'; $('tr-conf').textContent = ''; $('tr-levels').innerHTML = '';
      mark(0, 'run');
      await wait(550); if (id !== runId) return;
      mark(0, 'done'); mark(1, 'run');
      renderSignals();
      for (let k = 0; k < sigEls.length; k++) { await wait(160); if (id !== runId) return; sigEls[k].style.opacity = '1'; }
      mark(1, 'done'); mark(2, 'run');
      await wait(500); if (id !== runId) return;
      renderRisk();
      mark(2, 'done'); mark(3, 'run');
      await wait(550); if (id !== runId) return;
      renderOrderStep();
      mark(3, 'done');
      renderDecision();
      renderOrders(true);
      runBtn.disabled = false;
    }
    sigEls.forEach(el => { el.style.transition = 'opacity .3s'; });

    plate.querySelectorAll('[data-reg]').forEach(b => b.addEventListener('click', () => {
      regime = b.dataset.reg;
      plate.querySelectorAll('[data-reg]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      seed = used.has(regime) ? Math.floor(Math.random() * 1e9) : FIRST[regime];
      used.add(regime);
      run(true);
    }));
    $('tr-new').addEventListener('click', () => { seed = Math.floor(Math.random() * 1e9); run(true); });
    runBtn.addEventListener('click', () => run(false));

    // Open mid-use: results are on screen before the first run plays.
    compute();
    steps.forEach((_, i) => mark(i, 'done'));
    renderAll(false);
    let played = false;
    seen(plate, v => { if (v && !played) { played = true; run(false); } }, '-20% 0px');
    const ro = new ResizeObserver(() => drawChart());
    ro.observe(svg);
    onTheme(drawChart);
    window.addEventListener('viewchange', () => requestAnimationFrame(drawChart));
  }
}
