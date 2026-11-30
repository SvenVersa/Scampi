'use strict';
/* =========================================================
   mascot.js: Scampi, the jazzy orange shrimp
   - Drawn as SVG. Gains accessories as you level up (bow tie → fedora → music notes).
   - Moods: happy, excited, sleepy (no studying yet today), worried (overdue task).
   - Talks: speech bubbles with an animated mouth, plus an optional spoken voice
     (the browser's built-in speech synthesis, works offline).
   - Chat: rule-based (keyword matching + the app's own data). No AI service,
     no internet, no API key.
   ========================================================= */
const BUDDY = { open: false, msgs: [], bubble: '', bubbleT: 0, excitedUntil: 0, typing: false, talkingUntil: 0, unread: 0 };
const mascotName = () => S.settings.mascot.name || 'Scampi';
const mascotOn = () => S.settings.mascot.on !== false;
const stage = () => Math.min(4, levelFor(xpTotal()));

function shrimpSVG(mood = 'happy', stg = 1, size = 64) {
  const ink = '#1d1418';
  const eyes = {
    happy: `<circle cx="42" cy="22" r="7.5" fill="${ink}"/><circle cx="78" cy="22" r="7.5" fill="${ink}"/><circle cx="44.5" cy="19.5" r="2.4" fill="#fff"/><circle cx="80.5" cy="19.5" r="2.4" fill="#fff"/>`,
    excited: `<circle cx="42" cy="22" r="8" fill="#fff"/><circle cx="78" cy="22" r="8" fill="#fff"/><path d="M37 24q5-8 10 0M73 24q5-8 10 0" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    sleepy: `<circle cx="42" cy="22" r="7.5" fill="${ink}"/><circle cx="78" cy="22" r="7.5" fill="${ink}"/><path d="M34 22a8 8 0 0 1 16 0z" fill="#f2683a"/><path d="M70 22a8 8 0 0 1 16 0z" fill="#f2683a"/><path d="M34.5 22h15M70.5 22h15" stroke="${ink}" stroke-width="1.6"/>`,
    worried: `<circle cx="42" cy="23" r="7" fill="${ink}"/><circle cx="78" cy="23" r="7" fill="${ink}"/><circle cx="44" cy="21" r="2" fill="#fff"/><circle cx="80" cy="21" r="2" fill="#fff"/><path d="M33 11l11 4M87 11l-11 4" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/><path d="M95 40q4 6 0 9q-4-3 0-9z" fill="#8fd3ff"/>`
  }[mood];
  const closed = {
    happy: `<path d="M51 63q9 9 18 0" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    excited: `<path d="M50 61q10 15 20 0z" fill="#6b1f2a"/><path d="M54 67q6 4 12 0" fill="#ff8fa3"/>`,
    sleepy: `<ellipse cx="60" cy="65" rx="3.2" ry="2.4" fill="${ink}"/>`,
    worried: `<path d="M51 67q9-6 18 0" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`
  }[mood];
  const open = `<ellipse cx="60" cy="65" rx="7" ry="6" fill="#6b1f2a"/><ellipse cx="60" cy="68" rx="4.5" ry="2.4" fill="#ff8fa3"/>`;
  let acc = '';
  if (stg >= 2) acc += `<g><path d="M60 86l-8-4.5v9zM60 86l8-4.5v9z" fill="#2a1a1e" stroke="#d9a441" stroke-width="1.2" stroke-linejoin="round"/><circle cx="60" cy="86" r="2.4" fill="#d9a441"/></g>`;
  if (stg >= 3) acc += `<g><ellipse cx="60" cy="40" rx="21" ry="4.5" fill="#1d1418"/><path d="M46 40c0-11 4-15 14-15s14 4 14 15z" fill="#2a2024"/><path d="M46.6 36h26.8v4H46.6z" fill="#d9a441"/></g>`;
  if (stg >= 4) acc += `<text class="note" x="98" y="46" font-size="16" fill="#d9a441" font-family="serif">♪</text><text class="note n2" x="12" y="54" font-size="14" fill="#d9a441" font-family="serif">♫</text>`;
  const extra = mood === 'excited' ? `<path d="M14 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM104 62l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#ffd166"/>`
    : mood === 'sleepy' ? `<text x="92" y="20" font-size="14" font-weight="700" fill="#a6998a" font-family="sans-serif">z</text><text x="101" y="10" font-size="10" font-weight="700" fill="#a6998a" font-family="sans-serif">z</text>` : '';
  return `<svg class="mascot-svg" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="${esc(mascotName())} the shrimp">
    <defs><linearGradient id="shg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffa060"/><stop offset=".55" stop-color="#ff7a3d"/><stop offset="1" stop-color="#e2502a"/></linearGradient></defs>
    <ellipse cx="60" cy="114" rx="28" ry="4" fill="#000" opacity=".18"/>
    <path d="M52 36C44 12 24 6 6 14" stroke="#ff9a62" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M68 36C76 12 96 6 114 14" stroke="#ff9a62" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M86 92c10-2 20 2 24 10c-6 4-14 3-18-1c2 6-1 12-8 14c-4-6-3-14 2-17z" fill="#f2683a"/>
    <path d="M60 34C82 34 92 52 90 72C88 94 75 106 59 106C41 106 30 92 30 72C30 52 38 34 60 34Z" fill="url(#shg)"/>
    <path d="M33 82Q60 92 88 82M36 93Q60 102 84 93" stroke="#c8431f" stroke-width="2.4" fill="none" opacity=".5" stroke-linecap="round"/>
    <ellipse cx="60" cy="88" rx="18" ry="10" fill="#ffd2b0" opacity=".35"/>
    <path d="M32 70q-12 1-14 11M88 70q12 1 14 11" stroke="#f2683a" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <path d="M44 104l-4 9M54 106l-2 9M66 106l2 9" stroke="#e2502a" stroke-width="3" stroke-linecap="round"/>
    <path d="M50 38L44 26M70 38L76 26" stroke="#ff7a3d" stroke-width="5" stroke-linecap="round"/>
    ${eyes}
    <ellipse cx="41" cy="58" rx="6" ry="3.6" fill="#ff5f7e" opacity=".45"/><ellipse cx="79" cy="58" rx="6" ry="3.6" fill="#ff5f7e" opacity=".45"/>
    <g class="m-closed">${closed}</g><g class="m-open">${open}</g>${acc}${extra}</svg>`;
}
function mascotMood() {
  if (Date.now() < BUDDY.excitedUntil) return 'excited';
  if (overdueTasks().length) return 'worried';
  if (!activeToday()) return 'sleepy';
  return 'happy';
}
/* What Scampi says on the dashboard: the single most useful next step */
function mascotLine() {
  const od = overdueTasks(), nb = nextBlock(), due = dueCards().length, st = calcStreak();
  if (!S.subjects.length) return { text: `Hey, I’m ${mascotName()}! Type your first task in the box below, and I’ll start planning your week.`, act: { label: 'Set up subjects', action: 'tab', tab: 'tasks' } };
  if (od.length) return { text: `“${od[0].title}” is overdue. Let’s tackle it first. One focus session is a great start.`, act: { label: 'Start focusing', action: 'focusTask', id: od[0].id } };
  const yawn = !activeToday() ? 'Yawn… Wake me up with some studying! ' : '';
  if (nb) { const tk = taskById(nb.taskId), inNow = nb.start <= nowMin(); return { text: inNow ? `${yawn}You’re in a study block until ${fmt12(nb.end)}: “${tk.title}”. Keep going!` : `${yawn}Next up at ${fmt12(nb.start)}: “${tk.title}”. You’ve got this!`, act: { label: 'Start this session', action: 'focusTask', id: tk.id } }; }
  if (due) return { text: `${yawn}You have ${plural(due, 'card')} due. That’s about ${Math.max(1, Math.ceil(due * 10 / 60))} min. Quick win?`, act: { label: `Review ${plural(due, 'card')}`, action: 'chatReview' } };
  if (st && !activeToday()) return { text: `Your ${st}-day streak is on the line! One focus session keeps it alive.`, act: { label: 'Start a 15-min session', action: 'quickFocus' } };
  return { text: 'You’re all caught up! Add a new task, or make some flashcards from your notes.', act: { label: 'Paste notes', action: 'recoPaste' } };
}

