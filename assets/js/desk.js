/* The desk: everything on one screen. The three projects float as small live windows that can be
   dragged, thrown and maximised; engraved medallions for the main skills from the resume drift in between.
   Also routes #fraud, #trading, #diagram, #resume, #contact and #more, so Back closes what's open. */
{
  'use strict';
  const UK = window.UK;
  const { reduced, clamp } = UK;
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const desk = $('desk'), floats = $('floats'), scrim = $('scrim'), tidy = $('tidy'), nav = $('nav');
  const hero = desk.querySelector('.hero'), foot = desk.querySelector('.desk-foot');
  const textEls = [$('name'), hero.querySelector('.lede'), hero.querySelector('.reach')];
  const pws = [...desk.querySelectorAll('.pw')];
  const sheets = [...document.querySelectorAll('.sheet')];
  const IDS = [...pws, ...sheets].map(e => e.id);
  const TITLES = { fraud: 'Real-time fraud detection', trading: 'Agentic trading bot', diagram: 'Diagram to code', resume: 'Resume', contact: 'Contact', more: 'More work' };
  const ease = 'cubic-bezier(.2, .7, .2, 1)';

  /* ---------- The stack: original logos floating as small tiles, each with its name ---------- */
  // Most important first; small screens show the first few.
  // [logo file, name, detail shown on hover, the project it lights up with, logo scale]
  const SKILLS = [
    ['python', 'Python', 'SQL, PySpark, Pandas'],
    ['langgraph', 'LangGraph', 'multi-agent workflows, A2A', 'trading', 1.35],
    ['pytorch', 'PyTorch', 'Transformers, scikit-learn', 'diagram'],
    ['azure', 'Azure', 'AI Foundry, Container Apps, Functions'],
    ['docker', 'Docker', 'containers, CI/CD', 'fraud'],
    ['mcp', 'MCP', 'tools for agents', 'trading'],
    ['fastapi', 'FastAPI', 'APIs for agents and models', 'trading'],
    ['huggingface', 'Hugging Face', 'LoRA, SFT, DPO, RLHF', 'diagram'],
    ['kafka', 'Kafka', 'real-time streaming', 'fraud'],
    ['langchain', 'LangChain', 'RAG, CrewAI', '', 1.35],
    ['kubernetes', 'Kubernetes', 'deployment'],
    ['mlflow', 'MLflow', 'model tracking, MLOps', 'fraud', 1.3],
    ['terraform', 'Terraform', 'infrastructure as code'],
    ['postgresql', 'PostgreSQL', 'pgvector, checkpointing'],
    ['spark', 'Spark', 'PySpark, Databricks', 'fraud'],
    ['react', 'React', 'Next.js, TypeScript', 'trading'],
    ['airflow', 'Airflow', 'pipelines, daily retraining', 'fraud'],
    ['opentelemetry', 'OpenTelemetry', 'LLM observability, Arize AI'],
    ['typescript', 'TypeScript', 'React, Next.js'],
  ];
  const SIZES = [64, 54, 60, 52, 58, 50, 54, 60, 50, 56, 52, 58, 50, 54, 48, 52, 50, 48, 46];
  const rnd = (i, n) => { const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const meds = SKILLS.map(([file, name, detail, sig, scale], i) => {
    const el = document.createElement('div');
    el.className = 'fl-i';
    if (sig) el.dataset.sig = sig;
    el.innerHTML = '<span class="fl-b"><span class="fl-o"><img alt="" draggable="false" decoding="async"></span></span><span class="fl-l"><b></b><span class="fl-x"></span></span>';
    const img = el.querySelector('img');
    img.src = `assets/logos/stack/${file}.svg`;
    if (scale) img.style.setProperty('--lw', `${Math.round(60 * scale)}%`);
    el.querySelector('.fl-l b').textContent = name;
    el.querySelector('.fl-x').textContent = detail;
    el.style.setProperty('--dur', `${(5.5 + rnd(i, 1) * 4).toFixed(2)}s`);
    el.style.setProperty('--delay', `${(-rnd(i, 2) * 9).toFixed(2)}s`);
    el.style.setProperty('--amp', `${(7 + rnd(i, 3) * 5).toFixed(1)}px`);
    el.style.setProperty('--sway', `${((rnd(i, 6) - .5) * 12).toFixed(1)}px`);
    el.style.setProperty('--tilt', `${((rnd(i, 4) - .5) * 14).toFixed(1)}deg`);
    el.style.setProperty('--ry', `${(8 + rnd(i, 5) * 10).toFixed(1)}deg`);
    el._base = SIZES[i % SIZES.length];
    floats.appendChild(el);
    return el;
  });
  // What moves for the pointer depth: the whole window, or just a tile's logo (its label stays put)
  meds.forEach(md => { md._mv = md.querySelector('.fl-b'); });

  /* ---------- Layout ---------- */
  const pos = new Map();
  let W = 0, H = 0, Z = 10;
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const grow = (r, g) => ({ x: r.x - g, y: r.y - g, w: r.w + 2 * g, h: r.h + 2 * g });
  const relRect = (el, pad) => {
    const r = el.getBoundingClientRect(), d = desk.getBoundingClientRect();
    return { x: r.left - d.left - pad, y: r.top - d.top - pad, w: r.width + 2 * pad, h: r.height + 2 * pad };
  };
  // Everything rests on whole device pixels: text drawn at a fraction of a pixel is never sharp
  const snap = v => { const d = window.devicePixelRatio || 1; return Math.round(v * d) / d; };
  const place = (el, x, y) => {
    const p = pos.get(el);
    p.x = x; p.y = y;
    el.style.left = `${snap(x)}px`;
    el.style.top = `${snap(y)}px`;
  };
  // A tile's name is centred under it on a whole pixel (centring with translate(-50%) can land on
  // half a pixel and soften the text); re-centred when the hover detail widens it
  const centreLabel = md => {
    const lab = md.querySelector('.fl-l');
    lab.style.left = `${snap((md.offsetWidth - lab.offsetWidth) / 2)}px`;
  };
  // Low-discrepancy points spread the medallions evenly, the same way on every visit
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const PTS = Array.from({ length: 120 }, (_, i) => [halton(i + 1, 2), halton(i + 1, 3)]);

  function layout() {
    const d = desk.getBoundingClientRect();
    W = d.width; H = d.height;
    const phone = W < 700;
    const m = phone ? 12 : clamp(W * .022, 16, 40);
    // Room for the float, so nothing drifts under the top bar or onto the footer line
    const top = phone ? 12 : 16, bottom = H - foot.offsetHeight - (phone ? 8 : 14);
    const text = textEls.map(e => relRect(e, phone ? 6 : 14));
    const BAR = 35, CAP = phone ? 0 : 31, gap = phone ? 12 : 22;
    const hOf = w => Math.round(BAR + (w - 2) * .625 + CAP + 2);

    // Where each window would like to sit, as fractions of the free width and height
    const C = phone ? {
      fraud:   [[0, .58], [0, .5], [0, .42], [0, .66]],
      trading: [[1, .68], [1, .6], [1, .52], [1, .44]],
      diagram: [[.5, 1], [.3, 1], [.7, 1]],
    } : {
      trading: [[1, 0], [1, .1], [.97, .26], [1, .45]],
      fraud:   [[.01, 1], [0, .9], [.04, .74], [.18, 1]],
      diagram: [[.6, .93], [.64, 1], [.56, .8], [.72, .78], [.46, 1], [.82, 1]],
    };
    const fitAll = (w, h) => {
      const out = new Map(), taken = [...text];
      for (const id of Object.keys(C)) {
        const at = ([fx, fy]) => {
          const r = { x: m + fx * (W - 2 * m - w), y: top + fy * (bottom - top - h), w, h };
          return r.y < 0 || taken.some(t => hits(grow(r, gap), t)) ? null : r;
        };
        let r = null;
        for (const c of C[id]) if ((r = at(c))) break;
        for (let fy = 1; !r && fy >= -.001; fy -= .1) for (let fx = 0; !r && fx <= 1.001; fx += .125) r = at([fx, fy]);
        if (!r) return null;
        out.set($(id), r);
        taken.push(r);
      }
      return out;
    };
    // 10% smaller than the first version: they read as windows on a desk, not panels
    let w = phone ? Math.min(225, (W - 2 * m - 14) / 2 * .9) : clamp(W * .225, 225, 378);
    if (!phone) w = Math.min(w, ((bottom - top) * .43 - BAR - CAP) / .625 + 2);
    let got = null;
    for (let i = 0; i < 14; i++) {
      if ((got = fitAll(w, hOf(w)))) break;
      if (w <= (phone ? 132 : 190)) break;
      w = Math.max(phone ? 132 : 190, w * .93);
    }
    if (!got) {
      // Too little room for anything tidy: keep them on screen in the first spots, overlapping if they must
      got = new Map();
      for (const id of Object.keys(C)) {
        const [fx, fy] = C[id][0], h = hOf(w);
        got.set($(id), { x: m + fx * (W - 2 * m - w), y: Math.max(top, top + fy * (bottom - top - h)), w, h });
      }
    }
    for (const [el, r] of got) {
      el.style.width = `${Math.round(r.w)}px`;
      pos.set(el, { x: r.x, y: r.y, w: r.w, h: r.h });
      place(el, r.x, r.y);
    }

    // Skill medallions in the gaps, clear of the text, the windows and each other's labels
    const taken = [...text, ...[...got.values()].map(r => grow(r, phone ? 6 : 14))];
    const k = phone ? .7 : W < 1100 ? .84 : W >= 1400 ? 1.12 : 1;
    const max = phone ? 6 : W < 1100 ? 10 : 14;
    const clear = phone ? 6 : 14;
    let n = 0;
    meds.forEach(el => {
      const s = Math.round(el._base * k);
      el.hidden = false;
      el.style.width = el.style.height = `${s}px`;
      const lab = el.querySelector('.fl-l');
      const bw = Math.max(s, lab.offsetWidth), bh = s + (phone ? 14 : 18) + lab.offsetHeight;
      let r = null;
      if (n < max) {
        for (const [fx, fy] of PTS) {
          const c = { x: m + fx * (W - 2 * m - bw), y: top + fy * (bottom - top - bh), w: bw, h: bh };
          if (!taken.some(t => hits(grow(c, clear), t))) { r = c; break; }
        }
      }
      el.hidden = !r;
      if (!r) { pos.delete(el); return; }
      n++;
      taken.push(r);
      el._depth = s / 5;
      centreLabel(el);
      const x = r.x + (bw - s) / 2;
      pos.set(el, { x, y: r.y, w: s, h: bh });
      place(el, x, r.y);
    });
  }

  /* ---------- Drag, throw and tidy up ---------- */
  const front = el => {
    if (Z >= 40) {
      Z = 10;
      [...pws, ...meds].filter(e => e.style.zIndex).sort((a, b) => a.style.zIndex - b.style.zIndex).forEach(e => { e.style.zIndex = ++Z; });
    }
    el.style.zIndex = ++Z;
  };
  const bounds = el => { const p = pos.get(el); return { x0: 2, x1: Math.max(2, W - p.w - 2), y0: 2, y1: Math.max(2, H - p.h - 2) }; };
  const glides = new Map();
  const stopGlide = el => { cancelAnimationFrame(glides.get(el)); glides.delete(el); };
  function glide(el, vx, vy) {
    let last = performance.now();
    const f = now => {
      const dt = Math.min(32, now - last);
      last = now;
      const p = pos.get(el), b = bounds(el);
      let x = p.x + vx * dt, y = p.y + vy * dt;
      if (x < b.x0 || x > b.x1) { vx = -vx * .45; x = clamp(x, b.x0, b.x1); }
      if (y < b.y0 || y > b.y1) { vy = -vy * .45; y = clamp(y, b.y0, b.y1); }
      place(el, x, y);
      const fr = Math.pow(.994, dt);
      vx *= fr; vy *= fr;
      if (Math.hypot(vx, vy) > .02) glides.set(el, requestAnimationFrame(f)); else glides.delete(el);
    };
    glides.set(el, requestAnimationFrame(f));
  }
  function draggable(el, onTap) {
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || open || busy || el.classList.contains('max')) return;
      if (e.target.closest('button, a')) return;
      const p = pos.get(el);
      if (!p) return;
      e.preventDefault();
      stopGlide(el);
      const id = e.pointerId, sx = e.clientX, sy = e.clientY, ox = p.x, oy = p.y;
      let dragging = false, lx = sx, ly = sy, lt = e.timeStamp, vx = 0, vy = 0;
      const move = ev => {
        if (ev.pointerId !== id) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!dragging) {
          if (Math.hypot(dx, dy) < 5) return;
          dragging = true;
          el.classList.add('drag');
          if (el._fy !== undefined) holdGlide(el);
          front(el);
        }
        const b = bounds(el);
        place(el, clamp(ox + dx, b.x0, b.x1), clamp(oy + dy, b.y0, b.y1));
        const dt = Math.max(1, ev.timeStamp - lt);
        vx = .7 * vx + .3 * ((ev.clientX - lx) / dt);
        vy = .7 * vy + .3 * ((ev.clientY - ly) / dt);
        lx = ev.clientX; ly = ev.clientY; lt = ev.timeStamp;
      };
      const up = ev => {
        if (ev.pointerId !== id) return;
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        if (!dragging) { if (ev.type === 'pointerup') onTap(); return; }
        el.classList.remove('drag');
        if (el._fy !== undefined) queueGlide(el, 1200);
        tidy.hidden = false;
        const speed = Math.hypot(vx, vy);
        if (!reduced() && ev.type === 'pointerup' && ev.timeStamp - lt < 90 && speed > .15) {
          const c = Math.min(1, 2.6 / speed);
          glide(el, vx * c, vy * c);
        }
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
  }
  pws.forEach(w => draggable(w, () => openView(w.id)));
  // A skill opens the project that used it, or the resume, where the full skills list is
  meds.forEach(md => draggable(md, () => openView(md.dataset.sig || 'resume')));

  tidy.addEventListener('click', () => {
    [...glides.keys()].forEach(stopGlide);
    desk.classList.add('settle');
    layout();
    setTimeout(() => desk.classList.remove('settle'), 900);
    tidy.hidden = true;
    desk.focus({ preventScroll: true });
  });

  /* ---------- Depth: things drift against the pointer, nearer ones more ---------- */
  // Runs only while the pointer moves and the drift settles. It writes `translate` on layers the
  // browser already composites (will-change), so each frame is a GPU update with no repaint.
  let ptx = 0, pty = 0, pcx = 0, pcy = 0, praf = 0, plast = 0;
  function parallax(now) {
    praf = 0;
    if (open) return;
    const dt = Math.min(64, now - (plast || now)) / 1000;
    plast = now;
    const k = 1 - Math.exp(-dt * 2.2);
    pcx += (ptx - pcx) * k;
    pcy += (pty - pcy) * k;
    for (const el of pos.keys()) {
      if (!el._mv || el.classList.contains('drag')) continue;
      const dp = el._depth || 6;
      el._mv.style.translate = `${(-pcx * dp).toFixed(2)}px ${(-pcy * dp).toFixed(2)}px`;
    }
    if (Math.abs(ptx - pcx) + Math.abs(pty - pcy) > .0005) praf = requestAnimationFrame(parallax);
    else plast = 0;
  }
  desk.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced() || open) return;
    ptx = e.clientX / innerWidth - .5;
    pty = e.clientY / innerHeight - .5;
    if (!praf) praf = requestAnimationFrame(parallax);
  });

  /* ---------- Hover: a project, its medallions and the band light up together ---------- */
  const hot = sig => {
    if (UK.sig) UK.sig(sig || 'base');
    meds.forEach(md => md.classList.toggle('on', !!sig && md.dataset.sig === sig));
    pws.forEach(w => w.classList.toggle('hot', !!sig && w.dataset.sig === sig));
  };
  // A short pause before reacting, so sweeping the pointer across the desk doesn't make the band
  // re-engrave itself over and over
  let hoverT = 0, lastPX = -1, lastPY = -1;
  addEventListener('pointermove', e => { lastPX = e.clientX; lastPY = e.clientY; }, { passive: true });
  // Ignored while a window opens or closes: the zoom briefly takes the pointer off the window,
  // and reacting to that would swap the band's engraving twice for nothing
  const hotSoon = sig => { if (busy) return; clearTimeout(hoverT); hoverT = setTimeout(() => { if (!open && !busy) hot(sig); }, 160); };
  // After a window closes, match the highlight to whatever is under the pointer now
  const hotUnderPointer = () => {
    if (open || lastPX < 0) return;
    const el = document.elementFromPoint(lastPX, lastPY), t = el && el.closest('.pw, .fl-i');
    hot(t ? t.dataset.sig || null : null);
  };
  const hoverable = (el, sig) => {
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !open && !el.classList.contains('drag')) hotSoon(sig || null); });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hotSoon(null); });
  };
  pws.forEach(w => {
    hoverable(w, w.dataset.sig);
    const b = w.querySelector('.win-open');
    b.addEventListener('click', () => openView(w.id));
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) hot(w.dataset.sig); });
    b.addEventListener('blur', () => hot(null));
  });
  meds.forEach(md => {
    hoverable(md, md.dataset.sig);
    md.addEventListener('pointerenter', () => centreLabel(md));
    md.addEventListener('pointerleave', () => centreLabel(md));
  });

  /* ---------- Windows: glide, then settle sharp ---------- */
  // A window carries text, and text on a moving GPU layer is drawn from one cached image slid by
  // fractions of a pixel (Chromium keeps the first raster for the whole animation), which softens it.
  // So each window drifts in a slow eased glide on the compositor, then comes to rest on a whole
  // device pixel and drops its layer, where the browser redraws the text at full sharpness.
  // The skill tiles carry no text, so they float continuously (site.css).
  const glideOk = () => !reduced() && !open && !document.hidden;
  function holdGlide(w) {
    clearTimeout(w._gt);
    if (w._ga) {
      w._fy = snap(new DOMMatrixReadOnly(getComputedStyle(w).transform).m42);
      w._ga.cancel(); w._ga = null;
      w.style.transform = w._fy ? `translate(0, ${w._fy}px)` : '';
      w.style.willChange = '';
    }
  }
  function queueGlide(w, wait) {
    clearTimeout(w._gt);
    w._gt = setTimeout(() => glide1(w), wait);
  }
  function glide1(w) {
    if (!glideOk() || w.classList.contains('drag')) { queueGlide(w, 1500); return; }
    const amp = parseFloat(w.style.getPropertyValue('--amp')) || 11;
    const to = snap(w._dir * amp * (.7 + Math.random() * .3)), from = w._fy;
    w._dir = -w._dir;
    w.style.willChange = 'transform';
    w.style.transform = `translate(0, ${to}px)`;
    w._ga = w.animate([{ transform: `translate3d(0, ${from}px, 0)` }, { transform: `translate3d(0, ${to}px, 0)` }],
      { duration: 2800 + Math.random() * 1200, easing: 'cubic-bezier(.45, 0, .55, 1)' });
    w._ga.onfinish = () => {
      w._ga = null; w._fy = to;
      w.style.willChange = '';
      queueGlide(w, 1300 + Math.random() * 1700);
    };
  }
  pws.forEach((w, i) => { w._fy = 0; w._dir = i % 2 ? 1 : -1; });

  /* ---------- Open, maximise, minimise, close ---------- */
  let open = null, pushed = false, busy = false, lastFocus = null, keys = false;
  // Keyboard users get focus moved onto buttons; pointer users get no stray focus rings
  addEventListener('keydown', e => { if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') keys = true; }, true);
  addEventListener('pointerdown', () => { keys = false; }, true);
  sheets.forEach(s => { s.tabIndex = -1; });
  const tabs = [...nav.querySelectorAll('[data-view]')];
  const bg = [nav, hero, floats, foot, $('band-box'), ...pws];
  const want = () => { const h = decodeURIComponent(location.hash.slice(1)); return IDS.includes(h) ? h : null; };

  function apply(next) {
    const prev = open;
    if (prev) {
      const el = $(prev);
      if (el.classList.contains('pw')) {
        el.classList.remove('max');
        el.querySelector('.stage').inert = true;
        el.removeAttribute('role');
        el.removeAttribute('aria-modal');
        el.removeAttribute('tabindex');
      } else el.hidden = true;
    }
    if (next) {
      const el = $(next);
      if (el.classList.contains('pw')) {
        el.classList.add('max');
        el.querySelector('.stage').inert = false;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.tabIndex = -1;
      } else el.hidden = false;
      el.querySelector('.win-body').scrollTop = 0;
    }
    open = next;
    scrim.hidden = !next;
    root.classList.toggle('modal', !!next);
    bg.forEach(b => { b.inert = !!next && b.id !== next; });
    const tab = next === 'resume' || next === 'contact' ? next : 'projects';
    tabs.forEach(a => (a.dataset.view === tab && a.closest('.tabs') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.title = next ? `${TITLES[next]}, Utkarsh Singh` : 'Utkarsh Singh, AI engineer';
    window.dispatchEvent(new CustomEvent('viewchange', { detail: next || 'projects' }));
  }

  function settleFocus(prev, next) {
    if (next) {
      const el = $(next);
      (keys ? el.querySelector('.win-close') : el).focus({ preventScroll: true });
      return;
    }
    const usable = lastFocus && lastFocus !== document.body && lastFocus.isConnected && !lastFocus.closest('[inert]');
    const back = !keys ? desk : usable ? lastFocus : prev && $(prev).classList.contains('pw') ? $(prev).querySelector('.win-open') : desk;
    lastFocus = null;
    back.focus({ preventScroll: true });
  }

  function route(animate = true) {
    const next = want();
    if (next === open) return;
    const prev = open;
    clearTimeout(hoverT);
    const els = [prev, next].filter(Boolean).map($);
    if (animate && document.startViewTransition && !reduced()) {
      busy = true;
      els.forEach(el => { el.style.viewTransitionName = `vt-${el.id}`; });
      const t = document.startViewTransition(() => apply(next));
      t.updateCallbackDone.then(() => settleFocus(prev, next), () => {});
      t.finished.finally(() => { els.forEach(el => { el.style.viewTransitionName = ''; }); busy = false; if (!next) hotUnderPointer(); });
    } else {
      apply(next);
      settleFocus(prev, next);
      if (animate && next && !reduced()) {
        $(next).animate([{ opacity: 0, scale: '.97' }, { opacity: 1, scale: '1' }], { duration: 260, easing: ease });
      }
    }
  }

  function openView(id) {
    if (busy || open === id || !IDS.includes(id)) return;
    lastFocus = document.activeElement;
    location.hash = id;
  }
  function closeView() {
    if (!open || busy) return;
    if (pushed) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); route(); }
  }

  addEventListener('hashchange', () => {
    pushed = !!want();
    if (pushed && !open && !lastFocus) lastFocus = document.activeElement;
    route();
  });
  document.querySelectorAll('.win-close').forEach(b => b.addEventListener('click', closeView));
  scrim.addEventListener('click', closeView);
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) { e.preventDefault(); closeView(); } });
  tabs.forEach(a => {
    if (a.dataset.view !== 'projects') return;
    a.addEventListener('click', e => { e.preventDefault(); closeView(); });
  });

  /* ---------- Start ---------- */
  let rT = 0;
  addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(() => { [...glides.keys()].forEach(stopGlide); layout(); tidy.hidden = true; }, 120);
  });
  layout();
  desk.classList.add('ready');
  const first = want();
  if (!reduced()) {
    [...pws, ...meds].filter(el => !el.hidden && el.id !== first).forEach((el, i) => {
      el.animate([{ opacity: 0, scale: '.9' }, { opacity: 1, scale: '1' }], { duration: 750, delay: 150 + i * 70, easing: ease, fill: 'backwards' });
    });
  }
  route(false);
  pws.forEach((w, i) => queueGlide(w, 300 + i * 700));
  window.addEventListener('viewchange', e => {
    pws.forEach(w => { if (e.detail === 'projects') { if (!w._ga) queueGlide(w, 900); } else holdGlide(w); });
  });
  if (document.fonts) document.fonts.ready.then(() => { if (tidy.hidden) layout(); });
}
