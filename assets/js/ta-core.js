/* Technical-analysis core for the trading demo.
   A JavaScript port of compute_technical_analysis() and compute_risk_metrics()
   from github.com/utkarshkingh/agentic-trading-bot (same rules, same weights).
   Prices are simulated in the browser; nothing here is market data. */
(function (g) {
  'use strict';

  const N = NaN;
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a, ddof = 1) => {
    const m = mean(a);
    return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - ddof));
  };

  // EMA seeded with an SMA, skipping any leading NaN (pandas-ta behaviour)
  function ema(a, n) {
    const o = new Array(a.length).fill(N);
    const s0 = a.findIndex(v => !Number.isNaN(v));
    if (s0 < 0 || a.length - s0 < n) return o;
    const k = 2 / (n + 1);
    let s = 0;
    for (let i = s0; i < s0 + n; i++) s += a[i];
    o[s0 + n - 1] = s / n;
    for (let i = s0 + n; i < a.length; i++) o[i] = a[i] * k + o[i - 1] * (1 - k);
    return o;
  }

  // Wilder's moving average
  function rma(a, n) {
    const o = new Array(a.length).fill(N);
    const s0 = a.findIndex(v => !Number.isNaN(v));
    if (s0 < 0 || a.length - s0 < n) return o;
    let s = 0;
    for (let i = s0; i < s0 + n; i++) s += a[i];
    o[s0 + n - 1] = s / n;
    for (let i = s0 + n; i < a.length; i++) o[i] = (o[i - 1] * (n - 1) + a[i]) / n;
    return o;
  }

  function rolling(a, n, f) {
    return a.map((_, i) => (i < n - 1 ? N : f(a.slice(i - n + 1, i + 1))));
  }

  function rsi(c, n) {
    const up = [N], dn = [N];
    for (let i = 1; i < c.length; i++) {
      const d = c[i] - c[i - 1];
      up.push(Math.max(d, 0));
      dn.push(Math.max(-d, 0));
    }
    const au = rma(up, n), ad = rma(dn, n);
    return au.map((u, i) => (ad[i] === 0 ? 100 : 100 - 100 / (1 + u / ad[i])));
  }

  function adx(h, l, c, n = 14) {
    const tr = [N], p = [N], m = [N];
    for (let i = 1; i < c.length; i++) {
      tr.push(Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
      const u = h[i] - h[i - 1], d = l[i - 1] - l[i];
      p.push(u > d && u > 0 ? u : 0);
      m.push(d > u && d > 0 ? d : 0);
    }
    const atr = rma(tr, n), sp = rma(p, n), sn = rma(m, n);
    const dmp = sp.map((v, i) => (100 * v) / atr[i]);
    const dmn = sn.map((v, i) => (100 * v) / atr[i]);
    const dx = dmp.map((v, i) => (100 * Math.abs(v - dmn[i])) / (v + dmn[i]));
    return { adx: rma(dx, n), dmp, dmn };
  }

  // Hurst exponent via R/S analysis, as _hurst() in ta_tools.py
  function hurst(ts, maxLag = 20) {
    const pts = [];
    for (let lag = 2; lag < Math.min(maxLag, Math.floor(ts.length / 4)); lag++) {
      const rs = [];
      for (let i = 0; i < ts.length - lag; i += lag) {
        const ch = ts.slice(i, i + lag), mu = mean(ch);
        let cum = 0, hi = -Infinity, lo = Infinity;
        for (const v of ch) { cum += v - mu; hi = Math.max(hi, cum); lo = Math.min(lo, cum); }
        const s = sd(ch);
        if (s > 0) rs.push((hi - lo) / s);
      }
      if (rs.length) pts.push([Math.log(lag), Math.log(mean(rs))]);
    }
    if (pts.length < 2) return 0.5;
    const mx = mean(pts.map(q => q[0])), my = mean(pts.map(q => q[1]));
    let num = 0, den = 0;
    for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2; }
    return num / den;
  }

  const last = a => a[a.length - 1];

  function analyse(bars) {
    const c = bars.map(b => b.c), h = bars.map(b => b.h), l = bars.map(b => b.l);
    const ret = c.slice(1).map((v, i) => v / c[i] - 1);
    const price = last(c);

    // Trend
    const e8 = ema(c, 8), e21 = ema(c, 21), e55 = ema(c, 55);
    const ad = adx(h, l, c, 14);
    const A = last(ad.adx), P = last(ad.dmp), M = last(ad.dmn);
    const E8 = last(e8), E21 = last(e21), E55 = last(e55);
    const trendBull = E8 > E21 && E21 > E55 && price > E21 && (A || 0) > 25 && (P || 0) > (M || 0);
    const trendBear = E8 < E21 && E21 < E55 && price < E21 && (A || 0) > 25 && (M || 0) > (P || 0);
    const trend = trendBull ? 'bullish' : trendBear ? 'bearish' : 'neutral';

    // Momentum
    const R14 = last(rsi(c, 14));
    const e26 = ema(c, 26);
    const macd = ema(c, 12).map((v, i) => v - e26[i]);
    const sig = ema(macd, 9);
    const hist = macd.map((v, i) => v - sig[i]);
    const H = last(hist), Hp = hist[hist.length - 2];
    const mom1m = (price / c[c.length - 22] - 1) * 100;
    let ms = 0;
    if (R14) { if (R14 > 55 && R14 < 75) ms++; else if (R14 < 45 && R14 > 25) ms--; }
    if (H) { if (H > 0 && Hp < 0) ms++; else if (H < 0) ms--; }
    if (mom1m) { if (mom1m > 2) ms++; else if (mom1m < -2) ms--; }
    const momentum = ms > 0 ? 'bullish' : ms < 0 ? 'bearish' : 'neutral';

    // Mean reversion
    const w20 = c.slice(-20), mid = mean(w20), s20 = sd(w20, 0);
    const up = mid + 2 * s20, lo = mid - 2 * s20;
    const bbPct = (price - lo) / (up - lo);
    const w50 = c.slice(-50), s50 = sd(w50);
    const z = s50 > 0 ? (price - mean(w50)) / s50 : 0;
    const mr = bbPct < 0.2 && z < -1.5 ? 'bullish' : bbPct > 0.8 && z > 1.5 ? 'bearish' : 'neutral';

    // Volatility regime
    const rs63 = rolling(ret, 63, sd).filter(v => !Number.isNaN(v));
    const hv21 = sd(ret.slice(-21));
    const vz = rs63.length > 1 ? (hv21 - mean(rs63)) / sd(rs63) : 0;
    const vol = vz > 1.5 ? 'bearish' : vz < -1.0 ? 'bullish' : 'neutral';

    // Statistical regime
    const lr = c.slice(1).map((v, i) => Math.log(v / c[i])).slice(-63);
    const hu = hurst(lr);
    const stat = hu > 0.55 && trendBull ? 'bullish' : hu > 0.55 && trendBear ? 'bearish' : 'neutral';

    // Risk, as compute_risk_metrics()
    const mu = mean(ret), sigma = sd(ret, 0);
    const sorted = ret.slice().sort((a, b) => a - b);
    const q = 0.05 * (sorted.length - 1), qi = Math.floor(q);
    const var95 = sorted[qi] + (sorted[qi + 1] - sorted[qi]) * (q - qi);
    let peak = 1, cum = 1, mdd = 0;
    for (const r of ret) { cum *= 1 + r; peak = Math.max(peak, cum); mdd = Math.min(mdd, (cum - peak) / peak); }
    const annVol = sigma * Math.sqrt(252);
    const sharpe = ((1 + mu) ** 252 - 1 - 0.065) / annVol;

    return {
      signals: { trend, momentum, mean_reversion: mr, volatility: vol, statistical: stat },
      ind: { rsi14: R14, adx: A, z, bbPct, hurst: hu, volZ: vz, mom1m },
      risk: { var95, mdd, annVol, sharpe },
      series: { e21, e55, bbMid: rolling(c, 20, mean), bbSd: rolling(c, 20, a => sd(a, 0)) },
    };
  }

  const WEIGHTS = { trend: 0.25, momentum: 0.25, mean_reversion: 0.2, volatility: 0.15, statistical: 0.15 };

  function ensemble(signals) {
    let bull = 0, bear = 0;
    for (const k in WEIGHTS) {
      if (signals[k] === 'bullish') bull += WEIGHTS[k];
      if (signals[k] === 'bearish') bear += WEIGHTS[k];
    }
    const overall = bull > bear + 0.05 ? 'bullish' : bear > bull + 0.05 ? 'bearish' : 'neutral';
    return { overall, confidence: Math.round(Math.max(bull, bear) * 1000) / 10 };
  }

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Simulated daily bars for three market regimes
  function simulate(regime, seed, n = 250) {
    const R = rng(seed);
    const gs = () => Math.sqrt(-2 * Math.log(R() || 1e-9)) * Math.cos(2 * Math.PI * R());
    const bars = [];
    let c = 100, prev = 0, x = 0;
    for (let i = 0; i < n; i++) {
      let r, s;
      if (regime === 'up') {
        s = 0.0115;
        r = 0.0016 + 0.12 * prev + s * gs();
      } else if (regime === 'range') {
        s = 0.012;
        const nx = x + 0.08 * (0 - x) + s * gs();
        r = Math.exp(nx - x) - 1; x = nx;
      } else {
        const late = i > n - 75;
        s = late ? 0.022 : 0.0095;
        r = (late ? -0.0042 : 0.0006) + 0.1 * prev + s * gs();
      }
      prev = r;
      const o = c * (1 + gs() * 0.003);
      c = c * (1 + r);
      const hi = Math.max(o, c) * (1 + Math.abs(gs()) * s * 0.55);
      const lo = Math.min(o, c) * (1 - Math.abs(gs()) * s * 0.55);
      bars.push({ o, h: hi, l: lo, c });
    }
    return bars;
  }

  // Swing highs and lows (window 5) and classic pivots, as compute_support_resistance()
  function levels(bars) {
    const b = bars.slice(-126), n = b.length, w = 5, price = b[n - 1].c;
    const sh = [], sl = [];
    for (let i = w; i < n - w; i++) {
      let hi = true, lo = true;
      for (let j = i - w; j <= i + w; j++) {
        if (b[j].h > b[i].h) hi = false;
        if (b[j].l < b[i].l) lo = false;
      }
      if (hi) sh.push(b[i].h);
      if (lo) sl.push(b[i].l);
    }
    const wk = b.slice(-6, -1);
    const ph = Math.max(...wk.map(x => x.h)), pl = Math.min(...wk.map(x => x.l)), pc = b[n - 2].c;
    const pivot = (ph + pl + pc) / 3;
    return {
      res: sh.filter(v => v > price).sort((x, y) => x - y),
      sup: sl.filter(v => v < price).sort((x, y) => y - x),
      r2: pivot + (ph - pl),
    };
  }

  // Stop distance and position size, as suggest_position_size() (moderate risk)
  function sizing(bars, capital) {
    const c = bars.slice(-252).map(x => x.c);
    const r = c.slice(1).map((v, i) => v / c[i] - 1);
    const vol = sd(r) * Math.sqrt(252);
    const cap = .18 * (vol < .15 ? 1 : vol < .25 ? .8 : vol < .35 ? .6 : .4);
    const up = r.filter(v => v > 0), dn = r.filter(v => v < 0);
    const win = up.length / r.length;
    const aw = up.length ? mean(up) : .01, al = dn.length ? Math.abs(mean(dn)) : .01;
    const kelly = Math.max(0, Math.min(win / al - (1 - win) / aw, .2));
    const alloc = Math.min(cap, kelly > 0 ? kelly : cap);
    const price = c[c.length - 1];
    return { stopPct: (vol / Math.sqrt(12)) * 2, qty: Math.max(1, Math.floor((capital * alloc) / price)) };
  }

  // Walk-forward paper trading: the agent runs once per day on the data it had then.
  // Long only (cash equities). Entry at market on a bullish call with 50%+ confidence,
  // then a take-profit at the nearest resistance and a stop-loss; exit early on a bearish call.
  // Returns every order, closed trade and a per-day log of what the agent saw and did.
  function paperTrade(bars, from, capital = 100000) {
    const orders = [], trades = [], days = [];
    let pos = null, last = null, cash = capital;
    const snap = p => (p ? { i: p.i, entry: p.entry, target: p.target, stop: p.stop, qty: p.qty } : null);
    for (let t = from; t < bars.length; t++) {
      const hist = bars.slice(0, t + 1), bar = bars[t], acts = [];
      if (pos && t > pos.i) {
        let exit = null;
        if (bar.l <= pos.stop) exit = { px: Math.min(pos.stop, bar.o), why: 'stop' };
        else if (bar.h >= pos.target) exit = { px: Math.max(pos.target, bar.o), why: 'target' };
        if (exit) {
          const filled = exit.why === 'target' ? pos.oTarget : pos.oStop;
          pos.oTarget.status = exit.why === 'target' ? 'Filled' : 'Cancelled';
          pos.oStop.status = exit.why === 'stop' ? 'Filled' : 'Cancelled';
          filled.px = exit.px;
          pos.oTarget.t = t; pos.oStop.t = t;
          cash += pos.qty * exit.px;
          const tr = { ...pos, exit: exit.px, exitT: t, why: exit.why, ret: exit.px / pos.entry - 1, pnl: pos.qty * (exit.px - pos.entry) };
          trades.push(tr);
          acts.push({ kind: exit.why, order: filled, trade: tr });
          pos = null;
        }
      }
      const a = analyse(hist), e = ensemble(a.signals);
      last = { t, a, e };
      if (pos && e.overall === 'bearish') {
        pos.oTarget.status = 'Cancelled'; pos.oStop.status = 'Cancelled';
        pos.oTarget.t = t; pos.oStop.t = t;
        const o = { t, side: 'Sell', type: 'Market', qty: pos.qty, px: bar.c, status: 'Filled' };
        orders.push(o);
        cash += pos.qty * bar.c;
        const tr = { ...pos, exit: bar.c, exitT: t, why: 'signal', ret: bar.c / pos.entry - 1, pnl: pos.qty * (bar.c - pos.entry) };
        trades.push(tr);
        acts.push({ kind: 'sell', order: o, trade: tr });
        pos = null;
      } else if (!pos && e.overall === 'bullish' && e.confidence >= 50) {
        const lv = levels(hist), sz = sizing(hist, cash), entry = bar.c;
        const target = lv.res.find(v => v > entry * 1.01) || (lv.r2 > entry * 1.01 ? lv.r2 : entry * (1 + sz.stopPct));
        const stop = entry * (1 - sz.stopPct);
        const o = { t, side: 'Buy', type: 'Market', qty: sz.qty, px: entry, status: 'Filled' };
        orders.push(o);
        const oTarget = { t, side: 'Sell', type: 'Take profit', qty: sz.qty, px: target, status: 'Open' };
        const oStop = { t, side: 'Sell', type: 'Stop-loss', qty: sz.qty, px: stop, status: 'Open' };
        orders.push(oTarget, oStop);
        cash -= sz.qty * entry;
        pos = { i: t, entry, target, stop, qty: sz.qty, oTarget, oStop };
        acts.push({ kind: 'buy', order: o, pos: snap(pos) });
      }
      days.push({ t, e, signals: a.signals, risk: a.risk, acts, pos: snap(pos), equity: cash + (pos ? pos.qty * bar.c : 0) });
    }
    return { orders, trades, pos, last, days, capital };
  }

  g.TA = { analyse, ensemble, simulate, levels, sizing, paperTrade, WEIGHTS, rng };
})(typeof window !== 'undefined' ? window : globalThis);
