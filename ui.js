// Pixel art, okienka, menu, kalendarz i profil.
/* kalorie: wartości MET z 2024 Adult Compendium of Physical Activities (pacompendium.com).
   Przypisanie ćwiczeń do kategorii z tabeli jest przybliżone. kcal = MET × masa (kg) × godziny */
const MET = {};
[[2.3,'krazenia'], [2.8,'plank deska-bok hollow brzuszki unoszenie-nog'], [3,'pompki-sciana pompki-kolana pompki-podwyzszenie przysiady'],
 [3.5,'superman anioly most lydki krzeselko'], [3.8,'pompki pompki-szerokie pompki-diamentowe dipy-krzeslo pompki-pike wykroki australijskie wioslowanie-stol'],
 [4.8,'wysokie-kolana'], [6.5,'pompki-nogi-wyzej pompki-lucznicze bulgarski pistolet stanie-sciana'],
 [2.3,'roz-klatka roz-uda roz-tyl roz-biodra roz-plecy'], [3,'marsz krazenia-bioder wymachy-nog sklony-dynamiczne'],
 [7.5,'pajacyki podciaganie podciaganie-podchwyt'], [11,'burpees gorski przysiad-wyskok'],
 [7.5,'pompki-eksplozywne dipy-porecze pompki-stanie lyzwiarz'], [3.8,'dipy-podloga barki-dotyk lopatki przysiad-sumo wykroki-tyl step-up nordic rowerek russian kolana-zwis scyzoryki l-sit'], [2.8,'zwis ytw most-jednonoz martwy-robak'], [5,'h-wyciskanie h-wioslowanie h-barki h-goblet h-wykroki s-hipthrust s-wioslowanie s-barki'], [3.5,'h-rozpietki h-opad h-wznosy h-uginanie h-triceps s-uginanie'], [6,'s-przysiad s-rumunski s-martwy s-wyciskanie'], [3.8,'negatywy nogi-zwis']]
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
const game = () => db.game !== false; // „Świat gry” w profilu
const stats = (secs, kcal, xp) => `<div class="stats">${xp === undefined || !game() ? '' : `<span class="xp">+${fmt(xp)} pkt</span>`}<span>${sprite('clock','#cfe8ff',30)} ${clock(secs)}</span><span>${sprite('flame','#ff8a2a',30)} ${kcal} kcal</span></div>`;
// jeden liczony trening dziennie; przerwany (full: false) nie blokuje dokończenia
const doneToday = () => db.history.some(h => h.full && h.done && new Date(h.date).toDateString() === new Date().toDateString());
function todayCard(done) {
  const sum = f => done.reduce((a,h) => a + f(h), 0);
  return `<div class="card center done">${cheer()}<h2>${done.some(h => h.full) ? 'Trening ukończony!' : 'Trening zaliczony!'}</h2>
    ${stats(sum(h => h.secs), sum(kcalOf), sum(h => h.xp || 0))}
    <details id="details"><summary>Szczegóły</summary>${done.map(h => `<p><b>${esc(h.plan)}</b><br>${h.done}/${h.total} serii · ${clock(h.secs)} · ${kcalOf(h)} kcal</p>
      <ul>${sets(h).map(l => `<li>${esc(l.name)}, seria ${l.set}: ${logText(l)}</li>`).join('')}</ul>`).join('')}</details></div>`;
}

