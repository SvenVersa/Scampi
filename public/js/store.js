'use strict';
/* =========================================================
   store.js: the data layer
   - When the Python back end (server.py) is running, data is loaded from and
     saved to the server (data/studyflow.json) through the REST API.
   - When index.html is opened directly (no server), data lives in this
     browser's localStorage. localStorage is also kept as a local cache.
   ========================================================= */
const KEY = 'studyflow.v1';
const DEFAULT = () => ({
  version: 6,
  settings: {
    theme: 'midnight', reduceMotion: false, fontSize: 'normal', scene: true, dailyGoal: 60,
    dayStart: '07:00', dayEnd: '22:00', block: 50, brk: 10, maxDaily: 4,
    pomo: { focus: 25, short: 5, long: 15, every: 4, autoBreak: false, autoFocus: false, chime: true },
    cards: { sessionSize: 20, shuffle: false },
    mascot: { name: 'Scampi', on: true, voice: true, reactions: true },
    music: { volume: 0.5, track: 'youtube', yt: 'https://youtu.be/ZM5Zl7SXDco' },
    dnd: { on: false, until: 0, auto: false, chime: true, byFocus: false }
  },
  subjects: [], tasks: [], classes: [], grades: [], quotes: [], plan: null, cards: [], sessions: [], reviews: {}, lvl: 0, scratch: '', xpBank: 0, arcade: { date: '', xp: 0 }
});
let S; // the whole app state

/* Fill in any missing settings so older saves keep working after updates. */
function merge(obj) {
  const d = DEFAULT(), o = { ...d, ...obj }, os = obj.settings || {};
  o.settings = { ...d.settings, ...os };
  for (const k of ['pomo', 'cards', 'mascot', 'music', 'dnd']) o.settings[k] = { ...d.settings[k], ...(os[k] || {}) };
  if (!['midnight', 'daylight', 'system'].includes(o.settings.theme)) o.settings.theme = o.settings.theme === 'dark' ? 'midnight' : 'daylight';
  if (o.settings.mascot.name === 'Sprout') o.settings.mascot.name = 'Scampi';
  for (const k of ['subjects', 'tasks', 'classes', 'grades', 'quotes', 'cards', 'sessions']) if (!Array.isArray(o[k])) o[k] = [];
  if (typeof o.reviews !== 'object' || !o.reviews) o.reviews = {};
  if (typeof o.scratch !== 'string') o.scratch = '';
  if (typeof o.xpBank !== 'number') o.xpBank = 0;
  // v4 task fields: priority, notes, steps (checklist)
  o.tasks.forEach(t => { if (!['high', 'med', 'low'].includes(t.priority)) t.priority = 'med'; if (typeof t.notes !== 'string') t.notes = ''; if (!Array.isArray(t.steps)) t.steps = []; if (!t.created) t.created = 0; });
  o.subjects.forEach(s => { if (typeof s.exam !== 'string') s.exam = ''; });
  o.grades.forEach(g => {
    g.score = +g.score || 0;
    g.maxScore = Math.max(1, +g.maxScore || 100);
    g.weight = Math.max(0, +g.weight || 0);
    if (!g.category) g.category = 'quiz';
    if (!g.date) g.date = today();
  });
  // v6: YouTube became the one-click default. A save from an earlier version remembers
  // whatever was the default back then (Midnight Lounge) — pull it forward to YouTube
  // once, so the fix applies without clearing data or re-picking it in the panel.
  if ((obj.version || 0) < 6 && o.settings.music.track === 'lounge') o.settings.music.track = 'youtube';
  // Safety: keep only records with plain ids, and plain #rrggbb colours and known subject types,
  // so a broken or hand-edited backup can't inject markup into the page.
  const safeId = id => typeof id === 'string' && /^[\w-]+$/.test(id);
  for (const k of ['subjects', 'tasks', 'classes', 'grades', 'cards']) o[k] = o[k].filter(x => x && safeId(x.id));
  o.cards.forEach(c => {   // older or hand-edited saves: every card needs a box 1-5 and a due date, or it would never come up for review
    c.box = Math.min(5, Math.max(1, Math.round(+c.box) || 1));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.due || '')) c.due = today();
    c.front = String(c.front ?? ''); c.back = String(c.back ?? ''); if (typeof c.subjectId !== 'string') c.subjectId = '';
  });
  if (!o.arcade || typeof o.arcade !== 'object') o.arcade = { date: '', xp: 0 };
  o.tasks.forEach(t => { t.steps = t.steps.filter(st => st && safeId(st.id)); });
  o.subjects.forEach(s => { if (!/^#[0-9a-f]{6}$/i.test(s.color)) s.color = PALETTE[0]; if (!TYPE_LABEL[s.type]) s.type = 'reading'; });
  return o;
}

const Store = { mode: 'local', timer: 0, failed: false, savedAt: 0 };
function loadLocal() { try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
function writeLocal() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: keep working in memory */ } }

async function initStore() {
  const local = loadLocal();
  S = local ? merge(local) : DEFAULT();
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 1500);
    const r = await fetch('api/data', { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) throw new Error('no server');
    const data = await r.json();
    Store.mode = 'server';
    if (data && Array.isArray(data.subjects)) S = merge(data);   // the server copy wins
    else if (local) await pushNow();                              // first run with the server: upload local data
  } catch (e) { Store.mode = 'local'; }
}

