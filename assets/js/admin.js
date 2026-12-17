// Басқару панелі
(function () {
  let D = SH.load();
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = SH.esc, V = $('#view');
  const stu = id => D.students.find(s => s.id === id);
  const tea = id => D.teachers.find(t => t.id === id);
  const evt = id => D.events.find(e => e.id === id);
  const roman = p => ['I', 'II', 'III'][p - 1];
  const medal = p => p ? `<span class="medal m${p}">${roman(p)}</span>` : '<span class="muted">—</span>';
  const head = (eyebrow, title, actions = '') => `<div class="main-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div><div style="display:flex;gap:10px;flex-wrap:wrap">${actions}</div></div>`;
  const persist = () => { SH.save(D); };

  /* ---------- Дашборд ---------- */
  function dash() {
    const part = new Set(D.regs.map(r => r.studentId)).size, win = D.regs.filter(r => r.place);
    const active = new Set(D.events.filter(e => e.mentor && D.regs.some(r => r.eventId === e.id)).map(e => e.mentor)).size;
    const upcoming = D.events.filter(e => e.status !== 'done').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    // Пән бойынша жүлде
    const bySub = {}; win.forEach(r => { const s = evt(r.eventId).subject; if (s) bySub[s] = (bySub[s] || 0) + 1; });
    const subs = Object.entries(bySub).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...subs.map(x => x[1]));
    // Жылу картасы: пән × сынып (орташа балл)
    const grades = [7, 8, 9, 10, 11], sset = [...new Set(D.events.filter(e => e.status === 'done' && e.subject).map(e => e.subject))];
    const cell = (s, g) => { const xs = D.regs.filter(r => r.score != null && evt(r.eventId).subject === s && stu(r.studentId).grade === g).map(r => r.score); return xs.length ? Math.round(xs.reduce((a, b) => a + b) / xs.length) : null; };
    const col = v => v == null ? 'background:#f1ede4;color:#a49c8c' : v >= 80 ? 'background:#0f766e;color:#fff' : v >= 70 ? 'background:#5fb3a4;color:#04302b' : v >= 60 ? 'background:#ffd98a;color:#4a2c00' : 'background:#f8a99a;color:#5a1408';
    const hist = D.history, hmx = Math.max(...hist.map(h => h.school));

    V.innerHTML = head('Басқару орталығы', 'Қайырлы күн, Шахноза Нодирқызы', `<button class="btn btn-primary" data-act="new-ev">+ Жаңа іс-шара</button><button class="btn btn-line" data-go="report">Есеп жасау</button>`) + `
    <div class="grid g4">
      <div class="kpi"><div class="l">Іс-шаралар</div><div class="v">${D.events.length}</div><div class="d">${D.events.filter(e => e.status === 'reg').length} — тіркелу ашық</div></div>
      <div class="kpi"><div class="l">Қатысушы оқушылар</div><div class="v">${part}</div><div class="d">${D.regs.length} қатысу</div></div>
      <div class="kpi"><div class="l">Жүлдегерлер</div><div class="v">${win.length}</div><div class="d">I орын — ${win.filter(r => r.place === 1).length}</div></div>
      <div class="kpi"><div class="l">Белсенді жетекшілер</div><div class="v">${active}<span style="font-size:1.1rem;color:var(--ink-3)">/${D.teachers.length}</span></div><div class="d">мұғалім</div></div>
    </div>
    <div class="grid" style="grid-template-columns:1.2fr .8fr;margin-top:var(--s-6)" id="dash-row">
      <section class="panel"><h2>Пәндер бойынша жүлделер <span class="pill">осы оқу жылы</span></h2>
        <div class="bars">${subs.map(([s, v]) => `<div class="bar"><span>${esc(s)}</span><div class="track"><div class="fill" style="width:${v / mx * 100}%"></div></div><b>${v}</b></div>`).join('') || '<div class="empty">Дерек жоқ</div>'}</div></section>
      <section class="panel"><h2>Жақын іс-шаралар <button class="btn btn-line btn-s" data-go="events">Барлығы</button></h2>
        ${upcoming.map(e => { const d = SH.fmtDate(e.date); return `<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)"><div class="ev-date" style="min-width:56px;padding:6px"><b style="font-size:1.2rem">${d.d}</b><span>${d.m}</span></div><div style="min-width:0"><b style="font-size:.92rem;display:block">${esc(e.title)}</b><span class="pill ${e.status}">${SH.STATUS[e.status]}</span> <span class="muted" style="font-size:.82rem">${D.regs.filter(r => r.eventId === e.id).length} тіркелген</span></div></div>`; }).join('')}</section>
    </div>
    <div class="grid" style="grid-template-columns:1.2fr .8fr;margin-top:var(--s-6)" id="dash-row2">
      <section class="panel"><h2>Күшті және әлсіз аймақтар <span class="pill">орташа балл: пән × сынып</span></h2>
        <div class="heat" style="grid-template-columns:110px repeat(${grades.length},1fr)">
          <span></span>${grades.map(g => `<span class="h">${g}-сынып</span>`).join('')}
          ${sset.map(s => `<span class="h" style="justify-content:start;place-items:center start">${esc(s)}</span>` + grades.map(g => { const v = cell(s, g); return `<span class="c" style="${col(v)}" title="${esc(s)}, ${g}-сынып">${v ?? '·'}</span>`; }).join('')).join('')}
        </div>
        <p class="muted" style="font-size:.82rem;margin:12px 0 0">Қызыл — қолдау қажет, жасыл — күшті аймақ. Басқару шешімі: әлсіз аймаққа қосымша дайындық тобы.</p></section>
      <section class="panel"><h2>Жүлделер динамикасы</h2>
        <svg viewBox="0 0 320 170" role="img" aria-label="Жылдар бойынша жүлделер саны" style="width:100%">
          ${hist.map((h, i) => { const x = 40 + i * 100, hh = h.school / hmx * 110; return `<rect x="${x}" y="${140 - hh}" width="44" height="${hh}" rx="8" fill="url(#gb)"/><text x="${x + 22}" y="${132 - hh}" text-anchor="middle" font-weight="800" font-family="Montserrat" font-size="15" fill="#10214a">${h.school}</text><text x="${x + 22}" y="160" text-anchor="middle" font-size="11" fill="#6b7590">${h.year}</text>`; }).join('')}
          <defs><linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc24d"/><stop offset="1" stop-color="#d9870b"/></linearGradient></defs>
        </svg>
        <p class="muted" style="font-size:.82rem;margin:4px 0 0">Барлық деңгейдегі жүлделер (демо үлгі).</p></section>
    </div>`;
    if (matchMedia('(max-width:1100px)').matches) { $('#dash-row').style.gridTemplateColumns = '1fr'; $('#dash-row2').style.gridTemplateColumns = '1fr'; }
  }

  /* ---------- Іс-шаралар ---------- */
  function events() {
    const rows = D.events.slice().sort((a, b) => b.date.localeCompare(a.date));
    V.innerHTML = head('Жоспарлау және ұйымдастыру', 'Іс-шаралар', `<button class="btn btn-primary" data-act="new-ev">+ Жаңа іс-шара</button>`) + `
    <div class="table-wrap"><table class="t"><thead><tr><th>Күні</th><th>Атауы</th><th>Түрі</th><th>Деңгей</th><th>Жетекші</th><th>Тіркелген</th><th>Күйі</th><th></th></tr></thead><tbody>
    ${rows.map(e => `<tr><td style="white-space:nowrap">${SH.fmtDate(e.date).full}</td><td><b>${esc(e.title)}</b><div class="muted" style="font-size:.82rem">${esc(e.subject || '')} · ${esc(e.grades)}</div></td><td>${SH.TYPES[e.type]}</td><td><span class="pill ${SH.levelClass(e.level)}">${e.level}</span></td><td>${e.mentor ? esc(tea(e.mentor).name) : '—'}</td><td>${D.regs.filter(r => r.eventId === e.id).length}</td>
      <td><select class="input" style="min-height:36px;padding:4px 10px;width:auto" data-status="${e.id}" aria-label="Күйі">${Object.entries(SH.STATUS).map(([k, v]) => `<option value="${k}" ${k === e.status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
      <td><button class="btn btn-line btn-s" data-scores="${e.id}">Балл</button></td></tr>`).join('')}
    </tbody></table></div>`;
  }
  function newEvent() {
    $('#e-type').innerHTML = Object.entries(SH.TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#e-level').innerHTML = SH.LEVELS.map(l => `<option>${l}</option>`).join('');
    $('#e-subj').innerHTML = SH.SUBJECTS.map(s => `<option>${s}</option>`).join('');
    $('#ev-form').reset(); $('#e-grades').value = '7–11';
    const d = new Date(); d.setDate(d.getDate() + 14); $('#e-date').value = d.toISOString().slice(0, 10);
    $('#ev-dlg').showModal();
  }
  $('#ev-dlg').addEventListener('close', () => {
    if ($('#ev-dlg').returnValue !== 'ok') return;
    const subject = $('#e-type').value === 'teacher' ? null : $('#e-subj').value;
    const e = { id: 'e' + Date.now().toString(36), title: $('#e-title').value.trim(), type: $('#e-type').value, level: $('#e-level').value, subject, grades: $('#e-grades').value, date: $('#e-date').value, status: $('#e-status').value, mentor: subject ? (D.teachers.find(t => t.subject === subject) || {}).id || null : null };
    D.events.push(e); persist(); go('events');
    SH.toast('Іс-шара жарияланды. Порталда және хабарландыруда пайда болды.');
    D.notices.unshift({ id: 'n' + Date.now(), to: e.type === 'teacher' ? 'Мұғалімдер' : e.grades + ' сынып оқушылары', text: `Жаңа іс-шара: «${e.title}», ${SH.fmtDate(e.date).full}. Тіркелу порталда ашық.`, date: new Date().toISOString().slice(0, 10) }); persist();
  });

  /* ---------- Балл және сертификат ---------- */
  let curEv = null;
  function scores(id) {
    const evs = D.events.filter(e => e.type !== 'teacher');
    curEv = id || curEv || (evs.find(e => e.status === 'run') || evs[0]).id;
    const e = evt(curEv), list = D.regs.filter(r => r.eventId === curEv);
    SH.rank(D, curEv);
    const sorted = list.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    V.innerHTML = head('Бақылау', 'Балл енгізу және сертификат', `<button class="btn btn-line" data-act="protocol">Хаттама</button><button class="btn btn-primary" data-act="certs">Барлық сертификат</button>`) + `
    <div class="toolbar"><label for="sc-ev" style="font-weight:700">Іс-шара:</label><select class="input" id="sc-ev" style="max-width:560px">${evs.map(x => `<option value="${x.id}" ${x.id === curEv ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select>
      <span class="pill ${e.status}">${SH.STATUS[e.status]}</span></div>
    <div class="grid" style="grid-template-columns:1fr 320px;align-items:start" id="sc-row">
      <div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>Оқушы</th><th>Сынып</th><th>Балл (0–100)</th><th>Орын</th><th></th></tr></thead><tbody>
      ${sorted.map(r => `<tr><td>${r.pos || '—'}</td><td><b>${esc(stu(r.studentId).name)}</b></td><td>${esc(stu(r.studentId).cls)}</td>
        <td><input class="input score" type="number" min="0" max="100" value="${r.score ?? ''}" data-score="${r.id}" aria-label="${esc(stu(r.studentId).name)} баллы"></td><td>${medal(r.place)}</td>
        <td>${r.place ? `<button class="btn btn-line btn-s" data-cert="${r.id}">Сертификат</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Тіркелген қатысушы жоқ.</div></td></tr>'}
      </tbody></table></div>
      <aside class="panel">
        <h2 style="margin-bottom:12px">Автоматты рейтинг</h2>
        <p class="muted" style="font-size:.9rem">Балл енгізілген сәтте рейтинг қайта есептеледі, нәтиже порталда жарияланады.</p>
        <ul class="checks" style="font-size:.9rem;margin-top:12px"><li>85+ балл — I орын</li><li>75+ балл — II орын</li><li>65+ балл — III орын</li></ul>
        <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
        <div style="display:flex;justify-content:space-between"><span class="muted">Қатысушы</span><b>${list.length}</b></div>
        <div style="display:flex;justify-content:space-between"><span class="muted">Жүлдегер</span><b>${list.filter(r => r.place).length}</b></div>
        <div style="display:flex;justify-content:space-between"><span class="muted">Орташа балл</span><b>${(() => { const xs = list.filter(r => r.score != null).map(r => r.score); return xs.length ? Math.round(xs.reduce((a, b) => a + b) / xs.length) : '—'; })()}</b></div>
      </aside>
    </div>`;
    if (matchMedia('(max-width:1100px)').matches) $('#sc-row').style.gridTemplateColumns = '1fr';
    $('#sc-ev').addEventListener('change', ev => scores(ev.target.value));
  }
  function certHTML(r) {
    const s = stu(r.studentId), e = evt(r.eventId), url = SH.baseURL() + 'portal.html#verify=' + r.code;
    return `<div class="cert"><div class="cert-in">
      <div style="display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:12px;align-items:center"><svg width="44" height="44" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#10214a"/><path d="M16 34l2-17h4l2 17z" fill="#fbf7ef"/><circle cx="20" cy="12" r="4.5" fill="#f5a524"/></svg><div style="font-family:var(--font-head);font-weight:800;line-height:1.2">№175 «Жаңа ғасыр» гимназиясы<br><span style="font-weight:600;font-size:.8em;color:var(--ink-3)">Алматы қаласы</span></div></div><span class="pill l4">ДЕМО ҮЛГІ</span></div>
      <div class="eyebrow" style="margin-top:4%">${e.level} деңгей · ${SH.TYPES[e.type]}</div>
      <h2>${roman(r.place)} ДӘРЕЖЕЛІ ДИПЛОМ</h2>
      <div style="font-size:1.05rem;color:var(--ink-2)">марапатталады</div>
      <div class="who">${esc(s.name)}</div>
      <div style="font-size:1.05rem;max-width:70%">${esc(s.cls)} сынып оқушысы, ${/^[«"]/.test(e.title)?'':'«'}${esc(e.title)}${/^[«"]/.test(e.title)?'':'»'} іс-шарасында ${r.score} балл жинағаны үшін</div>
      <div class="bottom">
        <div style="font-size:.9rem;color:var(--ink-2)">${SH.fmtDate(e.date).full}<br>Ғылыми ісі жөніндегі орынбасар ____________ Ш. Н. Эркинова<br><span style="font-size:.8rem;color:var(--ink-3)">Коды: ${r.code}</span></div>
        <div class="qr">${SH.qrSVG(url)}</div>
      </div></div></div>`;
  }
  function showDoc(title, html) { $('#doc-title').textContent = title; $('#print-area').innerHTML = html; $('#doc-dlg').showModal(); }
  function protocol() {
    const e = evt(curEv), list = SH.rank(D, curEv);
    showDoc('Хаттама', `<div style="background:#fff;padding:40px;max-width:860px;margin:auto;font-family:'Times New Roman',serif;font-size:15px;color:#000">
      <p style="text-align:center;font-weight:bold;margin:0">№175 «Жаңа ғасыр» гимназиясы</p>
      <p style="text-align:center;font-weight:bold">«${esc(e.title)}» қорытындысы бойынша ХАТТАМА</p>
      <p>Өткізілген күні: ${SH.fmtDate(e.date).full}. Деңгейі: ${e.level}. Сыныптар: ${esc(e.grades)}. Жетекші: ${e.mentor ? esc(tea(e.mentor).name) : '—'}.</p>
      <table style="width:100%;border-collapse:collapse" border="1" cellpadding="6"><tr><th>№</th><th>Оқушы</th><th>Сынып</th><th>Балл</th><th>Орын</th></tr>
      ${list.map(r => `<tr><td>${r.pos}</td><td>${esc(stu(r.studentId).name)}</td><td>${esc(stu(r.studentId).cls)}</td><td>${r.score}</td><td>${r.place ? roman(r.place) : '—'}</td></tr>`).join('')}</table>
      <p style="margin-top:30px">Қазылар алқасының төрағасы: ____________<br>Ғылыми ісі жөніндегі орынбасар: ____________ Ш. Н. Эркинова</p>
      <p style="font-size:12px;color:#777">Демо үлгі: «Шамшырақ» платформасы автоматты түрде жасады.</p></div>`);
  }

  /* ---------- Траектория ---------- */
  let curStu = null;
  function path(id) {
    const counts = {}; D.regs.forEach(r => counts[r.studentId] = (counts[r.studentId] || 0) + 1);
    const ss = D.students.filter(s => counts[s.id]).sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0));
    curStu = id || curStu || ss[0].id;
    const s = stu(curStu), rs = D.regs.filter(r => r.studentId === curStu).map(r => ({ r, e: evt(r.eventId) })).sort((a, b) => a.e.date.localeCompare(b.e.date));
    const wins = rs.filter(x => x.r.place).length, avg = (() => { const xs = rs.filter(x => x.r.score != null).map(x => x.r.score); return xs.length ? Math.round(xs.reduce((a, b) => a + b) / xs.length) : '—'; })();
    const subj = {}; rs.forEach(x => { if (x.e.subject) subj[x.e.subject] = (subj[x.e.subject] || 0) + 1; });
    const strong = Object.entries(subj).sort((a, b) => b[1] - a[1])[0];
    V.innerHTML = head('Талдау', 'Дарынды оқушының траекториясы') + `
    <div class="toolbar"><label for="p-stu" style="font-weight:700">Оқушы:</label><select class="input" id="p-stu" style="max-width:360px">${ss.map(x => `<option value="${x.id}" ${x.id === curStu ? 'selected' : ''}>${esc(x.name)} · ${esc(x.cls)}</option>`).join('')}</select></div>
    <div class="grid" style="grid-template-columns:320px 1fr;align-items:start" id="p-row">
      <aside class="panel" style="text-align:center">
        <div class="monogram" style="margin:0 auto 14px;width:84px;height:84px;font-size:1.6rem">${esc(s.name.split(' ').map(w => w[0]).join('').slice(0, 2))}</div>
        <h2 style="justify-content:center;margin-bottom:4px">${esc(s.name)}</h2><div class="muted">${esc(s.cls)} сынып</div>
        <div class="grid g3" style="gap:8px;margin-top:18px;text-align:center"><div><div class="num" style="font-size:1.8rem">${rs.length}</div><small class="muted">қатысу</small></div><div><div class="num" style="font-size:1.8rem">${wins}</div><small class="muted">жүлде</small></div><div><div class="num" style="font-size:1.8rem">${avg}</div><small class="muted">орт. балл</small></div></div>
        ${strong ? `<p style="margin:18px 0 0;font-size:.92rem">Күшті бағыты: <b>${esc(strong[0])}</b></p>` : ''}
        <p class="muted" style="font-size:.85rem;margin-top:10px">Ұсыныс: келесі деңгейдегі олимпиадаға дайындық тобына қосу.</p>
      </aside>
      <section class="panel"><h2>Жол картасы</h2><ol class="timeline">
        ${rs.map(({ r, e }) => `<li class="${r.place ? 'win' : ''}"><div class="y">${SH.fmtDate(e.date).full}</div><b>${esc(e.title)}</b><div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><span class="pill ${SH.levelClass(e.level)}">${e.level}</span>${r.score != null ? `<span>${r.score} балл</span>` : '<span class="pill run">Нәтиже күтілуде</span>'} ${r.place ? medal(r.place) : ''}</div></li>`).join('')}
      </ol></section>
    </div>`;
    if (matchMedia('(max-width:1100px)').matches) $('#p-row').style.gridTemplateColumns = '1fr';
    $('#p-stu').addEventListener('change', ev => path(ev.target.value));
  }

  /* ---------- Есептер ---------- */
  function reportRows() {
    return D.events.filter(e => e.type !== 'teacher').map(e => {
      const rs = D.regs.filter(r => r.eventId === e.id);
      return [SH.fmtDate(e.date).full, e.title, SH.TYPES[e.type], e.level, e.subject || '', rs.length, rs.filter(r => r.place === 1).length, rs.filter(r => r.place === 2).length, rs.filter(r => r.place === 3).length];
    });
  }
  const RH = ['Күні', 'Іс-шара', 'Түрі', 'Деңгейі', 'Пән', 'Қатысушы', 'I орын', 'II орын', 'III орын'];
  function report() {
    const rows = reportRows(), tot = i => rows.reduce((a, r) => a + r[i], 0);
    V.innerHTML = head('Шешім және есеп', 'Ғылыми-әдістемелік жұмыс есебі', `<button class="btn btn-line" data-act="csv">Excel (CSV) жүктеу</button><button class="btn btn-primary" data-act="print-report">Басып шығару / PDF</button>`) + `
    <div class="grid g4" style="margin-bottom:var(--s-6)">
      <div class="kpi"><div class="l">Іс-шара</div><div class="v">${rows.length}</div></div><div class="kpi"><div class="l">Қатысу</div><div class="v">${tot(5)}</div></div>
      <div class="kpi"><div class="l">I орын</div><div class="v">${tot(6)}</div></div><div class="kpi"><div class="l">II–III орын</div><div class="v">${tot(7) + tot(8)}</div></div></div>
    <div class="table-wrap"><table class="t"><thead><tr>${RH.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td>${i === 1 ? '<b>' + esc(c) + '</b>' : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted" style="font-size:.88rem;margin-top:12px">Есеп енгізілген деректерден автоматты жасалады: қолмен толтыру қажет емес.</p>`;
  }
  function csv() {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const text = '\ufeff' + [RH, ...reportRows()].map(r => r.map(q).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = 'shamshyraq-esep.csv'; a.click();
    SH.toast('Есеп жүктелді: shamshyraq-esep.csv');
  }

  /* ---------- Хабарландыру ---------- */
  function notify() {
    V.innerHTML = head('Ұйымдастыру', 'Хабарландыру') + `
    <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start" id="n-row">
      <form class="panel" id="n-form"><h2>Жаңа хабарландыру</h2>
        <div class="field"><label for="n-to">Кімге</label><select class="input" id="n-to"><option>Барлық оқушылар</option><option>7–11 сынып оқушылары</option><option>Ата-аналар</option><option>Жетекші мұғалімдер</option><option>Қазылар</option></select></div>
        <div class="field" style="margin-top:12px"><label for="n-text">Мәтін</label><textarea class="input" id="n-text" rows="4" required placeholder="Мысалы: Ертең 14:00-де мектепішілік олимпиада 204-кабинетте өтеді."></textarea></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;font-size:.9rem"><label><input type="checkbox" checked> Порталда</label><label><input type="checkbox" checked> Telegram</label><label><input type="checkbox"> Электрондық пошта</label></div>
        <button class="btn btn-primary" style="margin-top:16px">Жіберу</button></form>
      <section class="panel"><h2>Жіберілгендер</h2>${D.notices.map(n => `<div style="padding:12px 0;border-top:1px solid var(--line)"><div style="display:flex;justify-content:space-between;gap:8px"><span class="pill">${esc(n.to)}</span><small class="muted">${n.date}</small></div><p style="margin:8px 0 0">${esc(n.text)}</p></div>`).join('')}</section>
    </div>`;
    if (matchMedia('(max-width:1100px)').matches) $('#n-row').style.gridTemplateColumns = '1fr';
    $('#n-form').addEventListener('submit', ev => { ev.preventDefault(); D.notices.unshift({ id: 'n' + Date.now(), to: $('#n-to').value, text: $('#n-text').value.trim(), date: new Date().toISOString().slice(0, 10) }); persist(); notify(); SH.toast('Хабарландыру жіберілді (демо).'); });
  }

  /* ---------- Маршрут ---------- */
  const views = { dash, events, scores, path, report, notify };
  function go(v, arg) {
    if (!views[v]) v = 'dash';
    $$('.side nav button').forEach(b => b.setAttribute('aria-current', b.dataset.view === v));
    views[v](arg); history.replaceState(null, '', '#' + v); V.focus({ preventScroll: true }); window.scrollTo(0, 0);
    $('#side').classList.remove('open'); $('#side-open').setAttribute('aria-expanded', false);
  }
  $$('.side nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-go],[data-act],[data-scores],[data-cert]'); if (!t) return;
    if (t.dataset.go) go(t.dataset.go);
    if (t.dataset.scores) go('scores', t.dataset.scores);
    if (t.dataset.cert) showDoc('Сертификат', certHTML(D.regs.find(r => r.id === t.dataset.cert)));
    switch (t.dataset.act) {
      case 'new-ev': newEvent(); break;
      case 'protocol': protocol(); break;
      case 'certs': { const ws = D.regs.filter(r => r.eventId === curEv && r.place); ws.length ? showDoc(`Сертификаттар (${ws.length})`, ws.map(certHTML).join('<div style="height:24px;page-break-after:always"></div>')) : SH.toast('Бұл іс-шарада әзірге жүлдегер жоқ.'); break; }
      case 'csv': csv(); break;
      case 'print-report': showDoc('Есеп', `<div style="background:#fff;padding:32px">${V.querySelector('.table-wrap').innerHTML}</div>`); break;
    }
  });
  document.addEventListener('change', ev => {
    const s = ev.target.closest('[data-score]');
    if (s) { const r = D.regs.find(x => x.id === s.dataset.score); const v = s.value === '' ? null : Math.max(0, Math.min(100, Math.round(+s.value))); r.score = v; SH.rank(D, r.eventId); persist(); scores(r.eventId); SH.toast('Балл сақталды, рейтинг жаңартылды.'); }
    const st = ev.target.closest('[data-status]');
    if (st) { evt(st.dataset.status).status = st.value; persist(); SH.toast('Күйі жаңартылды.'); }
  });
  $('#doc-close').addEventListener('click', () => $('#doc-dlg').close());
  $('#doc-print').addEventListener('click', () => window.print());
  $('#side-open').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#side-open').setAttribute('aria-expanded', o); });
  $('#reset').addEventListener('click', () => { if (confirm('Демо деректер бастапқы күйге қайтарылсын ба?')) { D = SH.reset(); go('dash'); SH.toast('Демо деректер қалпына келтірілді.'); } });
  go(location.hash.slice(1) || 'dash');
})();
