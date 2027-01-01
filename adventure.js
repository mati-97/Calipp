// Mapa przygody i walka z bossem. Cały postęp wynika z historii treningów.
const STEPS = 20, CHEST_XP = 50, BOSS_XP = 300;
const BOSS = {name: 'Golem Lenistwa', land: 'Mroczny Las', weak: 'Nogi'};
const SPOTS = [[92,324],[122,316],[146,298],[134,278],[106,272],[78,276],[50,262],[36,240],[52,220],[84,214],
  [116,208],[146,190],[140,162],[112,156],[82,160],[52,148],[38,126],[58,108],[88,106],[116,98]];
const CHESTS = {5: [106,254], 10: [84,233], 15: [82,142]};
const roman = n => ['I','II','III','IV','V','VI','VII','VIII','IX','X'][n-1] || String(n);

/* Kamień = dzień z ukończonym treningiem (najwyżej jeden dziennie). Po 20 kamieniach budzi się boss:
   obrażenia to punkty z treningów, a za słaby punkt liczą się podwójnie (lx = punkty za nogi). */
function adventure(history = db.history) {
  const a = {stones: 0, wins: 0, boss: false, hp: 0, dmg: 0, bonus: 0};
  let days = new Set(), xp = [];
  for (const h of [...history].sort((x,y) => x.date - y.date)) {
    if (a.boss) {
      a.dmg += (h.xp || 0) + (h.lx || 0);
      if (a.dmg >= a.hp - 1) { a.wins++; a.bonus += BOSS_XP; Object.assign(a, {boss: false, stones: 0, dmg: 0, hp: 0}); days = new Set([new Date(h.date).toDateString()]); xp = []; }
      continue;
    }
    const day = new Date(h.date).toDateString();
    if (!h.full || !h.done || days.has(day)) continue;
    days.add(day); xp.push(h.xp || 0); a.stones++;
    if (a.stones % 5 === 0 && a.stones < STEPS) a.bonus += CHEST_XP;
    if (a.stones === STEPS) { // życie dopasowane do Twoich treningów: ok. 2–3 walki
      const avg = xp.reduce((s,v) => s+v, 0) / xp.length;
      a.boss = true; a.hp = Math.max(300, Math.round(avg * 2.5 * (1 + a.wins*.25) / 10) * 10);
    }
  }
  return a;
}

const bossBar = (hp, max) => `<div class="hp"><b>${BOSS.name}</b><span id="hpt">${fmt(Math.max(0,hp))} / ${fmt(max)}</span><div class="bar"><i id="hpb" style="width:${Math.max(0,hp)/max*100}%"></i></div></div>`;
const bossArt = cls => `<div class="bossart ${cls || ''}"><img src="boss-golem.webp" alt="${BOSS.name}" width="180" height="188"></div>`;

function stoneSvg(n, state) {
  const p = new Pix(19,19);
  const c = {done: ['#f2b21f','#fff3ae','#b9780f'], now: ['#606c80','#c0cbda','#414a5a'], todo: ['#606c80','#c0cbda','#414a5a']}[state];
  p.oval(9.5,9.5,7.5,6.8,c[0]);
  for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) if (p.get(x,y)) { if (x+y < 13) p.set(x,y,c[1]); else if (x+y > 22) p.set(x,y,c[2]); }
  p.outline();
  if (state === 'now') p.outline('#ffffff').outline();
  const t = String(n), x0 = Math.round(9.5 - (t.length*4 - 1)/2);
  for (const [o,col] of [[1,INK], [0,'#ffffff']]) [...t].forEach((d,i) => [...DIGITS[d]].forEach((b,j) => { if (b === '1') p.set(x0 + i*4 + j%3 + o, 7 + Math.floor(j/3) + o, col); }));
  return p.svg(19, 19, 'aria-hidden="true"');
}
function chestSvg(open) {
  const p = new Pix(17,13);
  p.rect(1,1,15,5,open ? '#3a2410' : '#b5712a').rect(1,6,15,6,'#8a5220').rect(1,1,15,1,'#e0a050').rect(1,6,15,1,'#ffd84a')
    .rect(3,1,2,11,'#f2c230').rect(12,1,2,11,'#f2c230').rect(7,5,3,4,'#fff3ae').outline();
  return p.svg(17, 13, 'aria-hidden="true"');
}
const place = (x, y, w, h) => `left:${(x-w/2)/1.8}%;top:${(y-h/2)/3.5}%;width:${w/1.8}%`;

