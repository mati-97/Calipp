// Pixel art, okienka, menu, kalendarz i profil.
const SPR = {
  menu:  ['########','########','........','########','########','........','########','########'],
  check: ['.........##','........###','.......###.','##....###..','###..###...','.######....','..####.....','...##......'],
  hero:  ['....##....','...####...','....##....','##########','#..####..#','....##....','...####...','..##..##..','..#....#..','.##....##.'],
  warn:  ['....##....','...####...','...#..#...','..##..##..','..##..##..','.########.','.###..###.','##########']
};
function sprite(name, color = 'currentColor', size = 24) {
  const r = SPR[name], w = r[0].length, h = r.length;
  let out = '';
  r.forEach((row,y) => [...row].forEach((c,x) => { if (c === '#') out += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
  return `<svg width="${size}" height="${size*h/w}" viewBox="0 0 ${w} ${h}" fill="${color}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
}

/* ludek z zaznaczoną partią: h głowa, s barki, c klatka, a brzuch, r ręce, l nogi */
const BODY = ['....hhh....','....hhh....','.....n.....','..sscccss..','.rrcccccrr.','.rr.ccc.rr.','.r..aaa..r.','.r..aaa..r.',
  '....aaa....','...lllll...','...ll.ll...','...ll.ll...','...ll.ll...','..lll.lll..'];
const MUSCLES = {Klatka:'c', Plecy:'ca', Barki:'s', Ramiona:'r', Nogi:'l', Brzuch:'a', Cardio:'scarl'};
function bodyIcon(cat, size = 44) {
  const hit = MUSCLES[cat] || '', back = cat === 'Plecy';
  let out = '';
  BODY.forEach((row,y) => [...row].forEach((c,x) => {
    if (c === '.') return;
    const fill = hit.includes(c) ? '#4ade80' : back && c === 'h' ? '#8a5a33' : '#6b7684';
    out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`;
  }));
  return `<svg class="body" width="${size*11/14}" height="${size}" viewBox="0 0 11 14" shape-rendering="crispEdges" role="img" aria-label="${cat}${back ? ' (widok z tyłu)' : ''}">${out}</svg>`;
}

/* cieszący się ludek (dwie klatki animacji) */
function cheer() {
  const frame = (cls, rows) => `<g class="${cls}">` + rows.map((r,y) => [...r].map((c,x) =>
    c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '').join('')).join('') + '</g>';
  return `<svg class="cheer" width="110" height="120" viewBox="0 0 11 12" fill="#4ade80" shape-rendering="crispEdges" aria-hidden="true">` +
    frame('f1', ['#.........#','##..###..##','.#..###..#.','.##..#..##.','..#######..','....###....','....###....','....###....','...##.##...','...#...#...','..##...##..','..#.....#..']) +
    frame('f2', ['...........','....###....','....###....','#....#....#','###########','....###....','....###....','...#####...','..##...##..','..#.....#..','...........','...........']) + '</svg>';
}

/* duże pikselowe cyfry zegara (siatka 3×5) */
const DIGITS = {0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',
  5:'111100111001111',6:'111100111101111',7:'111001001001001',8:'111101111101111',9:'111101111001111',':':'01010'};
function setTime(el, text) {
  text = String(text);
  if (el.getAttribute('aria-label') === text) return;
  let x = 0, out = '';
  for (const c of text) {
    const w = c === ':' ? 1 : 3;
    [...DIGITS[c]].forEach((b,i) => { if (b === '1') out += `<rect x="${x + i%w}" y="${Math.floor(i/w)}" width="1" height="1"/>`; });
    x += w + 1;
  }
  el.setAttribute('aria-label', text);
  el.innerHTML = `<svg width="${(x-1)*18}" height="90" viewBox="0 0 ${x-1} 5" fill="currentColor" shape-rendering="crispEdges">${out}</svg>`;
}

