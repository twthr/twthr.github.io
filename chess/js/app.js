/* ================================================================
   HAMLE — uygulama: oyun akışı, saat, PGN/FEN, modallar, Lichess
================================================================ */
import { ChessEngine } from './engine.js';
import { createAI } from './ai.js';
import { createBoard } from './board.js';
import { createSound } from './sound.js';
import * as lichess from './lichess.js';

const $ = id => document.getElementById(id);
const E = ChessEngine();
const START = E.START;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Kalıcı durum ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- Ayarlar ---------- */
const THEMES = {
  ceviz:   { name: 'Ceviz',   L: '#F0D9B5', D: '#B58863', fA: '#7A5230', fB: '#553820' },
  turnuva: { name: 'Turnuva', L: '#EDE9D3', D: '#4E7B57', fA: '#33523F', fB: '#1E3428' },
  gece:    { name: 'Gece',    L: '#D7DEE8', D: '#64789B', fA: '#3A4A68', fB: '#242F46' }
};
const TCS = [
  { b: 60,  i: 0,  label: '1+0',   catTr: 'Bullet' },
  { b: 180, i: 2,  label: '3+2',   catTr: 'Blitz' },
  { b: 300, i: 0,  label: '5+0',   catTr: 'Blitz' },
  { b: 600, i: 0,  label: '10+0',  catTr: 'Rapid' },
  { b: 900, i: 10, label: '15+10', catTr: 'Rapid' },
  { b: 0,   i: 0,  label: '∞',     catTr: 'Süresiz', unlimited: true }
];
const DIFFS = [
  { label: 'Kolay',  depth: 2, time: 140,  random: 130 },
  { label: 'Orta',   depth: 3, time: 400,  random: 35 },
  { label: 'Zor',    depth: 4, time: 950,  random: 0 },
  { label: 'En Zor', depth: 5, time: 1700, random: 0 }
];
const MAT = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 };
const REASONS = {
  checkmate: 'Şah mat', stalemate: 'Pat — yasal hamle yok', fifty: '50 hamle kuralı',
  repetition: 'Üçlü konum tekrarı', material: 'Yetersiz materyal', timeout: 'Süre bitti',
  timeoutdraw: 'Süre bitti — rakipte mat materyali yok', resign: 'Terk', agreement: 'Karşılıklı anlaşma'
};

let S = Object.assign(
  { mode: 'ai', diff: 1, side: 'w', tcIdx: 3, theme: 'ceviz', coords: true, evalOn: true, autoFlip: false, sound: true },
  store.get('hamle.settings', {})
);
const saveS = () => store.set('hamle.settings', S);

/* ---------- Oyun durumu ---------- */
let mode = S.mode, userColor = 'w', tcIdx = S.tcIdx, baseFen = START;
let uiHist = [], evalByPly = [null];
let remaining = { w: 600000, b: 600000 }, started = false, over = false;
let winnerC = null, reasonC = null, resultStr = '*';
let review = null, promoPending = null, thinking = false, elapsed = 0;
let lastMove = null, epoch = 0, aiToken = 0;
let resignArmed = false, resignTimer = null, startArmed = false, startTimer = null, drawCool = false;
let lastTick = performance.now(), clockStrs = { w: '', b: '' }, lowTickSec = { w: -1, b: -1 };
let profile = null;

const tc = () => TCS[tcIdx];
const sound = createSound();
const sfx = sound.sfx;
const ai = createAI();

/* CSS display kuralları [hidden]'ı ezebildiği için göster/gizle yardımcısı */
function show(el, on) { el.hidden = !on; el.style.display = on ? '' : 'none'; }

/* ---------- Toast ---------- */
function toast(msg, type = 'info', opts = {}) {
  const box = $('toasts');
  while (box.children.length >= 4) box.firstChild.remove();
  const el = document.createElement('div'); el.className = 'toast ' + type;
  const icon = { info: 'i-info', success: 'i-check', warn: 'i-alert', error: 'i-alert' }[type];
  el.innerHTML = `<svg><use href="#${icon}"/></svg><div class="toast-body"><span></span></div>`;
  el.querySelector('span').textContent = msg;
  let gone = false;
  const dismiss = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  if (opts.actions) {
    const row = document.createElement('div'); row.className = 'toast-actions';
    opts.actions.forEach(a => {
      const b = document.createElement('button'); b.textContent = a.label; if (a.pri) b.className = 'pri';
      b.onclick = () => { dismiss(); a.fn && a.fn(); };
      row.appendChild(b);
    });
    el.querySelector('.toast-body').appendChild(row);
  }
  box.appendChild(el);
  if (!opts.sticky) setTimeout(dismiss, opts.dur || 4200);
  return dismiss;
}

