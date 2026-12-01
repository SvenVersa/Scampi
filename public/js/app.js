'use strict';
/* =========================================================
   app.js: rendering, user actions, sample data and start-up
   Events use delegation: one listener per event type reads the data-action /
   data-form / data-change attribute on the clicked element.
   ========================================================= */
const VIEWS = { dashboard: vDashboard, tasks: vTasks, timetable: vTimetable, grades: vGrades, focus: vFocus, cards: vCards, methods: vMethods, arcade: vArcade, settings: vSettings };
function render() {
  checkLevel();
  renderNav();
  renderTopbar();
  $('#view').innerHTML = VIEWS[UI.tab]();
  renderBuddy();
  tick();
}
function commit(regen) { if (regen) generatePlan(); save(); render(); }
function go(tab) { UI.tab = tab; try { sessionStorage.setItem('studyflow.tab', tab); } catch (e) {} UI.editTask = UI.editSubject = UI.editCard = UI.editGrade = UI.editClass = '';
  if (UI.review && !UI.review.queue.length) UI.review = null; /* a finished review summary doesn't hang around */ render(); window.scrollTo(0, 0); }
/* Toasts: hidden during Do Not Disturb unless important (errors, confirmations of what you just did). */
function toast(msg, opts = {}) {
  if (isDND() && !opts.important && !opts.undo) return;
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${opts.undo ? `<button data-action="undo">${ic('undo', 13, 2.4)} Undo</button>` : ''}`;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), opts.undo ? 6000 : 2800);
}
function applyAppearance() {
  const st = S.settings;
  document.documentElement.dataset.theme = resolvedTheme();
  document.documentElement.classList.toggle('large', st.fontSize === 'large');
  document.documentElement.classList.toggle('reduce-motion', !!st.reduceMotion);
}
/* Classes sharing a name, time and subject are one entry that repeats on several days */
const classGroupOf = id => { const c = S.classes.find(x => x.id === id); return c ? S.classes.filter(x => x.label === c.label && x.start === c.start && x.end === c.end && x.subjectId === c.subjectId) : []; };
const classClash = (days, start, end, ignore) => days.filter(day => S.classes.some(c => !ignore.has(c.id) && +c.day === day && toMin(start) < toMin(c.end) && toMin(end) > toMin(c.start)));
/* Focus minutes already done in the current round are logged (1 min or more) before the timer is reset, skipped or switched, so no work is lost. */
function bankFocus(quiet) {
  if (P.mode !== 'focus') return;
  if (P.running) P.left = Math.ceil((P.endAt - Date.now()) / 1000);
  const sec = P.total - P.left;
  if (sec >= 60) { logFocus(sec); if (!quiet) toast(`Logged ${fmtMin(sec / 60)} of focus`); }
}
const err = msg => toast(msg, { important: true });
const settingsChange = fn => el => { fn(el); save(); render(); };

const newTask = (title, subjectId, deadline, hours, priority = 'med') => ({ id: uid(), title: title.trim(), subjectId, deadline, hours, done: false, priority, notes: '', steps: [], created: Date.now() });

/* ---------- Click actions ---------- */
const A = {
  tab: (el, e) => { e.preventDefault(); UI.review = null; go(el.dataset.tab); },
  jump: (el, e) => { e.preventDefault(); const t = document.getElementById(el.dataset.id); if (t) t.scrollIntoView({ behavior: 'smooth' }); },
  taskFilter: el => { UI.taskFilter = el.dataset.k; render(); },
  editTask: el => { UI.editTask = el.dataset.id; render(); },
  editSubject: el => { UI.editSubject = el.dataset.id; render(); },
  editCard: el => { UI.editCard = el.dataset.id; render(); },
  editGrade: el => { UI.editGrade = el.dataset.id; render(); },
  cancelEdit: () => { UI.editTask = UI.editSubject = UI.editCard = UI.editGrade = UI.editClass = ''; render(); },
  cancelGradeEdit: () => { UI.editGrade = ''; render(); },
  undo: () => undo(),
  delSubject: el => {
    const s = subj(el.dataset.id), n = S.tasks.filter(t => t.subjectId === s.id).length, c = S.cards.filter(x => x.subjectId === s.id).length, g = S.grades.filter(x => x.subjectId === s.id).length;
    if ((n || c || g) && !confirm(`Delete “${s.name}”? This also deletes its ${plural(n, 'task')}, ${plural(c, 'flashcard')} and ${g === 1 ? '1 grade entry' : g + ' grade entries'}. Your focus history stays.`)) return;
    snapshot();
    S.subjects = S.subjects.filter(x => x.id !== s.id); S.tasks = S.tasks.filter(t => t.subjectId !== s.id); S.cards = S.cards.filter(x => x.subjectId !== s.id);
    S.grades = S.grades.filter(g => g.subjectId !== s.id);
    S.classes.forEach(x => { if (x.subjectId === s.id) x.subjectId = ''; }); if (UI.taskSubject === s.id) UI.taskSubject = '';
    if (UI.gradeSubject === s.id) UI.gradeSubject = '';
    commit(true); toast(`Deleted ${s.name}`, { undo: true });
  },
  delTask: el => { snapshot(); const t = taskById(el.dataset.id); S.xpBank += taskXp(t); S.tasks = S.tasks.filter(x => x.id !== t.id); if (P.taskId === t.id) P.taskId = ''; commit(true); toast(`Deleted “${t.title}”`, { undo: true }); },
  delClass: el => { const ids = new Set(classGroupOf(el.dataset.id).map(c => c.id)); snapshot(); S.classes = S.classes.filter(c => !ids.has(c.id)); commit(true); toast('Class removed', { undo: true }); },
  editClass: el => { UI.editClass = el.dataset.id; render(); },
  cancelClassEdit: () => { UI.editClass = ''; render(); },
  delCard: el => { snapshot(); S.cards = S.cards.filter(c => c.id !== el.dataset.id); commit(); toast('Card deleted', { undo: true }); },
  delGrade: el => { snapshot(); S.grades = S.grades.filter(g => g.id !== el.dataset.id); commit(); toast('Grade entry removed', { undo: true }); },
  openTask: el => { UI.openTask = UI.openTask === el.dataset.id ? '' : el.dataset.id; render(); },
  pickSubject: el => { const id = el.dataset.id; UI.taskSubject = UI.taskSubject === id ? '' : id; render(); },
  clearDone: () => {
    const n = S.tasks.filter(t => t.done).length; if (!n) return;
    snapshot(); S.xpBank += sum(S.tasks.map(t => ({ x: taskXp(t) })), 'x'); S.tasks = S.tasks.filter(t => !t.done); commit(true); toast(`Cleared ${plural(n, 'completed task')}`, { undo: true });
  },
  delStep: el => { const t = taskById(el.dataset.id); t.steps = t.steps.filter(s => s.id !== el.dataset.step); commit(); },
  dashFocus: () => {
    if (!P.running) { P.preset = null; const nx = pendingTasks()[0]; if (!taskById(P.taskId) && nx) P.taskId = nx.id; pomoSet('focus'); startTimer(); say('Focus mode. I’ll keep quiet till the break!', 2500); }
    render();
  },
  dashResume: () => { startTimer(); render(); },
  delQuote: el => { S.quotes = S.quotes.filter(q => q.id !== el.dataset.id); UI.quoteOffset = 0; commit(); toast('Quote removed'); },
  nextQuote: () => { UI.quoteOffset = (UI.quoteOffset || 0) + 1; render(); },
  print: () => window.print(),
  focusTask: el => { if (!P.running || P.mode !== 'focus') pomoSet('focus'); P.taskId = el.dataset.id; persistTimer(); BUDDY.open = false; go('focus'); },
  quickFocus: el => {
    P.preset = { focus: 15, short: 5 }; if (el && el.dataset && el.dataset.id) P.taskId = el.dataset.id;
    say('15 minutes. I’ll be right here!', 3000); pomoSet('focus'); startTimer(); BUDDY.open = false; go('focus');
  },
  pStart: () => { startTimer(); render(); },
  pPause: () => { pauseTimer(); if (S.settings.dnd.byFocus) setDND(false); render(); },   // pausing ends the auto Do Not Disturb; resuming turns it back on
  pReset: () => {
    bankFocus();
    if (S.settings.dnd.byFocus) setDND(false);
    pomoSet(P.mode); render();
  },
  pSkip: () => {
    if (P.mode === 'focus') {
      bankFocus(true);
      P.cycle++; if (S.settings.dnd.byFocus) setDND(false);
      pomoSet(P.cycle % S.settings.pomo.every === 0 ? 'long' : 'short');
    } else pomoSet('focus');
    render();
  },
  pMode: el => { if (el.dataset.mode === P.mode) return; bankFocus(); if (S.settings.dnd.byFocus) setDND(false); pomoSet(el.dataset.mode); render(); },
  clearPreset: () => { P.preset = null; if (!P.running) pomoSet(P.mode); persistTimer(); render(); },
  openRush: () => { go('arcade'); startCoffeeRush(); },
  startRush: () => startCoffeeRush(),
  stopRush: () => finishCoffeeRush(),
  rushPick: el => pickIngredient(el.dataset.id),
  startReview: () => {
    let due = dueCards(UI.cardSubject);
    if (!due.length) return err('No cards due right now');
    due = S.settings.cards.shuffle ? shuffle(due) : due.sort((a, b) => a.box - b.box);
    const size = +S.settings.cards.sessionSize, ids = (size ? due.slice(0, size) : due).map(c => c.id);
    UI.review = { queue: ids, total: ids.length, correct: 0, reviews: 0, missed: new Set(), flipped: false }; render();
  },
  chatReview: () => { BUDDY.open = false; UI.paste = null; UI.cardSubject = ''; UI.tab = 'cards'; A.startReview(); window.scrollTo(0, 0); },
  flip: () => { const R = UI.review; if (!R) return; R.flipped = !R.flipped; const el = $('.flip'); if (el) el.classList.toggle('on', R.flipped); },
  grade: el => {
    const R = UI.review; if (!R || !R.flipped) return;
    const id = R.queue[0], c = S.cards.find(x => x.id === id), ok = el.dataset.ok === '1';
    gradeCard(c, ok); R.reviews++;
    if (ok) { R.queue.shift(); if (!R.missed.has(id)) R.correct++; } else { R.missed.add(id); R.queue.push(R.queue.shift()); }
    R.flipped = false; render();
    if (!R.queue.length) say(R.correct === R.total ? `Perfect set! ${R.total} out of ${R.total}!` : `Review done! ${R.correct} of ${R.total} on the first try. Nice work!`);
  },
  endReview: () => { UI.review = null; render(); },
  openPaste: () => { const mem = S.subjects.find(s => s.type === 'memorization'); UI.paste = { text: '', items: null, subjectId: UI.cardSubject || (mem ? mem.id : '') }; render(); },
  pasteExample: () => { UI.paste.text = EXAMPLE_NOTES; UI.paste.items = null; render(); },
  parse: () => { if (!UI.paste.text.trim()) return err('Paste some notes first'); UI.paste.items = parseNotes(UI.paste.text).map(i => ({ ...i, on: true })); render(); },
  savePaste: () => {
    const key = (sid, f, b) => [sid, f.trim().toLowerCase(), b.trim().toLowerCase()].join('|');
    const have = new Set(S.cards.map(c => key(c.subjectId, c.front, c.back)));
    const all = UI.paste.items.filter(i => i.on && i.front.trim() && i.back.trim());
    const items = all.filter(i => { const k = key(UI.paste.subjectId, i.front, i.back); if (have.has(k)) return false; have.add(k); return true; });
    const skipped = all.length - items.length;
    items.forEach(i => S.cards.push({ id: uid(), subjectId: UI.paste.subjectId, front: i.front.trim(), back: i.back.trim(), box: 1, due: today() }));
    UI.cardSubject = UI.paste.subjectId; UI.paste = null; commit();
    if (!items.length) return err(`Those cards are already in this subject (${plural(skipped, 'duplicate')} skipped).`);
    say(`${plural(items.length, 'new card')}! Let’s review them today.${skipped ? ` (${plural(skipped, 'duplicate')} skipped.)` : ''}`);
  },
  cancelPaste: () => { UI.paste = null; render(); },
  applyReco: () => {
    const { s, pend, plan } = recoContext();
    if (!P.running) { P.preset = { ...plan.pomo }; pomoSet('focus'); }
    if (pend[0]) P.taskId = pend[0].id; persistTimer();
    toast(`Timer set to ${plan.pomo.focus}/${plan.pomo.short}${s ? ' for ' + s.name : ''}`); go('focus');
  },
  recoCards: () => { const { s } = recoContext(); UI.cardSubject = s ? s.id : ''; UI.paste = null; go('cards'); },
  recoPaste: () => { const { s } = recoContext(); UI.cardSubject = s ? s.id : ''; UI.paste = { text: '', items: null, subjectId: s ? s.id : '' }; UI.review = null; BUDDY.open = false; go('cards'); },
  toggleChat: () => { if (BUDDY.open) { BUDDY.open = false; renderBuddy(); } else openChat(); },
  closeChat: () => { BUDDY.open = false; if (window.speechSynthesis) speechSynthesis.cancel(); renderBuddy(); },
  chip: el => chatSend(el.textContent),
  toggleVoice: () => { S.settings.mascot.voice = !S.settings.mascot.voice; if (!S.settings.mascot.voice && window.speechSynthesis) speechSynthesis.cancel(); save(); renderBuddy(); },
  testVoice: () => { const was = S.settings.mascot.voice; S.settings.mascot.voice = true; speak(`Hi! I'm ${mascotName()}, your study buddy. Let's get it!`); S.settings.mascot.voice = was; renderBuddy(); },
  toggleMusicPanel: () => { UI.musicOpen = !UI.musicOpen; UI.dndOpen = false; renderTopbar(); },
  toggleDndMenu: () => { UI.dndOpen = !UI.dndOpen; UI.musicOpen = false; renderTopbar(); },
  musicToggle: () => { Music.toggle(); if (UI.tab === 'settings') render(); },
  musicTrack: el => Music.setTrack(el.dataset.id),
  musicPickFile: () => $('#musicFile').click(),
  ytClose: () => { Music.ytClose(); renderTopbar(); if (UI.tab === 'settings') render(); },
  dndFor: el => { setDND(+el.dataset.id); UI.dndOpen = false; renderTopbar(); if (UI.tab === 'settings') render(); toast(`Do Not Disturb is on${+el.dataset.id ? ' for ' + fmtMin(+el.dataset.id) : ''}`, { important: true }); },
  dnd60: () => { setDND(60); toast('Do Not Disturb is on for 1 hour', { important: true }); },
  dndOff: () => { setDND(false); UI.dndOpen = false; render(); if (BUDDY.unread) say(`Welcome back! I saved ${plural(BUDDY.unread, 'message')} for you. Open the chat to catch up.`); },
  toggleTheme: () => { S.settings.theme = resolvedTheme() === 'midnight' ? 'daylight' : 'midnight'; applyAppearance(); save(); render(); },
  setTheme: el => { S.settings.theme = el.dataset.k; applyAppearance(); save(); render(); },
  setFont: el => { S.settings.fontSize = el.dataset.k; applyAppearance(); save(); render(); },
  demo: () => { if (S.subjects.length && !confirm('Replace your current data with sample data?')) return; loadDemo(); UI.review = UI.paste = null; BUDDY.msgs = []; go('dashboard'); toast('Sample data loaded', { important: true }); },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })); a.download = `studyflow-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  import: () => $('#importFile').click(),
  reset: () => {
    if (!confirm('Delete ALL your StudyFlow data? This cannot be undone.')) return;
    const keep = S.settings; S = DEFAULT(); S.settings = { ...S.settings, theme: keep.theme, mascot: keep.mascot, music: keep.music };
    UI.review = UI.paste = null; P.cycle = 0; try { localStorage.removeItem('studyflow.coffeeRush.best'); } catch (e) {} Game.bestScore = Game.score = Game.bestStreak = Game.ordersDone = 0;
    P.taskId = ''; P.preset = null; pomoSet('focus'); BUDDY.msgs = []; commit(true); go('dashboard'); toast('All data cleared', { important: true });
  }
};

