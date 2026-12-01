/* Diagram-to-code demo: a scan reads a BPMN diagram and the process code is written out.
   The code is generated from the diagram's structure here; it illustrates the task the
   fine-tuned model performs from an image. */
{
  'use strict';
  const { live, view: shown, reduced } = window.UK;
  const $ = id => document.getElementById(id);
  const plate = $('dg');
  if (plate) {
    const NS = 'http://www.w3.org/2000/svg';
    const D = [
      {
        id: 'invoice_approval',
        nodes: [
          { id: 'start', type: 'startEvent', name: 'New invoice', x: 52, y: 150 },
          { id: 'check', type: 'task', name: 'Check invoice', x: 166, y: 150 },
          { id: 'gw_amount', type: 'exclusiveGateway', name: 'Over €5,000?', x: 304, y: 150 },
          { id: 'approve', type: 'userTask', name: 'Manager approval', x: 444, y: 70 },
          { id: 'pay', type: 'serviceTask', name: 'Pay invoice', x: 594, y: 150 },
          { id: 'end', type: 'endEvent', name: 'Invoice paid', x: 716, y: 150 },
        ],
        flows: [['start', 'check'], ['check', 'gw_amount'], ['gw_amount', 'approve', 'Yes'], ['gw_amount', 'pay', 'No'], ['approve', 'pay'], ['pay', 'end']],
      },
      {
        id: 'support_ticket',
        nodes: [
          { id: 'start', type: 'startEvent', name: 'Ticket opened', x: 52, y: 150 },
          { id: 'classify', type: 'task', name: 'Classify ticket', x: 166, y: 150 },
          { id: 'gw_known', type: 'exclusiveGateway', name: 'Known issue?', x: 304, y: 150 },
          { id: 'send_fix', type: 'task', name: 'Send known fix', x: 444, y: 70 },
          { id: 'investigate', type: 'userTask', name: 'Investigate', x: 444, y: 230 },
          { id: 'reply', type: 'task', name: 'Reply to customer', x: 594, y: 150 },
          { id: 'end', type: 'endEvent', name: 'Resolved', x: 716, y: 150 },
        ],
        flows: [['start', 'classify'], ['classify', 'gw_known'], ['gw_known', 'send_fix', 'Yes'], ['gw_known', 'investigate', 'No'],
          ['send_fix', 'reply'], ['investigate', 'reply'], ['reply', 'end']],
      },
      {
        id: 'order_fulfilment',
        nodes: [
          { id: 'start', type: 'startEvent', name: 'Order placed', x: 48, y: 150 },
          { id: 'check_stock', type: 'task', name: 'Check stock', x: 154, y: 150 },
          { id: 'split', type: 'parallelGateway', name: '', x: 272, y: 150 },
          { id: 'pick', type: 'userTask', name: 'Pick and pack', x: 380, y: 72 },
          { id: 'invoice', type: 'serviceTask', name: 'Send invoice', x: 380, y: 228 },
          { id: 'join', type: 'parallelGateway', name: '', x: 488, y: 150 },
          { id: 'ship', type: 'task', name: 'Ship order', x: 600, y: 150 },
          { id: 'end', type: 'endEvent', name: 'Delivered', x: 718, y: 150 },
        ],
        flows: [['start', 'check_stock'], ['check_stock', 'split'], ['split', 'pick'], ['split', 'invoice'], ['pick', 'join'],
          ['invoice', 'join'], ['join', 'ship'], ['ship', 'end']],
      },
    ];

    const TW = 116, TH = 56, ER = 18, GR = 24;
    const isTask = t => /task$/i.test(t);
    const isGw = t => /Gateway$/.test(t);
    const half = n => (isTask(n.type) ? [TW / 2, TH / 2] : isGw(n.type) ? [GR, GR] : [ER, ER]);
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const el = (tag, attrs, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    };
    const wrap = s => {
      const out = [];
      for (const w of s.split(' ')) {
        const l = out[out.length - 1];
        if (l && (l + ' ' + w).length <= 14) out[out.length - 1] = l + ' ' + w; else out.push(w);
      }
      return out;
    };

    const svg = $('dg-svg'), code = $('dg-code'), status = $('dg-status'), view = $('dg-view');
    // The minimised window: the same diagram being read, and the newest lines of code, at full size
    const dm = plate.closest('.pw') && plate.closest('.pw').querySelector('.dg-mini');
    const msvg = dm && dm.querySelector('svg'), mcode = dm && dm.querySelector('.mi-code');
    let mscan = null;
    const markRead = sel => [svg, msvg].forEach(t => { const g = t && t.querySelector(sel); if (g) g.classList.add('read'); });
    const readAll = () => [svg, msvg].forEach(t => t && t.querySelectorAll('.el, .flow').forEach(g => g.classList.add('read')));
    const scans = f => [scanLine, mscan].forEach(l => l && f(l));
    // On narrow screens the diagram scrolls sideways; keep the part being read in view
    const follow = vx => {
      if (view.scrollWidth <= view.clientWidth + 2) return;
      const px = (vx / 760) * (svg.clientWidth || svg.getBoundingClientRect().width);
      view.scrollLeft = px - view.clientWidth / 2;
    };
    let cur = 0, runId = 0, scanLine = null;

    function route(a, b) {
      const [aw, ah] = half(a), [bw, bh] = half(b);
      if (a.y === b.y) return { pts: [[a.x + aw, a.y], [b.x - bw, b.y]], vertical: false };
      const dir = b.y < a.y ? -1 : 1;
      if (isGw(a.type)) return { pts: [[a.x, a.y + dir * ah], [a.x, b.y], [b.x - bw, b.y]], vertical: true };
      return { pts: [[a.x + aw, a.y], [b.x, a.y], [b.x, b.y - dir * bh]], vertical: false };
    }

    function drawInto(target, d) {
      target.replaceChildren();
      const byId = Object.fromEntries(d.nodes.map(n => [n.id, n]));
      d.flows.forEach(([s, t, name], i) => {
        const a = byId[s], b = byId[t], { pts, vertical } = route(a, b);
        const g = el('g', { class: 'flow', 'data-ref': `f${i + 1}` }, target);
        el('path', { class: 'fl', d: 'M' + pts.map(p => p.join(',')).join('L') }, g);
        const [x2, y2] = pts[pts.length - 1], [x1, y1] = pts[pts.length - 2];
        const ang = Math.atan2(y2 - y1, x2 - x1), L = 8, W = 4;
        const p1 = [x2 - L * Math.cos(ang) + W * Math.sin(ang), y2 - L * Math.sin(ang) - W * Math.cos(ang)];
        const p2 = [x2 - L * Math.cos(ang) - W * Math.sin(ang), y2 - L * Math.sin(ang) + W * Math.cos(ang)];
        el('path', { class: 'ah', d: `M${x2},${y2}L${p1}L${p2}Z` }, g);
        if (name) {
          const [sx, sy] = pts[0];
          const t = vertical
            ? el('text', { class: 'lbl', x: sx - 8, y: (sy + pts[1][1]) / 2 + 4, 'text-anchor': 'end' }, g)
            : el('text', { class: 'lbl', x: sx + 10, y: sy - 8 }, g);
          t.textContent = name;
        }
      });
      d.nodes.forEach(n => {
        const g = el('g', { class: `el ${n.type === 'endEvent' ? 'end' : ''}`, 'data-ref': n.id }, target);
        if (isTask(n.type)) {
          el('rect', { class: 'shape', x: n.x - TW / 2, y: n.y - TH / 2, width: TW, height: TH, rx: 8 }, g);
          const lines = wrap(n.name);
          lines.forEach((ln, i) => {
            const t = el('text', { x: n.x, y: n.y + (i - (lines.length - 1) / 2) * 16 + 4.5, 'text-anchor': 'middle' }, g);
            t.textContent = ln;
          });
          const mx = n.x - TW / 2 + 13, my = n.y - TH / 2 + 12;
          if (n.type === 'userTask') {
            el('circle', { class: 'mark', cx: mx, cy: my - 1, r: 3 }, g);
            el('path', { class: 'mark', d: `M${mx - 5},${my + 7}a5,5 0 0 1 10,0` }, g);
          } else if (n.type === 'serviceTask') {
            el('circle', { class: 'mark', cx: mx, cy: my + 1, r: 4.5, 'stroke-dasharray': '2.2 1.4' }, g);
            el('circle', { class: 'mark', cx: mx, cy: my + 1, r: 1.6 }, g);
          }
        } else if (isGw(n.type)) {
          el('path', { class: 'shape', d: `M${n.x},${n.y - GR}L${n.x + GR},${n.y}L${n.x},${n.y + GR}L${n.x - GR},${n.y}Z` }, g);
          const k = 8;
          el('path', {
            class: 'mark',
            d: n.type === 'parallelGateway'
              ? `M${n.x - k},${n.y}H${n.x + k}M${n.x},${n.y - k}V${n.y + k}`
              : `M${n.x - k * .7},${n.y - k * .7}L${n.x + k * .7},${n.y + k * .7}M${n.x + k * .7},${n.y - k * .7}L${n.x - k * .7},${n.y + k * .7}`,
          }, g);
          if (n.name) { const t = el('text', { class: 'lbl', x: n.x + 16, y: n.y - 30 }, g); t.textContent = n.name; }
        } else {
          el('circle', { class: 'shape', cx: n.x, cy: n.y, r: ER }, g);
          const t = el('text', { class: 'lbl', x: n.x, y: n.y + ER + 18, 'text-anchor': 'middle' }, g);
          t.textContent = n.name;
        }
      });
      return el('line', { class: 'scan', x1: 0, x2: 0, y1: 8, y2: 292 }, target);
    }

    function drawDiagram(d) {
      scanLine = drawInto(svg, d);
      mscan = msvg ? drawInto(msvg, d) : null;
    }

    // Code lines as structured tokens, rendered with highlighting
    const open = (indent, tag, attrs, self, ref) => ({ indent, tag, attrs, self, ref });
    function lines(d) {
      const L = [];
      L.push({ raw: '<span class="at">&lt;?xml version="1.0" encoding="UTF-8"?&gt;</span>' });
      L.push({ raw: '<span class="tg">&lt;definitions</span>' });
      L.push({ raw: '    <span class="at">xmlns</span>=<span class="vl">"http://www.omg.org/spec/BPMN/20100524/MODEL"</span>' });
      L.push({ raw: `    <span class="at">id</span>=<span class="vl">"defs_${esc(d.id)}"</span>` });
      L.push({ raw: '    <span class="at">targetNamespace</span>=<span class="vl">"http://bpmn.io/schema/bpmn"</span><span class="tg">&gt;</span>' });
      L.push(open('  ', 'process', [['id', d.id], ['isExecutable', 'false']], false));
      const nodes = d.nodes.slice().sort((a, b) => (a.x - half(a)[0]) - (b.x - half(b)[0]) || a.y - b.y);
      nodes.forEach(n => L.push({ ...open('    ', n.type, [['id', n.id], ...(n.name ? [['name', n.name]] : [])], true, n.id), at: n.x - half(n)[0] }));
      d.flows.forEach(([s, t, name], i) => L.push({
        ...open('    ', 'sequenceFlow', [['id', `f${i + 1}`], ...(name ? [['name', name]] : []), ['sourceRef', s], ['targetRef', t]], true, `f${i + 1}`),
        flow: true,
      }));
      L.push({ raw: '  <span class="tg">&lt;/process&gt;</span>' });
      L.push({ raw: '<span class="tg">&lt;/definitions&gt;</span>' });
      return L.flatMap(fold);
    }
    const attrHtml = (l) => l.attrs.map(([k, v], i) => `${l.cont && !i ? '' : ' '}<span class="at">${k}</span>=<span class="vl">"${esc(v)}"</span>`).join('');
    const attrTxt = (l) => l.attrs.map(([k, v], i) => `${l.cont && !i ? '' : ' '}${k}="${esc(v)}"`).join('');
    const render = l => l.raw || (l.cont ? l.indent : `${l.indent}<span class="tg">&lt;${l.tag}</span>`) + attrHtml(l) +
      (l.open ? '' : `<span class="tg">${l.self ? ' /&gt;' : '&gt;'}</span>`);
    const plain = l => (l.raw ? l.raw.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
      : (l.cont ? l.indent : `${l.indent}<${l.tag}`) + attrTxt(l) + (l.open ? '' : (l.self ? ' />' : '>')));
    // Long elements break after id and name, as a formatter would
    const fold = l => {
      if (!l.attrs || plain(l).length <= 56) return [l];
      const head = l.attrs.filter(([k]) => k === 'id' || k === 'name'), rest = l.attrs.filter(([k]) => k !== 'id' && k !== 'name');
      if (!rest.length) return [l];
      return [{ ...l, attrs: head, open: true }, { ...l, attrs: rest, cont: true, indent: l.indent + '    ' }];
    };

    function emit(l, animate) {
      const s = document.createElement('span');
      s.className = 'ln';
      if (l.ref) s.dataset.ref = l.ref;
      s.innerHTML = render(l);
      if (animate) s.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 260, easing: 'linear' });
      code.appendChild(s);
      code.scrollTop = code.scrollHeight;
      if (mcode) {
        const m = s.cloneNode(true);
        mcode.appendChild(m);
        while (mcode.children.length > 4) mcode.firstElementChild.remove();
        if (animate) m.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 260, easing: 'linear' });
      }
    }

    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function read(i) {
      const id = ++runId, d = D[i], L = lines(d), anim = !reduced();
      cur = i;
      drawDiagram(d);
      code.replaceChildren();
      if (mcode) mcode.replaceChildren();
      const nodeCount = d.nodes.length, flowCount = d.flows.length;
      const done = () => {
        status.innerHTML = `<span><b>Well-formed BPMN 2.0</b>: ${nodeCount} elements, ${flowCount} flows</span><button class="btn" type="button" id="dg-copy">Copy code</button>`;
        $('dg-copy').addEventListener('click', async e => {
          const b = e.currentTarget;
          try { await navigator.clipboard.writeText(L.map(plain).join('\n')); b.textContent = 'Copied'; }
          catch (err) { b.textContent = 'Copy not available'; }
          setTimeout(() => { b.textContent = 'Copy code'; }, 2000);
        });
        cycle();
      };
      if (!anim) {
        L.forEach(l => emit(l, false));
        readAll();
        done();
        return;
      }
      status.textContent = 'Reading the diagram';
      const head = L.slice(0, 6), nodes = L.filter(l => l.ref && !l.flow), flows = L.filter(l => l.flow), tail = L.slice(-2);
      for (const l of head) { emit(l, true); await wait(70); if (id !== runId) return; }
      scans(l => l.classList.add('on'));
      const T = 2300, t0 = performance.now();
      let k = 0;
      await new Promise(res => {
        const f = now => {
          if (id !== runId) return res();
          const p = Math.min(1, (now - t0) / T), x = p * 760;
          scans(l => { l.setAttribute('x1', x); l.setAttribute('x2', x); });
          follow(x);
          while (k < nodes.length && nodes[k].at <= x) {
            emit(nodes[k], true);
            markRead(`.el[data-ref="${nodes[k].ref}"]`);
            k++;
          }
          if (p < 1) requestAnimationFrame(f); else res();
        };
        requestAnimationFrame(f);
      });
      if (id !== runId) return;
      scans(l => l.classList.remove('on'));
      follow(0);
      status.textContent = 'Connecting the flows';
      for (const l of flows) {
        emit(l, true);
        markRead(`.flow[data-ref="${l.ref}"]`);
        await wait(170); if (id !== runId) return;
      }
      for (const l of tail) { emit(l, true); await wait(70); if (id !== runId) return; }
      done();
    }

    // Two-way highlighting between shapes and code
    const hot = ref => {
      svg.querySelectorAll('.hot').forEach(e => e.classList.remove('hot'));
      code.querySelectorAll('.hot').forEach(e => e.classList.remove('hot'));
      if (!ref) return;
      const g = svg.querySelector(`[data-ref="${ref}"]`);
      if (g) g.classList.add('hot');
      const lns = code.querySelectorAll(`[data-ref="${ref}"]`);
      lns.forEach(x => x.classList.add('hot'));
      if (lns[0]) code.scrollTo({ top: lns[0].offsetTop - code.clientHeight / 2, behavior: reduced() ? 'auto' : 'smooth' });
    };
    svg.addEventListener('pointerover', e => { const g = e.target.closest('[data-ref]'); hot(g ? g.dataset.ref : null); });
    svg.addEventListener('pointerleave', () => hot(null));
    code.addEventListener('pointerover', e => {
      const l = e.target.closest('.ln[data-ref]');
      svg.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
      code.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
      if (l) {
        code.querySelectorAll(`[data-ref="${l.dataset.ref}"]`).forEach(x => x.classList.add('hot'));
        const g = svg.querySelector(`[data-ref="${l.dataset.ref}"]`);
        if (g) { g.classList.add('hot'); const b = g.getBBox(); follow(b.x + b.width / 2); }
      }
    });
    code.addEventListener('pointerleave', () => hot(null));

    const pick = i => {
      plate.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.d === i)));
      read(i);
    };
    plate.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => pick(+b.dataset.d)));
    $('dg-replay').addEventListener('click', () => read(cur));

    // While minimised on the desk the window keeps reading the next diagram, so it always shows
    // something happening. Once maximised it stays on whatever the visitor is looking at.
    let cycleT = 0;
    function cycle() {
      clearTimeout(cycleT);
      cycleT = setTimeout(() => {
        if (!reduced() && shown() === 'projects' && !document.hidden) pick((cur + 1) % D.length);
        else cycle();
      }, 4200);
    }

    // Show the finished result first, then play the reading once the window can be seen
    {
      const d = D[0];
      drawDiagram(d);
      lines(d).forEach(l => emit(l, false));
      readAll();
    }
    let played = false;
    live(plate, v => { if (v && !played) { played = true; read(0); } });
  }
}