/* ---------- Görünüm yardımcıları ---------- */
const viewPly = () => review === null ? uiHist.length : review;
function viewGrid() {
  if (review === null) return E.grid();
  return E.fenToGrid(review === 0 ? baseFen : uiHist[review - 1].fenAfter);
}
function viewLast() {
  const p = viewPly();
  if (!p) return null;
  const h = uiHist[p - 1];
  return { from: E.fromName(h.from), to: E.fromName(h.to) };
}
const interactive = () =>
  review === null && !over && !promoPending && (mode !== 'ai' || E.turn() === userColor);
const gameMoves = () => uiHist.map(h => ({ from: h.from, to: h.to, promotion: h.promo || undefined }));
const startPayload = () => ({ startFen: baseFen !== START ? baseFen : null, moves: gameMoves() });
const colorName = c => c === 'w' ? 'Beyaz' : 'Siyah';

/* ---------- Tahta ---------- */
const board = createBoard({
  E,
  els: { frame: $('boardFrame'), inner: $('boardInner'), cells: $('cells'), pieces: $('pieces'), ann: $('annSvg') },
  hooks: {
    state: () => ({
      grid: viewGrid(), last: viewLast(),
      checkSq: (review === null && E.inCheck()) ? E.kings()[E.turn() === 'w' ? E.W : E.B] : -1,
      interactive: interactive(), turn: E.turn(), live: review === null
    }),
    legalFrom: sq => E.legalFrom(sq),
    tryMove: (f, t) => tryMove(f, t)
  }
});

/* ---------- Oyuncu kartları ---------- */
function cardEls(card) {
  const q = s => card.querySelector(`[data-r="${s}"]`);
  return { avatar: q('avatar'), name: q('name'), role: q('role'), tray: q('tray'), mat: q('mat'), clock: q('clock'), time: q('time'), bar: q('bar') };
}
const topEls = cardEls($('cardTop')), botEls = cardEls($('cardBottom'));

function capturesUpTo(ply) {
  const out = { w: [], b: [] };
  for (let i = 0; i < ply; i++) {
    const h = uiHist[i];
    if (h.captured) out[h.mover].push(h.captured);
  }
  return out;
}
function fillCard(els, card, color, seat) {
  const isTop = seat === 'top';
  card.classList.toggle('seat-top', mode === 'face' && isTop);
  card.classList.toggle('active-turn', !over && E.turn() === color);
  let name, role = '', avatarHTML, avatarCls = 'avatar';
  if (mode === 'ai' && color !== userColor) {
    name = 'HAMLE Motoru'; role = DIFFS[S.diff].label;
    avatarHTML = '<svg><use href="#i-bot"/></svg>'; avatarCls += ' bot';
  } else if (mode === 'ai') {
    name = profile ? profile.username : 'Sen';
    role = profile && profile.title ? profile.title : 'Oyuncu';
    avatarHTML = profile ? profile.username[0].toUpperCase() : '<svg><use href="#i-user"/></svg>';
    if (color === 'b') avatarCls += ' dark';
  } else {
    name = colorName(color);
    role = mode === 'face' ? (isTop ? 'Üst taraf' : 'Alt taraf') : '';
    avatarHTML = `<span class="mini-piece ${color}"><svg><use href="#pc-k"/></svg></span>`;
    if (color === 'b') avatarCls += ' dark';
  }
  els.avatar.className = avatarCls;
  els.avatar.innerHTML = avatarHTML;
  els.avatar.classList.toggle('think-ring', thinking && mode === 'ai' && color !== userColor);
  els.name.textContent = name;
  els.role.textContent = role;
  const caps = capturesUpTo(viewPly());
  const mine = caps[color].sort((a, b) => MAT[E.typeOf(a)] - MAT[E.typeOf(b)]);
  els.tray.innerHTML = mine.map(p =>
    `<span class="mini-piece ${E.colorOf(p) === E.W ? 'w' : 'b'}"><svg><use href="#pc-${E.SYM[E.typeOf(p)]}"/></svg></span>`).join('');
  const sum = c => caps[c].reduce((s, p) => s + MAT[E.typeOf(p)], 0);
  const diff = sum(color) - sum(color === 'w' ? 'b' : 'w');
  els.mat.textContent = diff > 0 ? '+' + diff : '';
}
function renderCards() {
  const bottom = board.orientation(), top = bottom === 'w' ? 'b' : 'w';
  fillCard(topEls, $('cardTop'), top, 'top');
  fillCard(botEls, $('cardBottom'), bottom, 'bottom');
}

