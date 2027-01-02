const KEY = 'calipp';
const DAYS = ['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
const LEVELS = ['Początkujący','Średni','Zaawansowany'];
const CATS = ['Klatka','Plecy','Barki','Biceps','Triceps','Ramiona','Nogi','Brzuch','Cardio','Rozgrzewka','Rozciąganie'];
const WARMUP = ['marsz','krazenia','krazenia-bioder','wymachy-nog','sklony-dynamiczne'];
const STRETCH = ['roz-klatka','roz-uda','roz-tyl','roz-biodra','roz-plecy'];

const $ = s => document.querySelector(s);
const extras = () => `<div class="card"><label class="row">Rozgrzewka przed treningiem<input type="checkbox" data-extra="warmup" ${db.warmup ? 'checked' : ''}></label><label class="row">Rozciąganie po treningu<input type="checkbox" data-extra="stretch" ${db.stretch ? 'checked' : ''}></label></div>`;
const bindExtras = () => document.querySelectorAll('[data-extra]').forEach(c => c.onchange = () => { db[c.dataset.extra] = c.checked; save(); });
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const clock = s => Math.floor(s/60) + ':' + String(Math.floor(s%60)).padStart(2,'0');
const opts = (list, sel) => list.map(([v,l]) => `<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');
const num = (v, min, max) => Math.min(max, Math.max(min, parseInt(v,10) || min));

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db) db = DEFAULTS();
// dane z wcześniejszych wersji: dołóż nowe ćwiczenia i ustawienia
function upgrade() {
  // nowe ćwiczenia dokładamy raz, żeby usunięte przez użytkownika nie wracały
  const add = DEFAULTS().exercises.filter(e => (e.cat === 'Rozgrzewka' || e.cat === 'Rozciąganie' || (!db.added20 && ADDED.includes(e.id))) && !db.exercises.some(x => x.id === e.id));
  db.exercises.push(...add);
  db.added20 = true;
  db.warmup ??= true; db.stretch ??= true;
  db.equip ??= {};
  // dawna grupa „Ramiona” podzielona na biceps i triceps (własne ćwiczenia zostają bez zmian)
  let split = 0;
  for (const e of db.exercises) {
    const cat = e.cat === 'Ramiona' && DEFAULTS().exercises.find(d => d.id === e.id)?.cat;
    if (cat && cat !== 'Ramiona') { e.cat = cat; split++; }
  }
  return migrate() || add.length > 0 || split > 0;
}
const migrated = upgrade();
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { say('Nie udało się zapisać danych w telefonie.'); }
};
if (migrated) save();
const exById = id => db.exercises.find(e => e.id === id);
const planById = id => db.plans.find(p => p.id === id);
const unit = ex => ex.type === 't' ? 's' : 'powt.';
const needOf = ex => ex.eq ?? NEEDS[ex.id] ?? '';
const canDo = ex => needOf(ex).split(' ').filter(Boolean).every(k => db.equip[k]);
const planItems = p => p.items.filter(i => canDo(exById(i.ex)));
// gotowy plan chowamy, gdy odpada co najmniej połowa albo jest „na drążek”; własny dopiero, gdy nic nie zostaje
function planOk(p) {
  const n = planItems(p).length;
  if (!/^plan-\d+$/.test(p.id)) return n > 0;
  return n * 2 > p.items.length && !(/drążek/i.test(p.name) && !db.equip.drazek);
}

/* ---------- dźwięki ---------- */
let ac;
function tone(freqs, len = .15) {
  if (!db.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    freqs.forEach((f,i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i*len;
      o.frequency.value = f;
      g.gain.setValueAtTime(.4, t);
      g.gain.exponentialRampToValueAtTime(.001, t+len);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t+len);
    });
  } catch (e) {}
}
const SND = {
  next:   () => tone([523,784]),
  done:   () => tone([659,880,1175],.13),
  restEnd:() => tone([880,880,1320],.2),
  tick:   () => tone([440],.1),
  finish: () => tone([523,659,784,1047],.2),
  hit:    () => tone([196,131,98],.09)
};
const buzz = p => navigator.vibrate && navigator.vibrate(p);

/* ---------- ekrany ---------- */
let tab = 'today';
const main = $('#main');

function render() {
  drawAvatar();
  if (location.hash !== '#' + tab) window.history.pushState(null, '', '#' + tab);
  document.querySelectorAll('#drawer [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ({today, map, calendar, plans, exercises, history: historyScreen, profile})[tab]();
  window.scrollTo(0,0);
}
const drawer = $('#drawer');
$('#menu').innerHTML = sprite('menu');
drawAvatar();
$('#me').onclick = () => { tab = 'profile'; render(); };
$('#menu').onclick = () => drawer.hidden = false;
drawer.onclick = e => {
  const b = e.target.closest('[data-tab]');
  if (b) { tab = b.dataset.tab; render(); }
  if (b || e.target === drawer) drawer.hidden = true;
};

function planSummary(p) {
  const items = planItems(p), sets = items.reduce((a,i) => a + i.sets, 0), off = p.items.length - items.length;
  return `${p.level} · ${items.length} ćw. · ${sets} serii${off ? ` · ${off} ukryte (brak sprzętu)` : ''}`;
}

function today() {
  const d = new Date().getDay(), p = planById(db.week[d]);
  const done = db.history.filter(h => new Date(h.date).toDateString() === new Date().toDateString());
  main.innerHTML = weekStrip() + `<h1>${DAYS[d]}</h1>` + mapCard() +
    (done.length ? todayCard(done) : '') +
    (p && !planOk(p) ? `<div class="card"><h2>${esc(p.name)}</h2><p>Ten plan wymaga sprzętu, którego nie masz zaznaczonego w profilu.</p></div>`
    : p ? `<div class="card"><h2>${esc(p.name)}</h2><p class="muted">${planSummary(p)}</p>
      <details class="list"><summary>Pokaż ćwiczenia</summary><ul>${planItems(p).map(i => { const e = exById(i.ex); return `<li>${esc(e.name)}: ${i.sets} × ${i.target} ${unit(e)}</li>`; }).join('')}</ul></details>
      ${doneToday() ? '<p class="muted">Dzisiejszy trening zaliczony. Dodatkowy uruchomisz w zakładce „Plany”.</p>' : '<button class="big ok" id="go">Start treningu</button>'}</div>`
    : `<div class="card"><p>Na dziś nie masz przypisanego planu. Przypisz go poniżej albo uruchom dowolny z zakładki „Plany”.</p></div>`) +
    extras() + `<h2>Mój tydzień</h2><div class="card">${[1,2,3,4,5,6,0].map(n => `<label class="row">${DAYS[n]}
      <select data-day="${n}">${opts([['','odpoczynek'], ...db.plans.filter(p => planOk(p) || p.id === db.week[n]).map(p => [p.id,p.name])], db.week[n] || '')}</select></label>`).join('')}</div>`;
  bindExtras();
  if (game()) $('#tomap').onclick = () => { tab = 'map'; render(); };
  main.querySelectorAll('[data-week]').forEach(b => b.onclick = () => { picked = b.dataset.week; month = new Date(picked); tab = 'calendar'; render(); });
  if ($('#go')) $('#go').onclick = () => start(p);
  main.querySelectorAll('[data-day]').forEach(s => s.onchange = () => { db.week[s.dataset.day] = s.value; save(); render(); });
}

function plans() {
  main.innerHTML = `<h1>Plany</h1>${doneToday() ? '<div class="card"><p>Dzisiejszy trening już zaliczony. „Start” uruchomi <b>trening dodatkowy</b>: ' + (game() ? 'bez punktów, mapy i wpisu w historii' : 'bez wpisu w historii') + '.</p></div>' : ''}<button class="big" id="add">+ Nowy plan</button>` + extras() +
    LEVELS.map(l => { const list = db.plans.filter(p => p.level === l && planOk(p)); return list.length ? `<h2>${l}</h2>` + list.map(p => `
      <div class="card"><h3>${esc(p.name)}</h3><p class="muted">${planSummary(p)}</p>
      <div class="btns"><button class="ok" data-go="${p.id}">Start</button><button data-edit="${p.id}">Edytuj</button></div></div>`).join('') : ''; }).join('') +
    (db.plans.some(p => !planOk(p)) ? `<p class="muted">Ukryte (brak sprzętu): ${db.plans.filter(p => !planOk(p)).map(p => esc(p.name)).join(', ')}</p>` : '');
  bindExtras();
  $('#add').onclick = () => editPlan();
  main.querySelectorAll('[data-go]').forEach(b => b.onclick = () => start(planById(b.dataset.go)));
  main.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editPlan(planById(b.dataset.edit)));
}

function editPlan(orig) {
  const p = orig ? JSON.parse(JSON.stringify(orig)) : {id: uid(), name: '', level: LEVELS[0], items: []};
  const draw = () => {
    main.innerHTML = `<h1>${orig ? 'Edycja planu' : 'Nowy plan'}</h1>
      <label>Nazwa<input id="name" value="${esc(p.name)}" maxlength="60"></label>
      <label>Poziom<select id="level">${opts(LEVELS.map(l=>[l,l]), p.level)}</select></label>
      ${p.items.map((it,i) => `<div class="card">
        <select data-i="${i}" data-k="ex">${opts(db.exercises.filter(e => canDo(e) || e.id === it.ex).map(e => [e.id, `${e.cat}: ${e.name}${canDo(e) ? '' : ' (brak sprzętu)'}`]), it.ex)}</select>
        <div class="three">
          <label>Serie<input type="number" inputmode="numeric" data-i="${i}" data-k="sets" value="${it.sets}"></label>
          <label>${exById(it.ex).type === 't' ? 'Sekundy' : 'Powtórzenia'}<input type="number" inputmode="numeric" data-i="${i}" data-k="target" value="${it.target}"></label>
          <label>Przerwa (s)<input type="number" inputmode="numeric" data-i="${i}" data-k="rest" value="${it.rest}"></label>
        </div>
        <div class="btns"><button data-up="${i}">↑ Wyżej</button><button data-del="${i}">Usuń</button></div></div>`).join('')}
      <button class="big" id="addEx">+ Dodaj ćwiczenie</button>
      <button class="big ok" id="save">Zapisz plan</button>
      <div class="btns"><button id="cancel">Anuluj</button>${orig ? '<button class="bad" id="remove">Usuń plan</button>' : ''}</div>`;
    $('#name').oninput = e => p.name = e.target.value;
    $('#level').onchange = e => p.level = e.target.value;
    main.querySelectorAll('[data-k]').forEach(el => el.onchange = () => {
      const it = p.items[el.dataset.i], k = el.dataset.k;
      if (k === 'ex') { it.ex = el.value; draw(); return; }
      it[k] = num(el.value, k === 'rest' ? 0 : 1, k === 'sets' ? 20 : 3600);
      el.value = it[k];
    });
    main.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i) [p.items[i-1], p.items[i]] = [p.items[i], p.items[i-1]]; draw(); });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { p.items.splice(+b.dataset.del, 1); draw(); });
    $('#addEx').onclick = () => { p.items.push({ex: db.exercises[0].id, sets: 3, target: 10, rest: 60}); draw(); };
    $('#save').onclick = () => {
      p.name = p.name.trim();
      if (!p.name || !p.items.length) return say('Podaj nazwę i dodaj co najmniej jedno ćwiczenie.');
      if (orig) db.plans[db.plans.indexOf(orig)] = p; else db.plans.push(p);
      save(); render();
    };
    $('#cancel').onclick = render;
    if (orig) $('#remove').onclick = async () => {
      if (!await ask('Usunąć ten plan?', 'Usuń')) return;
      db.plans.splice(db.plans.indexOf(orig), 1);
      for (const d in db.week) if (db.week[d] === orig.id) db.week[d] = '';
      save(); render();
    };
  };
  draw(); window.scrollTo(0,0);
}

const opened = new Set(); // rozwinięte pozycje katalogu
function exercises() {
  const fold = key => `data-key="${key}" ${opened.has(key) ? 'open' : ''}`;
  main.innerHTML = `<h1>Ćwiczenia</h1><button class="big" id="add">+ Nowe ćwiczenie</button>` +
    CATS.map(c => { const list = db.exercises.filter(e => e.cat === c && canDo(e)); return list.length ? `
      <details class="card cat" ${fold(c)}><summary>${bodyIcon(c)} ${c} (${list.length})</summary>
      ${list.map(e => `<details class="ex" ${fold(e.id)}><summary>${esc(e.name)}</summary>
        ${animTag(e)}
        <p class="muted">${esc(e.desc) || 'Brak opisu.'}</p><p class="muted">Liczone w ${e.type === 't' ? 'sekundach' : 'powtórzeniach'}</p>
        ${game() ? `<p class="muted">${String(ptsOf(e)).replace('.', ',')} pkt za ${e.type === 't' ? 'sekundę' : 'powtórzenie'}</p>` : ''}
        ${weighted(e) && maxKg(e.id) ? `<p class="muted">Największy ciężar: ${kgText(maxKg(e.id))} kg</p>` : ''}
        <p>${sprite('flame','#ff8a2a',18)} ok. ${perMin(e)} kcal na minutę (dla Ciebie)</p>
        <button data-id="${e.id}">Edytuj</button></details>`).join('')}</details>` : ''; }).join('');
  main.querySelectorAll('[data-key]').forEach(d => d.ontoggle = () => d.open ? opened.add(d.dataset.key) : opened.delete(d.dataset.key));
  $('#add').onclick = () => editExercise();
  main.querySelectorAll('[data-id]').forEach(b => b.onclick = () => editExercise(exById(b.dataset.id)));
}

function editExercise(orig) {
  const e = orig || {name: '', cat: CATS[0], type: 'r', desc: ''};
  main.innerHTML = `<h1>${orig ? 'Edycja ćwiczenia' : 'Nowe ćwiczenie'}</h1>
    <label>Nazwa<input id="name" value="${esc(e.name)}" maxlength="60"></label>
    <label>Partia<select id="cat">${opts(CATS.filter(c => c !== 'Ramiona' || e.cat === c).map(c=>[c,c]), e.cat)}</select></label>
    <label>Liczone w<select id="type">${opts([['r','powtórzeniach'],['t','sekundach']], e.type)}</select></label>
    <label>Intensywność (do kalorii)<select id="met">${opts([...new Set([2.3,2.8,3,3.5,3.8,4.8,6.5,7.5,11, metOf(e)])].sort((a,b) => a-b).map(m => [String(m), m + ' MET']), String(metOf(e)))}</select></label>
    <label>Trudność${game() ? ' (punkty)' : ''}<select id="diff">${opts([['','domyślna'], ['1','1 – bardzo łatwe'], ['2','2 – łatwe'], ['3','3 – średnie'], ['4','4 – trudne'], ['5','5 – bardzo trudne']], String(e.diff || ''))}</select></label>
    <div class="card"><p>Potrzebny sprzęt</p>${Object.entries(EQUIP).map(([k,l]) => `<label class="row">${l}<input type="checkbox" data-need="${k}" ${needOf(e).split(' ').includes(k) ? 'checked' : ''}></label>`).join('')}</div>
    <label>Animacja<select id="anim">${opts([...(animOf(e) ? [] : [['', 'brak (na razie)']]), ...db.exercises.filter(x => Object.hasOwn(A, x.id)).map(x => [x.id, x.name])], animOf(e))}</select></label>
    <label>Opis<textarea id="desc" rows="3" maxlength="300">${esc(e.desc)}</textarea></label>
    <button class="big ok" id="save">Zapisz</button>
    <div class="btns"><button id="cancel">Anuluj</button>${orig ? '<button class="bad" id="remove">Usuń</button>' : ''}</div>`;
  window.scrollTo(0,0);
  $('#save').onclick = () => {
    const data = {name: $('#name').value.trim(), cat: $('#cat').value, type: $('#type').value, desc: $('#desc').value.trim(), met: Number($('#met').value), anim: $('#anim').value, diff: Number($('#diff').value), eq: [...main.querySelectorAll('[data-need]:checked')].map(c => c.dataset.need).join(' ')};
    if (!data.name) return say('Podaj nazwę.');
    if (orig) Object.assign(orig, data); else db.exercises.push({id: uid(), ...data});
    save(); render();
  };
  $('#cancel').onclick = render;
  if (orig) $('#remove').onclick = async () => {
    const used = db.plans.filter(p => p.items.some(i => i.ex === orig.id));
    if (used.length) return say('Najpierw usuń to ćwiczenie z planów: ' + used.map(p => p.name).join(', '));
    if (!await ask('Usunąć to ćwiczenie?', 'Usuń')) return;
    db.exercises.splice(db.exercises.indexOf(orig), 1);
    save(); render();
  };
}

function historyScreen() {
  const week = db.history.filter(h => Date.now() - h.date < 7*864e5).length;
  main.innerHTML = `<h1>Historia</h1>
    <p class="muted">Treningi łącznie: ${db.history.length} · w ostatnich 7 dniach: ${week}</p>` +
    (db.history.length ? [...db.history].reverse().map(h => `<details class="card">
      <summary><b>${esc(h.plan)}</b><br><span class="muted">${new Date(h.date).toLocaleString('pl-PL',{dateStyle:'medium',timeStyle:'short'})} · ${clock(h.secs)} · ${kcalOf(h)} kcal${game() ? ` · +${fmt(h.xp || 0)} pkt` : ''} · serie ${h.done}/${h.total}${h.full ? '' : ' · przerwany'}</span></summary>
      <ul>${sets(h).map(l => `<li>${esc(l.name)}, seria ${l.set}: ${logText(l)}</li>`).join('')}</ul>
      <button class="bad" data-del="${h.date}">Usuń wpis</button></details>`).join('') : '<div class="card">Tu pojawią się ukończone treningi.</div>') +
    `<h2>Kopia zapasowa i ustawienia</h2><div class="card">
      <div class="btns"><button id="exp">Eksportuj dane</button><button id="imp">Importuj dane</button></div>
      <input type="file" id="file" accept=".json,application/json" hidden>
      <label class="row">Dźwięki<input type="checkbox" id="sound" ${db.sound ? 'checked' : ''}></label></div>`;
  main.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!await ask('Usunąć ten wpis?', 'Usuń')) return;
    db.history = db.history.filter(h => h.date !== +b.dataset.del); save(); render();
  });
  $('#sound').onchange = e => { db.sound = e.target.checked; save(); SND.next(); };
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], {type: 'application/json'}));
    a.download = 'calipp-kopia-' + new Date().toISOString().slice(0,10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      const oldLog = h => h.log.every(l => typeof l.name === 'string' && [l.set,l.target,l.secs].every(Number.isFinite) && ['s','powt.'].includes(l.unit) && (l.reps === undefined || Number.isFinite(l.reps)));
      const newLog = h => typeof h.g === 'string' && (h.lx === undefined || Number.isFinite(h.lx)) && Number.isFinite(h.xp) && Object.values(h.w || {}).every(a => Array.isArray(a) && a.every(Number.isFinite)) && h.log.every(([id, ...v]) => safe({id}) && v.every(Number.isFinite));
      // Identyfikatory trafiają do HTML, więc dopuszczamy tylko bezpieczne znaki.
      const safe = x => /^[\w-]+$/.test(x.id);
      const ok = [1,2].includes(d.v) && d.exercises.every(safe) && d.plans.every(p => safe(p) && LEVELS.includes(p.level) &&
        p.items.every(i => d.exercises.some(x => x.id === i.ex) && [i.sets,i.target,i.rest].every(Number.isFinite))) &&
        Object.entries(d.ref || {}).every(([id, r]) => safe({id}) && typeof r[0] === 'string' && ['r','t'].includes(r[1])) &&
        d.history.every(h => [h.date,h.secs,h.done,h.total].every(Number.isFinite) && (h.g === undefined ? oldLog(h) : newLog(h)));
      if (!ok) throw 0;
      if (!await ask('Zastąpić obecne dane danymi z pliku?', 'Zastąp')) return;
      db = d; upgrade(); save(); drawAvatar(); render();
    } catch (err) { say('To nie jest poprawny plik kopii Calipp.'); }
  };
}

/* ---------- tryb treningu ---------- */
let W = null, timer = null, wake = null, pausedAt = 0, offset = 0;
const now = () => (pausedAt || Date.now()) - offset; // stoi, gdy otwarte jest pytanie
const view = $('#workout');

async function keepAwake() {
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (W && !document.hidden) keepAwake(); });

const RUN = 'calipp-run';
function keep() {
  if (!W || !W.steps) return;
  try { localStorage.setItem(RUN, JSON.stringify({...W, elapsed: now() - W.t0, at: Date.now()})); } catch (e) {}
}
document.addEventListener('visibilitychange', keep);
window.addEventListener('pagehide', keep);

function every(fn) {
  clearInterval(timer);
  timer = setInterval(fn, 200);
  fn();
}

function start(plan) {
  const steps = [];
  const extra = (ids, on, phase) => on ? ids.filter(id => exById(id) && !plan.items.some(i => i.ex === id))
    .map(id => ({ex: id, target: 30, sets: 1, rest: 5, phase})) : [];
  const items = planItems(plan);
  if (!items.length) return say('Do tego planu brakuje Ci sprzętu.');
  [...extra(WARMUP, db.warmup, 'Rozgrzewka'), ...items, ...extra(STRETCH, db.stretch, 'Rozciąganie')].forEach((it, idx) => {
    for (let s = 1; s <= it.sets; s++) steps.push({...it, idx, set: s, ex: exById(it.ex)});
  });
  W = {plan: plan.name, steps, i: 0, t0: now(), log: [], extra: doneToday()};
  const adv = adventure();
  if (game() && adv.boss && !W.extra) W.boss = {hp: adv.hp, dmg: adv.dmg};
  view.hidden = false; document.body.classList.add('training');
  keepAwake(); showStep();
}

function frame(inner) {
  view.innerHTML = `<header><button id="quit">✕ Zakończ</button>${bodyIcon(W.steps[Math.min(W.i, W.steps.length-1)].ex.cat, 64)}<span>${W.i+1} / ${W.steps.length}</span></header>
    <progress max="${W.steps.length}" value="${W.i}"></progress>${W.boss ? fightHead(W) : ''}${inner}`;
  $('#quit').onclick = async () => {
    const run = W;
    pausedAt = Date.now();
    const yes = await ask(W.extra ? 'Zakończyć trening dodatkowy? Nie zapisuje się w historii.' : 'Zakończyć trening? Wykonane serie zapiszą się w historii.', 'Zakończ', 'Ćwiczę dalej');
    offset += Date.now() - pausedAt; pausedAt = 0;
    if (yes && W === run) finish(false);
  };
}

function showStep() {
  keep();
  const s = W.steps[W.i];
  const timed = s.ex.type === 't';
  let began = now() + 3000, last = null; // 3 sekundy na przeczytanie
  const heavy = weighted(s.ex), top = heavy ? maxKg(s.ex.id) : 0;
  let kg = heavy ? lastKg(s.ex, W.log) : undefined;
  frame(`${W.boss && W.boss.dmg < W.boss.hp ? bossArt('low') : ''}<section><p class="muted">${s.phase || `${esc(s.ex.cat)} · seria ${s.set} z ${s.sets}`}</p>
    <h1>${esc(s.ex.name)}</h1>${W.boss ? (s.ex.cat === BOSS.weak ? '<p class="y">SŁABY PUNKT ×2</p>' : '') : `${animTag(s.ex)}<p class="muted">${esc(s.ex.desc)}</p>`}
    ${timed ? `<p class="target">${s.target} s</p>` : `<div class="stepper"><button id="minus" aria-label="Mniej">−</button><div><b id="reps">${s.target}</b><small>powt.${best(s.ex).top ? ` · rekord ${best(s.ex).top}` : ''}</small></div><button id="plus" aria-label="Więcej">+</button></div>`}
    ${heavy ? `<div class="stepper"><button id="kminus" aria-label="Lżej">−</button><div><input id="kg" type="number" inputmode="decimal" step="any" value="${kg}" aria-label="Ciężar w kg"><small>${isBar(s.ex) ? 'kg (cała sztanga)' : ONE_HAND.includes(s.ex.id) ? 'kg' : 'kg na hantel'}${top ? ` · rekord ${kgText(top)}` : ''}</small></div><button id="kplus" aria-label="Ciężej">+</button></div>` : ''}
    <div class="time" id="t"></div></section>
    <footer><button class="big ${W.boss ? 'bad' : 'ok'}" id="done">${W.boss ? '⚔ Atakuj' : '✓ Gotowe'}</button>
    <button class="big" id="skip">Pomiń ćwiczenie</button></footer>`);
  setTime($('#t'), 3);
  let reps = s.target; // można poprawić w trakcie serii
  if (!timed) for (const [id, d] of [['#minus', -1], ['#plus', 1]])
    $(id).onclick = () => { reps = Math.max(0, Math.min(999, reps + d)); $('#reps').textContent = reps; };
  if (heavy) for (const [id, d] of [['#kminus', -1], ['#kplus', 1]])
    $(id).onclick = () => { kg = Math.max(0, Math.min(500, kg + d * (isBar(s.ex) ? 2.5 : 1))); $('#kg').value = kg; };
  if (heavy) $('#kg').oninput = e => kg = Math.max(0, Math.min(500, Number(e.target.value) || 0));
  const cv = view.querySelector('canvas[data-anim]');
  if (cv) drawAnim(cv, Date.now());
  SND.next();

  const complete = () => {
    clearInterval(timer);
    const secs = Math.round((now() - began) / 1000);
    SND.done(); buzz(200);
    record(secs, timed ? undefined : reps);
  };
  const record = (secs, reps) => {
    W.log.push({id: s.ex.id, name: s.ex.name, set: s.set, target: s.target, reps, unit: unit(s.ex), secs, skipped: false, g: groupOf(s.ex), met: metOf(s.ex), ...(heavy && {kg})});
    if (W.boss && W.boss.dmg < W.boss.hp) {
      const d = Math.round(setDamage(s.ex, reps, secs, s.target, heavy ? kg : undefined));
      W.boss.dmg += d; W.hit = {d, weak: s.ex.cat === BOSS.weak};
    }
    W.i++;
    if (W.i >= W.steps.length) return finish(true);
    keep();
    if (!timed) return rest(s.rest);
    if (W.boss) return rest(s.rest);
    frame(`<section><div class="check">${sprite('check','#fff',80)}</div><h1>Zrobione!</h1></section>`);
    const run = W;
    setTimeout(() => { if (W === run) rest(s.rest); }, 1200);
  };

  const count = () => every(() => {
    const el = (now() - began) / 1000;
    $('#t').classList.toggle('ready', el < 0);
    if (el < 0) { // przygotowanie: 3, 2, 1
      const n = Math.ceil(-el);
      setTime($('#t'), n);
      if (n !== last) { last = n; SND.tick(); }
      return;
    }
    if (!timed) {
      if (last !== 'go') { last = 'go'; SND.next(); }
      setTime($('#t'), clock(el)); return;
    }
    if (last === 1) SND.next(); // start
    const left = Math.ceil(s.target - el);
    if (left <= 0) return complete();
    if (last !== null && left <= 3 && left !== last) SND.tick();
    if (last !== left) last = left;
    setTime($('#t'), clock(left));
  });

  $('#skip').onclick = () => {
    clearInterval(timer);
    // pomija wszystkie pozostałe serie tego ćwiczenia
    while (W.i < W.steps.length && W.steps[W.i].idx === s.idx) {
      const x = W.steps[W.i++];
      W.log.push({name: x.ex.name, set: x.set, target: x.target, unit: unit(x.ex), secs: 0, skipped: true});
    }
    if (W.i >= W.steps.length) return finish(true);
    showStep();
  };
  $('#done').onclick = () => { if (now() > began) complete(); };
  count();
}

function rest(secs) {
  if (!secs && W.hit) secs = 3; // chwila na zobaczenie trafienia
  if (!secs) return showStep();
  let end = now() + secs*1000, last = null;
  const n = W.steps[W.i];
  const strike = W.boss ? hitView(W) : '';
  frame(`${strike}<section><p class="muted">Przerwa</p><canvas id="glass" width="24" height="32"${strike ? ' style="display:none"' : ''}></canvas><div class="time" id="t"></div>
    <p>Następne: <b>${esc(n.ex.name)}</b><br>${n.phase || `seria ${n.set} z ${n.sets}`} · ${n.target} ${unit(n.ex)}</p></section>
    <footer><button class="big" id="more">+15 s</button><button class="big ok" id="next">Pomiń przerwę</button></footer>`);
  let total = secs*1000;
  $('#more').onclick = () => { end += 15000; total += 15000; };
  $('#next').onclick = () => { clearInterval(timer); showStep(); };
  every(() => {
    const left = Math.ceil((end - now()) / 1000);
    hourglass($('#glass'), Math.max(0, Math.min(1, (end - now()) / total)), now());
    if (left <= 0) {
      clearInterval(timer);
      SND.restEnd(); buzz([200,100,200]);
      const run = W;
      setTimeout(() => { if (W === run) showStep(); }, 700);
      return;
    }
    if (left <= 3 && left !== last) { last = left; SND.tick(); }
    setTime($('#t'), clock(left));
  });
}

function finish(full) {
  clearInterval(timer);
  const done = W.log.filter(l => !l.skipped).length;
  const base = {date: Date.now(), plan: W.plan, secs: Math.round((now() - W.t0)/1000), done, total: W.steps.length, full};
  base.kcal = kcalOf({...base, log: W.log});
  const before = level(), tiers = BADGES.map(tierOf), journey = adventure();
  const rec = pack(base, W.log);
  localStorage.removeItem(RUN);
  const extra = W.extra;
  if (done && !extra) { db.history.push(rec); save(); }
  const close = () => {
    W = null; view.hidden = true; document.body.classList.remove('training');
    if (wake) { wake.release().catch(() => {}); wake = null; }
    render();
  };
  if (!done || (!full && !(game() && adventure().wins > journey.wins))) return close();
  SND.finish(); buzz([300,100,300]);
  view.innerHTML = `<section><div class="check">${sprite('check','#fff',80)}</div><h1>${extra ? 'Trening dodatkowy!' : full ? 'Trening ukończony!' : 'Koniec treningu'}</h1>
    ${stats(rec.secs, rec.kcal, extra ? undefined : rec.xp)}<p>Wykonane serie: ${done} z ${rec.total}</p>${extra ? '<p class="muted">' + (game() ? 'Nie liczy się do punktów, mapy ani historii.' : 'Nie zapisuje się w historii.') + '</p>' : ''}
    ${extra ? '' : (game() ? victory(journey) + levelUp(before) : '') + newBadges(tiers)}</section>
    <footer><button class="big ok" id="close">Zamknij</button></footer>`;
  W = {finished: true};
  $('#close').onclick = close;
}

const newBadges = old => BADGES.map((b,i) => { const t = tierOf(b);
  return t > old[i] ? `<div class="up">${medal(b, t, 192)}<p>Nowa odznaka: ${b.name} (${TIERS[t-1][0]})</p></div>` : ''; }).join('');
function levelUp(before) {
  const n = level();
  if (n <= before) return '';
  const fresh = Object.keys(ANIMALS).filter(a => avLevel(a) > before && avLevel(a) <= n);
  return `<h2 class="up">Nowy poziom: ${n}!</h2>` + fresh.map(a => `<p>${animal(a, 96)}<br>Odblokowany awatar: ${a}</p>`).join('');
}

const TABS = ['today','map','calendar','plans','exercises','history','profile'];
const fromHash = () => TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
window.addEventListener('popstate', () => { tab = fromHash(); drawer.hidden = true; render(); });
tab = fromHash();
window.history.replaceState(null, '', '#' + tab);
render();
try { // przerwany odświeżeniem trening wraca na tę samą serię
  const r = JSON.parse(localStorage.getItem(RUN));
  if (r && Date.now() - r.at < 6*36e5 && r.i < r.steps.length) {
    W = {...r, t0: Date.now() - r.elapsed};
    view.hidden = false; document.body.classList.add('training');
    keepAwake(); showStep();
  }
} catch (e) { localStorage.removeItem(RUN); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'});
