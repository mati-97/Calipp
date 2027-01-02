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
const MUSCLES = {Klatka:['chest'], Plecy:['back'], Barki:['shoulders'], Ramiona:['arms'], Biceps:['arms'], Triceps:['arms'], Nogi:['legs'], Brzuch:['abs'],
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

/* cieszący się zielony ludek 22×24 */
function cheer() {
  const frame = up => {
    const p = new Pix(22,24), c = '#4ade80';
    for (const s of [-1,1]) {
      const x = v => 11 + s*v;
      if (up) p.limb([x(3),9],[x(7),6.5],1.1,1,c).limb([x(7),6.5],[x(9.5),1.5],1,.9,c)
        .limb([x(1.2),15],[x(4),18.5],1.4,1.1,c).limb([x(4),18.5],[x(7.5),23],1.1,1,c);
      else p.limb([x(2),10],[x(6),10],1.1,1,c).limb([x(6),10],[x(10),10],1,.9,c)
        .limb([x(1.2),15],[x(3),18.5],1.4,1.1,c).limb([x(3),18.5],[x(4),23],1.1,1,c);
    }
    p.oval(11,4.5,3,3,c).poly([[7.5,8],[14.5,8],[13,16],[9,16]],c);
    return p.rects();
  };
  return `<svg class="cheer" width="88" height="96" viewBox="0 0 22 24" shape-rendering="crispEdges" aria-hidden="true"><g class="f1">${frame(true)}</g><g class="f2">${frame(false)}</g></svg>`;
}

/* cyfry zegara (siatka 3×5) */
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