/* ---------- Saat ---------- */
function fmtClock(ms) {
  if (!isFinite(ms)) return '∞';
  const s = Math.max(0, ms / 1000);
  if (s < 10) return s.toFixed(1);
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}
function renderClocks() {
  const base = tc().unlimited ? 0 : tc().b * 1000;
  [[topEls, board.topColor()], [botEls, board.orientation()]].forEach(([els, c]) => {
    const ms = remaining[c];
    const str = fmtClock(ms);
    if (clockStrs[c] !== str) { els.time.textContent = str; clockStrs[c] = str; }
    const running = started && !over && E.turn() === c && !tc().unlimited;
    els.clock.classList.toggle('running', running);
    els.clock.classList.toggle('low', running && ms < 30000 && ms >= 10000);
    els.clock.classList.toggle('crit', running && ms < 10000);
    els.bar.style.width = tc().unlimited ? '0%' : Math.max(0, Math.min(100, ms / base * 100)) + '%';
  });
}
setInterval(() => {
  const now = performance.now(), dt = now - lastTick; lastTick = now;
  if (!started || over) return;
  elapsed += dt;
  if (tc().unlimited) return;
  const c = E.turn();
  remaining[c] -= dt;
  if (remaining[c] <= 0) {
    remaining[c] = 0; renderClocks();
    const other = c === 'w' ? 'b' : 'w';
    if (!E.canMate(other === 'w' ? E.W : E.B)) endGame(null, 'timeoutdraw');
    else endGame(other, 'timeout');
    return;
  }
  const sec = Math.ceil(remaining[c] / 1000);
  if (remaining[c] < 10000 && sec !== lowTickSec[c]) { lowTickSec[c] = sec; sfx.tick(); }
  renderClocks();
}, 100);

/* ---------- Hamle listesi ---------- */
function renderMoves() {
  const list = $('movesList');
  $('moveCount').textContent = uiHist.length;
  if (!uiHist.length) {
    list.innerHTML = '<div class="moves-empty"><svg><use href="#pc-n"/></svg><br>Henüz hamle yok.<br>Bir taş seç ya da sürükle.</div>';
    return;
  }
  let html = '';
  for (let i = 0; i < uiHist.length; i += 2) {
    const n = i / 2 + 1;
    const cell = j => uiHist[j]
      ? `<button class="mv${viewPly() === j + 1 ? ' current' : ''}" data-ply="${j + 1}">${uiHist[j].san}</button>`
      : '<span></span>';
    html += `<div class="mv-row"><span class="mv-num">${n}.</span>${cell(i)}${cell(i + 1)}</div>`;
  }
  if (over) html += `<div class="mv-row"><div class="mv-result">${resultStr}</div></div>`;
  list.innerHTML = html;
  list.querySelectorAll('.mv').forEach(b => b.onclick = () => setReview(+b.dataset.ply));
  const cur = list.querySelector('.mv.current');
  if (cur) cur.scrollIntoView({ block: 'nearest' });
}

/* ---------- Değerlendirme ---------- */
function renderEval() {
  const r = evalByPly[viewPly()];
  let label = '0.0', pct = 50;
  if (r) {
    if (r.mate != null) { label = 'M' + Math.abs(r.mate); pct = r.mate > 0 ? 100 : 0; }
    else {
      const cp = Math.max(-1500, Math.min(1500, r.cp));
      label = (cp >= 0 ? '+' : '') + (cp / 100).toFixed(1);
      pct = 100 / (1 + Math.pow(10, -cp / 400));
    }
  }
  $('evalChip').textContent = label;
  $('evalLabel').textContent = label;
  $('evalFill').style.height = pct + '%';
  $('evalTrack').classList.toggle('flip', board.orientation() === 'b');
}
function requestEval() {
  const ply = uiHist.length, ep = epoch;
  ai.request('eval', { ...startPayload(), opts: { depth: 3, time: 260 } }).then(r => {
    if (ep !== epoch || !r.ok || !r.result) return;
    evalByPly[ply] = r.result; renderEval();
  });
}

/* ---------- Durum satırı ---------- */
function renderStatus() {
  const dot = $('statusDot'), txt = $('statusText'), sub = $('statusSub');
  dot.className = 'status-dot';
  if (over) {
    dot.classList.add('over');
    txt.textContent = winnerC ? `${colorName(winnerC)} kazandı — ${REASONS[reasonC]}` : `Berabere — ${REASONS[reasonC]}`;
    sub.textContent = resultStr;
  } else if (thinking) {
    dot.classList.add('think');
    txt.textContent = 'Motor düşünüyor…';
    sub.textContent = DIFFS[S.diff].label + ' seviye';
  } else {
    const chk = E.inCheck();
    if (chk) dot.classList.add('check');
    const turn = E.turn();
    let who;
    if (mode === 'ai') who = turn === userColor ? 'Sıra sende' : 'Motor oynuyor';
    else if (mode === 'face') who = `${colorName(turn)} oynuyor (${turn === board.topColor() ? 'üst' : 'alt'})`;
    else who = `${colorName(turn)} oynuyor`;
    txt.textContent = who + (chk ? ' — ŞAH!' : '');
    sub.textContent = started ? `Hamle ${Math.ceil(uiHist.length / 2) + (E.turn() === 'w' ? 1 : 0)} · ${tc().label}` : 'Saat ilk hamleyle başlar';
  }
  show($('btnLive'), review !== null);
  $('reviewBanner').classList.toggle('show', review !== null);
  $('btnFirst').disabled = $('btnPrev').disabled = viewPly() === 0;
  $('btnNext').disabled = $('btnLast').disabled = review === null;
  $('btnUndo').disabled = !uiHist.length;
  $('btnDraw').disabled = over || !uiHist.length;
  $('btnResign').disabled = over || !uiHist.length;
}
function refreshAll() { renderCards(); renderMoves(); renderStatus(); renderEval(); renderClocks(); board.refresh(); }
const announce = t => { $('srLive').textContent = t; };

