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

/* kalorie: wartości MET z 2024 Adult Compendium of Physical Activities (pacompendium.com).
   Przypisanie ćwiczeń do kategorii z tabeli jest przybliżone. kcal = MET × masa (kg) × godziny */
const MET = {};
[[2.3,'krazenia'], [2.8,'plank deska-bok hollow brzuszki unoszenie-nog'], [3,'pompki-sciana pompki-kolana pompki-podwyzszenie przysiady'],
 [3.5,'superman anioly most lydki krzeselko'], [3.8,'pompki pompki-szerokie pompki-diamentowe dipy-krzeslo pompki-pike wykroki australijskie wioslowanie-stol'],
 [4.8,'wysokie-kolana'], [6.5,'pompki-nogi-wyzej pompki-lucznicze bulgarski pistolet stanie-sciana'],
 [2.3,'roz-klatka roz-uda roz-tyl roz-biodra roz-plecy'], [3,'marsz krazenia-bioder wymachy-nog sklony-dynamiczne'],
 [7.5,'pajacyki podciaganie podciaganie-podchwyt'], [11,'burpees gorski przysiad-wyskok']]
 .forEach(([m,ids]) => ids.split(' ').forEach(id => MET[id] = m));
const REST_MET = 1.3;
const metOf = ex => Number(ex && (ex.met || MET[ex.id])) || 3.5;
const weight = () => Number(db.weight) || 70;
function hourly() { // kcal na godzinę przy 1 MET
  if (!db.sex || !db.height || !db.age) return weight();
  return (10*weight() + 6.25*db.height - 5*db.age + (db.sex === 'm' ? 5 : -161)) / 24;
}
const perMin = ex => (metOf(ex) * hourly() / 60).toFixed(1).replace('.', ',');
const logKcal = l => l.skipped ? 0 : (Number(l.met) || metOf(db.exercises.find(e => e.name === l.name))) * hourly() * l.secs / 3600;
function kcalOf(h) {
  if (Number(h.kcal)) return Math.round(h.kcal);
  const active = h.log.reduce((a,l) => a + (l.skipped ? 0 : l.secs), 0);
  return Math.round(h.log.reduce((a,l) => a + logKcal(l), 0) + REST_MET * hourly() * Math.max(0, h.secs - active) / 3600);
}
SPR.clock = ['..####..','.#....#.','#...#..#','#...#..#','#...####','#......#','.#....#.','..####..'];
SPR.flame = ['...#....','...##...','..###.#.','.####.#.','.######.','###..###','##....##','.##..##.'];
const stats = (secs, kcal) => `<div class="stats"><span>${sprite('clock','#cfe8ff',30)} ${clock(secs)}</span><span>${sprite('flame','#ff8a2a',30)} ${kcal} kcal</span></div>`;
function todayCard(done) {
  const sum = f => done.reduce((a,h) => a + f(h), 0);
  return `<div class="card center done">${cheer()}<h2>${done.some(h => h.full) ? 'Trening ukończony!' : 'Trening zaliczony!'}</h2>
    ${stats(sum(h => h.secs), sum(kcalOf))}
    <details id="details"><summary>Szczegóły</summary>${done.map(h => `<p><b>${esc(h.plan)}</b><br>${h.done}/${h.total} serii · ${clock(h.secs)} · ${kcalOf(h)} kcal</p>
      <ul>${h.log.map(l => `<li>${esc(l.name)}, seria ${l.set}: ${logText(l)}</li>`).join('')}</ul>`).join('')}</details></div>`;
}

/* ludek z zaznaczoną partią: h głowa, s barki, c klatka, a brzuch, r ręce, l nogi */
const BODY = ['....hhh....','....hhh....','.....n.....','..sscccss..','.rrcccccrr.','.rr.ccc.rr.','.r..aaa..r.','.r..aaa..r.',
  '....aaa....','...lllll...','...ll.ll...','...ll.ll...','...ll.ll...','..lll.lll..'];
const MUSCLES = {Klatka:'c', Plecy:'ca', Barki:'s', Ramiona:'r', Nogi:'l', Brzuch:'a', Cardio:'scarl', Rozgrzewka:'scarl', 'Rozciąganie':'scarl'};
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

