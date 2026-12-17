// Грамотаны салу (портал және gramota.html үшін ортақ)
(function () {
  const ROMAN = ['', 'I', 'II', 'III'];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DIRECTOR = 'Ж. А. Каратаева', DEPUTY = 'Ш. Н. Эркинова';
  const HORN = '<path d="M60 31 C52 31 44 22 38 15 C32 8 22 7 18 13 C14 19 19 26 25 25 C30 24 31 18 27 16"/><path d="M60 31 C68 31 76 22 82 15 C88 8 98 7 102 13 C106 19 101 26 95 25 C90 24 89 18 93 16"/><path d="M60 5 L66 13 L60 21 L54 13 Z"/>';
  const horn = cls => `<svg class="g-orn ${cls}" viewBox="0 0 120 36" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${HORN}</g></svg>`;
  const TYPES = { olympiad: 'Олимпиада', contest: 'Шығармашылық байқау', project: 'Ғылыми жоба', teacher: 'Кәсіби байқау' };

  function phrase(r) {
    const t = r.title || '';
    let ev;
    if (/байқауы$/.test(t)) ev = t.replace(/байқауы$/, 'байқауының');
    else if (/олимпиада$/i.test(t)) ev = t.replace(/олимпиада$/i, m => m + 'ның');
    else ev = (/^[«"]/.test(t) ? t : '«' + t + '»') + ' іс-шарасының';
    const stage = r.level === 'Мектепішілік' ? ' мектепішілік кезеңінде' : ` ${(r.level || '').toLowerCase()} кезеңінде`;
    const nom = r.nomination ? ` «${r.nomination}» бағыты бойынша` : '';
    const res = r.place ? `<b>${ROMAN[r.place]} орынды</b> иеленгені үшін` : `<b>«${esc(r.award)}»</b> марапатына ие болғаны үшін`;
    return `${esc(ev + stage + nom)} ${res}`;
  }
  function year(d) { const dt = new Date(d); if (isNaN(dt)) return ''; const y = dt.getFullYear(); return dt.getMonth() >= 7 ? `${y}–${y + 1}` : `${y - 1}–${y}`; }
  function qr(url) {
    if (typeof qrcode === 'undefined') return '';
    const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  function html(r, base) {
    const url = base + 'portal.html#verify=' + r.code, p = r.place || 0;
    return `<div class="g-fit"><section class="g-page g-p${p || 1}" aria-label="Грамота: ${esc(r.name)}">
  <aside class="g-band"><div class="g-pattern"></div>
    <div class="g-crest"><svg width="54" height="54" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#fbf7ef"/><path d="M16 34l2-17h4l2 17z" fill="#10214a"/><circle cx="20" cy="12" r="4.5" fill="#e0a526"/></svg>
      <div class="g-school">«Жаңа ғасыр»<br>№175 гимназиясы</div><div class="g-city">Алматы қаласы<br>Әуезов ауданы</div></div>
    <div class="g-medal"><div class="g-ring">${p ? `<span class="g-rn">${ROMAN[p]}</span><span class="g-ol">орын</span>` : '<span class="g-rn" style="font-size:28pt">★</span>'}</div></div>
    <div class="g-qrbox"><div class="g-qr">${qr(url)}</div><div class="g-code">${esc(r.code)}</div><div class="g-qcap">Түпнұсқасын тексеру</div></div>
  </aside>
  <div class="g-body"><div class="g-frame"></div>${horn('g-orn-b')}
    <div class="g-eyebrow">${esc(r.level || '')} кезең · ${TYPES[r.type] || ''} · ${year(r.event_date)} оқу жылы</div>
    <div class="g-main"><div class="g-title">ГРАМОТА</div>${horn('g-div')}
      <div class="g-aw">марапатталады</div>
      <div class="g-name">${esc(r.name)}</div>
      ${r.class_name ? `<div class="g-cls">${esc(String(r.class_name).replace(/\s+/g, ''))}-сынып оқушысы</div>` : ''}
      <p class="g-why">${phrase(r)}</p></div>
    <div class="g-sign">
      <div class="g-s"><div class="g-line"><span>${DIRECTOR}</span></div><div class="g-role">Гимназия директоры</div></div>
      <div class="g-mo">М.О.</div>
      <div class="g-s"><div class="g-line"><span>${DEPUTY}</span></div><div class="g-role">Директордың ғылыми ісі жөніндегі орынбасары</div></div>
    </div>
    <div class="g-date">Алматы қ., ${new Date(r.event_date).getFullYear() || ''} ж.</div>
  </div></section></div>`;
  }
  // Экран еніне сыйғызу (басып шығарғанда өлшемі 100%)
  function fit(root) {
    root.querySelectorAll('.g-fit').forEach(f => {
      const pg = f.firstElementChild, W = 1122.5, H = 793.7;
      const avail = Math.min(W, (root.clientWidth || window.innerWidth) - 24), k = avail / W;
      pg.style.transform = k < 1 ? `scale(${k})` : ''; f.style.width = (W * Math.min(1, k)) + 'px'; f.style.height = (H * Math.min(1, k)) + 'px';
    });
  }
  window.GRAM = { html, fit };
})();