/* ---------- Hamle akışı ---------- */
function tryMove(from, to) {
  if (!interactive()) return;
  const ms = E.legalFrom(from).filter(m => m.to === to);
  if (!ms.length) { sfx.illegal(); board.refresh(); return; }
  if (ms[0].flags & E.FLAGS.PROMO) { openPromo(from, to); return; }
  const m = E.move({ from: E.sqName(from), to: E.sqName(to) });
  if (m) commitMove(m);
}
function commitMove(m) {
  const mover = E.turn() === 'w' ? 'b' : 'w'; // hamle sonrası sıra rakipte
  uiHist.push({
    san: m.san, from: E.sqName(m.from), to: E.sqName(m.to),
    promo: m.promo ? E.SYM[m.promo] : null, captured: m.captured || 0, mover,
    fenAfter: E.fen(), clocksBefore: { ...remaining }
  });
  if (!tc().unlimited) remaining[mover] += tc().i * 1000;
  started = true;
  lastMove = { from: m.from, to: m.to };
  evalByPly.push(null);
  board.clearHint();
  if (review === null) board.applyMove(m);
  if (m.flags & (E.FLAGS.KC | E.FLAGS.QC)) sfx.castle();
  else if (m.promo) sfx.promote();
  else if (m.captured) sfx.capture();
  else sfx.move();
  if (E.inCheck()) sfx.check();
  announce(m.san);
  if (mode === 'pvp' && S.autoFlip && review === null) board.setOrientation(E.turn());
  const st = E.status();
  if (st.over) endGame(st.winner, st.reason);
  else { requestEval(); maybeAI(); }
  refreshAll();
}

/* ---------- Terfi ---------- */
function openPromo(from, to) {
  promoPending = { from, to };
  const mover = E.turn();
  $('promoInner').classList.toggle('face-rot', mode === 'face' && mover === board.topColor());
  const row = $('promoRow'); row.innerHTML = '';
  ['q', 'r', 'b', 'n'].forEach(sym => {
    const b = document.createElement('button'); b.className = 'promo-btn';
    b.innerHTML = `<span class="mini-piece ${mover}"><svg><use href="#pc-${sym}"/></svg></span>`;
    b.onclick = () => {
      promoPending = null; closeModal($('dlgPromo'));
      const m = E.move({ from: E.sqName(from), to: E.sqName(to), promotion: sym });
      if (m) commitMove(m); else board.rebuild(viewGrid());
    };
    row.appendChild(b);
  });
  board.rebuild(viewGrid()); // taş yerine döner, seçim pencerede
  openModal($('dlgPromo'));
}
function cancelPromo() {
  if (!promoPending) return;
  promoPending = null; board.rebuild(viewGrid()); refreshAll();
}

/* ---------- Motor ---------- */
function maybeAI() {
  if (mode !== 'ai' || over || E.turn() === userColor) return;
  thinking = true; renderCards(); renderStatus();
  const token = ++aiToken, t0 = performance.now();
  ai.request('search', { ...startPayload(), opts: DIFFS[S.diff] }).then(r => {
    if (token !== aiToken) return;
    thinking = false;
    if (!r.ok || !r.result) { renderCards(); renderStatus(); return; }
    const delay = Math.max(0, 350 - (performance.now() - t0));
    setTimeout(() => {
      if (token !== aiToken || over) return;
      const m = E.move({ from: r.result.from, to: r.result.to, promotion: r.result.promotion || undefined });
      if (m) commitMove(m); else refreshAll();
    }, delay);
  });
}

/* ---------- Oyun sonu ---------- */
function endGame(winner, reason) {
  over = true; winnerC = winner; reasonC = reason;
  resultStr = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
  aiToken++; ai.cancel(); thinking = false;
  disarmResign();
  refreshAll();
  if (winner) {
    if (mode === 'ai' && winner !== userColor) sfx.lose();
    else { sfx.win(); confetti(); }
  } else sfx.drawEnd();
  announce($('statusText').textContent);
  setTimeout(openResult, 650);
}
function openResult() {
  if (!over) return;
  const icon = $('resIcon');
  icon.className = 'result-icon';
  let title, sub, iconId = 'i-crown';
  if (!winnerC) { title = 'Berabere'; sub = '½ — ½'; icon.classList.add('draw'); iconId = 'i-half'; }
  else if (mode === 'ai') {
    if (winnerC === userColor) { title = 'Kazandın!'; sub = 'Tebrikler'; }
    else { title = 'Kaybettin'; sub = 'Bir dahaki sefere'; icon.classList.add('lose'); iconId = 'i-flag'; }
  } else { title = colorName(winnerC) + ' Kazandı'; sub = resultStr; }
  icon.querySelector('use').setAttribute('href', '#' + iconId);
  $('resTitle').textContent = title;
  $('resSub').textContent = sub;
  $('resSub').classList.toggle('draw', !winnerC);
  $('resReason').textContent = REASONS[reasonC] || '';
  const mins = Math.floor(elapsed / 60000), secs = Math.floor(elapsed / 1000) % 60;
  $('resStats').innerHTML =
    `<div class="res-stat"><b>${Math.ceil(uiHist.length / 2)}</b><span>Hamle</span></div>` +
    `<div class="res-stat"><b>${mins}:${String(secs).padStart(2, '0')}</b><span>Süre</span></div>` +
    `<div class="res-stat"><b>${tc().label}</b><span>Tempo</span></div>`;
  openModal($('dlgResult'));
}

