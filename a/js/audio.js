/* =========================================================
   LODOS.DEV — SES
   WebAudio ile sentezlenen arayüz sesleri. Dosya yok.
   Varsayılan: AÇIK. Üst barda tek tıkla susturma.
   ========================================================= */
(function (L) {
  'use strict';

  var ctx = null, master = null, ready = false, muted = false, lastHover = 0;

  var RECIPES = {
    hover: { type: 'square',   f: [1180],                 dur: .035, gain: .014 },
    click: { type: 'triangle', f: [620, 880],             dur: .07,  gain: .05  },
    open:  { type: 'sawtooth', f: [320, 620, 880],        dur: .16,  gain: .042 },
    close: { type: 'sawtooth', f: [700, 380],             dur: .13,  gain: .032 },
    key:   { type: 'square',   f: [1500],                 dur: .018, gain: .010 },
    xp:    { type: 'triangle', f: [740, 988],             dur: .12,  gain: .048 },
    level: { type: 'square',   f: [523, 659, 784, 1046],  dur: .42,  gain: .055 },
    ach:   { type: 'triangle', f: [659, 880, 1174, 1568], dur: .50,  gain: .055 },
    error: { type: 'sawtooth', f: [150, 110],             dur: .16,  gain: .045 },
    start: { type: 'square',   f: [392, 523, 659, 880],   dur: .50,  gain: .05  },
    tick:  { type: 'square',   f: [880],                  dur: .03,  gain: .03  }
  };

  function ensure() {
    if (ready) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      ready = true;
      return true;
    } catch (e) { return false; }
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function play(name) {
    if (muted || !ensure()) return;
    resume();
    var r = RECIPES[name];
    if (!r) return;
    if (name === 'hover' || name === 'key') {
      var now = performance.now();
      if (now - lastHover < 65) return;
      lastHover = now;
    }
    var t0 = ctx.currentTime;
    var step = r.dur / r.f.length;
    r.f.forEach(function (freq, i) {
      var start = t0 + i * step;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = r.type;
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(r.gain, start + .008);
      g.gain.exponentialRampToValueAtTime(.0001, start + step * 1.7);
      osc.connect(g);
      g.connect(master);
      osc.start(start);
      osc.stop(start + step * 1.9);
    });
  }

  L.register('audio', function () {
    var btn = L.$('#soundBtn');
    var sw = L.$('#setSound');

    function paint(on) {
      if (btn) {
        btn.classList.toggle('muted', !on);
        btn.setAttribute('aria-pressed', String(on));
        btn.setAttribute('aria-label', on ? 'Sesi kapat' : 'Sesi aç');
      }
      var label = L.$('#soundLabel');
      if (label) label.textContent = on ? 'Ses açık' : 'Ses kapalı';
      if (sw) sw.checked = on;
    }

    muted = L.store.get('muted', false) === true;

    L.audio = {
      play: play,
      unlock: resume,
      isMuted: function () { return muted; },
      setMuted: function (v) {
        muted = !!v;
        L.store.set('muted', muted);
        if (master) master.gain.value = muted ? 0 : 1;
        paint(!muted);
        L.bus.emit('sound', !muted);
      }
    };

    L.bus.on('sound', paint);
    paint(!muted);

    if (btn) {
      btn.addEventListener('click', function () {
        L.audio.setMuted(!muted);
        if (!muted) play('click');
        L.toast(muted ? 'Ses kapatıldı' : 'Ses açıldı', 'info');
      });
    }

    /* Tarayıcı otomatik oynatma politikası: ilk kullanıcı hareketinde aç */
    ['pointerdown', 'keydown'].forEach(function (evt) {
      window.addEventListener(evt, function once() {
        resume();
        window.removeEventListener(evt, once);
      }, { once: true });
    });

    /* Görünür bir olaya bağlı olmayan ses yok: hover ve tıklama geri bildirimi */
    document.addEventListener('pointerover', function (e) {
      if (!L.fine || !e.target.closest) return;
      if (e.target.closest('a,button,.quest,.skill,.qf,.swatch')) play('hover');
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      var t = e.target.closest('a,button');
      if (t && t.id !== 'soundBtn') play('click');
    });
  });
})(window.L);