function map() {
  const a = adventure(), now = a.boss ? null : a.stones;
  const marker = now === null ? [96,90] : SPOTS[now];
  main.innerHTML = `<h1>${BOSS.land}</h1><p class="y">${a.boss ? 'Boss się obudził!' : `Trening ${a.stones} / ${STEPS}`}${a.wins ? ` · pokonane bossy: ${a.wins}` : ''}</p>
    <div class="trail"><img src="map-forest.webp" alt="Ścieżka przez las do jaskini bossa" width="180" height="350">
    ${SPOTS.map(([x,y],i) => `<div style="${place(x,y-2,19,19)}">${stoneSvg(i+1, i < a.stones || a.boss ? 'done' : i === now ? 'now' : 'todo')}</div>`).join('')}
    ${Object.entries(CHESTS).map(([n,[x,y]]) => `<div style="${place(x,y,17,13)}">${chestSvg(a.boss || a.stones >= n)}</div>`).join('')}
    <div class="mark" style="left:${marker[0]/1.8}%;top:${(marker[1]-10)/3.5}%">${animal(avatarOf(), 44)}</div></div>
    ${a.boss ? `<div class="card">${bossBar(a.hp - a.dmg, a.hp)}${bossArt()}
        <p>Słaby punkt: <b class="y">${BOSS.weak}</b> (obrażenia ×2)</p><p class="muted">Każdy trening rani bossa. Nagroda: medal golema i ${BOSS_XP} pkt.</p>
        ${doneToday() ? '<p class="y">Dzisiejszy trening zaliczony. Następny atak jutro.</p>' : '<button class="big bad" id="fight">⚔ Walcz</button>'}</div>`
    : `<div class="card"><p>Do bossa zostało: <b class="y">${STEPS - a.stones}</b></p><progress max="${STEPS}" value="${a.stones}"></progress>
        <p class="muted">Kamień za ukończony trening, najwyżej jeden dziennie. Skrzynki po 5, 10 i 15 dają ${CHEST_XP} pkt.</p></div>`}`;
  if ($('#fight')) $('#fight').onclick = () => {
    const p = planById(db.week[new Date().getDay()]);
    if (p && planOk(p)) return start(p);
    tab = 'plans'; render(); say('Wybierz plan i naciśnij Start. Boss już czeka.');
  };
}

const mapCard = () => { if (!game()) return '';
  const a = adventure();
  return `<button class="big mapbtn" id="tomap">${a.boss ? `⚔ ${BOSS.name} czeka!` : `Mapa: trening ${a.stones} / ${STEPS}`}</button>`; };

/* ---------- walka w trakcie treningu ---------- */
const setDamage = (ex, reps, secs, target, kg) =>
  (ex.type === 't' ? Math.min(secs, target) : reps) * ptsOf(ex) * (kg !== undefined ? loadFactor(ex, kg) : 1) * (ex.cat === BOSS.weak ? 2 : 1);

function fightHead(W) { // pasek i obrazek bossa nad ćwiczeniem
  const b = W.boss, left = b.hp - b.dmg;
  return left > 0 ? bossBar(left, b.hp) : '<h2 class="up">Boss pokonany!</h2>';
}
function burstSvg() {
  const p = new Pix(64,64);
  const star = (R, r, n, c, rot) => p.poly(Array.from({length: n*2}, (_,i) => { const q = i*Math.PI/n + rot, d = i % 2 ? r : R; return [32 + d*Math.cos(q), 32 + d*Math.sin(q)]; }), c);
  star(30,10,9,'#ff7a1a',.2); star(22,8,9,'#ffd84a',.5); star(12,5,8,'#fffbe6',0);
  return p.outline().svg(128, 128, 'class="burst" aria-hidden="true"');
}
function hitView(W) { // trafienie po serii
  const b = W.boss, h = W.hit;
  if (!h) return '';
  W.hit = null;
  SND.hit(); buzz(120);
  const dead = b.dmg >= b.hp;
  return `<div class="strike">${dead ? '<div class="bossart"><img src="boss-win.webp" alt="Pokonany boss" width="180" height="188"></div>' : bossArt('hurt') + burstSvg()}
    <b class="dmg">−${fmt(h.d)}</b>${h.weak ? '<span class="weak">SŁABY PUNKT!</span>' : ''}</div>`;
}
function victory(before) { // na ekranie po treningu
  const a = adventure();
  if (a.wins <= before.wins) {
    if (a.boss && before.boss) return `<div class="card">${bossBar(a.hp - a.dmg, a.hp)}<p>Boss przeżył. Dokończysz go następnym razem.</p></div>`;
    if (a.boss) return `<h2 class="up">${BOSS.name} się obudził!</h2><p>Czeka na mapie.</p>`;
    return a.stones > before.stones ? `<p class="up">Mapa: kamień ${a.stones} / ${STEPS}${a.stones % 5 === 0 ? ` · skrzynka +${CHEST_XP} pkt` : ''}</p>` : '';
  }
  return `<h2 class="up">ZWYCIĘSTWO!</h2><div class="bossart"><img src="boss-win.webp" alt="Pokonany boss" width="180" height="188"></div>
    <p>${BOSS.name} pokonany: <b class="y">+${BOSS_XP} pkt</b> i medal golema.</p><p class="muted">Ścieżka zaczyna się od nowa, a następny golem będzie silniejszy.</p>`;
}

/* medal za bossa w odznakach */
const bossBadge = () => { const w = adventure().wins;
  return `<button data-boss class="${w ? '' : 'locked'}" aria-label="Odznaka za bossa: ${w ? 'zdobyta' : 'jeszcze niezdobyta'}"><span class="coin"><img src="boss-golem.webp" alt=""></span><span>Golem${w ? ' ' + roman(w) : ''}</span></button>`; };
const bossInfo = () => { const w = adventure().wins;
  dialog(w ? `${BOSS.name} pokonany ${w} ${w === 1 ? 'raz' : 'razy'}.` : `Dojdź do końca mapy i pokonaj: ${BOSS.name}.`, 'OK', '', `<span class="coin big-coin${w ? '' : ' off'}"><img src="boss-golem.webp" alt=""></span>`); };
