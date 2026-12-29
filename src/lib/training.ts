// Draws the charts on /training from the session list embedded in the page.
type S = { date: string; day: number; sport: string; mi: number; ft: number; min: number; out: number };

const DAY = 86400000;
const EVEREST = 29032;
const NAMES: Record<string, string> = { road: 'Road bike', mtb: 'Mountain bike', run: 'Run', hike: 'Hike', climb: 'Climb', other: 'Ski and other' };
const RIDGE = ['hike', 'run', 'mtb', 'road']; // bottom to top; same neighbors as the checked color order
const LANES = ['run', 'mtb', 'road', 'climb', 'hike', 'other'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayOf = (s: string) => Date.parse(s + 'T00:00Z') / DAY;
const nice = (d: number, year = true) => new Date(d * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) });
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const hrs = (m: number) => (m < 60 ? `${m} min` : `${(m / 60).toFixed(1)} h`);
const sum = (l: S[], k: 'mi' | 'ft' | 'min' | 'out') => l.reduce((a, s) => a + s[k], 0);
const days = (l: S[]) => new Set(l.map((s) => s.day)).size;
const weekOf = (d: number) => Math.floor((d + 3) / 7); // Monday to Sunday
const $ = (id: string) => document.getElementById(id)!;

function svg(tag: string, attrs: Record<string, string | number>, parent?: Element, text?: string) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e as SVGElement;
}
function canvas(box: HTMLElement, h: number) {
  const w = Math.max(box.clientWidth, 200);
  box.replaceChildren();
  return { w, root: svg('svg', { viewBox: `0 0 ${w} ${h}`, height: h, 'aria-hidden': 'true' }, box) };
}

/* ---------- tooltip ---------- */
type Row = { value: string; label?: string; color?: string };
function tip(x: number, y: number, title: string, rows: Row[]) {
  const t = $('t-tip');
  t.replaceChildren();
  const b = document.createElement('b');
  b.textContent = title;
  t.append(b);
  for (const r of rows) {
    const s = document.createElement('span');
    if (r.color) { const i = document.createElement('i'); i.style.background = r.color; s.append(i); }
    const v = document.createElement('strong');
    v.textContent = r.value;
    s.append(v, r.label ?? '');
    t.append(s);
  }
  t.hidden = false;
  const { offsetWidth: w, offsetHeight: h } = t;
  t.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + 'px';
  t.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
}
const hideTip = () => { $('t-tip').hidden = true; };

/** Crosshair that snaps to the nearest of n positions, by mouse, touch or arrow keys. */
function crosshair(box: HTMLElement, root: SVGElement, n: number, xAt: (i: number) => number, y0: number, y1: number, show: (i: number, x: number, y: number) => void) {
  const line = svg('line', { y1: y0, y2: y1, stroke: '#f3f1ee', 'stroke-width': 1, visibility: 'hidden' }, root);
  let cur = n - 1;
  const go = (i: number, y?: number) => {
    cur = Math.max(0, Math.min(n - 1, i));
    const r = box.getBoundingClientRect(), x = xAt(cur);
    line.setAttribute('x1', String(x)); line.setAttribute('x2', String(x)); line.setAttribute('visibility', 'visible');
    show(cur, r.left + x, y ?? r.top + 40);
  };
  const off = () => { line.setAttribute('visibility', 'hidden'); hideTip(); };
  box.onpointermove = box.onpointerdown = (e) => {
    const x = e.clientX - box.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(xAt(i) - x) < Math.abs(xAt(best) - x)) best = i;
    go(best, e.clientY);
  };
  box.onpointerleave = box.onblur = off;
  box.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); }
    if (e.key === 'Escape') off();
  };
}

function stat(label: string, value: string, note = '') {
  const div = document.createElement('div');
  for (const [tag, cls, text] of [['dt', '', label], ['dd', 'n', value], ['dd', 'v', note]]) {
    if (!text) continue;
    const e = document.createElement(tag);
    e.className = cls;
    e.textContent = text;
    div.append(e);
  }
  return div;
}