/* okienka w stylu aplikacji zamiast systemowych */
function dialog(msg, yes, no) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="card" role="dialog" aria-modal="true">${sprite('warn','#f2c230',48)}<p>${esc(msg)}</p>
      <button class="big ok" data-v="1">${yes}</button>${no ? `<button class="big" data-v="">${no}</button>` : ''}</div>`;
    d.querySelectorAll('button').forEach(b => b.onclick = () => { d.remove(); res(!!b.dataset.v); });
    document.body.append(d);
  });
}
const ask = (msg, yes = 'Tak', no = 'Anuluj') => dialog(msg, yes, no);
const say = msg => dialog(msg, 'OK');

/* partie ciała w kalendarzu (podział pchaj / ciągnij / nogi) */
const GROUPS = {
  push: ['Klatka, barki, triceps', '#e0453a'],
  pull: ['Plecy, biceps', '#f2c230'],
  legs: ['Nogi', '#3b82f6'],
  core: ['Brzuch, cardio', '#a855f7']
};
function groupOf(ex) {
  if (!ex || ex.id === 'krazenia' || ex.id === 'pajacyki') return ''; // rozgrzewka się nie liczy
  if (ex.id === 'podciaganie-podchwyt') return 'pull';
  return {Klatka:'push', Barki:'push', Ramiona:'push', Plecy:'pull', Nogi:'legs', Brzuch:'core', Cardio:'core'}[ex.cat] || '';
}
const groupsOf = h => [...new Set(h.log.filter(l => !l.skipped)
  .map(l => l.g !== undefined ? l.g : groupOf(db.exercises.find(e => e.name === l.name)))
  .filter(g => Object.hasOwn(GROUPS, g)))];

const TEMPLATES = [
  ['Całe ciało, 3 dni (start)', {1:'plan-0', 3:'plan-0', 5:'plan-0'}],
  ['Pchaj / ciągnij / nogi, 3 dni (drążek)', {1:'plan-3', 3:'plan-4', 5:'plan-5'}],
  ['Góra / dół, 4 dni (drążek)', {1:'plan-3', 2:'plan-5', 4:'plan-4', 5:'plan-5'}]
];

let month = new Date(), picked = '';
function calendar() {
  const y = month.getFullYear(), m = month.getMonth();
  const offset = (new Date(y,m,1).getDay() + 6) % 7, days = new Date(y,m+1,0).getDate();
  const byDay = {};
  db.history.forEach(h => (byDay[new Date(h.date).toDateString()] ||= []).push(h));
  let cells = ['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(d => `<span class="dow">${d}</span>`).join('') + '<span></span>'.repeat(offset);
  for (let n = 1; n <= days; n++) {
    const key = new Date(y,m,n).toDateString(), list = byDay[key] || [];
    const colors = [...new Set(list.flatMap(groupsOf))].map(g => GROUPS[g][1]);
    if (list.length && !colors.length) colors.push('#22a85a');
    const bg = colors.length ? `background:linear-gradient(90deg,${colors.map((c,i) => `${c} ${i*100/colors.length}% ${(i+1)*100/colors.length}%`).join(',')})` : '';
    cells += `<button class="day ${key === new Date().toDateString() ? 'now' : ''} ${colors.length ? 'hit' : ''}" style="${bg}" data-day="${key}">${n}</button>`;
  }
  const sel = byDay[picked] || [];
  main.innerHTML = `<h1>Kalendarz</h1>
    <div class="row"><button id="prev">◀</button><b>${month.toLocaleDateString('pl-PL',{month:'long',year:'numeric'})}</b><button id="next">▶</button></div>
    <div class="cal">${cells}</div>
    ${sel.map(h => `<div class="card"><b>${esc(h.plan)}</b><p class="muted">${clock(h.secs)} · serie ${h.done}/${h.total} · ${groupsOf(h).map(g => GROUPS[g][0]).join(' + ')}</p></div>`).join('')}
    <div class="card">${Object.values(GROUPS).map(([l,c]) => `<p class="legend"><i style="background:${c}"></i>${l}</p>`).join('')}</div>
    <h2>Gotowe układy tygodnia</h2>${TEMPLATES.map(([name],i) => `<button class="big" data-tpl="${i}">${name}</button>`).join('')}`;
  $('#prev').onclick = () => { month = new Date(y,m-1,1); calendar(); };
  $('#next').onclick = () => { month = new Date(y,m+1,1); calendar(); };
  main.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { picked = b.dataset.day; calendar(); });
  main.querySelectorAll('[data-tpl]').forEach(b => b.onclick = async () => {
    const [name, week] = TEMPLATES[b.dataset.tpl];
    if (Object.values(week).some(id => !planById(id))) return say('Brakuje jednego z planów z tego układu (został usunięty).');
    if (!await ask(`Ustawić „${name}”? Zastąpi to obecny tydzień.`, 'Ustaw')) return;
    db.week = {...week}; save(); tab = 'today'; render();
  });
}

function profile() {
  main.innerHTML = `<h1>Profil</h1><div class="card center">${sprite('hero','#4ade80',120)}<p class="muted">Wkrótce</p><p class="muted">Wersja aplikacji: 6</p></div>`;
}

/* klepsydra na przerwie: p = jaka część czasu została (0–1) */
function hourglass(cv, p, t) {
  const g = cv.getContext('2d');
  const px = (x,y,c,w=1) => { g.fillStyle = c; g.fillRect(x,y,w,1); };
  g.clearRect(0,0,24,32);
  px(3,1,'#b7773c',18); px(3,2,'#b7773c',18); px(3,29,'#b7773c',18); px(3,30,'#b7773c',18);
  for (let y = 3; y <= 28; y++) {
    const half = Math.max(1, Math.round(Math.abs(y - 15.5) * .6));
    px(12-half-1,y,'#cfe8ff'); px(12+half,y,'#cfe8ff');
    const top = y <= 15 && y > 15 - Math.round(p*11);
    const bottom = y >= 29 - Math.round((1-p)*11);
    if (top || bottom) px(12-half,y,'#f2c230',half*2);
  }
  if (p > 0) for (let y = 16; y <= 28; y++) if ((y - Math.floor(t/90)) % 3 === 0) px(11 + (y%2), y, '#ffe27a');
}