/* ---------- Form submits ---------- */
const F = {
  subject: d => { const name = (d.name || '').trim(); if (!name) return err('Give the subject a name'); S.subjects.push({ id: uid(), name, color: d.color, type: d.type, exam: d.exam || '' }); commit(); toast(`Added ${name}`); },
  editSubject: (d, f) => { const s = subj(f.dataset.id); Object.assign(s, { name: d.name.trim() || s.name, color: d.color, type: d.type, exam: d.exam || '' }); UI.editSubject = ''; commit(true); toast('Subject updated'); },
  task: d => {
    const h = +d.hours; if (!(d.title || '').trim()) return err('Give the task a title'); if (!(h > 0)) return err('Estimated hours must be more than 0');
    S.tasks.push(newTask(d.title, d.subjectId, d.deadline, h, d.priority)); commit(true); toast('Task added. Timetable updated.');
  },
  quick: d => {
    if (!(d.title || '').trim()) return err('Type a task title first');
    let sid = d.subjectId;
    if (sid === '__new') {
      const nm = (d.newSubject || '').trim(); if (!nm) return err('Type a name for the new subject');
      let ex = S.subjects.find(s => s.name.toLowerCase() === nm.toLowerCase());
      if (!ex) { ex = { id: uid(), name: nm, color: nextColor(), type: 'reading', exam: '' }; S.subjects.push(ex); }
      sid = ex.id;
    }
    if (sid && subj(sid)) UI.quickSubject = sid;
    if (!sid || !subj(sid)) {
      let g = S.subjects.find(s => s.name === 'General');
      if (!g) { g = { id: uid(), name: 'General', color: nextColor(), type: 'reading', exam: '' }; S.subjects.push(g); }
      sid = g.id;
    }
    S.tasks.push(newTask(d.title, sid, (/^\d{4}-\d{2}-\d{2}$/.test(d.due || '') ? d.due : ymd(addDays(new Date(), 1))), 1, 'med')); commit(true);
    toast('Task added. Timetable updated.'); setTimeout(() => { const i = $('.quick input'); if (i) i.focus(); }, 0);
  },
  step: (d, f) => {
    const t = taskById(f.dataset.id), text = (d.text || '').trim(); if (!text) return;
    t.steps.push({ id: uid(), text, done: false }); commit();
    setTimeout(() => { const i = $('form[data-form=step] input'); if (i) i.focus(); }, 0);
  },
  editTask: (d, f) => {
    const t = taskById(f.dataset.id), h = +d.hours; if (!(h > 0)) return err('Estimated hours must be more than 0');
    if (d.subjectId !== t.subjectId) S.sessions.forEach(s => { if (s.taskId === t.id) s.subjectId = d.subjectId; });   // keep the task's focus time with its new subject
    Object.assign(t, { title: d.title.trim() || t.title, subjectId: d.subjectId, deadline: d.deadline, hours: h, priority: d.priority || t.priority }); UI.editTask = ''; commit(true); toast('Task updated. Timetable rebuilt.');
  },
  grade: d => {
    const r = readGrade(d); if (r.error) return err(r.error);
    S.grades.push({ id: uid(), subjectId: d.subjectId, title: d.title.trim(), category: d.category || 'quiz', score: r.score, maxScore: r.maxScore, weight: r.weight, date: d.date || today() });
    commit(); toast(`Logged ${d.title.trim()}`);
  },
  editGrade: (d, f) => {
    const g = S.grades.find(x => x.id === f.dataset.id); if (!g) return;
    const r = readGrade(d, g.id); if (r.error) return err(r.error);
    Object.assign(g, { subjectId: d.subjectId, title: d.title.trim() || g.title, category: d.category, score: r.score, maxScore: r.maxScore, weight: r.weight, date: d.date || g.date });
    UI.editGrade = ''; commit(); toast('Grade updated');
  },
  addQuote: d => {
    const text = (d.text || '').trim();
    if (!text) return;
    if (!Array.isArray(S.quotes)) S.quotes = [];
    S.quotes.push({ id: uid(), text, author: 'You' });
    UI.quoteOffset = quoteOffsetFor(STUDY_QUOTES.length + S.quotes.length - 1);   // so the quote you just saved is the one on screen
    commit();
    toast('Added your study quote');
  },
  cls: (d, f) => {
    const days = [...f.querySelectorAll('input[name=day]:checked')].map(x => +x.value);
    if (!days.length) return err('Pick at least one day');
    if (toMin(d.end) <= toMin(d.start)) return err('End time must be after start time');
    const label = d.label.trim() || (subj(d.subjectId) || {}).name || 'Class';
    const clash = classClash(days, d.start, d.end, new Set());
    days.forEach(day => S.classes.push({ id: uid(), day, start: d.start, end: d.end, label, subjectId: d.subjectId }));
    commit(true); toast(`Added ${label} on ${days.map(i => DAYS[i]).join(', ')}`);
    if (clash.length) err(`Heads up: this overlaps another class on ${clash.map(i => DAYS[i]).join(', ')}.`);
  },
  editClass: (d, f) => {
    const old = classGroupOf(f.dataset.id); if (!old.length) { UI.editClass = ''; return render(); }
    const days = [...f.querySelectorAll('input[name=day]:checked')].map(x => +x.value);
    if (!days.length) return err('Pick at least one day');
    if (toMin(d.end) <= toMin(d.start)) return err('End time must be after start time');
    const label = d.label.trim() || (subj(d.subjectId) || {}).name || old[0].label, ids = new Set(old.map(c => c.id));
    const clash = classClash(days, d.start, d.end, ids);
    S.classes = S.classes.filter(c => !ids.has(c.id));
    days.forEach(day => S.classes.push({ id: uid(), day, start: d.start, end: d.end, label, subjectId: d.subjectId }));
    UI.editClass = ''; commit(true); toast('Class updated. Timetable rebuilt.');
    if (clash.length) err(`Heads up: this overlaps another class on ${clash.map(i => DAYS[i]).join(', ')}.`);
  },
  studySettings: d => {
    if (toMin(d.dayEnd) - toMin(d.dayStart) < 60) return err('Your study window must be at least 1 hour');
    Object.assign(S.settings, { dayStart: d.dayStart, dayEnd: d.dayEnd, block: +d.block, brk: +d.brk, maxDaily: Math.min(14, Math.max(0.5, +d.maxDaily)) });
    commit(true); toast('Saved. Timetable rebuilt.');
  },
  card: d => { S.cards.push({ id: uid(), subjectId: d.subjectId, front: d.front.trim(), back: d.back.trim(), box: 1, due: today() }); commit(); toast('Card added'); },
  editCard: (d, f) => { const c = S.cards.find(x => x.id === f.dataset.id); Object.assign(c, { front: d.front.trim() || c.front, back: d.back.trim() || c.back, subjectId: d.subjectId }); UI.editCard = ''; commit(); toast('Card updated'); },
  ytLink: d => {
    if (!ytId(d.url)) return err('That doesn’t look like a YouTube link');
    S.settings.music.yt = d.url.trim(); S.settings.music.track = 'youtube'; save();
    Music.ytClose(); Music.track = 'youtube'; Music.play(); toast('YouTube link saved', { important: true });
  },
  chat: (d, f) => { f.querySelector('input').value = ''; chatSend(d.q || ''); }
};

