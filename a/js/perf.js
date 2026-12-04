/* =========================================================
   LODOS.DEV — PERFORMANS YÖNETİMİ
   Tek doğruluk kaynağı: kalite kademesi + efekt anahtarları.
   Cihazı tahmin eder, kare hızını ölçer, gerekirse düşürür.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var TIERS = ['high', 'balanced', 'low'];

  var CAPS = {
    high: {
      stars: 58, dpr: 1.5, fps: 60, links: true, burst: 26,
      grain: true, scan: true, crt: true, parallax: true,
      reticle: true, typewriter: true, hoverSfx: true
    },
    balanced: {
      stars: 24, dpr: 1, fps: 30, links: false, burst: 14,
      grain: true, scan: true, crt: false, parallax: false,
      reticle: false, typewriter: true, hoverSfx: false
    },
    low: {
      stars: 0, dpr: 1, fps: 0, links: false, burst: 0,
      grain: false, scan: false, crt: false, parallax: false,
      reticle: false, typewriter: false, hoverSfx: false
    }
  };

  var LABEL = { high: 'YÜKSEK', balanced: 'DENGELİ', low: 'PERFORMANS' };
  var TAG = { high: 'YÜK', balanced: 'DEN', low: 'PRF' };
  var DESC = {
    high: 'Tüm katmanlar açık: yıldız alanı, grain, CRT, glitch, parallax ve nişangah. Güçlü cihazlar için.',
    balanced: 'Yıldız alanı 30 FPS ve düşük çözünürlükte. Grain ve çizgiler sabit, blur ve parallax kapalı. Çoğu dizüstü ve orta segment telefon için.',
    low: 'Sabit katmanlar, sıfır canvas, sıfır blur, sıfır sürekli animasyon. İçerik ve etkileşimler tam çalışır; sadece süs kapanır.'
  };

  var DEFAULT_PREFS = { grain: true, scan: true, crt: true, particles: true, parallax: true, motion: true };

  var tier = 'high';
  var auto = true;
  var prefs = {};
  var lastFps = 0;

  function guessTier() {
    if (L.reduced) return 'low';
    var conn = navigator.connection || navigator.webkitConnection;
    if (conn && conn.saveData) return 'low';
    if (conn && /(^|\-)2g$/.test(conn.effectiveType || '')) return 'low';

    var cores = navigator.hardwareConcurrency || 4;
    var mem = navigator.deviceMemory || 4;
    var coarse = window.matchMedia('(pointer:coarse)').matches;
    var small = Math.min(screen.width || 1024, screen.height || 768) < 500;
    var dense = (window.devicePixelRatio || 1) > 2.5;

    var score = 0;
    if (cores <= 4) score++;
    if (cores <= 2) score++;
    if (mem <= 4) score++;
    if (mem <= 2) score++;
    if (coarse) score++;
    if (small) score++;
    if (dense) score++;

    if (score >= 4) return 'low';
    if (score >= 2) return 'balanced';
    return 'high';
  }

  function caps() { return CAPS[tier]; }

  function allows(key) {
    var cap = CAPS[tier];
    switch (key) {
      case 'grain': return cap.grain && prefs.grain;
      case 'scan': return cap.scan && prefs.scan;
      case 'crt': return cap.crt && prefs.crt;
      case 'particles': return cap.stars > 0 && prefs.particles;
      case 'parallax': return cap.parallax && prefs.parallax && prefs.motion && !L.reduced;
      case 'motion': return prefs.motion && !L.reduced;
      case 'links': return cap.links && prefs.particles;
      case 'reticle': return cap.reticle && prefs.motion && !L.reduced && L.fine;
      case 'typewriter': return cap.typewriter && prefs.motion && !L.reduced;
      case 'hoverSfx': return cap.hoverSfx;
      default: return true;
    }
  }

  function paintUI() {
    $$('[data-tier]').forEach(function (btn) {
      var on = btn.dataset.tier === tier;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    var tag = $('#perfTag');
    if (tag) tag.textContent = TAG[tier];
    var desc = $('#perfDesc');
    if (desc) desc.textContent = DESC[tier];
    var autoBox = $('#perfAuto');
    if (autoBox) autoBox.checked = auto;

    [['optGrain', 'grain'], ['optScan', 'scan'], ['optCrt', 'crt'],
     ['optParticles', 'particles'], ['optParallax', 'parallax'], ['optMotion', 'motion']]
      .forEach(function (pair) {
        var input = $('#' + pair[0]);
        if (!input) return;
        input.checked = !!prefs[pair[1]];
        var capOff = pair[1] !== 'motion' && CAPS[tier][pair[1]] === false;
        input.disabled = capOff;
        var wrap = input.closest('.switch');
        if (wrap) wrap.style.opacity = capOff ? '.42' : '1';
      });

    var meter = $('#fpsMeter');
    if (meter) {
      meter.textContent = (CAPS[tier].fps === 0 || !lastFps) ? '— FPS' : lastFps + ' FPS';
    }
    var perfBtn = $('#perfBtn');
    if (perfBtn) perfBtn.setAttribute('aria-label', 'Performans modu: ' + LABEL[tier] + ' — değiştirmek için bas');
  }

  function apply() {
    document.body.dataset.perf = tier;
    document.body.classList.toggle('no-grain', !allows('grain'));
    document.body.classList.toggle('no-scan', !allows('scan'));
    document.body.classList.toggle('no-crt', !allows('crt'));
    document.body.classList.toggle('no-particles', !allows('particles'));
    document.body.classList.toggle('no-motion', !allows('motion'));
    paintUI();
    L.bus.emit('perf', { tier: tier, caps: CAPS[tier] });
  }

  function setTier(next, opts) {
    if (TIERS.indexOf(next) < 0 || next === tier) return;
    tier = next;
    lastFps = 0;
    L.store.set('tier', tier);
    if (opts && opts.manual) { auto = false; L.store.set('auto', false); }
    apply();
    if (opts && opts.notify) {
      L.toast('Performans modu: ' + LABEL[tier], 'info');
      if (L.audio) L.audio.play('click');
    }
  }

  function downgrade() {
    var i = TIERS.indexOf(tier);
    if (i >= TIERS.length - 1) return false;
    setTier(TIERS[i + 1], { notify: false });
    L.toast('Kare hızı düştü — ' + LABEL[tier] + ' moduna geçildi.', 'info');
    return true;
  }

  L.register('perf', function () {
    Object.keys(DEFAULT_PREFS).forEach(function (k) { prefs[k] = DEFAULT_PREFS[k]; });
    var savedPrefs = L.store.get('gfx', null);
    if (savedPrefs && typeof savedPrefs === 'object') {
      Object.keys(DEFAULT_PREFS).forEach(function (k) {
        if (typeof savedPrefs[k] === 'boolean') prefs[k] = savedPrefs[k];
      });
    }

    var savedTier = L.store.get('tier', null);
    var savedAuto = L.store.get('auto', null);
    auto = savedAuto === null ? true : savedAuto === true;
    tier = TIERS.indexOf(savedTier) > -1 ? savedTier : guessTier();

    L.perf = {
      get tier() { return tier; },
      get auto() { return auto; },
      tiers: TIERS,
      caps: caps,
      allows: allows,
      setTier: function (t) { setTier(t, { manual: true, notify: true }); },
      downgrade: downgrade,
      label: function () { return LABEL[tier]; },
      reportFps: function (v) {
        lastFps = v;
        var meter = $('#fpsMeter');
        var panel = $('#setPanel');
        if (meter && panel && !panel.hidden) meter.textContent = v + ' FPS';
      }
    };

    apply();

    /* --- kademe düğmeleri (nav döngüsü + drawer + mobil menü) --- */
    $$('[data-tier]').forEach(function (btn) {
      btn.addEventListener('click', function () { setTier(btn.dataset.tier, { manual: true, notify: true }); });
    });

    var perfBtn = $('#perfBtn');
    if (perfBtn) {
      perfBtn.addEventListener('click', function () {
        var next = TIERS[(TIERS.indexOf(tier) + 1) % TIERS.length];
        setTier(next, { manual: true, notify: true });
      });
    }

    var autoBox = $('#perfAuto');
    if (autoBox) {
      autoBox.addEventListener('change', function () {
        auto = autoBox.checked;
        L.store.set('auto', auto);
        L.toast(auto ? 'Otomatik düşürme açık' : 'Otomatik düşürme kapalı', 'info');
      });
    }

    [['optGrain', 'grain', 'FİLM GRAIN'], ['optScan', 'scan', 'TARAMA ÇİZGİLERİ'],
     ['optCrt', 'crt', 'CRT VİNYET'], ['optParticles', 'particles', 'PARÇACIKLAR'],
     ['optParallax', 'parallax', 'PARALLAX'], ['optMotion', 'motion', 'ANİMASYON']]
      .forEach(function (row) {
        var input = $('#' + row[0]);
        if (!input) return;
        input.addEventListener('change', function () {
          prefs[row[1]] = input.checked;
          L.store.set('gfx', prefs);
          apply();
          L.toast(row[2] + ': ' + (input.checked ? 'AÇIK' : 'KAPALI'), 'info');
        });
      });

    /* Sistem tercihi değişirse yeniden değerlendir */
    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var onChange = function (e) { L.reduced = e.matches; apply(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  });
})(window.L);