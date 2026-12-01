'use strict';
/* =========================================================
   logic.js: the "thinking" part of StudyFlow
   1. Auto timetable (Earliest-Deadline-First scheduling, priority as tie-breaker)
   2. Flashcards (Leitner spaced repetition)
   3. Paste-notes-to-cards parser (rule-based, works offline)
   4. Study Method Coach (rule-based recommender)
   5. XP and levels (for Scampi)
   6. Daily motivational quotes & custom reminders
   ========================================================= */

/* ---------- 1. AUTO TIMETABLE ---------- */
const MIN_BLOCK = 25; // never schedule a study block shorter than 25 minutes
function generatePlan(now = new Date()) {
  const st = S.settings, ws = toMin(st.dayStart), we = toMin(st.dayEnd), tdy = ymd(now), lastDay = ymd(addDays(now, 6));
  // Work still to do. Overdue tasks are treated as due today, so they come first.
  const pool = S.tasks.filter(t => !t.done).map(t => ({
    id: t.id, dl: t.deadline < tdy ? tdy : t.deadline, pr: PRIO[t.priority] ?? 1, need: remainingMin(t), overdue: t.deadline < tdy
  }));
  const blocks = [];
  for (let d = 0; d < 7; d++) {
    const date = addDays(now, d), ds = ymd(date), wd = weekday(date);
    // Busy times: classes (plus a short buffer after each), and on day 0 the time that has already passed.
    const busy = S.classes.filter(c => +c.day === wd).map(c => [toMin(c.start), toMin(c.end) + st.brk]);
    if (d === 0) busy.push([0, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5]);
    busy.sort((a, b) => a[0] - b[0]);
    // Free gaps inside the study window
    const gaps = []; let cur = ws;
    for (const [s, e] of busy) { if (s > cur) gaps.push([cur, Math.min(s, we)]); cur = Math.max(cur, e); if (cur >= we) break; }
    if (cur < we) gaps.push([cur, we]);
    // Fill the gaps, most urgent deadline first, without going over the daily limit
    // Study you've already done today counts toward the daily limit.
    let used = d === 0 ? Math.round(sum(S.sessions.filter(s => s.date === ds), 'minutes')) : 0; const capMin = st.maxDaily * 60;
    for (const [gs, ge] of gaps) {
      let t = gs;
      while (ge - t >= MIN_BLOCK && capMin - used >= MIN_BLOCK) {
        const cands = pool.filter(p => p.need > 0 && p.dl >= ds);
        if (!cands.length) break;
        cands.sort((a, b) => a.dl.localeCompare(b.dl) || a.pr - b.pr || b.need - a.need);   // deadline, then priority, then biggest job
        let pick = cands[0];
        const last = blocks[blocks.length - 1]; // variety: avoid the same task twice in a row if another is equally urgent
        if (last && last.date === ds && last.taskId === pick.id && cands[1] && cands[1].dl === pick.dl && cands[1].pr === pick.pr) pick = cands[1];
        const len = Math.min(st.block, ge - t, capMin - used, Math.max(pick.need, 15));   // a nearly-finished task gets a short block (15 min at least), not a padded 25
        blocks.push({ date: ds, start: t, end: t + len, taskId: pick.id });
        pick.need -= len; used += len; t += len + st.brk;
      }
    }
  }
  const warnings = [];
  pool.forEach(p => {
    const t = taskById(p.id);
    if (p.overdue) warnings.push(`“${t.title}” is overdue, so it was scheduled first.`);
    if (remainingMin(t) === 0) warnings.push(`“${t.title}” has used up its estimated ${fmtMin(t.hours * 60)}. Mark it done, or raise its estimate if you need more time.`);
    else if (p.need > 0 && p.dl <= lastDay) warnings.push(`“${t.title}” still needs ${fmtMin(p.need)} that doesn’t fit before its deadline. Raise your max study hours per day or widen your study window.`);
  });
  S.plan = { from: tdy, blocks, warnings };
}
function nextBlock() {
  const nm = nowMin();
  return (S.plan?.blocks || []).find(b => b.date === today() && b.end > nm && taskById(b.taskId));
}

