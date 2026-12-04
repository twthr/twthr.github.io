/* =========================================================
   LODOS.DEV — GÖRSEL EFEKTLER (kademeye duyarlı)
   Tek rAF döngüsü · kare hızı ölçümü · ölçülmüş parallax
   Döngü sadece gerektiğinde çalışır, kademeye göre kapanır.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$;

  var cv = null, ctx = null;
  var W = 0, H = 0, dpr = 1;
  var stars = [], sparks = [];
  var mx = -999, my = -999;
  var rafId = null, lastFrame = 0, lastDraw = 0, cleared = false;

  var reticle = null, rx = 0, ry = 0, tx = 0, ty = 0, rs = 1, rTarget = 1, rShown = false;
  var parallax = [];

  var COLORS = ['#39FF88', '#22E4FF', '#FF2E88', '#FFB020', '#A855F7', '#E6F0FF'];

  /* kare hızı ölçümü */
  var mAcc = 0, mCount = 0, cooldown = 0;

  function perf() { return L.perf; }
  function cap() { return L.perf ? L.perf.caps() : { stars: 40, dpr: 1, fps: 60, links: false, burst: 20 }; }
  function on(key) { return L.perf ? L.perf.allows(key) : true; }

  function makeStar(spread) {
    return {
      x: Math.random() * W,
      y: spread ? Math.random() * H : H + 10,
      vx: L.rand(-.14, .26),
      vy: L.rand(-.40, -.12),
      r: L.rand(.8, 2.0),
      c: COLORS[(Math.random() * COLORS.length) | 0],
      a: L.rand(.3, .8)
    };
  }

  function resize() {
    if (!ctx) return;
    var c = cap();
    dpr = Math.min(window.devicePixelRatio || 1, c.dpr);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.max(1, Math.floor(W * dpr));
    cv.height = Math.max(1, Math.floor(H * dpr));
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var areaScale = L.clamp((W * H) / (1440 * 900), .45, 1);
    var count = Math.round(c.stars * areaScale);
    stars = [];
    for (var i = 0; i < count; i++) stars.push(makeStar(true));
    sparks.length = 0;
    cleared = false;
    measureParallax();
  }

  function burst(x, y, color, count) {
    if (!ctx || !on('particles') || !L.motionOK()) return;
    var max = cap().burst;
    if (!max) return;
    var n = Math.min(count || max, max);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var speed = L.rand(1.6, 6.2);
      sparks.push({
        x: x, y: y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 1.5,
        life: 1, s: L.rand(2, 4.4),
        c: color || COLORS[(Math.random() * COLORS.length) | 0]
      });
    }
    if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
    cleared = false;
    ensureLoop();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    cleared = false;
    var i, s;

    for (i = 0; i < stars.length; i++) {
      s = stars[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.y < -14 || s.x < -14 || s.x > W + 14) s = stars[i] = makeStar(false);
      ctx.globalAlpha = s.a;
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    if (on('links') && mx > -500) {
      ctx.globalAlpha = .13;
      ctx.strokeStyle = '#22E4FF';
      ctx.lineWidth = .6;
      ctx.beginPath();
      for (i = 0; i < stars.length; i++) {
        s = stars[i];
        var dx = s.x - mx, dy = s.y - my;
        if (dx * dx + dy * dy < 20000) { ctx.moveTo(s.x, s.y); ctx.lineTo(mx, my); }
      }
      ctx.stroke();
    }

    for (i = sparks.length - 1; i >= 0; i--) {
      var p = sparks[i];
      p.x += p.vx; p.y += p.vy; p.vy += .13; p.vx *= .985; p.life -= .02;
      if (p.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }

  /* ---- parallax: ölçüler önbellekte, kaydırmada layout okunmaz ---- */
  function measureParallax() {
    if (!parallax.length) return;
    var y = window.scrollY || 0;
    parallax.forEach(function (item) {
      var parent = item.el.parentElement;
      if (!parent) return;
      item.el.style.transform = '';
      var r = parent.getBoundingClientRect();
      item.top = r.top + y;
      item.h = r.height;
    });
    applyParallax(y);
  }

  function applyParallax(y) {
    if (!on('parallax')) return;
    var vh = window.innerHeight;
    for (var i = 0; i < parallax.length; i++) {
      var o = parallax[i];
      var offset = (o.top - y + o.h / 2 - vh / 2) * o.k;
      o.el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
    }
  }

  function clearParallax() {
    parallax.forEach(function (o) { o.el.style.transform = ''; });
  }

  /* ---- döngü yönetimi ---- */
  function needsLoop() {
    return on('particles') || on('reticle');
  }

  function ensureLoop() {
    if (rafId !== null || !needsLoop()) return;
    lastFrame = 0; lastDraw = 0; mAcc = 0; mCount = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (ctx && !cleared) { ctx.clearRect(0, 0, W, H); cleared = true; }
    if (reticle) reticle.classList.remove('show');
    rShown = false;
  }

  function frame(t) {
    rafId = requestAnimationFrame(frame);

    var busy = document.hidden || document.body.classList.contains('lock');
    if (busy) { lastFrame = t; return; }

    /* kare hızı ölçümü: her rAF tick'inde, çizim sınırından bağımsız */
    if (lastFrame) {
      var dt = t - lastFrame;
      if (dt > 0 && dt < 250) { mAcc += dt; mCount++; }
      if (mCount >= 48) {
        var avg = mAcc / mCount;
        var fps = Math.round(1000 / avg);
        if (L.perf) L.perf.reportFps(fps);
        if (L.perf && L.perf.auto && t > cooldown && avg > 24 && t > 2200) {
          if (L.perf.downgrade()) cooldown = t + 6000;
        }
        mAcc = 0; mCount = 0;
      }
    }
    lastFrame = t;

    var c = cap();
    var interval = c.fps > 0 ? (1000 / c.fps) - 1.5 : 1000;
    if (ctx && on('particles') && (t - lastDraw) >= interval) {
      lastDraw = t;
      render();
    }

    if (reticle && rShown && on('reticle')) {
      rx += (tx - rx) * .22;
      ry += (ty - ry) * .22;
      rs += (rTarget - rs) * .16;
      reticle.style.transform =
        'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0) translate(-50%,-50%) scale(' + rs.toFixed(3) + ')';
    }
  }

  L.register('fx', function () {
    cv = $('#starfield');
    reticle = $('#cursor');

    if (cv && cv.getContext) {
      ctx = cv.getContext('2d', { alpha: true });
      if (ctx) {
        resize();
        var rt = null;
        window.addEventListener('resize', function () {
          clearTimeout(rt);
          rt = setTimeout(resize, 180);
        }, { passive: true });
        window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; }, { passive: true });
        window.addEventListener('pointerleave', function () { mx = -999; my = -999; });
      }
    }

    L.fx = { burst: burst, remeasure: measureParallax };

    parallax = L.$$('[data-parallax]').map(function (el) {
      return { el: el, k: parseFloat(el.dataset.parallax) || 0, top: 0, h: 0 };
    });
    measureParallax();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureParallax).catch(function () {});
    }

    L.bus.on('scroll', applyParallax);
    L.bus.on('perf', function () {
      resize();
      if (!on('parallax')) clearParallax(); else measureParallax();
      if (needsLoop()) ensureLoop(); else stopLoop();
    });
    L.bus.on('remeasure', measureParallax);

    if (L.fine && reticle) {
      window.addEventListener('pointermove', function (e) {
        if (!on('reticle')) return;
        tx = e.clientX; ty = e.clientY;
        if (!rShown) { rx = tx; ry = ty; rShown = true; reticle.classList.add('show'); }
      }, { passive: true });
      document.addEventListener('pointerover', function (e) {
        if (!e.target.closest) return;
        rTarget = e.target.closest('a,button,.quest,.skill,input,select,textarea,.swatch') ? 1.6 : 1;
      });
      document.addEventListener('mouseout', function (e) {
        if (!e.relatedTarget) { reticle.classList.remove('show'); rShown = false; }
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { mAcc = 0; mCount = 0; lastFrame = 0; }
      else ensureLoop();
    });

    if (needsLoop()) ensureLoop(); else stopLoop();
  });
})(window.L);