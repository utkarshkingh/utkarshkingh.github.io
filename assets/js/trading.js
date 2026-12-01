/* Agentic trading demo. Simulated daily candles; the repo's five strategies, price levels,
   stop-loss and position sizing are computed live (ta-core.js). The agent loop is replayed
   day by day: it gets the prices, runs the strategies, decides, and places or manages orders. */
{
  'use strict';
  const { live, onTheme, reduced, css, fit } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('tr');
  if (plate && window.TA) {
    const TA = window.TA;
    const FIRST = { up: 26, range: 196, down: 13 };
    const used = new Set(['up']);
    const STRATS = [
      ['trend', 'Trend', 'EMA 8/21/55, ADX'],
      ['momentum', 'Momentum', 'RSI, MACD'],
      ['mean_reversion', 'Mean reversion', 'Bollinger, z-score'],
      ['volatility', 'Volatility', 'Volatility regime'],
      ['statistical', 'Statistical', 'Hurst exponent'],
    ];
    const LABEL = { bullish: 'Bullish', neutral: 'Neutral', bearish: 'Bearish' };
    const SHOWN = 120, FROM = 130, CAPITAL = 100000;
    const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
    const eur0 = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
    const int = new Intl.NumberFormat('en-IE');
    const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
    const pct = v => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%`;
    const signed = v => `${v >= 0 ? '+' : '−'}${eur.format(Math.abs(v))}`;

    let regime = 'up', seed = FIRST.up, bars = [], res = null, dates = [], cur = 0, playing = !reduced(), visible = false;
    const svg = $('tr-svg'), tip = $('tr-tip'), chartBox = $('tr-chart');
    const steps = [...$('tr-steps').children], algos = $('tr-algos');
    const playBtn = $('tr-play'), ticket = $('tr-ticket');
    // The minimised window: the same replay as a small chart, the four steps and the decision,
    // drawn at full size so they stay sharp
    const tm = plate.closest('.pw') && plate.closest('.pw').querySelector('.tr-mini');
    const mq = sel => tm && tm.querySelector(sel);
    const mcv = mq('.mi-chart'), mDay = mq('[data-tr=day]'), mEq = mq('[data-tr=eq]'), mRet = mq('[data-tr=ret]'), mDec = mq('[data-tr=dec]');
    const mSteps = tm ? [...tm.querySelectorAll('.mi-steps li:not(.mi-dec)')] : [];
    const setDec = (w, c) => {
      $('tr-dec').textContent = w; $('tr-dec').className = c;
      if (mDec) { mDec.textContent = w; mDec.className = c; }
    };

    algos.innerHTML = STRATS.map(([k, n, a]) => `<li><span>${n}<small>${a}</small></span><span class="sig neutral" data-k="${k}">Neutral</span></li>`).join('');
    const sigEls = [...algos.querySelectorAll('.sig')];

    // Trading days ending today (weekends skipped)
    function tradingDates(n) {
      const out = [], d = new Date();
      d.setHours(12, 0, 0, 0);
      while (out.length < n) {
        if (d.getDay() !== 0 && d.getDay() !== 6) out.unshift(new Date(d));
        d.setDate(d.getDate() - 1);
      }
      return out;
    }

    function compute() {
      bars = TA.simulate(regime, seed);
      res = TA.paperTrade(bars, FROM, CAPITAL);
      dates = tradingDates(bars.length);
    }
    const dayOf = t => res.days[t - FROM];

    /* ---------- Chart: candles up to the current day ---------- */
    let geo = null;
    // The small chart scrolls continuously: each new day eases in over about a third of a second,
    // and the price range eases with it, so the replay reads as one smooth flow rather than steps.
    let mAt = -1, mTo = -1, mHi = 0, mLo = 0, mraf = 0, mLast = 0;
    function drawMini(upto) {
      if (!mcv || !res) return;
      const jump = mAt < 0 || upto < mAt - .5 || upto - mAt > 20 || reduced();
      mTo = upto;
      if (jump) { mAt = upto; mHi = 0; }
      if (!mraf) mraf = requestAnimationFrame(miniFrame);
    }
    function miniFrame(now) {
      mraf = 0;
      const dt = Math.min(64, now - (mLast || now)) / 1000;
      mLast = now;
      mAt += (mTo - mAt) * (1 - Math.exp(-dt * 7));
      if (Math.abs(mTo - mAt) < .003) mAt = mTo;
      const settled = paintMini(dt);
      if ((mAt !== mTo || !settled) && visible && !document.hidden) mraf = requestAnimationFrame(miniFrame);
      else mLast = 0;
    }
    function paintMini(dt) {
      const { x, w, h } = fit(mcv);
      if (w < 2 || h < 2) return true;
      const end = mAt, last = Math.ceil(end - 1e-6), first = Math.max(0, Math.floor(end) - SHOWN);
      const slot = w / SHOWN, bw = Math.max(1, slot * .6);
      const X = t => w - (end - t + .5) * slot;
      const d = dayOf(Math.min(bars.length - 1, Math.max(FROM, Math.round(end)))), p = d ? d.pos : null;
      let hi = -Infinity, lo = Infinity;
      for (let t = first; t <= last; t++) { hi = Math.max(hi, bars[t].h); lo = Math.min(lo, bars[t].l); }
      if (p) { hi = Math.max(hi, p.target); lo = Math.min(lo, p.stop); }
      const pad = (hi - lo) * .06; hi += pad; lo -= pad;
      let settled = true;
      if (!mHi || !dt) { mHi = hi; mLo = lo; } else {
        const k = 1 - Math.exp(-dt * 5);
        mHi += (hi - mHi) * k; mLo += (lo - mLo) * k;
        if (Math.abs(hi - mHi) + Math.abs(lo - mLo) > (hi - lo) * .002) settled = false;
      }
      const Y = v => 3 + ((mHi - v) / (mHi - mLo)) * (h - 6);
      const blue = css('--blue'), rose = css('--rose'), ink2 = css('--ink-2');
      x.clearRect(0, 0, w, h);
      if (p) {
        const x0 = Math.max(0, X(p.i)), x1 = X(end);
        x.fillStyle = css('--blue-soft'); x.fillRect(x0, Y(p.target), x1 - x0, Y(p.entry) - Y(p.target));
        x.fillStyle = css('--rose-soft'); x.fillRect(x0, Y(p.entry), x1 - x0, Y(p.stop) - Y(p.entry));
      }
      for (let t = first; t <= last; t++) {
        const b = bars[t], up = b.c >= b.o, cx = X(t);
        // the newest candle grows in as the day arrives
        const grow = Math.min(1, Math.max(0, end - t + 1));
        if (cx < -slot || grow <= 0) continue;
        x.globalAlpha = .35 + .6 * grow;
        x.fillStyle = x.strokeStyle = up ? blue : rose;
        const mid = (Y(b.o) + Y(b.c)) / 2, yo = mid + (Y(b.o) - mid) * grow, yc = mid + (Y(b.c) - mid) * grow;
        x.fillRect(cx - .5, mid + (Y(b.h) - mid) * grow, 1, (Y(b.l) - Y(b.h)) * grow);
        x.fillRect(cx - bw / 2, Math.min(yo, yc), bw, Math.max(1, Math.abs(yc - yo)));
      }
      x.globalAlpha = .7; x.strokeStyle = ink2; x.lineWidth = 1.2;
      const e21 = res.last.a.series.e21;
      x.beginPath();
      for (let t = first; t <= last; t++) { const cx = X(Math.min(t, end)); t === first ? x.moveTo(cx, Y(e21[t])) : x.lineTo(cx, Y(e21[t])); }
      x.stroke();
      x.globalAlpha = 1;
      for (const o of res.orders) {
        if (o.status !== 'Filled' || o.t < first || o.t > end) continue;
        const cx = X(o.t), b = bars[o.t], buy = o.side === 'Buy';
        x.fillStyle = buy ? blue : rose;
        x.beginPath();
        if (buy) { const y = Y(b.l) + 4; x.moveTo(cx, y); x.lineTo(cx + 4, y + 6.5); x.lineTo(cx - 4, y + 6.5); }
        else { const y = Y(b.h) - 4; x.moveTo(cx, y); x.lineTo(cx + 4, y - 6.5); x.lineTo(cx - 4, y - 6.5); }
        x.fill();
      }
      return settled;
    }
    function drawChart(upto) {
      drawMini(upto);
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H || !res) return;
      const n = bars.length, s0 = n - SHOWN, view = bars.slice(s0);
      const k = upto - s0;
      const d = dayOf(upto), p = d ? d.pos : null;
      const e21 = res.last.a.series.e21.slice(s0);
      const narrow = W < 520;
      const gutter = narrow ? 74 : 104, pt = 14, pb = 22, plotW = W - gutter;
      let hi = Math.max(...view.map(b => b.h)), lo = Math.min(...view.map(b => b.l));
      res.days.forEach(x => { if (x.pos) { hi = Math.max(hi, x.pos.target); lo = Math.min(lo, x.pos.stop); } });
      const pad = (hi - lo) * .05; hi += pad; lo -= pad;
      const slot = plotW / SHOWN, bw = Math.max(1, Math.min(7, slot * .62));
      const X = i => (i + .5) * slot;
      const Y = v => pt + ((hi - v) / (hi - lo)) * (H - pt - pb);
      let g = '';
      const span = hi - lo, raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw));
      const st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => m >= raw);
      for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) {
        g += `<line x1="0" x2="${plotW}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line-2)"/>` +
          `<text x="4" y="${(Y(v) - 4).toFixed(1)}">€${Math.round(v)}</text>`;
      }
      if (p) {
        const x0 = X(p.i - s0), x1 = X(k);
        g += `<rect x="${x0}" y="${Y(p.target)}" width="${Math.max(2, x1 - x0)}" height="${Y(p.entry) - Y(p.target)}" fill="var(--blue-soft)"/>` +
          `<rect x="${x0}" y="${Y(p.entry)}" width="${Math.max(2, x1 - x0)}" height="${Y(p.stop) - Y(p.entry)}" fill="var(--rose-soft)"/>`;
      }
      for (let i = 0; i <= k; i++) {
        const b = view[i], up = b.c >= b.o, col = up ? 'var(--blue)' : 'var(--rose)';
        const x = X(i), yo = Y(b.o), yc = Y(b.c);
        if (i === k && !reduced()) g += '<g class="nc">';
        g += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(b.h).toFixed(1)}" y2="${Y(b.l).toFixed(1)}" stroke="${col}"/>` +
          `<rect x="${(x - bw / 2).toFixed(1)}" y="${Math.min(yo, yc).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(yc - yo)).toFixed(1)}" fill="${col}" opacity="${up ? .9 : .85}"/>` + (i === k && !reduced() ? '</g>' : '');
      }
      g += `<path d="${e21.slice(0, k + 1).map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="var(--ink-2)" stroke-width="1.3" opacity=".7"/>`;
      // now line
      if (k < SHOWN - 1) g += `<line x1="${X(k)}" x2="${X(k)}" y1="${pt}" y2="${H - pb}" stroke="var(--ink-3)" stroke-dasharray="2 3"/>`;
      // level tags, nudged apart
      const xr = X(k) + slot / 2;
      const tags = p
        ? [[p.target, 'Target', 'var(--blue)', false], [p.entry, 'Entry', 'var(--ink-2)', true], [p.stop, 'Stop', 'var(--rose)', true]]
        : [[view[k].c, 'Price', 'var(--ink-2)', true]];
      const ty = tags.map(t => Y(t[0]));
      for (let j = 1; j < ty.length; j++) if (ty[j] - ty[j - 1] < 23) ty[j] = ty[j - 1] + 23;
      tags.forEach(([v, label, fill, dash], j) => {
        const y = Y(v), yy = ty[j];
        g += `<line x1="${p ? X(p.i - s0) : xr}" x2="${plotW}" y1="${y}" y2="${y}" stroke="${fill}" stroke-width="1.1"${dash ? ' stroke-dasharray="4 3"' : ''} opacity="${p ? 1 : .6}"/>` +
          `<g class="tag"><path d="M${plotW},${y}L${plotW + 4},${yy}" stroke="${fill}"/><rect x="${plotW + 4}" y="${yy - 10}" width="${gutter - 6}" height="20" rx="3" fill="${fill}"/>` +
          `<text x="${plotW + 10}" y="${yy + 4}">${label}${narrow ? '' : ' ' + eur.format(v)}</text></g>`;
      });
      // executed orders up to now
      res.orders.filter(o => o.status === 'Filled' && o.t >= s0 && o.t <= upto).forEach(o => {
        const i = o.t - s0, x = X(i), b = bars[o.t];
        g += o.side === 'Buy'
          ? `<path d="M${x},${Y(b.l) + 6}l5.5,9h-11z" fill="var(--blue)" stroke="var(--plate)"/>`
          : `<path d="M${x},${Y(b.h) - 6}l5.5,-9h-11z" fill="var(--rose)" stroke="var(--plate)"/>`;
      });
      g += `<text x="0" y="${H - 5}">${dateFmt.format(dates[s0])}</text><text x="${plotW}" y="${H - 5}" text-anchor="end">${dateFmt.format(dates[n - 1])}</text>`;
      g += `<g id="tr-x" opacity="0"><line y1="${pt}" y2="${H - pb}" stroke="var(--ink-3)" stroke-dasharray="2 3"/></g>`;
      svg.innerHTML = g;
      geo = { X, slot, s0, plotW, k };
    }
    chartBox.addEventListener('pointermove', e => {
      if (!geo) return;
      const r = svg.getBoundingClientRect();
      const i = Math.floor((e.clientX - r.left) / geo.slot);
      if (i < 0 || i > geo.k || e.clientX - r.left > geo.plotW) { tip.style.opacity = '0'; return; }
      const t = geo.s0 + i, b = bars[t], x = geo.X(i);
      const g = $('tr-x');
      g.setAttribute('opacity', '1');
      g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x);
      const o = res.orders.filter(q => q.t === t && q.status === 'Filled').map(q => `${q.side === 'Buy' ? 'bought' : 'sold'} at ${eur.format(q.px)}`);
      tip.textContent = `${dateFmt.format(dates[t])}: close ${eur.format(b.c)}${o.length ? `, ${o.join(', ')}` : ''}`;
      tip.style.left = `${Math.min(Math.max(x, 110), r.width - 110)}px`;
      tip.style.top = `${e.clientY - r.top}px`;
      tip.style.opacity = '1';
    });
    chartBox.addEventListener('pointerleave', () => { tip.style.opacity = '0'; const g = $('tr-x'); if (g) g.setAttribute('opacity', '0'); });

    /* ---------- Portfolio and orders up to the current day ---------- */
    function renderBook(upto, flashT) {
      const d = dayOf(upto);
      const eq = d.equity, start = CAPITAL;
      $('tr-eq').textContent = eur0.format(eq);
      $('tr-ret').textContent = pct(eq / start - 1);
      $('tr-ret').className = eq >= start ? 'up' : 'dn';
      if (mEq) { mEq.textContent = eur0.format(eq); mRet.textContent = pct(eq / start - 1); mRet.className = eq >= start ? 'up' : 'dn'; }
      const closed = res.trades.filter(x => x.exitT <= upto), won = closed.filter(x => x.ret > 0).length;
      $('tr-mkt').textContent = closed.length ? `${closed.length} closed, ${won} won` : 'None closed yet';
      $('tr-hold').textContent = d.pos ? `${int.format(d.pos.qty)} shares` : 'Cash only';
      // Filled market orders and filled exits up to this day, plus the exits still working
      const shown = res.orders.filter(o => o.t <= upto && o.status === 'Filled').map(o => ({ ...o, live: false }));
      if (d.pos) {
        shown.push({ t: d.pos.i, side: 'Sell', type: 'Take profit', qty: d.pos.qty, px: d.pos.target, live: true });
        shown.push({ t: d.pos.i, side: 'Sell', type: 'Stop-loss', qty: d.pos.qty, px: d.pos.stop, live: true });
      }
      shown.sort((x, y) => y.t - x.t || (x.live === y.live ? 0 : x.live ? -1 : 1));
      $('tr-orders').innerHTML = shown.slice(0, 5).map(o =>
        `<tr${o.t === flashT ? ' class="new"' : ''}><td>${dateFmt.format(dates[o.t])}</td>` +
        `<td><span class="${o.side.toLowerCase()}">${o.side}</span><span class="ty">${o.type}</span></td>` +
        `<td class="r c-sh">${int.format(o.qty)}</td><td class="r">${eur.format(o.px)}</td>` +
        `<td class="r c-val">${eur0.format(o.qty * o.px)}</td>` +
        `<td class="${o.live ? 'open' : ''}">${o.live ? 'Working' : 'Filled'}</td></tr>`).join('') ||
        '<tr><td colspan="6" class="empty">No orders yet. The agent is watching the market.</td></tr>';
    }

    /* ---------- The agent panel for one day ---------- */
    const mark = (i, s) => {
      steps[i].classList.remove('run', 'done'); if (s) steps[i].classList.add(s);
      if (mSteps[i]) mSteps[i].className = s || '';
    };
    const show = (i, on) => steps[i].classList.toggle('in', on);
    function recFor(d) {
      const kinds = d.acts.map(a => a.kind);
      if (kinds.includes('buy')) return ['Buy', 'buy'];
      if (kinds.includes('sell')) return ['Sell', 'sell'];
      if (d.pos) return ['Hold', 'hold'];
      return [d.e.overall === 'bearish' ? 'Stay out' : 'Wait', 'neutral'];
    }
    function texts(d) {
      const b = bars[d.t];
      const hit = d.acts.find(a => a.kind === 'target' || a.kind === 'stop');
      const s1 = hit ? `Close ${eur.format(b.c)}. Price touched the ${hit.kind === 'target' ? 'target' : 'stop-loss'}` : `Close ${eur.format(b.c)}, ${pct(b.c / bars[d.t - 1].c - 1)} on the day`;
      const s3 = `${LABEL[d.e.overall]} vote, ${d.e.confidence}% confidence`;
      let s4;
      const buy = d.acts.find(a => a.kind === 'buy'), sell = d.acts.find(a => a.kind === 'sell');
      if (buy) s4 = `Bought ${int.format(buy.order.qty)} shares, set take-profit and stop-loss`;
      else if (sell) s4 = `Sold ${int.format(sell.order.qty)} shares at market`;
      else if (hit) s4 = `${hit.kind === 'target' ? 'Take-profit' : 'Stop-loss'} filled, ${int.format(hit.order.qty)} shares sold`;
      else if (d.pos) s4 = 'Holding. Take-profit and stop-loss are working';
      else s4 = 'No order today';
      return [s1, s3, s4];
    }
    function renderTicket(d) {
      const a = d.acts.find(x => x.kind === 'buy') || d.acts.find(x => x.kind === 'sell') || d.acts.find(x => x.kind === 'target' || x.kind === 'stop');
      if (!a) { ticket.classList.remove('in'); return; }
      const o = a.order, buy = o.side === 'Buy';
      const how = a.kind === 'buy' || a.kind === 'sell' ? 'Market order' : a.kind === 'target' ? 'Take-profit order' : 'Stop-loss order';
      ticket.className = `ticket ${buy ? 'b' : 's'}`;
      ticket.innerHTML =
        `<p class="tk-h"><span>${buy ? 'Buy' : 'Sell'} order sent to the broker</span><span class="tk-st">Filled</span></p>` +
        `<p class="tk-main"><b>${buy ? 'Bought' : 'Sold'} ${int.format(o.qty)} shares</b><b>${eur.format(o.qty * o.px)}</b></p>` +
        `<p class="tk-sub"><span>${how} at ${eur.format(o.px)}</span>` +
        (buy ? `<span>Target ${eur.format(a.pos.target)}, stop ${eur.format(a.pos.stop)}</span>` : `<span class="${a.trade.pnl >= 0 ? 'up' : 'dn'}">Profit ${signed(a.trade.pnl)}</span>`) + '</p>';
      void ticket.offsetWidth;
      ticket.classList.add('in');
    }
    function setDay(t) {
      $('tr-day').textContent = t === bars.length - 1 ? `${dateFmt.format(dates[t])}, latest close` : dateFmt.format(dates[t]);
      if (mDay) mDay.textContent = dateFmt.format(dates[t]);
      $('tr-prog').style.width = `${((t - FROM + 1) / (bars.length - FROM)) * 100}%`;
    }
    function fullDay(d) {
      // the finished state for a day, everything visible
      const [s1, s3, s4] = texts(d);
      $('tr-s1').textContent = s1; $('tr-s3').textContent = s3; $('tr-s4').textContent = s4;
      sigEls.forEach(el => { const v = d.signals[el.dataset.k]; el.className = `sig ${v} on`; el.textContent = LABEL[v]; });
      const [w, c] = recFor(d);
      setDec(w, c);
      steps.forEach((_, i) => { show(i, true); mark(i, 'done'); });
      $('tr-rec').classList.add('in');
      renderTicket(d);
    }

    /* ---------- The loop ---------- */
    const wait = ms => new Promise(r => { const t0 = performance.now(); const tick = () => { if (!playing || !visible) return requestAnimationFrame(tick); if (performance.now() - t0 >= ms) r(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    let runId = 0;
    async function loop() {
      const id = ++runId;
      while (id === runId) {
        for (let t = FROM; t < bars.length && id === runId; t++) {
          cur = t;
          const d = dayOf(t), act = d.acts.length > 0, last = t === bars.length - 1;
          const slow = act || last, k = slow ? 1 : .2;
          // On quiet stretches every other day only ticks the clock, so the loop keeps moving
          if (!slow && (t - FROM) % 2 === 1) {
            steps.forEach((_, i) => { show(i, false); mark(i, ''); });
            $('tr-rec').classList.remove('in');
            ticket.classList.remove('in');
            setDay(t); drawChart(t); renderBook(t, -1);
            await wait(120); if (id !== runId) return;
            continue;
          }
          // a new day: the previous thoughts go
          steps.forEach((_, i) => { show(i, false); mark(i, ''); });
          $('tr-rec').classList.remove('in');
          if (!act) ticket.classList.remove('in');
          await wait(slow ? 260 : 70); if (id !== runId) return;
          setDay(t);
          drawChart(t);
          const [s1, s3, s4] = texts(d);
          // 1 get prices
          $('tr-s1').textContent = s1; show(0, true); mark(0, 'run');
          await wait(520 * k); if (id !== runId) return;
          mark(0, 'done');
          // 2 run strategies
          sigEls.forEach(el => el.classList.remove('on'));
          show(1, true); mark(1, 'run');
          for (const el of sigEls) {
            const v = d.signals[el.dataset.k];
            el.className = `sig ${v}`; el.textContent = LABEL[v];
            await wait(150 * k); if (id !== runId) return;
            el.classList.add('on');
          }
          mark(1, 'done');
          // 3 decide
          $('tr-s3').textContent = s3; show(2, true); mark(2, 'run');
          await wait(480 * k); if (id !== runId) return;
          mark(2, 'done');
          const [w, c] = recFor(d);
          setDec(w, c);
          $('tr-rec').classList.add('in');
          // 4 place or manage orders
          $('tr-s4').textContent = s4; show(3, true); mark(3, 'run');
          await wait(520 * k); if (id !== runId) return;
          mark(3, 'done');
          if (act) { renderTicket(d); drawChart(t); }
          renderBook(t, act ? t : -1);
          await wait(slow ? (act ? 2400 : 900) : 160); if (id !== runId) return;
        }
        await wait(5200); if (id !== runId) return;
      }
    }
    function showFinal() {
      cur = bars.length - 1;
      const d = dayOf(cur);
      setDay(cur); drawChart(cur); renderBook(cur, -1); fullDay(d);
    }
    function restart(fresh) {
      if (fresh) compute();
      ticket.classList.remove('in');
      if (reduced()) { runId++; showFinal(); return; }
      loop();
    }

    plate.querySelectorAll('[data-reg]').forEach(b => b.addEventListener('click', () => {
      regime = b.dataset.reg;
      plate.querySelectorAll('[data-reg]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      seed = used.has(regime) ? Math.floor(Math.random() * 1e9) : FIRST[regime];
      used.add(regime);
      restart(true);
    }));
    $('tr-new').addEventListener('click', () => { seed = Math.floor(Math.random() * 1e9); restart(true); });
    $('tr-skip').addEventListener('click', () => { runId++; playing = false; label(); showFinal(); });
    const label = () => {
      playBtn.textContent = playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', String(!playing));
      $('tr-loop').classList.toggle('on', playing && visible);
    };
    playBtn.addEventListener('click', () => {
      if (!playing && runId && cur === bars.length - 1) { playing = true; label(); restart(false); return; }
      playing = !playing; label();
    });

    // Start on the finished picture; the loop begins once the window can be seen.
    compute();
    showFinal();
    let started = false;
    live(plate, v => {
      visible = v; label();
      if (v && !started && playing) { started = true; restart(false); }
    });
    const ro = new ResizeObserver(() => drawChart(cur));
    ro.observe(svg);
    if (mcv) new ResizeObserver(() => { mHi = 0; paintMini(0); }).observe(mcv);
    onTheme(() => { drawChart(cur); if (mcv) paintMini(0); });
    window.addEventListener('viewchange', () => requestAnimationFrame(() => drawChart(cur)));
  }
}
