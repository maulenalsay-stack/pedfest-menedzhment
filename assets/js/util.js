/* «Шамшырақ» — ортақ құралдар және Supabase байланысы */
(function () {
  const TYPES = { olympiad: 'Олимпиада', contest: 'Оқушылар байқауы', teacher: 'Мұғалімдер байқауы', project: 'Ғылыми жоба' };
  const LEVELS = ['Мектепішілік', 'Аудандық', 'Қалалық', 'Облыстық', 'Республикалық', 'Халықаралық'];
  const STATUS = { reg: 'Тіркелу ашық', run: 'Өтуде', done: 'Аяқталды' };
  const SUBJECTS = ['Математика', 'Физика', 'Химия', 'Биология', 'Информатика', 'География', 'Тарих', 'Қазақ тілі', 'Қазақ әдебиеті', 'Орыс тілі', 'Ағылшын тілі', 'Құқық', 'Экономика', 'Бастауыш сынып', 'Басқа'];
  const MONTHS = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел'];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = iso => {
    if (!iso) return { d: '', m: '', y: '', full: '' };
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return { d, m: MONTHS[m - 1], y, full: d + ' ' + MONTHS[m - 1] + '. ' + y };
  };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const academicYear = iso => { const [y, m] = iso.split('-').map(Number); return m >= 9 ? y + '–' + (y + 1) : (y - 1) + '–' + y; };
  const levelClass = l => ({ 'Мектепішілік': 'l1', 'Аудандық': 'l2', 'Қалалық': 'l3', 'Облыстық': 'l3', 'Республикалық': 'l4', 'Халықаралық': 'l4' }[l] || 'l1');
  const roman = p => ['I', 'II', 'III'][p - 1] || '';
  const placeLabel = (place, award) => place ? roman(place) + ' орын' : (award || '');

  function qrSVG(text) {
    if (typeof qrcode === 'undefined') return '';
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  function toast(msg, bad) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), bad ? 5000 : 2800);
  }
  const baseURL = () => location.href.replace(/[^/]*([?#].*)?$/, '');

  // Supabase клиенті (config.js файлындағы баптаулар)
  let client = null;
  function db() {
    if (client) return client;
    const c = window.SHAMSHYRAQ_CONFIG || {};
    if (!c.url || !c.anonKey || /YOUR_|xxxx/.test(c.url + c.anonKey) || typeof supabase === 'undefined') return null;
    client = supabase.createClient(c.url, c.anonKey, { auth: { persistSession: true, storageKey: 'shamshyraq-auth' } });
    return client;
  }
  // Қатені түсінікті қазақша мәтінге айналдыру
  function errText(e) {
    const m = (e && (e.message || e.error_description || e)) + '';
    if (/Invalid login/i.test(m)) return 'Email немесе құпия сөз қате.';
    if (/row-level security|permission denied/i.test(m)) return 'Бұл әрекетке рұқсат жоқ.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Интернет байланысын тексеріңіз.';
    if (/duplicate key/i.test(m)) return 'Мұндай жазба бұрыннан бар.';
    if (/should be different/i.test(m)) return 'Жаңа құпия сөз ескісінен өзгеше болуы керек.';
    if (/at least|weak|Password should/i.test(m)) return 'Құпия сөз тым қысқа немесе әлсіз.';
    return m;
  }
  // 1000 жолдан көп болса да бәрін алу
  async function fetchAll(q) {
    const out = []; let from = 0;
    for (;;) {
      const { data, error } = await q().range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) return out; from += 1000;
    }
  }
  function notConfigured(el) {
    el.innerHTML = `<div class="empty" style="max-width:640px;margin:40px auto;text-align:left"><h2 style="font-size:1.3rem">Дерекқор әлі қосылмаған</h2>
      <p>Платформа жұмыс істеуі үшін <code>assets/js/config.js</code> файлына Supabase жобасының мекенжайы мен ашық (anon/publishable) кілтін енгізу керек. Нұсқаулық — README.md файлында.</p></div>`;
  }

  window.SH = { TYPES, LEVELS, STATUS, SUBJECTS, esc, fmtDate, today, academicYear, levelClass, roman, placeLabel, qrSVG, toast, baseURL, db, errText, fetchAll, notConfigured };
})();
