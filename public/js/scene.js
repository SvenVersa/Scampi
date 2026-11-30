'use strict';
/* =========================================================
   scene.js: the coffee-shop background
   One inline SVG drawing of a café: a rainy window onto the city, pendant
   lamps, a chalkboard menu, a shelf, and a wooden table with a steaming cup.
   Every color comes from CSS variables (--sc-*), so the same drawing becomes a
   late-night café in Midnight mode and a sunny morning café in Daylight mode.
   The rain and steam are CSS animations, turned off by "Reduce motion".
   ========================================================= */
function sceneSVG() {
  // City lights seen through the window (soft circles = out-of-focus "bokeh")
  const bokeh = [[610, 560, 34, 1], [680, 600, 22, 2], [735, 520, 40, 3], [800, 585, 26, 1], [870, 545, 18, 2], [905, 610, 36, 1],
    [975, 560, 24, 3], [1030, 600, 42, 2], [1095, 530, 20, 1], [1150, 590, 30, 3], [1215, 555, 38, 1], [1280, 610, 22, 2],
    [1320, 530, 26, 1], [640, 470, 16, 3], [1000, 480, 14, 1], [1180, 470, 18, 2], [760, 630, 30, 2], [1250, 640, 34, 3]]
    .map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#scB${c})"/>`).join('');
  // Buildings with lit windows
  const bld = [[560, 330, 120], [690, 380, 90], [790, 300, 110], [910, 360, 80], [1000, 280, 130], [1140, 350, 100], [1250, 310, 120]];
  const buildings = bld.map(([x, y, w]) => {
    let win = '';
    for (let yy = y + 18; yy < 470; yy += 26) for (let xx = x + 14; xx < x + w - 14; xx += 22)
      if ((xx * 7 + yy * 13) % 5 < 2) win += `<rect x="${xx}" y="${yy}" width="9" height="12" class="sc-lit"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${520 - y}" class="sc-bld"/>${win}`;
  }).join('');
  const lamp = (x, len) => `<g><line x1="${x}" y1="0" x2="${x}" y2="${len}" class="sc-cord"/>
    <circle cx="${x}" cy="${len + 40}" r="300" fill="url(#scGlow)" class="sc-glow"/>
    <path d="M${x - 46} ${len + 34} Q${x} ${len - 18} ${x + 46} ${len + 34} Z" class="sc-shade"/>
    <ellipse cx="${x}" cy="${len + 36}" rx="17" ry="7" class="sc-bulb"/></g>`;
  const panel = [...Array(21)].map((_, i) => `<line x1="${i * 80}" y1="560" x2="${i * 80}" y2="770" class="sc-line"/>`).join('');
  const grain = [790, 830, 875, 925, 970].map((y, i) => `<path d="M0 ${y} C 300 ${y - 8 + i * 3}, 700 ${y + 10}, 1000 ${y - 4} S 1400 ${y + 8}, 1600 ${y}" class="sc-grain"/>`).join('');
  const steam = [1205, 1232, 1258].map((x, i) => `<path class="sc-steam s${i}" d="M${x} 770 C${x - 22} 735 ${x + 22} 712 ${x} 676 C${x - 22} 640 ${x + 22} 618 ${x} 584"/>`).join('');
  const win = 'M560 650 V280 A400 190 0 0 1 1360 280 V650 Z';
  return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" role="presentation">
  <defs>
    <linearGradient id="scWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-w1"/><stop offset="1" class="st-w2"/></linearGradient>
    <linearGradient id="scWain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-n1"/><stop offset="1" class="st-n2"/></linearGradient>
    <linearGradient id="scSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-s1"/><stop offset=".6" class="st-s2"/><stop offset="1" class="st-s3"/></linearGradient>
    <linearGradient id="scTable" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="st-t1"/><stop offset="1" class="st-t2"/></linearGradient>
    <radialGradient id="scGlow"><stop offset="0" class="st-g" stop-opacity=".55"/><stop offset=".35" class="st-g" stop-opacity=".18"/><stop offset="1" class="st-g" stop-opacity="0"/></radialGradient>
    ${[1, 2, 3].map(i => `<radialGradient id="scB${i}"><stop offset="0" class="st-b${i}" stop-opacity=".85"/><stop offset=".6" class="st-b${i}" stop-opacity=".35"/><stop offset="1" class="st-b${i}" stop-opacity="0"/></radialGradient>`).join('')}
    <radialGradient id="scVig" cx=".5" cy=".42" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" class="st-v"/></radialGradient>
    <pattern id="scRain" width="46" height="140" patternUnits="userSpaceOnUse"><line x1="10" y1="0" x2="4" y2="38" class="sc-drop"/><line x1="33" y1="70" x2="27" y2="112" class="sc-drop"/></pattern>
    <clipPath id="scWin"><path d="${win}"/></clipPath>
  </defs>
  <rect width="1600" height="1000" fill="url(#scWall)"/>
  <rect y="560" width="1600" height="210" fill="url(#scWain)"/>${panel}
  <rect y="552" width="1600" height="10" class="sc-rail"/>
  <!-- window -->
  <g clip-path="url(#scWin)">
    <rect x="540" y="80" width="840" height="600" fill="url(#scSky)"/>
    <circle cx="1210" cy="240" r="46" class="sc-orb"/>
    ${buildings}
    <rect x="540" y="500" width="840" height="160" class="sc-street"/>
    ${bokeh}
    <g class="sc-rain"><rect x="540" y="-60" width="840" height="760" fill="url(#scRain)"/></g>
  </g>
  <path d="${win}" class="sc-frame"/>
  <line x1="827" y1="120" x2="827" y2="650" class="sc-mull"/><line x1="1093" y1="120" x2="1093" y2="650" class="sc-mull"/>
  <line x1="560" y1="430" x2="1360" y2="430" class="sc-mull"/>
  <rect x="520" y="646" width="880" height="26" rx="4" class="sc-sill"/>
  <!-- chalkboard menu -->
  <rect x="96" y="168" width="330" height="236" rx="10" class="sc-bframe"/>
  <rect x="110" y="182" width="302" height="208" rx="5" class="sc-board"/>
  <g class="sc-chalk"><text x="261" y="226" text-anchor="middle" font-size="26" font-style="italic">Today’s brew</text>
    <text x="134" y="270" font-size="19">Espresso</text><text x="390" y="270" font-size="19" text-anchor="end">90</text>
    <text x="134" y="304" font-size="19">Café latte</text><text x="390" y="304" font-size="19" text-anchor="end">130</text>
    <text x="134" y="338" font-size="19">Mocha</text><text x="390" y="338" font-size="19" text-anchor="end">140</text>
    <text x="134" y="372" font-size="19">Study fuel</text><text x="390" y="372" font-size="19" text-anchor="end">∞</text></g>
  <!-- shelf -->
  <rect x="80" y="486" width="370" height="12" rx="3" class="sc-shelf"/>
  <rect x="110" y="430" width="44" height="56" rx="8" class="sc-jar1"/><rect x="106" y="422" width="52" height="12" rx="4" class="sc-shelf"/>
  <rect x="172" y="414" width="50" height="72" rx="9" class="sc-jar2"/><rect x="168" y="406" width="58" height="12" rx="4" class="sc-shelf"/>
  <path d="M252 450 h46 v30 a14 14 0 0 1 -14 6 h-18 a14 14 0 0 1 -14 -6 z" class="sc-mug"/><path d="M298 458 c14 0 14 18 0 18" class="sc-mugh"/>
  <path d="M330 450 h46 v30 a14 14 0 0 1 -14 6 h-18 a14 14 0 0 1 -14 -6 z" class="sc-mug2"/><path d="M376 458 c14 0 14 18 0 18" class="sc-mugh"/>
  ${lamp(330, 110)}${lamp(960, 70)}${lamp(1490, 130)}
  <!-- table -->
  <rect y="764" width="1600" height="236" fill="url(#scTable)"/>
  <rect y="760" width="1600" height="9" class="sc-edge"/>${grain}
  <!-- books -->
  <rect x="210" y="800" width="230" height="30" rx="4" class="sc-bk1"/><rect x="226" y="772" width="200" height="28" rx="4" class="sc-bk2"/>
  <rect x="218" y="746" width="214" height="26" rx="4" class="sc-bk3"/><rect x="232" y="752" width="190" height="4" class="sc-pages"/>
  <!-- cup -->
  <ellipse cx="1232" cy="884" rx="128" ry="24" class="sc-saucer"/><ellipse cx="1232" cy="878" rx="96" ry="15" class="sc-saucer2"/>
  <path d="M1316 806 c48 -2 50 58 -8 58" class="sc-handle"/>
  <path d="M1150 790 C1152 860 1182 880 1232 880 C1282 880 1312 860 1314 790 Z" class="sc-cup"/>
  <ellipse cx="1232" cy="790" rx="82" ry="16" class="sc-cup"/><ellipse cx="1232" cy="791" rx="71" ry="11" class="sc-coffee"/>
  <path d="M1220 789 c-8 -7 4 -12 12 -5 c8 -7 20 -2 12 5 l-12 7 z" class="sc-crema"/>
  ${steam}
  <!-- plant -->
  <g class="sc-plant"><ellipse cx="1470" cy="728" rx="16" ry="44" transform="rotate(-28 1470 728)"/><ellipse cx="1500" cy="718" rx="15" ry="50"/>
    <ellipse cx="1530" cy="730" rx="16" ry="42" transform="rotate(30 1530 730)"/></g>
  <path d="M1452 760 h96 l-12 66 h-72 z" class="sc-pot"/>
  <rect width="1600" height="1000" fill="url(#scVig)"/>
</svg>`;
}
function renderScene() {
  const el = $('#scene'); if (!el) return;
  const on = S.settings.scene !== false;
  document.documentElement.classList.toggle('has-scene', on);
  if (on && !el.firstChild) el.innerHTML = sceneSVG();
  if (!on) el.innerHTML = '';
}