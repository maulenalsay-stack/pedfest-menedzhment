/* «Шамшырақ» — демо дерекқор (браузердің localStorage-ында сақталады).
   Барлық есім мен сандар — ОЙДАН АЛЫНҒАН ДЕМО деректер, нақты нәтиже емес. */
(function () {
  const KEY = 'shamshyraq.v1';
  const SUBJECTS = ['Математика', 'Физика', 'Химия', 'Биология', 'Информатика', 'Қазақ тілі', 'Ағылшын тілі', 'Тарих', 'География'];
  const LEVELS = ['Мектепішілік', 'Аудандық', 'Қалалық', 'Республикалық'];
  const TYPES = { olympiad: 'Олимпиада', contest: 'Оқушылар байқауы', teacher: 'Мұғалімдер байқауы', project: 'Ғылыми жоба' };
  const STATUS = { reg: 'Тіркелу ашық', run: 'Өтуде', done: 'Аяқталды' };
  const MONTHS = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];

  // Детерминді кездейсоқ сандар (демо әр жолы бірдей болуы үшін)
  let seed = 175;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const pick = a => a[Math.floor(rnd() * a.length)];

  function seedData() {
    seed = 175;
    const first = ['Әлихан', 'Аружан', 'Нұрсұлтан', 'Айзере', 'Ерасыл', 'Томирис', 'Діана', 'Алдияр', 'Мадина', 'Інжу', 'Санжар', 'Ақбота', 'Бекзат', 'Жансая', 'Ислам', 'Камила', 'Нұрислам', 'Сезім', 'Темірлан', 'Әйгерім', 'Арсен', 'Медина', 'Райымбек', 'Дильназ', 'Ансар', 'Асылым', 'Ернұр', 'Аяулым', 'Мирас', 'Зере'];
    const last = ['Сейіт', 'Жұмабек', 'Омар', 'Нұрлан', 'Қасым', 'Ерлан', 'Бақыт', 'Сәкен', 'Мұрат', 'Арман'];
    const students = first.map((f, i) => {
      const g = 5 + (i % 7);
      return { id: 's' + (i + 1), name: f + ' ' + pick(last), grade: g, cls: g + pick(['А', 'Ә', 'Б']) };
    });
    const teachers = [
      ['t1', 'Ахметова Г.', 'Математика'], ['t2', 'Сәрсенов Б.', 'Физика'], ['t3', 'Ким Е.', 'Химия'], ['t4', 'Жақсылықова А.', 'Биология'],
      ['t5', 'Тұрғынбаев Д.', 'Информатика'], ['t6', 'Оспанова Р.', 'Қазақ тілі'], ['t7', 'Мұқанова Л.', 'Ағылшын тілі'], ['t8', 'Ибраев С.', 'Тарих'], ['t9', 'Есенова Н.', 'География']
    ].map(([id, name, subject]) => ({ id, name, subject }));
    const tBy = s => teachers.find(t => t.subject === s).id;

    const ev = (id, title, type, level, subject, grades, date, status) => ({ id, title, type, level, subject, grades, date, status, mentor: subject ? tBy(subject) : null });
    const events = [
      ev('e1', 'Мектепішілік пән олимпиадасы: математика', 'olympiad', 'Мектепішілік', 'Математика', '7–11', '2026-10-14', 'done'),
      ev('e2', 'Мектепішілік пән олимпиадасы: физика', 'olympiad', 'Мектепішілік', 'Физика', '7–11', '2026-10-15', 'done'),
      ev('e3', 'Мектепішілік пән олимпиадасы: биология', 'olympiad', 'Мектепішілік', 'Биология', '7–11', '2026-10-16', 'done'),
      ev('e4', 'Аудандық пән олимпиадасы: информатика', 'olympiad', 'Аудандық', 'Информатика', '9–11', '2026-11-20', 'done'),
      ev('e5', 'Аудандық пән олимпиадасы: химия', 'olympiad', 'Аудандық', 'Химия', '9–11', '2026-11-21', 'done'),
      ev('e6', '«Тіл — жан айнасы» шешендік өнер байқауы', 'contest', 'Мектепішілік', 'Қазақ тілі', '5–8', '2026-12-10', 'done'),
      ev('e7', 'Қалалық пән олимпиадасы: математика', 'olympiad', 'Қалалық', 'Математика', '9–11', '2027-01-16', 'reg'),
      ev('e8', '«Зерде» ғылыми жобалар байқауы — мектепішілік кезең', 'project', 'Мектепішілік', 'Биология', '3–7', '2026-12-24', 'run'),
      ev('e9', 'ҒЖК ғылыми жобалар конкурсы — мектепішілік іріктеу', 'project', 'Мектепішілік', 'Физика', '8–11', '2027-01-22', 'reg'),
      ev('e10', '«Үздік сабақ — 2027» мұғалімдер байқауы', 'teacher', 'Мектепішілік', null, 'Мұғалімдер', '2027-02-05', 'reg'),
      ev('e11', 'English Spelling Bee', 'contest', 'Мектепішілік', 'Ағылшын тілі', '5–7', '2027-02-12', 'reg'),
      ev('e12', 'Республикалық олимпиадаға дайындық: тарих', 'olympiad', 'Республикалық', 'Тарих', '10–11', '2027-03-18', 'reg')
    ];

    const regs = [];
    events.filter(e => e.status !== 'reg' && e.type !== 'teacher').forEach(e => {
      const pool = students.filter(s => s.grade >= parseInt(e.grades) - (e.type === 'project' ? 2 : 0)).slice();
      const n = Math.min(pool.length, e.level === 'Мектепішілік' ? 10 : 5);
      for (let i = 0; i < n; i++) {
        const s = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
        regs.push({ id: 'r' + regs.length, eventId: e.id, studentId: s.id, score: e.status === 'done' ? Math.round(42 + rnd() * 56) : null });
      }
    });
    // Ағымдағы жылдарды салыстыру үшін (демо)
    const history = [
      { year: '2023–2024', school: 41, district: 14, city: 5, rep: 1 },
      { year: '2024–2025', school: 47, district: 17, city: 6, rep: 1 },
      { year: '2025–2026', school: 52, district: 19, city: 8, rep: 2 }
    ];
    const notices = [
      { id: 'n1', to: '7–11 сынып оқушылары', text: 'Қалалық математика олимпиадасына тіркелу 10 қаңтарға дейін ашық.', date: '2026-12-16' },
      { id: 'n2', to: 'Жетекші мұғалімдер', text: '«Зерде» жобаларының постерлерін 22 желтоқсанға дейін тапсыру қажет.', date: '2026-12-15' }
    ];
    const data = { students, teachers, events, regs, history, notices, created: Date.now() };
    rankAll(data);
    return data;
  }

  // Балл бойынша орын беру: 1-орын ≥ 85, 2-орын ≥ 75, 3-орын ≥ 65 (ереже әкімші бетінде өзгертіледі)
  function rank(data, eventId) {
    const list = data.regs.filter(r => r.eventId === eventId && r.score != null).sort((a, b) => b.score - a.score);
    list.forEach((r, i) => {
      r.pos = i + 1;
      r.place = r.score >= 85 ? 1 : r.score >= 75 ? 2 : r.score >= 65 ? 3 : null;
      r.code = r.code || ('SH-' + eventId.toUpperCase() + '-' + r.studentId.toUpperCase() + '-' + (1000 + (r.score * 37 + parseInt(r.studentId.slice(1)) * 11) % 9000));
    });
    return list;
  }
  function rankAll(data) { data.events.forEach(e => rank(data, e.id)); }

  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.events) return d; } catch (e) {}
    const d = seedData(); save(d); return d;
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function reset() { localStorage.removeItem(KEY); return load(); }

  const fmtDate = iso => { const d = new Date(iso + 'T00:00:00'); return { d: d.getDate(), m: MONTHS[d.getMonth()], y: d.getFullYear(), full: d.getDate() + ' ' + MONTHS[d.getMonth()] + '. ' + d.getFullYear() }; };
  const levelClass = l => 'l' + (LEVELS.indexOf(l) + 1);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function qrSVG(text, cell = 4) {
    if (typeof qrcode === 'undefined') return '';
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true });
  }
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2800);
  }
  const baseURL = () => location.href.replace(/[^/]*([?#].*)?$/, '');

  window.SH = { load, save, reset, rank, rankAll, SUBJECTS, LEVELS, TYPES, STATUS, fmtDate, levelClass, esc, qrSVG, toast, baseURL };
})();