/* okienka w stylu aplikacji zamiast systemowych */
function dialog(msg, yes, no, art) {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="card" role="dialog" aria-modal="true">${art || sprite('warn','#f2c230',72)}<p>${esc(msg)}</p>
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
  return {Klatka:'push', Barki:'push', Ramiona:'push', Triceps:'push', Biceps:'pull', Plecy:'pull', Nogi:'legs', Brzuch:'core', Cardio:'core'}[ex.cat] || '';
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

const logText = l => l.skipped ? 'pominięte' : l.unit === 's' ? `${l.secs} s` : `${l.reps ?? l.target} powt.${l.kg === undefined ? '' : ` × ${kgText(l.kg)} kg`} (${clock(l.secs)})`;

/* rekordy: najlepsza pojedyncza seria */
function best(ex) {
  let top = 0, date = 0;
  db.history.forEach(h => sets(h).forEach(l => {
    if (l.skipped || l.id !== ex.id) return;
    const v = ex.type === 't' ? (l.unit === 's' ? l.secs : 0) : (l.reps || 0);
    if (v > top) { top = v; date = h.date; }
  }));
  return {top, date};
}
/* odznaki: medal za najlepszą pojedynczą serię; wyższy stopień zastępuje niższy */
const TIERS = [['brązowa','#cd7f32'], ['srebrna','#c3ccd6'], ['złota','#f2c230'], ['platynowa','#8fe0d0'], ['diamentowa','#5ab8ff']];
const BADGES = [
  {id: 'pompki', name: 'Pompki', unit: 'pompek', steps: [10,20,30,40,50],
   // pełne pompki (łatwiejsze warianty: ściana, kolana, podwyższenie nie liczą się)
   ex: ['pompki','pompki-szerokie','pompki-nogi-wyzej','pompki-diamentowe','pompki-lucznicze','pompki-eksplozywne'],
   art: (part, line, t) => { // sportowiec w pompce, siatka 96×96
     part(p => p.limb([66,43],[69,55],2.4,1.7,1).rect(67,55,5,2,1), t.back);                     // dalsza ręka
     part(p => p.limb([31,51],[20,54],3.2,2,1), t.back);                                          // dalsza noga
     part(p => p.limb([38,48],[30,50],4.4,3.4,1).limb([30,50],[20,52],3.2,2.1,1), t.skin);        // noga
     part(p => p.oval(18,53.5,3.4,2.6,1).limb([18,53],[17,56],1.8,1.4,1), t.dark);                // but
     part(p => p.limb([46,46],[37,49],5.2,4.2,1), t.dark);                                        // spodenki
     part(p => p.limb([60,42],[46,47],7,4.6,1), t.cloth);                                         // koszulka
     part(p => p.limb([63,40],[67,37],3.2,2.8,1), t.skin);                                        // kark
     part(p => p.oval(70,34.5,5.6,5.6,1).rect(72,36,4,4,1), t.skin);                              // głowa
     part(p => p.poly([[64,35],[64,31],[67,28],[73,28],[76,31],[72,32],[68,32],[67,36]],1), t.dark); // włosy
     part(p => p.oval(60,42,4.8,4.6,1), t.skin);                                                  // bark
     part(p => p.limb([60,43],[55,50],3.7,2.6,1), t.skin);                                        // ramię
     part(p => p.limb([55,50],[59,55],2.8,1.8,1), t.skin);                                        // przedramię
     part(p => p.rect(57,55,7,2,1), t.skin);                                                      // dłoń
     line([65,31],[76,31],t.light); line([65,32],[75,32],t.light);                                // opaska
     line([72,34],[73,34],t.line); line([67,35],[67,36],t.line); line([73,38],[75,38],t.line);    // oko, ucho, usta
     line([57,45],[52,47],t.line); line([53,47],[49,47],t.line); line([46,43],[44,51],t.light);   // tułów i pas
     line([58,44],[56,47],t.light); line([35,48],[29,49],t.light); line([19,52],[16,53],t.light); // mięśnie, but
     for (const [x,w] of [[13,70],[18,8],[34,12],[54,14],[76,6]]) line([x, x === 13 ? 57 : 59], [x+w, x === 13 ? 57 : 59], t.line); // podłoga
   }}
];
const badgeBest = b => db.history.reduce((top,h) => sets(h).reduce((m,l) => l.skipped || !b.ex.includes(l.id) ? m : Math.max(m, l.reps || 0), top), 0);
const tierOf = b => { const v = badgeBest(b); return b.steps.filter(s => v >= s).length; }; // 0 = brak, 5 = diamentowa

const tint = (c, to, k) => '#' + [1,3,5].map(i => Math.round(parseInt(c.substr(i,2),16)*(1-k) + to*k).toString(16).padStart(2,'0')).join('');
const BIG = {0:'01110 10001 10001 10001 10001 10001 01110', 1:'00100 01100 00100 00100 00100 00100 01110', 2:'01110 10001 00001 00110 01000 10000 11111',
  3:'11110 00001 00001 01110 00001 00001 11110', 4:'00010 00110 01010 10010 11111 00010 00010', 5:'11111 10000 11110 00001 00001 10001 01110'};
const STAR = '0001000 0011100 1111111 0111110 0011100 0110110 0100010';
const medalCache = {};
function medal(b, tier, size = 72) {
  const key = b.id + tier;
  const p = medalCache[key] ||= medalPix(b, tier);
  return p.svg(size, size, 'aria-hidden="true"');
}
function medalPix(b, tier) {
  const c = tier ? TIERS[tier-1][1] : '#56606c', p = new Pix(96,96), R = 48;
  const white = tint(c,255,.75), light = tint(c,255,.45), pale = tint(c,255,.2), mid = tint(c,0,.16), low = tint(c,0,.34), deep = tint(c,0,.52), dark = tint(c,0,.68);
  const each = fn => { for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const dx = x+.5-R, dy = y+.5-R; fn(x, y, Math.hypot(dx,dy), Math.atan2(dy,dx), (dx+dy) / (Math.hypot(dx,dy)*1.414 || 1)); } };
  const tone = (l, list) => list[Math.max(0, Math.min(list.length-1, Math.floor((l+1)/2*list.length)))]; // światło z lewej góry
  each((x,y,d,a,l) => {
    if (d <= 46.5 && d > 42) { const k = Math.cos(a*36); if (d < 44.5 || k > -.2) p.set(x,y, k > .5 ? tone(l,[white,light,c,mid,low]) : tone(l,[light,c,mid,low,deep])); } // ząbki
    if (d <= 42) p.set(x,y, deep);
    if (d <= 41) p.set(x,y, tone(l,[white,light,pale,c,mid,low]));                    // obręcz
    if (d <= 39) p.set(x,y, tone(l,[light,pale,c,c,mid,mid]));
    if (d <= 37.5) p.set(x,y, low);                                                   // rowek na perełki
    if (d <= 33.5) p.set(x,y, tone(l,[deep,low,mid,pale,light]));                     // wewnętrzny próg
    if (d <= 31.5) p.set(x,y, Math.floor((a+Math.PI)/(Math.PI*2)*32) % 2 && d > 9 ? pale : c); // promienie
    if (d <= 31.5 && d > 30 && (x+y) % 2) p.set(x,y, l < 0 ? mid : pale);
  });
  for (let k = 0; k < 44; k++) { // perełki
    const a = k/44*Math.PI*2, x = Math.floor(R + 35.5*Math.cos(a)), y = Math.floor(R + 35.5*Math.sin(a));
    p.rect(x-1,y-1,3,3,c).rect(x-1,y-1,2,1,white).rect(x-1,y,1,1,light).rect(x,y+1,2,1,deep).rect(x+1,y,1,1,mid);
  }
  for (const side of [1,-1]) for (let k = 0; k < 4; k++) { // wawrzyn
    const a = (18 + k*12) * Math.PI/180, x = R + side*26.5*Math.cos(a), y = R + 26.5*Math.sin(a);
    const tx = -side*Math.sin(a), ty = Math.cos(a);
    for (const out of [1,-1]) {
      const ox = side*Math.cos(a)*out, oy = Math.sin(a)*out, tip = [x + tx*4 + ox*3.2, y + ty*4 + oy*3.2];
      p.limb([x,y], [(x+tip[0])/2, (y+tip[1])/2], .5, 1.9, dark).limb([(x+tip[0])/2, (y+tip[1])/2], tip, 1.9, .3, dark);
      p.limb([x+ox*.6, y+oy*.6], [tip[0]-tx*.8, tip[1]-ty*.8], .8, .4, out > 0 ? mid : low);
    }
    p.limb([x,y], [x+tx*5.5, y+ty*5.5], .8, .8, dark);
  }
  const stamp = (bits, x0, y0, k, color) => bits.replace(/ /g,'').split('').forEach((v,j) => { const w = bits.indexOf(' '); if (v === '1') p.rect(x0 + (j%w)*k, y0 + Math.floor(j/w)*k, k, k, color); });
  for (let i = 0; i < tier; i++) { // gwiazdki = stopień odznaki
    const a = (-90 + (i - (tier-1)/2) * 16.5) * Math.PI/180, x = Math.round(R + 26.5*Math.cos(a)) - 3, y = Math.round(R + 26.5*Math.sin(a)) - 3;
    stamp(STAR, x+1, y+1, 1, dark); stamp(STAR, x, y, 1, '#ffffff'); p.rect(x+3,y+3,1,2,light);
  }
  // postać: każda część z własnym konturem, jaśniejsza od góry, ciemniejsza od dołu
  const tones = {skin: low, cloth: deep, dark, back: deep, line: tint(c,0,.8), light};
  const part = (draw, color) => {
    const m = new Pix(96,96); draw(m);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      if (m.get(x,y)) p.set(x,y, !m.get(x,y-1) ? tint(color,255,.38) : !m.get(x,y+1) ? tint(color,0,.3) : !m.get(x,y-2) ? tint(color,255,.14) : color);
      else if (m.get(x-1,y) || m.get(x+1,y) || m.get(x,y-1) || m.get(x,y+1)) p.set(x,y, tones.line);
    }
  };
  const line = (a, z, color) => { const n = Math.max(Math.abs(z[0]-a[0]), Math.abs(z[1]-a[1])) || 1; for (let i = 0; i <= n; i++) p.set(Math.round(a[0] + (z[0]-a[0])*i/n), Math.round(a[1] + (z[1]-a[1])*i/n), color); };
  b.art(part, line, tones);
  // tabliczka z liczbą: zdobyty próg albo pierwszy do zdobycia
  p.poly([[27,60],[69,60],[65.5,69],[69,79],[27,79],[30.5,69]], dark).poly([[29,61],[67,61],[64,69],[67,78],[29,78],[32,69]], light).poly([[32,62],[64,62],[64,77],[32,77]], tint(c,0,.75));
  p.rect(33,62,30,1,low).rect(33,76,30,1,mid);
  const t = String(b.steps[Math.max(0, tier-1)]), x0 = R - (t.length*12 - 2)/2;
  [...t].forEach((d,i) => { stamp(BIG[d], x0 + i*12 + 1, 63, 2, mid); stamp(BIG[d], x0 + i*12, 62.5|0, 2, '#ffffff'); });
  if (tier) for (let a = -2.8; a < -2.05; a += .015) p.set(Math.floor(R + 40*Math.cos(a)), Math.floor(R + 40*Math.sin(a)), '#ffffff'); // połysk
  if (tier === 5) {
    for (const [x,y] of [[48,8],[8,48],[88,48],[48,88]]) p.poly([[x,y-4],[x+4,y],[x,y+4],[x-4,y]], '#1d5f9e').poly([[x,y-3],[x+3,y],[x,y+3],[x-3,y]], '#bfe9ff').rect(x-1,y-2,2,2,'#fff');
    for (const [x,y,r] of [[18,20,4],[79,71,3],[76,17,2]]) p.rect(x-r,y,2*r+1,1,'#fff').rect(x,y-r,1,2*r+1,'#fff');
  }
  return p.outline();
}
const badgesCard = () => `<h2>Odznaki</h2><div class="badges">${BADGES.map(b => { const t = tierOf(b);
  return `<button data-badge="${b.id}" class="${t ? '' : 'locked'}" aria-label="Odznaka ${b.name}: ${t ? TIERS[t-1][0] : 'jeszcze niezdobyta'}">${medal(b, t)}<span>${b.name}</span></button>`; }).join('')}${game() ? bossBadge() : ''}</div>`;
