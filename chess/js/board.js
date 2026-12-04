/* Tahta: çizim, animasyon, girdi (tıkla/sürükle), oklar, yüz yüze döndürme. */
export function createBoard({ E, els, hooks }) {
  const { frame, inner, cells: cellsEl, pieces: piecesEl, ann } = els;
  const cells = [], pieceAt = new Map();
  let orientation = 'w', face = false, coords = true;
  let sel = null, drag = null, annDrag = null, annotations = [], hint = null, hintTimer = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (let i = 0; i < 64; i++) {
    const c = document.createElement('div'); c.className = 'cell';
    cellsEl.appendChild(c); cells.push(c);
  }

  const topColor = () => orientation === 'w' ? 'b' : 'w';
  function sqToDisplay(sq) {
    const r = sq >> 4, f = sq & 15;
    return orientation === 'w' ? { row: r, col: f } : { row: 7 - r, col: 7 - f };
  }
  function displayToSq(row, col) { return orientation === 'w' ? row * 16 + col : (7 - row) * 16 + (7 - col); }

  function updateCells() {
    for (let i = 0; i < 64; i++) {
      const row = i >> 3, col = i & 7, sq = displayToSq(row, col), c = cells[i];
      c.dataset.sq = sq;
      c.classList.toggle('light', ((sq >> 4) + (sq & 15)) % 2 === 0);
      c.classList.toggle('dark', ((sq >> 4) + (sq & 15)) % 2 !== 0);
      c.querySelectorAll('.coord').forEach(x => x.remove());
      if (coords) {
        if (row === 7) { const s = document.createElement('span'); s.className = 'coord file'; s.textContent = 'abcdefgh'[sq & 15]; c.appendChild(s); }
        if (col === 0) { const s = document.createElement('span'); s.className = 'coord rank'; s.textContent = 8 - (sq >> 4); c.appendChild(s); }
      }
    }
    inner.classList.toggle('no-coords', !coords);
  }

  function setPos(el, sq) {
    const d = sqToDisplay(sq);
    const tf = `translate(${d.col * 100}%,${d.row * 100}%)`;
    el.style.setProperty('--tf', tf); el.style.transform = tf; el.dataset.sq = sq;
  }
  function applyRot(el, p) {
    const col = E.colorOf(p) === E.W ? 'w' : 'b';
    el.classList.toggle('rot', face && col === topColor());
  }
  function makePieceEl(p, sq, spawn, delay) {
    const el = document.createElement('div');
    el.className = 'piece ' + (E.colorOf(p) === E.W ? 'w' : 'b') + (spawn ? ' spawn' : '');
    if (spawn) el.style.animationDelay = delay + 'ms';
    el.dataset.p = p;
    el.innerHTML = `<svg><use href="#pc-${E.SYM[E.typeOf(p)]}"/></svg>`;
    applyRot(el, p); setPos(el, sq);
    piecesEl.appendChild(el); pieceAt.set(sq, el);
    return el;
  }
  function rebuild(grid, spawn = false) {
    piecesEl.innerHTML = ''; pieceAt.clear();
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = grid[s]; if (!p) continue;
      const d = sqToDisplay(s);
      makePieceEl(p, s, spawn && !reduceMotion, d.row * 36 + d.col * 14);
    }
  }
  function reposition() { for (const [sq, el] of pieceAt) setPos(el, sq); }

  /* Hamle animasyonu: taşı kaydır, alınan taşı soldur, rok kalesini taşı, terfiyi değiştir */
  function applyMove(m) {
    const us = E.colorOf(m.piece);
    const capSq = (m.flags & E.FLAGS.EP) ? m.to + (us === E.W ? 16 : -16) : m.to;
    const capEl = pieceAt.get(capSq), el = pieceAt.get(m.from);
    if (capEl && capEl !== el) {
      pieceAt.delete(capSq);
      capEl.classList.add('captured');
      setTimeout(() => capEl.remove(), 220);
    }
    if (el) {
      pieceAt.delete(m.from);
      if (m.promo) {
        const np = us | m.promo;
        el.dataset.p = np;
        el.querySelector('use').setAttribute('href', '#pc-' + E.SYM[m.promo]);
        applyRot(el, np);
        el.classList.add('promo-pop');
        setTimeout(() => el.classList.remove('promo-pop'), 450);
      }
      setPos(el, m.to); pieceAt.set(m.to, el);
    }
    const moveRook = (rf, rt) => {
      const r = pieceAt.get(rf);
      if (r) { pieceAt.delete(rf); setPos(r, rt); pieceAt.set(rt, r); }
    };
    if (m.flags & E.FLAGS.KC) moveRook(...(us === E.W ? [119, 117] : [7, 5]));
    if (m.flags & E.FLAGS.QC) moveRook(...(us === E.W ? [112, 115] : [0, 3]));
  }

  function refresh() {
    const st = hooks.state();
    if (!st.interactive) sel = null;
    if (sel != null) {
      const p = st.grid[sel];
      if (!p || E.colorOf(p) !== (st.turn === 'w' ? E.W : E.B)) sel = null;
    }
    const targets = sel != null ? hooks.legalFrom(sel) : [];
    for (const c of cells) {
      const sq = +c.dataset.sq;
      c.classList.toggle('hl-last', !!st.last && (sq === st.last.from || sq === st.last.to));
      c.classList.toggle('hl-sel', sel === sq);
      c.classList.toggle('hl-check', sq === st.checkSq);
      let dot = false, cap = false;
      for (const m of targets) if (m.to === sq) {
        if (st.grid[sq] || (m.flags & E.FLAGS.EP)) cap = true; else dot = true;
        break;
      }
      c.classList.toggle('hl-dot', dot);
      c.classList.toggle('hl-cap', cap);
      c.classList.toggle('hl-hover', !!drag && drag.moved && drag.hover === sq);
    }
    frame.classList.toggle('review-lock', !st.live);
  }

  /* ---- Ok / halka katmanı ---- */
  function xy(sq) { const d = sqToDisplay(sq); return { x: d.col * 100 + 50, y: d.row * 100 + 50 }; }
  function renderAnn() {
    const list = annotations.slice();
    if (annDrag && annDrag.hover != null && annDrag.hover !== annDrag.from)
      list.push({ from: annDrag.from, to: annDrag.hover, preview: true });
    if (hint) list.push({ ...hint, hint: true });
    let out = '';
    for (const a of list) {
      const col = a.hint ? '#3FA37C' : '#E4B04A';
      const marker = a.hint ? 'ahE' : 'ahG';
      const op = a.preview ? '.55' : '.9';
      if (a.from === a.to) {
        const p = xy(a.from);
        out += `<circle cx="${p.x}" cy="${p.y}" r="42" fill="none" stroke="${col}" stroke-width="7" opacity="${op}"/>`;
      } else {
        const p = xy(a.from), q = xy(a.to);
        const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        out += `<line x1="${p.x + ux * 30}" y1="${p.y + uy * 30}" x2="${q.x - ux * 34}" y2="${q.y - uy * 34}" stroke="${col}" stroke-width="9" stroke-linecap="round" marker-end="url(#${marker})" opacity="${op}"/>`;
      }
    }
    ann.innerHTML = out;
  }
  function toggleAnn(from, to) {
    const i = annotations.findIndex(a => a.from === from && a.to === to);
    if (i >= 0) annotations.splice(i, 1); else annotations.push({ from, to });
  }
  function clearAnn() { annotations = []; renderAnn(); }
  function setHint(from, to) {
    hint = { from, to }; renderAnn();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(clearHint, 2600);
  }
  function clearHint() { hint = null; clearTimeout(hintTimer); renderAnn(); }

  /* ---- Girdi ---- */
  function eventSq(ev) {
    const r = inner.getBoundingClientRect();
    const x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) return null;
    return displayToSq(Math.min(7, Math.floor(y / r.height * 8)), Math.min(7, Math.floor(x / r.width * 8)));
  }
  frame.addEventListener('contextmenu', e => e.preventDefault());

  frame.addEventListener('pointerdown', ev => {
    const sq = eventSq(ev); if (sq == null) return;
    if (ev.button === 2) {
      annDrag = { from: sq, hover: sq };
      frame.setPointerCapture(ev.pointerId); ev.preventDefault();
      return;
    }
    if (ev.button !== 0) return;
    clearAnn(); clearHint();
    const st = hooks.state();
    if (!st.interactive) { sel = null; refresh(); return; }
    const p = st.grid[sq];
    const mine = p && E.colorOf(p) === (st.turn === 'w' ? E.W : E.B);
    if (sel != null && sel !== sq) {
      const ts = hooks.legalFrom(sel);
      if (ts.some(m => m.to === sq)) {
        const from = sel; sel = null;
        hooks.tryMove(from, sq); refresh(); return;
      }
    }
    if (mine) {
      const wasSel = sel === sq;
      sel = sq;
      drag = { from: sq, el: pieceAt.get(sq), x0: ev.clientX, y0: ev.clientY, moved: false, hover: sq, wasSel };
      frame.setPointerCapture(ev.pointerId);
      refresh();
    } else { sel = null; refresh(); }
  });

  frame.addEventListener('pointermove', ev => {
    if (annDrag) { annDrag.hover = eventSq(ev); renderAnn(); return; }
    if (!drag || !drag.el) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) > 6) {
      drag.moved = true; drag.el.classList.add('drag');
    }
    if (drag.moved) {
      const r = inner.getBoundingClientRect(), w = r.width / 8;
      drag.el.style.transform = `translate(${ev.clientX - r.left - w / 2}px,${ev.clientY - r.top - w / 2}px)`;
      drag.hover = eventSq(ev);
      refresh();
    }
  });

  frame.addEventListener('pointerup', ev => {
    if (annDrag) {
      const a = annDrag; annDrag = null;
      const to = eventSq(ev);
      if (to != null) toggleAnn(a.from, to);
      renderAnn(); return;
    }
    if (!drag) return;
    const d = drag; drag = null;
    if (d.el) d.el.classList.remove('drag');
    if (d.moved) {
      if (d.el) setPos(d.el, d.from); // yerine döner; hamle geçerliyse app kaydırır
      const to = eventSq(ev);
      if (to != null && to !== d.from) {
        const ts = hooks.legalFrom(d.from);
        if (ts.some(m => m.to === to)) { sel = null; hooks.tryMove(d.from, to); }
      }
    } else if (d.wasSel) { sel = null; } // seçili taşa tekrar tıkla: seçimi kaldır
    refresh();
  });

  frame.addEventListener('pointercancel', () => {
    if (drag && drag.el) { drag.el.classList.remove('drag'); setPos(drag.el, drag.from); }
    drag = null; annDrag = null; renderAnn(); refresh();
  });

  updateCells();

  return {
    rebuild, applyMove, refresh, renderAnn, clearAnn, setHint, clearHint,
    clearSel() { sel = null; refresh(); },
    setCoords(v) { coords = v; updateCells(); },
    setFace(v) { face = v; for (const [, el] of pieceAt) applyRot(el, +el.dataset.p); refresh(); },
    setOrientation(o) {
      orientation = o; updateCells(); reposition();
      for (const [, el] of pieceAt) applyRot(el, +el.dataset.p);
      renderAnn(); refresh();
    },
    orientation: () => orientation,
    topColor
  };
}