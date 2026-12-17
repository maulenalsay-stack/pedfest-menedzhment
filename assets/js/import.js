/* Хаттама кестесін (Word/Excel-ден көшірілген мәтін) талдау.
   Тәуелсіз модуль: браузерде window.SHImport, Node-та module.exports. */
(function (root) {
  const ROLES = { name: 'Аты-жөні', class: 'Сынып', score: 'Балл', place: 'Орын / марапат', nomination: 'Бағыты', mentor: 'Жетекші', skip: 'Өткізу' };

    function normClass(v) {
    v = String(v || '').trim().replace(/сынып|класс|кл\.?/gi, '').replace(/[«»"'\-\s.]/g, '').toUpperCase();
    const m = v.match(/^(\d{1,2})([А-ЯӘҒҚҢӨҰҮҺІA-Z]?)$/);
    return m ? m[1] + m[2] : v.slice(0, 10);
  }
  const gradeOf = c => { const m = String(c || '').match(/^(\d{1,2})/); return m ? +m[1] : null; };
  function normScore(v) {
    const s = String(v || '').trim().replace(',', '.').replace(/балл.*/i, '').trim();
    return /^\d+(\.\d+)?$/.test(s) ? +s : null;
  }
  function normPlace(v) {
    const raw = String(v || '').trim(); if (!raw) return { place: null, award: null };
    const s = raw.toLowerCase();
    if (/гран/.test(s)) return { place: null, award: 'Гран-при' };
    // рим цифры тек жеке тұрса: «I», «ІІ орын», «III дәреже» (кирилл «І» де)
    let m = raw.match(/(^|[\s.,(])([IІ]{1,3})(?=$|[\s.,)-])/);
    if (m) return { place: m[2].length, award: null };
    m = s.match(/(^|\D)([123])(\D|$)/);
    if (m && s.length <= 14) return { place: +m[2], award: null };
    if (/бірінші|первое|1-?ое/.test(s)) return { place: 1, award: null };
    if (/екінші|второе/.test(s)) return { place: 2, award: null };
    if (/үшінші|третье/.test(s)) return { place: 3, award: null };
    if (/алғыс|мақтау|грамота|номинац|похвал|благодар/.test(s)) return { place: null, award: raw.slice(0, 80) };
    return { place: null, award: null }; // «қатысушы», «сертификат» т.б.
  }

  function splitRows(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\u00a0/g, ' ')).filter(l => l.trim());
    const hasTab = lines.some(l => l.includes('\t'));
    const rows = lines.map(l => (hasTab ? l.split('\t') : l.includes(';') ? l.split(';') : l.includes('|') ? l.split('|') : l.split(/\s{2,}/)).map(c => c.trim()));
    const w = Math.max(0, ...rows.map(r => r.length));
    return rows.map(r => { while (r.length < w) r.push(''); return r; });
  }
  const isHeader = r => r.some(c => /аты|жөні|фио|ф\.и\.о|сынып|класс|балл|орын|место|жетекші|руковод|нәтиже|оқушы|№/i.test(c)) && !r.some(c => /^\d+([.,]\d+)?$/.test(c) || /^\d{1,2}\s*[-«"]?\s*[А-ЯӘҒҚҢӨҰҮҺІA-Z]/.test(c));

  function guessRoles(rows) {
    const w = rows[0] ? rows[0].length : 0, roles = [];
    const frac = (i, f) => { const vs = rows.map(r => r[i]).filter(Boolean); return vs.length ? vs.filter(f).length / vs.length : 0; };
    for (let i = 0; i < w; i++) {
      const vs = rows.map(r => r[i]).filter(Boolean);
      if (!vs.length) { roles.push('skip'); continue; }
      const seq = vs.every((v, k) => +v.replace(/\.$/, '') === k + 1);
      if (seq) { roles.push('skip'); continue; }
      if (frac(i, v => /^\d{1,2}\s*[-«"]?\s*[А-ЯӘҒҚҢӨҰҮҺІA-Zа-яәғқңөұүһі]?\s*[»"]?(\s*сынып)?$/i.test(v.trim()) && gradeOf(v) <= 12) > .7) { roles.push('class'); continue; }
      if (frac(i, v => normPlace(v).place || normPlace(v).award || /қатыс|сертиф/i.test(v)) > .5 && frac(i, v => v.length < 25) > .8) { roles.push('place'); continue; }
      if (frac(i, v => normScore(v) != null) > .7) { roles.push('score'); continue; }
      roles.push('text');
    }
    // мәтін бағандарының біріншісі — аты-жөні, келесісі — жетекші
    let named = false;
    return roles.map(r => r !== 'text' ? r : !named ? (named = true, 'name') : 'mentor').map((r, i, a) =>
      // бірдей рөл екі рет болса, екіншісін өткізу
      a.indexOf(r) !== i && r !== 'skip' ? 'skip' : r);
  }

  function parse(text) {
    let rows = splitRows(text), header = null;
    if (rows.length && isHeader(rows[0])) header = rows.shift();
    const roles = guessRoles(rows);
    if (header) header.forEach((h, i) => {
      const s = h.toLowerCase();
      if (/жетекші|руковод|мұғалім|учитель/.test(s)) roles[i] = 'mentor';
      else if (/аты|фио|оқушы|ф\.и\.о|қатысушы/.test(s)) roles[i] = 'name';
      else if (/бағыт|номинац|секция|направлен|жанр/.test(s)) roles[i] = 'nomination';
      else if (/сынып|класс/.test(s)) roles[i] = 'class';
      else if (/балл/.test(s)) roles[i] = 'score';
      else if (/орын|место|нәтиже|марапат|дәреже/.test(s)) roles[i] = 'place';
      else if (/^№|^n$/.test(s)) roles[i] = 'skip';
    });
    return { rows, header, roles };
  }

  function toRecords(rows, roles) {
    const col = r => roles.indexOf(r);
    return rows.map(r => {
      const get = k => col(k) >= 0 ? r[col(k)] : '';
      const pl = normPlace(get('place'));
      const cls = normClass(get('class'));
      return { full_name: get('name').replace(/\s+/g, ' ').trim(), class_name: cls || null, grade: gradeOf(cls), score: normScore(get('score')), place: pl.place, award: pl.award, mentor_name: get('mentor').replace(/\s+/g, ' ').trim() || null, nomination: get('nomination').replace(/\s+/g, ' ').trim().slice(0, 80) || null };
    }).filter(x => x.full_name.length >= 2 && !/^\d+$/.test(x.full_name));
  }

  const normName = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\s-]/gu, '').replace(/\s+/g, ' ').trim();

  const api = { ROLES, parse, toRecords, normPlace, normClass, normScore, normName, gradeOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SHImport = api;
})(typeof window !== 'undefined' ? window : globalThis);
