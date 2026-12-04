/* =========================================================
   LODOS.DEV — ARAYÜZ
   Görünürlüğe bağlı animasyonlar: ekran dışında iş yapılmaz.
   Bağımlılıklar: core.js, perf.js (opsiyonel), hud.js, audio.js
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;
  var hasIO = 'IntersectionObserver' in window;

  function tier() { return L.perf ? L.perf.tier : 'high'; }
  function allows(key) { return L.perf ? L.perf.allows(key) : L.motionOK(); }

  L.register('ui', function () {

    /* ---------- kademeli giriş ---------- */
    $$('[data-stagger]').forEach(function (group) {
      Array.prototype.slice.call(group.children).forEach(function (child, i) {
        if (child.tagName === 'I') return;
        child.setAttribute('data-reveal', '');
        child.style.setProperty('--d', (i * 60) + 'ms');
      });
    });

    var revealTargets = $$('[data-reveal]');
    if (hasIO) {
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          revealObserver.unobserve(entry.target);
        });
      }, { threshold: .1, rootMargin: '0px 0px -5% 0px' });
      revealTargets.forEach(function (el) { revealObserver.observe(el); });
    } else {
      revealTargets.forEach(function (el) { el.classList.add('in'); });
    }

    /* ---------- sayaçlar ---------- */
    function countUp(el) {
      var target = parseFloat(el.dataset.count) || 0;
      var pre = el.dataset.prefix || '';
      var suf = el.dataset.suffix || '';
      if (!L.motionOK()) { el.textContent = pre + L.fmt(target) + suf; return; }
      var t0 = performance.now(), dur = 1100;
      function tick(t) {
        var p = L.clamp((t - t0) / dur, 0, 1);
        el.textContent = pre + L.fmt(target * (1 - Math.pow(1 - p, 3))) + suf;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    var counters = $$('.stat-val');
    if (hasIO) {
      var countObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          countUp(entry.target);
          countObserver.unobserve(entry.target);
        });
      }, { threshold: .5 });
      counters.forEach(function (el) { countObserver.observe(el); });
    } else {
      counters.forEach(countUp);
    }

    /* ---------- yetenek barları ---------- */
    var bars = $$('[data-bar]');
    if (hasIO) {
      var barObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.style.width = entry.target.dataset.bar + '%';
          barObserver.unobserve(entry.target);
        });
      }, { threshold: .35 });
      bars.forEach(function (el) { barObserver.observe(el); });
    } else {
      bars.forEach(function (el) { el.style.width = el.dataset.bar + '%'; });
    }

    /* ---------- daktilo: sadece hero görünürken ---------- */
    var typeTarget = $('#typeLine');
    var heroSection = $('#hero');
    if (typeTarget && heroSection) {
      var LINES = [
        'unity, godot ve webgl ile oynanabilir dünyalar kuruyoruz_',
        'typescript ile ölçeklenen ürünler inşa ediyoruz_',
        'prototipten lansmana: tek ekip, tek kod tabanı_'
      ];
      var lineIndex = 0, charIndex = 0, deleting = false;
      var heroVisible = true, typeTimer = null;

      function schedule(wait) {
        clearTimeout(typeTimer);
        typeTimer = setTimeout(step, wait);
      }
      function step() {
        if (!allows('typewriter')) { typeTarget.textContent = LINES[0]; return; }
        if (!heroVisible || document.hidden) { schedule(800); return; }

        var text = LINES[lineIndex];
        charIndex += deleting ? -1 : 1;
        charIndex = L.clamp(charIndex, 0, text.length);
        typeTarget.textContent = text.slice(0, charIndex);

        var slow = tier() !== 'high';
        var wait = deleting ? (slow ? 34 : 20) : (slow ? 66 : 42);
        if (!deleting && charIndex >= text.length) { deleting = true; wait = 2400; }
        else if (deleting && charIndex <= 0) {
          deleting = false;
          lineIndex = (lineIndex + 1) % LINES.length;
          wait = 420;
        }
        schedule(wait);
      }
      function restartTypewriter() {
        clearTimeout(typeTimer);
        if (!allows('typewriter')) { typeTarget.textContent = LINES[0]; return; }
        schedule(140);
      }

      if (hasIO) {
        new IntersectionObserver(function (entries) {
          heroVisible = entries[0].isIntersecting;
        }, { threshold: 0 }).observe(heroSection);
      }
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) restartTypewriter();
      });
      L.bus.on('perf', restartTypewriter);
      restartTypewriter();
    }

    /* ---------- teknoloji şeridi: ekran dışında duraklar ---------- */
    var tickerTrack = $('#tickerTrack');
    if (tickerTrack && hasIO && tickerTrack.parentElement) {
      new IntersectionObserver(function (entries) {
        tickerTrack.style.animationPlayState = entries[0].isIntersecting ? 'running' : 'paused';
      }, { threshold: 0 }).observe(tickerTrack.parentElement);
    }

    /* ---------- skor tablosu karuseli ---------- */
    var track = $('#revTrack');
    var slides = $$('.rev-slide');
    var viewport = $('#revViewport');
    var dotsBox = $('#revDots');
    if (track && slides.length && viewport && dotsBox) {
      var index = 0, autoTimer = null, inView = true, paused = false;
      var counter = $('#revCount');

      slides.forEach(function (slide, i) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = i === 0 ? 'active' : '';
        dot.setAttribute('aria-label', (i + 1) + '. yorum');
        dot.addEventListener('click', function () { go(i); });
        dotsBox.appendChild(dot);
      });
      var dots = $$('button', dotsBox);

      function go(i) {
        index = (i + slides.length) % slides.length;
        track.style.transform = 'translateX(-' + (index * 100) + '%)';
        dots.forEach(function (d, j) { d.classList.toggle('active', j === index); });
        if (counter) counter.textContent = (index + 1) + ' / ' + slides.length;
        slides.forEach(function (s, j) { s.setAttribute('aria-hidden', String(j !== index)); });
      }
      function stop() { clearInterval(autoTimer); autoTimer = null; }
      function play() {
        stop();
        if (!L.motionOK() || !inView || paused || document.hidden) return;
        autoTimer = setInterval(function () { go(index + 1); }, 6800);
      }

      var prev = $('#revPrev'), next = $('#revNext');
      if (prev) prev.addEventListener('click', function () { go(index - 1); });
      if (next) next.addEventListener('click', function () { go(index + 1); });

      viewport.addEventListener('pointerenter', function () { paused = true; stop(); });
      viewport.addEventListener('pointerleave', function () { paused = false; play(); });
      viewport.addEventListener('focusin', function () { paused = true; stop(); });
      viewport.addEventListener('focusout', function () { paused = false; play(); });
      viewport.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      });

      var startX = null;
      viewport.addEventListener('pointerdown', function (e) {
        startX = e.clientX;
        stop();
        try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
      });
      viewport.addEventListener('pointerup', function (e) {
        if (startX !== null && Math.abs(e.clientX - startX) > 46) {
          go(index + (e.clientX < startX ? 1 : -1));
        }
        startX = null;
        play();
      });
      viewport.addEventListener('pointercancel', function () { startX = null; play(); });

      if (hasIO) {
        new IntersectionObserver(function (entries) {
          inView = entries[0].isIntersecting;
          if (inView) play(); else stop();
        }, { threshold: .2 }).observe(viewport);
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stop(); else play();
      });
      L.bus.on('perf', play);

      go(0);
      play();
    }

    /* ---------- SSS ---------- */
    $$('.faq-item').forEach(function (item) {
      var q = $('.faq-q', item);
      if (!q) return;
      q.addEventListener('click', function () {
        var wasOpen = item.classList.contains('open');
        $$('.faq-item.open').forEach(function (other) {
          other.classList.remove('open');
          var otherQ = $('.faq-q', other);
          if (otherQ) otherQ.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          item.classList.add('open');
          q.setAttribute('aria-expanded', 'true');
        }
        L.bus.emit('remeasure');
      });
    });

    /* ---------- fiyat modu ---------- */
    var priceValues = $$('.price-val');
    priceValues.forEach(function (el) { el.dataset.cur = el.dataset.project; });

    function tweenPrice(el, to) {
      var from = parseFloat(el.dataset.cur) || 0;
      el.dataset.cur = to;
      if (!L.motionOK() || from === to) { el.textContent = '₺' + L.fmt(to); return; }
      var t0 = performance.now(), dur = 420;
      function tick(t) {
        var p = L.clamp((t - t0) / dur, 0, 1);
        el.textContent = '₺' + L.fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    $$('.bill-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.dataset.mode;
        $$('.bill-btn').forEach(function (other) {
          var on = other === btn;
          other.classList.toggle('active', on);
          other.setAttribute('aria-pressed', String(on));
        });
        priceValues.forEach(function (el) {
          tweenPrice(el, parseFloat(mode === 'monthly' ? el.dataset.monthly : el.dataset.project));
        });
        $$('.price-per').forEach(function (el) {
          el.textContent = mode === 'project' ? '/proje' : '/ay';
        });
        var note = $('#billNote');
        if (note) {
          note.textContent = mode === 'project'
            ? 'Tek seferlik sabit kapsam — %50 başlangıç, %50 teslimde. Fiyatlara KDV dahil değildir.'
            : 'Aylık abonelik — ilk aydan sonra istediğin zaman iptal. Fiyatlara KDV dahil değildir.';
        }
      });
    });

    $$('[data-package]').forEach(function (anchor) {
      anchor.addEventListener('click', function () {
        var select = $('#fPackage');
        if (select) select.value = anchor.dataset.package;
        L.toast(anchor.dataset.package + " loadout'u forma işlendi", 'info');
      });
    });

    /* ---------- bülten ---------- */
    var newsForm = $('#newsForm');
    if (newsForm) {
      newsForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = $('#newsEmail');
        var value = input ? input.value.trim() : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
          if (input) {
            input.classList.add('bad');
            setTimeout(function () { input.classList.remove('bad'); }, 520);
            input.focus();
          }
          if (L.audio) L.audio.play('error');
          L.toast('Geçerli bir e-posta gir.', 'bad');
          return;
        }
        var wrap = $('#newsWrap');
        if (wrap) {
          wrap.innerHTML =
            '<h4>PATCH NOTES</h4>' +
            '<p class="news-ok"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>' +
            '<path d="M8 12.5l3 3 5.5-6"/></svg> Listeye eklendin — ilk sayı yakında.</p>' +
            '<p class="f-note">Tek tıkla çıkabilirsin.</p>';
        }
        L.toast('Patch notes aboneliği başladı ✦', 'ok');
        if (L.hud) L.hud.addXp(10, 'bülten');
        L.bus.emit('remeasure');
      });
    }

    var year = $('#year');
    if (year) year.textContent = new Date().getFullYear();
  });
})(window.L);