/* Save: always write the local cache; when the server is available, send it there too
   (debounced, so many quick changes become one request). */
function save() {
  writeLocal();
  if (Store.mode !== 'server') return;
  clearTimeout(Store.timer);
  Store.timer = setTimeout(pushNow, 400);
}
async function pushNow() {
  Store.timer = 0;
  try {
    const r = await fetch('api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S) });
    if (!r.ok) throw new Error('save failed');
    Store.savedAt = Date.now();
    if (Store.failed) { Store.failed = false; toast('Reconnected to the StudyFlow server', { important: true }); renderTopbar(); }
  } catch (e) {
    if (!Store.failed) { Store.failed = true; toast('Can’t reach the StudyFlow server. Saving in this browser for now.', { important: true }); renderTopbar(); }
  }
}
// If the page closes while a save is waiting, send it anyway.
window.addEventListener('pagehide', () => {
  if (Store.mode === 'server' && Store.timer && navigator.sendBeacon)
    navigator.sendBeacon('api/data', new Blob([JSON.stringify(S)], { type: 'application/json' }));
});

/* Undo: take a snapshot before a delete, restore it on request. */
let UNDO = null;
const snapshot = () => { UNDO = JSON.stringify(S); };
/* Undo puts back only what was deleted. It never rolls back anything you did after the delete. */
function undo() {
  if (!UNDO) return;
  const snap = merge(JSON.parse(UNDO)); UNDO = null;
  for (const k of ['subjects', 'tasks', 'classes', 'grades', 'cards']) { const have = new Set(S[k].map(x => x.id)); snap[k].forEach(x => { if (!have.has(x.id)) S[k].push(x); }); }
  const subs = new Set(S.subjects.map(s => s.id)), was = new Map(snap.classes.map(c => [c.id, c.subjectId]));
  S.classes.forEach(c => { if (!c.subjectId && subs.has(was.get(c.id))) c.subjectId = was.get(c.id); });   // re-link classes of a restored subject
  S.xpBank = Math.min(S.xpBank, snap.xpBank);
  generatePlan(); save(); render(); toast('Restored', { important: true });
}

/* Lookups */
const subj = id => S.subjects.find(s => s.id === id);
const taskById = id => S.tasks.find(t => t.id === id);
const focusedOn = id => sum(S.sessions.filter(x => x.taskId === id), 'minutes');
const remainingMin = t => Math.max(0, Math.round(t.hours * 60 - focusedOn(t.id)));
const PRIO = { high: 0, med: 1, low: 2 };
// Earliest deadline first; on the same deadline, higher priority first
const byDeadline = (a, b) => a.deadline.localeCompare(b.deadline) || (PRIO[a.priority] ?? 1) - (PRIO[b.priority] ?? 1);
const pendingTasks = () => S.tasks.filter(t => !t.done).sort(byDeadline);
function nextColor() { const used = S.subjects.map(s => s.color); return PALETTE.find(c => !used.includes(c)) || PALETTE[S.subjects.length % PALETTE.length]; }

/* Grade calculations */
const PASS_PCT = 75;                                   // one pass mark, used by the badge, the scale and "needed score"
const round1 = x => Math.round(x * 10) / 10;           // every grade is judged on the same rounded value the screen shows
const gradePct = g => (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0);
function subjectGradeSummary(subjectId) {
  const list = S.grades.filter(g => g.subjectId === subjectId);
  if (!list.length) return { count: 0, pct: null, weighted: false, totalWeight: 0, ignored: 0, need: null };
  const weightedItems = list.filter(g => g.weight > 0);
  if (weightedItems.length) {
    const wSum = sum(weightedItems, 'weight');
    const num = weightedItems.reduce((acc, g) => acc + gradePct(g) * g.weight, 0);
    // what the remaining (not yet logged) weight must average to reach the pass mark
    const left = 100 - wSum, need = left > 0 ? (PASS_PCT * 100 - num) / left : null;
    return { count: list.length, pct: wSum ? num / wSum : null, weighted: true, totalWeight: wSum, ignored: list.length - weightedItems.length, need };
  }
  const avg = sum(list.map(g => ({ p: gradePct(g) })), 'p') / list.length;
  return { count: list.length, pct: avg, weighted: false, totalWeight: 0, ignored: 0, need: null };
}
/* One place that checks a grade entry (add and edit share it). excludeId = the entry being edited. */
function readGrade(d, excludeId) {
  const score = +d.score, maxScore = +d.maxScore, weight = Math.max(0, +d.weight || 0);
  if (!(maxScore > 0) || !(score >= 0) || score > maxScore) return { error: 'Enter a valid score within the total points' };
  if (weight > 100) return { error: 'Weight is a percentage: 100 at most' };
  const others = sum(S.grades.filter(g => g.subjectId === d.subjectId && g.id !== excludeId), 'weight');
  if (weight && others + weight > 100) return { error: `Weights for this subject would total ${round1(others + weight)}%. Keep them at 100% or less (${round1(Math.max(0, 100 - others))}% left).` };
  return { score, maxScore, weight };
}
function overallGradeSummary() {
  const subs = S.subjects.map(s => ({ subj: s, ...subjectGradeSummary(s.id) })).filter(x => x.pct !== null);
  if (!subs.length) return { pct: null, count: S.grades.length };
  return { pct: sum(subs, 'pct') / subs.length, count: S.grades.length };
}