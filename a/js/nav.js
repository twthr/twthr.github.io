/* =========================================================
   LODOS.DEV — NAVİGASYON (ölçümü önbellekli)
   Kaydırma yolunda hiçbir layout okuması yapılmaz.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var STAGE_LABELS = ['TUTORIAL — KEŞİF', 'MID-BOSS — TASARIM', 'BOSS — GELİŞTİRME', 'ENDGAME — LANSMAN'];
  var STAGE_TITLES = ['KEŞİF & STRATEJİ', 'TASARIM & PROTOTİP', 'GELİŞTİRME & TEST', 'LANSMAN & BÜYÜME'];

  L.register('nav', function () {
    var nav = $('#nav');
    var bar = $('#progressBar');
    var toTop = $('#toTop');
    var stageWrap = $('#stageList');
    var stageFill = $('#stageFill');
    var hp = $('#stageHp');
    var hpText = $('#stageHpText');

    var vh = window.innerHeight;
    var docMax = 1, stageTop = 0, stageH = 1;
    var ticking = false, firstUnlockDone = false;
    var lastHp = -1, lastScrolled = null, lastTop = null;

    function measure() {
      vh = window.innerHeight;
      var y = window.scrollY || 0;
      docMax = Math.max(1, document.documentElement.scrollHeight - vh);
      if (stageWrap) {
        var r = stageWrap.getBoundingClientRect();
        stageTop = r.top + y;
        stageH = Math.max(1, r.height);
      }
      update();
    }

    function update() {
      var y = window.scrollY || 0;

      if (bar) bar.style.transform = 'scaleX(' + L.clamp(y / docMax, 0, 1).toFixed(4) + ')';

      var scrolled = y > 8;
      if (nav && scrolled !== lastScrolled) { nav.classList.toggle('scrolled', scrolled); lastScrolled = scrolled; }

      var showTop = y > 620;
      if (toTop && showTop !== lastTop) { toTop.classList.toggle('show', showTop); lastTop = showTop; }

      if (!firstUnlockDone && y > vh * .35 && L.hud) {
        firstUnlockDone = true;
        L.hud.unlock('first');
      }

      if (stageWrap && stageFill) {
        var p = L.clamp((vh * .55 - (stageTop - y)) / stageH, 0, 1);
        stageFill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
        var remain = Math.round((1 - p) * 100);
        if (remain !== lastHp) {
          lastHp = remain;
          if (hp) hp.style.transform = 'scaleX(' + (remain / 100) + ')';
          if (hpText) hpText.textContent = remain + '%';
        }
      }

      L.bus.emit('scroll', y);
      ticking = false;
    }

    function requestUpdate() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });

    var mt = null;
    function queueMeasure() { clearTimeout(mt); mt = setTimeout(measure, 140); }
    window.addEventListener('resize', queueMeasure, { passive: true });
    window.addEventListener('orientationchange', queueMeasure);
    L.bus.on('perf', queueMeasure);

    /* İçerik yüksekliği değişince (filtre, SSS, form) ölçüyü tazele */
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(queueMeasure);
      ro.observe(document.body);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(queueMeasure).catch(function () {});
    }
    window.addEventListener('load', queueMeasure);
    measure();

    if (toTop) {
      toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: L.motionOK() ? 'smooth' : 'auto' });
      });
    }

    /* --- aktif bölüm --- */
    var sections = $$('section[data-hue]');
    if ('IntersectionObserver' in window && sections.length) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          document.body.dataset.hue = id;
          $$('.nlink').forEach(function (a) {
            a.classList.toggle('active', a.getAttribute('href') === '#' + id);
          });
        });
      }, { rootMargin: '-42% 0px -52% 0px' });
      sections.forEach(function (s) { spy.observe(s); });
    }

    /* --- mobil menü --- */
    var burger = $('#burger'), menu = $('#mobileMenu');
    function setMenu(open) {
      if (!burger || !menu) return;
      burger.classList.toggle('open', open);
      menu.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
      document.body.classList.toggle('lock', open);
    }
    if (burger && menu) {
      burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
      $$('.mlink').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
      window.addEventListener('resize', function () {
        if (window.innerWidth > 900 && menu.classList.contains('open')) setMenu(false);
      }, { passive: true });
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false);
      });
    }
    L.nav = { closeMenu: function () { setMenu(false); }, remeasure: measure };

    /* --- kaşif başarımı --- */
    var footer = $('#siteFooter');
    if (footer && 'IntersectionObserver' in window) {
      var fo = new IntersectionObserver(function (entries, obs) {
        if (entries[0].isIntersecting) { if (L.hud) L.hud.unlock('explore'); obs.disconnect(); }
      }, { threshold: .25 });
      fo.observe(footer);
    }

    /* --- boss rush --- */
    var stages = $$('.stage');
    var num = $('#stageNum'), nameEl = $('#stageName');
    stages.forEach(function (stage, i) {
      var h = stage.querySelector('h3');
      if (h && STAGE_TITLES[i]) h.textContent = STAGE_TITLES[i];
    });

    var current = -1;
    function setStage(i) {
      if (i === current || !STAGE_LABELS[i]) return;
      current = i;
      if (num) {
        num.textContent = '0' + (i + 1);
        if (L.motionOK()) { num.classList.remove('swap'); void num.offsetWidth; num.classList.add('swap'); }
      }
      if (nameEl) nameEl.textContent = STAGE_LABELS[i];
      stages.forEach(function (s, j) {
        s.classList.toggle('active', j === i);
        s.classList.toggle('done', j < i);
      });
    }
    if (stages.length && 'IntersectionObserver' in window) {
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setStage(+entry.target.dataset.stage);
        });
      }, { rootMargin: '-42% 0px -50% 0px' });
      stages.forEach(function (s) { so.observe(s); });
    }
    setStage(0);
  });
})(window.L);