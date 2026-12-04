/* =========================================================
   LODOS.DEV — LOBİ FORMU
   Doğrulama · taslak kaydı · gönderim durumu · başarı ekranı
   ========================================================= */
(function (L) {
  'use strict';
  var $ = L.$, $$ = L.$$;

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var SEND_ICON = '<svg class="ic" viewBox="0 0 24 24"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>';
  var LOAD_ICON = '<svg class="ic spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  var FIELDS = ['fName', 'fEmail', 'fCompany', 'fType', 'fPackage', 'fBudget', 'fMessage'];

  L.register('form', function () {
    var form = $('#contactForm');
    var btn = $('#submitBtn');
    var success = $('#formSuccess');
    if (!form || !btn || !success) return;

    var nameEl = $('#fName');
    var mailEl = $('#fEmail');
    var msgEl = $('#fMessage');
    var companyEl = $('#fCompany');
    var typeEl = $('#fType');
    var packEl = $('#fPackage');
    var budgetEl = $('#fBudget');
    var resetBtn = $('#resetForm');
    var nameOut = $('#successName');
    var chipsOut = $('#successChips');

    var sending = false, attempted = false;
    var sendTimer = null, draftTimer = null;

    /* ---------- erişilebilirlik bağlantıları ---------- */
    FIELDS.forEach(function (id) {
      var input = $('#' + id);
      if (!input) return;
      var field = input.closest('.field');
      var slot = field ? $('.err', field) : null;
      if (slot) {
        if (!slot.id) slot.id = id + '-err';
        slot.setAttribute('aria-live', 'polite');
        input.setAttribute('aria-describedby', slot.id);
      }
      input.setAttribute('aria-invalid', 'false');
    });

    function setError(input, message) {
      if (!input) return;
      var field = input.closest('.field');
      if (!field) return;
      field.classList.toggle('bad', !!message);
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      var slot = $('.err', field);
      if (slot) slot.textContent = message || '';
    }

    function clearErrors() {
      $$('.field.bad', form).forEach(function (field) {
        field.classList.remove('bad');
        var slot = $('.err', field);
        if (slot) slot.textContent = '';
      });
      FIELDS.forEach(function (id) {
        var input = $('#' + id);
        if (input) input.setAttribute('aria-invalid', 'false');
      });
    }

    function validate(focusFirst) {
      var ok = true, firstBad = null;

      if (!nameEl || nameEl.value.trim().length < 2) {
        setError(nameEl, 'Takma ad en az 2 karakter olmalı.');
        ok = false; firstBad = firstBad || nameEl;
      } else setError(nameEl, '');

      if (!mailEl || !EMAIL_RE.test(mailEl.value.trim())) {
        setError(mailEl, 'Geçerli bir e-posta gir (örn. sen@guild.com).');
        ok = false; firstBad = firstBad || mailEl;
      } else setError(mailEl, '');

      if (!msgEl || msgEl.value.trim().length < 10) {
        setError(msgEl, 'Görev tanımı en az 10 karakter olmalı — biraz daha detay ver.');
        ok = false; firstBad = firstBad || msgEl;
      } else setError(msgEl, '');

      if (!ok && focusFirst && firstBad) firstBad.focus();
      return ok;
    }

    /* ---------- taslak ---------- */
    function optionExists(select, value) {
      if (!select) return false;
      for (var i = 0; i < select.options.length; i++) {
        if (select.options[i].value === value || select.options[i].text === value) return true;
      }
      return false;
    }

    function saveDraft() {
      var data = {}, hasContent = false;
      FIELDS.forEach(function (id) {
        var input = $('#' + id);
        if (!input) return;
        data[id] = input.value;
        if (id !== 'fType' && id !== 'fPackage' && id !== 'fBudget' && input.value.trim()) hasContent = true;
      });
      if (hasContent) L.store.set('draft', data);
      else L.store.del('draft');
    }

    function restoreDraft() {
      var data = L.store.get('draft', null);
      if (!data || typeof data !== 'object') return;
      var restored = false;
      FIELDS.forEach(function (id) {
        var input = $('#' + id);
        if (!input || typeof data[id] !== 'string' || !data[id]) return;
        if (input.tagName === 'SELECT') {
          if (!optionExists(input, data[id])) return;
          input.value = data[id];
        } else {
          input.value = data[id];
        }
        restored = true;
      });
      if (restored) L.toast('Yarım kalan görev tanımın geri yüklendi.', 'info');
    }

    function queueDraftSave() {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(saveDraft, 500);
    }

    FIELDS.forEach(function (id) {
      var input = $('#' + id);
      if (!input) return;
      input.addEventListener('input', function () {
        if (attempted) validate(false);
        else setError(input, '');
        queueDraftSave();
      });
      input.addEventListener('change', queueDraftSave);
      input.addEventListener('blur', function () {
        if (input.value.trim() || attempted) validate(false);
        saveDraft();
      });
    });

    /* ---------- buton durumu ---------- */
    function setButtonState(loading) {
      btn.classList.toggle('loading', loading);
      btn.disabled = !!loading;
      btn.setAttribute('aria-busy', loading ? 'true' : 'false');
      var label = $('.btn-label', btn);
      if (label) label.textContent = loading ? 'BAĞLANIYOR…' : 'OTURUMU BAŞLAT';
      var icon = btn.querySelector('svg');
      if (icon) icon.outerHTML = loading ? LOAD_ICON : SEND_ICON;
    }

    function replaySuccessAnimation() {
      if (!L.motionOK()) return;
      var mark = $('.ok-mark', success);
      if (!mark) return;
      var nodes = [mark.querySelector('circle'), mark.querySelector('path')].concat($$('i', mark));
      nodes.forEach(function (node) {
        if (!node) return;
        node.style.animation = 'none';
        void node.offsetWidth;
        node.style.animation = '';
      });
    }

    function buildChips() {
      if (!chipsOut) return;
      var chips = [];
      if (packEl && packEl.value && packEl.value !== 'Belirsiz') chips.push('LOADOUT: ' + packEl.value);
      if (budgetEl && budgetEl.value && budgetEl.value !== 'Henüz belirsiz') chips.push('LOOT: ' + budgetEl.value);
      if (typeEl && typeEl.selectedIndex > -1) chips.push('TÜR: ' + typeEl.options[typeEl.selectedIndex].text);
      if (companyEl && companyEl.value.trim()) chips.push('GUILD: ' + companyEl.value.trim());

      chipsOut.innerHTML = chips.map(function (text) {
        var span = document.createElement('span');
        span.textContent = text;
        return span.outerHTML;
      }).join('');
    }

    /* ---------- gönderim ---------- */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;

      attempted = true;
      if (!validate(true)) {
        if (L.audio) L.audio.play('error');
        L.toast('Formda eksik alanlar var — kırmızı alanlara bak.', 'bad');
        return;
      }

      sending = true;
      setButtonState(true);
      saveDraft();

      clearTimeout(sendTimer);
      sendTimer = setTimeout(function () {
        var firstName = (nameEl.value.trim().split(/\s+/)[0] || 'player');
        if (nameOut) nameOut.textContent = firstName;
        buildChips();

        form.hidden = true;
        success.hidden = false;
        replaySuccessAnimation();

        sending = false;
        setButtonState(false);
        L.store.del('draft');

        L.toast('Oturum açıldı — 24 saat içinde dönüyoruz!', 'ok');
        if (L.hud) L.hud.unlock('guild');
        if (L.fx) L.fx.burst(window.innerWidth / 2, window.innerHeight * .5, '#39FF88', 30);
        if (L.audio) L.audio.play('open');

        L.bus.emit('remeasure');
        if (resetBtn) resetBtn.focus({ preventScroll: true });
        success.scrollIntoView({ block: 'nearest', behavior: L.motionOK() ? 'smooth' : 'auto' });
      }, 1150);
    });

    /* ---------- yeni oturum ---------- */
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        clearTimeout(sendTimer);
        sending = false;
        attempted = false;

        success.hidden = true;
        form.hidden = false;
        form.reset();
        clearErrors();
        setButtonState(false);
        L.store.del('draft');

        L.bus.emit('remeasure');
        if (nameEl) nameEl.focus();
        L.toast('Yeni oturum hazır — görev tanımını yaz.', 'info');
      });
    }

    /* ---------- dışarıdan ön doldurma ---------- */
    L.bus.on('prefill', function (data) {
      if (!data || !success.hidden) return;
      if (data.package && optionExists(packEl, data.package)) packEl.value = data.package;
      if (data.type && optionExists(typeEl, data.type)) typeEl.value = data.type;
      queueDraftSave();
    });

    restoreDraft();
    setButtonState(false);

    L.form = {
      validate: function () { return validate(true); },
      reset: function () { if (resetBtn) resetBtn.click(); },
      isSent: function () { return !success.hidden; }
    };
  });
})(window.L);