/* ---------- 2. FLASHCARDS (Leitner system) ---------- */
const INTERVALS = [1, 3, 7, 14, 30]; // days until the next review after a correct answer from box 1..5
function gradeCard(card, ok) {
  if (ok) { const iv = INTERVALS[card.box - 1]; card.box = Math.min(5, card.box + 1); card.due = ymd(addDays(new Date(), iv)); }
  else { card.box = 1; card.due = today(); }
  S.reviews[today()] = (S.reviews[today()] || 0) + 1;
  save();
}
const dueCards = sid => S.cards.filter(c => c.due <= today() && (!sid || c.subjectId === sid));

/* ---------- 3. PASTE NOTES → CARDS ---------- */
const SEPS = ['\t', ' :: ', ' — ', ' – ', ' - ', ' = ', ' -> ', ' => '];
function parseNotes(text) {
  const out = [];
  const lines = text.split(/\r?\n/).map(l => l.replace(/^\s*(?:[-*•▪◦]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    const q = L.match(/^(?:q|question)\s*[:.]\s*(.+)$/i);                       // Q: ... / A: ...
    if (q) {
      const a = lines[i + 1] && lines[i + 1].match(/^(?:a|ans|answer)\s*[:.]\s*(.+)$/i);
      if (a) { out.push({ front: q[1], back: a[1], how: 'Q/A pair' }); i++; continue; }
    }
    let hit = false;
    for (const sp of SEPS) {                                                     // term - definition
      const k = L.indexOf(sp);
      if (k > 0 && k < L.length - sp.length) { out.push({ front: L.slice(0, k).trim(), back: L.slice(k + sp.length).trim(), how: 'term / definition' }); hit = true; break; }
    }
    if (hit) continue;
    const c = L.match(/^([^:]{1,80}):(?!\d|\/\/)\s*(.+)$/);                              // term: definition (not times like 8:30)
    if (c && !/^(https?|note|tip|remember|reminder|todo|example|e\.?g|warning|important|hint|ps)$/i.test(c[1].trim())) { out.push({ front: c[1].trim(), back: c[2].trim(), how: 'term / definition' }); continue; }
    for (const s0 of (L.match(/[^.!?]+[.!?]?/g) || [L])) {                        // "X is Y." sentences
      const s = s0.trim();
      const m = s.match(/^(.{2,60}?)\s+(is called|are called|refers to|means|is|are|was|were)\s+(.{3,})$/i);
      if (!m) continue;
      if (/^(this|that|these|those|it|i|we|you|they|he|she|there|here|which|what|who|so|but|and)\b/i.test(m[1]) || m[1].trim().split(/\s+/).length > 6) continue;   // "This is…", "I think it is…" are not terms
      const term = m[1].replace(/^(The|A|An)\s/, w => w.toLowerCase()), v = m[2].toLowerCase(), plural = /^(are|were|are called)$/.test(v);
      let front;
      if (v.includes('called')) front = `What ${plural ? 'are' : 'is'} ${term} called?`;
      else if (v === 'refers to') front = `What does ${term} refer to?`;
      else if (v === 'means') front = `What does ${term} mean?`;
      else front = `What ${plural ? 'are' : (v === 'was' ? 'was' : 'is')} ${term}?`;
      out.push({ front, back: cap(m[3].replace(/[.!?]$/, '')), how: 'sentence' });
    }
  }
  return out.filter(c => c.front && c.back);
}

/* ---------- 4. STUDY METHOD COACH ---------- */
const METHODS = {
  spaced:   { icon: 'refresh', tone: '',       name: 'Spaced repetition', what: 'Review at growing intervals (1, 3, 7, 14, 30 days), right before you would forget.', why: 'Each review strengthens long-term memory. It works better than cramming.' },
  recall:   { icon: 'sparkle', tone: 'copper', name: 'Active recall', what: 'Test yourself instead of re-reading: hide the answer and try to retrieve it.', why: 'Pulling information out of memory builds it more than reading it again.' },
  pomodoro: { icon: 'timer',   tone: 'blue',   name: 'Pomodoro', what: 'Focus in timed blocks with short breaks, and take a long break every 4 rounds.', why: 'It makes starting easier and keeps fatigue down.' },
  feynman:  { icon: 'chat',    tone: 'green',  name: 'Feynman technique', what: 'Explain the topic in plain words as if teaching a classmate.', why: 'The parts you can’t explain show you exactly what to re-learn.' },
  practice: { icon: 'target',  tone: 'copper', name: 'Practice + interleaving', what: 'Solve problems from mixed topics instead of one type at a time.', why: 'It trains you to choose the right method, like in a real exam.' }
};
function recommend(type, days, focus, work = 0) {
  const r = { methods: [], pomo: { focus: 25, short: 5 }, tools: [], reasons: {} };
  const crunch = days !== null && days <= 2, soon = days !== null && days > 2 && days <= 7;
  const capacity = days === null ? Infinity : Math.max(1, days) * (S.settings.maxDaily || 4) * 60;
  const heavy = work > capacity;                    // more work left than your daily limit allows before the deadline
  // 1) Which methods: depends on the subject type and how much time is left
  if (type === 'memorization') r.methods = crunch ? ['recall', 'pomodoro'] : ['spaced', 'recall', 'pomodoro'];
  else if (type === 'problem') r.methods = crunch || soon ? ['practice', 'recall', 'pomodoro'] : ['practice', 'feynman', 'pomodoro'];
  else r.methods = crunch ? ['recall', 'pomodoro'] : soon ? ['feynman', 'recall', 'pomodoro'] : ['feynman', 'spaced', 'recall'];
  if (type === 'memorization') r.tools = ['cards', 'paste']; else if (type !== 'problem') r.tools = ['paste', 'cards'];
  // 2) Block lengths
  if (type === 'problem') r.pomo = { focus: 50, short: 10 };
  if (focus === 'short') r.pomo = { focus: 15, short: 5 };
  else if (focus === 'long' && type !== 'problem') r.pomo = { focus: 45, short: 10 };
  if (heavy && focus !== 'short') r.pomo = { focus: Math.max(r.pomo.focus, 50), short: 10 };
  // 3) Why each one is recommended, using the numbers
  const left = work ? ` About ${fmtMin(work)} of work is left.` : '';
  const when = days === null ? 'with no deadline set' : days < 0 ? `with the deadline ${plural(-days, 'day')} overdue` : days === 0 ? 'with the deadline today' : `with ${plural(days, 'day')} left`;
  r.reasons = {
    spaced: days !== null && days < 3 ? 'Too little time for long gaps, so only the 1-day box helps.'
      : `${days === null ? 'No deadline yet, so' : `${plural(days, 'day')} is enough for`} the 1-3-7-day gaps to lock cards into long-term memory.`,
    recall: crunch ? `${when[0].toUpperCase() + when.slice(1)}, testing yourself finds the gaps faster than re-reading.` + left
      : 'Retrieving answers from memory builds recall far more than re-reading the same notes.',
    pomodoro: heavy ? `${left.trim()} That is more than your daily limit allows before the deadline, so keep ${r.pomo.focus}-minute blocks tight.`
      : `Timed blocks keep you starting and rested ${when}.`,
    feynman: 'Explaining it in plain words shows which parts you do not really understand yet.',
    practice: crunch ? `${when[0].toUpperCase() + when.slice(1)}, do timed mixed problems like the exam, not one type at a time.`
      : 'Mixing problem types trains you to pick the right method, as in the real exam.'
  };
  if (days === null) r.tip = 'No deadline yet for this subject. Add a task with a deadline to get a sharper plan.';
  else if (days < 0) r.tip = `This is ${plural(-days, 'day')} overdue. Pick the smallest piece you can finish today and do one focus block on it now. ${type === 'problem' ? 'Solve the easiest problems first to get moving' : 'Start with active recall on what you already know'}.`;
  else if (heavy) r.tip = `${days <= 0 ? 'Deadline is today' : plural(days, 'day') + ' left'} but about ${fmtMin(work)} of work remains, more than ${fmtMin(capacity)} of study capacity. Start with the highest-value topics and raise your max study hours per day.`;
  else if (days <= 2) r.tip = `Deadline ${days <= 0 ? 'is today' : 'in ' + plural(days, 'day')}: don’t re-read everything. ${type === 'problem' ? 'Redo the problems you got wrong, under time' : 'Do active recall on what you miss most (Box 1–2 cards)'}, and get enough sleep.`;
  else if (days <= 7) r.tip = `${days} days left: study a little every day. ${type === 'problem' ? 'Solve a few mixed problems daily' : 'Clear your due flashcards daily'} and do at least one focus block for this subject.`;
  else r.tip = `${days} days left: you have time, so spread it out. ${type === 'problem' ? 'Mix problem types and revisit old ones every few days' : 'Open your cards daily and let spaced repetition do the heavy lifting'}.`;
  return r;
}

/* ---------- 5. XP AND LEVELS ---------- */
const LEVEL_NAMES = ['Plankton', 'Shrimplet', 'Shrimp', 'Jazz Shrimp', 'Bandleader', 'Legend'];
/* A finished task is worth 20 XP, but only if it existed for 10+ minutes, so creating and instantly ticking tasks can't farm XP.
   Older tasks with no timestamps count as before. */
const taskXp = t => t.done && (!t.doneAt || !t.created || t.doneAt - t.created >= 600000) ? 20 : 0;
const xpTotal = () => Math.round(sum(S.sessions, 'minutes')) + Object.values(S.reviews).reduce((a, b) => a + b, 0) * 2 + sum(S.tasks.map(t => ({ x: taskXp(t) })), 'x') + (S.xpBank || 0);   // xpBank keeps XP from completed tasks you cleared or deleted
const xpFor = L => 50 * L * (L - 1);              // XP needed for level L: 0, 100, 300, 600, 1000…
const levelFor = xp => { let L = 1; while (xp >= xpFor(L + 1)) L++; return L; };
const levelName = L => LEVEL_NAMES[Math.min(L, LEVEL_NAMES.length) - 1];
function calcStreak() {
  const active = ds => S.sessions.some(s => s.date === ds) || (S.reviews[ds] || 0) > 0;
  let d = new Date(), n = 0;
  if (!active(ymd(d))) d = addDays(d, -1);
  while (active(ymd(d))) { n++; d = addDays(d, -1); }
  return n;
}
const activeToday = () => S.sessions.some(s => s.date === today()) || (S.reviews[today()] || 0) > 0;
const overdueTasks = () => S.tasks.filter(t => !t.done && t.deadline < today());

/* ---------- 6. DAILY MOTIVATIONAL QUOTES ---------- */
const STUDY_QUOTES = [
  { text: 'Small focus blocks beat last-minute all-nighters every single time.', author: 'StudyFlow Note' },
  { text: 'You do not have to finish the whole syllabus tonight—just finish the next honest block.', author: 'Scampi' },
  { text: 'Understanding one concept deeply saves three hours of re-reading later.', author: 'Study Coach' },
  { text: 'Consistency on ordinary days is what makes exam week calm.', author: 'StudyFlow Note' },
  { text: 'Start messy, get a rough draft or first solve down, then refine.', author: 'Study Coach' },
  { text: 'A real break with water and a stretch resets your brain; scrolling just drains it.', author: 'Scampi' },
  { text: 'Active recall feels harder in the moment because your brain is actually building the path.', author: 'StudyFlow Note' },
  { text: 'One solved problem at a time—momentum comes after you begin, not before.', author: 'Scampi' }
];

const quotePoolSize = () => STUDY_QUOTES.length + (Array.isArray(S?.quotes) ? S.quotes.length : 0);
function quoteSeed() {
  const parts = today().split('-').map(Number);
  return (parts[0] || 2026) * 372 + (parts[1] || 1) * 31 + (parts[2] || 1);
}
function dailyQuoteIndex(offset = 0) {
  const poolSize = quotePoolSize();
  if (!poolSize) return 0;
  return (((quoteSeed() + offset) % poolSize) + poolSize) % poolSize;
}
/* The offset that makes pool item `i` the one on screen today */
const quoteOffsetFor = i => { const n = quotePoolSize(); return (((i - quoteSeed()) % n) + n) % n; };

function currentQuote(offset = 0) {
  const custom = Array.isArray(S?.quotes) ? S.quotes : [];
  const pool = [...STUDY_QUOTES, ...custom];
  if (!pool.length) return { text: 'One focused block at a time.', author: 'Scampi' };
  return pool[dailyQuoteIndex(offset)];
}