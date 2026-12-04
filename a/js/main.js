/* =========================================================
   LODOS.DEV — BAŞLATICI
   Kademeye göre boot · modül orkestrasyonu · Konami · kısayollar
   En son yüklenir; tüm modüller L.modules içine kayıtlıdır.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;
  var started = false;

  var boot = $('#boot');
  var bootLog = $('#bootLog');

  var BOOT_LINES = [
    '> LODOS BIOS v2026.12  ................ OK',
    '> GPU profili: kalite kademesi seçildi .. OK',
    '> asset pack: quests, skills, shader ... OK',
    '> audio engine: WebAudio synth ......... OK',
    '> PARTY READY — PRESS START'
  ];

  function killBoot() {
    if (!boot || boot.classList.contains('gone')) return;
    boot.classList.add('gone');
    setTimeout(function () {
      if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
      boot = null;
      bootLog = null;
      L.bus.emit('remeasure');
    }, 420);
  }

  function isTyping(target) {
    if (!target) return false;
    var tag = (target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable === true;
  }

  function start() {
    if (started) return;
    started = true;

    /* --- modülleri kayıt sırasıyla, izole çalıştır --- */
    L.modules.forEach(function (mod) {
      try { mod.init(); }
      catch (err) { console.error('[LODOS] modül hatası: ' + mod.name, err); }
    });

    /* --- boot: kademeye göre kısalır, her koşulda kapanır --- */
    var tier = L.perf ? L.perf.tier : 'high';
    var fast = L.reduced || tier === 'low';
    var total = fast ? 280 : (tier === 'balanced' ? 1150 : 2100);

    if (boot) {
      if (bootLog) {
        if (fast) {
          bootLog.textContent = BOOT_LINES.join('\n');
        } else {
          var stepMs = (total - 320) / BOOT_LINES.length;
          BOOT_LINES.forEach(function (text, i) {
            setTimeout(function () {
              if (bootLog) bootLog.textContent += text + '\n';
            }, 90 + i * stepMs);
          });
        }
      }
      boot.addEventListener('click', killBoot);
      window.addEventListener('keydown', function skipBoot(e) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') killBoot();
        window.removeEventListener('keydown', skipBoot);
      });
      setTimeout(killBoot, total);
    }

    /* --- GOD MODE / KONAMI --- */
    var SEQUENCE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
                    'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    var position = 0;

    function godMode() {
      document.body.dataset.theme = 'god';
      L.store.set('theme', 'god');
      $$('.swatch').forEach(function (s) { s.classList.remove('active'); });

      if (L.hud) L.hud.unlock('konami');
      L.toast('GOD MODE AÇIK — renk kilitleri kaldırıldı!', 'ach');
      if (L.audio) { L.audio.unlock(); L.audio.play('start'); }

      if (L.fx) {
        var heavy = L.perf && L.perf.tier === 'high';
        var colors = heavy
          ? ['#39FF88', '#22E4FF', '#FF2E88', '#FFB020', '#A855F7']
          : ['#39FF88', '#FF2E88'];
        colors.forEach(function (color, i) {
          setTimeout(function () {
            L.fx.burst(window.innerWidth * (0.25 + i * 0.16), window.innerHeight * 0.4, color, 20);
          }, i * 120);
        });
      }
      if (L.terminal) L.terminal.print('GOD MODE etkin. Renk paleti kilitleri kaldırıldı.', 't-epic');
    }
    L.bus.on('konami', godMode);

    window.addEventListener('keydown', function (e) {
      if (isTyping(e.target)) return;
      var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === SEQUENCE[position]) {
        position++;
        if (position === SEQUENCE.length) { position = 0; godMode(); }
      } else {
        position = (key === SEQUENCE[0]) ? 1 : 0;
      }
    });

    /* --- kısayollar: / terminal · M ses · P kademe --- */
    window.addEventListener('keydown', function (e) {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        var section = $('#terminal');
        if (section) section.scrollIntoView({ behavior: L.motionOK() ? 'smooth' : 'auto' });
        setTimeout(function () {
          if (L.terminal) { L.terminal.boot(); L.terminal.focus(); }
        }, L.motionOK() ? 600 : 50);
        return;
      }

      if (e.key.toLowerCase() === 'm' && L.audio) {
        L.audio.setMuted(!L.audio.isMuted());
        L.toast(L.audio.isMuted() ? 'Ses kapatıldı (M)' : 'Ses açıldı (M)', 'info');
        return;
      }

      if (e.key.toLowerCase() === 'p' && L.perf) {
        var tiers = L.perf.tiers;
        L.perf.setTier(tiers[(tiers.indexOf(L.perf.tier) + 1) % tiers.length]);
      }
    });

    /* --- hero: oyuna başla --- */
    var startBtn = $('#startBtn');
    if (startBtn) {
      startBtn.addEventListener('click', function () {
        if (L.audio) { L.audio.unlock(); L.audio.play('start'); }
        if (L.hud) L.hud.unlock('first');
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) L.bus.emit('remeasure');
    });

    /* --- ilk ziyarette tek seferlik bilgilendirme --- */
    if (!L.store.get('perfHint', false)) {
      setTimeout(function () {
        L.store.set('perfHint', true);
        var label = L.perf ? L.perf.label() : 'YÜKSEK';
        L.toast('Bu cihaz için ' + label + ' modu seçildi. P tuşu veya ⚙ ile değiştirebilirsin.', 'info');
      }, fast ? 900 : 2600);
    }

    console.log(
      '%cLODOS.DEV',
      'color:#39FF88;font-size:20px;font-weight:bold',
      '\n/ → terminal · M → ses · P → performans kademesi · ↑↑↓↓←→←→BA → god mode'
    );
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window.L);