const logText = l => l.skipped ? 'pominięte' : l.unit === 's' ? `${l.secs} s` : `${l.reps ?? l.target} powt. (${clock(l.secs)})`;

/* rekordy: najlepsza pojedyncza seria */
const POPULAR = ['pompki','podciaganie','przysiady','dipy-krzeslo','brzuszki','wykroki','burpees','plank'];
function best(ex) {
  let top = 0, date = 0;
  db.history.forEach(h => h.log.forEach(l => {
    if (l.skipped || (l.id ? l.id !== ex.id : l.name !== ex.name)) return;
    const v = ex.type === 't' ? (l.unit === 's' ? l.secs : 0) : (l.reps || 0);
    if (v > top) { top = v; date = h.date; }
  }));
  return {top, date};
}
const recordsCard = () => `<h2>Rekordy</h2><div class="card">${POPULAR.map(exById).filter(Boolean).map(e => {
  const r = best(e);
  return `<div class="row rec"><span>${bodyIcon(e.cat, 30)} ${esc(e.name)}</span><b>${r.top ? `${r.top} ${unit(e)}<small>${new Date(r.date).toLocaleDateString('pl-PL')}</small>` : '—'}</b></div>`;
}).join('')}<p class="muted">Najlepsza pojedyncza seria z Twoich treningów.</p></div>`;

