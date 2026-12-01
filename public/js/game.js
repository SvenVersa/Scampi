'use strict';
/* =========================================================
   game.js: Scampi's Coffee Rush (60s icebreaker mini-game)
   ========================================================= */
const MENU_ITEMS = [
  { id: 'espresso', label: 'Espresso', emoji: '☕' },
  { id: 'latte', label: 'Iced Latte', emoji: '🧊' },
  { id: 'matcha', label: 'Matcha', emoji: '🍵' },
  { id: 'croissant', label: 'Croissant', emoji: '🥐' },
  { id: 'donut', label: 'Glazed Donut', emoji: '🍩' },
  { id: 'cookie', label: 'Choco Cookie', emoji: '🍪' }
];

const ARCADE_XP_CAP = 30;   // XP the arcade can give per day
const Game = {
  active: false,
  secondsLeft: 60,
  score: 0,
  streak: 0,
  bestStreak: 0,
  ordersDone: 0,
  bestScore: 0,
  target: [],
  picked: [],
  tickId: null
};

try {
  const savedBest = localStorage.getItem('studyflow.coffeeRush.best');
  if (savedBest) Game.bestScore = +savedBest || 0;
} catch (e) {}

function buildOrder(streakCount) {
  const size = streakCount >= 6 ? 3 : 2;
  const pool = [...MENU_ITEMS];
  const order = [];
  for (let i = 0; i < size; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    order.push(pool[idx]);
  }
  return order;
}

function startCoffeeRush() {
  stopCoffeeRushLoop();
  Game.active = true;
  Game.secondsLeft = 60;
  Game.score = 0;
  Game.streak = 0;
  Game.bestStreak = 0;
  Game.ordersDone = 0;
  Game.target = buildOrder(0);
  Game.picked = [];

  Game.tickId = setInterval(() => {
    if (!Game.active) return;
    Game.secondsLeft -= 1;
    if (Game.secondsLeft <= 0) {
      Game.secondsLeft = 0;
      finishCoffeeRush();
    } else if (UI.tab === 'arcade') {
      const tEl = $('#rushTimer');
      if (tEl) tEl.textContent = Game.secondsLeft + 's';
    }
  }, 1000);

  if (UI.tab === 'arcade') render();
}

function stopCoffeeRushLoop() {
  if (Game.tickId) {
    clearInterval(Game.tickId);
    Game.tickId = null;
  }
}

function finishCoffeeRush() {
  stopCoffeeRushLoop();
  Game.active = false;
  if (Game.score > Game.bestScore) {
    Game.bestScore = Game.score;
    try { localStorage.setItem('studyflow.coffeeRush.best', String(Game.bestScore)); } catch (e) {}
  }
  // Arcade XP is for real play: nothing for a zero-score round, and at most ARCADE_XP_CAP a day, so it can't outpace studying.
  if (!S.arcade || S.arcade.date !== today()) S.arcade = { date: today(), xp: 0 };
  const earnedXp = Math.max(0, Math.min(Math.round(Game.score / 2), ARCADE_XP_CAP - S.arcade.xp));
  S.arcade.xp += earnedXp; S.xpBank = (S.xpBank || 0) + earnedXp; save();
  const capped = S.arcade.xp >= ARCADE_XP_CAP;
  const msg = earnedXp ? `+${earnedXp} XP${capped ? ` (daily arcade limit of ${ARCADE_XP_CAP} reached)` : ''}` : Game.score ? `no XP: the daily arcade limit of ${ARCADE_XP_CAP} is used up` : 'score some points to earn XP';
  toast(`Coffee Rush finished! ${msg}`, { important: true });
  say(`Order's up! You scored ${Game.score} pts: ${msg}.`, 3500);
  if (UI.tab === 'arcade') render();
}

