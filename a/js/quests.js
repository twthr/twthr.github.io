/* =========================================================
   LODOS.DEV — GÖREVLER
   Filtreleme · vaka modalı · odak tuzağı · XP bağlantısı
   Düşük kademede liste animasyonu yapılmaz.
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var DATA = {
    q1: {
      title: 'NEON DRIFT', rarity: 'EFSANEVİ', rc: '#FFB020', id: 'Q-001',
      year: '2026', cat: 'OYUN', type: 'oyun',
      desc: 'Synthwave estetiğinde, tarayıcıda da çalışan arcade racer. 60 FPS sabit kare bütçesi, sıkı drift hissi ve günlük meydan okuma döngüsüyle tasarlandı. Unity çekirdeği WebGL ve mobil için ayrı profillerle derlendi.',
      obj: [
        'Sabit 60 FPS kare bütçesi ve 16 ms altı girdi gecikmesi',
        'Prosedürel pist üretimi + günlük meydan okuma',
        'WebGL, iOS ve Android için tek kod tabanı'
      ],
      loot: [['1.2M', 'toplam oynanma'], ['4.8', 'mağaza puanı'], ['60 FPS', 'tüm platformlarda']],
      stack: ['Unity', 'C#', 'WebGL', 'Shader Graph', 'FMOD']
    },
    q2: {
      title: 'MAVİ ROTA', rarity: 'DESTANSI', rc: '#A855F7', id: 'Q-002',
      year: '2026', cat: 'WEB', type: 'web',
      desc: 'Seyahat planlama platformu için uçtan uca yenileme: yeni sanat yönü, 40+ sayfalık tasarım sistemi ve headless mimari. Amaç sadece güzellik değil, keşiften rezervasyona akan bir huniydi.',
      obj: [
        'Keşif → rezervasyon hunisini tek akışa indirmek',
        'Headless CMS ile editör bağımsızlığı',
        'Mobilde 1.5 saniye altı LCP'
      ],
      loot: [['+%212', 'rezervasyon dönüşümü'], ['1.4s', 'mobil LCP'], ['98', 'Lighthouse SEO']],
      stack: ['Next.js', 'TypeScript', 'Sanity', 'Vercel', 'GSAP']
    },
    q3: {
      title: 'VOID PROTOCOL', rarity: 'DESTANSI', rc: '#A855F7', id: 'Q-003',
      year: '2025', cat: 'OYUN', type: 'oyun',
      desc: 'Godot 4 ile geliştirilen, prosedürel zindan üreten roguelike. Her run farklı bir build kombinasyonu sunuyor; ölüm kalıcı ama ilerleme meta-progresyonla taşınıyor. Steam lansmanı ilk haftada 40 bin istek listesine ulaştı.',
      obj: [
        'Deterministik prosedürel zindan üretimi',
        'Ölüm sonrası meta-progresyon dengesi',
        '12 dilde tam yerelleştirme'
      ],
      loot: [['3', 'uluslararası ödül'], ['%38', 'D1 retention'], ['12', 'dil desteği']],
      stack: ['Godot 4', 'GDScript', 'Aseprite', 'Steamworks']
    },
    q4: {
      title: 'ANADOLU FİNANS', rarity: 'NADİR', rc: '#4DA3FF', id: 'Q-004',
      year: '2026', cat: 'MOBİL', type: 'mobil',
      desc: '250 bin kullanıcılı yatırım uygulamasında karmaşıklığı sadeleştirme operasyonu: 30+ kullanıcı görüşmesi, yeniden kurulan bilgi mimarisi ve ürün ekibinin hızını ikiye katlayan design system.',
      obj: [
        'Onboarding adımlarını 11 → 4 adıma indirmek',
        'WCAG AA kontrast ve dokunma hedefleri',
        'Ortak design system + canlı dokümantasyon'
      ],
      loot: [['4.8', 'App Store puanı'], ['−%41', 'destek talebi'], ['250K', 'aktif kullanıcı']],
      stack: ['React Native', 'TypeScript', 'Reanimated', 'Detox']
    },
    q5: {
      title: 'SHADER LAB', rarity: 'EFSANEVİ', rc: '#FFB020', id: 'Q-005',
      year: '2025', cat: 'AR-GE', type: 'arge',
      desc: 'Stüdyonun açık kaynak GLSL kütüphanesi: 60 optimize shader, canlı editör ve tek dosyalık kullanım. Her shader mobil GPU’larda test ediliyor; bütçe dışına çıkan hiçbir efekt repoya girmiyor.',
      obj: [
        '60 shader için ortak uniform API',
        'Tarayıcıda canlı editör ve önizleme',
        'Mobil GPU performans test matrisi'
      ],
      loot: [['8.4K', 'GitHub star'], ['60', 'hazır shader'], ['120K', 'aylık indirme']],
      stack: ['GLSL', 'WebGL2', 'Three.js', 'Vite', 'TypeScript']
    },
    q6: {
      title: 'EGE ZEYTİN', rarity: 'NADİR', rc: '#4DA3FF', id: 'Q-006',
      year: '2025', cat: 'WEB', type: 'web',
      desc: 'Üç kuşaklık aile markasını 81 ile taşıyan headless mağaza: 3D ürün görüntüleyici, abonelik modeli ve tek sayfalık hızlı ödeme. Ambalajdan e-posta akışlarına kadar tüm temas noktaları yenilendi.',
      obj: [
        '3D görüntüleyici ile “eve nasıl yakışır” sorusunu çözmek',
        'Abonelik ve tekrar sipariş akışı',
        'Tek sayfa ödeme + terk e-postaları'
      ],
      loot: [['+%68', 'sepete ekleme'], ['0.9s', 'sayfa yüklenme'], ['−%23', 'iade oranı']],
      stack: ['Shopify Hydrogen', 'Three.js', 'Remix', 'Klaviyo']
    }
  };

  L.register('quests', function () {
    var cards = $$('.quest');
    var filters = $$('.qf');
    var countEl = $('#questCount');
    var modal = $('#questModal');
    var lastFocused = null;
    var currentType = 'diger';
    var closeTimer = null;

    /* ---------- filtreler ---------- */
    filters.forEach(function (btn) {
      var key = btn.dataset.filter;
      var total = key === 'all'
        ? cards.length
        : cards.filter(function (c) { return c.dataset.cat === key; }).length;
      var badge = $('span', btn);
      if (badge) badge.textContent = total;

      btn.addEventListener('click', function () {
        filters.forEach(function (other) { other.classList.toggle('active', other === btn); });

        var animate = L.motionOK() && (!L.perf || L.perf.tier !== 'low');
        var shown = 0;

        cards.forEach(function (card) {
          var match = key === 'all' || card.dataset.cat === key;
          card.hidden = !match;
          if (!match) { card.style.animation = 'none'; return; }
          if (animate) {
            card.style.animation = 'none';
            void card.offsetWidth;
            card.style.animation = 'qin .45s cubic-bezier(.2,.7,.2,1) ' + (shown * 50) + 'ms both';
          } else {
            card.style.animation = 'none';
          }
          shown++;
        });

        if (countEl) countEl.textContent = shown + ' kayıt listeleniyor';
        L.bus.emit('remeasure');
      });
    });

    /* ---------- modal ---------- */
    function openQuest(card) {
      var d = DATA[card.dataset.q];
      if (!d || !modal) return;

      var svg = $('.q-art svg', card);
      var artBox = $('#qmArt');
      if (svg && artBox) {
        artBox.innerHTML = svg.outerHTML
          .replace(/id="([^"]+)"/g, 'id="$1-m"')
          .replace(/url\(#([^)]+)\)/g, 'url(#$1-m)');
      }

      var ribbon = $('#qmRarity');
      if (ribbon) {
        ribbon.textContent = d.rarity;
        ribbon.style.setProperty('--rc', d.rc);
      }
      $('#qmId').textContent = d.id;
      $('#qmTitle').textContent = d.title;
      $('#qmDesc').textContent = d.desc;

      $('#qmObjectives').innerHTML = d.obj.map(function (o) {
        return '<li><svg class="ic" viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>' + L.esc(o) + '</li>';
      }).join('');

      $('#qmLoot').innerHTML = d.loot.map(function (pair) {
        return '<div><b>' + L.esc(pair[0]) + '</b><small>' + L.esc(pair[1]) + '</small></div>';
      }).join('');

      $('#qmStack').innerHTML = d.stack.map(function (s) {
        return '<span class="tag">' + L.esc(s) + '</span>';
      }).join('');

      $('#qmMeta').textContent = d.year + ' · ' + d.cat;
      currentType = d.type;

      clearTimeout(closeTimer);
      lastFocused = document.activeElement;
      modal.hidden = false;
      modal.querySelector('.modal-card').scrollTop = 0;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { modal.classList.add('on'); });
      });
      document.body.classList.add('lock');

      var closeBtn = $('.modal-x', modal);
      if (closeBtn) closeBtn.focus({ preventScroll: true });

      if (L.audio) L.audio.play('open');
      if (L.hud) {
        L.hud.questSeen(card.dataset.q);
        L.hud.addXp(5, 'görev incelemesi');
      }
    }

    function closeQuest() {
      if (!modal || modal.hidden) return;
      modal.classList.remove('on');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function () {
        if (!modal.classList.contains('on')) modal.hidden = true;
      }, 320);
      document.body.classList.remove('lock');
      if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
      if (L.audio) L.audio.play('close');
    }

    cards.forEach(function (card) {
      card.addEventListener('click', function () { openQuest(card); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          openQuest(card);
        }
      });
    });

    $$('[data-qclose]').forEach(function (btn) {
      btn.addEventListener('click', closeQuest);
    });

    if (modal) {
      modal.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;
        var focusables = $$('button', modal).filter(function (b) { return b.offsetParent !== null; });
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });

      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !modal.hidden) closeQuest();
      });

      var cta = $('#qmCta');
      if (cta) {
        cta.addEventListener('click', function () {
          var select = $('#fType');
          if (select) select.value = currentType;
          L.bus.emit('prefill', { type: currentType });
          closeQuest();
          L.toast('Lobi formu bu görev türüyle hazırlandı', 'info');
          setTimeout(function () {
            var target = $('#contact');
            if (target) target.scrollIntoView({ behavior: L.motionOK() ? 'smooth' : 'auto' });
          }, 320);
        });
      }
    }

    L.quests = {
      data: DATA,
      openById: function (id) {
        var card = cards.filter(function (c) { return c.dataset.q === id; })[0];
        if (!card) return false;
        if (card.hidden) {
          var allBtn = filters.filter(function (f) { return f.dataset.filter === 'all'; })[0];
          if (allBtn) allBtn.click();
        }
        openQuest(card);
        return true;
      },
      isOpen: function () { return !!modal && !modal.hidden; },
      close: closeQuest
    };
  });
})(window.L);