/* ---------- Yeni oyun / geri al / geçmiş ---------- */
function newGame(spawn = true) {
  epoch++; aiToken++; ai.cancel(); thinking = false;
  promoPending = null; over = false; winnerC = null; reasonC = null; resultStr = '*';
  review = null; lastMove = null; started = false; elapsed = 0;
  lowTickSec = { w: -1, b: -1 };
  E.reset(); if (baseFen !== START) E.load(baseFen);
  uiHist = []; evalByPly = [null];
  remaining = tc().unlimited ? { w: Infinity, b: Infinity } : { w: tc().b * 1000, b: tc().b * 1000 };
  board.setFace(mode === 'face');
  board.setOrientation(mode === 'ai' ? userColor : 'w');
  board.clearSel(); board.clearAnn(); board.clearHint();
  board.rebuild(E.grid(), spawn);
  disarmResign(); closeModal($('dlgResult'));
  refreshAll(); requestEval(); maybeAI();
}
function undo() {
  if (!uiHist.length) return;
  epoch++; aiToken++; ai.cancel(); thinking = false;
  let n = mode === 'ai' ? (E.turn() !== userColor ? 1 : Math.min(2, uiHist.length)) : 1;
  let first;
  for (let i = 0; i < n; i++) { first = uiHist.pop(); E.undo(); evalByPly.pop(); }
  remaining = { ...first.clocksBefore };
  started = uiHist.length > 0;
  over = false; winnerC = null; reasonC = null; resultStr = '*';
  review = null;
  lastMove = uiHist.length ? { from: E.fromName(uiHist[uiHist.length - 1].from), to: E.fromName(uiHist[uiHist.length - 1].to) } : null;
  closeModal($('dlgResult'));
  board.clearSel(); board.rebuild(E.grid());
  refreshAll(); requestEval(); maybeAI();
}
function setReview(p) {
  review = p >= uiHist.length ? null : Math.max(0, p);
  board.clearSel(); board.rebuild(viewGrid());
  refreshAll();
}

/* ---------- İpucu / çevir ---------- */
function hint() {
  if (over || review !== null) return;
  if (!interactive()) { toast('Şu an motorun sırası.', 'info'); return; }
  const ep = epoch;
  ai.request('search', { ...startPayload(), opts: { depth: 3, time: 600, random: 0 } }).then(r => {
    if (ep !== epoch || !r.ok || !r.result) return;
    board.setHint(E.fromName(r.result.from), E.fromName(r.result.to));
    sfx.hint();
  });
}
function flip() { board.setOrientation(board.orientation() === 'w' ? 'b' : 'w'); refreshAll(); }

/* ---------- Terk / beraberlik ---------- */
function disarmResign() {
  resignArmed = false; clearTimeout(resignTimer);
  $('btnResign').classList.remove('armed');
  $('btnResign').querySelector('span').textContent = 'Terk Et';
}
$('btnResign').onclick = () => {
  if (over || !uiHist.length) return;
  if (!resignArmed) {
    resignArmed = true;
    $('btnResign').classList.add('armed');
    $('btnResign').querySelector('span').textContent = 'Emin misin?';
    resignTimer = setTimeout(disarmResign, 3000);
    return;
  }
  disarmResign();
  const loser = mode === 'ai' ? userColor : E.turn();
  endGame(loser === 'w' ? 'b' : 'w', 'resign');
};
$('btnDraw').onclick = () => {
  if (over || !uiHist.length || drawCool) return;
  if (mode === 'ai') {
    drawCool = true; setTimeout(() => drawCool = false, 3000);
    const r = evalByPly[uiHist.length];
    const cp = r ? r.cp : 0;
    const aiCp = userColor === 'w' ? -cp : cp;
    if (aiCp <= -200) endGame(null, 'agreement');
    else toast('Motor teklifi reddetti — pozisyonunu iyi görüyor.', 'warn');
  } else {
    toast(`${colorName(E.turn())} beraberlik teklif etti.`, 'info', {
      sticky: true,
      actions: [
        { label: 'Kabul', pri: true, fn: () => endGame(null, 'agreement') },
        { label: 'Reddet' }
      ]
    });
  }
};