/* Speaking: bubble + animated mouth + optional voice. Silent during Do Not Disturb. */
function speak(text) {
  BUDDY.talkingUntil = Date.now() + Math.min(6000, 900 + text.length * 45);
  setTimeout(renderBuddy, BUDDY.talkingUntil - Date.now() + 50);
  const m = S.settings.mascot;
  if (!m.voice || isDND() || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”*]/g, '').replace(/[^\p{L}\p{N}\p{P}\s]/gu, ''));
    u.pitch = 1.7; u.rate = 1.07; u.volume = 0.9;
    const v = speechSynthesis.getVoices().find(v => /en/i.test(v.lang)); if (v) u.voice = v;
    u.onend = () => { BUDDY.talkingUntil = 0; renderBuddy(); };
    speechSynthesis.speak(u);
  } catch (e) { /* voice is optional */ }
}
function say(text, ms = 4500) {
  const m = S.settings.mascot;
  if (!mascotOn() || !m.reactions) return toast(text);
  if (isDND()) { BUDDY.unread++; BUDDY.msgs.push({ text: text }); renderBuddy(); return; }   // saved quietly in the chat until you're ready
  BUDDY.bubble = text; BUDDY.excitedUntil = Date.now() + ms; speak(text); renderBuddy();
  clearTimeout(BUDDY.bubbleT); BUDDY.bubbleT = setTimeout(() => { BUDDY.bubble = ''; renderBuddy(); }, ms);
}
function checkLevel() {
  const L = levelFor(xpTotal());
  if (S.lvl && L > S.lvl) setTimeout(() => say(`Level up! I’m a ${levelName(L)} now. ${L === 2 ? 'Check out my bow tie!' : L === 3 ? 'Got myself a fedora!' : 'I can hear the music now!'}`, 6000), 300);
  if (L > (S.lvl || 0)) { S.lvl = L; save(); }   // only ever goes up, so celebrations never repeat
}