function table(id: string, head: string[], rows: string[][]) {
  const t = $(id) as HTMLTableElement;
  t.replaceChildren();
  const row = (cells: string[], parent: HTMLElement, top = false) => {
    const tr = document.createElement('tr');
    cells.forEach((c, i) => {
      const e = document.createElement(top || i === 0 ? 'th' : 'td');
      if (e.tagName === 'TH') e.setAttribute('scope', top ? 'col' : 'row');
      e.textContent = c;
      tr.append(e);
    });
    parent.append(tr);
  };
  row(head, t.createTHead(), true);
  const body = t.createTBody();
  rows.forEach((r) => row(r, body));
}

export function start() {
  const data: S[] = (JSON.parse($('t-data').textContent!) as [string, string, number, number, number, number][])
    .map(([date, sport, mi, ft, min, out]) => ({ date, day: dayOf(date), sport, mi, ft, min, out }));
  const inYear = (y: number) => data.filter((s) => s.date.startsWith(String(y)));
  const last = data[data.length - 1].day;
  const years = [...new Set(data.map((s) => +s.date.slice(0, 4)))].filter((y) => inYear(y).length >= 10);
  // A new year shows up once it has 10 sessions.
  let pick: number | 'all' = years[years.length - 1];

  const css = (s: string) => getComputedStyle(document.querySelector('.training')!).getPropertyValue(`--${s}`).trim();
  const color = Object.fromEntries(LANES.map((s) => [s, css(s)]));
  const gold = css('gold');

  const range = (): [number, number] => pick === 'all' ? [dayOf(`${years[0]}-01-01`), dayOf(`${years[years.length - 1]}-12-31`)] : [dayOf(`${pick}-01-01`), dayOf(`${pick}-12-31`)];
  const picked = () => (pick === 'all' ? data : inYear(pick));

  /** Month or year labels along the bottom of a date axis. */
  function dateAxis(root: Element, x: (d: number) => number, y: number, w: number) {
    if (pick === 'all') {
      for (const yr of years) svg('text', { x: x(dayOf(`${yr}-01-01`)) + 2, y }, root, String(yr));
    } else {
      MONTHS.forEach((m, i) => { if (w > 560 || i % 2 === 0) svg('text', { x: x(dayOf(`${pick}-${String(i + 1).padStart(2, '0')}-01`)) + 2, y }, root, m); });
    }
  }

  function longestStreak(l: S[]) {
    const w = [...new Set(l.map((s) => weekOf(s.day)))].sort((a, b) => a - b);
    let best = 0, run = 0;
    w.forEach((v, i) => { run = i && v === w[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
    return best;
  }

  function drawHead(l: S[]) {
    const ever = Math.round(sum(l, 'ft') / EVEREST);
    $('t-line1').textContent = `${num(sum(l, 'min') / 60)} hours moving ${pick === 'all' ? `since ${data[0].date.slice(0, 4)}` : `in ${pick}`}.`;
    $('t-line2').textContent = `Enough climbing for ${ever} Everests.`;
    const prev = pick !== 'all' && years.includes(pick - 1) ? inYear(pick - 1) : null;
    const items: [string, (l: S[]) => number][] = [
      ['sessions', (l) => l.length],
      ['miles', (l) => sum(l, 'mi')],
      ['feet climbed', (l) => sum(l, 'ft')],
      ['days active', days],
      ['weeks in a row, at best', longestStreak],
    ];
    $('t-stats').replaceChildren(...items.map(([label, f]) => stat(label, num(f(l)), prev ? `${num(f(prev))} in ${(pick as number) - 1}` : '')));
  }

  function drawMore(l: S[]) {
    const by = (key: (s: S) => number, val: (s: S) => number) => {
      const m = new Map<number, number>();
      for (const s of l) m.set(key(s), (m.get(key(s)) ?? 0) + val(s));
      return m;
    };
    const top = (m: Map<number, number>) => [...m].reduce((a, b) => (b[1] > a[1] ? b : a));
    const [hw, hv] = top(by((s) => weekOf(s.day), (s) => s.min / 60));
    const [fw, fv] = top(by((s) => weekOf(s.day), (s) => s.ft));
    const big = [...by((s) => s.day, (s) => s.ft).values()].filter((v) => v >= 1000).length;
    const week = (w: number) => `week of ${nice(w * 7 - 3)}`;
    $('t-more').replaceChildren(
      stat('hours in the biggest week', hv.toFixed(1), week(hw)),
      stat('feet in the hilliest week', num(fv), week(fw)),
      stat('days with 1,000+ ft climbed', num(big), `${Math.round((100 * big) / days(l))}% of active days`),
    );
  }

  /** Fatigue and fitness: running averages of training hours that fade over 7 and 42 days, in hours per week. */
  const loads = (() => {
    const first = data[0].day, per = new Array(last - first + 1).fill(0);
    for (const s of data) per[s.day - first] += (s.min / 60) * 7;
    let fat = 0, fit = 0;
    const list = per.map((h) => {
      fat += (h - fat) * (1 - Math.exp(-1 / 7));
      fit += (h - fit) * (1 - Math.exp(-1 / 42));
      return { fat, fit };
    });
    return (d: number) => list[d - first];
  })();
  const stateOf = (r: number) => (r < .8 ? 'Fresh' : r <= 1.3 ? 'Steady' : r <= 1.5 ? 'Loaded' : 'Overreaching');

  function drawFatigue() {
    const [ra, rb] = range(), a = Math.max(ra, data[0].day), end = Math.min(rb, last);
    const now = loads(end), pct = (d: number) => Math.round((100 * loads(d).fat) / loads(d).fit);
    $('fat-state').textContent = stateOf(now.fat / now.fit);
    $('fat-why').textContent = `Fatigue was ${pct(end)}% of fitness on ${nice(end)}.`;

    const box = $('c-fat'), H = 230, top = 12, base = H - 24, left = 30;
    const { w, root } = canvas(box, H);
    const n = end - a + 1, max = Math.max(...Array.from({ length: n }, (_, i) => Math.max(loads(a + i).fat, loads(a + i).fit))) * 1.05;
    const x = (d: number) => left + ((d - ra) / (rb - ra)) * (w - left - 6), y = (v: number) => base - (v / max) * (base - top);
    for (let v = 0; v <= max; v += 10) {
      svg('line', { class: 'grid', x1: left, x2: w, y1: y(v), y2: y(v) }, root);
      svg('text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end' }, root, String(v));
    }
    dateAxis(root, x, H - 6, w);
    for (const [k, c] of [['fit', css('soft')], ['fat', gold]] as const) {
      svg('polyline', { points: Array.from({ length: n }, (_, i) => `${x(a + i).toFixed(1)},${y(loads(a + i)[k]).toFixed(1)}`).join(' '), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' }, root);
      svg('circle', { cx: x(end), cy: y(now[k]), r: 4, fill: c, stroke: '#1f2022', 'stroke-width': 2 }, root);
    }
    crosshair(box, root, n, (i) => x(a + i), top, base, (i, px, py) => {
      const v = loads(a + i);
      tip(px, py, nice(a + i), [{ value: `${v.fat.toFixed(1)} h`, label: 'fatigue', color: gold }, { value: `${v.fit.toFixed(1)} h`, label: 'fitness', color: css('soft') }, { value: `${pct(a + i)}%`, label: stateOf(v.fat / v.fit).toLowerCase() }]);
    });

    const hours = (from: number, to: number, sport?: string) => sum(data.filter((s) => s.day >= from && s.day <= to && (!sport || s.sport === sport)), 'min') / 60;
    table('t-load', ['Hours by sport', 'Last 7 days', 'Usual week', 'Change'], [undefined, ...LANES].map((s) => {
      const recent = hours(end - 6, end, s), usual = hours(end - 48, end - 7, s) / 6, diff = recent - usual;
      return [s ? NAMES[s] : 'All', recent.toFixed(1), usual.toFixed(1), Math.abs(diff) < .05 ? '0.0' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)}`];
    }));
  }

  function drawRidge(l: S[]) {
    const box = $('c-ridge'), H = 300, top = 26, base = H - 24;
    const { w, root } = canvas(box, H);
    const [a, b] = range();
    const w0 = weekOf(a), n = weekOf(Math.min(b, last)) - w0 + 1, all = weekOf(b) - w0;
    const wk = Array.from({ length: n }, () => ({ road: 0, mtb: 0, run: 0, hike: 0 }) as Record<string, number>);
    for (const s of l) { const i = weekOf(s.day) - w0; if (i >= 0 && RIDGE.includes(s.sport)) wk[i][s.sport] += s.ft; }
    const total = wk.map((r) => RIDGE.reduce((t, s) => t + r[s], 0));
    const max = Math.max(EVEREST * 1.08, ...total);
    const x = (i: number) => (i / all) * w, y = (v: number) => base - (v / max) * (base - top);
    for (const v of [10000, 20000]) {
      svg('line', { class: 'grid', x1: 0, x2: w, y1: y(v), y2: y(v) }, root);
    }
    const g = svg('g', { class: 'rise' }, root);
    const floor = new Array(n).fill(0);
    for (const s of RIDGE) {
      const lower = floor.map((v, i) => `${x(i)},${y(v)}`).reverse();
      wk.forEach((r, i) => { floor[i] += r[s]; });
      const upper = floor.map((v, i) => `${x(i)},${y(v)}`);
      svg('polygon', { points: [...upper, ...lower].join(' '), fill: color[s], stroke: '#18191b', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
    }
    for (const v of [10000, 20000]) svg('text', { x: 0, y: y(v) - 5 }, root, `${num(v)} ft`);
    svg('line', { x1: 0, x2: w, y1: y(EVEREST), y2: y(EVEREST), stroke: '#f3f1ee', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, root);
    svg('text', { class: 'strong', x: 0, y: y(EVEREST) - 7 }, root, `Height of Everest, ${num(EVEREST)} ft`);
    svg('line', { class: 'grid', x1: 0, x2: w, y1: base, y2: base }, root);
    dateAxis(root, (d) => ((d - a) / (b - a)) * w, H - 6, w);
    crosshair(box, root, n, x, top, base, (i, px, py) => {
      tip(px, py, `Week of ${nice((w0 + i) * 7 - 3)}`, [{ value: `${num(total[i])} ft`, label: 'in total' },
        ...[...RIDGE].reverse().filter((s) => wk[i][s]).map((s) => ({ value: `${num(wk[i][s])} ft`, label: NAMES[s], color: color[s] }))]);
    });
  }

  function drawLanes(l: S[]) {
    const box = $('c-lanes'), narrow = box.clientWidth < 600, lane = narrow ? 50 : 54, left = narrow ? 0 : 112, H = LANES.length * lane + 24;
    const { w, root } = canvas(box, H);
    const [a, b] = range();
    const x = (d: number) => left + 12 + ((d - a) / (b - a)) * (w - left - 24);
    const k = pick === 'all' ? 3 : narrow ? 3.4 : 4.6;
    const pts: { s: S; x: number; y: number; r: number; el: Element }[] = [];
    LANES.forEach((sp, i) => {
      const cy = i * lane + lane / 2 + (narrow ? 7 : 0);
      svg('line', { class: 'grid', x1: left, x2: w, y1: cy, y2: cy }, root);
      svg('text', narrow ? { x: 0, y: i * lane + 11, class: 'strong' } : { x: 0, y: cy + 4, class: 'strong' }, root, NAMES[sp]);
      l.filter((s) => s.sport === sp && s.day >= a).sort((p, q) => q.out - p.out).forEach((s) => {
        const r = Math.max(2.5, Math.min(21, k * Math.sqrt(s.out / 60)));
        const px = x(s.day);
        pts.push({ s, x: px, y: cy, r, el: svg('circle', { cx: px, cy, r, fill: color[sp], 'fill-opacity': .5, stroke: color[sp], 'stroke-width': 1 }, root) });
      });
    });
    dateAxis(root, x, H - 4, w);
    let on: Element | null = null;
    const off = () => { on?.setAttribute('stroke', on.getAttribute('fill')!); on = null; hideTip(); };
    box.onpointermove = box.onpointerdown = (e) => {
      const r = box.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      let hit: (typeof pts)[number] | null = null, bd = 16;
      for (const p of pts) {
        const dx = Math.abs(p.x - mx), dy = Math.max(0, Math.abs(p.y - my) - p.r);
        const dd = Math.hypot(dx, dy);
        if (dd < bd) { bd = dd; hit = p; }
      }
      off();
      if (!hit) return;
      on = hit.el; on.setAttribute('stroke', '#fff');
      const { s } = hit;
      tip(e.clientX, e.clientY, nice(s.day), [
        { value: hrs(s.out), label: sp(s), color: color[s.sport] },
        ...(s.mi ? [{ value: `${s.mi} mi`, label: 'distance' }] : []),
        ...(s.ft ? [{ value: `${num(s.ft)} ft`, label: 'climbed' }] : []),
      ]);
    };
    box.onpointerleave = off;
    const sp = (s: S) => NAMES[s.sport];
  }

  function drawSports(l: S[]) {
    document.querySelectorAll<HTMLElement>('#t-sports [data-sport]').forEach((el) => {
      const sp = el.dataset.sport!, mine = l.filter((s) => s.sport === sp), climb = sp === 'climb';
      el.querySelector('.t-big')!.textContent = climb ? `${days(mine)} days` : `${num(sum(mine, 'mi'))} mi`;
      const far = Math.max(0, ...mine.map((s) => s.mi));
      el.querySelector('.t-sub')!.textContent = climb
        ? `${num(sum(mine, 'out') / 60)} hours out, longest ${(Math.max(0, ...mine.map((s) => s.out)) / 60).toFixed(1)}\u00a0h`
        : `${num(sum(mine, 'min') / 60)} hours, ${num(sum(mine, 'ft'))} ft up, longest ${far.toFixed(far < 100 ? 1 : 0)}\u00a0mi`;
      const box = el.querySelector<HTMLElement>('.t-chart')!, H = 104, base = H - 20;
      const { w, root } = canvas(box, H);
      const bars = (pick === 'all' ? years.map(String) : MONTHS.map((_, i) => `${pick}-${String(i + 1).padStart(2, '0')}`)).map((key) => {
        const m = mine.filter((s) => s.date.startsWith(key));
        return { key, v: climb ? days(m) : sum(m, 'mi') };
      });
      const max = Math.max(1, ...bars.map((b) => b.v)), step = w / bars.length, bw = Math.min(24, step - 3);
      const unit = climb ? 'days' : 'mi';
      let labeled = false;
      bars.forEach((b, i) => {
        const cx = i * step + step / 2, h = (b.v / max) * (base - 18), label = pick === 'all' ? b.key : MONTHS[i];
        const r = Math.min(4, h);
        if (h > 0) svg('path', { class: 'rise', d: `M${cx - bw / 2},${base}v${-(h - r)}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${h - r}z`, fill: color[sp] }, root);
        if (b.v === max && !labeled) { labeled = true; svg('text', { class: 'strong', x: Math.max(14, Math.min(w - 14, cx)), y: base - h - 5, 'text-anchor': 'middle' }, root, num(b.v)); }
        svg('text', { x: cx, y: H - 4, 'text-anchor': 'middle' }, root, pick === 'all' ? b.key : label[0]);
        const hit = svg('rect', { x: i * step, y: 0, width: step, height: H, fill: 'transparent' }, root);
        hit.onpointermove = hit.onpointerdown = (e) => tip(e.clientX, e.clientY, pick === 'all' ? b.key : `${label} ${pick}`, [{ value: `${num(b.v)} ${unit}`, color: color[sp], label: NAMES[sp] }]);
        hit.onpointerleave = hideTip;
      });
      svg('line', { class: 'grid', x1: 0, x2: w, y1: base, y2: base }, root);
    });
  }

  function drawCalendar(l: S[]) {
    const box = $('c-cal'), list = pick === 'all' ? [...years].reverse() : [pick];
    const left = 38, W = Math.max(box.clientWidth, 700), c = (W - left) / 54, block = 7 * c + 26;
    const { root } = canvas(box, list.length * block);
    const per = new Map<number, number>();
    for (const s of l) per.set(s.day, (per.get(s.day) ?? 0) + s.min);
    const ramp = ['#53390f', '#7d5210', '#a96c10', '#d38510', '#ffb84d'];
    list.forEach((yr, j) => {
      const a = dayOf(`${yr}-01-01`), b = dayOf(`${yr}-12-31`), w0 = weekOf(a), y0 = j * block + 18;
      MONTHS.forEach((m, i) => svg('text', { x: left + (weekOf(dayOf(`${yr}-${String(i + 1).padStart(2, '0')}-01`)) - w0) * c, y: y0 - 6 }, root, m));
      if (pick === 'all') svg('text', { x: 0, y: y0 + 3.9 * c, class: 'strong' }, root, String(yr));
      else ['Mon', 'Wed', 'Fri'].forEach((t, i) => svg('text', { x: 0, y: y0 + (i * 2 + .78) * c }, root, t));
      for (let d = a; d <= b; d++) {
        const m = per.get(d) ?? 0, h = m / 60;
        const e = svg('rect', { x: left + (weekOf(d) - w0) * c, y: y0 + ((d + 3) % 7) * c, width: c - 2, height: c - 2, rx: 3, fill: m ? ramp[h < 1 ? 0 : h < 2 ? 1 : h < 3 ? 2 : h < 5 ? 3 : 4] : d > last ? 'transparent' : '#2a2c2f' }, root);
        if (d > last) continue;
        e.onpointermove = e.onpointerdown = (ev) => tip(ev.clientX, ev.clientY, nice(d), [{ value: m ? hrs(m) : 'Rest day', label: m ? 'moving' : '' }]);
        e.onpointerleave = hideTip;
      }
    });
  }

  /** Phones: the calendar scrolls sideways, so open it on the newest months. */
  function showLatest() {
    const s = $('c-cal').parentElement!;
    s.scrollLeft = pick === years[years.length - 1] ? s.scrollWidth * ((last - range()[0]) / 365) - s.clientWidth : 0;
  }

  function drawRace() {
    const box = $('c-race'), H = 340, base = H - 24, top = 14, right = 76, left = 34;
    const { w, root } = canvas(box, H);
    const main = pick === 'all' ? years[years.length - 1] : pick;
    const lines = years.map((yr) => {
      const a = dayOf(`${yr}-01-01`), n = Math.min(last, dayOf(`${yr}-12-31`)) - a + 1, v = new Array(n).fill(0);
      for (const s of inYear(yr)) v[s.day - a] += s.min / 60;
      for (let i = 1; i < n; i++) v[i] += v[i - 1];
      return { yr, v };
    }).sort((p, q) => Number(p.yr === main) - Number(q.yr === main));
    const max = Math.max(...lines.map((l) => l.v[l.v.length - 1])) * 1.04;
    const x = (i: number) => left + (i / 365) * (w - left - right), y = (v: number) => base - (v / max) * (base - top);
    for (let v = 0; v <= max; v += 200) {
      svg('line', { class: 'grid', x1: left, x2: w - right, y1: y(v), y2: y(v) }, root);
      svg('text', { x: left - 8, y: y(v) + 4, 'text-anchor': 'end' }, root, String(v));
    }
    MONTHS.forEach((m, i) => { if (i % (w > 520 ? 2 : 3) === 0) svg('text', { x: x(dayOf(`2025-${String(i + 1).padStart(2, '0')}-01`) - dayOf('2025-01-01')), y: H - 6 }, root, m); });
    const stroke = (yr: number) => (yr === main ? gold : '#85888d');
    for (const { yr, v } of lines) {
      svg('polyline', { points: v.map((h, i) => `${x(i).toFixed(1)},${y(h).toFixed(1)}`).join(' '), fill: 'none', stroke: stroke(yr), 'stroke-width': yr === main ? 3 : 1.75, 'stroke-linejoin': 'round' }, root);
    }
    // End labels, nudged so close finishes stay readable.
    let prevY = Infinity;
    [...lines].sort((p, q) => p.v[p.v.length - 1] - q.v[q.v.length - 1]).forEach(({ yr, v }) => {
      const end = v[v.length - 1], ly = Math.min(y(end) + 4, prevY - 15);
      prevY = ly;
      svg('circle', { cx: x(v.length - 1), cy: y(end), r: 4, fill: stroke(yr), stroke: '#1f2022', 'stroke-width': 2 }, root);
      svg('text', { x: x(v.length - 1) + 9, y: ly, class: yr === main ? 'strong' : '' }, root, `${yr}: ${num(end)}`);
    });
    crosshair(box, root, 366, x, top, base, (i, px, py) => {
      tip(px, py, `By ${nice(dayOf(`${main}-01-01`) + Math.min(i, 364), false)}`, [...lines].sort((p, q) => q.yr - p.yr).filter((l) => i < l.v.length).map((l) => ({ value: `${num(l.v[i])} h`, label: String(l.yr), color: stroke(l.yr) })));
    });
  }

  function drawTable(l: S[]) {
    const keys = pick === 'all' ? years.map(String) : MONTHS.map((_, i) => `${pick}-${String(i + 1).padStart(2, '0')}`);
    table('t-monthly', [pick === 'all' ? 'Year' : `${pick}`, 'Sessions', 'Hours', 'Miles', 'Feet', ...LANES.map((s) => `${NAMES[s]}, h`)], keys.map((k, i) => {
      const m = l.filter((s) => s.date.startsWith(k));
      return [pick === 'all' ? k : MONTHS[i], num(m.length), num(sum(m, 'min') / 60), num(sum(m, 'mi')), num(sum(m, 'ft')), ...LANES.map((s) => num(sum(m.filter((q) => q.sport === s), 'min') / 60))];
    }));
  }

  /** Flat runs, each turned into an estimated pace at one fixed heart rate. Always shows every year. */
  function drawHeart() {
    const HR = 150;        // the heart rate all runs are compared at
    const PER_MPH = 14.4;  // beats per minute added by each extra mph, fitted from these runs
    const runs = (JSON.parse($('t-hr').textContent!) as [string, number, number, number][]).map(([date, mi, pace, hr]) => ({ day: dayOf(date), mi, pace, hr, est: 3600 / (3600 / pace + (HR - hr) / PER_MPH) }));
    const mmss = (s: number) => { const r = Math.round(s); return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };

    // Trend: nearby runs averaged, counting less the further away they are (about a month). Needs 4+ runs with no gap over 75 days.
    const groups: (typeof runs)[] = [];
    runs.forEach((r, i) => { if (i && r.day - runs[i - 1].day <= 75) groups[groups.length - 1].push(r); else groups.push([r]); });
    const trends = groups.filter((g) => g.length >= 4).map((g) => Array.from({ length: g[g.length - 1].day - g[0].day + 1 }, (_, i) => {
      let t = 0, n = 0;
      for (const r of g) { const k = Math.exp(-(((r.day - g[0].day - i) / 30) ** 2) / 2); t += k * r.est; n += k; }
      return { day: g[0].day + i, est: t / n };
    }));
    const line = trends.flat(), now = line[line.length - 1], best = line.reduce((a, b) => (b.est < a.est ? b : a));
    const month = (d: number) => new Date(d * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    $('hr-now').textContent = `${mmss(now.est)} a mile`;
    $('hr-why').textContent = `at ${HR} beats per minute in ${month(now.day)}. The trend was quickest in ${month(best.day)}, at ${mmss(best.est)}.`;

    const box = $('c-hr'), H = 280, top = 14, base = H - 26, left = 40;
    const { w, root } = canvas(box, H);
    const a = runs[0].day - 20, b = runs[runs.length - 1].day + 20;
    const lo = Math.floor(Math.min(...runs.map((r) => r.est)) / 30) * 30, hi = Math.ceil(Math.max(...runs.map((r) => r.est)) / 30) * 30;
    const x = (d: number) => left + ((d - a) / (b - a)) * (w - left - 6), y = (s: number) => top + ((s - lo) / (hi - lo)) * (base - top);
    for (let s = lo; s <= hi; s += 30) {
      svg('line', { class: 'grid', x1: left, x2: w, y1: y(s), y2: y(s) }, root);
      svg('text', { x: left - 8, y: y(s) + 4, 'text-anchor': 'end' }, root, mmss(s));
    }
    for (let yr = new Date(a * DAY).getUTCFullYear() + 1; dayOf(`${yr}-01-01`) < b; yr++) {
      const d = x(dayOf(`${yr}-01-01`));
      svg('line', { class: 'grid', x1: d, x2: d, y1: top, y2: H - 4 }, root);
      if (d + 45 < w) svg('text', { x: d + 5, y: H - 6 }, root, String(yr));
    }
    for (const r of runs) svg('circle', { cx: x(r.day), cy: y(r.est), r: 4.5, fill: css('run'), stroke: '#1f2022', 'stroke-width': 1.5 }, root);
    for (const t of trends) svg('polyline', { points: t.map((p) => `${x(p.day).toFixed(1)},${y(p.est).toFixed(1)}`).join(' '), fill: 'none', stroke: gold, 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, root);
    crosshair(box, root, runs.length, (i) => x(runs[i].day), top, base, (i, px, py) => {
      const r = runs[i];
      tip(px, py, nice(r.day), [{ value: mmss(r.est), label: `a mile at ${HR} bpm (estimate)`, color: css('run') }, { value: mmss(r.pace), label: 'a mile, actual' }, { value: String(r.hr), label: 'bpm average' }, { value: r.mi.toFixed(1), label: 'miles' }]);
    });
  }

  function draw() {
    const l = picked();
    hideTip();
    drawHead(l); drawMore(l); drawFatigue(); drawRidge(l); drawLanes(l); drawSports(l); drawCalendar(l); showLatest(); drawRace(); drawHeart(); drawTable(l);
    document.querySelectorAll<HTMLButtonElement>('#t-years button').forEach((b) => b.setAttribute('aria-pressed', String(b.value === String(pick))));
  }

  $('t-years').append(...[...years].reverse().map(String).concat('all').map((v) => {
    const b = document.createElement('button');
    b.type = 'button'; b.value = v; b.textContent = v === 'all' ? 'All' : v;
    b.onclick = () => { pick = v === 'all' ? 'all' : +v; draw(); };
    return b;
  }));

  draw();
  let width = innerWidth, timer = 0;
  addEventListener('resize', () => {
    if (innerWidth === width) return; // phones fire this when the address bar hides
    width = innerWidth;
    clearTimeout(timer);
    timer = window.setTimeout(draw, 150);
  });
  addEventListener('scroll', hideTip, { passive: true });
}