/* ---------- PGN / FEN ---------- */
function playerName(c) {
  if (mode === 'ai') return c === userColor ? (profile ? profile.username : 'Sen') : `HAMLE (${DIFFS[S.diff].label})`;
  return colorName(c);
}
function buildPGN() {
  const d = new Date();
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  let h = `[Event "HAMLE Oyunu"]\n[Site "HAMLE"]\n[Date "${date}"]\n[Round "-"]\n` +
    `[White "${playerName('w')}"]\n[Black "${playerName('b')}"]\n[Result "${resultStr}"]\n` +
    `[TimeControl "${tc().unlimited ? '-' : tc().b + '+' + tc().i}"]\n`;
  if (baseFen !== START) h += `[SetUp "1"]\n[FEN "${baseFen}"]\n`;
  let body = '', line = '';
  uiHist.forEach((m, i) => {
    const t = (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san + ' ';
    if ((line + t).length > 80) { body += line.trimEnd() + '\n'; line = ''; }
    line += t;
  });
  body += line + resultStr;
  return h + '\n' + body.trim() + '\n';
}
function downloadPGN() {
  if (!uiHist.length) { toast('Önce birkaç hamle yap.', 'info'); return; }
  const blob = new Blob([buildPGN()], { type: 'application/x-chess-pgn' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hamle-' + Date.now() + '.pgn';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('PGN indirildi.', 'success');
}
$('btnPGN').onclick = downloadPGN;
$('btnResPGN').onclick = downloadPGN;
$('btnFENCopy').onclick = async () => {
  const fen = review === null ? E.fen() : (review === 0 ? baseFen : uiHist[review - 1].fenAfter);
  try { await navigator.clipboard.writeText(fen); toast('FEN panoya kopyalandı.', 'success'); }
  catch (e) { toast('Kopyalanamadı — tarayıcı izni gerekiyor.', 'error'); }
};
$('btnFENLoad').onclick = () => {
  $('fenInput').value = E.fen();
  $('fenErr').classList.remove('show');
  openModal($('dlgFEN'));
};
$('btnFenApply').onclick = () => {
  try {
    E.load($('fenInput').value.trim());
    baseFen = E.fen();
    if (mode === 'ai') userColor = E.turn(); // sıra sende
    closeModal($('dlgFEN'));
    newGame(); sfx.start();
    toast('Konum yüklendi.', 'success');
  } catch (err) {
    $('fenErr').textContent = err.message;
    $('fenErr').classList.add('show');
    // Motoru mevcut oyuna geri sar
    E.reset(); if (baseFen !== START) E.load(baseFen);
    uiHist.forEach(h => E.move({ from: h.from, to: h.to, promotion: h.promo || undefined }));
  }
};

/* ---------- Modallar ---------- */
function openModal(m) { m.classList.add('open'); }
function closeModal(m) { m.classList.remove('open'); if (m === $('dlgPromo')) cancelPromo(); }
document.querySelectorAll('.modal').forEach(m => {
  m.addEventListener('click', e => {
    if (e.target.classList.contains('scrim') || e.target.closest('[data-close]')) closeModal(m);
  });
});

/* ---------- Konfeti ---------- */
function confetti() {
  if (reduceMotion) return;
  const cv = $('confetti'), ctx = cv.getContext('2d');
  cv.hidden = false; cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#E4B04A', '#3FA37C', '#F4EAD5', '#54A9DE'];
  const ps = Array.from({ length: 130 }, () => ({
    x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * .4,
    vx: (Math.random() - .5) * 2.4, vy: 2 + Math.random() * 3.2,
    s: 4 + Math.random() * 6, r: Math.random() * Math.PI, vr: (Math.random() - .5) * .2,
    c: cols[Math.floor(Math.random() * cols.length)]
  }));
  const t0 = performance.now();
  (function loop(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore();
    });
    if (t - t0 < 2600) requestAnimationFrame(loop);
    else { cv.hidden = true; ctx.clearRect(0, 0, cv.width, cv.height); }
  })(t0);
}

/* ---------- Kurulum arayüzü ---------- */
function buildTcGrid() {
  const g = $('tcGrid'); g.innerHTML = '';
  TCS.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'tc-chip' + (i === S.tcIdx ? ' active' : '');
    b.innerHTML = `<div class="tc-time">${t.label}</div><div class="tc-cat">${t.catTr}</div>`;
    b.onclick = () => { S.tcIdx = i; saveS(); buildTcGrid(); };
    g.appendChild(b);
  });
}
function applyTheme() {
  const t = THEMES[S.theme] || THEMES.ceviz;
  const r = document.documentElement.style;
  r.setProperty('--sqL', t.L); r.setProperty('--sqD', t.D);
  r.setProperty('--frA', t.fA); r.setProperty('--frB', t.fB);
  $('themeName').textContent = t.name;
  document.querySelectorAll('.theme-dot').forEach(d => d.classList.toggle('active', d.dataset.theme === S.theme));
}
function updateSetupVisibility() {
  show($('fldDiff'), S.mode === 'ai');
  show($('fldSide'), S.mode === 'ai');
  show($('rowAutoFlip'), S.mode === 'pvp');
  $('setupNote').textContent = S.mode === 'face'
    ? 'Yüz yüze: cihazı masaya yatır — üst oyuncunun taşları ve kartı ters durur. Tahtayı çevirmek oturma düzenini değiştirir. Mod ve süre yeni oyunda geçerli.'
    : 'Mod, taraf ve süre yeni oyunda geçerli olur; tema ve seviye anında uygulanır.';
  document.querySelectorAll('#segMode button').forEach(b => b.classList.toggle('active', b.dataset.mode === S.mode));
  document.querySelectorAll('#segSide button').forEach(b => b.classList.toggle('active', b.dataset.side === S.side));
}
document.querySelectorAll('#segMode button').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; saveS(); updateSetupVisibility(); });
document.querySelectorAll('#segSide button').forEach(b => b.onclick = () => { S.side = b.dataset.side; saveS(); updateSetupVisibility(); });
$('selDiff').onchange = () => { S.diff = +$('selDiff').value; saveS(); renderCards(); };
document.querySelectorAll('.theme-dot').forEach(d => d.onclick = () => { S.theme = d.dataset.theme; saveS(); applyTheme(); });
$('tgCoords').onchange = () => { S.coords = $('tgCoords').checked; saveS(); board.setCoords(S.coords); };
$('tgEval').onchange = () => {
  S.evalOn = $('tgEval').checked; saveS();
  show($('evalWrap'), S.evalOn);
  $('boardZone').classList.toggle('no-eval', !S.evalOn);
};
$('tgAutoFlip').onchange = () => { S.autoFlip = $('tgAutoFlip').checked; saveS(); };

