/* =========================================================
   LODOS.DEV — ÇEKİRDEK
   Seçiciler · güvenli depolama · olay veri yolu · toast
   ========================================================= */
window.L = window.L || {};
(function (L) {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  /* --- localStorage yoksa belleğe düşer --- */
  var mem = {};
  var store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem('lodos.dev.' + key);
        if (raw == null) return (key in mem) ? mem[key] : fallback;
        return JSON.parse(raw);
      } catch (e) {
        return (key in mem) ? mem[key] : fallback;
      }
    },
    set: function (key, value) {
      mem[key] = value;
      try { localStorage.setItem('lodos.dev.' + key, JSON.stringify(value)); } catch (e) {}
    },
    del: function (key) {
      delete mem[key];
      try { localStorage.removeItem('lodos.dev.' + key); } catch (e) {}
    }
  };

  /* --- modüller arası basit olay veri yolu --- */
  var listeners = {};
  var bus = {
    on: function (name, fn) {
      (listeners[name] = listeners[name] || []).push(fn);
    },
    emit: function (name, data) {
      (listeners[name] || []).forEach(function (fn) {
        try { fn(data); } catch (e) { console.error('[LODOS] bus:', name, e); }
      });
    }
  };

  /* --- toast --- */
  var ICON = {
    ok:   '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5.5-6"/></svg>',
    info: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>',
    bad:  '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.01"/></svg>',
    xp:   '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.4.8-4.7 4.4 1.2 6.2L12 17l-5.5 3 1.2-6.2L3 9.4l6.4-.8z"/></svg>',
    ach:  '<svg class="ic" viewBox="0 0 24 24"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M9 20h6M12 14v6"/></svg>'
  };

  function toast(message, type) {
    type = type || 'ok';
    var box = $('#toasts');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast t-' + type;
    el.innerHTML = ICON[type] || ICON.info;
    var span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.remove(); }, 340);
    }, 3600);
  }

  /* --- yardımcılar --- */
  L.$ = $;
  L.$$ = $$;
  L.store = store;
  L.bus = bus;
  L.toast = toast;
  L.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  L.rand = function (a, b) { return a + Math.random() * (b - a); };
  L.fmt = function (n) { return Math.round(n).toLocaleString('tr-TR'); };
  L.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  L.pad = function (s, n) {
    s = String(s);
    while (s.length < n) s += ' ';
    return s;
  };
  L.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  L.fine = window.matchMedia('(pointer: fine)').matches;
  L.motionOK = function () {
    return !L.reduced && !document.body.classList.contains('no-motion');
  };

  /* --- modül kaydı: main.js sırayla çalıştırır --- */
  L.modules = [];
  L.register = function (name, init) { L.modules.push({ name: name, init: init }); };
})(window.L);