/* ---------- Change handlers (selects, checkboxes, switches) ---------- */
const C = {
  toggleTask: el => {
    const t = taskById(el.dataset.id); t.done = el.checked; t.doneAt = el.checked ? Date.now() : 0; commit(true);
    if (t.done) say(pick(['Nice! One less thing on your plate.', 'Done and dusted! That’s some smooth playing.', 'Look at you go!']) + (taskXp(t) ? ' +20 XP' : ''));
  },
  taskSubject: el => { UI.taskSubject = el.value; render(); },
  gradeSubject: el => { UI.gradeSubject = el.value; render(); },
  taskSort: el => { UI.taskSort = el.value; render(); },
  toggleStep: el => {
    const t = taskById(el.dataset.id), st = t.steps.find(s => s.id === el.dataset.step); st.done = el.checked; save(); render();
    if (el.checked && !t.done && t.steps.every(s => s.done)) say(`Every step of “${t.title}” is done! Tick the task off when you’re ready.`, 4000);
  },
  cardSubject: el => { UI.cardSubject = el.value; render(); },
  quickSubj: el => { const n = el.form && el.form.elements.newSubject; if (!n) return; n.hidden = el.value !== '__new'; if (!n.hidden) n.focus(); },
  pomoTask: el => { P.taskId = el.value; persistTimer(); },
  pomoSetting: el => {
    const k = el.dataset.k, v = +el.value; if (!(v > 0)) return render();
    S.settings.pomo[k] = k === 'every' ? Math.min(10, Math.max(2, Math.round(v))) : Math.min({ focus: 120, short: 60, long: 60 }[k] || 120, v); save();
    if (!P.running && P.left === P.total && (k === P.mode) && !(P.preset && P.preset[k])) pomoSet(P.mode);
    render();
  },
  autoBreak: settingsChange(el => S.settings.pomo.autoBreak = el.checked),
  autoFocus: settingsChange(el => S.settings.pomo.autoFocus = el.checked),
  chime: settingsChange(el => S.settings.pomo.chime = el.checked),
  sessionSize: settingsChange(el => S.settings.cards.sessionSize = +el.value),
  shuffle: settingsChange(el => S.settings.cards.shuffle = el.checked),
  scene: el => { S.settings.scene = el.checked; renderScene(); save(); },
  dailyGoal: settingsChange(el => S.settings.dailyGoal = Math.max(10, Math.min(600, +el.value || 60))),
  reduceMotion: el => { S.settings.reduceMotion = el.checked; applyAppearance(); save(); },
  mascotName: settingsChange(el => { S.settings.mascot.name = el.value.trim().slice(0, 16) || 'Scampi'; BUDDY.msgs = []; }),
  mascotOn: settingsChange(el => { S.settings.mascot.on = el.checked; BUDDY.open = false; }),
  mascotVoice: settingsChange(el => { S.settings.mascot.voice = el.checked; if (!el.checked && window.speechSynthesis) speechSynthesis.cancel(); }),
  mascotReactions: settingsChange(el => S.settings.mascot.reactions = el.checked),
  dndAuto: el => { S.settings.dnd.auto = el.checked; save(); },
  dndChime: el => { S.settings.dnd.chime = el.checked; save(); },
  recoSubject: el => { UI.recoSubject = el.value; render(); },
  recoType: el => { UI.recoType = el.value; render(); },
  recoFocus: el => { UI.recoFocus = el.value; render(); },
  pasteSubject: el => { UI.paste.subjectId = el.value; },
  pasteOn: el => { UI.paste.items[+el.dataset.i].on = el.checked; render(); }
};
/* Input handlers: no re-render, so typing and dragging aren't interrupted */
const I = {
  pasteText: el => { UI.paste.text = el.value; },
  taskSearch: el => { UI.taskQuery = el.value; const l = $('#taskList'); if (l) l.innerHTML = taskListHTML(); },
  taskNotes: el => { const t = taskById(el.dataset.id); if (t) { t.notes = el.value; save(); } },
  scratch: el => { S.scratch = el.value; save(); const s = $('#padSaved'); if (s) s.textContent = 'Saved'; },
  pasteField: el => { UI.paste.items[+el.dataset.i][el.dataset.k] = el.value; },
  musicVol: el => Music.setVolume(+el.value)
};

