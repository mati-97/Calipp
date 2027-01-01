// Punkty doświadczenia, poziomy, odblokowywanie awatarów i zwarty zapis historii.

/* punkty za 1 powtórzenie albo 1 sekundę: im trudniejsze ćwiczenie, tym więcej */
const PTS = {};
[[.05,'krazenia marsz krazenia-bioder wymachy-nog sklony-dynamiczne roz-klatka roz-uda roz-tyl roz-biodra roz-plecy'],
 [.25,'pajacyki'], [.3,'plank krzeselko'], [.35,'deska-bok wysokie-kolana'], [.4,'hollow gorski'], [.5,'lydki'], [.6,'stanie-sciana'], [.8,'most'],
 [1,'pompki-sciana przysiady wykroki superman anioly brzuszki'], [1.5,'pompki-kolana pompki-podwyzszenie unoszenie-nog'], [1.8,'przysiad-wyskok'],
 [2,'pompki pompki-szerokie dipy-krzeslo wioslowanie-stol bulgarski'], [2.5,'pompki-nogi-wyzej pompki-diamentowe pompki-pike australijskie'],
 [3,'burpees'], [3.5,'pompki-lucznicze'], [4,'pistolet'], [4.5,'podciaganie-podchwyt'], [5,'podciaganie']]
 .forEach(([p,ids]) => ids.split(' ').forEach(id => PTS[id] = p));
Object.assign(PTS, {'pompki-eksplozywne':3, 'dipy-porecze':3.5, 'dipy-podloga':1.5, 'barki-dotyk':1, 'pompki-stanie':6, 'zwis':0.35, 'lopatki':2, 'ytw':1, 'przysiad-sumo':1, 'wykroki-tyl':1, 'step-up':1.2, 'most-jednonoz':1.2, 'nordic':4, 'rowerek':1, 'russian':0.8, 'martwy-robak':0.8, 'kolana-zwis':2.5, 'scyzoryki':2, 'l-sit':0.8, 'lyzwiarz':1.2, 'h-wyciskanie':2, 'h-rozpietki':1.5, 'h-wioslowanie':2, 'h-opad':1.2, 'h-barki':2, 'h-wznosy':1, 'h-uginanie':1, 'h-triceps':1, 'h-goblet':1.8, 'h-wykroki':1.5, 's-przysiad':3, 's-rumunski':2.5, 's-hipthrust':2, 's-martwy':3, 's-wioslowanie':2.5, 's-wyciskanie':2.5, 's-barki':2.5, 's-uginanie':1.5, 'negatywy':3, 'nogi-zwis':3.5});
const DIFF = {r: [.5,1,2,3,5], t: [.05,.2,.3,.45,.6]}; // trudność 1–5 dla własnych ćwiczeń
const ptsOf = ex => !ex ? 1 : ex.diff ? DIFF[ex.type][ex.diff-1] : PTS[ex.id] ?? DIFF[ex.type || 'r'][1];

/* poziomy 0–50: 1. poziom = 300 pkt, każdy następny wymaga o 150 pkt więcej niż poprzedni */
const MAX_LVL = 50;
const lvlXp = n => 75 * n * (n + 3); // suma punktów potrzebna na poziom n
const xpTotal = () => db.history.reduce((a,h) => a + (h.xp || 0), 0) + adventure().bonus; // + skrzynki i bossy
function level(xp = xpTotal()) {
  let n = 0;
  while (n < MAX_LVL && xp >= lvlXp(n+1)) n++;
  return n;
}
const fmt = n => Math.round(n).toLocaleString('pl-PL');

/* awatary: pierwszy od razu, kolejne co 5 poziomów */
const avLevel = name => Object.keys(ANIMALS).indexOf(name) * 5;
const avatarOf = () => Object.hasOwn(ANIMALS, db.avatar) && avLevel(db.avatar) <= level() ? db.avatar : Object.keys(ANIMALS)[0];

