/* Motor arka planda: UI hiç takılmaz. */
import { ChessEngine } from './engine.js';

const E = ChessEngine();

self.onmessage = (ev) => {
  const d = ev.data;
  try {
    E.reset();
    if (d.startFen) E.load(d.startFen);
    for (const m of d.moves || []) E.move(m);
    const r = d.type === 'search' ? E.search(d.opts || {}) : E.evalPosition(d.opts || {});
    self.postMessage({ id: d.id, ok: true, result: r });
  } catch (err) {
    self.postMessage({ id: d.id, ok: false, error: String(err && err.message || err) });
  }
};