document.addEventListener('click', e => {
  if ((UI.musicOpen || UI.dndOpen) && !e.target.closest('.pop-wrap')) { UI.musicOpen = UI.dndOpen = false; renderTopbar(); }
  const el = e.target.closest('[data-action]');
  if (el && A[el.dataset.action]) A[el.dataset.action](el, e);
});
document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); F[f.dataset.form](Object.fromEntries(new FormData(f)), f); });
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && C[el.dataset.change]) C[el.dataset.change](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el && I[el.dataset.input]) I[el.dataset.input](el, e); });
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('li[role=button][data-action]')) { e.preventDefault(); e.target.click(); }   // keyboard use of clickable cards
  if (e.key === 'Escape') {
    if (UI.musicOpen || UI.dndOpen) { UI.musicOpen = UI.dndOpen = false; renderTopbar(); }
    else if (BUDDY.open) A.closeChat();
    else if (UI.editTask || UI.editSubject || UI.editCard || UI.editGrade || UI.editClass) A.cancelEdit();
  }
  if (UI.tab !== 'cards' || !UI.review || !UI.review.queue.length || isTyping(e.target)) return;
  if (e.code === 'Space') { e.preventDefault(); A.flip(); }
  else if (UI.review.flipped && (e.key === '1' || e.key === '2')) A.grade({ dataset: { ok: e.key === '2' ? '1' : '0' } });
});
$('#importFile').addEventListener('change', e => {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result); if (!Array.isArray(d.subjects) || !Array.isArray(d.tasks)) throw new Error('bad file');
      S = merge(d); UI.review = UI.paste = null; applyAppearance(); generatePlan(); save(); go('dashboard'); toast('Backup imported', { important: true });
    } catch (x) { err('That file is not a valid StudyFlow backup'); }
  };
  r.readAsText(file); e.target.value = '';
});
$('#musicFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) Music.loadFile(f); e.target.value = ''; });
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (S.settings.theme === 'system') { applyAppearance(); render(); } });
if (window.speechSynthesis) speechSynthesis.getVoices();

