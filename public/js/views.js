'use strict';
/* =========================================================
   views.js: every screen of the app, built as HTML strings
   ========================================================= */
const UI = {
  tab: 'dashboard', taskFilter: 'pending', taskSubject: '', taskSort: 'deadline', taskQuery: '', openTask: '', cardSubject: '', review: null, paste: null,
  gradeSubject: '', editGrade: '', quoteOffset: 0,
  recoSubject: '', recoType: 'memorization', recoFocus: 'normal',
  editTask: '', editSubject: '', editCard: '', musicOpen: false, dndOpen: false
};
const subjOptions = (sel, blank) => (blank ? `<option value="">${blank}</option>` : '') + S.subjects.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
const header = (eyebrow, title, sub) => `<div class="ph fade"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
const sw = (change, checked, title, desc) => `<label class="switch"><span><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</span><input type="checkbox" data-change="${change}" ${checked ? 'checked' : ''}></label>`;
const resolvedTheme = () => S.settings.theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'daylight' : 'midnight') : S.settings.theme;
function dueBadge(dl) {
  const d = daysBetween(today(), dl);
  if (d < 0) return `<span class="badge red">Overdue ${-d}d</span>`;
  if (d === 0) return `<span class="badge orange">Due today</span>`;
  if (d === 1) return `<span class="badge orange">Tomorrow</span>`;
  return `<span class="badge">In ${d} days</span>`;
}

/* ---------- Sidebar ---------- */
const TABS = [['dashboard', 'home', 'Dashboard'], ['tasks', 'tasks', 'Subjects & Tasks'], ['timetable', 'calendar', 'Timetable'], ['grades', 'trophy', 'Grades'],
  ['focus', 'timer', 'Focus Timer'], ['cards', 'cards', 'Flashcards'], ['methods', 'compass', 'Method Coach'], ['arcade', 'sparkle', 'Break Arcade']];
const navBtn = ([k, icon, label]) => `<button class="tab ${UI.tab === k ? 'active' : ''}" data-action="tab" data-tab="${k}">${ic(icon)} ${label}${k === 'focus' ? '<span class="tm" id="navTimer"></span>' : ''}</button>`;
function renderNav() {
  const xp = xpTotal(), L = levelFor(xp), lo = xpFor(L), hi = xpFor(L + 1);
  $('#nav').innerHTML = `<div class="brand"><div class="logo">${ic('music', 18, 2.2)}</div><div><b>StudyFlow</b><small>after hours</small></div></div>
    <div class="navlbl">Plan</div>${TABS.slice(0, 3).map(navBtn).join('')}
    <div class="navlbl">Study</div>${TABS.slice(3).map(navBtn).join('')}
    <div class="spacer"></div>
    ${mascotOn() ? `<button class="lvl" data-action="toggleChat" title="Talk to ${esc(mascotName())}">${shrimpSVG(mascotMood(), stage(), 42)}<div class="grow"><b>${esc(mascotName())} · Lv ${L}</b><small>${levelName(L)} · ${xp - lo}/${hi - lo} XP</small><div class="bar" style="margin-top:5px;height:6px"><i style="width:${(xp - lo) / (hi - lo) * 100}%"></i></div></div></button>` : ''}
    ${navBtn(['settings', 'settings', 'Settings'])}`;
}

/* ---------- Top bar: clock, storage, music, Do Not Disturb, theme ---------- */
function renderTopbar() {
  const el = $('#topbar'); if (!el) return;
  const dnd = isDND(), d = S.settings.dnd, dark = resolvedTheme() === 'midnight';
  const storage = Store.mode === 'server' && !Store.failed
    ? `<span class="pill ok" title="Saved by the Python back end to data/studyflow.json">${ic('server', 13)} Saved to server</span>`
    : `<span class="pill" title="Saved in this browser (localStorage). Run server.py to save to the back end.">${ic('server', 13)} Saved in this browser</span>`;
  el.innerHTML = `<div class="tb-left"><span id="clock" class="clock">${lastClock}</span>${storage}</div>
  <div class="tb-right">
    <div class="pop-wrap music-wrap">
      <button class="tbtn mbtn ${Music.playing ? 'on' : ''}" data-action="musicToggle" title="${Music.playing || Music.ytLoading ? 'Pause' : 'Play'} background music"><span class="vinyl ${Music.playing ? 'spin' : ''}"></span>${Music.playing ? 'Playing' : Music.ytLoading ? 'Loading…' : 'Music'}</button>
      <button class="tbtn mchev ${Music.playing ? 'on' : ''}" data-action="toggleMusicPanel" title="Choose music source">${ic('chevDown', 13)}</button>
      ${UI.musicOpen ? musicPanel() : ''}
    </div>
    <div class="pop-wrap"><button class="tbtn ${dnd ? 'dnd' : ''}" data-action="toggleDndMenu" title="Do Not Disturb">${ic('bellOff', 17)}${dnd ? (d.until ? 'DND until ' + fmtClock(d.until) : 'DND on') : 'Do Not Disturb'}</button>${UI.dndOpen ? dndMenu() : ''}</div>
    <button class="tbtn" data-action="toggleTheme" title="Switch to ${dark ? 'Daylight' : 'Midnight'} mode">${ic(dark ? 'sun' : 'moon', 17)}</button>
  </div>`;
}
const trackName = () => Music.track === 'own' ? (Music.fileName || 'Your own music') : Music.track === 'youtube' ? 'YouTube, on loop' : 'Midnight Lounge';
const trackSub = () => Music.track === 'own' ? 'From your computer' : Music.track === 'youtube' ? (Music.ytLoading ? 'Loading…' : 'Your link plays in the corner player') : 'Original slow jazz, played live by your browser';
const ytForm = () => `<form data-form="ytLink" class="row" style="gap:6px;flex-wrap:nowrap"><input name="url" value="${esc(S.settings.music.yt)}" placeholder="Paste a YouTube link" aria-label="YouTube link" class="grow" style="min-width:0"><button class="btn sm">Use</button></form>`;
function musicPanel() {
  const tr = Music.track, vol = S.settings.music.volume, fileMode = location.protocol === 'file:';
  return `<div class="pop">
    <div class="row" style="gap:14px;flex-wrap:nowrap"><span class="vinyl big ${Music.playing ? 'spin' : ''}"></span>
      <div class="grow"><b style="font-family:var(--display);font-style:italic;font-size:17px">${esc(trackName())}</b>
      <div class="small muted">${trackSub()}</div></div></div>
    <div class="row mt"><button class="btn primary" data-action="musicToggle">${ic(Music.playing || Music.ytLoading ? 'pause' : 'play', 16)} ${Music.playing || Music.ytLoading ? 'Pause' : 'Play'}</button>
      ${ic('volume', 17)}<input type="range" min="0" max="1" step="0.05" value="${vol}" data-input="musicVol" aria-label="Volume"></div>
    <div class="mt">
      <button class="menu-item ${tr === 'lounge' ? 'on' : ''}" data-action="musicTrack" data-id="lounge">${ic('music', 16)} Midnight Lounge (built in, offline)</button>
      <button class="menu-item ${tr === 'youtube' ? 'on' : ''}" data-action="musicTrack" data-id="youtube">${ic('youtube', 16)} YouTube link (loops)</button>
      <div style="padding:2px 10px 8px 36px">${ytForm()}${fileMode ? `<div class="small" style="color:var(--warn);margin-top:6px">YouTube won’t play here: you opened index.html directly. Start <b>python server.py</b> to use it.</div>` : '<div class="small muted" style="margin-top:6px">Needs internet.</div>'}</div>
      <button class="menu-item ${tr === 'own' ? 'on' : ''}" data-action="musicPickFile">${ic('folder', 16)} ${Music.fileName ? 'Change file…' : 'Play my own music file…'}</button>
    </div>
  </div>`;
}
function dndMenu() {
  const on = isDND();
  return `<div class="pop" style="width:280px"><h3>Do Not Disturb</h3>
    <p class="small muted" style="margin:-4px 0 10px">${esc(mascotName())} stays quiet, pop-ups are hidden, and you can focus.</p>
    ${on ? `<button class="menu-item" data-action="dndOff">${ic('x', 16)} Turn off now</button>` : ''}
    <button class="menu-item" data-action="dndFor" data-id="30">${ic('clock', 16)} For 30 minutes</button>
    <button class="menu-item" data-action="dndFor" data-id="60">${ic('clock', 16)} For 1 hour</button>
    <button class="menu-item" data-action="dndFor" data-id="120">${ic('clock', 16)} For 2 hours</button>
    <button class="menu-item" data-action="dndFor" data-id="0">${ic('moon', 16)} Until I turn it off</button>
    <div style="border-top:1px solid var(--border);margin-top:8px;padding-top:4px">${sw('dndAuto', S.settings.dnd.auto, 'Auto during focus', 'Turns on with every focus session')}</div>
  </div>`;
}

/* ---------- Dashboard ---------- */
const DUE_CHOICES = [[0, 'Today'], [1, 'Tomorrow'], [3, 'In 3 days'], [7, 'In a week']];
function todayAgenda() {
  const t = today(), wd = weekday(new Date());
  const cls = S.classes.filter(c => +c.day === wd).map(c => ({ kind: 'class', start: toMin(c.start), end: toMin(c.end), title: c.label, color: (subj(c.subjectId) || {}).color || 'var(--muted)', sub: 'Class' }));
  const blk = (S.plan?.blocks || []).filter(b => b.date === t && taskById(b.taskId)).map(b => { const tk = taskById(b.taskId), s = subj(tk.subjectId) || {};
    return { kind: 'study', start: b.start, end: b.end, title: tk.title, color: s.color || 'var(--accent)', sub: 'Study · ' + (s.name || ''), id: tk.id }; });
  return [...cls, ...blk].sort((a, b) => a.start - b.start);
}
function vDashboard() {
  const now = new Date(), h = now.getHours(), greet = h < 5 ? 'Late night session' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const line = mascotLine(), t = today(), nm = nowMin();
  const focusToday = sum(S.sessions.filter(s => s.date === t), 'minutes'), goal = S.settings.dailyGoal || 60, gp = Math.min(100, Math.round(focusToday / goal * 100));
  const due = dueCards().length, streak = calcStreak();
  const agenda = todayAgenda(), pendAll = pendingTasks(), upcoming = pendAll.slice(0, 3), upMore = pendAll.length - upcoming.length;
  const strip = (icon, cls, val, lbl, bar, act, barH = 4) => `<${act ? 'button' : 'div'} class="sv"${act ? ` data-action="${act}" data-tab="cards"` : ''}><span class="itile ${cls}">${ic(icon, 17, 2.2)}</span>
    <div class="grow"><div class="v">${val}</div><div class="l">${lbl}</div>${bar !== undefined ? `<div class="bar" style="height:${barH}px;margin-top:6px"><i style="width:${bar}%"></i></div>` : ''}</div></${act ? 'button' : 'div'}>`;
  const nb = nextBlock(), nbTask = nb && taskById(nb.taskId);
  const nb2 = !nbTask && (S.plan?.blocks || []).find(b => b.date > t && taskById(b.taskId)), nb2Task = nb2 && taskById(nb2.taskId);
  const odN = overdueTasks().length, wn = (S.plan?.warnings || []);
  const fitN = wn.filter(w => w.includes('fit before its deadline')).length, usedN = wn.filter(w => w.includes('used up its estimated')).length;
  const exam = S.subjects.filter(s => s.exam && s.exam >= t).map(s => ({ s, d: daysBetween(t, s.exam) })).filter(x => x.d <= 14).sort((a, b) => a.d - b.d)[0];
  const alertChip = (cls, icon, text, tab) => `<button class="achip ${cls}" data-action="tab" data-tab="${tab}">${ic(icon, 14, 2.2)} ${text}</button>`;
  const alerts = [odN ? alertChip('red', 'alert', `${odN} overdue`, 'tasks') : '',
    exam ? alertChip(exam.d <= 3 ? 'red' : 'orange', 'calendar', `${esc(exam.s.name)} exam ${exam.d === 0 ? 'today' : exam.d === 1 ? 'tomorrow' : 'in ' + exam.d + ' days'}`, 'tasks') : '',
    fitN ? alertChip('orange', 'alert', `${plural(fitN, 'task')} won’t fit before the deadline`, 'timetable') : '',
    usedN ? alertChip('orange', 'clock', `${plural(usedN, 'task')} used up the time estimate`, 'timetable') : ''].join('');
  const nextTile = nbTask
    ? `<button class="sv" data-action="focusTask" data-id="${nbTask.id}" title="Start focusing on this"><span class="itile ${nb.start <= nm ? 'copper' : 'blue'}">${ic('play', 17, 2.2)}</span>
        <div class="grow" style="min-width:0"><div class="v">${fmt12(nb.start)}<span class="muted"> – ${fmt12(nb.end)}</span></div><div class="l" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nb.start <= nm ? 'Now' : 'Next block'}: ${esc(nbTask.title)}</div></div></button>`
    : nb2Task ? `<button class="sv" data-action="focusTask" data-id="${nb2Task.id}" title="Start focusing on this"><span class="itile blue">${ic('play', 17, 2.2)}</span>
        <div class="grow" style="min-width:0"><div class="v">${fmt12(nb2.start)}<span class="muted"> – ${fmt12(nb2.end)}</span></div><div class="l" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${nb2.date === ymd(addDays(new Date(), 1)) ? 'Tomorrow' : fmtShort(nb2.date)}: ${esc(nb2Task.title)}</div></div></button>`
    : strip('clock', '', '—', 'No study block planned');
  const agendaLeft = agenda.filter(a => a.end > nm), agendaShown = agendaLeft.slice(0, 3), agendaMore = agendaLeft.length - agendaShown.length;
  return `<div class="page-fill">
  <div class="hero compact fade"><div class="grow">
      <div class="eyebrow">${now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      <h1>${greet}.</h1>
      ${mascotOn() ? `<div class="say"><b>${esc(mascotName())}:</b> ${esc(line.text)}</div>` : `<p class="sub" style="margin:6px 0 12px">${esc(line.text)}</p>`}
      <div class="row hero-actions"><form data-form="quick" class="quick" autocomplete="off">
        <span class="qi">${ic('plus', 17, 2.4)}</span>
        <input name="title" placeholder="Add a task (1 h, medium)" required maxlength="80" aria-label="New task. Saved as 1 hour, medium priority">
        <input type="date" name="due" class="qdate" value="${ymd(addDays(new Date(), 1))}" min="${today()}" aria-label="Due date" title="Pick the due date">
        <select name="subjectId" data-change="quickSubj" aria-label="Subject">${subjOptions(UI.quickSubject || UI.taskSubject || (S.subjects[0] || {}).id, S.subjects.length ? '' : 'General (no subject)')}<option value="__new">+ New subject…</option></select>
        <button class="btn sm">Add</button>
        <input name="newSubject" class="qnew" placeholder="New subject name, e.g. Chemistry" maxlength="40" aria-label="New subject name" hidden>
      </form>
      <div class="row hero-btns">
        ${P.running ? `<button class="btn" data-action="tab" data-tab="focus">${ic('timer', 15)} <b id="dashTime" style="font-variant-numeric:tabular-nums">${mmss(P.left)}</b> · ${MODE_LABEL[P.mode].toLowerCase()}</button>`
        : P.left < P.total ? `<button class="btn primary" data-action="dashResume">${ic('play', 15)} Resume · ${mmss(P.left)} ${MODE_LABEL[P.mode].toLowerCase()}</button>`
        : `<button class="btn primary" data-action="dashFocus">${ic('play', 15)} Start ${S.settings.pomo.focus}-min focus</button><select class="lensel" data-change="pomoSetting" data-k="focus" aria-label="Focus length">${[...new Set([15, 25, 30, 45, 50, 60, S.settings.pomo.focus])].sort((a, b) => a - b).map(m => `<option value="${m}" ${m === S.settings.pomo.focus ? 'selected' : ''}>${m} min</option>`).join('')}</select>`}
      ${mascotOn() ? `<button class="btn" data-action="toggleChat">${ic('chat', 15)} Talk to ${esc(mascotName())}</button>` : ''}
</div>
</div></div>
  </div>
  ${alerts ? `<div class="alerts fade">${alerts}</div>` : ''}
  <div class="strip fade">
    ${strip('clock', 'blue', fmtMin(focusToday) + `<span class="muted">/${fmtMin(goal)}</span>`, gp >= 100 ? 'Daily goal reached' : `Focused today · ${fmtMin(goal - focusToday)} to go`, gp, undefined, 10)}
    ${nextTile}
    ${strip('flame', 'copper', streak, 'day streak · focus or cards')}
    ${strip('cards', 'green', due, due ? 'cards to review' : 'cards due', undefined, due ? 'chatReview' : 'tab')}
  </div>
  <div class="dash fill mt fade">
    <div class="card col"><div class="row between"><h2>${ic('calendar', 17)} Today</h2><a href="#" data-action="tab" data-tab="timetable" class="small">Full week →</a></div>
      <ul class="agenda">${agendaShown.map(a => { const past = a.end <= nm, nowOn = a.start <= nm && nm < a.end;
        return `<li class="${past ? 'past' : ''} ${nowOn ? 'now' : ''}"><div class="tm">${fmt12(a.start)}<small>${fmt12(a.end)}</small></div><span class="ab" style="background:${a.color}"></span>
          <div class="grow"><div class="t">${esc(a.title)}</div><div class="small muted">${esc(a.sub)}${nowOn ? ' · <b style="color:var(--accent)">Now</b>' : ''}</div></div>
          ${a.kind === 'study' && !past ? `<button class="btn sm" data-action="focusTask" data-id="${a.id}">${ic('play', 13)} Focus</button>` : ''}</li>`; }).join('')
        || (agenda.length ? `<li class="empty-box">${ic('check', 30, 1.6)}<b>Done for today</b><span class="small muted">Everything on today’s timetable is behind you. Nice work.${nb2 ? ` Tomorrow starts at ${fmt12(nb2.start)}.` : ''}</span></li>` : '')
        || `<li class="empty-box">${ic('coffee', 30, 1.6)}<b>Nothing scheduled today</b><span class="small muted">Add a task above, then put your classes in the Timetable. StudyFlow fills the free time for you.</span><button class="btn sm" data-action="tab" data-tab="timetable">${ic('calendar', 14)} Add classes</button></li>`}${agendaMore > 0 ? `<li class="more"><a href="#" data-action="tab" data-tab="timetable" class="small">+${agendaMore} more today →</a></li>` : ''}</ul></div>
    <div class="card col"><div class="row between"><h2>${ic('tasks', 17)} Up next</h2><a href="#" data-action="tab" data-tab="tasks" class="small">All tasks →</a></div>
      <ul class="list scroll">${upcoming.map(tk => { const s = subj(tk.subjectId) || {};
        return `<li><input type="checkbox" data-change="toggleTask" data-id="${tk.id}" aria-label="Mark ${esc(tk.title)} as done"><div class="grow"><div class="t">${tk.priority === 'high' ? `<span class="flag" title="High priority">${ic('flag', 12, 2.4)}</span>` : ''}${esc(tk.title)}</div><div class="small muted"><span class="dot" style="background:${s.color || '#999'};width:8px;height:8px;margin-right:5px"></span>${esc(s.name || '')} · ${fmtMin(remainingMin(tk))} left</div></div>${dueBadge(tk.deadline)}
          <button class="btn icon" data-action="focusTask" data-id="${tk.id}" title="Focus on this" aria-label="Focus on ${esc(tk.title)}">${ic('play', 14)}</button></li>`; }).join('') + (upMore > 0 ? `<li class="more"><a href="#" data-action="tab" data-tab="tasks" class="small">+${upMore} more →</a></li>` : '')
        || `<li class="empty-box">${ic('check', 30, 1.6)}<b>No pending tasks</b><span class="small muted">Type one in the box at the top. It only needs a title.</span>${!S.tasks.length ? `<button class="btn sm" data-action="demo">${ic('sparkle', 14)} Try sample data</button>` : ''}</li>`}</ul></div>
  </div></div>`;
}

/* ---------- Subjects & Tasks ---------- */
const typeOptions = sel => Object.entries(TYPE_LABEL).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
const PRIO_LABEL = { high: 'High', med: 'Medium', low: 'Low' };
const prioOptions = sel => Object.entries(PRIO_LABEL).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
const TASK_FILTERS = [['pending', 'Pending'], ['today', 'Due today'], ['week', 'This week'], ['overdue', 'Overdue'], ['done', 'Done'], ['all', 'All']];
function filteredTasks() {
  const t = today(), wk = ymd(addDays(new Date(), 6)), q = (UI.taskQuery || '').trim().toLowerCase(), f = UI.taskFilter;
  const ok = x => f === 'all' || (f === 'done' ? x.done : !x.done && (f === 'pending' || (f === 'today' && x.deadline === t) || (f === 'week' && x.deadline >= t && x.deadline <= wk) || (f === 'overdue' && x.deadline < t)));
  const sorters = {
    deadline: byDeadline,
    priority: (a, b) => PRIO[a.priority] - PRIO[b.priority] || byDeadline(a, b),
    subject: (a, b) => ((subj(a.subjectId) || {}).name || '').localeCompare((subj(b.subjectId) || {}).name || '') || byDeadline(a, b),
    newest: (a, b) => (b.created || 0) - (a.created || 0)
  };
  return S.tasks.filter(x => ok(x) && (!UI.taskSubject || x.subjectId === UI.taskSubject) && (!q || x.title.toLowerCase().includes(q) || x.notes.toLowerCase().includes(q)))
    .sort((a, b) => a.done - b.done || sorters[UI.taskSort](a, b));
}
function taskRow(t) {
  const s = subj(t.subjectId) || {}, rem = remainingMin(t), spent = focusedOn(t.id), open = UI.openTask === t.id, sd = t.steps.filter(x => x.done).length;
  if (UI.editTask === t.id) return `<li class="editing"><form data-form="editTask" data-id="${t.id}" class="row end grow">
    <label class="f grow" style="flex-basis:200px">Task<input name="title" value="${esc(t.title)}" required maxlength="80"></label>
    <label class="f">Subject<select name="subjectId">${subjOptions(t.subjectId)}</select></label>
    <label class="f">Deadline<input type="date" name="deadline" value="${t.deadline}" required></label>
    <label class="f" style="width:90px">Est. hours<input type="number" name="hours" value="${t.hours}" min="0.25" max="100" step="0.25" required></label>
    <label class="f">Priority<select name="priority">${prioOptions(t.priority)}</select></label>
    <button class="btn primary sm">Save</button><button type="button" class="btn sm" data-action="cancelEdit">Cancel</button></form></li>`;
  return `<li class="task ${open ? 'open' : ''} p-${t.priority}"><input type="checkbox" data-change="toggleTask" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} as done">
    <div class="grow" data-action="openTask" data-id="${t.id}" style="cursor:pointer"><div class="t ${t.done ? 'done-t' : ''}">${t.priority === 'high' ? `<span class="flag" title="High priority">${ic('flag', 12, 2.4)}</span>` : ''}${esc(t.title)}</div>
      <div class="small muted"><span class="dot" style="background:${s.color || '#999'};width:8px;height:8px;margin-right:5px"></span>${esc(s.name || '')} · est. ${fmtMin(t.hours * 60)}${spent ? ` · ${fmtMin(spent)} focused · ${rem ? fmtMin(rem) + ' left' : '<b style="color:var(--warn)">time budget used</b>'}` : ''}${t.steps.length ? ` · ${sd}/${t.steps.length} steps` : ''}${t.notes ? ` · ${ic('note', 12)}` : ''}</div>
      ${t.steps.length ? `<div class="bar thin"><i style="width:${sd / t.steps.length * 100}%;background:${s.color || 'var(--accent)'}"></i></div>` : ''}</div>
    ${t.done ? '<span class="badge green">Done</span>' : dueBadge(t.deadline)}
    ${!t.done ? `<button class="btn icon" data-action="focusTask" data-id="${t.id}" title="Focus on this">${ic('play', 14)}</button>` : ''}
    <button class="btn icon" data-action="openTask" data-id="${t.id}" title="${open ? 'Hide' : 'Show'} steps and notes"><span class="chev ${open ? 'up' : ''}">${ic('chevDown', 16)}</span></button>
    <button class="btn icon" data-action="editTask" data-id="${t.id}" title="Edit">${ic('edit', 15)}</button>
    <button class="btn icon del" data-action="delTask" data-id="${t.id}" title="Delete task">${ic('x', 16)}</button>
    ${open ? `<div class="detail">
      <div><h3>Steps</h3><ul class="steps-l">${t.steps.map(st => `<li><input type="checkbox" data-change="toggleStep" data-id="${t.id}" data-step="${st.id}" ${st.done ? 'checked' : ''}><span class="${st.done ? 'done-t' : ''}">${esc(st.text)}</span><button class="btn icon del" data-action="delStep" data-id="${t.id}" data-step="${st.id}" title="Remove step">${ic('x', 13)}</button></li>`).join('')}</ul>
        <form data-form="step" data-id="${t.id}" class="row" style="gap:6px"><input name="text" placeholder="Break it down: add a step" maxlength="80" required class="grow"><button class="btn sm">${ic('plus', 14, 2.4)} Add</button></form></div>
      <div><h3>Notes</h3><textarea data-input="taskNotes" data-id="${t.id}" rows="4" placeholder="Pages, links, what the teacher said…">${esc(t.notes)}</textarea></div>
    </div>` : ''}</li>`;
}
const taskListHTML = () => { const list = filteredTasks(); return list.map(taskRow).join('') || `<li class="empty-box">${ic('tasks', 28, 1.6)}<b>${UI.taskQuery ? 'No tasks match your search' : UI.taskFilter === 'done' ? 'Nothing completed yet' : 'No tasks here'}</b>${S.subjects.length && !UI.taskQuery ? '<span class="small muted">Add one with the form above.</span>' : ''}</li>`; };
function subjectCard(s) {
  if (UI.editSubject === s.id) return `<li class="editing"><form data-form="editSubject" data-id="${s.id}" class="stack grow" style="gap:8px">
    <div class="row"><input name="name" value="${esc(s.name)}" required maxlength="40" class="grow"><input type="color" name="color" value="${s.color}"></div>
    <div class="row"><select name="type" class="grow">${typeOptions(s.type)}</select><label class="f" style="flex:1">Exam date (optional)<input type="date" name="exam" value="${s.exam}"></label></div>
    <div class="row"><button class="btn primary sm">Save</button><button type="button" class="btn sm" data-action="cancelEdit">Cancel</button></div></form></li>`;
  const ts = S.tasks.filter(x => x.subjectId === s.id), dn = ts.filter(x => x.done).length, p = ts.length ? Math.round(dn / ts.length * 100) : 0;
  const mins = sum(S.sessions.filter(x => x.subjectId === s.id), 'minutes'), cards = S.cards.filter(c => c.subjectId === s.id).length;
  const next = ts.filter(x => !x.done).sort(byDeadline)[0], ex = s.exam ? daysBetween(today(), s.exam) : null;
  return `<li class="subj ${UI.taskSubject === s.id ? 'sel' : ''}" style="--c:${s.color}" data-action="pickSubject" data-id="${s.id}" role="button" tabindex="0" aria-pressed="${UI.taskSubject === s.id}" aria-label="Show tasks for ${esc(s.name)}">
    <div class="row between" style="flex-wrap:nowrap"><div class="grow"><div class="t">${esc(s.name)}</div><div class="small muted">${TYPE_LABEL[s.type]}</div></div>
      ${ex !== null && ex >= 0 ? `<span class="badge ${ex <= 7 ? 'orange' : ''}" title="Exam ${s.exam}">${ex === 0 ? 'Exam today' : `Exam in ${plural(ex, 'day')}`}</span>` : ''}
      <button class="btn icon" data-action="editSubject" data-id="${s.id}" title="Edit">${ic('edit', 14)}</button>
      <button class="btn icon del" data-action="delSubject" data-id="${s.id}" title="Delete subject">${ic('x', 15)}</button></div>
    <div class="bar" style="margin:9px 0 7px"><i style="width:${p}%;background:${s.color}"></i></div>
    <div class="small muted">${dn}/${ts.length} tasks · ${fmtMin(mins)} focused · ${plural(cards, 'card')}${next ? `<br>Next: ${esc(next.title)} (${next.deadline < today() ? 'overdue' : fmtShort(next.deadline)})` : ''}</div></li>`;
}
const fmtShort = ds => parseYmd(ds).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function vTasks() {
  const t = today(), wk = ymd(addDays(new Date(), 6)), pend = S.tasks.filter(x => !x.done);
  const doneN = S.tasks.length - pend.length, workLeft = sum(pend.map(x => ({ m: remainingMin(x) })), 'm');
  const chip = (icon, n, lbl, k, cls = '') => `<button class="sumchip ${cls} ${UI.taskFilter === k ? 'on' : ''}" data-action="taskFilter" data-k="${k}">${ic(icon, 18)}<b>${n}</b><span>${lbl}</span></button>`;
  return `<div class="page-fill">${header('Plan', 'Subjects &amp; Tasks', '')}
  <div class="sumrow fade">${chip('tasks', pend.length, 'pending', 'pending')}${chip('calendar', pend.filter(x => x.deadline >= t && x.deadline <= wk).length, 'due this week', 'week')}
    ${chip('alert', pend.filter(x => x.deadline < t).length, 'overdue', 'overdue', pend.some(x => x.deadline < t) ? 'warn' : '')}<div class="sumchip static">${ic('clock', 18)}<b>${fmtMin(workLeft)}</b><span>of work left</span></div></div>
  <div class="grid g-side fill mt fade">
    <div class="card col"><div class="row between"><h2>Subjects</h2>${UI.taskSubject ? `<button class="btn sm ghost" data-action="pickSubject" data-id="">Show all</button>` : ''}</div>
      <form data-form="subject" class="stack" style="gap:8px">
        <input name="name" placeholder="New subject, e.g. Biology" required maxlength="40" aria-label="New subject name">
        <div class="row" style="gap:8px;flex-wrap:nowrap"><input type="color" name="color" value="${nextColor()}" title="Subject color" aria-label="Subject color">
        <select name="type" title="What kind of studying does this subject need?" aria-label="Kind of studying" class="grow">${typeOptions('memorization')}</select>
        <button class="btn primary" title="Add subject">${ic('plus', 15, 2.4)} Add</button></div>
        <label class="f">Exam date (optional, the Method Coach counts down to it)<input type="date" name="exam" min="${t}"></label>
      </form>
      <ul class="subjs scroll mt">${S.subjects.map(subjectCard).join('') || `<li class="empty-box">${ic('book', 28, 1.6)}<b>No subjects yet</b><span class="small muted">Subjects group your tasks, set their color on the timetable, and tell the coach how to study them.</span></li>`}</ul>
    </div>
    <div class="card col"><div class="row between"><h2>Tasks${UI.taskSubject ? ` · <span style="color:${subj(UI.taskSubject).color}">${esc(subj(UI.taskSubject).name)}</span>` : ''}</h2>
        ${doneN ? `<button class="btn sm ghost" data-action="clearDone">${ic('check', 14)} Clear ${doneN} completed</button>` : ''}</div>
      ${S.subjects.length ? `<form data-form="task" class="row end">
        <label class="f grow" style="flex-basis:200px">Task<input name="title" placeholder="e.g. Problem set 4" required maxlength="80"></label>
        <label class="f">Subject<select name="subjectId" required>${subjOptions(UI.taskSubject || S.subjects[0].id)}</select></label>
        <label class="f">Deadline<input type="date" name="deadline" value="${ymd(addDays(new Date(), 3))}" min="${t}" required></label>
        <label class="f" style="width:84px">Est. hours<input type="number" name="hours" value="2" min="0.25" max="100" step="0.25" required></label>
        <label class="f">Priority<select name="priority">${prioOptions('med')}</select></label>
        <button class="btn primary">${ic('plus', 16, 2.4)} Add</button></form>`
        : '<p class="muted" style="margin:0">Add a subject on the left first, or use the quick-add box on the Dashboard.</p>'}
      <div class="row mt toolbar">
        <label class="search">${ic('search', 15)}<input type="search" data-input="taskSearch" value="${esc(UI.taskQuery || '')}" placeholder="Search tasks and notes" aria-label="Search tasks"></label>
        <select data-change="taskSort" aria-label="Sort tasks">${[['deadline', 'Sort: Deadline'], ['priority', 'Sort: Priority'], ['subject', 'Sort: Subject'], ['newest', 'Sort: Newest']].map(([k, v]) => `<option value="${k}" ${UI.taskSort === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <div class="seg">${TASK_FILTERS.map(([k, v]) => `<button class="${UI.taskFilter === k ? 'on' : ''}" data-action="taskFilter" data-k="${k}">${v}</button>`).join('')}</div>
      </div>
      <ul class="list scroll mt" id="taskList">${taskListHTML()}</ul>
    </div>
  </div></div>`;
}

/* ---------- Grade Tracker ---------- */
const GRADE_CATS = { exam: 'Exam', quiz: 'Quiz', activity: 'Activity / Lab', project: 'Project' };
const catOptions = sel => Object.entries(GRADE_CATS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
const letterFor = pct => (pct = round1(pct)) >= 97 ? '1.00 (A+)' : pct >= 93 ? '1.25 (A)' : pct >= 89 ? '1.50 (A-)' : pct >= 85 ? '1.75 (B+)' : pct >= 80 ? '2.00 (B)' : pct >= 75 ? '3.00 (Passed)' : '5.00 (Needs work)';
function vGrades() {
  const sid = UI.gradeSubject;
  const overall = overallGradeSummary();
  const atRisk = S.subjects.filter(s => { const i = subjectGradeSummary(s.id); return i.pct !== null && round1(i.pct) < PASS_PCT; }).length;
  const rows = S.grades
    .filter(g => !sid || g.subjectId === sid)
    .sort((a, b) => b.date.localeCompare(a.date));

  const gradeRow = g => {
    const s = subj(g.subjectId) || { name: 'General', color: '#888' };
    const pct = round1(gradePct(g)), sInfo = subjectGradeSummary(g.subjectId);
    if (UI.editGrade === g.id) {
      return `<tr><td colspan="7"><form data-form="editGrade" data-id="${g.id}" class="row end">
        <label class="f">Subject<select name="subjectId">${subjOptions(g.subjectId)}</select></label>
        <label class="f grow">Assessment<input name="title" value="${esc(g.title)}" required maxlength="80"></label>
        <label class="f">Type<select name="category">${catOptions(g.category)}</select></label>
        <label class="f" style="width:85px">Score<input type="number" name="score" value="${g.score}" min="0" step="any" required></label>
        <label class="f" style="width:85px">Out of<input type="number" name="maxScore" value="${g.maxScore}" min="1" step="any" required></label>
        <label class="f" style="width:85px">Weight %<input type="number" name="weight" value="${g.weight}" min="0" max="100" step="any"></label>
        <label class="f">Date<input type="date" name="date" value="${g.date}" required></label>
        <button class="btn primary sm">Save</button>
        <button type="button" class="btn sm" data-action="cancelGradeEdit">Cancel</button>
      </form></td></tr>`;
    }
    return `<tr>
      <td><span class="dot" style="background:${s.color};margin-right:6px"></span><span class="t">${esc(s.name)}</span></td>
      <td class="t">${esc(g.title)}</td>
      <td><span class="badge">${GRADE_CATS[g.category] || 'Grade'}</span></td>
      <td>${g.score} / ${g.maxScore}</td>
      <td><span class="badge ${pct >= PASS_PCT ? 'green' : 'red'}">${pct.toFixed(1)}%</span></td>
      <td class="muted">${g.weight ? g.weight + '%' : sInfo.weighted ? '<span title="This subject uses weights, so an entry with no weight is not counted. Edit it to give it a weight." style="color:var(--danger)">not counted</span>' : '—'}</td>
      <td style="white-space:nowrap;text-align:right">
        <button class="btn icon" data-action="editGrade" data-id="${g.id}" title="Edit">${ic('edit', 15)}</button>
        <button class="btn icon del" data-action="delGrade" data-id="${g.id}" title="Delete">${ic('x', 15)}</button>
      </td>
    </tr>`;
  };

  return header('Track', 'Grade Tracker', 'Log quizzes, exams, activities, and projects per subject. If you enter weights (they add up to 100% at most), only weighted entries count and the tracker shows what you still need to pass. With no weights, every entry counts equally.') + `
  <div class="sumrow fade">
    <div class="sumchip static">${ic('trophy', 18)}<b>${overall.pct !== null ? overall.pct.toFixed(1) + '%' : '—'}</b><span>overall standing</span></div>
    <div class="sumchip static">${ic('sparkle', 18)}<b>${overall.pct !== null ? letterFor(overall.pct).split(' ')[0] : '—'}</b><span>${overall.pct !== null ? letterFor(overall.pct).replace(/^\S+\s*/, '') : 'no grades yet'}</span></div>
    <div class="sumchip static">${ic('tasks', 18)}<b>${rows.length}</b><span>${sid ? 'filtered entries' : 'logged scores'}</span></div>
    <div class="sumchip static ${atRisk ? 'warn' : ''}">${ic('alert', 18)}<b>${atRisk}</b><span>${atRisk === 1 ? 'subject' : 'subjects'} below ${PASS_PCT}%</span></div>
  </div>

  <div class="card mt fade">
    <h2>Add grade entry</h2>
    ${S.subjects.length ? `<form data-form="grade" class="row end">
      <label class="f">Subject<select name="subjectId" required>${subjOptions(sid || S.subjects[0].id)}</select></label>
      <label class="f grow" style="flex-basis:180px">Assessment<input name="title" placeholder="e.g. Midterm Exam" required maxlength="80"></label>
      <label class="f">Type<select name="category">${catOptions('exam')}</select></label>
      <label class="f" style="width:90px">Score<input type="number" name="score" placeholder="45" min="0" step="any" required></label>
      <label class="f" style="width:90px">Out of<input type="number" name="maxScore" value="50" min="1" step="any" required></label>
      <label class="f" style="width:95px">Weight %<input type="number" name="weight" value="0" min="0" max="100" step="any" title="Optional weight percentage (0 = equal average)"></label>
      <label class="f">Date<input type="date" name="date" value="${today()}" required></label>
      <button class="btn primary">${ic('plus', 16, 2.4)} Add</button>
    </form>` : '<p class="muted" style="margin:0">Add a subject on the Subjects &amp; Tasks page first.</p>'}
  </div>

  <div class="grid g3 mt fade">
    ${S.subjects.map(s => {
      const info = subjectGradeSummary(s.id);
      return `<div class="mcard" style="border-left:4px solid ${s.color}">
        <div class="row between"><div class="t">${esc(s.name)}</div><span class="badge">${info.weighted ? 'Weighted' : 'Average'}</span></div>
        <div style="font-family:var(--display);font-size:${info.pct !== null ? 28 : 18}px;font-weight:600;margin:8px 0 4px">${info.pct !== null ? info.pct.toFixed(1) + '%' : 'No scores yet'}</div>
        <div class="small muted">${info.count} ${info.count === 1 ? 'entry' : 'entries'}${info.weighted ? ` · ${round1(info.totalWeight)}% of 100% weight logged` : ''}</div>
        ${info.ignored ? `<div class="small" style="color:var(--danger);margin-top:4px">${plural(info.ignored, 'entry')} without a weight not counted</div>` : ''}
        ${info.need !== null ? `<div class="small" style="margin-top:6px">${info.need <= 0 ? `<b style="color:var(--success,#5fb37c)">Pass secured</b>: ${PASS_PCT}% is already guaranteed.` : info.need > 100 ? `<b style="color:var(--danger)">Passing is out of reach</b> with the ${round1(100 - info.totalWeight)}% left.` : `To reach ${PASS_PCT}%: average <b>${round1(info.need)}%</b> on the remaining ${round1(100 - info.totalWeight)}%.`}</div>` : ''}
      </div>`;
    }).join('')}
  </div>

  <div class="card mt fade">
    <div class="row between" style="margin-bottom:12px">
      <h2 style="margin:0">Recorded scores</h2>
      <select data-change="gradeSubject" aria-label="Filter grades by subject">${subjOptions(sid, 'All subjects')}</select>
    </div>
    ${rows.length ? `<div class="tt-wrap"><table>
      <tr><th>Subject</th><th>Assessment</th><th>Type</th><th>Score</th><th>Standing</th><th>Weight</th><th></th></tr>
      ${rows.map(gradeRow).join('')}
    </table></div>` : '<p class="muted" style="margin:0">No grade entries yet. Add your first quiz or exam above.</p>'}
  </div>`;
}

/* ---------- Timetable ---------- */
const studyPrefsForm = () => {
  const st = S.settings, opt = (vals, cur, fmt = v => v) => vals.map(v => `<option value="${v}" ${+cur === v ? 'selected' : ''}>${fmt(v)}</option>`).join('');
  return `<form data-form="studySettings" class="stack">
    <div class="row"><label class="f grow">Earliest study time<input type="time" name="dayStart" value="${st.dayStart}" required></label>
      <label class="f grow">Latest study time<input type="time" name="dayEnd" value="${st.dayEnd}" required></label></div>
    <div class="row"><label class="f grow">Block length<select name="block">${opt([25, 30, 45, 50, 60, 90], st.block, v => v + ' min')}</select></label>
      <label class="f grow">Break<select name="brk">${opt([5, 10, 15, 20], st.brk, v => v + ' min')}</select></label>
      <label class="f grow">Max hours/day<input type="number" name="maxDaily" value="${st.maxDaily}" min="0.5" max="14" step="0.5" required></label></div>
    <div><button class="btn primary">${ic('refresh', 16)} Save &amp; rebuild timetable</button></div></form>`;
};
/* Classes that repeat on several days are one entry: same name, time and subject */
function classGroups() {
  const m = new Map();
  [...S.classes].sort((a, b) => a.day - b.day).forEach(c => { const k = [c.label, c.start, c.end, c.subjectId].join('|'); (m.get(k) || m.set(k, []).get(k)).push(c); });
  return [...m.values()].sort((a, b) => a[0].day - b[0].day || a[0].start.localeCompare(b[0].start));
}
function vTimetable() {
  const plan = S.plan || { blocks: [], warnings: [] };
  const studyMin = plan.blocks.reduce((a, b) => a + b.end - b.start, 0);
  const hidden = S.classes.filter(c => toMin(c.end) <= toMin(S.settings.dayStart) || toMin(c.start) >= toMin(S.settings.dayEnd)).length;
  return `<div class="no-print">${header('Plan', 'Timetable', 'Enter your fixed classes. StudyFlow finds the free gaps in your week and fills them with study blocks, putting the closest deadlines first. The plan updates by itself whenever you change a task or class.')}</div>
  <div class="grid g2 no-print fade">
    <div class="card"><h2>1. Your class schedule</h2>
      <form data-form="cls" class="stack">
        <div class="daypick">${DAYS.map((d, i) => `<label><input type="checkbox" name="day" value="${i}"><span>${d}</span></label>`).join('')}</div>
        <div class="row"><input name="label" placeholder="Class name" class="grow" maxlength="40">
          <select name="subjectId" title="Link to a subject (for color)">${subjOptions('', 'No subject')}</select></div>
        <div class="row end"><label class="f">Start<input type="time" name="start" value="08:00" required></label>
          <label class="f">End<input type="time" name="end" value="09:30" required></label>
          <button class="btn primary">${ic('plus', 16, 2.4)} Add class</button></div>
      </form>
      <ul class="list mt" style="max-height:260px;overflow:auto">${classGroups().map(g => { const c = g[0], s = subj(c.subjectId), days = g.map(x => +x.day).sort((a, b) => a - b);
        if (UI.editClass === c.id) return `<li style="display:block"><form data-form="editClass" data-id="${c.id}" class="stack">
          <div class="daypick">${DAYS.map((d, i) => `<label><input type="checkbox" name="day" value="${i}" ${days.includes(i) ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
          <div class="row"><input name="label" value="${esc(c.label)}" class="grow" maxlength="40" aria-label="Class name"><select name="subjectId" aria-label="Subject">${subjOptions(c.subjectId, 'No subject')}</select></div>
          <div class="row end"><label class="f">Start<input type="time" name="start" value="${c.start}" required></label><label class="f">End<input type="time" name="end" value="${c.end}" required></label>
            <button class="btn primary sm">Save</button><button type="button" class="btn sm" data-action="cancelClassEdit">Cancel</button></div></form></li>`;
        return `<li><span class="dot" style="background:${s ? s.color : '#888'}"></span><div class="grow"><div class="t">${esc(c.label)}</div>
        <div class="small muted">${days.map(i => DAYS[i]).join(' · ')} · ${fmt12(toMin(c.start))} – ${fmt12(toMin(c.end))}</div></div>
        <button class="btn icon" data-action="editClass" data-id="${c.id}" title="Edit class" aria-label="Edit ${esc(c.label)}">${ic('edit', 15)}</button>
        <button class="btn icon del" data-action="delClass" data-id="${c.id}" title="Remove class (all days)" aria-label="Remove ${esc(c.label)}">${ic('x', 16)}</button></li>`; }).join('') || '<li class="empty">No classes yet. Pick the days, then add a class.</li>'}</ul>
    </div>
    <div class="card"><h2>2. Study preferences</h2>${studyPrefsForm()}
      <div class="tip">${ic('bulb', 18)}<span class="small">Give each subject its own color to personalize the timetable. Click any study block to jump straight into a focus session.</span></div>
    </div>
  </div>
  <div class="card mt fade">
    <div class="row between" style="margin-bottom:14px"><div><h2 style="margin:0">Your week</h2>
      <div class="small muted">${plural(plan.blocks.length, 'study block')} · ${fmtMin(studyMin)} planned</div></div>
      <div class="row no-print"><button class="btn sm" data-action="print">${ic('print', 15)} Print</button></div></div>
    ${plan.warnings.map(w => `<div class="warn no-print">${ic('alert', 17)}<span>${esc(w)}</span></div>`).join('')}
    ${vGrid()}
    ${hidden ? `<div class="small muted mt">${plural(hidden, 'class')} fall${hidden === 1 ? 's' : ''} outside your study window (${fmt12(toMin(S.settings.dayStart))} – ${fmt12(toMin(S.settings.dayEnd))}), so ${hidden === 1 ? 'it isn’t' : 'they aren’t'} drawn here. ${hidden === 1 ? 'It still appears' : 'They still appear'} on the Dashboard.</div>` : ''}
    <div class="legend mt">${S.subjects.map(s => `<span><i class="dot" style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}<span><i class="dot" style="background:var(--panel3);border:1px solid var(--border-strong)"></i>Class (tinted)</span></div>
  </div>`;
}
function vGrid() {
  const st = S.settings, ws = toMin(st.dayStart), we = toMin(st.dayEnd), PX = 0.9, H = Math.max(60, (we - ws) * PX);
  const from = new Date(), t = today(), firstHour = Math.ceil(ws / 60) * 60;
  const lines = `background-image:repeating-linear-gradient(to bottom,var(--border) 0 1px,transparent 1px ${60 * PX}px);background-position:0 ${(firstHour - ws) * PX}px`;
  let times = ''; for (let m = firstHour; m <= we; m += 60) times += `<span style="top:${(m - ws) * PX}px">${fmt12(m).replace(':00', '')}</span>`;
  const pos = (s, e) => { const a = Math.max(s, ws), b = Math.min(e, we); return b > a ? `top:${(a - ws) * PX}px;height:${(b - a) * PX - 2}px` : null; };
  let head = '<div></div>', cols = `<div class="tt-times" style="height:${H}px">${times}</div>`;
  for (let d = 0; d < 7; d++) {
    const date = addDays(from, d), ds = ymd(date), wd = weekday(date), isT = ds === t;
    head += `<div class="tt-h ${isT ? 'today' : ''}">${isT ? 'Today' : DAYS[wd]}<small>${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></div>`;
    let inner = '';
    S.classes.filter(c => +c.day === wd).forEach(c => {
      const p = pos(toMin(c.start), toMin(c.end)); if (!p) return; const s = subj(c.subjectId), col = s ? s.color : '#8a8079';
      inner += `<div class="blk cls" style="${p};background-color:${col}2e;border-left-color:${col}" title="${esc(c.label)} (class)"><b>${esc(c.label)}</b>${fmt12(toMin(c.start))}</div>`;
    });
    (S.plan?.blocks || []).filter(b => b.date === ds).forEach(b => {
      const tk = taskById(b.taskId); if (!tk) return; const p = pos(b.start, b.end); if (!p) return; const s = subj(tk.subjectId) || { color: '#d9a441', name: '' };
      inner += `<div class="blk" data-action="focusTask" data-id="${tk.id}" style="${p};background-color:${s.color};color:${textOn(s.color)}" title="Study: ${esc(tk.title)} (${fmt12(b.start)}–${fmt12(b.end)}). Click to focus."><b>${esc(tk.title)}</b>${fmt12(b.start)} · ${esc(s.name)}</div>`;
    });
    cols += `<div class="tt-col ${isT ? 'today' : ''}" style="height:${H}px;${lines}">${inner}</div>`;
  }
  return `<div class="tt-wrap"><div class="tt">${head}${cols}</div></div>`;
}

/* ---------- Focus timer ---------- */
function vFocus() {
  const p = S.settings.pomo, pending = pendingTasks(), brk = P.mode !== 'focus';
  if (P.taskId && !pending.some(t => t.id === P.taskId)) { P.taskId = ''; persistTimer(); }
  const todayS = S.sessions.filter(s => s.date === today()).sort((a, b) => (b.at || 0) - (a.at || 0));
  const num = (k, lbl, min, max) => `<label class="f grow">${lbl}<input type="number" data-change="pomoSetting" data-k="${k}" value="${p[k]}" min="${min}" max="${max}" step="${k === 'every' ? 1 : 0.1}"></label>`;
  return header('Study', 'Focus Timer', `Pomodoro technique: focus, take a short break, and repeat, with a long break every ${p.every} rounds. Focus minutes count toward your progress and ${esc(mascotName())}’s XP, and come off the remaining time of the task you pick.`) + `
  <div class="grid g2 top fade">
    <div class="stack">
    <div class="card center" style="padding:26px">
      <div class="seg">${Object.keys(MODE_LABEL).map(m => `<button class="${P.mode === m ? 'on' : ''}" data-action="pMode" data-mode="${m}">${MODE_LABEL[m]}</button>`).join('')}</div>
      <div class="ring"><svg viewBox="0 0 240 240"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color:${brk ? '#9ad09a' : 'var(--accent-hi)'}"/><stop offset="1" style="stop-color:${brk ? '#4f8a52' : 'var(--accent2)'}"/></linearGradient></defs>
        <circle cx="120" cy="120" r="110" class="track"/>
        <circle id="ringFg" cx="120" cy="120" r="110" class="fg" stroke="url(#rg)" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C * (1 - P.left / P.total)}"/></svg>
        <div class="ring-in"><div class="eyebrow" style="margin-bottom:8px">${MODE_LABEL[P.mode]}</div><div id="pTime" class="ptime">${mmss(P.left)}</div><div class="muted small" style="margin-top:10px">${P.mode === 'focus' ? `Round ${P.cycle % p.every + 1} of ${p.every}` : 'Stretch, and drink some water'}</div></div></div>
      <div class="row center">${P.running ? `<button class="btn primary lg" data-action="pPause">${ic('pause', 18, 2.6)} Pause</button>` : `<button class="btn primary lg" data-action="pStart">${ic('play', 18, 2.2)} ${P.left < P.total ? 'Resume' : 'Start'}</button>`}
        <button class="btn lg" data-action="pReset" title="Reset">${ic('reset', 18)}</button><button class="btn lg" data-action="pSkip" title="Skip to next">${ic('skip', 18)}</button></div>
      ${brk ? `<div style="margin-top:12px"><button class="btn sm" data-action="openRush">${ic('sparkle', 14)} Break icebreaker: Coffee Rush</button></div>` : ''}
      ${P.preset ? `<div><span class="preset">Coach preset: ${P.preset.focus}/${P.preset.short} min <button class="btn icon" data-action="clearPreset" title="Back to my settings">${ic('x', 14)}</button></span></div>` : ''}
      <label class="f" style="margin-top:22px;text-align:left">Working on
        <select data-change="pomoTask"><option value="">General study (no specific task)</option>${pending.map(t => `<option value="${t.id}" ${t.id === P.taskId ? 'selected' : ''}>${esc(t.title)} · ${esc((subj(t.subjectId) || {}).name || '')}</option>`).join('')}</select></label>
    </div>
    <div class="card"><div class="row between"><h2>${ic('note', 17)} Scratchpad</h2><span class="small muted" id="padSaved"></span></div>
      <textarea class="pad" rows="4" data-input="scratch" placeholder="Quick notes, links, things to ask the teacher…" aria-label="Scratchpad">${esc(S.scratch)}</textarea></div>
    </div>
    <div class="stack">
      <div class="card"><h2>Timer lengths (minutes)</h2><div class="row">${num('focus', 'Focus', 0.1, 120)}${num('short', 'Short break', 0.1, 60)}${num('long', 'Long break', 0.1, 60)}${num('every', 'Long break every', 2, 10)}</div>
        <div class="mt">${sw('autoBreak', p.autoBreak, 'Start breaks automatically')}${sw('dndAuto', S.settings.dnd.auto, 'Do Not Disturb during focus', `${esc(mascotName())} and pop-ups stay quiet while you focus`)}</div></div>
      <div class="card"><h2>Today’s sessions</h2><ul class="list">${todayS.map(s => { const tk = taskById(s.taskId), sb = subj(s.subjectId);
        return `<li><span class="small muted" style="width:72px">${s.at ? fmtClock(s.at) : ''}</span><span class="dot" style="background:${sb ? sb.color : '#888'}"></span><span class="grow t">${tk ? esc(tk.title) : 'General study'}</span><span class="badge">${s.minutes < 1 ? Math.round(s.minutes * 60) + 's' : fmtMin(s.minutes)}</span></li>`; }).join('') || '<li class="empty">No sessions yet today. Press Start!</li>'}</ul></div>
      <div class="card">${weekChart()}</div>
    </div>
  </div>`;
}
function weekChart() {
  const now = new Date(), t = today();
  const days = [...Array(7)].map((_, i) => { const d = addDays(now, i - 6), ds = ymd(d); return { ds, lbl: DAYS[weekday(d)], m: sum(S.sessions.filter(s => s.date === ds), 'minutes') }; });
  const max = Math.max(30, ...days.map(d => d.m));
  return `<h2>Focus time, last 7 days <span class="small muted" style="font-weight:500">· ${fmtMin(sum(days, 'm'))} total</span></h2>
    <div class="chart">${days.map(d => `<div class="c ${d.ds === t ? 't' : ''}" title="${fmtMin(d.m)}">${d.m ? fmtMin(d.m) : ''}<i style="height:${d.m / max * 100}%"></i>${d.ds === t ? 'Today' : d.lbl}</div>`).join('')}</div>`;
}

/* ---------- Flashcards ---------- */
const BOX_COLORS = ['#e0705d', '#e3a53c', '#d9c94a', '#9ac46a', '#79b779'];
function vCards() {
  if (UI.review) return vReview();
  if (UI.paste) return vPaste();
  const sid = UI.cardSubject, cards = S.cards.filter(c => !sid || c.subjectId === sid), due = cards.filter(c => c.due <= today());
  const size = S.settings.cards.sessionSize, n = size ? Math.min(size, due.length) : due.length;
  const boxInfo = ['New / missed', 'Back in 1 day', 'Back in 3 days', 'Back in 7 days', 'Mastered'];
  const row = c => UI.editCard === c.id
    ? `<tr><td colspan="6"><form data-form="editCard" data-id="${c.id}" class="row"><input name="front" value="${esc(c.front)}" required class="grow"><input name="back" value="${esc(c.back)}" required class="grow"><select name="subjectId">${subjOptions(c.subjectId, 'No subject')}</select><button class="btn primary sm">Save</button><button type="button" class="btn sm" data-action="cancelEdit">Cancel</button></form></td></tr>`
    : `<tr><td class="t">${esc(c.front)}</td><td class="muted">${esc(c.back)}</td><td class="small">${(subj(c.subjectId) || {}).name ? `<span class="dot" style="background:${subj(c.subjectId).color};margin-right:5px"></span>${esc(subj(c.subjectId).name)}` : '<span class="muted">None</span>'}</td><td><span class="dot" style="background:${BOX_COLORS[c.box - 1]};margin-right:6px"></span>${c.box}</td><td>${c.due <= today() ? '<span class="badge orange">Due</span>' : esc(parseYmd(c.due).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn icon" data-action="editCard" data-id="${c.id}" title="Edit">${ic('edit', 15)}</button><button class="btn icon del" data-action="delCard" data-id="${c.id}" title="Delete">${ic('x', 15)}</button></td></tr>`;
  return header('Study', 'Flashcards', 'Spaced repetition with the Leitner system. When you get a card right, it moves up a box and comes back later (after 1, 3, 7, 14, then 30 days). When you miss it, it drops back to Box 1 and you see it again today.') + `
  <div class="row fade" style="margin-bottom:18px"><select data-change="cardSubject" aria-label="Filter by subject">${subjOptions(sid, 'All subjects')}</select>
    <button class="btn primary" data-action="startReview" ${due.length ? '' : 'disabled'}>${ic('play', 15, 2.2)} Review ${n ? plural(n, 'card') : '(none due)'}${due.length > n ? ` of ${due.length}` : ''}</button>
    <button class="btn" data-action="openPaste">${ic('sparkle', 16)} Paste notes → cards</button></div>
  <div class="boxes fade">${[1, 2, 3, 4, 5].map(b => `<div class="box" style="--bc:${BOX_COLORS[b - 1]}"><div class="bl">BOX ${b}</div><div class="num">${cards.filter(c => c.box === b).length}</div><div class="small muted">${boxInfo[b - 1]}</div></div>`).join('')}</div>
  <div class="card mt fade"><h2>Add a card</h2>
    <form data-form="card" class="row"><input name="front" placeholder="Front (question or term)" class="grow" required maxlength="300">
      <input name="back" placeholder="Back (answer or definition)" class="grow" required maxlength="500">
      <select name="subjectId">${subjOptions(sid, 'No subject')}</select><button class="btn primary">${ic('plus', 16, 2.4)} Add</button></form></div>
  <div class="card mt fade"><details ${cards.length && cards.length <= 12 || UI.editCard ? 'open' : ''}><summary>All cards (${cards.length})</summary>
    ${cards.length ? `<table class="mt"><tr><th>Front</th><th>Back</th><th>Subject</th><th>Box</th><th>Next review</th><th></th></tr>${cards.map(row).join('')}</table>` : '<p class="muted">No cards yet. Add one above, or paste your notes.</p>'}</details></div>`;
}
function vReview() {
  const R = UI.review;
  R.queue = R.queue.filter(id => S.cards.some(c => c.id === id));   // cards that no longer exist (reset, import) are dropped
  if (!R.queue.length) { const pctR = R.total ? Math.round(R.correct / R.total * 100) : 0; return `
    <div class="card center fade" style="max-width:560px;margin:30px auto;padding:34px">
      ${mascotOn() ? `<div class="bob" style="display:inline-block">${shrimpSVG('excited', stage(), 130)}</div>` : `<div class="itile" style="margin:auto;width:64px;height:64px">${ic('trophy', 30)}</div>`}
      <h1 style="margin-top:12px">Encore!</h1>
      <p style="font-size:17px;margin:6px 0">You reviewed <b>${plural(R.total, 'card')}</b>, and got <b>${R.correct}</b> right on the first try.</p>
      <div class="bar thick" style="margin:16px 0"><i style="width:${pctR}%"></i></div>
      <p class="muted small">Cards you missed came back until you got them right. Every card returns on its own schedule. +${R.reviews * 2} XP</p>
      <button class="btn primary lg" data-action="endReview">Back to flashcards</button></div>`; }
  const c = S.cards.find(x => x.id === R.queue[0]), s = subj(c.subjectId), doneN = R.total - new Set(R.queue).size;
  return `
  <div class="row between fade"><div><div class="eyebrow">Review session</div><div class="small muted" style="margin-top:2px">${R.queue.length} left · ${R.correct} correct on first try</div></div>
    <button class="btn sm" data-action="endReview">${ic('x', 14)} End</button></div>
  <div class="bar thick mt"><i style="width:${doneN / R.total * 100}%"></i></div>
  <div class="flip ${R.flipped ? 'on' : ''}" data-action="flip">
    <div class="flip-in">
      <div class="face"><span class="tag" style="color:${BOX_COLORS[c.box - 1]}">Box ${c.box}${s ? ' · ' + esc(s.name) : ''}</span>${esc(c.front)}<span class="hint">Click or press Space to flip</span></div>
      <div class="face back"><span class="tag">Answer</span><div class="q">${esc(c.front)}</div><div class="a">${esc(c.back)}</div><span class="hint">Did you get it right?</span></div>
    </div>
  </div>
  <div class="grade"><button class="btn bad lg" data-action="grade" data-ok="0">${ic('x', 18, 2.6)} Missed it<kbd>1</kbd></button><button class="btn success lg" data-action="grade" data-ok="1">${ic('check', 18, 2.8)} Got it<kbd>2</kbd></button></div>`;
}
const EXAMPLE_NOTES = `Mitochondria - the powerhouse of the cell; produces ATP
Ribosome: site of protein synthesis
Osmosis = movement of water across a semi-permeable membrane
Q: What are the 4 bases of DNA?
A: Adenine, Thymine, Guanine, Cytosine
Photosynthesis is the process plants use to turn light into chemical energy. The nucleus is the control center of the cell.`;
function vPaste() {
  const Pp = UI.paste, on = Pp.items ? Pp.items.filter(i => i.on).length : 0;
  return header('Flashcards', 'Paste notes → flashcards', 'Paste your notes and StudyFlow turns them into cards. It recognizes “term: definition”, “term - definition”, Q:/A: pairs, and sentences like “X is Y”. You check the cards before saving.') + `
  <div class="card stack fade">
    <div class="row end"><label class="f">Save to subject<select data-change="pasteSubject">${subjOptions(Pp.subjectId, 'No subject')}</select></label>
      <button class="btn sm" data-action="pasteExample">${ic('paste', 15)} Use example notes</button></div>
    <textarea data-input="pasteText" rows="8" placeholder="Paste your notes here, one idea per line…">${esc(Pp.text)}</textarea>
    <div class="row"><button class="btn primary" data-action="parse">${ic('sparkle', 16)} Generate cards</button><button class="btn" data-action="cancelPaste">Cancel</button></div>
  </div>
  ${Pp.items ? `<div class="card mt fade"><div class="row between"><h2 style="margin:0">Preview: ${on} of ${Pp.items.length} selected</h2>
      <button class="btn success" data-action="savePaste" ${on ? '' : 'disabled'}>${ic('check', 16, 2.6)} Add ${plural(on, 'card')}</button></div>
    ${Pp.items.length ? `<ul class="list pv mt">${Pp.items.map((it, i) => `<li><input type="checkbox" data-change="pasteOn" data-i="${i}" ${it.on ? 'checked' : ''} style="margin-top:11px" aria-label="Include card ${i + 1}">
      <input type="text" data-input="pasteField" data-i="${i}" data-k="front" value="${esc(it.front)}" aria-label="Front">
      <input type="text" data-input="pasteField" data-i="${i}" data-k="back" value="${esc(it.back)}" aria-label="Back">
      <span class="badge" style="margin-top:10px">${it.how}</span></li>`).join('')}</ul>`
      : '<p class="muted">No cards found. Try one idea per line, like “Term: definition”.</p>'}</div>` : ''}`;
}

/* ---------- Method Coach & Motivation ---------- */
function motivationCard() {
  const q = currentQuote(UI.quoteOffset || 0);
  return `<div class="card mt fade">
    <div class="row between" style="margin-bottom:8px">
      <div class="eyebrow" style="margin:0">Quote of the day</div>
      <div class="row" style="gap:6px">
        <button class="btn sm ghost" data-action="nextQuote" title="Show another quote">${ic('refresh', 14)} Next quote</button>
        <button class="btn sm primary" data-action="dashFocus">${ic('play', 14)} Start focus</button>
      </div>
    </div>
    <blockquote style="margin:6px 0;font-family:var(--display);font-style:italic;font-size:19px">“${esc(q.text)}”</blockquote>
    <div class="small muted">— ${esc(q.author || mascotName())}${q.id ? ` · <a href="#" data-action="delQuote" data-id="${q.id}">Delete this quote</a>` : ''}</div>
    <form data-form="addQuote" class="row mt" style="gap:8px">
      <input name="text" placeholder="Add your own study quote or exam reminder…" required maxlength="160" class="grow" aria-label="Custom study quote">
      <button class="btn sm">${ic('plus', 14, 2.4)} Save quote</button>
    </form>
  </div>`;
}
function recoContext() {
  const s = subj(UI.recoSubject) || S.subjects[0] || null;
  const type = s ? s.type : UI.recoType;
  const pend = s ? pendingTasks().filter(t => t.subjectId === s.id) : [];
  const taskDays = pend.length ? daysBetween(today(), pend[0].deadline) : null;   // negative = overdue
  const examDays = s && s.exam && daysBetween(today(), s.exam) >= 0 ? daysBetween(today(), s.exam) : null;   // the exam date counts too
  const days = taskDays === null ? examDays : examDays === null ? taskDays : Math.min(taskDays, examDays);
  const viaExam = examDays !== null && days === examDays;
  const remaining = pend.reduce((a, t) => a + remainingMin(t), 0);
  return { s, type, pend, days, viaExam, remaining, plan: recommend(type, days, UI.recoFocus, remaining) };
}
function vMethods() {
  const { s, type, days, viaExam, remaining, plan } = recoContext();
  const due = s ? dueCards(s.id).length : dueCards().length;
  const mtile = k => `<div class="itile ${METHODS[k].tone}">${ic(METHODS[k].icon, 20)}</div>`;
  return header('Study', 'Method Coach', 'Not sure how to study? Pick a subject. The coach checks what kind of subject it is, how close your next deadline is, and how long you can focus, then suggests a method and opens the right tool.') + `
  <div class="card fade"><div class="row">
    ${S.subjects.length ? `<label class="f grow">Subject<select data-change="recoSubject">${subjOptions(s ? s.id : '')}</select></label>`
      : `<label class="f grow">Subject type<select data-change="recoType">${typeOptions(type)}</select></label>`}
    <label class="f grow">Your attention span<select data-change="recoFocus">${[['short', 'Short: I get distracted easily'], ['normal', 'Normal'], ['long', 'Long: I can focus for a while']].map(([k, v]) => `<option value="${k}" ${k === UI.recoFocus ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  </div></div>
  <div class="card mt fade">
    <div class="row between"><h2 style="margin:0">Your plan for ${s ? esc(s.name) : TYPE_LABEL[type]}</h2><span class="badge">${TYPE_LABEL[type]}${days !== null ? ` · ${viaExam ? 'exam' : 'deadline'} ${days < 0 ? plural(-days, 'day') + ' overdue' : days === 0 ? 'today' : 'in ' + plural(days, 'day')}` : ''}</span></div>
    <div class="grid g3 mt">${plan.methods.map(k => { const m = METHODS[k]; return `<div class="mcard">${mtile(k)}<div class="t" style="margin-top:10px">${m.name}</div><div class="small muted" style="margin-top:4px">${k === 'pomodoro' ? `Use ${plan.pomo.focus}-minute focus blocks with ${plan.pomo.short}-minute breaks.` : m.what}</div><div class="small" style="margin-top:6px"><b>Why:</b> ${esc(plan.reasons[k] || m.why)}</div></div>`; }).join('')}</div>
    <div class="tip">${ic('bulb', 18)}<span>${esc(plan.tip)}</span></div>
    ${remaining ? `<p style="margin:0 0 16px">You have about <b>${fmtMin(remaining)}</b> of work left in this subject, which is roughly <b>${plural(Math.ceil(remaining / plan.pomo.focus), 'focus session')}</b> of ${plan.pomo.focus} minutes.</p>` : ''}
    <div class="row"><button class="btn primary" data-action="applyReco">${ic('play', 15, 2.2)} Start a ${plan.pomo.focus}/${plan.pomo.short} focus session</button>
      ${plan.tools.includes('cards') ? `<button class="btn" data-action="recoCards">${ic('cards', 16)} Review flashcards (${due} due)</button>` : ''}
      ${plan.tools.includes('paste') ? `<button class="btn" data-action="recoPaste">${ic('sparkle', 16)} Turn my notes into cards</button>` : ''}</div>
  </div>
  ${motivationCard()}
  <h2 style="margin-top:30px">Method library</h2>
  <div class="grid g3 fade">${Object.keys(METHODS).map(k => { const m = METHODS[k]; return `<div class="card">${mtile(k)}<div class="t" style="margin-top:12px">${m.name}</div><p class="small" style="margin:6px 0">${m.what}</p><p class="small muted" style="margin:0"><b>Why it works:</b> ${m.why}</p></div>`; }).join('')}</div>`;
}

/* ---------- Settings ---------- */
function vSettings() {
  const st = S.settings, p = st.pomo, m = st.mascot, d = st.dnd;
  const seg = (change, cur, opts) => `<div class="seg">${opts.map(([k, v]) => `<button class="${cur === k ? 'on' : ''}" data-action="${change}" data-k="${k}">${v}</button>`).join('')}</div>`;
  const sec = (id, icon, title, body) => `<section id="set-${id}" class="card set-sec"><h2>${ic(icon, 18)} ${title}</h2>${body}</section>`;
  const num = (k, lbl, min, max, step = 0.5) => `<label class="f grow">${lbl}<input type="number" data-change="pomoSetting" data-k="${k}" value="${p[k]}" min="${min}" max="${max}" step="${step}"></label>`;
  const counts = `${plural(S.subjects.length, 'subject')}, ${plural(S.tasks.length, 'task')}, ${plural(S.classes.length, 'class')}, ${plural(S.grades.length, 'grade')}, ${plural(S.cards.length, 'card')}, ${plural(S.sessions.length, 'focus session')}`;
  return header('Preferences', 'Settings', 'Make StudyFlow yours. Changes save automatically.') + `
  <div class="set-grid fade">
    <div class="set-nav">${[['look', 'Appearance'], ['study', 'Study schedule'], ['timer', 'Focus timer'], ['cards', 'Flashcards'], ['buddy', 'Study buddy'], ['music', 'Music'], ['dnd', 'Do Not Disturb'], ['data', 'Data & storage'], ['about', 'About']].map(([k, v]) => `<a href="#set-${k}" data-action="jump" data-id="set-${k}">${v}</a>`).join('')}</div>
    <div>
      ${sec('look', 'palette', 'Appearance', `
        <div class="row between"><span><b>Mood</b><div class="small muted">Midnight is the dark jazz-club look; Daylight is the warm, light version.</div></span>
          ${seg('setTheme', st.theme, [['midnight', 'Midnight'], ['daylight', 'Daylight'], ['system', 'Match device']])}</div>
        <div class="row between mt"><span><b>Text size</b></span>${seg('setFont', st.fontSize, [['normal', 'Normal'], ['large', 'Large']])}</div>
        <div class="mt">${sw('scene', st.scene !== false, 'Coffee-shop background', 'A café scene behind the app: rainy city window at night, sunny morning in Daylight')}
        ${sw('reduceMotion', st.reduceMotion, 'Reduce motion', 'Turns off animations such as the card flip, the rain, the steam and the shrimp bobbing')}</div>`)}
      ${sec('study', 'calendar', 'Study schedule', `<p class="small muted" style="margin-top:-6px">Used by the auto timetable.</p><p style="margin:0 0 12px">${fmt12(toMin(st.dayStart))} – ${fmt12(toMin(st.dayEnd))} · ${st.block}-min blocks · ${st.brk}-min breaks · up to ${st.maxDaily} h a day</p><button class="btn sm" data-action="tab" data-tab="timetable">${ic('calendar', 14)} Change on the Timetable page</button>`)}
      ${sec('timer', 'timer', 'Focus timer', `
        <div class="row between" style="margin-bottom:14px"><span><b>Daily focus goal</b><div class="small muted">Shown on the Dashboard. Hit it to keep your streak meaningful.</div></span>
          <select data-change="dailyGoal">${[30, 45, 60, 90, 120, 180, 240].map(v => `<option value="${v}" ${+st.dailyGoal === v ? 'selected' : ''}>${fmtMin(v)}</option>`).join('')}</select></div>
        <div class="row">${num('focus', 'Focus (min)', 1, 120, 1)}${num('short', 'Short break (min)', 1, 60, 1)}${num('long', 'Long break (min)', 1, 60, 1)}${num('every', 'Long break every', 2, 10, 1)}</div>
        <div class="mt">${sw('autoBreak', p.autoBreak, 'Start breaks automatically', 'The break starts as soon as a focus session ends')}
        ${sw('autoFocus', p.autoFocus, 'Start the next focus session automatically', 'The next round starts as soon as a break ends')}
        ${sw('chime', p.chime, 'Chime when a session ends', 'A soft vibraphone chime')}</div>`)}
      ${sec('cards', 'cards', 'Flashcards', `
        <div class="row between"><span><b>Cards per review session</b><div class="small muted">Long sessions get tiring. Due cards that don’t fit wait for the next session.</div></span>
          <select data-change="sessionSize">${[[10, '10'], [20, '20'], [50, '50'], [0, 'All due cards']].map(([v, l]) => `<option value="${v}" ${+st.cards.sessionSize === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="mt">${sw('shuffle', st.cards.shuffle, 'Shuffle cards', 'Mix the order instead of hardest-first')}</div>`)}
      ${sec('buddy', 'shrimp', 'Study buddy', `
        <div class="row" style="gap:18px;flex-wrap:nowrap"><div class="bob">${shrimpSVG(mascotMood(), stage(), 80)}</div>
          <label class="f grow">Name<input data-change="mascotName" value="${esc(m.name)}" maxlength="16"></label></div>
        <div class="mt">${sw('mascotOn', m.on, `Show ${esc(mascotName())}`, 'The floating shrimp, the chat, and the level card')}
        ${sw('mascotVoice', m.voice, 'Talk out loud', 'Uses your browser’s built-in voice, so it works offline')}
        ${sw('mascotReactions', m.reactions, 'Reactions', 'Pop-up messages when you finish tasks, sessions or reviews')}</div>
        <button class="btn sm" data-action="testVoice">${ic('volume', 15)} Test voice</button>`)}
      ${sec('music', 'music', 'Music', `
        <div class="row"><span class="vinyl big ${Music.playing ? 'spin' : ''}"></span><div class="grow"><b>${esc(trackName())}</b><div class="small muted">${Music.playing ? 'Playing now' : 'Stopped'}</div></div>
          <button class="btn primary" data-action="musicToggle">${ic(Music.playing ? 'pause' : 'play', 16)} ${Music.playing ? 'Pause' : 'Play'}</button></div>
        <label class="f mt">Volume<input type="range" min="0" max="1" step="0.05" value="${st.music.volume}" data-input="musicVol"></label>
        <div class="mt"><b>Music source</b><div class="seg" style="margin-top:8px">${[['lounge', 'Midnight Lounge'], ['youtube', 'YouTube link']].map(([k, l]) => `<button class="${Music.track === k ? 'on' : ''}" data-action="musicTrack" data-id="${k}">${l}</button>`).join('')}</div></div>
        <label class="f mt">YouTube link (plays on loop)</label>${ytForm()}
        <p class="small muted"><b>Midnight Lounge</b> is the built-in track and the fallback: an original slow-jazz track (electric piano, walking bass, brushed drums, vibraphone, vinyl crackle) that your browser plays live, so it needs no internet and no audio file. A real recording such as John Coltrane’s <i>Ballads</i> is copyrighted and can’t be shipped with the project. <b>YouTube</b> plays any link on loop through YouTube’s own player in the bottom-left corner, so it needs internet and the Python server; if it can’t play, StudyFlow switches back to Midnight Lounge.</p>`)}
      ${sec('dnd', 'bellOff', 'Do Not Disturb', `
        <p class="small muted" style="margin:-6px 0 10px">While Do Not Disturb is on, ${esc(mascotName())} stays quiet (messages wait until it ends) and non-essential pop-ups are hidden.</p>
        <div class="row between"><span><b>Status</b><div class="small muted">${isDND() ? (d.until ? 'On until ' + fmtClock(d.until) : 'On until you turn it off') : 'Off'}</div></span>
          ${isDND() ? `<button class="btn" data-action="dndOff">Turn off</button>` : `<button class="btn primary" data-action="dndFor" data-id="60">Turn on for 1 hour</button>`}</div>
        <div class="mt">${sw('dndAuto', d.auto, 'Turn on automatically during focus sessions')}
        ${sw('dndChime', d.chime, 'Still play the timer chime', 'So you know when a session ends')}</div>`)}
      ${sec('data', 'server', 'Data & storage', `
        <dl class="kv"><dt>Saved to</dt><dd>${Store.mode === 'server' && !Store.failed ? 'Python back end (data/studyflow.json), plus a copy in this browser' : 'This browser (localStorage). Run <code>python server.py</code> to use the back end.'}</dd>
        <dt>Last server save</dt><dd>${Store.savedAt ? fmtClock(Store.savedAt) : '—'}</dd><dt>Contents</dt><dd>${counts}</dd></dl>
        <div class="row mt"><button class="btn sm" data-action="demo">${ic('sparkle', 15)} Load sample data</button><button class="btn sm" data-action="export">${ic('download', 15)} Export backup</button>
          <button class="btn sm" data-action="import">${ic('upload', 15)} Import backup</button><button class="btn sm danger" data-action="reset">Reset everything</button></div>`)}
      ${sec('about', 'book', 'About', `<dl class="kv"><dt>App</dt><dd>StudyFlow 3.0</dd><dt>Front end</dt><dd>HTML, CSS, JavaScript (no frameworks)</dd><dt>Back end</dt><dd>Python 3 (standard library), REST API, JSON file storage</dd><dt>Built with</dt><dd>Claude, as an AI-prompted project for CSCN16C</dd></dl>`)}
    </div>
  </div>`;
}