/* awatary: pikselowe zwierzaki 12×12 */
const PAL = {k:'#14181d', w:'#eef1f4', o:'#f28c28', b:'#8a5a33', t:'#e8c39e', g:'#8d99a6', y:'#f2c230', p:'#f29bb0', n:'#4caf50', r:'#e0453a'};
const ANIMALS = {
 'Lis':['o..........o','oo........oo','ooo......ooo','oooooooooooo','oooooooooooo','ookooooookoo','oooooooooooo','wwwooooooww.','.wwwwoowwww.','..wwwkkwww..','...wwwwww...','............'],
 'Kot':['g..........g','gg........gg','gpg......gpg','gggggggggggg','gggggggggggg','ggnkggggnkgg','gggggggggggg','ggwwwppwwwgg','.gwwkwwkwwg.','..gwwwwwwg..','...gggggg...','............'],
 'Pies':['............','..tttttttt..','bbttttttttbb','bbttttttttbb','bbtkttttktbb','bbttttttttbb','bbtwwwwwwtbb','.btwwkkwwtb.','..twwwwwwt..','...wwrrww...','....wrrw....','............'],
 'Panda':['.kk......kk.','kkkk....kkkk','kkwwwwwwwwkk','.wwwwwwwwww.','wwkkwwwwkkww','wkkwkwwkwkkw','wkkkwwwwkkkw','wwwwwkkwwwww','.wwwkwwkwww.','..wwwwwwww..','...wwwwww...','............'],
 'Niedźwiedź':['.bb......bb.','btbb....bbtb','bbbbbbbbbbbb','.bbbbbbbbbb.','bbkbbbbbbkbb','bbbbbbbbbbbb','bbbttttttbbb','bbttkkkkttbb','.bttttktttb.','..bttkktttb.','...bbbbbb...','............'],
 'Żaba':['.nnn....nnn.','nwwwn..nwwwn','nwkwn..nwkwn','nwwwnnnnwwwn','nnnnnnnnnnnn','nnnnnnnnnnnn','npnnnnnnnnpn','nnkkkkkkkknn','.nnnnnnnnnn.','..nnnnnnnn..','............','............'],
 'Lew':['..oooooooo..','.oooooooooo.','ooyyyyyyyyoo','ooyyyyyyyyoo','ooykyyyykyoo','ooyyyyyyyyoo','ooyywkkwyyoo','ooywwwwwwyoo','oooywkkwyooo','.oooyyyyooo.','..oooooooo..','............'],
 'Pingwin':['....kkkk....','..kkkkkkkk..','.kkkkkkkkkk.','.kwwwkkwwwk.','kwwkwwwwkwwk','kwwwwyywwwwk','kwwwyyyywwwk','kkwwwyywwwkk','kkwwwwwwwwkk','.kkwwwwwwkk.','..kkkkkkkk..','..yy....yy..'],
 'Królik':['..ww....ww..','..wpw..wpw..','..wpw..wpw..','..wpw..wpw..','..wwwwwwww..','.wwwwwwwwww.','.wkwwwwwwkw.','.wwwwppwwww.','.wpwwkkwwpw.','..wwwwwwww..','...wwwwww...','............'],
 'Sowa':['b..........b','bbbbbbbbbbbb','bbbbbbbbbbbb','bwwwwbbwwwwb','bwwkwbbwkwwb','bwwwwyywwwwb','bbwwbyybwwbb','bbbtttttbbbb','bbttbttbttbb','.bttttttttb.','..bbbbbbbb..','..yy....yy..']
};
function animal(name, size = 40) {
  const rows = ANIMALS[Object.hasOwn(ANIMALS, name) ? name : 'Lis'];
  let out = '';
  rows.forEach((r,y) => [...r].forEach((c,x) => { if (PAL[c]) out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`; }));
  return `<svg width="${size}" height="${size}" viewBox="0 0 12 12" shape-rendering="crispEdges" role="img" aria-label="${esc(name || 'Lis')}">${out}</svg>`;
}
const drawAvatar = () => $('#me').innerHTML = animal(db.avatar);

function bmiCard() {
  if (!db.height) return '<p class="muted">Podaj wzrost i wagę, aby zobaczyć BMI.</p>';
  const bmi = weight() / (db.height/100) ** 2, v = Math.round(bmi*10)/10;
  const [label, color] = v < 18.5 ? ['niedowaga','#3b82f6'] : v < 25 ? ['waga prawidłowa','#4ade80'] : v < 30 ? ['nadwaga','#f2c230'] : ['otyłość','#e0453a'];
  return `<p class="bmi" style="color:${color}">BMI ${v.toFixed(1).replace('.', ',')}<br>${label}</p>
    <p class="muted">BMI nie odróżnia mięśni od tłuszczu, więc traktuj je orientacyjnie (dotyczy dorosłych).</p>`;
}

function profile() {
  const field = (id, label, value, hint) => `<label>${label}<input id="${id}" type="number" inputmode="numeric" value="${value || ''}" placeholder="${hint}"></label>`;
  main.innerHTML = `<h1>Profil</h1><div class="card center">${animal(db.avatar, 112)}</div>
    <div class="card"><p>Płeć</p><div class="btns">${[['f','Kobieta'],['m','Mężczyzna']].map(([k,l]) => `<button data-sex="${k}" class="${db.sex === k ? 'ok' : ''}" aria-pressed="${db.sex === k}">${l}</button>`).join('')}</div></div>
    <div class="card">${field('height', 'Wzrost (cm)', db.height, 'np. 175')}${field('kg', 'Waga (kg)', db.weight, '70')}<div id="bmi">${bmiCard()}</div></div>
    <div class="card">${field('age', 'Wiek (lata)', db.age, 'do kalorii')}<p class="muted">Kalorie uwzględnią płeć, gdy podasz też wzrost, wagę i wiek. Bez tego liczę je tylko z wagi.</p></div>
    ${recordsCard()}
    <h2>Wybierz awatar</h2><div class="avatars">${Object.keys(ANIMALS).map(n => `<button data-av="${n}" class="${(db.avatar || 'Lis') === n ? 'ok' : ''}">${animal(n, 48)}<span>${n}</span></button>`).join('')}</div>
    <p class="muted center">Wersja aplikacji: 9</p>`;
  const redo = () => { const y = window.scrollY; save(); profile(); window.scrollTo(0,y); };
  const bind = (id, key, min, max) => $('#'+id).onchange = e => {
    db[key] = e.target.value ? num(e.target.value, min, max) : 0;
    e.target.value = db[key] || '';
    $('#bmi').innerHTML = bmiCard(); save();
  };
  bind('height', 'height', 100, 250); bind('kg', 'weight', 30, 250); bind('age', 'age', 10, 100);
  main.querySelectorAll('[data-sex]').forEach(b => b.onclick = () => { db.sex = b.dataset.sex; redo(); });
  main.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { db.avatar = b.dataset.av; drawAvatar(); redo(); });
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