/* ---------- Sample data (for first-time users and the live demo) ---------- */
function loadDemo() {
  const keep = S.settings, D = n => ymd(addDays(new Date(), n));
  S = DEFAULT(); S.settings = { ...S.settings, theme: keep.theme, fontSize: keep.fontSize, reduceMotion: keep.reduceMotion, mascot: keep.mascot, music: keep.music };
  const calc = { id: uid(), name: 'Calculus', color: '#5b8bd9', type: 'problem' },
        bio = { id: uid(), name: 'Biology', color: '#7fae6e', type: 'memorization' },
        hist = { id: uid(), name: 'Philippine History', color: '#c46a3d', type: 'reading' };
  S.subjects = [calc, bio, hist];
  calc.exam = D(9); bio.exam = D(12); hist.exam = '';
  const T = (title, s, dl, hours, pr = 'med', done = false, steps = [], notes = '') => ({ ...newTask(title, s.id, D(dl), hours, pr), done, steps: steps.map(([text, d]) => ({ id: uid(), text, done: d })), notes });
  S.tasks = [T('Problem set 4: derivatives', calc, 2, 3, 'high', false, [['Items 1–5: power rule', true], ['Items 6–10: chain rule', false], ['Check answers with the key', false]], 'Due on the LMS before 11:59 PM.'),
    T('Midterm review: limits', calc, 6, 4), T('Cell biology quiz', bio, 3, 2, 'high'),
    T('Lab report: osmosis', bio, 5, 2.5, 'med', false, [['Write the method', true], ['Make the graph', false], ['Discussion and conclusion', false]]),
    T('Read Ch. 5: Revolution of 1896', hist, 4, 2, 'low'), T('Reflection paper', hist, -2, 1, 'med', true), T('Ch. 3 notes', bio, -1, 1, 'med', true)];
  S.grades = [
    { id: uid(), subjectId: calc.id, title: 'Quiz 1: Limits', category: 'quiz', score: 18, maxScore: 20, weight: 20, date: D(-5) },
    { id: uid(), subjectId: bio.id, title: 'Cell Structure Quiz', category: 'quiz', score: 27, maxScore: 30, weight: 25, date: D(-3) },
    { id: uid(), subjectId: hist.id, title: 'Primary Source Essay', category: 'activity', score: 44, maxScore: 50, weight: 30, date: D(-2) }
  ];
  S.scratch = 'Ask Ma’am about the lab report format\nLibrary closes at 7 PM on Fridays';
  const K = (days, start, end, label, s) => days.forEach(day => S.classes.push({ id: uid(), day, start, end, label, subjectId: s ? s.id : '' }));
  K([0, 2, 4], '08:00', '09:30', 'Calculus', calc); K([1, 3], '10:00', '11:30', 'Biology', bio);
  K([0, 2], '13:00', '14:30', 'Phil. History', hist); K([4], '13:00', '16:00', 'Biology Lab', bio); K([1, 3], '15:00', '16:30', 'PE', null);
  const cards = [['Mitochondria', 'Powerhouse of the cell; produces ATP', 1, 0], ['Ribosome', 'Site of protein synthesis', 1, 0], ['Osmosis', 'Movement of water across a semi-permeable membrane', 2, 0],
    ['Nucleus', 'Control center of the cell; contains DNA', 2, 0], ['Diffusion', 'Movement of particles from high to low concentration', 3, 2], ['Cell membrane', 'Controls what enters and leaves the cell', 4, 5],
    ['ATP', 'Energy currency of the cell', 5, 12], ['Chloroplast', 'Organelle where photosynthesis happens', 3, 0]];
  S.cards = cards.map(([f, b, box, due]) => ({ id: uid(), subjectId: bio.id, front: f, back: b, box, due: D(due) }));
  [[-5, 50, calc], [-4, 25, bio], [-4, 25, hist], [-3, 75, calc], [-2, 25, bio], [-1, 50, hist], [-1, 25, bio]].forEach(([d, m, s], i) =>
    S.sessions.push({ date: D(d), at: addDays(new Date(), d).getTime() - i * 6e5, minutes: m, taskId: '', subjectId: s.id }));
  [-5, -4, -2, -1].forEach(d => S.reviews[D(d)] = 6);
  S.lvl = levelFor(xpTotal());
  P.taskId = ''; P.preset = null; pomoSet('focus');
  generatePlan(); save();
}

/* ---------- Start-up ---------- */
(async function start() {
  await initStore();
  applyAppearance();
  if (S.settings.music.track === 'own') S.settings.music.track = 'lounge';
  renderScene();
  Music.track = S.settings.music.track;
  if (!S.plan || S.plan.from !== today()) { generatePlan(); save(); }
  if (!S.lvl) S.lvl = levelFor(xpTotal());
  restoreTimer();
  try { const t = sessionStorage.getItem('studyflow.tab'); if (VIEWS[t]) UI.tab = t; } catch (e) {}
  render();
  setInterval(tick, 250);
})();