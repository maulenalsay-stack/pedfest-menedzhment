// «Шамшырақ» — басқару панелі (Supabase)
(async function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = SH.esc, V = $('#view'), sb = SH.db(), I = window.SHImport;
  if (!sb) { document.body.innerHTML = ''; SH.notConfigured(document.body); return; }

  /* ---------- Кіру ---------- */
  async function checkAdmin() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return false;
    const { data, error } = await sb.rpc('is_admin');
    if (error || !data) { await sb.auth.signOut(); $('#l-err').textContent = 'Бұл аккаунтқа басқару панеліне кіру рұқсаты берілмеген.'; return false; }
    $('#who-mail').textContent = session.user.email; return true;
  }
  $('#login-form').addEventListener('submit', async e => {
    e.preventDefault(); $('#l-err').textContent = '';
    const btn = e.submitter; btn.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#l-email').value.trim(), password: $('#l-pass').value });
    btn.disabled = false;
    if (error) { $('#l-err').textContent = SH.errText(error); return; }
    if (await checkAdmin()) start();
  });
  $('#logout').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });
  $('#pw-open').addEventListener('click', () => { $('#pw-form').reset(); $('#pw-err').textContent = ''; $('#pw-dlg').showModal(); });
  $('#pw-form').addEventListener('submit', async e => {
    if (e.submitter?.value !== 'ok') return;
    e.preventDefault();
    const a = $('#pw-1').value, b = $('#pw-2').value;
    if (a !== b) { $('#pw-err').textContent = 'Құпия сөздер сәйкес келмейді.'; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { $('#pw-err').textContent = SH.errText(error); return; }
    $('#pw-dlg').close(); SH.toast('Құпия сөз өзгертілді.');
  });

  /* ---------- Деректер ---------- */
  const S = { events: [], teachers: [], students: [], parts: [], regs: [], notices: [] };
  async function loadAll() {
    const [events, teachers, students, parts, regs, notices] = await Promise.all([
      SH.fetchAll(() => sb.from('events').select('*').order('event_date', { ascending: false })),
      SH.fetchAll(() => sb.from('teachers').select('*').order('full_name')),
      SH.fetchAll(() => sb.from('students').select('*').order('full_name')),
      SH.fetchAll(() => sb.from('participations').select('*').order('created_at')),
      SH.fetchAll(() => sb.from('registrations').select('*').order('created_at', { ascending: false })),
      SH.fetchAll(() => sb.from('notices').select('*').order('created_at', { ascending: false }))
    ]);
    Object.assign(S, { events, teachers, students, parts, regs, notices });
    const pend = regs.filter(r => r.status === 'pending').length;
    $('#reg-badge').hidden = !pend; $('#reg-badge').textContent = pend;
    $('#subj-list').innerHTML = SH.SUBJECTS.map(s => `<option value="${esc(s)}">`).join('');
    $('#teach-list').innerHTML = teachers.map(t => `<option value="${esc(t.full_name)}">`).join('');
    $('#stu-list').innerHTML = students.map(s => `<option value="${esc(s.full_name)}">${esc(s.class_name || '')}</option>`).join('');
  }
  const evt = id => S.events.find(e => e.id === id);
  const stu = id => S.students.find(s => s.id === id);
  const tea = id => S.teachers.find(t => t.id === id);
  const who = p => p.student_id ? (stu(p.student_id) || {}).full_name : (tea(p.teacher_id) || {}).full_name;
  async function run(promise, okMsg) {
    const { error } = await promise;
    if (error) { SH.toast(SH.errText(error), true); return false; }
    if (okMsg) SH.toast(okMsg); return true;
  }
  const head = (eyebrow, title, actions = '') => `<div class="main-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div><div class="head-acts">${actions}</div></div>`;
  const medal = (p, a) => p ? `<span class="medal m${p}">${SH.roman(p)}</span>` : a ? `<span class="pill l4">${esc(a)}</span>` : '<span class="muted">—</span>';
  const evOptions = (sel, filter = () => true) => S.events.filter(filter).map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.title)} · ${SH.fmtDate(e.event_date).full}</option>`).join('');

  // Оқушыны табу немесе жасау
  function findStudent(name, cls) {
    // Аттас балалар: сыныбы 1-ден артық өзгеше болса — басқа оқушы (мыс. 7 және 11 сынып)
    const n = I.normName(name), g = I.gradeOf(cls);
    const same = S.students.filter(s => I.normName(s.full_name) === n && (g == null || I.gradeOf(s.class_name) == null || Math.abs(I.gradeOf(s.class_name) - g) <= 1));
    return same.find(s => (s.class_name || '') === (cls || '')) || same.find(s => I.gradeOf(s.class_name) === g) || same[0];
  }
  async function ensureStudents(recs, eventDate) {
    const missing = [], seen = new Set();
    recs.forEach(r => { const k = I.normName(r.full_name) + '|' + I.gradeOf(r.class_name); if (!findStudent(r.full_name, r.class_name) && !seen.has(k)) { seen.add(k); missing.push({ full_name: r.full_name, class_name: r.class_name, grade: I.gradeOf(r.class_name) }); } });
    if (missing.length) {
      const { data, error } = await sb.from('students').insert(missing).select();
      if (error) throw error; S.students.push(...data);
    }
    // Ең соңғы іс-шарадағы сыныбын «қазіргі сынып» ретінде жаңарту
    const newest = !S.events.some(e => e.event_date > eventDate && S.parts.some(p => p.event_id === e.id));
    if (newest) for (const r of recs) {
      const s = findStudent(r.full_name, r.class_name);
      if (s && r.class_name && s.class_name !== r.class_name) { await sb.from('students').update({ class_name: r.class_name, grade: I.gradeOf(r.class_name) }).eq('id', s.id); s.class_name = r.class_name; }
    }
  }
  async function ensureTeachers(names) {
    const miss = [...new Set(names.filter(Boolean))].filter(n => !S.teachers.some(t => I.normName(t.full_name) === I.normName(n)));
    if (miss.length) { const { data, error } = await sb.from('teachers').insert(miss.map(full_name => ({ full_name }))).select(); if (error) throw error; S.teachers.push(...data); }
  }
  // Қатысушыларды сақтау: бар болса жаңарту, жоқ болса қосу
  async function saveParticipants(e, recs) {
    const isTeacher = e.type === 'teacher';
    if (isTeacher) await ensureTeachers(recs.map(r => r.full_name)); else await ensureStudents(recs, e.event_date);
    await ensureTeachers(recs.map(r => r.mentor_name)); // жетекшілер мұғалімдер тізіміне өздігінен қосылады
    const ins = [], upd = [];
    for (const r of recs) {
      const pid = isTeacher ? S.teachers.find(t => I.normName(t.full_name) === I.normName(r.full_name)).id : findStudent(r.full_name, r.class_name).id;
      const row = { event_id: e.id, [isTeacher ? 'teacher_id' : 'student_id']: pid, class_at_event: r.class_name || null, score: r.score, place: r.place, award: r.award, nomination: r.nomination || null, mentor_name: r.mentor_name || null };
      const ex = S.parts.find(p => p.event_id === e.id && (isTeacher ? p.teacher_id : p.student_id) === pid);
      ex ? upd.push([ex.id, row]) : (ins.some(x => x[isTeacher ? 'teacher_id' : 'student_id'] === pid) || ins.push(row));
    }
    if (ins.length) { const { error } = await sb.from('participations').insert(ins); if (error) throw error; }
    for (const [id, row] of upd) { const { error } = await sb.from('participations').update(row).eq('id', id); if (error) throw error; }
    return { added: ins.length, updated: upd.length };
  }

  /* ---------- Дашборд ---------- */
  function dash() {
    const pe = S.parts.map(p => ({ ...p, e: evt(p.event_id) })).filter(p => p.e);
    const win = pe.filter(p => p.place);
    const people = new Set(pe.map(p => p.student_id || p.teacher_id)).size;
    const upcoming = S.events.filter(e => e.status !== 'done').sort((a, b) => a.event_date.localeCompare(b.event_date)).slice(0, 5);
    const cat = p => SH.TYPES[p.e.type] || 'Басқа';
    const bySub = {}; win.forEach(p => { const s = cat(p); bySub[s] = (bySub[s] || 0) + 1; });
    const subs = Object.entries(bySub).sort((a, b) => b[1] - a[1]).slice(0, 10), mx = Math.max(1, ...subs.map(x => x[1]));
    const lv = SH.LEVELS.filter(l => win.some(p => p.e.level === l));
    const sset = Object.values(SH.TYPES).filter(t => win.some(p => cat(p) === t));
    const cnt = (s, l) => win.filter(p => cat(p) === s && p.e.level === l).length;
    const hmax = Math.max(1, ...sset.flatMap(s => lv.map(l => cnt(s, l))));
    const years = {}; pe.forEach(p => { const y = SH.academicYear(p.e.event_date); years[y] = years[y] || { w: 0, t: 0 }; years[y].t++; if (p.place) years[y].w++; });
    const ys = Object.entries(years).sort(), ymx = Math.max(1, ...ys.map(y => y[1].w));
    const pend = S.regs.filter(r => r.status === 'pending').length;

    V.innerHTML = head('Басқару орталығы', 'Қайырлы күн, Шахноза Нодирқызы', `<button class="btn btn-primary" data-act="new-ev">+ Жаңа іс-шара</button><button class="btn btn-line" data-go="results">Хаттама енгізу</button>`) + `
    ${pend ? `<button class="alert" data-go="regs"><b>${pend}</b> жаңа өтінім бекітуді күтіп тұр →</button>` : ''}
    <div class="grid g4">
      <div class="kpi"><div class="l">Іс-шаралар</div><div class="v">${S.events.length}</div><div class="d">${S.events.filter(e => e.status === 'reg').length} — тіркелу ашық</div></div>
      <div class="kpi"><div class="l">Қатысушылар</div><div class="v">${people}</div><div class="d">${pe.length} қатысу</div></div>
      <div class="kpi"><div class="l">Жүлдегерлер</div><div class="v">${win.length}</div><div class="d">I орын — ${win.filter(p => p.place === 1).length}</div></div>
      <div class="kpi"><div class="l">Оқушылар базасы</div><div class="v">${S.students.length}</div><div class="d">${S.teachers.length} мұғалім</div></div>
    </div>
    <div class="grid two">
      <section class="panel"><h2>Санат бойынша жүлделер</h2>
        <div class="bars">${subs.map(([s, v]) => `<div class="bar"><span>${esc(s)}</span><div class="track"><div class="fill" style="width:${v / mx * 100}%"></div></div><b>${v}</b></div>`).join('') || '<div class="empty">Хаттамалар енгізілгенде осында шығады.</div>'}</div></section>
      <section class="panel"><h2>Жақын іс-шаралар <button class="btn btn-line btn-s" data-go="events">Барлығы</button></h2>
        ${upcoming.map(e => { const d = SH.fmtDate(e.event_date); return `<div class="up"><div class="ev-date"><b>${d.d}</b><span>${d.m}</span></div><div style="min-width:0"><b>${esc(e.title)}</b><br><span class="pill ${e.status}">${SH.STATUS[e.status]}</span> <span class="muted" style="font-size:.82rem">${S.regs.filter(r => r.event_id === e.id && r.status !== 'rejected').length} өтінім</span></div></div>`; }).join('') || '<div class="empty">Алдағы іс-шара жоқ.</div>'}</section>
    </div>
    <div class="grid two">
      <section class="panel"><h2>Жүлделер картасы <span class="pill">санат × деңгей</span></h2>
        ${sset.length ? `<div class="heat" style="grid-template-columns:130px repeat(${lv.length},minmax(70px,1fr))"><span></span>${lv.map(l => `<span class="h">${esc(l)}</span>`).join('')}
          ${sset.map(s => `<span class="h" style="place-items:center start">${esc(s)}</span>` + lv.map(l => { const v = cnt(s, l), a = v / hmax; return `<span class="c" style="background:${v ? `rgb(15 118 110/${.15 + a * .85})` : '#f1ede4'};color:${a > .5 ? '#fff' : '#14203a'}">${v || '·'}</span>`; }).join('')).join('')}</div>
          <p class="muted" style="font-size:.82rem;margin:12px 0 0">Қою түс — жүлде көп. Бос ұяшық — сол деңгейде жүлде жоқ: басқару шешіміне арналған белгі.</p>` : '<div class="empty">Дерек жоқ.</div>'}</section>
      <section class="panel"><h2>Оқу жылы бойынша жүлделер</h2>
        <div class="bars">${ys.map(([y, v]) => `<div class="bar"><span>${y}</span><div class="track"><div class="fill" style="width:${v.w / ymx * 100}%"></div></div><b>${v.w}</b></div>`).join('') || '<div class="empty">Дерек жоқ.</div>'}</div></section>
    </div>`;
  }

  /* ---------- Іс-шаралар ---------- */
  let evFilter = '', evType = '';
  function events() {
    const q = evFilter.toLowerCase();
    const rows = S.events.filter(e => (!evType || e.type === evType) && (!q || (e.title + ' ' + (e.subject || '') + ' ' + e.level).toLowerCase().includes(q)));
    V.innerHTML = head('Жоспарлау және ұйымдастыру', 'Іс-шаралар', `<button class="btn btn-primary" data-act="new-ev">+ Жаңа іс-шара</button>`) + `
    <div class="toolbar"><div class="seg" role="group" aria-label="Санат бойынша сүзгі" id="ev-type">${[['', 'Барлығы'], ['olympiad', 'Олимпиадалар'], ['contest', 'Шығармашылық'], ['teacher', 'Кәсіби'], ['project', 'Ғылыми жобалар']].map(([k, v]) => `<button aria-pressed="${evType === k}" data-t="${k}">${v} <span class="muted">${S.events.filter(e => !k || e.type === k).length}</span></button>`).join('')}</div><label class="vh" for="ev-q">Іздеу</label><input class="input" id="ev-q" type="search" placeholder="Атауы, пәні, деңгейі бойынша іздеу" value="${esc(evFilter)}" style="max-width:420px"></div>
    <div class="table-wrap"><table class="t"><thead><tr><th>Күні</th><th>Атауы</th><th>Деңгей</th><th>Қатысушы</th><th>Күйі</th><th></th></tr></thead><tbody>
    ${rows.map(e => `<tr><td style="white-space:nowrap">${SH.fmtDate(e.event_date).full}</td><td><b>${esc(e.title)}</b><div class="muted" style="font-size:.82rem">${SH.TYPES[e.type]}${e.subject ? ' · ' + esc(e.subject) : ''}${e.grades ? ' · ' + esc(e.grades) : ''}${e.published ? '' : ' · <b>жарияланбаған</b>'}</div></td>
      <td><span class="pill ${SH.levelClass(e.level)}">${esc(e.level)}</span></td><td>${S.parts.filter(p => p.event_id === e.id).length}</td>
      <td><select class="input sm" data-status="${e.id}" aria-label="Күйі">${Object.entries(SH.STATUS).map(([k, v]) => `<option value="${k}" ${k === e.status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td class="acts"><button class="btn btn-line btn-s" data-res="${e.id}">Нәтиже</button><button class="btn btn-line btn-s" data-edit-ev="${e.id}">Өзгерту</button><button class="icon-btn" data-del-ev="${e.id}" aria-label="Жою">🗑</button></td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Іс-шара жоқ. «+ Жаңа іс-шара» батырмасын басыңыз.</div></td></tr>'}
    </tbody></table></div>`;
    $$('#ev-type button').forEach(b => b.addEventListener('click', () => { evType = b.dataset.t; events(); }));
    $('#ev-q').addEventListener('input', ev => { evFilter = ev.target.value; const p = ev.target.selectionStart; events(); $('#ev-q').focus(); $('#ev-q').setSelectionRange(p, p); });
  }
  let editingEv = null;
  function openEvent(id) {
    editingEv = id ? evt(id) : null; const e = editingEv || {};
    $('#ev-title').textContent = id ? 'Іс-шараны өзгерту' : 'Жаңа іс-шара';
    $('#e-type').innerHTML = Object.entries(SH.TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#e-level').innerHTML = SH.LEVELS.map(l => `<option>${l}</option>`).join('');
    $('#e-mentor').innerHTML = '<option value="">—</option>' + S.teachers.map(t => `<option value="${t.id}">${esc(t.full_name)}${t.subject ? ' · ' + esc(t.subject) : ''}</option>`).join('');
    $('#e-title').value = e.title || ''; $('#e-type').value = e.type || 'olympiad'; $('#e-level').value = e.level || 'Мектепішілік';
    $('#e-subj').value = e.subject || ''; $('#e-grades').value = e.grades || ''; $('#e-date').value = e.event_date || SH.today();
    $('#e-status').value = e.status || 'reg'; $('#e-mentor').value = e.mentor_id || ''; $('#e-desc').value = e.description || ''; $('#e-pub').checked = e.published !== false;
    $('#ev-dlg').showModal();
  }
  $('#ev-dlg').addEventListener('close', async () => {
    if ($('#ev-dlg').returnValue !== 'ok') return;
    const row = { title: $('#e-title').value.trim(), type: $('#e-type').value, level: $('#e-level').value, subject: $('#e-subj').value.trim() || null, grades: $('#e-grades').value.trim() || null, event_date: $('#e-date').value, status: $('#e-status').value, mentor_id: $('#e-mentor').value || null, description: $('#e-desc').value.trim() || null, published: $('#e-pub').checked };
    const ok = await run(editingEv ? sb.from('events').update(row).eq('id', editingEv.id) : sb.from('events').insert(row), editingEv ? 'Іс-шара сақталды.' : 'Іс-шара жарияланды.');
    if (ok) { await loadAll(); route(); }
  });

  /* ---------- Нәтиже және хаттама ---------- */
  let curEv = null;
  function results(id) {
    if (!S.events.length) { V.innerHTML = head('Бақылау', 'Нәтиже және хаттама') + '<div class="empty">Алдымен іс-шара құрыңыз. <button class="btn btn-primary btn-s" data-act="new-ev">+ Жаңа іс-шара</button></div>'; return; }
    curEv = id || (evt(curEv) ? curEv : (S.events.find(e => e.status !== 'reg') || S.events[0]).id);
    const e = evt(curEv), isT = e.type === 'teacher';
    const list = S.parts.filter(p => p.event_id === curEv).sort((a, b) => (a.place || 9) - (b.place || 9) || (b.score ?? -1) - (a.score ?? -1) || (who(a) || '').localeCompare(who(b) || ''));
    V.innerHTML = head('Бақылау', 'Нәтиже және хаттама', `<button class="btn btn-primary" data-act="import">Хаттамадан импорттау</button><button class="btn btn-line" data-act="add-pt">+ Қатысушы</button>`) + `
    <div class="toolbar"><label for="sc-ev" style="font-weight:700">Іс-шара:</label><select class="input" id="sc-ev" style="max-width:620px">${evOptions(curEv)}</select>
      <span class="pill ${SH.levelClass(e.level)}">${esc(e.level)}</span><span class="pill ${e.status}">${SH.STATUS[e.status]}</span></div>
    <div class="toolbar">
      <button class="btn btn-line btn-s" data-act="protocol" ${list.length ? '' : 'disabled'}>Хаттама</button>
      <button class="btn btn-line btn-s" data-act="certs" ${list.some(p => p.place || p.award) ? '' : 'disabled'}>Барлық марапат (${list.filter(p => p.place || p.award).length})</button>
      <details class="auto"><summary class="btn btn-line btn-s">Балл бойынша орын беру</summary>
        <div class="auto-body">I орын ≥ <input class="input sm" id="th1" type="number" value="85"> II ≥ <input class="input sm" id="th2" type="number" value="75"> III ≥ <input class="input sm" id="th3" type="number" value="65"> <button class="btn btn-primary btn-s" data-act="auto-place">Қолдану</button></div></details>
    </div>
    <div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>${isT ? 'Мұғалім' : 'Оқушы'}</th><th>Сынып</th><th>Бағыты</th><th>Балл</th><th>Орын</th><th>Басқа марапат</th><th>Жетекші</th><th></th></tr></thead><tbody>
      ${list.map((p, i) => `<tr><td>${i + 1}</td><td><b>${esc(who(p))}</b></td>
        <td><input class="input sm" style="width:70px" data-f="class_at_event" data-p="${p.id}" value="${esc(p.class_at_event || '')}" aria-label="Сынып"></td>
        <td><input class="input sm" style="width:110px" data-f="nomination" data-p="${p.id}" value="${esc(p.nomination || '')}" aria-label="Бағыты"></td>
        <td><input class="input sm" style="width:80px" type="number" min="0" step="0.5" data-f="score" data-p="${p.id}" value="${p.score ?? ''}" aria-label="Балл"></td>
        <td><select class="input sm" data-f="place" data-p="${p.id}" aria-label="Орын"><option value="">—</option>${[1, 2, 3].map(n => `<option value="${n}" ${p.place === n ? 'selected' : ''}>${SH.roman(n)} орын</option>`).join('')}</select></td>
        <td><input class="input sm" style="width:140px" data-f="award" data-p="${p.id}" value="${esc(p.award || '')}" aria-label="Басқа марапат"></td>
        <td><input class="input sm" style="width:150px" list="teach-list" data-f="mentor_name" data-p="${p.id}" value="${esc(p.mentor_name || '')}" aria-label="Жетекші"></td>
        <td class="acts">${p.place || p.award ? `<button class="btn btn-line btn-s" data-cert="${p.id}">Диплом</button>` : ''}<button class="icon-btn" data-del-pt="${p.id}" aria-label="Жою">🗑</button></td></tr>`).join('') || `<tr><td colspan="9"><div class="empty">Қатысушы жоқ. Хаттаманы «Хаттамадан импорттау» арқылы қосыңыз.</div></td></tr>`}
    </tbody></table></div>
    <p class="muted" style="font-size:.88rem;margin-top:12px">Өзгеріс бірден сақталады және порталда жарияланады. Порталда аты-жөні қысқартылып көрсетіледі.</p>`;
    $('#sc-ev').addEventListener('change', ev => results(ev.target.value));
  }
  async function savePartField(el) {
    const p = S.parts.find(x => x.id === el.dataset.p), f = el.dataset.f;
    let v = el.value.trim();
    if (f === 'score') v = v === '' ? null : Math.max(0, +v);
    else if (f === 'place') v = v ? +v : null;
    else if (f === 'class_at_event') v = I.normClass(v) || null;
    else v = v || null;
    if (await run(sb.from('participations').update({ [f]: v }).eq('id', p.id), 'Сақталды.')) { p[f] = v; if (f === 'place') results(curEv); }
  }

  // Импорт
  let IMP = null;
  function openImport() { $('#imp-form').reset(); $('#imp-preview').innerHTML = ''; $('#imp-sum').textContent = ''; $('#imp-go').disabled = true; IMP = null; $('#imp-dlg').showModal(); $('#imp-text').focus(); }
  function renderImport() {
    const t = $('#imp-text').value; if (!t.trim()) { $('#imp-preview').innerHTML = ''; $('#imp-go').disabled = true; return; }
    if (!IMP || IMP.text !== t) { const p = I.parse(t); IMP = { text: t, rows: p.rows, roles: p.roles }; }
    const recs = I.toRecords(IMP.rows, IMP.roles);
    const w = IMP.rows[0] ? IMP.rows[0].length : 0;
    $('#imp-preview').innerHTML = `<div class="table-wrap"><table class="t"><thead><tr>${Array.from({ length: w }, (_, i) => `<th><label class="vh" for="role${i}">${i + 1}-баған</label><select class="input sm" id="role${i}" data-role="${i}">${Object.entries(I.ROLES).map(([k, v]) => `<option value="${k}" ${IMP.roles[i] === k ? 'selected' : ''}>${v}</option>`).join('')}</select></th>`).join('')}</tr></thead>
      <tbody>${IMP.rows.slice(0, 8).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}${IMP.rows.length > 8 ? `<tr><td colspan="${w}" class="muted">… тағы ${IMP.rows.length - 8} жол</td></tr>` : ''}</tbody></table></div>
      <h3 style="font-size:1rem;margin:16px 0 8px">Нәтижесі: ${recs.length} қатысушы</h3>
      <div class="table-wrap"><table class="t"><thead><tr><th>Аты-жөні</th><th>Сынып</th><th>Бағыты</th><th>Балл</th><th>Орын / марапат</th><th>Жетекші</th><th>Базада</th></tr></thead><tbody>
      ${recs.slice(0, 50).map(r => `<tr><td>${esc(r.full_name)}</td><td>${esc(r.class_name || '')}</td><td>${esc(r.nomination || '')}</td><td>${r.score ?? ''}</td><td>${medal(r.place, r.award)}</td><td>${esc(r.mentor_name || '')}</td><td>${findStudent(r.full_name, r.class_name) ? '<span class="pill reg">бар</span>' : '<span class="pill">жаңа</span>'}</td></tr>`).join('')}</tbody></table></div>`;
    $('#imp-sum').textContent = `${recs.length} қатысушы, жүлдегер — ${recs.filter(r => r.place).length}`;
    $('#imp-go').disabled = !recs.length || !IMP.roles.includes('name');
  }
  $('#imp-text').addEventListener('input', renderImport);
  $('#imp-preview').addEventListener('change', ev => { const s = ev.target.closest('[data-role]'); if (s) { IMP.roles[+s.dataset.role] = s.value; renderImport(); } });
  $('#imp-dlg').addEventListener('close', async () => {
    if ($('#imp-dlg').returnValue !== 'ok' || !IMP) return;
    const recs = I.toRecords(IMP.rows, IMP.roles), e = evt(curEv);
    try {
      const r = await saveParticipants(e, recs);
      if (e.status !== 'done' && recs.some(x => x.place || x.award || x.score != null)) await sb.from('events').update({ status: 'done' }).eq('id', e.id);
      await loadAll(); results(curEv); SH.toast(`Импорт аяқталды: ${r.added} қосылды, ${r.updated} жаңартылды.`);
    } catch (err) { SH.toast('Импорт сәтсіз: ' + SH.errText(err), true); await loadAll(); results(curEv); }
  });
  // Бір қатысушы
  function openAddPt() { $('#pt-form').reset(); $('#pt-dlg').showModal(); }
  $('#pt-dlg').addEventListener('close', async () => {
    if ($('#pt-dlg').returnValue !== 'ok') return;
    const rec = { full_name: $('#p-name').value.trim().replace(/\s+/g, ' '), class_name: I.normClass($('#p-cls').value) || null, score: $('#p-score').value === '' ? null : +$('#p-score').value, place: +$('#p-place').value || null, award: $('#p-award').value.trim() || null, mentor_name: $('#p-mentor').value.trim() || null };
    try { await saveParticipants(evt(curEv), [rec]); await loadAll(); results(curEv); SH.toast('Қатысушы қосылды.'); } catch (err) { SH.toast(SH.errText(err), true); }
  });
  async function autoPlace() {
    const t = [+$('#th1').value, +$('#th2').value, +$('#th3').value];
    const list = S.parts.filter(p => p.event_id === curEv && p.score != null);
    if (!list.length) return SH.toast('Балл енгізілмеген.', true);
    for (const p of list) { const pl = p.score >= t[0] ? 1 : p.score >= t[1] ? 2 : p.score >= t[2] ? 3 : null; if (pl !== p.place) await sb.from('participations').update({ place: pl }).eq('id', p.id); }
    await loadAll(); results(curEv); SH.toast('Орындар балл бойынша берілді.');
  }

  // Құжаттар
  function certHTML(p) {
    const e = evt(p.event_id), url = SH.baseURL() + 'portal.html#verify=' + p.cert_code, isT = !!p.teacher_id;
    const title = /^[«"]/.test(e.title) ? e.title : '«' + e.title + '»';
    return `<div class="cert"><div class="cert-in">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="display:flex;gap:12px;align-items:center"><svg width="44" height="44" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#10214a"/><path d="M16 34l2-17h4l2 17z" fill="#fbf7ef"/><circle cx="20" cy="12" r="4.5" fill="#f5a524"/></svg><div style="font-family:var(--font-head);font-weight:800;line-height:1.2">№175 «Жаңа ғасыр» гимназиясы<br><span style="font-weight:600;font-size:.8em;color:var(--ink-3)">Алматы қаласы, Әуезов ауданы</span></div></div></div>
      <div class="eyebrow" style="margin-top:4%">${esc(e.level)} деңгей · ${SH.TYPES[e.type]}</div>
      <h2>${p.place ? SH.roman(p.place) + ' ДӘРЕЖЕЛІ ДИПЛОМ' : esc((p.award || '').toUpperCase())}</h2>
      <div style="font-size:1.05rem;color:var(--ink-2)">марапатталады</div>
      <div class="who">${esc(who(p))}</div>
      <div style="font-size:1.05rem;max-width:72%">${isT ? '' : (p.class_at_event ? esc(p.class_at_event) + ' сынып оқушысы, ' : '')}${esc(title)} ${isT || e.type === 'contest' ? 'байқауындағы' : e.type === 'olympiad' ? 'олимпиадасындағы' : 'іс-шарасындағы'}${p.nomination ? ' «' + esc(p.nomination) + '» бағыты бойынша' : ''} жетістігі үшін${p.mentor_name ? `<br><span style="color:var(--ink-3);font-size:.92rem">Жетекшісі: ${esc(p.mentor_name)}</span>` : ''}</div>
      <div class="bottom">
        <div style="font-size:.9rem;color:var(--ink-2)">${SH.fmtDate(e.event_date).full}<br>Директордың ғылыми ісі жөніндегі орынбасары ____________ Ш. Н. Эркинова<br><span style="font-size:.8rem;color:var(--ink-3)">Тексеру коды: ${esc(p.cert_code)}</span></div>
        <div class="qr">${SH.qrSVG(url)}</div>
      </div></div></div>`;
  }
  function showDoc(title, html) { $('#doc-title').textContent = title; $('#print-area').innerHTML = html; $('#doc-dlg').showModal(); }
  function protocol() {
    const e = evt(curEv), list = S.parts.filter(p => p.event_id === curEv).sort((a, b) => (a.place || 9) - (b.place || 9) || (b.score ?? -1) - (a.score ?? -1));
    const hasScore = list.some(p => p.score != null), hasNom = list.some(p => p.nomination);
    showDoc('Хаттама', `<div class="doc">
      <p style="text-align:center;font-weight:bold;margin:0">№175 «Жаңа ғасыр» гимназиясы</p>
      <p style="text-align:center;font-weight:bold">${esc(e.title)}<br>қорытындысы бойынша ХАТТАМА</p>
      <p>Өткізілген күні: ${SH.fmtDate(e.event_date).full}. Деңгейі: ${esc(e.level)}.${e.grades ? ' Қатысушылар: ' + esc(e.grades) + '.' : ''} Барлығы: ${list.length}.</p>
      <table border="1" cellpadding="6"><tr><th>№</th><th>Аты-жөні</th><th>Сынып</th>${hasNom ? '<th>Бағыты</th>' : ''}${hasScore ? '<th>Балл</th>' : ''}<th>Нәтиже</th><th>Жетекші</th></tr>
      ${list.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(who(p))}</td><td>${esc(p.class_at_event || '')}</td>${hasNom ? `<td>${esc(p.nomination || '')}</td>` : ''}${hasScore ? `<td>${p.score ?? ''}</td>` : ''}<td>${esc(SH.placeLabel(p.place, p.award))}</td><td>${esc(p.mentor_name || '')}</td></tr>`).join('')}</table>
      <p style="margin-top:30px">Қазылар алқасының төрағасы: ____________<br><br>Директордың ғылыми ісі жөніндегі орынбасары: ____________ Ш. Н. Эркинова</p></div>`);
  }

  /* ---------- Өтінімдер ---------- */
  function regs() {
    const pend = S.regs.filter(r => r.status === 'pending'), done = S.regs.filter(r => r.status !== 'pending').slice(0, 40);
    const row = r => { const e = evt(r.event_id) || {}; return `<tr><td>${new Date(r.created_at).toLocaleDateString('kk-KZ')}</td><td><b>${esc(r.full_name)}</b>${findStudent(r.full_name, r.class_name) ? ' <span class="pill reg">базада бар</span>' : ''}</td><td>${esc(r.class_name)}</td><td>${esc(e.title || '—')}</td>
      <td class="acts">${r.status === 'pending' ? `<button class="btn btn-primary btn-s" data-approve="${r.id}">Бекіту</button><button class="btn btn-line btn-s" data-reject="${r.id}">Қабылдамау</button>` : `<span class="pill ${r.status === 'approved' ? 'reg' : ''}">${r.status === 'approved' ? 'Бекітілді' : 'Қабылданбады'}</span>`}</td></tr>`; };
    V.innerHTML = head('Ұйымдастыру', 'Өтінімдер', pend.length ? `<button class="btn btn-primary" data-act="approve-all">Барлығын бекіту (${pend.length})</button>` : '') + `
    <div class="table-wrap"><table class="t"><thead><tr><th>Күні</th><th>Оқушы</th><th>Сынып</th><th>Іс-шара</th><th></th></tr></thead><tbody>${pend.map(row).join('') || '<tr><td colspan="5"><div class="empty">Жаңа өтінім жоқ. Оқушылар порталда тіркелгенде осында шығады.</div></td></tr>'}</tbody></table></div>
    ${done.length ? `<h2 style="font-size:1.1rem;margin:32px 0 12px">Қаралған өтінімдер</h2><div class="table-wrap"><table class="t"><tbody>${done.map(row).join('')}</tbody></table></div>` : ''}`;
  }
  async function approve(ids) {
    const list = S.regs.filter(r => ids.includes(r.id));
    try {
      const byEv = {}; list.forEach(r => (byEv[r.event_id] = byEv[r.event_id] || []).push({ full_name: r.full_name, class_name: I.normClass(r.class_name), score: null, place: null, award: null, mentor_name: null }));
      for (const [eid, recs] of Object.entries(byEv)) await saveParticipants(evt(eid), recs);
      const { error } = await sb.from('registrations').update({ status: 'approved' }).in('id', ids); if (error) throw error;
      await loadAll(); regs(); SH.toast(`${ids.length} өтінім бекітілді, қатысушылар тізіміне қосылды.`);
    } catch (err) { SH.toast(SH.errText(err), true); }
  }

  /* ---------- Оқушылар ---------- */
  let stQ = '', curStu = null;
  function students(id) {
    if (id) curStu = id;
    const q = I.normName(stQ);
    const stat = {}; S.parts.forEach(p => { if (p.student_id) { const s = stat[p.student_id] = stat[p.student_id] || { n: 0, w: 0 }; s.n++; if (p.place) s.w++; } });
    const list = S.students.filter(s => !q || I.normName(s.full_name + ' ' + (s.class_name || '')).includes(q)).sort((a, b) => (stat[b.id]?.w || 0) - (stat[a.id]?.w || 0) || a.full_name.localeCompare(b.full_name));
    const s = stu(curStu);
    V.innerHTML = head('Талдау', 'Оқушылар және траектория') + `
    <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:start" id="st-row">
      <section class="panel"><div class="toolbar" style="margin-bottom:12px"><label class="vh" for="st-q">Іздеу</label><input class="input" id="st-q" type="search" placeholder="Аты-жөні немесе сынып" value="${esc(stQ)}"></div>
        <div class="table-wrap" style="max-height:640px;overflow:auto"><table class="t"><thead><tr><th>Оқушы</th><th>Сынып</th><th>Қатысу</th><th>Жүлде</th></tr></thead><tbody>
        ${list.slice(0, 300).map(x => `<tr class="pick ${x.id === curStu ? 'on' : ''}" data-stu="${x.id}" tabindex="0"><td><b>${esc(x.full_name)}</b></td><td>${esc(x.class_name || '')}</td><td>${stat[x.id]?.n || 0}</td><td>${stat[x.id]?.w || 0}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Оқушы табылмады.</div></td></tr>'}
        </tbody></table></div><p class="muted" style="font-size:.82rem;margin:8px 0 0">Барлығы: ${S.students.length}</p></section>
      <section class="panel" id="traj">${s ? trajectory(s) : '<div class="empty">Траекториясын көру үшін тізімнен оқушыны таңдаңыз.</div>'}</section>
    </div>`;
    if (matchMedia('(max-width:1100px)').matches) $('#st-row').style.gridTemplateColumns = 'minmax(0,1fr)';
    $('#st-q').addEventListener('input', ev => { stQ = ev.target.value; const p = ev.target.selectionStart; students(); $('#st-q').focus(); $('#st-q').setSelectionRange(p, p); });
  }
  function trajectory(s) {
    const rs = S.parts.filter(p => p.student_id === s.id).map(p => ({ p, e: evt(p.event_id) })).filter(x => x.e).sort((a, b) => a.e.event_date.localeCompare(b.e.event_date));
    const wins = rs.filter(x => x.p.place).length;
    const subj = {}; rs.forEach(x => { if (x.p.place && x.e.subject) subj[x.e.subject] = (subj[x.e.subject] || 0) + 1; });
    const strong = Object.entries(subj).sort((a, b) => b[1] - a[1])[0];
    const top = rs.filter(x => x.p.place).map(x => SH.LEVELS.indexOf(x.e.level)).reduce((a, b) => Math.max(a, b), -1);
    return `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="monogram" style="width:64px;height:64px;font-size:1.3rem;border-radius:20px">${esc(s.full_name.split(' ').map(w => w[0]).join('').slice(0, 2))}</div>
      <div style="flex:1;min-width:160px"><label class="vh" for="s-name">Аты-жөні</label><input class="input" id="s-name" data-stu-f="full_name" value="${esc(s.full_name)}" style="font-weight:700">
      <div style="display:flex;gap:8px;margin-top:6px;align-items:center"><label for="s-cls" class="muted" style="font-size:.85rem">Сынып</label><input class="input sm" id="s-cls" data-stu-f="class_name" value="${esc(s.class_name || '')}" style="width:80px"><button class="icon-btn" data-del-stu="${s.id}" aria-label="Оқушыны жою" style="margin-left:auto">🗑</button></div></div></div>
      <div class="grid g3" style="gap:8px;margin:18px 0;text-align:center"><div><div class="num" style="font-size:1.8rem">${rs.length}</div><small class="muted">қатысу</small></div><div><div class="num" style="font-size:1.8rem">${wins}</div><small class="muted">жүлде</small></div><div><div class="num" style="font-size:1.3rem;line-height:1.6">${top >= 0 ? esc(SH.LEVELS[top]) : '—'}</div><small class="muted">ең жоғары деңгей</small></div></div>
      ${strong ? `<p style="margin:0 0 14px">Күшті бағыты: <b>${esc(strong[0])}</b>${top >= 0 && top < SH.LEVELS.length - 1 ? `. Ұсыныс: ${esc(SH.LEVELS[top + 1].toLowerCase())} деңгейге дайындау.` : ''}</p>` : ''}
      <ol class="timeline">${rs.map(({ p, e }) => `<li class="${p.place ? 'win' : ''}"><div class="y">${SH.fmtDate(e.event_date).full}${p.class_at_event ? ' · ' + esc(p.class_at_event) : ''}</div><b>${esc(e.title)}</b><div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><span class="pill ${SH.levelClass(e.level)}">${esc(e.level)}</span>${p.score != null ? `<span>${p.score} балл</span>` : ''} ${medal(p.place, p.award)}${p.mentor_name ? `<span class="muted" style="font-size:.85rem">Жетекші: ${esc(p.mentor_name)}</span>` : ''}</div></li>`).join('') || '<li>Әзірге қатысу жоқ.</li>'}</ol>`;
  }

  /* ---------- Мұғалімдер ---------- */
  function teachers() {
    V.innerHTML = head('Ұйымдастыру', 'Мұғалімдер') + `
    <form class="panel toolbar" id="t-form" style="margin-bottom:var(--s-6)"><label class="vh" for="t-name">Аты-жөні</label><input class="input" id="t-name" required minlength="2" maxlength="120" placeholder="Аты-жөні" style="flex:2;min-width:200px"><label class="vh" for="t-subj">Пәні</label><input class="input" id="t-subj" list="subj-list" placeholder="Пәні" style="flex:1;min-width:160px"><button class="btn btn-primary">Қосу</button></form>
    <div class="table-wrap"><table class="t"><thead><tr><th>Аты-жөні</th><th>Пәні</th><th>Оқушыларының жүлдесі</th><th></th></tr></thead><tbody>
    ${S.teachers.map(t => `<tr><td><input class="input sm" data-t="${t.id}" data-tf="full_name" value="${esc(t.full_name)}" aria-label="Аты-жөні" style="width:100%"></td><td><input class="input sm" list="subj-list" data-t="${t.id}" data-tf="subject" value="${esc(t.subject || '')}" aria-label="Пәні"></td>
      <td>${S.parts.filter(p => p.place && p.mentor_name && I.normName(p.mentor_name) === I.normName(t.full_name)).length}</td><td><button class="icon-btn" data-del-t="${t.id}" aria-label="Жою">🗑</button></td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">Мұғалім қосылмаған. Хаттама импортында жетекші бағаны болса, мұғалімдер өздігінен қосылады.</div></td></tr>'}
    </tbody></table></div>`;
    $('#t-form').addEventListener('submit', async ev => { ev.preventDefault(); if (await run(sb.from('teachers').insert({ full_name: $('#t-name').value.trim(), subject: $('#t-subj').value.trim() || null }), 'Мұғалім қосылды.')) { await loadAll(); teachers(); } });
  }

  /* ---------- Есептер ---------- */
  let repYear = '';
  function reportData() {
    return S.events.filter(e => e.type !== 'teacher' && (!repYear || SH.academicYear(e.event_date) === repYear)).map(e => {
      const rs = S.parts.filter(p => p.event_id === e.id);
      return [SH.fmtDate(e.event_date).full, e.title, e.level, e.subject || '', rs.length, rs.filter(p => p.place === 1).length, rs.filter(p => p.place === 2).length, rs.filter(p => p.place === 3).length, rs.filter(p => !p.place && p.award).length];
    });
  }
  const RH = ['Күні', 'Іс-шара', 'Деңгейі', 'Пән', 'Қатысушы', 'I орын', 'II орын', 'III орын', 'Басқа марапат'];
  function report() {
    const years = [...new Set(S.events.map(e => SH.academicYear(e.event_date)))].sort().reverse();
    if (repYear && !years.includes(repYear)) repYear = '';
    const rows = reportData(), tot = i => rows.reduce((a, r) => a + r[i], 0);
    V.innerHTML = head('Шешім және есеп', 'Ғылыми-әдістемелік жұмыс есебі', `<button class="btn btn-line" data-act="csv">Excel (CSV)</button><button class="btn btn-primary" data-act="print-report">Басып шығару / PDF</button>`) + `
    <div class="toolbar"><label for="rep-y" style="font-weight:700">Оқу жылы:</label><select class="input" id="rep-y" style="width:auto"><option value="">Барлығы</option>${years.map(y => `<option ${y === repYear ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
    <div class="grid g4" style="margin-bottom:var(--s-6)"><div class="kpi"><div class="l">Іс-шара</div><div class="v">${rows.length}</div></div><div class="kpi"><div class="l">Қатысу</div><div class="v">${tot(4)}</div></div><div class="kpi"><div class="l">I орын</div><div class="v">${tot(5)}</div></div><div class="kpi"><div class="l">II–III орын</div><div class="v">${tot(6) + tot(7)}</div></div></div>
    <div class="table-wrap" id="rep-table"><table class="t"><thead><tr>${RH.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td>${i === 1 ? '<b>' + esc(c) + '</b>' : esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${RH.length}"><div class="empty">Дерек жоқ.</div></td></tr>`}
      <tr class="total"><td></td><td><b>Барлығы</b></td><td></td><td></td>${[4, 5, 6, 7, 8].map(i => `<td><b>${tot(i)}</b></td>`).join('')}</tr></tbody></table></div>`;
    $('#rep-y').addEventListener('change', ev => { repYear = ev.target.value; report(); });
  }
  function csv() {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const text = '\ufeff' + [RH, ...reportData()].map(r => r.map(q).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = 'shamshyraq-esep' + (repYear ? '-' + repYear : '') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Хабарландыру ---------- */
  function notify() {
    V.innerHTML = head('Ұйымдастыру', 'Хабарландыру') + `
    <div class="grid two" style="align-items:start">
      <form class="panel" id="n-form"><h2>Порталда жариялау</h2>
        <div class="field"><label for="n-to">Кімге</label><input class="input" id="n-to" list="aud" value="Барлық оқушылар" maxlength="80"><datalist id="aud"><option value="Барлық оқушылар"><option value="Ата-аналар"><option value="Жетекші мұғалімдер"><option value="Мұғалімдер"></datalist></div>
        <div class="field" style="margin-top:12px"><label for="n-text">Мәтін</label><textarea class="input" id="n-text" rows="4" required minlength="3" maxlength="1000" placeholder="Мысалы: Мектепішілік химия олимпиадасы 20 желтоқсан, 14:00, 204-кабинет."></textarea></div>
        <button class="btn btn-primary" style="margin-top:16px">Жариялау</button></form>
      <section class="panel"><h2>Жарияланғандар</h2>${S.notices.map(n => `<div class="note-row"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="pill">${esc(n.audience)}</span><span><small class="muted">${new Date(n.created_at).toLocaleDateString('kk-KZ')}</small> <button class="icon-btn" data-del-n="${n.id}" aria-label="Жою">🗑</button></span></div><p style="margin:8px 0 0">${esc(n.body)}</p></div>`).join('') || '<div class="empty">Әзірге жоқ.</div>'}</section>
    </div>`;
    $('#n-form').addEventListener('submit', async ev => { ev.preventDefault(); if (await run(sb.from('notices').insert({ audience: $('#n-to').value.trim() || 'Барлығы', body: $('#n-text').value.trim() }), 'Хабарландыру порталда жарияланды.')) { await loadAll(); notify(); } });
  }

  /* ---------- Маршрут және оқиғалар ---------- */
  const views = { dash, events, results, regs, students, teachers, report, notify };
  let cur = 'dash';
  function route() { views[cur](); }
  function go(v, arg) {
    cur = views[v] ? v : 'dash';
    $$('.side nav button').forEach(b => b.setAttribute('aria-current', b.dataset.view === cur));
    views[cur](arg); history.replaceState(null, '', '#' + cur); V.focus({ preventScroll: true }); window.scrollTo(0, 0);
    $('#side').classList.remove('open'); $('#side-open').setAttribute('aria-expanded', false);
  }
  // Бөлімге ауысқанда деректерді жаңарту (порталдан жаңа өтінім түсуі мүмкін)
  $$('.side nav button').forEach(b => b.addEventListener('click', async () => {
    try { await loadAll(); } catch (e) { SH.toast(SH.errText(e), true); }
    go(b.dataset.view);
  }));
  const confirmDel = msg => window.confirm(msg);
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-go],[data-act],[data-res],[data-edit-ev],[data-del-ev],[data-cert],[data-del-pt],[data-approve],[data-reject],[data-stu],[data-del-stu],[data-del-t],[data-del-n]'); if (!t) return;
    const d = t.dataset;
    if (d.go) go(d.go);
    if (d.res) go('results', d.res);
    if (d.editEv) openEvent(d.editEv);
    if (d.delEv && confirmDel('Іс-шара мен оның барлық нәтижелері жойылсын ба?')) { if (await run(sb.from('events').delete().eq('id', d.delEv), 'Жойылды.')) { await loadAll(); route(); } }
    if (d.cert) { const p = S.parts.find(x => x.id === d.cert); showDoc('Диплом', certHTML(p)); }
    if (d.delPt && confirmDel('Қатысушы осы іс-шарадан алынсын ба?')) { if (await run(sb.from('participations').delete().eq('id', d.delPt), 'Алынды.')) { await loadAll(); results(curEv); } }
    if (d.approve) approve([d.approve]);
    if (d.reject) { if (await run(sb.from('registrations').update({ status: 'rejected' }).eq('id', d.reject))) { await loadAll(); regs(); } }
    if (d.stu) students(d.stu);
    if (d.delStu && confirmDel('Оқушы және оның барлық нәтижелері жойылсын ба?')) { if (await run(sb.from('students').delete().eq('id', d.delStu), 'Жойылды.')) { curStu = null; await loadAll(); students(); } }
    if (d.delT && confirmDel('Мұғалім тізімнен жойылсын ба?')) { if (await run(sb.from('teachers').delete().eq('id', d.delT), 'Жойылды.')) { await loadAll(); teachers(); } }
    if (d.delN && confirmDel('Хабарландыру жойылсын ба?')) { if (await run(sb.from('notices').delete().eq('id', d.delN), 'Жойылды.')) { await loadAll(); notify(); } }
    switch (d.act) {
      case 'new-ev': openEvent(); break;
      case 'import': openImport(); break;
      case 'add-pt': openAddPt(); break;
      case 'auto-place': autoPlace(); break;
      case 'protocol': protocol(); break;
      case 'certs': { const ws = S.parts.filter(p => p.event_id === curEv && (p.place || p.award)); showDoc(`Марапаттар (${ws.length})`, ws.map(certHTML).join('<div class="pb"></div>')); break; }
      case 'approve-all': approve(S.regs.filter(r => r.status === 'pending').map(r => r.id)); break;
      case 'csv': csv(); break;
      case 'print-report': showDoc('Есеп', `<div class="doc"><p style="text-align:center;font-weight:bold">№175 «Жаңа ғасыр» гимназиясы<br>Ғылыми-әдістемелік жұмыс есебі${repYear ? ', ' + repYear + ' оқу жылы' : ''}</p>${$('#rep-table').innerHTML}</div>`); break;
    }
  });
  document.addEventListener('keydown', ev => { const r = ev.target.closest('[data-stu]'); if (r && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); students(r.dataset.stu); } });
  document.addEventListener('change', async ev => {
    const el = ev.target;
    if (el.dataset.p && el.dataset.f) return savePartField(el);
    if (el.dataset.status) { if (await run(sb.from('events').update({ status: el.value }).eq('id', el.dataset.status), 'Күйі жаңартылды.')) evt(el.dataset.status).status = el.value; }
    if (el.dataset.t) { const v = el.value.trim() || null; if (el.dataset.tf === 'full_name' && !v) return; if (await run(sb.from('teachers').update({ [el.dataset.tf]: v }).eq('id', el.dataset.t), 'Сақталды.')) tea(el.dataset.t)[el.dataset.tf] = v; }
    if (el.dataset.stuF) { const s = stu(curStu); let v = el.value.trim().replace(/\s+/g, ' '); if (el.dataset.stuF === 'class_name') v = I.normClass(v); if (!v && el.dataset.stuF === 'full_name') return; const row = { [el.dataset.stuF]: v || null }; if (el.dataset.stuF === 'class_name') row.grade = I.gradeOf(v); if (await run(sb.from('students').update(row).eq('id', s.id), 'Сақталды.')) { Object.assign(s, row); } }
  });
  $('#doc-close').addEventListener('click', () => $('#doc-dlg').close());
  $('#doc-print').addEventListener('click', () => window.print());
  $('#side-open').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#side-open').setAttribute('aria-expanded', o); });

  async function start() {
    $('#login').hidden = true; $('#app').hidden = false;
    try { await loadAll(); } catch (e) { SH.toast('Деректер жүктелмеді: ' + SH.errText(e), true); }
    go(location.hash.slice(1) || 'dash');
  }
  if (await checkAdmin()) start(); else { $('#login').hidden = false; $('#l-email').focus(); }
})();