/* ciężar: dotyczy ćwiczeń na powtórzenia z hantlami lub sztangą */
const ONE_HAND = ['h-wioslowanie','h-triceps','h-goblet']; // jeden hantel naraz
const weighted = ex => !!ex && ex.type === 'r' && /hantle|sztanga/.test(needOf(ex));
const isBar = ex => needOf(ex).includes('sztanga');
const kgText = v => String(v).replace('.', ',');
// im większy ciężar względem masy ciała, tym więcej punktów (od ×0,5 do ×2)
const loadFactor = (ex, kg) => Math.min(2, Math.max(.5, .5 + kg * (isBar(ex) || ONE_HAND.includes(ex.id) ? 1 : 2) / (db.weight || 70)));
function maxKg(id) {
  let top = 0;
  db.history.forEach(h => sets(h).forEach(l => { if (l.id === id && !l.skipped && l.kg > top) top = l.kg; }));
  return top;
}
function lastKg(ex, log = []) { // ostatnio używany ciężar
  const now = [...log].reverse().find(l => l.id === ex.id && !l.skipped && l.kg !== undefined);
  if (now) return now.kg;
  for (let i = db.history.length - 1; i >= 0; i--) {
    const old = sets(db.history[i]).reverse().find(l => l.id === ex.id && !l.skipped && l.kg !== undefined);
    if (old) return old.kg;
  }
  return isBar(ex) ? 20 : 5;
}

/* Zapis treningu: [id, s, s, …] dla ćwiczeń na czas, [id, powt, s, powt, s, …] dla powtórzeń.
   -1 oznacza pominiętą serię. Kilogramy leżą osobno w w: {numer pozycji: [kg, kg, …]}. Nazwy ćwiczeń leżą raz w db.ref. */
function pack(rec, log) {
  const out = [], w = {};
  let xp = 0, lx = 0;
  const groups = new Set();
  log.forEach(l => {
    const ex = db.exercises.find(e => l.id ? e.id === l.id : e.name === l.name);
    const id = l.id || ex?.id || 'x' + [...l.name].reduce((a,c) => (a*31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    const type = l.unit === 's' ? 't' : 'r';
    db.ref[id] = [l.name, type];
    let e = out[out.length-1];
    if (!e || e[0] !== id) out.push(e = [id]);
    const reps = l.reps ?? l.target;
    if (type === 't') e.push(l.skipped ? -1 : l.secs);
    else e.push(l.skipped ? -1 : reps, l.skipped ? 0 : l.secs);
    if (l.kg !== undefined) { // pozycje bez ciężaru (np. pominięte wcześniej serie) zostają zerami
      const n = (e.length - 1) / 2, list = w[out.length-1] ||= [];
      while (list.length < n - 1) list.push(0);
      list.push(l.kg);
    }
    if (l.skipped) return;
    const got = (type === 't' ? Math.min(l.secs, l.target) : reps) * ptsOf(ex) * (l.kg !== undefined && ex ? loadFactor(ex, l.kg) : 1);
    xp += got;
    if (ex?.cat === 'Nogi') lx += got;
    const g = l.g !== undefined ? l.g : groupOf(ex);
    if (g) groups.add(g);
  });
  return {...rec, xp: Math.round(xp), ...(lx && {lx: Math.round(lx)}), g: [...groups].join(' '), log: out, ...(Object.keys(w).length && {w})};
}
function sets(h) { // z powrotem na listę serii
  const list = [];
  h.log.forEach(([id, ...v], n) => {
    const [name, type] = db.ref[id] || [id, 'r'], step = type === 't' ? 1 : 2;
    for (let i = 0; i < v.length; i += step) list.push({id, name, set: i/step + 1, unit: type === 't' ? 's' : 'powt.',
      skipped: v[i] < 0, reps: type === 't' ? undefined : v[i], secs: type === 't' ? Math.max(0, v[i]) : v[i+1], kg: h.w?.[n]?.[i/step]});
  });
  return list;
}
function migrate() { // historia zapisana przez starsze wersje
  db.ref ||= {};
  let changed = false;
  db.history = db.history.map(h => {
    if (h.g !== undefined) return h;
    changed = true;
    const {log, ...rec} = h;
    rec.kcal = kcalOf(h);
    return pack(rec, log);
  });
  db.v = 2;
  return changed;
}
