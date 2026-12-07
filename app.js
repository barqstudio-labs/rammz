(function () {
  'use strict';
  var P = window.RammzPayload;
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  var $ = function (id) { return document.getElementById(id); };
  var state = { type: 'whatsapp', qr: null, payload: '' };

  function arDigits(n) {
    return String(n).replace(/\d/g, function (d) { return String.fromCharCode(0x0660 + Number(d)); });
  }

  function fillCountries(sel) {
    P.COUNTRIES.forEach(function (c) {
      var o = document.createElement('option');
      o.value = c.code;
      o.textContent = c.name + ' (' + c.dial + ')';
      sel.appendChild(o);
    });
  }
  fillCountries($('waCountry'));
  fillCountries($('telCountry'));

  function build() {
    switch (state.type) {
      case 'whatsapp': return P.whatsapp($('waNumber').value, $('waCountry').value, $('waText').value);
      case 'wifi': return P.wifi($('wfSsid').value, $('wfPass').value, $('wfSec').value, $('wfHidden').checked);
      case 'url': return P.url($('urlIn').value);
      case 'text': return P.text($('txtIn').value);
      case 'tel': return P.tel($('telIn').value, $('telCountry').value);
      case 'email': return P.email($('emAddr').value, $('emSub').value, $('emBody').value);
    }
    return { error: '' };
  }

  function isEmptyInput() {
    var ids = { whatsapp: ['waNumber'], wifi: ['wfSsid'], url: ['urlIn'], text: ['txtIn'], tel: ['telIn'], email: ['emAddr'] }[state.type];
    return ids.every(function (id) { return !$(id).value.trim(); });
  }

  function pngPixels(qr, wanted) {
    var total = qr.getModuleCount() + 8;
    return Math.max(1, Math.floor(wanted / total)) * total;
  }

  function svgMarkup(qr, fg, bg, quiet) {
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var d = '';
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) {
          var start = c;
          while (c < n && qr.isDark(r, c)) c++;
          d += 'M' + (start + quiet) + ' ' + (r + quiet) + 'h' + (c - start) + 'v1h-' + (c - start) + 'z';
        } else c++;
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges" role="img" aria-label="رمز QR">' +
      '<rect width="' + total + '" height="' + total + '" fill="' + bg + '"/><path d="' + d + '" fill="' + fg + '"/></svg>';
  }

  function render() {
    var wrap = $('qrWrap'), err = $('err'), warn = $('warn');
    var res = build();
    var ok = !!res.value;
    var empty = isEmptyInput();
    err.textContent = (!ok && !empty) ? res.error : '';
    ['btnPng', 'btnSvg', 'btnCopy', 'btnPrint'].forEach(function (id) { $(id).disabled = !ok; });
    warn.textContent = '';
    if (!ok) {
      state.qr = null; state.payload = '';
      $('sizeOut').textContent = '—';
      wrap.innerHTML = '<div class="qr-empty" id="qrEmpty">أدخل البيانات ليظهر الرمز هنا</div>';
      $('payload').textContent = '';
      return;
    }
    try {
      var qr = qrcode(0, $('ecc').value);
      qr.addData(res.value, 'Byte');
      qr.make();
      state.qr = qr; state.payload = res.value;
    } catch (e) {
      state.qr = null; state.payload = '';
      err.textContent = 'المحتوى طويل جدًا لرمز QR. اختصر النص أو اخفض مستوى تصحيح الأخطاء.';
      ['btnPng', 'btnSvg', 'btnCopy', 'btnPrint'].forEach(function (id) { $(id).disabled = true; });
      $('sizeOut').textContent = '—';
      wrap.innerHTML = '<div class="qr-empty">تعذّر إنشاء الرمز</div>';
      $('payload').textContent = '';
      return;
    }
    wrap.innerHTML = svgMarkup(state.qr, $('fg').value, $('bg').value, 4);
    $('payload').textContent = state.payload;
    var ratio = P.contrast($('fg').value, $('bg').value);
    if (ratio < 4) warn.textContent = 'تنبيه: التباين بين اللونين ضعيف (' + arDigits(ratio.toFixed(1)) + ' من ٢١). قد لا تقرأ الكاميرا الرمز.';
    else if (P.contrast($('fg').value, '#000000') > P.contrast($('bg').value, '#000000')) warn.textContent = 'تنبيه: الرمز أفتح من الخلفية. بعض الماسحات لا تقرأ الرمز المعكوس.';
    var px = pngPixels(state.qr, Number($('size').value));
    $('sizeOut').textContent = arDigits(px) + '×' + arDigits(px) + ' بكسل';
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  $('btnSvg').addEventListener('click', function () {
    if (!state.qr) return;
    download(new Blob([svgMarkup(state.qr, $('fg').value, $('bg').value, 4)], { type: 'image/svg+xml' }), 'rammz-qr.svg');
  });

  $('btnPng').addEventListener('click', function () {
    if (!state.qr) return;
    var qr = state.qr, n = qr.getModuleCount(), quiet = 4, total = n + quiet * 2;
    var size = Number($('size').value);
    var px = pngPixels(qr, size);
    var cell = px / total;
    var cv = document.createElement('canvas');
    cv.width = px; cv.height = px;
    var g = cv.getContext('2d');
    g.fillStyle = $('bg').value; g.fillRect(0, 0, px, px);
    g.fillStyle = $('fg').value;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      if (qr.isDark(r, c)) g.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
    cv.toBlob(function (b) { if (b) download(b, 'rammz-qr.png'); }, 'image/png');
  });

  $('btnCopy').addEventListener('click', function () {
    var btn = $('btnCopy');
    function done(ok) {
      var old = 'نسخ المحتوى';
      btn.textContent = ok ? 'تم النسخ' : 'تعذّر النسخ';
      setTimeout(function () { btn.textContent = old; }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(state.payload).then(function () { done(true); }, function () { done(false); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = state.payload; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove(); done(ok);
    }
  });

  $('btnPrint').addEventListener('click', function () { window.print(); });

  function setType(t) {
    state.type = t;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.type === t)); });
    document.querySelectorAll('.pane').forEach(function (p) { p.hidden = p.dataset.pane !== t; });
    render();
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (b) setType(b.dataset.type);
  });
  $('wfSec').addEventListener('change', function () {
    $('wfPass').disabled = $('wfSec').value === 'nopass';
    render();
  });
  document.querySelectorAll('input,select,textarea').forEach(function (el) {
    el.addEventListener('input', render);
    el.addEventListener('change', render);
  });

  try { window.__rammz = { state: state, render: render }; } catch (e) {}
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
