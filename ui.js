// Pixel art, okienka, menu, kalendarz i profil.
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
  if (h.g !== undefined || Number(h.kcal)) return Math.round(Number(h.kcal) || 0);
  const active = h.log.reduce((a,l) => a + (l.skipped ? 0 : l.secs), 0);
  return Math.round(h.log.reduce((a,l) => a + logKcal(l), 0) + REST_MET * hourly() * Math.max(0, h.secs - active) / 3600);
}
const stats = (secs, kcal, xp) => `<div class="stats">${xp === undefined ? '' : `<span class="xp">+${fmt(xp)} pkt</span>`}<span>${sprite('clock','#cfe8ff',30)} ${clock(secs)}</span><span>${sprite('flame','#ff8a2a',30)} ${kcal} kcal</span></div>`;
function todayCard(done) {
  const sum = f => done.reduce((a,h) => a + f(h), 0);
  return `<div class="card center done">${cheer()}<h2>${done.some(h => h.full) ? 'Trening ukończony!' : 'Trening zaliczony!'}</h2>
    ${stats(sum(h => h.secs), sum(kcalOf), sum(h => h.xp || 0))}
    <details id="details"><summary>Szczegóły</summary>${done.map(h => `<p><b>${esc(h.plan)}</b><br>${h.done}/${h.total} serii · ${clock(h.secs)} · ${kcalOf(h)} kcal</p>
      <ul>${sets(h).map(l => `<li>${esc(l.name)}, seria ${l.set}: ${logText(l)}</li>`).join('')}</ul>`).join('')}</details></div>`;
}

/* okienka w stylu aplikacji zamiast systemowych */
function dialog(msg, yes, no) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="card" role="dialog" aria-modal="true">${sprite('warn','#f2c230',72)}<p>${esc(msg)}</p>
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
const groupsOf = h => (h.g || '').split(' ').filter(g => Object.hasOwn(GROUPS, g));

const TEMPLATES = [
  ['Całe ciało, 3 dni (start)', {1:'plan-0', 3:'plan-0', 5:'plan-0'}],
  ['Pchaj / ciągnij / nogi, 3 dni (drążek)', {1:'plan-3', 3:'plan-4', 5:'plan-5'}],
  ['Góra / dół, 4 dni (drążek)', {1:'plan-3', 2:'plan-5', 4:'plan-4', 5:'plan-5'}]
];

function dayColors(list) { // tło dnia w kolorach trenowanych partii
  const colors = [...new Set(list.flatMap(groupsOf))].map(g => GROUPS[g][1]);
  if (list.length && !colors.length) colors.push('#22a85a');
  return colors.length ? `background:linear-gradient(90deg,${colors.map((c,i) => `${c} ${i*100/colors.length}% ${(i+1)*100/colors.length}%`).join(',')})` : '';
}
function weekStrip() {
  const t = new Date(), offset = (t.getDay() + 6) % 7;
  return `<div class="cal week">${['Pn','Wt','Śr','Cz','Pt','So','Nd'].map((name,i) => {
    const day = new Date(t.getFullYear(), t.getMonth(), t.getDate() - offset + i), key = day.toDateString();
    const bg = dayColors(db.history.filter(h => new Date(h.date).toDateString() === key));
    return `<button class="day ${i === offset ? 'now' : ''} ${bg ? 'hit' : ''}" style="${bg}" data-week="${key}"><small>${name}</small>${day.getDate()}</button>`;
  }).join('')}</div>`;
}

let month = new Date(), picked = '';
function calendar() {
  const y = month.getFullYear(), m = month.getMonth();
  const offset = (new Date(y,m,1).getDay() + 6) % 7, days = new Date(y,m+1,0).getDate();
  const byDay = {};
  db.history.forEach(h => (byDay[new Date(h.date).toDateString()] ||= []).push(h));
  let cells = ['Pn','Wt','Śr','Cz','Pt','So','Nd'].map(d => `<span class="dow">${d}</span>`).join('') + '<span></span>'.repeat(offset);
  for (let n = 1; n <= days; n++) {
    const key = new Date(y,m,n).toDateString(), list = byDay[key] || [];
    const bg = dayColors(list);
    cells += `<button class="day ${key === new Date().toDateString() ? 'now' : ''} ${bg ? 'hit' : ''}" style="${bg}" data-day="${key}">${n}</button>`;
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
  db.history.forEach(h => sets(h).forEach(l => {
    if (l.skipped || l.id !== ex.id) return;
    const v = ex.type === 't' ? (l.unit === 's' ? l.secs : 0) : (l.reps || 0);
    if (v > top) { top = v; date = h.date; }
  }));
  return {top, date};
}
const recordsCard = () => `<h2>Rekordy</h2><div class="card">${POPULAR.map(exById).filter(Boolean).map(e => {
  const r = best(e);
  return `<div class="row rec"><span>${bodyIcon(e.cat, 30)} ${esc(e.name)}</span><b>${r.top ? `${r.top} ${unit(e)}<small>${new Date(r.date).toLocaleDateString('pl-PL')}</small>` : '—'}</b></div>`;
}).join('')}<p class="muted">Najlepsza pojedyncza seria z Twoich treningów.</p></div>`;

function lvlBadge(n) { // pikselowy medal z numerem poziomu
  const p = new Pix(16,16);
  p.oval(8,8,7,7,'#f2c230');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x,y) && x+y < 10) p.set(x,y,'#ffe27a'); else if (p.get(x,y) && x+y > 20) p.set(x,y,'#b9841a');
  p.oval(8,8,5.3,5.3,'#1c2127').outline();
  const t = String(n), x0 = 8 - Math.floor((t.length*4 - 1) / 2) - (t.length === 1 ? 1 : 0);
  [...t].forEach((c,i) => [...DIGITS[c]].forEach((b,j) => { if (b === '1') p.set(x0 + i*4 + j%3, 5 + Math.floor(j/3), '#fff'); }));
  return p.svg(32, 32, `class="lvl" role="img" aria-label="Poziom ${n}"`);
}
const drawAvatar = () => $('#me').innerHTML = animal(avatarOf()) + lvlBadge(level());

