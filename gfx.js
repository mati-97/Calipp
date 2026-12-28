// Grafika pikselowa w wyższej rozdzielczości: figury rysowane na siatce, z konturem i cieniem.
const INK = '#0a0d10';
class Pix {
  constructor(w, h, k = 1) { this.k = k; this.w = Math.round(w*k); this.h = Math.round(h*k); this.d = new Array(this.w*this.h).fill(''); }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y*this.w+x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y*this.w+x] : ''; }
  fill(x0, y0, x1, y1, test, c) {
    const k = this.k;
    for (let y = Math.floor(y0*k); y <= Math.ceil(y1*k); y++)
      for (let x = Math.floor(x0*k); x <= Math.ceil(x1*k); x++) if (test((x+.5)/k, (y+.5)/k)) this.set(x, y, c);
  }
  oval(cx, cy, rx, ry, c) { this.fill(cx-rx, cy-ry, cx+rx, cy+ry, (x,y) => ((x-cx)/rx)**2 + ((y-cy)/ry)**2 <= 1, c); return this; }
  rect(x, y, w, h, c) { this.fill(x, y, x+w, y+h, (px,py) => px >= x && px < x+w && py >= y && py < y+h, c); return this; }
  poly(pts, c) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    this.fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x,y) => {
      let inside = false;
      pts.forEach(([ax,ay],i) => {
        const [bx,by] = pts[(i+1) % pts.length];
        if ((ay > y) !== (by > y) && x < ax + (bx-ax)*(y-ay)/(by-ay)) inside = !inside;
      });
      return inside;
    }, c); return this;
  }
  limb(a, b, r1, r2, c) { // zaokrąglony odcinek o zmiennej grubości
    const dx = b[0]-a[0], dy = b[1]-a[1], len = dx*dx + dy*dy || 1, r = Math.max(r1, r2);
    this.fill(Math.min(a[0],b[0])-r, Math.min(a[1],b[1])-r, Math.max(a[0],b[0])+r, Math.max(a[1],b[1])+r, (x,y) => {
      const t = Math.max(0, Math.min(1, ((x-a[0])*dx + (y-a[1])*dy) / len));
      return (x-a[0]-dx*t)**2 + (y-a[1]-dy*t)**2 <= (r1 + (r2-r1)*t)**2;
    }, c); return this;
  }
  mirror(x0 = 0) { // lustrzane odbicie lewej połowy
    for (let y = 0; y < this.h; y++) for (let x = x0; x < this.w/2; x++) if (this.get(x,y)) this.set(this.w-1-x, y, this.get(x,y));
    return this;
  }
  outline(c = INK) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!this.get(x,y) && (this.get(x-1,y) || this.get(x+1,y) || this.get(x,y-1) || this.get(x,y+1))) add.push([x,y]);
    add.forEach(([x,y]) => this.set(x,y,c));
    return this;
  }
  shade() { // jaśniejsza krawędź u góry, ciemniejsza u dołu
    const src = this.d.slice(), at = (x,y) => y >= 0 && y < this.h ? src[y*this.w+x] : '';
    const mix = (c,t,k) => '#' + [1,3,5].map(i => Math.round(parseInt(c.substr(i,2),16)*(1-k) + t*k).toString(16).padStart(2,'0')).join('');
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = at(x,y);
      if (!c || c === INK) continue;
      if (at(x,y+1) !== c) this.set(x,y, mix(c,0,.22));
      else if (at(x,y-1) !== c) this.set(x,y, mix(c,255,.25));
    }
    return this;
  }
  runs(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w;) {
      const c = this.get(x,y); let n = 1;
      while (x+n < this.w && this.get(x+n,y) === c) n++;
      if (c) fn(x, y, n, c);
      x += n;
    }
  }
  rects() { let out = ''; this.runs((x,y,n,c) => out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`); return out; }
  svg(w, h, attrs = '') { return `<svg width="${w}" height="${h}" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges" ${attrs}>${this.rects()}</svg>`; }
  draw(g) { this.runs((x,y,n,c) => { g.fillStyle = c; g.fillRect(x,y,n,1); }); }
}

/* ikony 24×24 */
const ICONS = {
  menu: (p,c) => [3,10,17].forEach(y => p.rect(2,y,20,4,c)),
  check: (p,c) => p.limb([4,13],[9,18],2.6,2.6,c).limb([9,18],[20,6],2.6,2.6,c),
  warn: (p,c) => p.poly([[12,1],[23,21],[1,21]],c).limb([12,8],[12,14],1.6,1.3,INK).oval(12,18,1.6,1.6,INK),
  clock: (p,c) => p.oval(12,12,11,11,c).oval(12,12,8.5,8.5,'#1c2127').limb([12,12],[12,6],1.1,1.1,c).limb([12,12],[16,14],1.1,1.1,c),
  flame: (p,c) => p.poly([[13,1],[16,7],[19,6],[21,13],[20,19],[16,23],[8,23],[4,19],[3,13],[7,8],[9,11],[10,5]],c)
    .poly([[12,11],[16,16],[15,21],[12,22],[9,21],[8,17]],'#ffd23f')
};
function sprite(name, color = '#eef1f4', size = 24) {
  const p = new Pix(24,24,2/3);
  ICONS[name](p, color === 'currentColor' ? '#eef1f4' : color);
  return p.svg(size, size, 'aria-hidden="true"');
}

/* sylwetka 40×64 z zaznaczoną partią */
const MUSCLES = {Klatka:['chest'], Plecy:['back'], Barki:['shoulders'], Ramiona:['arms'], Nogi:['legs'], Brzuch:['abs'],
  Cardio:['chest','abs','shoulders','arms','legs'], Rozgrzewka:['chest','abs','shoulders','arms','legs'], 'Rozciąganie':['chest','abs','shoulders','arms','legs']};
const bodyCache = {};
function bodyPix(cat) {
  if (bodyCache[cat]) return bodyCache[cat];
  const on = MUSCLES[cat] || [], back = cat === 'Plecy', p = new Pix(40,64,.5);
  const col = part => on.includes(part) ? '#4ade80' : '#7b8794';
  p.limb([15,39],[14,50],4,3,col('legs')).limb([14,50],[14,60],3,2,col('legs')).oval(13,61,3.5,2,'#aab4be');   // noga
  p.limb([10,18],[7,28],3,2.4,col('arms')).limb([7,28],[6,37],2.4,1.8,col('arms')).oval(6,39,2,2.5,'#aab4be'); // ręka
  p.poly([[12,15],[20,15],[20,39],[14,39],[13,30]],'#7b8794');
  if (back) p.poly([[13,17],[20,14],[20,35],[14,27]],col('back'));
  else {
    p.poly([[13,18],[19,17],[19,24],[16,25],[13,23]],col('chest'));
    for (const y of [27,31,35]) p.rect(16,y,3,3,col('abs'));
  }
  p.oval(12,17,3.6,3.2,col('shoulders'));
  p.mirror();
  p.rect(18,11,4,4,'#aab4be').oval(20,7,5,6,back ? '#8a5a33' : '#aab4be');
  if (!back) p.oval(20,3,5,3,'#8a5a33');
  return bodyCache[cat] = p.outline().shade();
}
function bodyIcon(cat, size = 44) {
  return bodyPix(cat).svg(Math.round(size*40/64), size, `class="body" role="img" aria-label="${cat}${cat === 'Plecy' ? ' (widok z tyłu)' : ''}"`);
}

/* cieszący się ludek */
function cheer() {
  const frame = up => {
    const p = new Pix(48,56,.5), skin = '#f0b98d', dy = up ? 0 : 3;
    for (const s of [-1,1]) {
      const x = v => 24 + s*v, hand = up ? [x(19),4] : [x(20),24];
      p.limb([x(4),34+dy],[x(up?9:7),42],3.5,3,'#2f4a73').limb([x(up?9:7),42],[x(up?12:8),51],2.6,2,skin).oval(x(up?13:9),52,4,2.5,'#eef1f4');
      const elbow = up ? [x(14),15] : [x(14),28];
      p.limb([x(6),22+dy],elbow,3,2.4,skin).limb(elbow,hand,2.3,2,skin).oval(hand[0],hand[1],2.6,2.6,skin);
    }
    p.poly([[16,19+dy],[32,19+dy],[29,35+dy],[19,35+dy]],'#22a85a');
    p.oval(24,12+dy,7,7.5,skin).oval(24,7+dy,7.5,4,'#5a3a22');
    p.rect(20,11+dy,2,3,INK).rect(26,11+dy,2,3,INK).rect(21,16+dy,6,1,INK).rect(22,17+dy,4,1,INK);
    return p.outline().shade().rects();
  };
  return `<svg class="cheer" width="144" height="168" viewBox="0 0 24 28" shape-rendering="crispEdges" aria-hidden="true"><g class="f1">${frame(true)}</g><g class="f2">${frame(false)}</g></svg>`;
}

/* cyfry zegara 10×14 */
const SEG = {0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
const SEGPOS = {a:[[2,1.5],[7,1.5]], b:[[8.5,3],[8.5,6]], c:[[8.5,8],[8.5,11]], d:[[2,12.5],[7,12.5]], e:[[1.5,8],[1.5,11]], f:[[1.5,3],[1.5,6]], g:[[2,7],[7,7]]};
function setTime(el, text) {
  text = String(text);
  if (el.getAttribute('aria-label') === text) return;
  const w = [...text].reduce((a,c) => a + (c === ':' ? 6 : 12), -2), p = new Pix(w+2, 16, .625);
  let x = 1;
  for (const c of text) {
    if (c === ':') { p.rect(x+1,4.8,3.2,3.2,'#eef1f4').rect(x+1,11.2,3.2,3.2,'#eef1f4'); x += 6; continue; }
    for (const s of SEG[c]) { const [a,b] = SEGPOS[s]; p.limb([a[0]+x,a[1]+1],[b[0]+x,b[1]+1],1.5,1.5,'#eef1f4'); }
    x += 12;
  }
  el.setAttribute('aria-label', text);
  el.innerHTML = p.svg(Math.round(p.w*96/p.h), 96, 'aria-hidden="true"');
}

/* awatary: zwierzaki 48×48 */
const both = fn => { fn(v => v, 1); fn(v => 48-v, -1); };
const eyes = (p, y = 24, dx = 9) => both(x => p.oval(x(24-dx),y,3,3.5,INK).oval(x(24-dx)-1,y-1.5,1,1,'#ffffff'));
const nose = (p, y = 32, c = INK) => p.oval(24,y,3.5,2.5,c).limb([24,y+2],[24,y+5],.8,.8,INK).limb([24,y+5],[20,y+6],.8,.8,INK).limb([24,y+5],[28,y+6],.8,.8,INK);
const ANIMALS = {
 'Lis': p => { both(x => p.poly([[x(5),3],[x(21),15],[x(7),26]],'#f28c28').poly([[x(8),9],[x(16),16],[x(9),20]],'#5a2e14'));
   p.oval(24,27,19,16,'#f28c28'); both(x => p.poly([[x(4),29],[x(20),30],[x(24),43],[x(14),42]],'#eef1f4')); p.oval(24,37,8,6,'#eef1f4'); eyes(p); nose(p,32); },
 'Kot': p => { both(x => p.poly([[x(6),3],[x(20),14],[x(6),24]],'#8d99a6').poly([[x(9),9],[x(15),15],[x(9),19]],'#f29bb0'));
   p.oval(24,27,18,16,'#8d99a6'); [18,24,30].forEach(x => p.limb([x,13],[x,18],1.2,.8,'#5b6570'));
   both(x => p.oval(x(15),24,4,4.5,'#a3e635').oval(x(15),24,1.3,4,INK)); p.oval(24,35,9,6,'#eef1f4'); nose(p,32,'#f29bb0');
   both(x => [31,35].forEach(y => p.limb([x(14),34],[x(2),y],.6,.6,'#eef1f4'))); },
 'Pies': p => { p.oval(24,25,16,17,'#e8c39e'); both(x => p.limb([x(12),10],[x(6),30],4,6,'#8a5a33'));
   p.oval(24,34,11,8,'#eef1f4'); eyes(p,22,7); p.limb([24,39],[24,43],3,3.5,'#e0453a'); nose(p,30); },
 'Panda': p => { both(x => p.oval(x(9),10,7,7,'#2b323b')); p.oval(24,27,19,17,'#eef1f4');
   both((x,s) => p.limb([x(16),22],[x(13),28],5,6,'#2b323b').oval(x(16),24,2.5,2.5,'#eef1f4').oval(x(16),24,1.5,1.8,INK)); nose(p,32); },
 'Niedźwiedź': p => { both(x => p.oval(x(9),11,7,7,'#8a5a33').oval(x(9),11,3.5,3.5,'#e8c39e')); p.oval(24,27,19,17,'#8a5a33');
   p.oval(24,34,10,8,'#e8c39e'); eyes(p,22,9); nose(p,31); },
 'Żaba': p => { both(x => p.oval(x(13),13,9,9,'#4caf50')); p.oval(24,29,21,14,'#4caf50'); both(x => p.oval(x(13),13,6,6,'#eef1f4').oval(x(13),14,3,3.5,INK).oval(x(13)-1,12,1,1,'#ffffff').oval(x(10),31,3,2,'#f29bb0').oval(x(21),24,.9,.9,INK));
   p.limb([13,32],[18,36],1,1,INK).limb([18,36],[30,36],1,1,INK).limb([30,36],[35,32],1,1,INK); },
 'Lew': p => { for (let i = 0; i < 14; i++) p.oval(24+17*Math.cos(i*Math.PI/7), 25+17*Math.sin(i*Math.PI/7), 6, 6, '#c96a1b'); p.oval(24,25,18,18,'#c96a1b');
   both(x => p.oval(x(13),13,4.5,4.5,'#f2c230')); p.oval(24,27,13,14,'#f2c230'); p.oval(24,35,8,5.5,'#fbe9b7'); eyes(p,23,7); nose(p,31,'#8a5a33'); },
 'Pingwin': p => { p.oval(24,25,17,21,'#2b323b'); both(x => p.oval(x(18),23,8,9,'#eef1f4')); p.oval(24,34,12,11,'#eef1f4');
   eyes(p,22,6); p.poly([[18,28],[30,28],[24,35]],'#f2a530'); both(x => p.oval(x(16),45,6,2.5,'#f2a530')); },
 'Królik': p => { both(x => p.limb([x(17),24],[x(13),6],6,4.5,'#eef1f4').limb([x(17),20],[x(14),8],2.5,1.8,'#f29bb0'));
   p.oval(24,32,17,14,'#eef1f4'); eyes(p,29,8); nose(p,35,'#f29bb0'); both(x => p.oval(x(12),35,2.5,1.8,'#f29bb0')); p.rect(22,42,2,3,'#ffffff').rect(25,42,2,3,'#ffffff'); },
 'Sowa': p => { both(x => p.poly([[x(6),2],[x(20),12],[x(8),20]],'#8a5a33')); p.oval(24,27,18,19,'#8a5a33'); p.oval(24,37,11,9,'#e8c39e');
   [[20,35],[28,35],[24,39],[20,43],[28,43]].forEach(([x,y]) => p.poly([[x-2,y-1],[x+2,y-1],[x,y+2]],'#8a5a33'));
   both(x => p.oval(x(15),21,9,9,'#eef1f4').oval(x(15),21,5.5,5.5,'#f2c230').oval(x(15),21,3,3,INK).oval(x(15)-1,19.5,1,1,'#ffffff'));
   p.poly([[20,27],[28,27],[24,34]],'#f2a530'); }
};
const faces = {};
function animal(name, size = 40) {
  const n = Object.hasOwn(ANIMALS, name) ? name : 'Lis';
  if (!faces[n]) { const p = new Pix(48,48,.5); ANIMALS[n](p); faces[n] = p.outline().shade(); }
  return faces[n].svg(size, size, `role="img" aria-label="${n}"`);
}

/* klepsydra 48×64: p = jaka część czasu została (0–1) */
function hourglass(cv, p, t) {
  if (cv.width !== 48) { cv.width = 48; cv.height = 64; }
  const s = new Pix(48,64), sand = '#f2c230';
  const half = y => 2 + 14 * Math.min(1, Math.abs(y-32)/22) ** .8;
  for (let y = 7; y < 57; y++) {
    const h = half(y+.5);
    s.rect(24-h-1.5, y, 2*h+3, 1, '#cfe8ff').rect(24-h, y, 2*h, 1, '#1c2b3a');
    const top = y < 32 && y >= 32 - p*22, bottom = y >= 56 - (1-p)*21 + Math.abs(0);
    if (top || bottom) s.rect(24-h, y, 2*h, 1, sand);
    s.rect(24-h+1, y, 1.5, 1, top || bottom ? '#ffe27a' : '#4b6a86');
  }
  if (p > 0) for (let y = 32; y < 56; y++) if ((y - Math.floor(t/45)) % 4 < 2) s.rect(23 + (y%3 === 0 ? 1 : 0), y, 2, 1, '#ffe27a');
  for (const y of [1,57]) s.rect(5,y,38,6,'#b7773c');
  for (const x of [7,38]) s.rect(x,7,3,50,'#8a5a33');
  const g = cv.getContext('2d');
  g.clearRect(0,0,48,64);
  s.outline().shade().draw(g);
}