function badgeInfo(id) {
  const b = BADGES.find(x => x.id === id), t = tierOf(b);
  dialog(`${b.name}: ${t ? `odznaka ${TIERS[t-1][0]}` : 'jeszcze bez odznaki'}. Twoja najlepsza seria: ${badgeBest(b)}.` +
    (t < 5 ? ` Odznaka ${TIERS[t][0]} za ${b.steps[t]} ${b.unit} w serii.` : ' To najwyższy stopień!'), 'OK', '', medal(b, t, 192));
}

function lvlBadge(n) { // pikselowy medal z numerem poziomu
  const p = new Pix(16,16);
  p.oval(8,8,7,7,'#f2c230');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x,y) && x+y < 10) p.set(x,y,'#ffe27a'); else if (p.get(x,y) && x+y > 20) p.set(x,y,'#b9841a');
  p.oval(8,8,5.3,5.3,'#1c2127').outline();
  const t = String(n), x0 = 8 - Math.floor((t.length*4 - 1) / 2) - (t.length === 1 ? 1 : 0);
  [...t].forEach((c,i) => [...DIGITS[c]].forEach((b,j) => { if (b === '1') p.set(x0 + i*4 + j%3, 5 + Math.floor(j/3), '#fff'); }));
  return p.svg(32, 32, `class="lvl" role="img" aria-label="Poziom ${n}"`);
}
function shadow(size) { // bez świata gry: prosta sylwetka osoby zamiast awatara
  const p = new Pix(32,32);
  p.oval(16,11,6,6.5,'#8c98a8').oval(16,32,12.5,12,'#8c98a8').outline();
  return p.svg(size || '100%', size || '100%', 'class="shadow" role="img" aria-label="Profil"');
}
const drawAvatar = () => {
  $('[data-tab=map]').hidden = !game();
  $('#me').innerHTML = game() ? animal(avatarOf()) + lvlBadge(level()) : shadow(44);
};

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
  main.innerHTML = `<h1>Profil</h1><div class="card center">${game() ? animal(avatarOf(), 160) + levelBlock() : shadow(160)}</div>
    <div class="card"><label class="row">Świat gry<input type="checkbox" id="game" ${game() ? 'checked' : ''}></label><p class="muted">Mapa i bossy, awatary, poziom i punkty.</p></div>
    <div class="card"><p>Płeć</p><div class="btns">${[['f','Kobieta'],['m','Mężczyzna']].map(([k,l]) => `<button data-sex="${k}" class="${db.sex === k ? 'ok' : ''}" aria-pressed="${db.sex === k}">${l}</button>`).join('')}</div></div>
    <div class="card">${field('height', 'Wzrost (cm)', db.height, 'np. 175')}${field('kg', 'Waga (kg)', db.weight, '70')}<div id="bmi">${bmiCard()}</div></div>
    <div class="card">${field('age', 'Wiek (lata)', db.age, 'do kalorii')}<p class="muted">Kalorie uwzględnią płeć, gdy podasz też wzrost, wagę i wiek. Bez tego liczę je tylko z wagi.</p></div>
    <div class="card"><p>Sprzęt w domu</p>${Object.entries(EQUIP).map(([k,l]) => `<label class="row">${l}<input type="checkbox" data-eq="${k}" ${db.equip[k] ? 'checked' : ''}></label>`).join('')}</div>
    ${badgesCard()}
    ${game() ? `<h2>Wybierz awatar</h2><div class="avatars">${Object.keys(ANIMALS).map(avatarButton).join('')}</div>` : ''}
    <p class="muted center">Wersja aplikacji: 27</p>`;
  const redo = () => { const y = window.scrollY; save(); profile(); window.scrollTo(0,y); };
  const bind = (id, key, min, max) => $('#'+id).onchange = e => {
    db[key] = e.target.value ? num(e.target.value, min, max) : 0;
    e.target.value = db[key] || '';
    $('#bmi').innerHTML = bmiCard(); save();
  };
  bind('height', 'height', 100, 250); bind('kg', 'weight', 30, 250); bind('age', 'age', 10, 100);
  main.querySelectorAll('[data-sex]').forEach(b => b.onclick = () => { db.sex = b.dataset.sex; drawAvatar(); redo(); });
  main.querySelectorAll('[data-eq]').forEach(c => c.onchange = () => { db.equip[c.dataset.eq] = c.checked; save(); });
  $('#game').onchange = e => { db.game = e.target.checked; save(); drawAvatar(); redo(); };
  if (game()) $('[data-boss]').onclick = bossInfo;
  main.querySelectorAll('[data-badge]').forEach(b => b.onclick = () => badgeInfo(b.dataset.badge));
  main.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { db.avatar = b.dataset.av; drawAvatar(); redo(); });
}