function levelBlock() {
  const xp = xpTotal(), n = level(xp), from = lvlXp(n), to = lvlXp(n+1);
  return `<h2>Poziom ${n}</h2><progress max="${to-from}" value="${n >= MAX_LVL ? to-from : xp-from}" aria-label="Postęp do następnego poziomu"></progress>`;
}
const avatarButton = n => avLevel(n) <= level()
  ? `<button data-av="${n}" class="${avatarOf() === n ? 'ok' : ''}">${animal(n, 80)}<span>${n}</span></button>`
  : `<button class="locked" disabled aria-label="Awatar od poziomu ${avLevel(n)}">${animal(n, 80)}<b>lvl. ${avLevel(n)}</b><span>???</span></button>`;

function bmiCard() {
  if (!db.height) return '<p class="muted">Podaj wzrost i wagę, aby zobaczyć BMI.</p>';
  const bmi = weight() / (db.height/100) ** 2, v = Math.round(bmi*10)/10;
  const [label, color] = v < 18.5 ? ['niedowaga','#3b82f6'] : v < 25 ? ['waga prawidłowa','#4ade80'] : v < 30 ? ['nadwaga','#f2c230'] : ['otyłość','#e0453a'];
  return `<p class="bmi" style="color:${color}">BMI ${v.toFixed(1).replace('.', ',')}<br>${label}</p>
    <p class="muted">BMI nie odróżnia mięśni od tłuszczu, więc traktuj je orientacyjnie (dotyczy dorosłych).</p>`;
}

function profile() {
  const field = (id, label, value, hint) => `<label>${label}<input id="${id}" type="number" inputmode="numeric" value="${value || ''}" placeholder="${hint}"></label>`;
  main.innerHTML = `<h1>Profil</h1><div class="card center">${animal(avatarOf(), 160)}${levelBlock()}</div>
    <div class="card"><p>Płeć</p><div class="btns">${[['f','Kobieta'],['m','Mężczyzna']].map(([k,l]) => `<button data-sex="${k}" class="${db.sex === k ? 'ok' : ''}" aria-pressed="${db.sex === k}">${l}</button>`).join('')}</div></div>
    <div class="card">${field('height', 'Wzrost (cm)', db.height, 'np. 175')}${field('kg', 'Waga (kg)', db.weight, '70')}<div id="bmi">${bmiCard()}</div></div>
    <div class="card">${field('age', 'Wiek (lata)', db.age, 'do kalorii')}<p class="muted">Kalorie uwzględnią płeć, gdy podasz też wzrost, wagę i wiek. Bez tego liczę je tylko z wagi.</p></div>
    ${recordsCard()}
    <h2>Wybierz awatar</h2><div class="avatars">${Object.keys(ANIMALS).map(avatarButton).join('')}</div>
    <p class="muted center">Wersja aplikacji: 18</p>`;
  const redo = () => { const y = window.scrollY; save(); profile(); window.scrollTo(0,y); };
  const bind = (id, key, min, max) => $('#'+id).onchange = e => {
    db[key] = e.target.value ? num(e.target.value, min, max) : 0;
    e.target.value = db[key] || '';
    $('#bmi').innerHTML = bmiCard(); save();
  };
  bind('height', 'height', 100, 250); bind('kg', 'weight', 30, 250); bind('age', 'age', 10, 100);
  main.querySelectorAll('[data-sex]').forEach(b => b.onclick = () => { db.sex = b.dataset.sex; drawAvatar(); redo(); });
  main.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { db.avatar = b.dataset.av; drawAvatar(); redo(); });
}

