// Homepage opening: Sri Lanka drawn in dots, with ripples spreading from the Colombo office.
(() => {
  const map = {"cols":88,"rows":["iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii.....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiii.....ii....................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiii............................................................","iiiiiiiiiiiiiiiiiiiiiiiiiii............................................................","iiiiiiiiiiiiiiiiiiiiiiiiiiii............................................................","iiiiiiiiiiiiiiiiiiiiiiiiiii............................................................","iiiiiiiiiiiiiiiiiiiiiiiiiii.............................................................","iiiiiiiiiiiiiiiiiiiiiiiiii.............................................................","iiiiiiiiiiiiiiiiiiiiiiiiii...........L.LL...............................................","iiiiiiiiiiiiiiiiiiiiiiii...........LLLL.L..............................................","iiiiiiiiiiiiiiiiiiiiiiii...........L.LLLLL..............................................","iiiiiiiiiiiiiiiiiiiiiii............LL...LL.............................................","iiiiiiiiiiiiiiiiiiiiiii...................LL............................................","iiiiiiiiiiiiiiiiiiiiiii................LL.L.L..........................................","iiiiiiiiiiiiiiiiiiiiiii................LLLLLLL..........................................","iiiiiiiiiiiiiiiiiiiiiiii..............LLLLLLLLL........................................","iiiiiiiiiiiiiiiiiiiiiiiii...i..........LLLLLLLL.........................................","iiiiiiiiiiiiiiiiiiiii..................LLLLLLLLL.......................................","iiiiiiiiiiiiiiiiiiii...................LLLLLLLLLL.......................................","iiiiiiiiiiiiiiii......................LLLLLLLLLLL......................................","iiiiiiiiiiiiiii....................L..LLLLLLLLLLLL......................................","iiiiiiiiiiiiii.......................LLLLLLLLLLLL......................................","iiiiiiiiiiiiii......................LLLLLLLLLLLLLLL.....................................","iiiiiiiiiiiii.......................LLLLLLLLLLLLLLL....................................","iiiiiiiiiiiii........................LLLLLLLLLLLLLLLL...................................","iiiiiiiiiiiii.......................LLLLLLLLLLLLLLLL...................................","iiiiiiiiiiiii........................LLLLLLLLLLLLLLLLL..................................","iiiiiiiiiiii........................LLLLLLLLLLLLLLLLL..................................","iiiiiiiiiiiii.......................LLLLLLLLLLLLLLLL.L..................................","iiiiiiiiiiii.......................LLLLLLLLLLLLLLLLLLLL................................","iiiiiiiiiiii.......................LLLLLLLLLLLLLLLLLLLL.................................","iiiiiiiiii.........................LLLLLLLLLLLLLLLLLLLL................................","iiiiiiiii..........................LLLLLLLLLLLLLLLLLLLLL................................","iiiiiiii.........................L.LLLLLLLLLLLLLLLLLLLLL...............................","..iiii.............................LLLLLLLLLLLLLLLLLLLLLL...............................",".................................LLLLLLLLLLLLLLLLLLLLLLLL..............................","...................................LLLLLLLLLLLLLLLLLLLLLLL..............................","..................................LLLLLLLLLLLLLLLLLLLLLLLL.............................","..................................LLLLLLLLLLLLLLLLLLLLLLLL..............................","..................................LLLLLLLLLLLLLLLLLLLLLLLLL............................","...................................LLLLLLLLLLLLLLLLLLLLLLLLL............................","..................................LLLLLLLLLLLLLLLLLLLLLLLLL............................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLL...........................","..................................LLLLLLLLLLLLLLLLLLLLLLLLLL...........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLL...........................","..................................LLLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL.........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL.........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL.........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLLL.........................","....................................LLLLLLLLLLLLLLLLLLLLLLLLLL..........................","...................................LLLLLLLLLLLLLLLLLLLLLLLLLL..........................","....................................LLLLLLLLLLLLLLLLLLLLLLLLL...........................","....................................LLLLLLLLLLLLLLLLLLLLLLLLL..........................",".....................................LLLLLLLLLLLLLLLLLLLLLLLL...........................",".....................................LLLLLLLLLLLLLLLLLLLLLLL...........................",".....................................LLLLLLLLLLLLLLLLLLLLLL.............................",".....................................LLLLLLLLLLLLLLLLLLLLL.............................","......................................LLLLLLLLLLLLLLLLLLL...............................",".....................................LLLLLLLLLLLLLLLLLL................................","......................................LLLLLLLLLLLLLLLL..................................","......................................LLLLLLLLLLLLLL...................................","........................................LLLLLLLLL.......................................",".........................................LLLLLL........................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................",".......................................................................................","........................................................................................"],"office":[35.37,56.75]};
  const canvas = document.querySelector('.island');
  if (!canvas) return;
  const hero = canvas.parentElement, pin = hero.querySelector('.pin'), ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const ROW = 0.866, TOP = 12, ROWS = 60, MID = 48; // the island sits in rows 12 to 72, centred on column 48
  let dots = [], w = 0, h = 0, s = 0, start = 0, frame = 0, visible = true;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0 };

  function layout() {
    const box = hero.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), narrow = box.width < 860;
    w = box.width; h = box.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const room = narrow ? 430 : h * 0.94, base = narrow ? h - 446 : h * 0.03;
    s = room / (ROWS * ROW);
    const ox = w * (narrow ? 0.66 : 0.74) - MID * s, oy = base - TOP * s * ROW;
    const at = (c, r) => [ox + c * s, oy + r * s * ROW];
    const [px, py] = at(map.office[0], map.office[1]);
    pin.style.transform = `translate(${px}px, ${py}px)`;
    dots = [];
    for (let r = Math.floor(-oy / (s * ROW)); r * s * ROW + oy < h + s; r++) {
      for (let c = Math.floor(-ox / s) - 1; c * s + ox < w + s; c++) {
        const kind = (map.rows[r] || '')[c] || '.';
        const [x, y] = at(c + (Math.abs(r % 2) ? 0.5 : 0), r);
        if (narrow && kind !== 'L' && y < base - s) continue; // keep the sea clear of the text on phones
        dots.push({ x, y, land: kind === 'L', d: Math.hypot(x - px, y - py) / s });
      }
    }
  }

  function draw(now) {
    const t = still.matches ? 1e6 : (now - start) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.16; mouse.y += (mouse.ty - mouse.y) * 0.16; mouse.on += (mouse.want - mouse.on) * 0.1;
    ctx.clearRect(0, 0, w, h);
    const grown = t * 46, ring = still.matches ? -99 : ((t - 1.6) % 5.2) * 13, reach = 9 * s;
    for (const land of [false, true]) {
      ctx.beginPath();
      for (const p of dots) {
        if (p.land !== land) continue;
        const age = Math.min(1, Math.max(0, (grown - p.d) / 14));
        if (!age) continue;
        const g = (p.d - ring) / 2.2, wave = t > 1.6 ? Math.exp(-g * g) * Math.max(0, 1 - p.d / 62) : 0;
        let near = 0;
        if (mouse.on > 0.01) { const m = Math.hypot(p.x - mouse.x, p.y - mouse.y) / reach; if (m < 1) near = (1 - m) * (1 - m) * mouse.on; }
        const r = s * (land ? 0.31 + wave * 0.17 + near * 0.18 : 0.07 + wave * 0.12 + near * 0.14) * (1 - Math.pow(1 - age, 3));
        ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, 6.2832);
      }
      ctx.fillStyle = land ? '#fff' : 'rgba(255,255,255,.3)';
      ctx.fill();
    }
  }
  function loop(now) { draw(now); frame = visible && !document.hidden && !still.matches ? requestAnimationFrame(loop) : 0; }
  function wake() { if (!frame) frame = requestAnimationFrame(loop); }

  layout(); start = performance.now(); hero.classList.add('live'); wake();
  new ResizeObserver(() => { layout(); draw(performance.now()); wake(); }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(hero);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  hero.addEventListener('pointermove', (e) => {
    if (!fine.matches) return;
    const b = hero.getBoundingClientRect(); mouse.tx = e.clientX - b.left; mouse.ty = e.clientY - b.top;
    if (!mouse.want && mouse.on < 0.05) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.want = 1;
  });
  hero.addEventListener('pointerleave', () => { mouse.want = 0; });
})();