$('btnStart').onclick = () => {
  if (uiHist.length && !over) {
    if (!startArmed) {
      startArmed = true;
      $('btnStart').classList.add('armed');
      $('btnStart').querySelector('span').textContent = 'Mevcut oyun silinecek!';
      startTimer = setTimeout(() => {
        startArmed = false; $('btnStart').classList.remove('armed');
        $('btnStart').querySelector('span').textContent = 'Oyunu Başlat';
      }, 3000);
      return;
    }
    clearTimeout(startTimer); startArmed = false;
    $('btnStart').classList.remove('armed');
    $('btnStart').querySelector('span').textContent = 'Oyunu Başlat';
  }
  mode = S.mode; tcIdx = S.tcIdx; baseFen = START;
  userColor = S.side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : S.side;
  newGame(); sfx.start();
};
$('btnRematch').onclick = () => {
  if (mode === 'ai') userColor = userColor === 'w' ? 'b' : 'w';
  newGame(); sfx.start();
};

/* ---------- Araç çubuğu / klavye ---------- */
$('btnFirst').onclick = () => setReview(0);
$('btnPrev').onclick = () => setReview(viewPly() - 1);
$('btnNext').onclick = () => setReview(viewPly() + 1);
$('btnLast').onclick = () => setReview(uiHist.length);
$('btnLive').onclick = $('btnLive2').onclick = () => setReview(uiHist.length);
$('btnFlip').onclick = flip;
$('btnHint').onclick = hint;
$('btnUndo').onclick = undo;

function setSound(on) {
  S.sound = on; saveS(); sound.setEnabled(on);
  const b = $('btnSound');
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  b.setAttribute('aria-label', on ? 'Sesi kapat' : 'Sesi aç');
  b.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-mute');
}
$('btnSound').onclick = () => setSound(!S.sound);

document.addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input,textarea,select')) return;
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal.open').forEach(closeModal);
    board.clearAnn(); board.clearSel();
    return;
  }
  if (document.querySelector('.modal.open')) return;
  switch (e.key) {
    case 'ArrowLeft': setReview(viewPly() - 1); e.preventDefault(); break;
    case 'ArrowRight': setReview(viewPly() + 1); e.preventDefault(); break;
    case 'Home': setReview(0); e.preventDefault(); break;
    case 'End': setReview(uiHist.length); e.preventDefault(); break;
    case 'f': case 'F': flip(); break;
    case 'z': case 'Z': undo(); break;
    case 'h': case 'H': hint(); break;
    case 'm': case 'M': setSound(!S.sound); break;
  }
});

