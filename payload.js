/* Rammz payload builders. Original code, no dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RammzPayload = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function latinDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  var COUNTRIES = [
    { code: '20', name: 'مصر', dial: '٢٠+' },
    { code: '966', name: 'السعودية', dial: '٩٦٦+' },
    { code: '971', name: 'الإمارات', dial: '٩٧١+' },
    { code: '965', name: 'الكويت', dial: '٩٦٥+' },
    { code: '974', name: 'قطر', dial: '٩٧٤+' },
    { code: '968', name: 'عُمان', dial: '٩٦٨+' },
    { code: '973', name: 'البحرين', dial: '٩٧٣+' },
    { code: '962', name: 'الأردن', dial: '٩٦٢+' },
    { code: '212', name: 'المغرب', dial: '٢١٢+' },
    { code: '213', name: 'الجزائر', dial: '٢١٣+' },
    { code: '216', name: 'تونس', dial: '٢١٦+' },
    { code: '218', name: 'ليبيا', dial: '٢١٨+' },
    { code: '249', name: 'السودان', dial: '٢٤٩+' },
    { code: '964', name: 'العراق', dial: '٩٦٤+' }
  ];

  /* Returns international digits (no +) or '' when invalid. */
  function phoneDigits(raw, countryCode) {
    var s = latinDigits(raw).trim();
    var international = /^(\+|00)/.test(s);
    var d = s.replace(/\D/g, '');
    if (!d) return '';
    if (international) {
      if (d.indexOf('00') === 0) d = d.slice(2);
    } else {
      d = d.replace(/^0+/, '');
      if (!d) return '';
      d = String(countryCode || '') + d;
    }
    if (d.length < 8 || d.length > 15) return '';
    return d;
  }

  function whatsapp(raw, countryCode, text) {
    var d = phoneDigits(raw, countryCode);
    if (!d) return { error: 'اكتب رقمًا صحيحًا (من ٨ إلى ١٥ رقمًا بكود الدولة).' };
    var url = 'https://wa.me/' + d;
    var t = String(text || '').trim();
    if (t) url += '?text=' + encodeURIComponent(t);
    return { value: url };
  }

  function wifiEscape(s) {
    return String(s).replace(/([\\;,:"])/g, '\\$1');
  }

  function wifi(ssid, password, security, hidden) {
    var name = String(ssid || '');
    if (!name) return { error: 'اكتب اسم الشبكة.' };
    var sec = security === 'WEP' || security === 'nopass' ? security : 'WPA';
    var out = 'WIFI:T:' + sec + ';S:' + wifiEscape(name) + ';';
    if (sec !== 'nopass') {
      if (!password) return { error: 'اكتب كلمة المرور أو اختر «بدون كلمة مرور».' };
      out += 'P:' + wifiEscape(password) + ';';
    }
    if (hidden) out += 'H:true;';
    out += ';';
    return { value: out };
  }

  function url(raw) {
    var s = String(raw || '').trim();
    if (!s) return { error: 'اكتب الرابط.' };
    if (/\s/.test(s)) return { error: 'الرابط لا يحتوي على مسافات.' };
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    if (!/^[a-z][a-z0-9+.-]*:\/\/[^/]+\./i.test(s) && !/^https?:\/\/localhost/i.test(s)) {
      return { error: 'الرابط غير مكتمل، مثال: example.com' };
    }
    return { value: s };
  }

  function text(raw) {
    var s = String(raw == null ? '' : raw);
    if (!s.trim()) return { error: 'اكتب النص.' };
    return { value: s };
  }

  function tel(raw, countryCode) {
    var d = phoneDigits(raw, countryCode);
    if (!d) return { error: 'اكتب رقم هاتف صحيحًا.' };
    return { value: 'tel:+' + d };
  }

  function email(addr, subject, body) {
    var a = String(addr || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)) return { error: 'اكتب بريدًا إلكترونيًا صحيحًا.' };
    var q = [];
    if (subject && String(subject).trim()) q.push('subject=' + encodeURIComponent(String(subject).trim()));
    if (body && String(body).trim()) q.push('body=' + encodeURIComponent(String(body).trim()));
    return { value: 'mailto:' + a + (q.length ? '?' + q.join('&') : '') };
  }

  function hexToRgb(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(h));
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lum(rgb) {
    var c = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  /* WCAG contrast ratio between two #rrggbb colours, 1..21 */
  function contrast(a, b) {
    var x = hexToRgb(a), y = hexToRgb(b);
    if (!x || !y) return 1;
    var l1 = lum(x), l2 = lum(y);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  return { latinDigits: latinDigits, COUNTRIES: COUNTRIES, phoneDigits: phoneDigits, whatsapp: whatsapp,
    wifi: wifi, url: url, text: text, tel: tel, email: email, contrast: contrast };
});
