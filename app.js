const KEY = 'calipp';
const DAYS = ['Niedziela','Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota'];
const LEVELS = ['Początkujący','Średni','Zaawansowany'];
const CATS = ['Klatka','Plecy','Barki','Ramiona','Nogi','Brzuch','Cardio'];

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const clock = s => Math.floor(s/60) + ':' + String(Math.floor(s%60)).padStart(2,'0');
const opts = (list, sel) => list.map(([v,l]) => `<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');
const num = (v, min, max) => Math.min(max, Math.max(min, parseInt(v,10) || min));

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db) db = DEFAULTS();
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { say('Nie udało się zapisać danych w telefonie.'); }
};
const exById = id => db.exercises.find(e => e.id === id);
const planById = id => db.plans.find(p => p.id === id);
const unit = ex => ex.type === 't' ? 's' : 'powt.';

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
  finish: () => tone([523,659,784,1047],.2)
};
const buzz = p => navigator.vibrate && navigator.vibrate(p);

/* ---------- ekrany ---------- */
let tab = 'today';
const main = $('#main');

function render() {
  document.querySelectorAll('#drawer [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  ({today, calendar, plans, exercises, history, profile})[tab]();
  window.scrollTo(0,0);
}
const drawer = $('#drawer');
$('#menu').innerHTML = sprite('menu');
$('#menu').onclick = () => drawer.hidden = false;
drawer.onclick = e => {
  const b = e.target.closest('[data-tab]');
  if (b) { tab = b.dataset.tab; render(); }
  if (b || e.target === drawer) drawer.hidden = true;
};

function planSummary(p) {
  const sets = p.items.reduce((a,i) => a + i.sets, 0);
  return `${p.level} · ${p.items.length} ćw. · ${sets} serii`;
}

function today() {
  const d = new Date().getDay(), p = planById(db.week[d]);
  const done = db.history.filter(h => new Date(h.date).toDateString() === new Date().toDateString());
  const full = done.some(h => h.full);
  main.innerHTML = `<h1>${DAYS[d]}</h1>` +
    (done.length ? `<div class="card center done">${cheer()}<h2>${full ? 'Trening ukończony!' : 'Trening zaliczony!'}</h2>
      <p>${done.map(h => `${esc(h.plan)}: ${h.done}/${h.total} serii, ${clock(h.secs)}`).join('<br>')}</p></div>` : '') +
    (p ? `<div class="card"><h2>${esc(p.name)}</h2><p class="muted">${planSummary(p)}</p>
      <ul>${p.items.map(i => { const e = exById(i.ex); return `<li>${esc(e.name)}: ${i.sets} × ${i.target} ${unit(e)}</li>`; }).join('')}</ul>
      <button class="big ok" id="go">${done.length ? 'Trenuj jeszcze raz' : 'Start treningu'}</button></div>`
    : `<div class="card"><p>Na dziś nie masz przypisanego planu. Przypisz go poniżej albo uruchom dowolny z zakładki „Plany”.</p></div>`) +
    `<h2>Mój tydzień</h2><div class="card">${[1,2,3,4,5,6,0].map(n => `<label class="row">${DAYS[n]}
      <select data-day="${n}">${opts([['','odpoczynek'], ...db.plans.map(p => [p.id,p.name])], db.week[n] || '')}</select></label>`).join('')}</div>`;
  if (p) $('#go').onclick = () => start(p);
  main.querySelectorAll('[data-day]').forEach(s => s.onchange = () => { db.week[s.dataset.day] = s.value; save(); render(); });
}

function plans() {
  main.innerHTML = `<h1>Plany</h1><button class="big" id="add">+ Nowy plan</button>` +
    LEVELS.map(l => { const list = db.plans.filter(p => p.level === l); return list.length ? `<h2>${l}</h2>` + list.map(p => `
      <div class="card"><h3>${esc(p.name)}</h3><p class="muted">${planSummary(p)}</p>
      <div class="btns"><button class="ok" data-go="${p.id}">Start</button><button data-edit="${p.id}">Edytuj</button></div></div>`).join('') : ''; }).join('');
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
        <select data-i="${i}" data-k="ex">${opts(db.exercises.map(e => [e.id, `${e.cat}: ${e.name}`]), it.ex)}</select>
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
    CATS.map(c => { const list = db.exercises.filter(e => e.cat === c); return list.length ? `
      <details class="card cat" ${fold(c)}><summary>${bodyIcon(c)} ${c} (${list.length})</summary>
      ${list.map(e => `<details class="ex" ${fold(e.id)}><summary>${esc(e.name)}</summary>
        <p class="muted">${esc(e.desc) || 'Brak opisu.'}</p><p class="muted">Liczone w ${e.type === 't' ? 'sekundach' : 'powtórzeniach'}</p>
        <button data-id="${e.id}">Edytuj</button></details>`).join('')}</details>` : ''; }).join('');
  main.querySelectorAll('[data-key]').forEach(d => d.ontoggle = () => d.open ? opened.add(d.dataset.key) : opened.delete(d.dataset.key));
  $('#add').onclick = () => editExercise();
  main.querySelectorAll('[data-id]').forEach(b => b.onclick = () => editExercise(exById(b.dataset.id)));
}

function editExercise(orig) {
  const e = orig || {name: '', cat: CATS[0], type: 'r', desc: ''};
  main.innerHTML = `<h1>${orig ? 'Edycja ćwiczenia' : 'Nowe ćwiczenie'}</h1>
    <label>Nazwa<input id="name" value="${esc(e.name)}" maxlength="60"></label>
    <label>Partia<select id="cat">${opts(CATS.map(c=>[c,c]), e.cat)}</select></label>
    <label>Liczone w<select id="type">${opts([['r','powtórzeniach'],['t','sekundach']], e.type)}</select></label>
    <label>Opis<textarea id="desc" rows="3" maxlength="300">${esc(e.desc)}</textarea></label>
    <button class="big ok" id="save">Zapisz</button>
    <div class="btns"><button id="cancel">Anuluj</button>${orig ? '<button class="bad" id="remove">Usuń</button>' : ''}</div>`;
  window.scrollTo(0,0);
  $('#save').onclick = () => {
    const data = {name: $('#name').value.trim(), cat: $('#cat').value, type: $('#type').value, desc: $('#desc').value.trim()};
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

function history() {
  const week = db.history.filter(h => Date.now() - h.date < 7*864e5).length;
  main.innerHTML = `<h1>Historia</h1>
    <p class="muted">Treningi łącznie: ${db.history.length} · w ostatnich 7 dniach: ${week}</p>` +
    (db.history.length ? [...db.history].reverse().map(h => `<details class="card">
      <summary><b>${esc(h.plan)}</b><br><span class="muted">${new Date(h.date).toLocaleString('pl-PL',{dateStyle:'medium',timeStyle:'short'})} · ${clock(h.secs)} · serie ${h.done}/${h.total}${h.full ? '' : ' · przerwany'}</span></summary>
      <ul>${h.log.map(l => `<li>${esc(l.name)}, seria ${l.set}: ${l.skipped ? 'pominięte' : `${l.target} ${l.unit} (${clock(l.secs)})`}</li>`).join('')}</ul>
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
      // Identyfikatory trafiają do HTML, więc dopuszczamy tylko bezpieczne znaki.
      const safe = x => /^[\w-]+$/.test(x.id);
      const ok = d.v === 1 && d.exercises.every(safe) && d.plans.every(p => safe(p) && LEVELS.includes(p.level) &&
        p.items.every(i => d.exercises.some(x => x.id === i.ex) && [i.sets,i.target,i.rest].every(Number.isFinite))) &&
        d.history.every(h => [h.date,h.secs,h.done,h.total].every(Number.isFinite) &&
          h.log.every(l => [l.set,l.target,l.secs].every(Number.isFinite) && ['s','powt.'].includes(l.unit)));
      if (!ok) throw 0;
      if (!await ask('Zastąpić obecne dane danymi z pliku?', 'Zastąp')) return;
      db = d; save(); render();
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

function every(fn) {
  clearInterval(timer);
  timer = setInterval(fn, 200);
  fn();
}

function start(plan) {
  const steps = [];
  plan.items.forEach((it, idx) => {
    for (let s = 1; s <= it.sets; s++) steps.push({...it, idx, set: s, ex: exById(it.ex)});
  });
  W = {plan: plan.name, steps, i: 0, t0: now(), log: []};
  view.hidden = false; document.body.classList.add('training');
  keepAwake(); showStep();
}

function frame(inner) {
  view.innerHTML = `<header><button id="quit">✕ Zakończ</button>${bodyIcon(W.steps[Math.min(W.i, W.steps.length-1)].ex.cat, 64)}<span>${W.i+1} / ${W.steps.length}</span></header>
    <progress max="${W.steps.length}" value="${W.i}"></progress>${inner}`;
  $('#quit').onclick = async () => {
    const run = W;
    pausedAt = Date.now();
    const yes = await ask('Zakończyć trening? Wykonane serie zapiszą się w historii.', 'Zakończ', 'Ćwiczę dalej');
    offset += Date.now() - pausedAt; pausedAt = 0;
    if (yes && W === run) finish(false);
  };
}

function showStep() {
  const s = W.steps[W.i];
  const timed = s.ex.type === 't';
  let began = now(), running = !timed, last = null;
  frame(`<section><p class="muted">${esc(s.ex.cat)} · seria ${s.set} z ${s.sets}</p>
    <h1>${esc(s.ex.name)}</h1><p>${esc(s.ex.desc)}</p>
    <p class="target">${s.target} ${unit(s.ex)}</p>
    <div class="time" id="t"></div></section>
    <footer><button class="big ok" id="done">${timed ? '▶ Start odliczania' : '✓ Gotowe'}</button>
    <button class="big" id="skip">Pomiń ćwiczenie</button></footer>`);
  setTime($('#t'), timed ? clock(s.target) : '0:00');
  SND.next();

  const complete = () => {
    clearInterval(timer);
    const secs = Math.round((now() - began) / 1000);
    W.log.push({name: s.ex.name, set: s.set, target: s.target, unit: unit(s.ex), secs, skipped: false, g: groupOf(s.ex)});
    SND.done(); buzz(200);
    W.i++;
    if (W.i >= W.steps.length) return finish(true);
    frame(`<section><div class="check">${sprite('check','#fff',80)}</div><h1>Zrobione!</h1></section>`);
    const run = W;
    setTimeout(() => { if (W === run) rest(s.rest); }, 1200);
  };

  const count = () => every(() => {
    const el = (now() - began) / 1000;
    if (!timed) { setTime($('#t'), clock(el)); return; }
    if (el < 0) { // 3 sekundy na przygotowanie
      const n = Math.ceil(-el);
      setTime($('#t'), n);
      if (n !== last) { last = n; SND.tick(); }
      return;
    }
    const left = Math.ceil(s.target - el);
    if (left <= 0) return complete();
    if (last !== null && left <= 3 && left !== last) SND.tick();
    if (last !== left) last = left;
    setTime($('#t'), clock(left));
  });

  $('#done').onclick = () => {
    if (running) return complete();
    running = true; began = now() + 3000;
    $('#done').textContent = '✓ Gotowe';
    $('#done').onclick = () => { if (now() > began) complete(); };
    count();
  };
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
  clearInterval(timer);
  if (!timed) count();
}

function rest(secs) {
  if (!secs) return showStep();
  let end = now() + secs*1000, last = null;
  const n = W.steps[W.i];
  frame(`<section><p class="muted">Przerwa</p><canvas id="glass" width="24" height="32"></canvas><div class="time" id="t"></div>
    <p>Następne: <b>${esc(n.ex.name)}</b><br>seria ${n.set} z ${n.sets} · ${n.target} ${unit(n.ex)}</p></section>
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
  const rec = {date: Date.now(), plan: W.plan, secs: Math.round((now() - W.t0)/1000), done, total: W.steps.length, full, log: W.log};
  if (done) { db.history.push(rec); save(); }
  const close = () => {
    W = null; view.hidden = true; document.body.classList.remove('training');
    if (wake) { wake.release().catch(() => {}); wake = null; }
    render();
  };
  if (!full || !done) return close();
  SND.finish(); buzz([300,100,300]);
  view.innerHTML = `<section><div class="check">${sprite('check','#fff',80)}</div><h1>Trening ukończony!</h1>
    <p>Czas: ${clock(rec.secs)}<br>Wykonane serie: ${done} z ${rec.total}</p></section>
    <footer><button class="big ok" id="close">Zamknij</button></footer>`;
  W = {finished: true};
  $('#close').onclick = close;
}

render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'});
