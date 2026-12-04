/* =========================================================
   LODOS.DEV — CANLI KONSOL
   Komut yorumlayıcı · geçmiş · Tab tamamlama · reflex oyunu
   Çıktı tamponu sınırlı: uzun oturumda DOM büyümez.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var MAX_LINES = 220;

  var HELP = [
    ['help', 'bu listeyi gösterir'],
    ['whoami', 'stüdyo kimliği'],
    ['skills', 'yetenek ağacı ve seviyeler'],
    ['quests', 'görev kayıtları listesi'],
    ['quest <id>', 'görev detayını açar (örn: quest q1)'],
    ['stack', 'teknoloji yığını'],
    ['open <bölüm>', 'bölüme gider (skills|quests|process|pricing|contact)'],
    ['perf', 'performans kademesini gösterir'],
    ['perf <mod>', 'high | balanced | low | auto'],
    ['theme <ad>', 'phos | cyan | magenta | amber | violet'],
    ['sound', 'sesi açar / kapatır (sound on|off)'],
    ['xp', 'seviye ve başarım durumu'],
    ['play', 'reflex mini oyunu (SPACE)'],
    ['roll', 'd20 zar at'],
    ['contact', 'iletişim bilgileri'],
    ['date', 'sunucu saati'],
    ['echo <metin>', 'metni geri yazar'],
    ['clear', 'ekranı temizler']
  ];

  var SECTIONS = {
    hero: '#hero', skills: '#skills', quests: '#quests', process: '#process',
    terminal: '#terminal', reviews: '#reviews', pricing: '#pricing',
    faq: '#faq', contact: '#contact'
  };

  L.register('terminal', function () {
    var out = $('#termOut');
    var body = $('#termBody');
    var input = $('#termInput');
    var form = $('#termForm');
    if (!out || !input || !form || !body) return;

    var history = [], hIndex = -1, commandCount = 0, booted = false;
    var game = { state: 'idle', t0: 0, timer: null };

    function trim() {
      while (out.children.length > MAX_LINES) out.removeChild(out.firstChild);
    }
    function scrollDown() { body.scrollTop = body.scrollHeight; }

    function print(text, cls) {
      var line = document.createElement('div');
      line.className = cls || 't-dim';
      line.textContent = text;
      out.appendChild(line);
      trim();
      scrollDown();
      return line;
    }
    function printHTML(markup, cls) {
      var line = document.createElement('div');
      line.className = cls || 't-dim';
      line.innerHTML = markup;
      out.appendChild(line);
      trim();
      scrollDown();
      return line;
    }
    function gap() { print(' ', 't-dim'); }

    function boot() {
      if (booted) return;
      booted = true;
      print('LODOS.DEV shell v2026.12 — hoş geldin.', 't-ok');
      print('Komutlar: help · Kalite: perf · Mini oyun: play', 't-sys');
      gap();
    }

    function questData() { return (L.quests && L.quests.data) || {}; }

    /* ---------- reflex mini oyunu ---------- */
    function stopGame(message) {
      clearTimeout(game.timer);
      game.timer = null;
      game.state = 'idle';
      if (message) print(message, 't-warn');
    }
    function startGame() {
      stopGame();
      game.state = 'wait';
      print('REFLEX TESTİ — satır YEŞİL olunca SPACE. İptal: quit', 't-info');
      print('hazırlan…', 't-warn');
      game.timer = setTimeout(function () {
        game.state = 'go';
        game.t0 = performance.now();
        print('>>> ŞİMDİ! SPACE <<<', 't-ok');
        if (L.audio) L.audio.play('tick');
      }, L.rand(1300, 3200));
    }
    function finishReflex() {
      var ms = Math.round(performance.now() - game.t0);
      game.state = 'idle';
      var grade = ms < 180 ? 'İNSAN MI?' : ms < 250 ? 'PRO OYUNCU' : ms < 350 ? 'İYİ REFLEKS' : 'ISINMA TURU';
      print('Süre: ' + ms + ' ms — ' + grade, ms < 250 ? 't-ok' : 't-info');
      if (L.hud) {
        L.hud.addXp(ms < 250 ? 25 : 8, 'reflex ' + ms + 'ms');
        if (ms < 250) L.hud.unlock('reflex');
      }
      if (L.fx) L.fx.burst(window.innerWidth / 2, window.innerHeight / 2, ms < 250 ? '#39FF88' : '#22E4FF', 22);
      print('Tekrar için: play', 't-sys');
    }

    /* ---------- performans komutu ---------- */
    function perfCommand(arg) {
      if (!L.perf) { print('Performans yöneticisi yüklü değil.', 't-err'); return; }

      if (!arg) {
        var c = L.perf.caps();
        print('Kademe: ' + L.perf.label() + '  ·  otomatik düşürme: ' + (L.perf.auto ? 'AÇIK' : 'KAPALI'), 't-ok');
        print('  parçacık : ' + (c.stars ? c.stars + ' adet @ ' + c.fps + ' FPS' : 'kapalı'), 't-dim');
        print('  piksel   : ' + c.dpr + 'x', 't-dim');
        print('  grain    : ' + (L.perf.allows('grain') ? 'açık' : 'kapalı') +
              '   çizgi: ' + (L.perf.allows('scan') ? 'açık' : 'kapalı') +
              '   CRT: ' + (L.perf.allows('crt') ? 'açık' : 'kapalı'), 't-dim');
        print('  parallax : ' + (L.perf.allows('parallax') ? 'açık' : 'kapalı') +
              '   nişangah: ' + (L.perf.allows('reticle') ? 'açık' : 'kapalı'), 't-dim');
        print('Değiştir: perf high | perf balanced | perf low | perf auto', 't-sys');
        return;
      }

      if (arg === 'auto') {
        var box = $('#perfAuto');
        if (box) {
          box.checked = !box.checked;
          box.dispatchEvent(new Event('change', { bubbles: true }));
          print('Otomatik düşürme: ' + (box.checked ? 'AÇIK' : 'KAPALI'), 't-ok');
        } else print('Otomatik anahtarı bulunamadı.', 't-err');
        return;
      }

      if (L.perf.tiers.indexOf(arg) > -1) {
        if (L.perf.tier === arg) { print('Zaten bu kademede: ' + L.perf.label(), 't-warn'); return; }
        L.perf.setTier(arg);
        print('Kademe uygulandı: ' + L.perf.label(), 't-ok');
        return;
      }
      print('Kullanım: perf | perf high | perf balanced | perf low | perf auto', 't-err');
    }

    /* ---------- yorumlayıcı ---------- */
    function run(raw) {
      var line = String(raw == null ? '' : raw).trim();
      if (!line) return;

      printHTML('<b>ziyaretci@lodos:~$</b> ' + L.esc(line), 't-cmd');
      history.push(line);
      if (history.length > 60) history.shift();
      hIndex = history.length;

      if (L.hud) L.hud.unlock('hacker');
      commandCount++;
      if (commandCount <= 12 && L.hud) L.hud.addXp(2, 'komut');

      var parts = line.split(/\s+/);
      var cmd = parts[0].toLowerCase();
      var arg = (parts[1] || '').toLowerCase();

      switch (cmd) {
        case 'help':
          print('KULLANILABİLİR KOMUTLAR', 't-ok');
          HELP.forEach(function (row) { print('  ' + L.pad(row[0], 17) + row[1], 't-dim'); });
          print('  ↑/↓ geçmiş · Tab tamamlama · gizli: konami, sudo', 't-sys');
          break;

        case 'whoami':
          print('LODOS.DEV — bağımsız oyun & yazılım stüdyosu', 't-ok');
          print('Kuruluş: 2017 · Karaköy, İstanbul · 9 kişilik parti', 't-dim');
          print('Sınıf: Creative Developer / Game Studio · 120+ shipped build', 't-dim');
          break;

        case 'skills':
          [['Frontend Mimari', 95], ['Oyun Geliştirme', 92], ['Backend & API', 85],
           ['3D & Shader', 78], ['Netcode', 72], ['UX & Büyüme', 88]]
            .forEach(function (row) {
              var filled = Math.round(row[1] / 5);
              print('  ' + L.pad(row[0], 18) + '[' + '█'.repeat(filled) + '░'.repeat(20 - filled) + '] ' + row[1], 't-info');
            });
          break;

        case 'quests': {
          var data = questData();
          var keys = Object.keys(data);
          if (!keys.length) { print('Görev verisi yüklenemedi.', 't-err'); break; }
          print(L.pad('ID', 8) + L.pad('AD', 20) + L.pad('TÜR', 9) + 'NADİRLİK', 't-ok');
          keys.forEach(function (key) {
            var d = data[key];
            print('  ' + L.pad(d.id, 6) + L.pad(d.title, 20) + L.pad(d.cat, 9) + d.rarity, 't-dim');
          });
          print('Detay: quest q1', 't-sys');
          break;
        }

        case 'quest':
          if (questData()[arg] && L.quests.openById(arg)) print('Görev açılıyor: ' + arg.toUpperCase(), 't-ok');
          else print('Kullanım: quest q1 … q6', 't-err');
          break;

        case 'stack':
          print('Oyun    : Unity, Godot 4, C#, GDScript, FMOD', 't-info');
          print('Web     : TypeScript, Next.js, Astro, Remix, GSAP', 't-info');
          print('Grafik  : WebGL2, GLSL, Three.js, Blender', 't-info');
          print('Backend : Node, Rust, Postgres, Redis, WebSocket', 't-info');
          break;

        case 'open':
          if (SECTIONS[arg]) {
            var target = $(SECTIONS[arg]);
            if (target) {
              target.scrollIntoView({ behavior: L.motionOK() ? 'smooth' : 'auto' });
              print('Işınlanılıyor → ' + arg, 't-ok');
            } else print('Bölüm bulunamadı: ' + arg, 't-err');
          } else {
            print('Bölümler: ' + Object.keys(SECTIONS).join(', '), 't-err');
          }
          break;

        case 'perf':
          perfCommand(arg);
          break;

        case 'theme':
          if (L.hud && L.hud.themes.indexOf(arg) > -1) {
            L.hud.setTheme(arg);
            print('Tema uygulandı: ' + arg, 't-ok');
          } else print('Kullanım: theme phos|cyan|magenta|amber|violet', 't-err');
          break;

        case 'sound': {
          if (!L.audio) { print('Ses motoru kullanılamıyor.', 't-err'); break; }
          var turnOn = arg ? arg === 'on' : L.audio.isMuted();
          L.audio.setMuted(!turnOn);
          print('Ses: ' + (turnOn ? 'AÇIK' : 'KAPALI'), turnOn ? 't-ok' : 't-warn');
          break;
        }

        case 'xp':
          if (!L.hud) { print('HUD yüklenemedi.', 't-err'); break; }
          print('Seviye ' + L.hud.level() + ' · ' + L.hud.xp() + ' XP', 't-ok');
          print('Başarımlar: ' + L.hud.unlocked().length + ' / ' + L.hud.list.length, 't-dim');
          L.hud.list.forEach(function (a) {
            var on = L.hud.unlocked().indexOf(a.id) > -1;
            print('  [' + (on ? 'x' : ' ') + '] ' + L.pad(a.name, 16) + a.desc, on ? 't-ok' : 't-sys');
          });
          break;

        case 'play': startGame(); break;
        case 'quit': stopGame('Oyun iptal edildi.'); break;

        case 'roll': {
          var dice = 1 + Math.floor(Math.random() * 20);
          var suffix = dice === 20 ? '  KRİTİK BAŞARI!' : dice === 1 ? '  kritik başarısızlık…' : '';
          print('d20 → ' + dice + suffix, dice === 20 ? 't-ok' : dice === 1 ? 't-err' : 't-info');
          if (dice === 20 && L.hud) L.hud.addXp(20, 'kritik zar');
          break;
        }

        case 'contact':
          print('merhaba@lodos.dev · +90 (212) 345 67 89', 't-ok');
          print('Kemankeş Mah. No:31, Karaköy / İstanbul', 't-dim');
          print('Ortalama yanıt: 4 saat', 't-dim');
          break;

        case 'date':
          print(new Date().toLocaleString('tr-TR'), 't-info');
          break;

        case 'echo':
          print(parts.slice(1).join(' '), 't-dim');
          break;

        case 'sudo':
          print('ziyaretci sudoers dosyasında değil. Bu olay raporlanacak. 🚨', 't-err');
          if (L.audio) L.audio.play('error');
          break;

        case 'konami':
          L.bus.emit('konami');
          break;

        case 'clear':
          stopGame();
          out.innerHTML = '';
          print('Ekran temizlendi.', 't-sys');
          break;

        default:
          print('komut bulunamadı: ' + cmd + ' — help yazmayı dene', 't-err');
          if (L.audio) L.audio.play('error');
      }
      gap();
    }

    /* ---------- giriş ---------- */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = input.value;
      input.value = '';
      boot();
      run(value);
    });

    input.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.key === 'Spacebar') && (game.state === 'wait' || game.state === 'go')) {
        e.preventDefault();
        if (game.state === 'wait') {
          stopGame();
          print('ÇOK ERKEN! Yeşili bekle. Tekrar: play', 't-err');
          if (L.audio) L.audio.play('error');
        } else {
          finishReflex();
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (hIndex > 0) { hIndex--; input.value = history[hIndex]; }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (hIndex < history.length - 1) { hIndex++; input.value = history[hIndex]; }
        else { hIndex = history.length; input.value = ''; }
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        var partial = input.value.trim().toLowerCase();
        if (!partial) return;
        var matches = HELP
          .map(function (row) { return row[0].split(' ')[0]; })
          .filter(function (name, i, arr) { return name.indexOf(partial) === 0 && arr.indexOf(name) === i; });
        if (matches.length === 1) input.value = matches[0] + ' ';
        else if (matches.length > 1) print(matches.join('  '), 't-sys');
        return;
      }
      if (e.key.length === 1 && L.audio) L.audio.play('key');
    });

    /* ---------- hızlı komut çipleri ---------- */
    var chipBox = $('#termChips');
    if (chipBox && !chipBox.querySelector('[data-cmd="perf"]')) {
      var perfChip = document.createElement('button');
      perfChip.type = 'button';
      perfChip.dataset.cmd = 'perf';
      perfChip.textContent = 'perf';
      chipBox.insertBefore(perfChip, chipBox.lastElementChild);
    }
    $$('#termChips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        boot();
        run(btn.dataset.cmd);
        input.focus({ preventScroll: true });
      });
    });

    var clearBtn = $('#termClear');
    if (clearBtn) clearBtn.addEventListener('click', function () { boot(); run('clear'); });

    body.addEventListener('click', function (e) {
      if (e.target === body || e.target === out) input.focus({ preventScroll: true });
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && game.state !== 'idle') stopGame('Sekme değişti — oyun iptal edildi.');
    });

    /* ---------- görünür olunca açılış ---------- */
    var section = $('#terminal');
    if (section && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries, obs) {
        if (entries[0].isIntersecting) { boot(); obs.disconnect(); }
      }, { threshold: .15 });
      io.observe(section);
    } else {
      boot();
    }

    var heroTermBtn = $('#termBtn');
    if (heroTermBtn) {
      heroTermBtn.addEventListener('click', function () {
        setTimeout(function () {
          boot();
          input.focus({ preventScroll: true });
        }, L.motionOK() ? 600 : 50);
      });
    }

    L.terminal = {
      run: run,
      print: print,
      boot: boot,
      focus: function () { input.focus({ preventScroll: true }); }
    };
  });
})(window.L);