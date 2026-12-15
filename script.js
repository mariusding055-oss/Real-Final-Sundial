(() => {
  const display = document.getElementById('display');
  const sun = document.getElementById('sun');
  const eyeInner = document.getElementById('eyeInner');
  const strip = document.getElementById('strip');
  const switchBtn = document.getElementById('switch');
  const clearBtn = document.getElementById('clear');
  const homeBtn = document.getElementById('home');
  const nextBtn = document.getElementById('next');

  const pixSVG = pix => {
    const rows = pix.trim().split('|');
    const w = rows[0].length, h = rows.length;
    let r = '';
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '#') r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }));
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${r}</svg>`;
  };
  document.querySelectorAll('[data-pix]').forEach(btn => { btn.innerHTML = pixSVG(btn.dataset.pix); });

  let sx = 0, sy = 0, z = 1, drag = null, grab = null;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pickLetter = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));

  function render() {
    const ew = sun.offsetWidth, eh = sun.offsetHeight, pad = 12;
    const w = display.clientWidth - ew - pad * 2, h = display.clientHeight - eh - pad * 2;
    sun.style.transform = `translate(${pad + sx * w}px, ${pad + (1 - sy) * h}px)`;
    display.style.setProperty('--wg', Math.round(100 - sy * 100));
    light();
  }

  function eyeCenter() {
    const ew = sun.offsetWidth, eh = sun.offsetHeight, pad = 12;
    const w = display.clientWidth - ew - pad * 2, h = display.clientHeight - eh - pad * 2;
    return { x: pad + sx * w + ew / 2, y: pad + (1 - sy) * h + eh / 2 };
  }
  function shade(item, e = eyeCenter()) {
    const W = display.clientWidth, H = display.clientHeight;
    const cx = parseFloat(item.style.left) + item._ox, cy = parseFloat(item.style.top) + item._oy;
    const d = Math.hypot(cx - e.x, cy - e.y) / (Math.hypot(W, H) * 0.75);
    item.style.setProperty('--wd', Math.round(clamp(d) * 100));
  }
  function light() {
    const e = eyeCenter();
    display.querySelectorAll('.item').forEach(it => shade(it, e));
    if (typeof shadeDial === 'function') shadeDial(e);
    if (typeof shadeBig === 'function') shadeBig(e);
  }

  sun.addEventListener('pointerdown', e => {
    stopOrbit(); sx = clamp(sx); sy = clamp(sy); render();
    sun.setPointerCapture(e.pointerId);
    const b = sun.getBoundingClientRect();
    grab = { dx: e.clientX - (b.left + b.width / 2), dy: e.clientY - (b.top + b.height / 2) };
    e.preventDefault();
  });
  sun.addEventListener('pointermove', e => {
    if (!grab) return;
    const b = display.getBoundingClientRect(), ew = sun.offsetWidth, eh = sun.offsetHeight, pad = 12;
    const w = b.width - ew - pad * 2, h = b.height - eh - pad * 2;
    sx = clamp((e.clientX - grab.dx - b.left - ew / 2 - pad) / w);
    sy = 1 - clamp((e.clientY - grab.dy - b.top - eh / 2 - pad) / h);
    render();
  });
  const release = () => { if (grab) maybeOrbit(); grab = null; };
  sun.addEventListener('pointerup', release);
  sun.addEventListener('pointercancel', release);
  sun.addEventListener('keydown', e => {
    const s = e.shiftKey ? 0.1 : 0.02;
    const k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
    if (!k) return;
    e.preventDefault();
    stopOrbit();
    sx = clamp(sx + k[0]); sy = clamp(sy + k[1]);
    render();
  });

  function union(item) {
    const d = display.getBoundingClientRect();
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    item.querySelectorAll('.g').forEach(g => {
      const q = g.getBoundingClientRect();
      l = Math.min(l, q.left - d.left); t = Math.min(t, q.top - d.top);
      r = Math.max(r, q.right - d.left); b = Math.max(b, q.bottom - d.top);
    });
    return { l, t, r, b };
  }

  function addItem(cells, size, at, delay = 0) {
    const item = document.createElement('div');
    item.className = 'item';
    item.style.fontSize = size + 'px';
    item.style.visibility = 'hidden';
    cells.forEach(c => {
      const g = document.createElement('span');
      g.className = 'g';
      g.textContent = c.ch;
      g.style.left = c.x + 'px';
      g.style.top = c.y + 'px';
      item.appendChild(g);
    });
    display.insertBefore(item, sun);
    item.style.zIndex = ++z;
    const u = union(item), W = display.clientWidth, H = display.clientHeight;
    item._ox = (u.l + u.r) / 2; item._oy = (u.t + u.b) / 2;
    const place = (lo, hi) => hi < lo ? (lo + hi) / 2 : lo + Math.random() * (hi - lo);
    if (at) {
      const cw = u.r - u.l, ch = u.b - u.t;
      item.style.left = clamp(at.x - cw / 2, 0, Math.max(0, W - cw)) - u.l + 'px';
      item.style.top = clamp(at.y - ch / 2, 0, Math.max(0, H - ch)) - u.t + 'px';
    } else {
      item.style.left = place(-u.l, W - u.r) + 'px';
      item.style.top = place(-u.t, H - u.b) + 'px';
    }
    shade(item);
    item.style.visibility = 'visible';
    item.querySelectorAll('.g').forEach((g, i) => {
      g.animate(
        [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 260, delay: delay + i * 25, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' }
      );
    });
    return item;
  }

  display.addEventListener('pointerdown', e => {
    const item = e.target.closest('.item');
    if (!item) return;
    display.setPointerCapture(e.pointerId);
    item.style.zIndex = ++z;
    item.classList.add('drag');
    drag = {
      item, id: e.pointerId, x: e.clientX, y: e.clientY,
      l: parseFloat(item.style.left), t: parseFloat(item.style.top), u: union(item)
    };
  });
  display.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const W = display.clientWidth, H = display.clientHeight, u = drag.u;
    const fit = (v, lo, hi) => hi < lo ? lo : Math.min(Math.max(v, lo), hi);
    const L = fit(drag.l + e.clientX - drag.x, drag.l - u.l, W - u.r + drag.l);
    const T = fit(drag.t + e.clientY - drag.y, drag.t - u.t, H - u.b + drag.t);
    drag.item.style.left = L + 'px';
    drag.item.style.top = T + 'px';
    shade(drag.item);
  });
  const drop = () => { if (drag) drag.item.classList.remove('drag'); drag = null; };
  display.addEventListener('pointerup', drop);
  display.addEventListener('pointercancel', drop);
  display.addEventListener('dblclick', e => {
    const item = e.target.closest('.item');
    if (item) item.remove();
  });

  const sizes = () => {
    const W = display.clientWidth, H = display.clientHeight;
    let big = Math.max(54, Math.min(84, H * 0.12));
    big = Math.min(big, W / (GX * CW + 0.3), H / (GY * CH + 0.1));
    return { big, small: big * 0.55 };
  };

  const GX = 9, GY = 5, CW = 1.15, CH = 1.42;
  let lastLetter = '';

  function clearAll() {
    display.querySelectorAll('.item').forEach(it => it.remove());
    drag = null; typed = []; caret = { col: 0, row: 0 };
  }

  let typed = [], caret = { col: 0, row: 0 };
  function typeLetter(ch) {
    const W = display.clientWidth, H = display.clientHeight, big = sizes().big;
    const sx = big * CW, sy = big * CH * 1.2, m = big * 0.6;
    const cols = Math.max(1, Math.floor((W - m * 2) / sx) + 1);
    const rows = Math.max(1, Math.floor((H - m * 2) / sy) + 1);
    if (caret.col >= cols) { caret.col = 0; caret.row++; }
    if (caret.row >= rows) caret.row = 0;
    if (ch !== ' ') {
      typed.push(addItem([{ ch, x: 0, y: 0 }], big, { x: m + caret.col * sx, y: m + caret.row * sy }));
    }
    caret.col++;
  }
  function newLine() { caret.col = 0; caret.row++; }
  function backspace() {
    const it = typed.pop();
    if (it) it.remove();
    caret.col = Math.max(0, caret.col - 1);
  }
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target === sun) return;
    if (page === 'p3') { if (/^[a-z0-9]$/i.test(e.key)) { pulse(); showBig(e.key.toUpperCase()); } return; }
    if (page !== 'play') return;
    if (/^[a-z]$/i.test(e.key)) typeLetter(e.key.toUpperCase());
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); typeLetter(' '); }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') newLine();
    else if (e.key === 'Backspace') { e.preventDefault(); backspace(); }
  });

  function fill(ch) {
    clearAll();
    if (!ch) do { ch = pickLetter(); } while (ch === lastLetter);
    lastLetter = ch;
    const W = display.clientWidth, H = display.clientHeight, size = sizes().big * 0.8;
    const m = 10, gw = size * 1.1, gh = size * 1.4;
    const cols = Math.max(1, Math.floor((W - 2 * m - gw) / (size * CW)) + 1);
    const rows = Math.max(1, Math.floor((H - 2 * m - gh) / (size * CH)) + 1);
    const sx = cols > 1 ? (W - 2 * m - gw) / (cols - 1) : 0;
    const sy = rows > 1 ? (H - 2 * m - gh) / (rows - 1) : 0;
    const ox = cols > 1 ? m + gw / 2 : W / 2, oy = rows > 1 ? m + gh / 2 : H / 2;
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        addItem([{ ch, x: 0, y: 0 }], size, { x: ox + i * sx, y: oy + j * sy },
                Math.hypot(i - cx, j - cy) * 40);
    display.setAttribute('aria-label', `Letter canvas: filled with the letter ${ch}`);
  }

  const pulse = () => eyeInner.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(.78)' }, { transform: 'scale(1)' }],
    { duration: 280, easing: 'ease-in-out' }
  );
  switchBtn.addEventListener('click', () => { pulse(); fill(); });

  let stash = null, homeItems = [], dialGeo = null;
  const dialEl = document.getElementById('dial');

  const DIGITS = {
    0: '###|#.#|#.#|#.#|###', 1: '.#.|##.|.#.|.#.|###', 2: '###|..#|###|#..|###',
    3: '###|..#|###|..#|###', 4: '#.#|#.#|###|..#|..#', 5: '###|#..|###|..#|###',
    6: '###|#..|###|#.#|###', 7: '###|..#|..#|.#.|.#.', 8: '###|#.#|###|#.#|###',
    9: '###|#.#|###|..#|###' };
  function numberCells(n) {
    const str = String(n), cells = [];
    [...str].forEach((d, k) => DIGITS[d].split('|').forEach((row, y) =>
      [...row].forEach((c, x) => { if (c === '#') cells.push([x + k * 4, y]); })));
    const w = str.length * 4 - 1;
    return cells.map(([x, y]) => [x - (w - 1) / 2, y - 2]);
  }
  function cellArt(cells, ox, oy, c, t, tilt) {
    const cw = c * 0.32, ch = c * 0.78, sw = c * 0.06;
    const side = c * (0.08 + 0.55 * t), rise = side * tilt;
    let out = '';
    cells.forEach(([gx, gy]) => {
      const x = ox + gx * c - cw / 2, y = oy + gy * c - ch / 2;
      out += `<path d="M${x + cw} ${y}l${side} ${-rise}v${ch}l${-side} ${rise}z"/><rect x="${x}" y="${y}" width="${cw}" height="${ch}" stroke-width="${sw}"/>`;
    });
    return out;
  }
  function buildDial() {
    homeItems.forEach(it => it.remove()); homeItems = [];
    const W = display.clientWidth, H = display.clientHeight;
    const cx = W / 2, cy = H / 2, half = Math.min(W, H) / 2;
    const c = Math.max(5, half * 0.042);
    const ew = sun.offsetWidth, b = display.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const room = Math.min(b.left + cx, vw - b.left - cx, b.top + cy, vh - b.top - cy) - ew / 2 - 6;
    const R = Math.min(half - c * 4, room - ew * 0.55 - c * 3);
    const orbitMax = Math.max(40, R + c * 3 + ew * 0.55);
    const ring = R - c * 4.5, post = Math.max(12, R * 0.075);
    const px = Math.max(4, Math.round(c * 0.6));
    dialGeo = { cx, cy, R, ring, post, c, px, orbitMax,
      nums: Array.from({ length: 12 }, (_, i) => {
        const h = i + 1, a = h / 12 * Math.PI * 2 - Math.PI / 2;
        return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, cells: numberCells(h) };
      }) };
    dialEl.innerHTML = `<circle class="orbit" cx="${cx}" cy="${cy}" r="${orbitMax}"/>
      <circle class="plate" cx="${cx}" cy="${cy}" r="${ring}"/><g class="num"></g><g class="shadow"></g>
      <rect class="point" x="${cx - px}" y="${cy - px}" width="${px * 2}" height="${px * 2}"/>`;
    shadeDial();
  }
  function shadeDial(e = eyeCenter()) {
    if (!dialGeo || !document.body.classList.contains('home')) return;
    const { cx, cy, ring, post, c, nums } = dialGeo, W = display.clientWidth, H = display.clientHeight;
    const far = Math.hypot(W, H) * 0.75, tilt = 0.15 + 0.6 * (1 - sy);
    let out = '';
    nums.forEach(n => { out += cellArt(n.cells, n.x, n.y, c, clamp(Math.hypot(n.x - e.x, n.y - e.y) / far), tilt); });
    dialEl.querySelector('.num').innerHTML = out;
    let dx = cx - e.x, dy = cy - e.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const L = ring * 0.5 + (dialGeo.R - dialGeo.c * 3 - ring * 0.5) * clamp(d / far * 1.4);
    const px = dialGeo.px, seen = new Set();
    let r = '';
    const cell = (gx, gy) => {
      const k = gx + ',' + gy;
      if (seen.has(k)) return; seen.add(k);
      r += `<rect x="${cx + (gx - 0.5) * px}" y="${cy + (gy - 0.5) * px}" width="${px}" height="${px}"/>`;
    };
    for (let t = px; t <= L; t += px * 0.5) {
      const x = dx * t / px, y = dy * t / px;
      cell(Math.round(x), Math.round(y));
      if (t < L / 3) cell(Math.round(x - dy * 0.9), Math.round(y + dx * 0.9));
    }
    dialEl.querySelector('.shadow').innerHTML = r;
    const near = d >= dialGeo.R * 0.6;
    dialEl.querySelector('.orbit').classList.toggle('on', !!orbit || (!!grab && near));
  }

  let orbit = null;
  function maybeOrbit() {
    if (!dialGeo || !document.body.classList.contains('home')) return;
    const e = eyeCenter(), d = Math.hypot(e.x - dialGeo.cx, e.y - dialGeo.cy);
    if (d < dialGeo.R * 0.6) return;
    const r = dialGeo.orbitMax;
    orbit = { r, a: Math.atan2(e.y - dialGeo.cy, e.x - dialGeo.cx), t: performance.now() };
    requestAnimationFrame(stepOrbit);
  }
  function stepOrbit(now) {
    if (!orbit || !dialGeo) return;
    orbit.a += (now - orbit.t) / 24000 * Math.PI * 2; orbit.t = now;
    const ew = sun.offsetWidth, eh = sun.offsetHeight, pad = 12;
    const w = display.clientWidth - ew - pad * 2, h = display.clientHeight - eh - pad * 2;
    const x = dialGeo.cx + Math.cos(orbit.a) * orbit.r, y = dialGeo.cy + Math.sin(orbit.a) * orbit.r;
    sx = (x - ew / 2 - pad) / w; sy = 1 - (y - eh / 2 - pad) / h;
    render();
    requestAnimationFrame(stepOrbit);
  }
  function stopOrbit() { orbit = null; }

  const strip3 = document.getElementById('strip3'), bigEl = document.getElementById('big');
  const DIGIT_PIX = { 0: '###|#.#|#.#|#.#|###', 1: '.#.|##.|.#.|.#.|###', 2: '###|..#|###|#..|###',
    3: '###|..#|###|..#|###', 4: '#.#|#.#|###|..#|..#', 5: '###|#..|###|..#|###', 6: '###|#..|###|#.#|###',
    7: '###|..#|..#|.#.|.#.', 8: '###|#.#|###|#.#|###', 9: '###|#.#|###|..#|###' };
  let bigCh = 'A', bigGeo = null;
  const p3next = document.getElementById('p3next');
  [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].forEach(ch => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'key'; b.dataset.ch = ch;
    b.setAttribute('aria-label', 'Show ' + (/\d/.test(ch) ? 'the number ' : 'the letter ') + ch);
    if (/\d/.test(ch)) b.innerHTML = pixSVG(DIGIT_PIX[ch]);
    else { const sp = document.createElement('span'); sp.textContent = ch; b.appendChild(sp); }
    b.addEventListener('click', () => { pulse(); showBig(ch); });
    strip3.insertBefore(b, p3next);
  });
  function showBig(ch) {
    bigCh = ch;
    display.querySelectorAll('.item').forEach(it => it.remove());
    bigEl.innerHTML = ''; bigGeo = null;
    const W = display.clientWidth, H = display.clientHeight;
    if (/\d/.test(ch)) {
      const c = Math.min(H * 0.8 / 5, W * 0.8 / 3.4);
      bigGeo = { cells: numberCells(ch), x: W / 2, y: H / 2 + c * 0.1, c };
      shadeBig();
    } else {
      const size = Math.min(H * 0.82 / 1.4, W * 0.8 / 1.1);
      addItem([{ ch, x: 0, y: 0 }], size, { x: W / 2, y: H / 2 });
    }
    display.setAttribute('aria-label', 'Page three: the ' + (/\d/.test(ch) ? 'number ' : 'letter ') + ch + ', lit by the sun');
  }
  function shadeBig(e = eyeCenter()) {
    if (!bigGeo || page !== 'p3') return;
    const W = display.clientWidth, H = display.clientHeight;
    const t = clamp(Math.hypot(bigGeo.x - e.x, bigGeo.y - e.y) / (Math.hypot(W, H) * 0.75));
    bigEl.innerHTML = cellArt(bigGeo.cells, bigGeo.x, bigGeo.y, bigGeo.c, t, 0.15 + 0.6 * (1 - sy));
  }

  const pageOf = () => location.hash === '#home' ? 'home' : location.hash === '#page3' ? 'p3' : 'play';
  let page = 'play';
  function go(next) {
    if (next === page) return;
    if (page === 'play') {
      stash = document.createDocumentFragment();
      display.querySelectorAll('.item').forEach(it => stash.appendChild(it));
    } else {
      display.querySelectorAll('.item').forEach(it => it.remove());
      homeItems = []; dialGeo = null; stopOrbit();
      bigEl.innerHTML = ''; bigGeo = null;
      sx = clamp(sx); sy = clamp(sy);
    }
    document.body.classList.remove('home', 'p3');
    page = next;
    if (next === 'play') {
      if (stash) display.insertBefore(stash, sun);
      stash = null;
      layoutKeys();
      display.setAttribute('aria-label', 'Letter canvas');
      nextBtn.focus({ preventScroll: true });
    } else if (next === 'home') {
      document.body.classList.add('home');
      buildDial();
      display.setAttribute('aria-label', 'Home page: a sundial of the numbers 1 to 12 whose centre pixel block casts a pixel shadow away from the sun');
      document.getElementById('back').focus({ preventScroll: true });
    } else {
      document.body.classList.add('p3');
      layoutKeys(); showBig(bigCh);
      document.getElementById('p3next').focus({ preventScroll: true });
    }
    render();
    const hash = next === 'home' ? '#home' : next === 'p3' ? '#page3' : '';
    if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }
  homeBtn.addEventListener('click', () => go('home'));
  nextBtn.addEventListener('click', () => go('p3'));
  document.getElementById('back').addEventListener('click', () => go('play'));
  document.getElementById('p3home').addEventListener('click', () => go('play'));
  document.getElementById('homeprev').addEventListener('click', () => go('p3'));
  document.getElementById('p3next').addEventListener('click', () => go('home'));
  window.addEventListener('hashchange', () => go(pageOf()));

  clearBtn.addEventListener('click', () => {
    clearAll();
    display.setAttribute('aria-label', 'Letter canvas');
  });

  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(ch => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'key';
    b.setAttribute('aria-label', 'Fill the canvas with the letter ' + ch);
    const span = document.createElement('span');
    span.textContent = ch;
    b.appendChild(span);
    b.addEventListener('click', () => { pulse(); fill(ch); });
    strip.appendChild(b);
  });

  function layoutFrame(glyphs, mid) {
    const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
    const k = glyphs[0].offsetWidth, m = W < 761 ? 8 : 12, gap = 6;
    const x0 = m, x1 = W - m - k, y0 = m, y1 = H - m - k;
    const n = Math.max(1, Math.min(4, Math.floor(((x1 - x0) / (k + gap)) / 2)));
    const across = 2 * n + 1;
    const top = across - (mid.top ? 1 : 0), bottom = across - (mid.bottom ? 1 : 0);
    const S = glyphs.length - top - bottom;
    let nr = Math.ceil(S / 2), nl = S - nr;
    if (mid.right && nr % 2) { nr++; nl--; }
    if (mid.left && nl % 2) { nl++; nr--; }
    const xs = i => x0 + (x1 - x0) * i / (across - 1);
    const seq = [], put = (el, x, y) => seq.push([el, x, y]);
    let li = 0;
    for (let i = 0; i < across; i++) put(mid.top && i === n ? mid.top : glyphs[li++], xs(i), y0);
    const R = nr + (mid.right ? 1 : 0);
    for (let i = 1; i <= R; i++)
      put(mid.right && i === nr / 2 + 1 ? mid.right : glyphs[li++], x1, y0 + (y1 - y0) * i / (R + 1));
    for (let i = across - 1; i >= 0; i--) put(mid.bottom && i === n ? mid.bottom : glyphs[li++], xs(i), y1);
    const L = nl + (mid.left ? 1 : 0);
    for (let i = 1; i <= L; i++)
      put(mid.left && i === nl / 2 + 1 ? mid.left : glyphs[li++], x0, y1 - (y1 - y0) * i / (L + 1));
    seq.forEach(([el, x, y]) => { el.style.transform = `translate(${x}px, ${y}px)`; });
  }
  function layoutP3() {
    const keys = Object.fromEntries([...strip3.querySelectorAll('.key[data-ch]')].map(b => [b.dataset.ch, b]));
    const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
    const m = W < 761 ? 8 : 12, g = 4, base = W < 761 ? 38 : 46;
    const k = Math.min(base, Math.floor((W - 2 * m - 9 * g) / 10));
    strip3.querySelectorAll('.key').forEach(b => { b.style.width = b.style.height = k + 'px'; });
    const x0 = m, x1 = W - m - k, y0 = m, y1 = H - m - k;
    let best = null;
    for (let T = 10; T <= 18; T += 2) {
      const S = 19 - T;
      const hp = (x1 - x0) / (T - 1), vp = (y1 - y0) / (S + 1);
      if (hp < k + g && T > 10) break;
      const score = Math.abs(hp - vp);
      if (!best || score < best.score) best = { T, S, score };
    }
    const { T, S } = best, L = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const xs = i => x0 + (x1 - x0) * i / (T - 1), ys = i => y0 + (y1 - y0) * i / (S + 1);
    const half = (S - 1) / 2, corners = T - 10;
    const pos = [];
    let li = 0;
    for (let i = 0; i < T; i++) pos.push([keys[L[li++]], xs(i), y0]);
    for (let i = 1; i <= S; i++) pos.push([i === half + 1 ? document.getElementById('p3next') : keys[L[li++]], x1, ys(i)]);
    const cl = Math.floor(corners / 2), cr = corners - cl;
    for (let i = 0; i < cr; i++) pos.push([keys[L[li++]], xs(T - 1 - i), y1]);
    for (let i = 0; i < cl; i++) pos.push([keys[L[li++]], xs(cl - 1 - i), y1]);
    for (let i = 1; i <= S; i++) pos.push([i === half + 1 ? document.getElementById('p3home') : keys[L[li++]], x0, ys(S + 1 - i)]);
    for (let d = 0; d < 10; d++) pos.push([keys[String(d)], xs(cl + d), y1]);
    pos.forEach(([el, x, y]) => { el.style.transform = `translate(${x}px, ${y}px)`; });
  }
  function layoutKeys() {
    if (page === 'p3') layoutP3();
    else layoutFrame([...strip.querySelectorAll('.key:not([data-pix])')],
      { top: switchBtn, right: nextBtn, bottom: clearBtn, left: homeBtn });
  }
  layoutKeys();
  window.addEventListener('resize', () => {
    if (page === 'home') { stopOrbit(); buildDial(); } else { layoutKeys(); if (page === 'p3') showBig(bigCh); }
    render();
  });
  render();
  if (document.fonts) document.fonts.ready.then(render);
  if (pageOf() !== 'play') {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => go(pageOf()));
  }
})();