/* ---------- Chat brain (rule-based) ---------- */
const CHIPS = ['What should I study now?', 'Cards due?', 'My progress', 'Motivate me', 'Deadlines', 'Study tip', 'Play some jazz'];
const MOTIVATION = [
  'Don’t aim to finish. Aim to start. Just 15 minutes, and I’ll keep time.',
  'Future you is going to be so grateful. Give them a gift: one focus session.',
  'You don’t need motivation to start. Starting is what creates motivation. One tiny step?',
  'Even Coltrane practiced scales. Small reps, big results. Let’s go!',
  'Feeling tired is okay. Do one short 15-minute session, then take a real break.'
];
const TIPS = [
  'Test yourself before you re-read. The struggle to remember is what makes it stick.',
  'Mix problem types when you practice. It trains you to pick the right method in the exam.',
  'Explain the topic out loud like you’re teaching a classmate. Gaps show up fast.',
  'Put your phone in another room during a focus block, or switch on Do Not Disturb.',
  'Sleep is study time too. Your brain locks in memories while you sleep.',
  'Review new cards on the day you make them, then let spaced repetition take over.'
];
function botReply(q) {
  const t = q.toLowerCase().trim();
  // Whole-word matching, so "latest" doesn't trigger "test"
  const has = (...w) => w.some(x => new RegExp(`(^|[^a-z])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(t));
  const n = mascotName(), lv = levelFor(xpTotal());
  if (has('hopeless', 'depressed', 'depression', 'want to die', 'kill myself', 'end it all', 'self harm', 'self-harm'))
    return { text: 'That sounds really heavy, and I’m glad you said it. Studying can wait. Please reach out to someone you trust right now, like a friend, a family member, or your school’s guidance counselor. You don’t have to carry this alone.' };
  if (/^(hi|hello|hey|yo|hiya|kumusta|musta|good (morning|afternoon|evening))\b/.test(t)) { const l = mascotLine(); return { text: `Hey there! ${l.text}`, acts: [l.act] }; }
  if (has('thank', 'salamat', 'ty')) return { text: pick(['Anytime!', 'Happy to help. Now go swing it!', 'You’re welcome! I believe in you.']) };
  if (has('who are you', 'your name', 'what are you')) return { text: `I’m ${n}, a jazzy little shrimp and your study buddy! I grow as you study: every focus minute, card review and finished task gives me XP. I can tell you what to study next, check your cards and deadlines, play some jazz, or cheer you on.` };
  if (has('jazz', 'music', 'song', 'play')) {
    if (!Music.playing) { Music.play(); return { text: 'Spinning a midnight record for you. Smooth, right? Use the record button at the top to change the volume or play your own music.' }; }
    return { text: 'The music’s already playing. Want it off?', acts: [{ label: 'Stop music', action: 'musicToggle' }] };
  }
  if (has('disturb', 'dnd', 'quiet', 'silence')) return { text: 'Do Not Disturb keeps me quiet and hides pop-ups so you can focus. Want to switch it on for an hour?', acts: [{ label: 'DND for 1 hour', action: 'dnd60' }] };
  if (has('overwhelm', 'stress', 'too much', 'anxious', 'panic')) {
    const u = pendingTasks()[0];
    return { text: `Let’s make it smaller. Forget the whole list. ${u ? `Just do 15 minutes on “${u.title}”.` : 'Pick one tiny thing.'} One step at a time, and take a breather after.`, acts: [{ label: 'Start 15 minutes', action: 'quickFocus', id: u ? u.id : '' }] };
  }
  if (has('motivat', 'tired', 'lazy', 'procrastinat', 'bored', 'cant focus', 'can\'t focus', 'sleepy', 'dont want', 'don\'t want', 'give up'))
    return { text: pick(MOTIVATION), acts: [{ label: 'Start 15-min session', action: 'quickFocus' }] };
  if (has('card', 'flash', 'review')) {
    const due = dueCards().length;
    return due ? { text: `You have ${plural(due, 'card')} due right now, which is about ${Math.max(1, Math.ceil(due * 10 / 60))} min. Let’s clear them!`, acts: [{ label: 'Review now', action: 'chatReview' }] }
      : { text: 'No cards due. Your memory is in great shape! Want to make new cards from your notes?', acts: [{ label: 'Paste notes', action: 'recoPaste' }] };
  }
  if (has('next', 'what should', 'what do i', 'study now', 'plan', 'today', 'schedule')) {
    const nb = nextBlock();
    if (nb) { const tk = taskById(nb.taskId), s = subj(tk.subjectId); return { text: `Next on your timetable: “${tk.title}”${s ? ` (${s.name})` : ''} at ${fmt12(nb.start)}–${fmt12(nb.end)}.`, acts: [{ label: 'Start it now', action: 'focusTask', id: tk.id }, { label: 'See timetable', action: 'tab', tab: 'timetable', primary: false }] }; }
    const u = pendingTasks()[0];
    return u ? { text: `Nothing else is scheduled today. Your most urgent task is “${u.title}”, ${daysBetween(today(), u.deadline) < 0 ? 'which is overdue' : `due in ${plural(daysBetween(today(), u.deadline), 'day')}`}.`, acts: [{ label: 'Focus on it', action: 'focusTask', id: u.id }] }
      : { text: 'You’re all caught up! Add a task when something new comes up.', acts: [{ label: 'Add a task', action: 'tab', tab: 'tasks' }] };
  }
  if (has('deadline', 'due', 'upcoming', 'exam', 'quiz', 'test')) {
    const up = pendingTasks().slice(0, 3);
    if (!up.length) return { text: 'No upcoming deadlines. Enjoy it!' };
    return { text: 'Here’s what’s coming up:\n' + up.map(x => { const d = daysBetween(today(), x.deadline); return `• ${x.title}: ${d < 0 ? 'overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days'}`; }).join('\n'), acts: [{ label: 'Open tasks', action: 'tab', tab: 'tasks' }] };
  }
  if (has('progress', 'how am i', 'stats', 'level', 'xp', 'streak', 'doing')) {
    const dn = S.tasks.filter(x => x.done).length, xp = xpTotal();
    const wk = sum(S.sessions.filter(s => s.date >= ymd(addDays(new Date(), -6))), 'minutes');
    return { text: `You’ve finished ${dn} of ${S.tasks.length} tasks, focused ${fmtMin(wk)} this week, and you’re on a ${calcStreak()}-day streak. I’m a Level ${lv} ${levelName(lv)}, and I need ${xpFor(lv + 1) - xp} more XP to level up!`, acts: [{ label: 'Open dashboard', action: 'tab', tab: 'dashboard' }] };
  }
  if (has('tip', 'advice', 'how to study', 'how should i', 'method', 'technique', 'help me study'))
    return { text: pick(TIPS), acts: [{ label: 'Open Method Coach', action: 'tab', tab: 'methods' }] };
  if (has('timer', 'pomodoro', 'focus', 'start')) return { text: 'Let’s focus! I’ll keep time. Pick a task on the timer page, or just go.', acts: [{ label: 'Open focus timer', action: 'tab', tab: 'focus' }, { label: 'Quick 15 min', action: 'quickFocus', primary: false }] };
  if (has('help', 'what can you')) return { text: 'I can tell you what to study next, check your due flashcards and deadlines, show your progress, give study tips, play jazz, switch on Do Not Disturb, or cheer you on. Try the buttons below!' };
  return { text: `Hmm, I’m just a ${levelName(lv).toLowerCase()} and I don’t know that one yet. Try “what should I study now?”, “cards due?”, or “motivate me”.` };
}
function chatSend(text) {
  text = text.trim(); if (!text || BUDDY.typing) return;
  BUDDY.msgs.push({ me: true, text }); BUDDY.typing = true; renderBuddy();
  setTimeout(() => { BUDDY.typing = false; const r = botReply(text); BUDDY.msgs.push(r); speak(r.text); renderBuddy(); }, 450 + Math.random() * 350);
}
function openChat() {
  BUDDY.open = true; BUDDY.bubble = ''; BUDDY.unread = 0;
  if (!BUDDY.msgs.some(m => m.intro)) {
    const l = mascotLine();
    BUDDY.msgs.unshift({ intro: true, text: `Hey! I’m ${mascotName()}, your jazzy study buddy. I grow as you study: focus minutes, card reviews and finished tasks all give me XP.` }, { text: l.text, acts: [l.act] });
    speak(`Hey! I'm ${mascotName()}. ${l.text}`);
  }
  renderBuddy(); setTimeout(() => { const i = $('#chatIn'); if (i) i.focus(); }, 50);
}
const actBtn = a => a ? `<button class="btn sm ${a.primary === false ? '' : 'primary'}" data-action="${a.action}" ${a.tab ? `data-tab="${a.tab}"` : ''} ${a.id ? `data-id="${a.id}"` : ''}>${esc(a.label)}</button>` : '';
function renderBuddy() {
  const el = $('#buddy');
  if (!el) return;
  if (!mascotOn()) { el.innerHTML = ''; return; }
  const mood = mascotMood(), talking = Date.now() < BUDDY.talkingUntil, L = levelFor(xpTotal());
  // Keep whatever the user is typing when the chat redraws
  const oldIn = $('#chatIn'), draft = oldIn ? oldIn.value : '', hadFocus = oldIn && document.activeElement === oldIn;
  el.innerHTML = `
  ${BUDDY.open ? `<div class="chat" role="dialog" aria-label="Chat with ${esc(mascotName())}">
    <div class="chat-h"><div class="${talking ? 'talking' : ''}">${shrimpSVG(mood, stage(), 46)}</div><div class="grow"><b>${esc(mascotName())}</b><small>Level ${L} ${levelName(L)} · ${isDND() ? 'Do Not Disturb is on' : 'your study buddy'}</small></div>
      <button class="btn icon" data-action="toggleVoice" title="${S.settings.mascot.voice ? 'Mute voice' : 'Turn voice on'}">${ic(S.settings.mascot.voice ? 'volume' : 'mute')}</button>
      <button class="btn icon" data-action="closeChat" title="Close">${ic('x')}</button></div>
    <div class="msgs" id="msgs">${BUDDY.msgs.map(m => `<div class="msg ${m.me ? 'me' : 'bot'}">${esc(m.text).replace(/\n/g, '<br>')}${m.acts && m.acts.filter(Boolean).length ? `<div class="acts">${m.acts.map(actBtn).join('')}</div>` : ''}</div>`).join('')}
      ${BUDDY.typing ? '<div class="msg bot typing"><i></i><i></i><i></i></div>' : ''}</div>
    <div class="chips">${CHIPS.map(c => `<button class="chip" data-action="chip">${c}</button>`).join('')}</div>
    <form data-form="chat"><input id="chatIn" name="q" placeholder="Talk to ${esc(mascotName())}…" autocomplete="off" maxlength="200"><button class="btn primary" title="Send">${ic('send', 16)}</button></form>
  </div>` : ''}
  <div class="buddy">${BUDDY.bubble && !BUDDY.open ? `<div class="bubble">${esc(BUDDY.bubble)}</div>` : ''}
    <button class="buddy-btn" data-action="toggleChat" title="Talk to ${esc(mascotName())}">
      <div class="bob ${talking ? 'talking' : ''}">${shrimpSVG(mood, stage(), 62)}</div>
      ${isDND() ? `<span class="dnd-badge" title="Do Not Disturb">${ic('moon', 13)}</span>` : ''}
      ${BUDDY.unread && !BUDDY.open ? `<span class="unread">${BUDDY.unread}</span>` : ''}</button></div>`;
  const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight;
  const ni = $('#chatIn'); if (ni) { ni.value = draft; if (hadFocus) ni.focus(); }
}