/* =========================================================
   LODOS.DEV — HUD
   XP · seviye · başarım · tema · ayar çekmeceleri
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var ACH = [
    { id: 'first',   ic: '🎮', name: 'İLK TEMAS',   xp: 10, desc: 'Üsse giriş yaptın ve keşfe başladın.' },
    { id: 'quest',   ic: '🗺️', name: 'GÖREV AVCISI', xp: 25, desc: 'Üç farklı görev kaydını inceledin.' },
    { id: 'hacker',  ic: '⌨️', name: 'HACKER',      xp: 20, desc: 'Konsolda ilk komutunu çalıştırdın.' },
    { id: 'reflex',  ic: '⚡', name: 'REFLEKS',     xp: 40, desc: 'Reflex testinde 250 ms altına indin.' },
    { id: 'konami',  ic: '🕹️', name: 'KONAMI',      xp: 50, desc: 'Gizli kodu girdin. God mode açık.' },
    { id: 'style',   ic: '🎨', name: 'TARZ SAHİBİ', xp: 15, desc: 'Accent temasını değiştirdin.' },
    { id: 'guild',   ic: '🛡️', name: 'LONCA ÜYESİ', xp: 60, desc: 'Lobi formunu gönderdin.' },
    { id: 'explore', ic: '🧭', name: 'KAŞİF',       xp: 20, desc: 'Haritanın en altına kadar indin.' }
  ];

  var THEMES = ['phos', 'cyan', 'magenta', 'amber', 'violet'];
  var state = { xp: 0, unlocked: [] };
  var els = {};
  var seenQuests = {};
  var openPanel = null;

  function level() { return 1 + Math.floor(state.xp / 100); }
  function save() { L.store.set('progress', { xp: state.xp, unlocked: state.unlocked }); }

  function paint() {
    var lv = level(), inLv = state.xp % 100;
    if (els.hudLevel) els.hudLevel.textContent = 'LV.' + String(lv).padStart(2, '0');
    if (els.hudXp) els.hudXp.style.width = inLv + '%';
    if (els.hudXpText) els.hudXpText.textContent = inLv + '/100 XP';
    if (els.playerLevel) els.playerLevel.textContent = String(lv).padStart(2, '0');
    if (els.playerXp) els.playerXp.style.width = inLv + '%';
    if (els.playerXpText) els.playerXpText.textContent = inLv + ' / 100 XP';
    if (els.achCount) els.achCount.textContent = state.unlocked.length + ' / ' + ACH.length;
    if (els.achXp) els.achXp.textContent = L.fmt(state.xp);
    $$('.ach').forEach(function (node) {
      node.classList.toggle('on', state.unlocked.indexOf(node.dataset.ach) > -1);
    });
  }

  function addXp(amount, reason) {
    if (!amount) return;
    var before = level();
    state.xp += amount;
    save();
    paint();
    L.toast('+' + amount + ' XP' + (reason ? ' · ' + reason : ''), 'xp');
    if (L.audio) L.audio.play('xp');
    if (level() > before) {
      if (els.badge) {
        els.badge.classList.remove('pop');
        void els.badge.offsetWidth;
        els.badge.classList.add('pop');
      }
      L.toast('SEVİYE ATLADIN → ' + level() + '. SEVİYE', 'ach');
      if (L.audio) L.audio.play('level');
      if (L.fx) L.fx.burst(window.innerWidth - 110, 70, '#FFB020', 34);
    }
  }

  function unlock(id) {
    if (state.unlocked.indexOf(id) > -1) return false;
    var a = null;
    for (var i = 0; i < ACH.length; i++) if (ACH[i].id === id) a = ACH[i];
    if (!a) return false;
    state.unlocked.push(id);
    save();
    paint();
    L.toast('BAŞARIM: ' + a.name + ' (+' + a.xp + ' XP)', 'ach');
    if (L.audio) L.audio.play('ach');
    if (L.fx) L.fx.burst(window.innerWidth / 2, window.innerHeight * .34, '#A855F7', 30);
    addXp(a.xp);
    return true;
  }

  function setTheme(name, silent) {
    document.body.dataset.theme = name;
    L.store.set('theme', name);
    $$('.swatch').forEach(function (s) {
      s.classList.toggle('active', s.dataset.theme === name);
    });
    if (!silent) {
      unlock('style');
      L.toast('Tema: ' + String(name).toUpperCase(), 'info');
    }
  }

  function closeDrawer() {
    if (!openPanel) return;
    var panel = openPanel;
    var scrim = $('#drawerScrim');
    openPanel = null;
    panel.classList.remove('on');
    if (scrim) scrim.classList.remove('on');
    document.body.classList.remove('lock');
    if (L.audio) L.audio.play('close');
    setTimeout(function () {
      /* aynı panel hızlıca yeniden açıldıysa gizleme */
      if (!panel.classList.contains('on')) panel.hidden = true;
      if (!openPanel && scrim) scrim.hidden = true;
    }, 330);
  }

  function showDrawer(selector) {
    var panel = $(selector);
    var scrim = $('#drawerScrim');
    if (!panel || !scrim) return;
    if (openPanel === panel) { closeDrawer(); return; }
    closeDrawer();
    panel.hidden = false;
    scrim.hidden = false;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        panel.classList.add('on');
        scrim.classList.add('on');
      });
    });
    document.body.classList.add('lock');
    openPanel = panel;
    if (L.audio) L.audio.play('open');
    var closeBtn = $('[data-drawer-close]', panel);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  L.register('hud', function () {
    var saved = L.store.get('progress', null);
    if (saved && typeof saved.xp === 'number' && Array.isArray(saved.unlocked)) {
      state = { xp: Math.max(0, saved.xp), unlocked: saved.unlocked.slice() };
    }

    els = {
      hudLevel: $('#hudLevel'), hudXp: $('#hudXp'), hudXpText: $('#hudXpText'),
      playerLevel: $('#playerLevel'), playerXp: $('#playerXp'), playerXpText: $('#playerXpText'),
      achCount: $('#achCount'), achXp: $('#achXp'), badge: $('#achBtn')
    };

    var list = $('#achList');
    if (list) {
      list.innerHTML = ACH.map(function (a) {
        return '<div class="ach" data-ach="' + a.id + '">' +
          '<span class="ach-ic">' + a.ic + '</span>' +
          '<div><h4>' + a.name + '</h4><p>' + a.desc + '</p></div>' +
          '<b>+' + a.xp + '</b></div>';
      }).join('');
    }

    L.hud = {
      addXp: addXp,
      unlock: unlock,
      setTheme: setTheme,
      themes: THEMES,
      list: ACH,
      xp: function () { return state.xp; },
      level: level,
      unlocked: function () { return state.unlocked.slice(); },
      questSeen: function (id) {
        seenQuests[id] = true;
        if (Object.keys(seenQuests).length >= 3) unlock('quest');
      },
      closeDrawer: closeDrawer,
      isDrawerOpen: function () { return !!openPanel; },
      reset: function () {
        state = { xp: 0, unlocked: [] };
        seenQuests = {};
        save();
        paint();
      }
    };

    var storedTheme = L.store.get('theme', 'phos');
    setTheme(typeof storedTheme === 'string' ? storedTheme : 'phos', true);
    paint();

    var achBtn = $('#achBtn'), setBtn = $('#setBtn'), scrim = $('#drawerScrim');
    if (achBtn) achBtn.addEventListener('click', function () { showDrawer('#achPanel'); });
    if (setBtn) setBtn.addEventListener('click', function () { showDrawer('#setPanel'); });
    if (scrim) scrim.addEventListener('click', closeDrawer);
    $$('[data-drawer-close]').forEach(function (b) { b.addEventListener('click', closeDrawer); });

    /* ---- görüntü ayarları ---- */
    var defaults = { crt: true, scan: true, particles: true, motion: true };
    var prefs = L.store.get('prefs', null);
    if (!prefs || typeof prefs !== 'object') prefs = {};
    Object.keys(defaults).forEach(function (k) {
      if (typeof prefs[k] !== 'boolean') prefs[k] = defaults[k];
    });

    function applyPrefs() {
      document.body.classList.toggle('no-crt', !prefs.crt);
      document.body.classList.toggle('no-scan', !prefs.scan);
      document.body.classList.toggle('no-particles', !prefs.particles);
      document.body.classList.toggle('no-motion', !prefs.motion);
      [['setCrt', 'crt'], ['setScan', 'scan'], ['setParticles', 'particles'], ['setMotion', 'motion']]
        .forEach(function (pair) {
          var input = $('#' + pair[0]);
          if (input) input.checked = !!prefs[pair[1]];
        });
      L.store.set('prefs', prefs);
      L.bus.emit('prefs', prefs);
    }

    [['setCrt', 'crt', 'CRT'], ['setScan', 'scan', 'TARAMA ÇİZGİLERİ'],
     ['setParticles', 'particles', 'PARÇACIKLAR'], ['setMotion', 'motion', 'ANİMASYON']]
      .forEach(function (row) {
        var input = $('#' + row[0]);
        if (!input) return;
        input.addEventListener('change', function () {
          prefs[row[1]] = input.checked;
          applyPrefs();
          L.toast(row[2] + ': ' + (input.checked ? 'AÇIK' : 'KAPALI'), 'info');
        });
      });

    var soundSwitch = $('#setSound');
    if (soundSwitch) {
      soundSwitch.addEventListener('change', function () {
        if (L.audio) L.audio.setMuted(!soundSwitch.checked);
      });
    }
    applyPrefs();

    $$('.swatch').forEach(function (s) {
      s.addEventListener('click', function () { setTheme(s.dataset.theme); });
    });

    /* ---- iki adımlı sıfırlama ---- */
    var resetBtn = $('#resetProgress');
    var armed = false, armTimer = null;
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (!armed) {
          armed = true;
          resetBtn.textContent = 'EMİN MİSİN? TEKRAR BAS';
          armTimer = setTimeout(function () {
            armed = false;
            resetBtn.textContent = 'İLERLEMEYİ SIFIRLA';
          }, 4000);
          return;
        }
        clearTimeout(armTimer);
        armed = false;
        resetBtn.textContent = 'İLERLEMEYİ SIFIRLA';
        L.hud.reset();
        setTheme('phos', true);
        L.toast('İlerleme sıfırlandı. Yeni run başlıyor.', 'info');
      });
    }

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openPanel) closeDrawer();
    });
  });
})(window.L);