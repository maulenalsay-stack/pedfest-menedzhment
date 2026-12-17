// Ашық портал: күнтізбе, тіркелу, нәтижелер, жетістіктер залы, мұғалімдерге, сертификатты тексеру
(async function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = SH.esc, sb = SH.db();
  const main = $('#main .container:last-of-type') || $('#main');
  if (!sb) { SH.notConfigured(main); return; }

  let EV = [], ST = {}, TEACH = [];
  const medal = (p, a) => p ? `<span class="medal m${p}" aria-label="${p}-орын">${SH.roman(p)}</span>` : a ? `<span class="pill l4">${esc(a)}</span>` : '<span class="muted">—</span>';

  // Табтар
  const tabs = $$('[role="tab"]');
  function show(id) {
    tabs.forEach(t => { const on = t.getAttribute('aria-controls') === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    $$('[role="tabpanel"]').forEach(p => p.hidden = p.id !== id);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.getAttribute('aria-controls')));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); n.click();
    });
  });

  async function load() {
    const [ev, st, te, no] = await Promise.all([
      sb.from('events').select('id,title,type,level,subject,grades,event_date,status,description,mentor:teachers(full_name)').order('event_date', { ascending: false }),
      sb.rpc('public_stats'),
      sb.rpc('public_mentors'),
      sb.from('notices').select('audience,body,created_at').order('created_at', { ascending: false }).limit(3)
    ]);
    if (ev.error) throw ev.error;
    EV = ev.data; ST = st.data || {}; TEACH = te.data || [];
    $('#notices').innerHTML = (no.data || []).map(n => `<div class="notice"><span class="pill">${esc(n.audience)}</span> ${esc(n.body)}</div>`).join('');
  }

  function stats() {
    $('#stats').innerHTML = `<div><b>${ST.events ?? 0}</b><span>іс-шара</span></div><div><b>${ST.open ?? 0}</b><span>тіркелу ашық</span></div><div><b>${ST.participants ?? 0}</b><span>қатысушы</span></div><div><b>${ST.winners ?? 0}</b><span>жүлдегер</span></div>`;
  }

  // Күнтізбе
  let fType = '';
  SH.LEVELS.forEach(l => $('#f-level').insertAdjacentHTML('beforeend', `<option>${l}</option>`));
  $$('#f-type button').forEach(b => b.addEventListener('click', () => { $$('#f-type button').forEach(x => x.setAttribute('aria-pressed', x === b)); fType = b.dataset.v; cal(); }));
  $('#f-level').addEventListener('change', cal); $('#f-q').addEventListener('input', cal);
  const count = id => (ST.counts || {})[id] || 0;
  // Тіркелу тек мектепішілік кезеңге ашылады
  const canReg = e => e.status === 'reg' && e.level === 'Мектепішілік';
  function evRow(e) {
    const d = SH.fmtDate(e.event_date), n = count(e.id);
    const act = canReg(e) ? `<button class="btn btn-primary btn-s" data-reg="${e.id}">Тіркелу</button>`
      : e.status === 'done' ? (n ? `<button class="btn btn-line btn-s" data-res="${e.id}">Нәтиже</button>` : '') : '';
    return `<article class="ev"><div class="ev-date"><b>${d.d}</b><span>${d.m} ${d.y}</span></div>
      <div><h3>${esc(e.title)}</h3><div class="meta"><span class="pill ${SH.levelClass(e.level)}">${esc(e.level)}</span><span class="pill">${SH.TYPES[e.type] || ''}</span>
      ${e.grades ? `<span>${esc(e.grades)}${/[а-яәіңғүұқөһ]/i.test(e.grades) ? '' : ' сынып'}</span>` : ''}${e.mentor ? `<span>· Жетекші: ${esc(e.mentor.full_name)}</span>` : ''}${n ? `<span>· ${n} қатысушы</span>` : ''}
      <span class="pill ${e.status}">${SH.STATUS[e.status]}</span></div>${e.description ? `<p class="muted" style="margin:8px 0 0;font-size:.9rem">${esc(e.description)}</p>` : ''}</div><div class="act">${act}</div></article>`;
  }
  function cal() {
    const lv = $('#f-level').value, q = $('#f-q').value.trim().toLowerCase();
    const list = EV.filter(e => e.type !== 'teacher' && (!fType || e.type === fType) && (!lv || e.level === lv) && (!q || (e.title + ' ' + (e.subject || '')).toLowerCase().includes(q)))
      .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.status === 'done' ? b.event_date.localeCompare(a.event_date) : a.event_date.localeCompare(b.event_date)));
    $('#cal-list').innerHTML = list.length ? list.map(evRow).join('') : '<div class="empty">Әзірге іс-шара жоқ.</div>';
  }
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-reg]'); if (r) openReg(r.dataset.reg);
    const o = e.target.closest('[data-open-reg]'); if (o) { e.preventDefault(); openReg(); }
    const s = e.target.closest('[data-res]'); if (s) { show('tab-res'); $('#res-ev').value = s.dataset.res; results(); window.scrollTo({ top: $('#tab-res').offsetTop - 90, behavior: 'smooth' }); }
  });

  // Тіркелу
  function openReg(id) {
    const open = EV.filter(canReg);
    if (!open.length) { SH.toast('Қазір тіркелуі ашық іс-шара жоқ.'); return; }
    $('#reg-form').reset();
    $('#r-ev').innerHTML = open.map(e => `<option value="${e.id}">${esc(e.title)} · ${SH.fmtDate(e.event_date).full}</option>`).join('');
    if (id) $('#r-ev').value = id;
    $('#reg-dlg').showModal();
  }
  $('#reg-dlg').addEventListener('close', async () => {
    if ($('#reg-dlg').returnValue !== 'ok') return;
    const row = { event_id: $('#r-ev').value, full_name: $('#r-name').value.trim().replace(/\s+/g, ' '), class_name: $('#r-cls').value.trim().toUpperCase().replace(/\s+/g, ''), consent: true };
    const { error } = await sb.from('registrations').insert(row);
    if (error) return SH.toast('Тіркелу сәтсіз: ' + SH.errText(error), true);
    SH.toast(`${row.full_name}, өтініміңіз қабылданды. Бекітілгеннен кейін тізімде көрінесіз.`);
  });

  // Нәтижелер
  function fillRes() {
    const done = EV.filter(e => count(e.id) > 0);
    $('#res-ev').innerHTML = done.length ? done.map(e => `<option value="${e.id}">${esc(e.title)} · ${SH.fmtDate(e.event_date).full}</option>`).join('') : '<option value="">Нәтиже әлі жоқ</option>';
  }
  async function results() {
    const id = $('#res-ev').value;
    if (!id) { $('#res-table').innerHTML = '<tbody><tr><td><div class="empty">Нәтиже әлі жарияланбаған.</div></td></tr></tbody>'; return; }
    $('#res-table').innerHTML = '<tbody><tr><td class="muted">Жүктелуде…</td></tr></tbody>';
    const { data, error } = await sb.rpc('public_results', { p_event: id });
    if (error) return SH.toast(SH.errText(error), true);
    const hasScore = data.some(r => r.score != null), hasNom = data.some(r => r.nomination);
    $('#res-table').innerHTML = `<caption class="vh">Нәтижелер кестесі</caption><thead><tr><th>#</th><th>Қатысушы</th><th>Сынып</th>${hasNom ? '<th>Бағыты</th>' : ''}${hasScore ? '<th>Балл</th>' : ''}<th>Нәтиже</th></tr></thead><tbody>` +
      (data.length ? data.map(r => `<tr><td>${r.pos}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.class_name || '')}</td>${hasNom ? `<td>${esc(r.nomination || '')}</td>` : ''}${hasScore ? `<td>${r.score ?? '—'}</td>` : ''}<td>${medal(r.place, r.award)}</td></tr>`).join('') : '<tr><td colspan="6"><div class="empty">Нәтиже әлі енгізілмеген.</div></td></tr>') + '</tbody>';
  }
  $('#res-ev').addEventListener('change', results);

  // Жетістіктер залы
  async function hall() {
    const { data } = await sb.rpc('public_hall', { p_limit: 12 });
    $('#hall').innerHTML = (data || []).map(r => `<article class="card win-card"><span class="medal m1" style="width:52px;height:52px;font-size:1.1rem;flex:none">${r.place ? 'I' : '★'}</span>
      <div><h3 style="margin:0 0 4px;font-size:1.05rem">${esc(r.name)}</h3><div class="muted" style="font-size:.88rem">${esc(r.class_name || '')}${r.subject ? ' · ' + esc(r.subject) : ''}</div>
      <div style="font-size:.85rem;margin-top:6px"><span class="pill ${SH.levelClass(r.level)}">${esc(r.level)}</span> ${esc(SH.fmtDate(r.event_date).full)}</div><div class="muted" style="font-size:.82rem;margin-top:4px">${esc(r.title)}</div></div></article>`).join('') || '<div class="empty">Жеңімпаздар хаттамалар енгізілгеннен кейін осында шығады.</div>';
    const ys = ST.by_year || [], mx = Math.max(1, ...ys.map(y => y.winners));
    $('#hist').innerHTML = ys.length ? ys.map(y => `<div class="bar" style="grid-template-columns:110px 1fr 44px"><span>${esc(y.year)}</span><div class="track"><div class="fill" style="width:${y.winners / mx * 100}%"></div></div><b>${y.winners}</b></div>`).join('') +
      '<p class="muted" style="font-size:.82rem;margin:8px 0 0">Оқу жылы бойынша барлық деңгейдегі жүлделер саны.</p>' : '<div class="empty">Дерек жоқ.</div>';
  }

  // Мұғалімдерге
  function teach() {
    const t = EV.filter(e => e.type === 'teacher');
    $('#teach-list').innerHTML = (t.length ? t.map(evRow).join('') : '<div class="empty">Мұғалімдер байқауы жарияланғанда осында шығады.</div>');
    $('#mentors').innerHTML = '<thead><tr><th>Мұғалім</th><th>Пән</th><th>Жүлде</th></tr></thead><tbody>' + (TEACH.length ? TEACH.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.subject || '')}</td><td><b>${x.wins}</b></td></tr>`).join('') : '<tr><td colspan="3" class="muted">Дерек жоқ</td></tr>') + '</tbody>';
  }

  // Сертификатты тексеру
  async function verify(code) {
    code = code.trim().toUpperCase(); if (!code) return;
    const { data, error } = await sb.rpc('verify_certificate', { p_code: code });
    const r = data && data[0];
    $('#ver-out').innerHTML = error ? `<div class="card verify-bad">${esc(SH.errText(error))}</div>` : r
      ? `<div class="card verify-ok"><span class="pill reg">Түпнұсқа</span><h3 style="margin-top:12px">${esc(r.name)}</h3><p style="margin:0">${esc(r.title)} · ${esc(SH.placeLabel(r.place, r.award))}${r.score != null ? ' · ' + r.score + ' балл' : ''} · ${SH.fmtDate(r.event_date).full}</p></div>`
      : `<div class="card verify-bad"><span class="pill" style="background:#ffe4e6;color:#9f1239">Табылмады</span><p style="margin:12px 0 0">«${esc(code)}» коды бойынша марапат тіркелмеген.</p></div>`;
  }
  $('#ver-form').addEventListener('submit', e => { e.preventDefault(); verify($('#ver-code').value); });

  // Грамота алу
  let GR = [];
  async function findGram(name) {
    name = name.trim().replace(/\s+/g, ' ');
    const msg = $('#gram-msg'), out = $('#gram-out'); out.innerHTML = '';
    if (name.split(' ').length < 2) { msg.innerHTML = '<div class="card verify-bad">Тегіңді де, атыңды да жаз. Мысалы: Аманғали Ерназар.</div>'; return; }
    msg.innerHTML = '<span class="muted">Ізделуде…</span>';
    const { data, error } = await sb.rpc('find_certificates', { p_name: name });
    if (error) { msg.innerHTML = `<div class="card verify-bad">${esc(SH.errText(error))}</div>`; return; }
    GR = data || [];
    if (!GR.length) { msg.innerHTML = `<div class="card verify-bad"><b>Грамота табылмады.</b><p style="margin:8px 0 0">«${esc(name)}» атына мектепішілік кезеңде жүлделі орын тіркелмеген. Аты-жөніңді хаттамадағыдай жазып көр немесе сынып жетекшіңе хабарлас.</p></div>`; return; }
    msg.innerHTML = `<div class="card verify-ok"><b>${esc(GR[0].name)}</b>, құттықтаймыз! Сенің ${GR.length} грамотаң бар.</div>`;
    out.innerHTML = `<div class="gram-bar no-print"><span class="muted">Басып шығару терезесінде «PDF ретінде сақтау» таңдасаң, файл болып сақталады.</span>
      <span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" data-gram-print="all">${GR.length > 1 ? 'Барлығын басып шығару / PDF' : 'Басып шығару / PDF'}</button></span></div>
      <div class="g-wrap">${GR.map(r => GRAM.html(r, SH.baseURL())).join('')}</div>`;
    GRAM.fit(out);
  }
  $('#gram-form').addEventListener('submit', e => { e.preventDefault(); findGram($('#gram-name').value); });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-gram-print]')) return;
    document.body.classList.add('printing-gram'); window.print();
  });
  window.addEventListener('afterprint', () => document.body.classList.remove('printing-gram'));
  window.addEventListener('resize', () => { if (GR.length) GRAM.fit($('#gram-out')); });

  try { await load(); } catch (e) { SH.toast('Деректер жүктелмеді: ' + SH.errText(e), true); }
  stats(); cal(); fillRes(); results(); hall(); teach();
  const m = location.hash.match(/verify=([\w-]+)/);
  if (m) { show('tab-ver'); $('#ver-code').value = m[1]; verify(m[1]); }
  else if (location.hash === '#results') show('tab-res');
  else if (location.hash === '#gramota') show('tab-gram');
})();