function pickIngredient(itemId) {
  if (!Game.active) return;
  const step = Game.picked.length;
  const expected = Game.target[step];
  if (!expected) return;

  if (expected.id === itemId) {
    Game.picked.push(itemId);
    if (Game.picked.length === Game.target.length) {
      Game.streak += 1;
      Game.bestStreak = Math.max(Game.bestStreak, Game.streak);
      Game.ordersDone += 1;
      const comboBonus = Math.min(30, (Game.streak - 1) * 5);
      Game.score += 20 + comboBonus;
      Game.target = buildOrder(Game.streak);
      Game.picked = [];
    }
  } else {
    Game.streak = 0;
    Game.picked = [];
    Game.score = Math.max(0, Game.score - 5);
    toast('Wrong item—order reset!', { important: false });
  }

  if (UI.tab === 'arcade') render();
}

function vArcade() {
  const head = header('Break Icebreaker', "Scampi's Coffee Rush", 'Fill Scampi’s café orders in order before the 60-second clock runs out. Longer streaks boost your combo score and earn bonus XP.');

  if (!Game.active) {
    return head + `
      <div class="card center fade" style="max-width:620px;margin:18px auto;padding:30px">
        ${mascotOn() ? `<div class="bob" style="display:inline-block">${shrimpSVG('excited', stage(), 104)}</div>` : ''}
        <h2 style="margin-top:12px">${Game.ordersDone > 0 ? 'Shift Complete!' : 'Ready for the Rush?'}</h2>
        <p class="muted" style="max-width:440px;margin:8px auto 18px">Click the matching café items in exact order from left to right. Mistakes reset the current order and cost 5 points.</p>
        <div class="sumrow" style="margin-bottom:20px">
          <div class="sumchip static">${ic('trophy', 18)}<b>${Game.score}</b><span>last score</span></div>
          <div class="sumchip static">${ic('flame', 18)}<b>${Game.bestStreak}</b><span>best streak</span></div>
          <div class="sumchip static">${ic('sparkle', 18)}<b>${Game.bestScore}</b><span>all-time best</span></div>
        </div>
        <div class="row center">
          <button class="btn primary lg" data-action="startRush">${ic('play', 17, 2.2)} ${Game.ordersDone > 0 ? 'Play Again' : 'Start 60s Game'}</button>
          ${P.mode !== 'focus' ? `<button class="btn lg" data-action="tab" data-tab="focus">${ic('timer', 16)} Back to Timer</button>` : ''}
        </div>
      </div>`;
  }

  return head + `
    <div class="sumrow fade">
      <div class="sumchip static">${ic('clock', 18)}<b id="rushTimer">${Game.secondsLeft}s</b><span>time left</span></div>
      <div class="sumchip static">${ic('trophy', 18)}<b>${Game.score}</b><span>score</span></div>
      <div class="sumchip static">${ic('flame', 18)}<b>${Game.streak}x</b><span>streak</span></div>
      <div class="sumchip static">${ic('check', 18)}<b>${Game.ordersDone}</b><span>orders</span></div>
    </div>

    <div class="card mt fade">
      <div class="row between" style="margin-bottom:14px">
        <h2 style="margin:0">Current Order</h2>
        <button class="btn sm danger" data-action="stopRush">${ic('x', 14)} End early</button>
      </div>
      <div class="row" style="gap:10px;margin-bottom:20px">
        ${Game.target.map((item, idx) => {
          const done = idx < Game.picked.length;
          return `<span class="badge ${done ? 'green' : 'orange'}" style="font-size:15px;padding:8px 14px">${done ? '✓ ' : ''}${item.emoji} ${esc(item.label)}</span>`;
        }).join('')}
      </div>

      <div class="grid g3">
        ${MENU_ITEMS.map(item => `<button class="btn lg" style="justify-content:center;padding:18px 14px;font-size:16px" data-action="rushPick" data-id="${item.id}">${item.emoji} <span>${esc(item.label)}</span></button>`).join('')}
      </div>
    </div>`;
}