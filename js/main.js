(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  $('#year').textContent = new Date().getFullYear();

  /* ---------- walking in through the factory door ---------- */
  const gate = $('#gate'), stage = $('#stage'), scene = $('#scene'), hero = $('#hero'),
        door = $('#doorway'), shutter = $('#shutter'), fade = $('#fade'), hint = $('#hint');
  let zoom = null;
  function measure() {
    scene.style.transform = 'none';
    const d = door.getBoundingClientRect(), s = scene.getBoundingClientRect(), st = stage.getBoundingClientRect();
    const cx = d.left + d.width / 2, cy = d.top + d.height / 2;
    zoom = {
      origin: `${cx - s.left}px ${cy - s.top}px`,
      dx: st.left + st.width / 2 - cx,
      dy: st.top + st.height / 2 - cy,
      s: Math.max(st.width / d.width, st.height / d.height) * 1.1
    };
    scene.style.transformOrigin = zoom.origin;
  }
  function walk() {
    if (still) return;
    const len = gate.offsetHeight - stage.offsetHeight;
    const p = clamp(-gate.getBoundingClientRect().top / len);
    const open = clamp((p - .08) / .37);
    const go = clamp((p - .32) / .6);
    const e = go * go;
    shutter.setAttribute('transform', `translate(0 ${-170 * open})`);
    scene.style.transform = `translate(${zoom.dx * go}px, ${zoom.dy * go}px) scale(${1 + (zoom.s - 1) * e})`;
    const h = 1 - clamp((p - .25) / .25);
    hero.style.opacity = h;
    hero.style.transform = `translateY(${-(1 - h) * 40}px)`;
    hero.style.visibility = h ? 'visible' : 'hidden';
    hint.style.opacity = 1 - clamp(p / .1);
    fade.style.opacity = clamp((p - .82) / .16);
  }
  // "Start the tour" walks through the door instead of jumping past it
  $('#startTour').addEventListener('click', ev => {
    if (still) return;
    ev.preventDefault();
    const end = gate.offsetTop + gate.offsetHeight - stage.offsetHeight;
    const from = scrollY, t0 = performance.now(), dur = 2200;
    const root = document.documentElement;
    root.style.scrollBehavior = 'auto';
    let stop = false;
    const cancel = () => { stop = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(n => addEventListener(n, cancel, { once: true, passive: true }));
    requestAnimationFrame(function step(t) {
      const k = clamp((t - t0) / dur);
      if (stop) { root.style.scrollBehavior = ''; return; }
      scrollTo(0, from + (end - from) * (k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
      if (k < 1) return requestAnimationFrame(step);
      root.style.scrollBehavior = '';
      $('#reception').scrollIntoView({ behavior: 'smooth' });
    });
  });

  /* ---------- factory map ---------- */
  const stations = $$('[data-station]'), links = $$('#mapList a'), bar = $('#progressBar'),
        now = $('#mapNow'), nav = $('.map nav'), toggle = $('#mapToggle');
  function locate() {
    let cur = 0;
    stations.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * .4) cur = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = stations.length - 1;
    links.forEach((a, i) => {
      if (i === cur) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.classList.toggle('done', i < cur);
    });
    now.textContent = links[cur].textContent.replace(/^\d/, '');
    bar.style.transform = `scaleX(${clamp(scrollY / (document.documentElement.scrollHeight - innerHeight))})`;
  }
  const setMenu = open => { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', e => { if (!toggle.contains(e.target)) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; walk(); locate(); });
  }, { passive: true });
  let lastW = 0;
  function layout() { if (!still) measure(); walk(); locate(); drawChart(); lastW = innerWidth; }
  addEventListener('resize', () => { if (innerWidth !== lastW) layout(); else { if (!still) measure(); walk(); } });

  /* ---------- reveal, videos, truck ---------- */
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add(e.target.classList.contains('yard') ? 'go' : 'in'); seen.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  $$('.reveal, .yard').forEach(el => seen.observe(el));

  const play = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.dataset.paused) v.play().catch(() => { v.controls = true; }); }
    else v.pause();
  }), { threshold: .35 });
  $$('video.auto').forEach(v => {
    if (still) { v.controls = true; return; }
    play.observe(v);
    v.addEventListener('click', () => {
      if (v.paused) { delete v.dataset.paused; v.play(); } else { v.dataset.paused = 1; v.pause(); }
    });
  });

  /* ---------- picture viewer ---------- */
  const box = $('#lightbox'), boxImg = $('#boxImg');
  $$('button.zoom').forEach(b => b.addEventListener('click', () => {
    boxImg.src = b.dataset.full;
    boxImg.alt = $('img', b).alt;
    boxImg.classList.remove('big');
    box.showModal();
  }));
  boxImg.addEventListener('click', () => boxImg.classList.toggle('big'));
  $('#closeBox').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });

  /* ---------- thesis: temperature ---------- */
  const temp = $('#temp'), needle = $('#needle'), chartEl = $('#thermoChart');
  const pct = t => (t - 170) / 200;
  $$('.bar', chartEl).forEach(b => {
    b.style.left = pct(+b.dataset.from) * 100 + '%';
    b.style.width = (pct(+b.dataset.to) - pct(+b.dataset.from)) * 100 + '%';
  });
  function heat() {
    const t = +temp.value;
    needle.style.left = `calc(var(--label) + (100% - var(--label)) * ${pct(t)})`;
    $('#tempOut').textContent = t + ' °C';
    $('#tempText').textContent =
      t < 180 ? 'Jute is stable, but nylon is still solid.' :
      t < 220 ? "Nylon is still solid, and jute's hemicellulose and pectin are starting to break down." :
      t < 235 ? 'Nylon has melted (about 220 °C) but is not yet at its planned flow temperature.' :
      t <= 240 ? 'The planned extrusion window: nylon flows, and jute damage is kept low.' :
      t < 262 ? 'Jute loses strength quickly when held this hot. Risky.' :
      'Jute is decomposing: it starts losing mass at about 262 °C in thermal analysis.';
  }
  temp.addEventListener('input', heat);
  heat();

  /* ---------- drone: stress plots ---------- */
  $$('[data-fea]').forEach(b => b.addEventListener('click', () => {
    $$('[data-fea]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const src = `assets/img/fea-${b.dataset.fea}.jpg`;
    $('#feaImg').src = src;
    $('#feaImg').alt = `SOLIDWORKS factor of safety plot: ${b.textContent.toLowerCase()}`;
    $('#feaZoom').dataset.full = src;
    $('#feaText').textContent = b.dataset.text;
  }));

  /* ---------- drone: break-even ---------- */
  const FIXED = 1291500, VAR = 22315, FORECAST = [20, 35, 40, 50, 90, 80, 50];
  const price = $('#price'), chart = $('#chart');
  const money = n => Math.round(n).toLocaleString('en-IN');
  function drawChart() {
    const p = +price.value;
    const bep = Math.ceil(FIXED / (p - VAR));
    let sum = 0, year = 0;
    FORECAST.some((u, i) => { sum += u; if (sum >= bep) { year = i + 1; return true; } return false; });
    $('#priceOut').textContent = money(p) + ' BDT';
    $('#bepUnits').textContent = bep;
    $('#bepRev').textContent = (bep * p / 1e5).toFixed(1);
    $('#bepYear').textContent = year ? 'Year ' + year : 'After 7';

    const W = Math.max(280, chart.clientWidth), H = W < 500 ? 250 : 300;
    const m = { l: 40, r: 12, t: 14, b: 40 };
    const maxU = Math.max(400, Math.ceil(bep * 1.25 / 100) * 100);
    const maxY = Math.ceil(Math.max(maxU * p, FIXED + maxU * VAR) / 2e6) * 2e6;
    const x = u => m.l + u / maxU * (W - m.l - m.r);
    const y = v => H - m.b - v / maxY * (H - m.t - m.b);
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = maxY * i / 4;
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e7ee"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v / 1e5}L</text>`;
    }
    for (let i = 0; i <= 4; i++) g += `<text x="${x(maxU * i / 4)}" y="${H - m.b + 18}" text-anchor="${i === 4 ? 'end' : 'middle'}">${maxU * i / 4}</text>`;
    const bx = x(bep), by = y(bep * p), right = bx > W * .6;
    chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue and total cost against units sold. They cross at ${bep} units.">${g}
      <text x="${(W + m.l) / 2}" y="${H - 2}" text-anchor="middle">units sold (amounts in lakh BDT)</text>
      <line x1="${x(0)}" y1="${y(FIXED)}" x2="${x(maxU)}" y2="${y(FIXED + maxU * VAR)}" stroke="#eb6834" stroke-width="2.5"/>
      <line x1="${x(0)}" y1="${y(0)}" x2="${x(maxU)}" y2="${y(maxU * p)}" stroke="#2a78d6" stroke-width="2.5"/>
      <line x1="${bx}" x2="${bx}" y1="${by}" y2="${H - m.b}" stroke="#16233a" stroke-dasharray="4 4"/>
      <circle cx="${bx}" cy="${by}" r="6" fill="#16233a" stroke="#fff" stroke-width="2"/>
      <text class="strong" x="${bx + (right ? -10 : 10)}" y="${by + 22}" text-anchor="${right ? 'end' : 'start'}">Break-even: ${bep}</text>
      <line id="cross" y1="${m.t}" y2="${H - m.b}" stroke="#8592a6" visibility="hidden"/>
      <rect id="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/></svg>`;

    const hit = $('#hit', chart), cross = $('#cross', chart);
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    chart.append(tip);
    const move = e => {
      const r = $('svg', chart).getBoundingClientRect();
      const px = (e.clientX - r.left) * W / r.width;
      const u = Math.round(clamp((px - m.l) / (W - m.l - m.r)) * maxU);
      cross.setAttribute('x1', x(u)); cross.setAttribute('x2', x(u)); cross.setAttribute('visibility', 'visible');
      const rev = u * p, cost = FIXED + u * VAR;
      tip.innerHTML = `<b>${u} units</b><br>Revenue ${money(rev)}<br>Cost ${money(cost)}<br>${rev >= cost ? 'Profit' : 'Loss'} ${money(Math.abs(rev - cost))}`;
      tip.hidden = false;
      const left = x(u) * r.width / W;
      tip.style.left = (left > r.width / 2 ? left - tip.offsetWidth - 10 : left + 10) + 'px';
      tip.style.top = '8px';
    };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); } });

    const rows = [...new Set([0, 50, 100, 150, bep, 200, 250, 300, 350, 400])].sort((a, b) => a - b);
    $('#bepTable tbody').innerHTML = rows.map(u =>
      `<tr${u === bep ? ' style="font-weight:600"' : ''}><td>${u}${u === bep ? ' (break-even)' : ''}</td><td>${money(FIXED + u * VAR)}</td><td>${money(u * p)}</td></tr>`).join('');
  }
  price.addEventListener('input', drawChart);

  /* ---------- workstation: hotspots ---------- */
  const spots = [
    ['Height-adjustable table', 'bench-table', 'Lets each user set the work surface about 50 mm below elbow height, so the shoulders stay relaxed.'],
    ['Movable armrests', 'bench-armrests', 'They move horizontally and at different angles to support both forearms and keep wrists straight.'],
    ['Angled footrest', 'bench-footrest', 'Supports the feet and relieves lower-body pressure, avoiding one locked posture.'],
    ['Pegboard and tool holders', 'bench-pegboard', 'Keeps the bench clear: only what is needed now stays on the table, the rest is within easy reach.'],
    ['Lamp and magnifier', 'bench-high', 'Both adjust, giving a clear view of tiny parts without craning the neck.'],
    ['Adjustable chair', 'bench-room', 'Backrest and armrests for long hours, sized with sitting height, shoulder breadth and seat depth in mind.']
  ];
  $$('[data-spot]').forEach(b => b.addEventListener('click', () => {
    $$('[data-spot]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const [title, img, text] = spots[+b.dataset.spot];
    $('#spotTitle').textContent = title;
    $('#spotImg').src = `assets/img/${img}.jpg`;
    $('#spotImg').alt = title;
    $('#spotText').textContent = text;
  }));

  /* ---------- workstation: elbow height ---------- */
  const elbow = $('#elbow');
  function lift() {
    const h = +elbow.value;
    $('#elbowOut').textContent = h.toFixed(1) + ' cm';
    $('#surfaceOut').textContent = (h - 5).toFixed(1) + ' cm';
    $('#liftHigh').style.opacity = (h - 20.5) / 10;
  }
  elbow.addEventListener('input', lift);
  lift();

  /* ---------- glue gun: before / after ---------- */
  const range = $('#compareRange');
  range.addEventListener('input', () => $('#compare').style.setProperty('--pos', range.value + '%'));

  /* ---------- scrap to rebar ---------- */
  const steps = $$('#stages button');
  let at = 0, timer = null;
  function go(i) {
    at = i;
    steps.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    $('#stageTitle').textContent = steps[i].dataset.t;
    $('#stageDesc').textContent = steps[i].dataset.d;
  }
  let picked = false;
  steps.forEach((b, i) => b.addEventListener('click', () => { picked = true; clearInterval(timer); go(i); }));
  if (!still) new IntersectionObserver(es => {
    clearInterval(timer);
    if (es[0].isIntersecting && !picked) timer = setInterval(() => go((at + 1) % steps.length), 3500);
  }, { threshold: .5 }).observe($('.journey'));

  layout();
  addEventListener('load', layout);
  document.fonts?.ready.then(layout);
})();
