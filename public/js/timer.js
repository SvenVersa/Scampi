'use strict';
/* =========================================================
   timer.js: Pomodoro focus timer + Do Not Disturb
   The timer stores the END time instead of counting down, so it stays accurate
   in background tabs, and it is saved so a page refresh doesn't lose it.
   ========================================================= */
const TIMER_KEY = 'studyflow.timer';
const MODE_LABEL = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const P = { mode: 'focus', running: false, endAt: 0, left: 0, total: 0, cycle: 0, taskId: '', preset: null };
const RING_C = 2 * Math.PI * 110;

/* A coach "preset" (e.g. 50/10) applies only to the current run; it never overwrites your settings. */
const pomoLen = m => Math.max(1, Math.round(((P.preset && P.preset[m]) || S.settings.pomo[m]) * 60));
function pomoSet(mode) { P.mode = mode; P.running = false; P.total = P.left = pomoLen(mode); persistTimer(); }
function persistTimer() { try { localStorage.setItem(TIMER_KEY, JSON.stringify(P)); } catch (e) {} }
function restoreTimer() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null'); } catch (e) {}
  if (!saved || !saved.total) { pomoSet('focus'); return; }
  Object.assign(P, saved);
  if (P.taskId && !taskById(P.taskId)) P.taskId = '';
  if (P.running && P.endAt <= Date.now()) {          // it finished while the page was closed
    P.running = false;
    if (P.mode === 'focus') { logFocus(P.total, true); P.cycle++; }
    pomoSet(P.mode === 'focus' ? (P.cycle % S.settings.pomo.every === 0 ? 'long' : 'short') : 'focus');
    setTimeout(() => toast('Your timer finished while StudyFlow was closed. It has been logged.', { important: true }), 600);
  }
}
function startTimer() {
  getAC();
  P.endAt = Date.now() + P.left * 1000; P.running = true;
  if (P.mode === 'focus' && S.settings.dnd.auto && !isDND()) setDND(P.left / 60, true);
  persistTimer();
}
function pauseTimer() { P.left = Math.max(0, Math.ceil((P.endAt - Date.now()) / 1000)); P.running = false; persistTimer(); }
function logFocus(sec, quiet) {
  if (sec < 1) return;
  const t = taskById(P.taskId);
  S.sessions.push({ date: today(), at: Date.now(), minutes: Math.round(sec / 6) / 10, taskId: t && !t.done ? t.id : '', subjectId: t ? t.subjectId : '' });
  generatePlan(); save();
  if (!quiet) checkLevel();
}
function pomoComplete() {
  const p = S.settings.pomo;
  if (p.chime && (!isDND() || S.settings.dnd.chime)) chime();
  if (P.mode === 'focus') {
    const xpGain = Math.round(P.total / 60);   // 1 XP per focus minute, same as xpTotal()
    logFocus(P.total); P.cycle++;
    if (S.settings.dnd.byFocus) setDND(false);
    pomoSet(P.cycle % p.every === 0 ? 'long' : 'short');
    say(`Focus session done!${xpGain ? ` +${xpGain} XP.` : ''} Time for a break.`);
    if (p.autoBreak) startTimer();
  } else {
    pomoSet('focus');
    say('Break’s over. Ready for another round?');
    if (p.autoFocus) startTimer();
  }
  render();
}

/* Shared Web Audio context (used by the chime and the music player) */
let AC = null;
function getAC() {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
  return AC;
}
/* Chime: a soft vibraphone-like major-7th arpeggio */
function chime() {
  const ac = getAC(); if (!ac) return;
  [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
    const t = ac.currentTime + i * 0.16, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.start(t); o.stop(t + 1.5);
  });
}

/* ---------- Do Not Disturb ----------
   While on: Scampi stays quiet (no pop-ups, no voice), non-essential notifications are hidden,
   and the timer chime follows your settings. */
const isDND = () => { const d = S.settings.dnd; return !!d.on && (!d.until || Date.now() < d.until); };
function setDND(minutes, byFocus = false) {
  const d = S.settings.dnd;
  if (minutes === false) { d.on = false; d.until = 0; d.byFocus = false; }
  else { d.on = true; d.until = minutes ? Date.now() + minutes * 60000 : 0; d.byFocus = byFocus; if (window.speechSynthesis) speechSynthesis.cancel(); }
  save(); renderTopbar(); renderBuddy();
}

/* Runs 4× per second: updates the timer display, the clock, and handles rollovers. */
let lastClock = '';
function tick() {
  if (P.running) {
    P.left = Math.max(0, Math.ceil((P.endAt - Date.now()) / 1000));
    if (P.left <= 0) { P.running = false; pomoComplete(); return; }
  }
  const tEl = $('#pTime'); if (tEl) tEl.textContent = mmss(P.left);
  const rEl = $('#ringFg'); if (rEl) rEl.setAttribute('stroke-dashoffset', RING_C * (1 - P.left / P.total));
  const dt = $('#dashTime'); if (dt) dt.textContent = mmss(P.left);
  const nt = $('#navTimer'); if (nt) nt.textContent = P.running ? mmss(P.left) : '';
  document.title = P.running ? `${mmss(P.left)} · ${MODE_LABEL[P.mode]} – StudyFlow` : 'StudyFlow – Study Planner';
  const clock = new Date().toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  if (clock !== lastClock) {
    const first = !lastClock; lastClock = clock; const c = $('#clock'); if (c) c.textContent = clock;
    const ae = document.activeElement;   // once a minute, refresh the Dashboard so "Now", the greeting and the next block never go stale (not while you're typing)
    if (!first && UI.tab === 'dashboard' && !(ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName) && ae.closest('#view'))) render();
  }
  const d = S.settings.dnd;
  if (d.on && d.until && Date.now() >= d.until) setDND(false);           // DND timer ran out
  if (S.plan && S.plan.from !== today()) { generatePlan(); save(); render(); } // new day: rebuild the plan
}