/* ---------- Lichess ---------- */
function renderAuth() {
  const area = $('authArea'), card = $('lichessCard'), menu = $('profileMenu');
  if (profile) {
    const title = profile.title ? `<span class="title-badge">${profile.title}</span>` : '';
    area.innerHTML = `<button class="profile-chip" id="chipBtn"><span class="avatar">${profile.username[0].toUpperCase()}</span><span class="chip-name">${profile.username}</span>${title}<svg><use href="#i-chev-d"/></svg></button>`;
    $('chipBtn').onclick = e => { e.stopPropagation(); menu.classList.toggle('open'); };
    menu.innerHTML =
      `<a class="pm-item" href="https://lichess.org/@/${profile.username}" target="_blank" rel="noopener"><svg><use href="#i-ext"/></svg>Lichess profili</a>` +
      `<div class="pm-sep"></div>` +
      `<button class="pm-item" id="pmLogout"><svg><use href="#i-logout"/></svg>Çıkış yap</button>`;
    $('pmLogout').onclick = logout;
    const perfs = profile.perfs || {};
    const rate = k => perfs[k] && perfs[k].rating ? perfs[k].rating : '—';
    card.innerHTML = `<div class="li-card">
      <div class="li-prof"><span class="avatar">${profile.username[0].toUpperCase()}</span>
        <div><div class="li-uname">${title}${profile.username}</div><div class="li-meta">Lichess hesabı bağlı</div></div></div>
      <div class="li-ratings">
        ${['bullet', 'blitz', 'rapid', 'classical'].map(k =>
          `<div class="li-rating"><svg><use href="#i-star"/></svg><div><div class="li-r-label">${k}</div><div class="li-r-val">${rate(k)}</div></div></div>`).join('')}
      </div>
      <div class="li-links">
        <a class="btn btn-ghost" href="https://lichess.org/@/${profile.username}" target="_blank" rel="noopener"><svg><use href="#i-ext"/></svg>Profil</a>
        <button class="btn btn-ghost" id="liLogout"><svg><use href="#i-logout"/></svg>Çıkış</button>
      </div></div>`;
    $('liLogout').onclick = logout;
  } else {
    area.innerHTML = `<button class="btn btn-ghost" id="btnLogin"><svg style="--pf:currentColor;--ps:currentColor"><use href="#pc-n"/></svg>Lichess Giriş</button>`;
    $('btnLogin').onclick = () => openModal($('dlgLogin'));
    card.innerHTML = `<div class="li-card">
      <div class="li-promo-icon"><svg style="--pf:#2B2620;--ps:#2B2620"><use href="#pc-n"/></svg></div>
      <div class="li-title">Lichess hesabını bağla</div>
      <div class="li-sub">Adın, unvanın ve reytinglerin masaya gelsin; PGN'lere işlensin.</div>
      <button class="btn btn-gold" id="liConnect" style="width:100%"><svg><use href="#i-check"/></svg>Bağlan</button></div>`;
    $('liConnect').onclick = () => openModal($('dlgLogin'));
    menu.innerHTML = ''; menu.classList.remove('open');
  }
}
function logout() {
  lichess.clearToken(); profile = null;
  renderAuth(); refreshAll();
  toast('Lichess bağlantısı kaldırıldı.', 'info');
}
document.addEventListener('click', e => {
  if (!e.target.closest('#profileMenu') && !e.target.closest('#chipBtn'))
    $('profileMenu').classList.remove('open');
});
$('btnOAuth').onclick = () => {
  lichess.beginOAuth().catch(err => {
    $('loginErr').textContent = 'OAuth başlatılamadı: ' + err.message;
    $('loginErr').classList.add('show');
  });
};
$('btnToken').onclick = async () => {
  const t = $('tokenInput').value.trim();
  if (!t) return;
  $('btnToken').disabled = true;
  try {
    profile = await lichess.fetchProfile(t);
    lichess.saveToken(t);
    closeModal($('dlgLogin')); renderAuth(); refreshAll();
    toast(`Hoş geldin, ${profile.username}!`, 'success');
  } catch (err) {
    $('loginErr').textContent = err.message;
    $('loginErr').classList.add('show');
  } finally { $('btnToken').disabled = false; }
};
(async () => {
  try {
    const t = (await lichess.completeOAuth()) || lichess.savedToken();
    if (t) { profile = await lichess.fetchProfile(t); lichess.saveToken(t); }
  } catch (err) {
    lichess.clearToken();
    toast('Lichess bağlantısı başarısız: ' + err.message, 'error');
  }
  renderAuth(); refreshAll();
})();

/* ---------- Nav / kurallar ---------- */
addEventListener('scroll', () => $('nav').classList.toggle('scrolled', scrollY > 8), { passive: true });
const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .15 });
document.querySelectorAll('.rule-card').forEach(c => io.observe(c));

/* ---------- Başlat ---------- */
$('selDiff').value = S.diff;
$('tgCoords').checked = S.coords;
$('tgEval').checked = S.evalOn;
$('tgAutoFlip').checked = S.autoFlip;
$('redirectNote').textContent = lichess.redirectUri();
buildTcGrid(); applyTheme(); updateSetupVisibility();
setSound(S.sound);
board.setCoords(S.coords);
show($('evalWrap'), S.evalOn);
$('boardZone').classList.toggle('no-eval', !S.evalOn);
mode = S.mode; tcIdx = S.tcIdx;
userColor = S.side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : S.side;
newGame();
renderAuth();