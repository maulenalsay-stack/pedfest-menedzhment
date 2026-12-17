// Портал: күнтізбе, тіркелу, нәтижелер, жетістіктер, сертификатты тексеру
(function () {
  let D = SH.load();
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = SH.esc;
  const stu = id => D.students.find(s => s.id === id);
  const tea = id => D.teachers.find(t => t.id === id);
  const medal = p => p ? `<span class="medal m${p}" aria-label="${p}-орын">${['I', 'II', 'III'][p - 1]}</span>` : '<span class="muted">—</span>';

  // Статистика
  function stats() {
    const open = D.events.filter(e => e.status === 'reg').length;
    const part = new Set(D.regs.map(r => r.studentId)).size;
    const win = D.regs.filter(r => r.place).length;
    $('#stats').innerHTML = `<div><b>${D.events.length}</b><span>іс-шара осы жылы</span></div><div><b>${open}</b><span>тіркелу ашық</span></div><div><b>${part}</b><span>қатысушы оқушы</span></div><div><b>${win}</b><span>жүлдегер</span></div>`;
  }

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

  // Күнтізбе
  let fType = '';
  SH.LEVELS.forEach(l => $('#f-level').insertAdjacentHTML('beforeend', `<option>${l}</option>`));
  $$('#f-type button').forEach(b => b.addEventListener('click', () => {
    $$('#f-type button').forEach(x => x.setAttribute('aria-pressed', x === b)); fType = b.dataset.v; cal();
  }));
  $('#f-level').addEventListener('change', cal); $('#f-q').addEventListener('input', cal);
  function evRow(e) {
    const d = SH.fmtDate(e.date), n = D.regs.filter(r => r.eventId === e.id).length;
    const act = e.status === 'reg' ? `<button class="btn btn-primary btn-s" data-reg="${e.id}">Тіркелу</button>`
      : e.status === 'done' ? `<button class="btn btn-line btn-s" data-res="${e.id}">Нәтиже</button>` : `<span class="pill run">${SH.STATUS.run}</span>`;
    return `<article class="ev"><div class="ev-date"><b>${d.d}</b><span>${d.m} ${d.y}</span></div>
      <div><h3>${esc(e.title)}</h3><div class="meta"><span class="pill ${SH.levelClass(e.level)}">${e.level}</span><span class="pill">${SH.TYPES[e.type]}</span>
      <span>${e.type === 'teacher' ? 'Мұғалімдер' : esc(e.grades) + ' сынып'}</span>${e.mentor ? `<span>· Жетекші: ${esc(tea(e.mentor).name)}</span>` : ''}<span>· ${n} қатысушы</span>
      <span class="pill ${e.status}">${SH.STATUS[e.status]}</span></div></div><div class="act">${act}</div></article>`;
  }
  function cal() {
    const lv = $('#f-level').value, q = $('#f-q').value.trim().toLowerCase();
    const list = D.events.filter(e => e.type !== 'teacher' && (!fType || e.type === fType) && (!lv || e.level === lv) && (!q || (e.title + ' ' + (e.subject || '')).toLowerCase().includes(q)))
      .sort((a, b) => (a.status === 'done') - (b.status === 'done') || a.date.localeCompare(b.date));
    $('#cal-list').innerHTML = list.length ? list.map(evRow).join('') : '<div class="empty">Сүзгі бойынша іс-шара табылмады.</div>';
  }
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-reg]'); if (r) { openReg(r.dataset.reg); }
    const o = e.target.closest('[data-open-reg]'); if (o) { e.preventDefault(); openReg(); }
    const s = e.target.closest('[data-res]'); if (s) { show('tab-res'); $('#res-ev').value = s.dataset.res; results(); window.scrollTo({ top: $('#tab-res').offsetTop - 90, behavior: 'smooth' }); }
  });

  // Тіркелу
  function openReg(id) {
    $('#r-ev').innerHTML = D.events.filter(e => e.status === 'reg').map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('');
    if (id) $('#r-ev').value = id;
    $('#reg-form').reset(); if (id) $('#r-ev').value = id;
    $('#reg-dlg').showModal();
  }
  $('#reg-dlg').addEventListener('close', () => {
    if ($('#reg-dlg').returnValue !== 'ok') return;
    const name = $('#r-name').value.trim(), cls = $('#r-cls').value.trim().toUpperCase();
    let s = D.students.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (!s) { s = { id: 's' + (D.students.length + 1) + 'n', name, grade: parseInt(cls) || null, cls }; D.students.push(s); }
    D.regs.push({ id: 'r' + Date.now(), eventId: $('#r-ev').value, studentId: s.id, score: null });
    SH.save(D); cal(); stats();
    SH.toast(`${name} тіркелді. Жетекші мұғалімге хабарлама жіберілді.`);
  });

  // Нәтижелер
  const doneEv = () => D.events.filter(e => e.status === 'done');
  function fillRes() { $('#res-ev').innerHTML = doneEv().map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join(''); }
  function results() {
    const id = $('#res-ev').value, list = SH.rank(D, id);
    $('#res-table').innerHTML = `<caption class="vh">Нәтижелер кестесі</caption><thead><tr><th>#</th><th>Оқушы</th><th>Сынып</th><th>Балл</th><th>Орын</th></tr></thead><tbody>` +
      (list.length ? list.map(r => `<tr><td>${r.pos}</td><td><b>${esc(stu(r.studentId).name)}</b></td><td>${esc(stu(r.studentId).cls)}</td><td>${r.score}</td><td>${medal(r.place)}</td></tr>`).join('') : '<tr><td colspan="5"><div class="empty">Нәтиже әлі енгізілмеген.</div></td></tr>') + '</tbody>';
  }
  $('#res-ev').addEventListener('change', results);

  // Жетістіктер залы
  function hall() {
    const wins = D.regs.filter(r => r.place === 1).map(r => ({ r, s: stu(r.studentId), e: D.events.find(e => e.id === r.eventId) })).slice(0, 9);
    $('#hall').innerHTML = wins.map(({ r, s, e }) => `<article class="card win-card"><span class="medal m1" style="width:52px;height:52px;font-size:1.1rem">I</span>
      <div><h3 style="margin:0 0 4px;font-size:1.05rem">${esc(s.name)}</h3><div class="muted" style="font-size:.88rem">${esc(s.cls)} сынып · ${esc(e.subject || '')}</div><div style="font-size:.85rem;margin-top:6px"><span class="pill ${SH.levelClass(e.level)}">${e.level}</span> ${r.score} балл</div></div></article>`).join('') || '<div class="empty">Әзірге жеңімпаз жоқ.</div>';
    const mx = Math.max(...D.history.map(h => h.school));
    $('#hist').innerHTML = D.history.map(h => `<div class="bar" style="grid-template-columns:110px 1fr 44px"><span>${h.year}</span><div class="track"><div class="fill" style="width:${h.school / mx * 100}%"></div></div><b>${h.school}</b></div>`).join('') +
      '<p class="muted" style="font-size:.82rem;margin:8px 0 0">Барлық деңгейдегі жүлделер саны (демо үлгі).</p>';
  }

  // Мұғалімдерге
  function teach() {
    $('#teach-list').innerHTML = D.events.filter(e => e.type === 'teacher').map(evRow).join('') +
      `<article class="card" style="margin-top:12px"><h3>Әдістемелік апталықтар</h3><p class="muted">Пән бірлестіктерінің ашық сабақтары мен шеберлік сыныптары осы бөлімде жарияланады.</p></article>`;
    const rows = D.teachers.map(t => {
      const evs = D.events.filter(e => e.mentor === t.id).map(e => e.id);
      return { t, n: D.regs.filter(r => evs.includes(r.eventId) && r.place).length };
    }).sort((a, b) => b.n - a.n);
    $('#mentors').innerHTML = '<thead><tr><th>Мұғалім</th><th>Пән</th><th>Жүлде</th></tr></thead><tbody>' + rows.map(x => `<tr><td>${esc(x.t.name)}</td><td>${esc(x.t.subject)}</td><td><b>${x.n}</b></td></tr>`).join('') + '</tbody>';
  }

  // Сертификатты тексеру
  function verify(code) {
    code = code.trim().toUpperCase(); if (!code) return;
    const r = D.regs.find(x => x.code === code && x.place);
    $('#ver-out').innerHTML = r ? (() => { const s = stu(r.studentId), e = D.events.find(x => x.id === r.eventId);
      return `<div class="card verify-ok"><span class="pill reg">Түпнұсқа</span><h3 style="margin-top:12px">${esc(s.name)}</h3><p style="margin:0">${esc(e.title)} · ${['I', 'II', 'III'][r.place - 1]} орын · ${r.score} балл · ${SH.fmtDate(e.date).full}</p></div>`; })()
      : `<div class="card verify-bad"><span class="pill" style="background:#ffe4e6;color:#9f1239">Табылмады</span><p style="margin:12px 0 0">«${esc(code)}» коды бойынша сертификат тіркелмеген.</p></div>`;
  }
  $('#ver-form').addEventListener('submit', e => { e.preventDefault(); verify($('#ver-code').value); });

  function all() { D = SH.load(); stats(); cal(); fillRes(); results(); hall(); teach(); }
  all();
  const m = location.hash.match(/verify=([\w-]+)/);
  if (m) { show('tab-ver'); $('#ver-code').value = m[1]; verify(m[1]); }
  else if (location.hash === '#results') show('tab-res');
  window.addEventListener('storage', all);
})();
