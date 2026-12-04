/* Motor istemcisi: modül worker; desteklenmezse ana iş parçacığında yedek. */
import { ChessEngine } from './engine.js';

export function createAI() {
  let worker = null, broken = false, seq = 0, fallbackEngine = null;
  const pending = new Map();

  function ensureWorker() {
    if (worker || broken) return worker;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = e => {
        const res = pending.get(e.data.id);
        if (res) { pending.delete(e.data.id); res(e.data); }
      };
      worker.onerror = () => { broken = true; cancel(); };
    } catch (e) { broken = true; worker = null; }
    return worker;
  }

  function request(type, payload) {
    return new Promise(res => {
      const id = ++seq;
      const w = ensureWorker();
      if (w) { pending.set(id, res); w.postMessage({ id, type, ...payload }); return; }
      // Yedek: ana iş parçacığı, kısa bütçe
      setTimeout(() => {
        try {
          fallbackEngine = fallbackEngine || ChessEngine();
          fallbackEngine.reset();
          if (payload.startFen) fallbackEngine.load(payload.startFen);
          (payload.moves || []).forEach(m => fallbackEngine.move(m));
          const o = Object.assign({}, payload.opts, {
            time: Math.min((payload.opts && payload.opts.time) || 400, 600),
            depth: Math.min((payload.opts && payload.opts.depth) || 3, 3)
          });
          const r = type === 'search' ? fallbackEngine.search(o) : fallbackEngine.evalPosition(o);
          res({ ok: true, result: r });
        } catch (err) { res({ ok: false, error: String(err) }); }
      }, 30);
    });
  }

  function cancel() {
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    for (const [id, res] of pending) { pending.delete(id); res({ ok: false, cancelled: true }); }
  }

  return { request, cancel };
}