/* =========================================================
   CABALLERO SERVICE — "Arranque en frío"
   Vanilla JS: cargador, hero vivo (canvas + tacómetro), scroll, formulario
   ========================================================= */
const WHATSAPP_NUMBER = "525573710208"; // Única fuente del número. Vacío = se ocultan los CTA de WhatsApp.

(function () {
  'use strict';
  window.__ok = true;

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- WhatsApp ---------- */
  const waLink = msg => 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(msg);
  function initWhatsApp() {
    if (!WHATSAPP_NUMBER) { root.classList.add('wa-off'); return; }
    $$('[data-wa]').forEach(a => {
      a.href = waLink(a.getAttribute('data-wa'));
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }

  /* ---------- Cargador + arranque ---------- */
  let readyAt = null;
  function setReady() {
    if (readyAt !== null) return;
    readyAt = performance.now();
    root.classList.add('ready');
  }
  function finishLoading() {
    root.classList.remove('loading');
    setReady();
    const ld = $('#loader');
    if (ld) ld.remove();
  }
  function initLoader() {
    const ld = $('#loader');
    if (!ld || reduce) { finishLoading(); return; }
    const num = $('#ldNum');
    const ring = $('.ld__ring', ld);
    const t0 = performance.now();
    const DUR = 1500;
    (function step(now) {
      const t = clamp((now - t0) / DUR);
      const v = Math.round(easeOutCubic(t) * 100);
      if (num) num.textContent = String(v).padStart(3, '0');
      if (ring) ring.style.setProperty('--ld', v);
      if (t < 1) requestAnimationFrame(step);
    })(t0);
    setTimeout(() => { if (num) num.textContent = '100'; if (ring) ring.style.setProperty('--ld', 100); }, DUR + 20);
    setTimeout(() => ld.classList.add('is-up'), DUR + 150);
    setTimeout(setReady, DUR + 400);
    setTimeout(finishLoading, 2350);
    setTimeout(finishLoading, 2400); // respaldo
  }

  /* ---------- Menú móvil ---------- */
  function initMenu() {
    const btn = $('#burger'), menu = $('#menu');
    if (!btn || !menu) return;
    const set = open => {
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      document.body.style.overflow = open ? 'hidden' : '';
    };
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    window.addEventListener('resize', () => { if (innerWidth >= 1024) set(false); });
  }

  /* ---------- Retícula hexagonal (canvas) ---------- */
  const heroState = { visible: true, mouse: { x: -999, y: -999 } };
  let drawHex = () => {};
  function initHex() {
    const cv = $('#hex'), hero = $('#inicio');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, R = 28;
    let vx = [], vy = [], nb = [], edges = [], hexes = [], inten = null, grid = null, sparks = [], rings = [];
    const SQ3 = Math.sqrt(3);

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.offsetWidth; H = cv.offsetHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      R = W < 640 ? 22 : 28;
      const map = new Map(); vx = []; vy = []; nb = []; edges = []; hexes = [];
      const eset = new Set();
      const vid = (x, y) => {
        const k = Math.round(x) + ',' + Math.round(y);
        let i = map.get(k);
        if (i === undefined) { i = vx.length; map.set(k, i); vx.push(x); vy.push(y); nb.push([]); }
        return i;
      };
      const cols = Math.ceil(W / (1.5 * R)) + 2, rows = Math.ceil(H / (SQ3 * R)) + 2;
      for (let c = -1; c < cols; c++) {
        for (let r = -1; r < rows; r++) {
          const cx = c * 1.5 * R, cy = r * SQ3 * R + (c & 1 ? SQ3 * R / 2 : 0);
          const ids = [];
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 3 * k;
            ids.push(vid(cx + R * Math.cos(a), cy + R * Math.sin(a)));
          }
          hexes.push({ x: cx, y: cy, ids });
          for (let k = 0; k < 6; k++) {
            const a = ids[k], b = ids[(k + 1) % 6];
            const key = a < b ? a + '-' + b : b + '-' + a;
            if (!eset.has(key)) {
              eset.add(key); edges.push([a, b]);
              nb[a].push(b); nb[b].push(a);
            }
          }
        }
      }
      inten = new Float32Array(hexes.length);
      // Retícula estática en un lienzo aparte
      grid = document.createElement('canvas');
      grid.width = cv.width; grid.height = cv.height;
      const g = grid.getContext('2d');
      g.scale(dpr, dpr);
      g.strokeStyle = 'rgba(255,255,255,0.055)'; g.lineWidth = 1;
      g.beginPath();
      edges.forEach(([a, b]) => { g.moveTo(vx[a], vy[a]); g.lineTo(vx[b], vy[b]); });
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < vx.length; i++) { g.beginPath(); g.arc(vx[i], vy[i], 1.2, 0, 6.2832); g.fill(); }
      // Chispas
      const N = W < 640 ? 9 : 14;
      sparks = [];
      for (let i = 0; i < N; i++) sparks.push(newSpark());
      rings = [];
      if (reduce) { frameOnce(); }
    }
    function visibleVertex() {
      for (let k = 0; k < 20; k++) {
        const i = (Math.random() * vx.length) | 0;
        if (vx[i] > 0 && vx[i] < W && vy[i] > 0 && vy[i] < H && nb[i].length) return i;
      }
      return 0;
    }
    function newSpark() {
      const a = visibleVertex(), b = nb[a][(Math.random() * nb[a].length) | 0];
      return { a, b, prev: a, t: Math.random(), speed: 110 + Math.random() * 120, trail: [] };
    }
    function frameOnce() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (grid) ctx.drawImage(grid, 0, 0, W, H);
    }

    let last = performance.now();
    drawHex = function (now) {
      if (!grid) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(grid, 0, 0, W, H);

      // Puntero (coordenadas relativas al canvas)
      const rect = cv.getBoundingClientRect();
      const mx = heroState.mouse.x - rect.left, my = heroState.mouse.y - rect.top;
      const RAD = 170;
      // Ola de luz en táctiles
      const wave = fine ? -1e9 : (((now / 6000) % 1.6) * (W + H) * 1.2) - 100;

      for (let i = 0; i < hexes.length; i++) {
        const h = hexes[i];
        let v = inten[i] * 0.94;
        const dx = h.x - mx, dy = h.y - my, d = Math.sqrt(dx * dx + dy * dy);
        if (d < RAD) v = Math.max(v, 1 - d / RAD);
        if (!fine) { const dw = Math.abs(h.x + h.y - wave); if (dw < 130) v = Math.max(v, (1 - dw / 130) * .8); }
        inten[i] = v;
        if (v > 0.03) {
          ctx.fillStyle = 'rgba(228,64,47,' + (0.12 * v).toFixed(3) + ')';
          ctx.beginPath();
          for (let k = 0; k < 6; k++) { const id = h.ids[k]; k ? ctx.lineTo(vx[id], vy[id]) : ctx.moveTo(vx[id], vy[id]); }
          ctx.closePath(); ctx.fill();
        }
      }
      if (fine && mx > -RAD && mx < W + RAD && my > -RAD && my < H + RAD) {
        ctx.lineWidth = 1.2;
        for (let i = 0; i < edges.length; i++) {
          const a = edges[i][0], b = edges[i][1];
          const ex = (vx[a] + vx[b]) / 2 - mx, ey = (vy[a] + vy[b]) / 2 - my;
          const d = Math.sqrt(ex * ex + ey * ey);
          if (d < RAD) {
            ctx.strokeStyle = 'rgba(255,106,61,' + (0.55 * (1 - d / RAD)).toFixed(3) + ')';
            ctx.beginPath(); ctx.moveTo(vx[a], vy[a]); ctx.lineTo(vx[b], vy[b]); ctx.stroke();
          }
        }
      }

      // Chispas
      for (let s = 0; s < sparks.length; s++) {
        const sp = sparks[s];
        const ax = vx[sp.a], ay = vy[sp.a], bx = vx[sp.b], by = vy[sp.b];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        sp.t += sp.speed * dt / len;
        while (sp.t >= 1) {
          sp.t -= 1;
          rings.push({ x: vx[sp.b], y: vy[sp.b], r: 2, a: .8 });
          const options = nb[sp.b].filter(n => n !== sp.a);
          const next = options.length ? options[(Math.random() * options.length) | 0] : sp.a;
          sp.prev = sp.a; sp.a = sp.b; sp.b = next;
          // Si salió de la pantalla, reaparece en otro sitio
          if (vx[sp.a] < -40 || vx[sp.a] > W + 40 || vy[sp.a] < -40 || vy[sp.a] > H + 40) {
            const n = newSpark(); sp.a = n.a; sp.b = n.b; sp.t = 0; sp.trail.length = 0;
          }
        }
        const x = lerp(vx[sp.a], vx[sp.b], sp.t), y = lerp(vy[sp.a], vy[sp.b], sp.t);
        sp.trail.push(x, y);
        if (sp.trail.length > 28) sp.trail.splice(0, 2);
        const tl = sp.trail, n = tl.length / 2;
        ctx.lineCap = 'round';
        for (let k = 1; k < n; k++) {
          const al = k / n;
          ctx.strokeStyle = 'rgba(255,106,61,' + (al * .85).toFixed(3) + ')';
          ctx.lineWidth = 0.8 + al * 1.8;
          ctx.beginPath(); ctx.moveTo(tl[(k - 1) * 2], tl[(k - 1) * 2 + 1]); ctx.lineTo(tl[k * 2], tl[k * 2 + 1]); ctx.stroke();
        }
        const gr = ctx.createRadialGradient(x, y, 0, x, y, 9);
        gr.addColorStop(0, 'rgba(255,200,170,.95)'); gr.addColorStop(.35, 'rgba(255,106,61,.6)'); gr.addColorStop(1, 'rgba(228,64,47,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.2832); ctx.fill();
      }
      // Destellos
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.r += 40 * dt; r.a -= 1.6 * dt;
        if (r.a <= 0) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = 'rgba(255,106,61,' + r.a.toFixed(3) + ')'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.2832); ctx.stroke();
      }
    };

    build();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 200); });
    if (hero) {
      hero.addEventListener('pointermove', e => { heroState.mouse.x = e.clientX; heroState.mouse.y = e.clientY; });
      hero.addEventListener('pointerleave', () => { heroState.mouse.x = -999; heroState.mouse.y = -999; });
    }
    if (reduce) drawHex = () => {};
  }

  /* ---------- Tacómetro ---------- */
  const tach = { x: 0, v: 0, target: 1, tilt: { rx: 0, ry: 0 }, nextRev: 0, revUntil: 0, lastDigi: 0, noiseT: 0 };
  let updateTach = () => {};
  function initTach() {
    const ticks = $('#ticks'), needle = $('#needle'), digi = $('#rpmTxt'), box = $('#tach'), stage = $('#tachStage');
    if (!ticks || !needle) return;
    const NS = 'http://www.w3.org/2000/svg';
    const ang = v => -225 + v * (270 / 8);
    const polar = (v, r) => { const a = ang(v) * Math.PI / 180; return [300 + r * Math.cos(a), 300 + r * Math.sin(a)]; };
    const mk = (n, at) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); ticks.appendChild(e); return e; };
    for (let i = 0; i <= 8; i++) {
      const [x1, y1] = polar(i, 250), [x2, y2] = polar(i, 222);
      const redz = i >= 6.5;
      mk('line', { x1, y1, x2, y2, stroke: redz ? '#E4402F' : 'rgba(255,255,255,.85)', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
      const [tx, ty] = polar(i, 196);
      const t = mk('text', { x: tx, y: ty + 7, 'text-anchor': 'middle', fill: redz ? '#FF6A3D' : '#C9D1DB', 'font-family': 'JetBrains Mono, monospace', 'font-size': 22 });
      t.textContent = String(i);
      if (i < 8) {
        for (let k = 1; k <= 4; k++) {
          const v = i + k / 5, [a1, b1] = polar(v, 250), [a2, b2] = polar(v, 238);
          mk('line', { x1: a1, y1: b1, x2: a2, y2: b2, stroke: v >= 6.5 ? 'rgba(228,64,47,.9)' : 'rgba(255,255,255,.4)', 'stroke-width': 1.5 });
        }
      }
    }
    const setNeedle = v => needle.setAttribute('transform', 'translate(300 300) rotate(' + ang(v).toFixed(2) + ')');
    tach.v = 0; tach.x = 0; setNeedle(0);
    if (digi) digi.textContent = '0.0';
    if (reduce) { setNeedle(.9); if (digi) digi.textContent = '0.9'; updateTach = () => {}; return; }

    // Inclinación 3D
    let tx = 0, ty = 0, autoPhase = 0;
    const stageEl = stage;
    window.addEventListener('pointermove', e => {
      if (!fine) return;
      tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2;
    }, { passive: true });
    let orient = false;
    if (!fine && 'DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
      window.addEventListener('deviceorientation', e => {
        if (e.gamma == null) return; orient = true;
        tx = clamp(e.gamma / 30, -1, 1); ty = clamp((e.beta - 45) / 30, -1, 1);
      }, { passive: true });
    }
    let spring = 0, sv = 0, burstUntil = 0, nextRev = 0, introStart = null, introDone = false;
    const rand = (a, b) => a + Math.random() * (b - a);

    updateTach = function (now, dt) {
      // Entrada: 0 → 7.4 en 1.4 s, ralentí después
      let v;
      if (readyAt === null) { v = 0; }
      else {
        if (introStart === null) introStart = readyAt;
        const el = (now - introStart) / 1000;
        if (el < 1.4) { v = 7.4 * easeOutExpo(el / 1.4); spring = v; sv = 0; }
        else {
          if (!introDone) { introDone = true; nextRev = now + 5500; spring = 7.4; sv = 0; }
          // Objetivo: ralentí con ruido + acelerón periódico + scroll
          tach.noiseT += dt;
          const idle = .95 + Math.sin(tach.noiseT * 7) * .06 + Math.sin(tach.noiseT * 2.3) * .05;
          const sp = clamp(scrollY / (innerHeight || 800));
          let target = idle + 4.1 * Math.sin(Math.PI * sp);
          if (now > nextRev) { burstUntil = now + 420; nextRev = now + rand(6000, 9000); }
          if (now < burstUntil) target = Math.max(target, 4.2);
          const k = now < burstUntil ? 90 : 26, c = now < burstUntil ? 12 : 4.2; // la bajada rebota (subamortiguado)
          const acc = (target - spring) * k - sv * c;
          sv += acc * dt; spring += sv * dt;
          v = clamp(spring, 0, 8);
        }
      }
      tach.v = v; setNeedle(v);
      if (digi && now - tach.lastDigi > 66) { tach.lastDigi = now; digi.textContent = v.toFixed(1); }

      // Tilt (escritorio: puntero; móvil: orientación o vaivén suave)
      if (!fine && !orient) { autoPhase += dt; tx = Math.sin(autoPhase * .6); ty = Math.cos(autoPhase * .45) * .6; }
      tach.tilt.ry = lerp(tach.tilt.ry, tx * 8, .06);
      tach.tilt.rx = lerp(tach.tilt.rx, -ty * 8, .06);
      if (box) box.style.transform = 'rotateX(' + tach.tilt.rx.toFixed(2) + 'deg) rotateY(' + tach.tilt.ry.toFixed(2) + 'deg)' + (readyAt !== null && now - readyAt < 1200 ? ' scale(' + (.85 + .15 * easeOutExpo((now - readyAt) / 1200)).toFixed(3) + ')' : '');
    };
  }

  /* ---------- Revelado (IntersectionObserver + respaldo por geometría) ---------- */
  const revealEls = [];
  function reveal(el) { if (!el.classList.contains('in')) el.classList.add('in'); }
  function revealByGeometry() {
    const vh = innerHeight;
    for (let i = revealEls.length - 1; i >= 0; i--) {
      const el = revealEls[i];
      const r = el.getBoundingClientRect();
      if (r.top < vh * .96 && r.bottom > 0) { reveal(el); revealEls.splice(i, 1); }
    }
  }
  function initReveal() {
    const els = $$('.rv, .rv-clip');
    if (reduce) { els.forEach(reveal); return; }
    els.forEach(e => revealEls.push(e));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); const k = revealEls.indexOf(en.target); if (k > -1) revealEls.splice(k, 1); }
        });
      }, { threshold: .12, rootMargin: '0px 0px -8% 0px' });
      els.forEach(e => io.observe(e));
    }
    setTimeout(revealByGeometry, 2000);
    setTimeout(revealByGeometry, 3500);
  }

  /* ---------- Manifiesto: palabras que se encienden ---------- */
  let words = [];
  function initManifesto() {
    const p = $('#manText'); if (!p) return;
    const wrapWords = (node, key) => {
      Array.from(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach(tok => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) frag.appendChild(document.createTextNode(' '));
            else { const s = document.createElement('span'); s.className = 'w' + (key ? ' key' : ''); s.textContent = tok; frag.appendChild(s); words.push(s); }
          });
          node.replaceChild(frag, ch);
        } else if (ch.nodeType === 1) wrapWords(ch, ch.tagName === 'EM');
      });
    };
    wrapWords(p, false);
    if (reduce) words.forEach(w => w.classList.add('on'));
  }

  /* ---------- Servicios: galería horizontal anclada ---------- */
  const svc = { sec: null, track: null, scroller: null, pinned: false, shift: 0, cards: [], dots: [], count: null, bar: null };
  function initServices() {
    svc.sec = $('#servicios'); svc.track = $('#svcTrack'); svc.scroller = $('#svcScroller');
    if (!svc.sec || !svc.track) return;
    svc.cards = $$('.card', svc.track);
    svc.count = $('#svcCount'); svc.bar = $('#svcBar');
    const dotsBox = $('#svcDots');
    if (dotsBox) { svc.cards.forEach(() => { const i = document.createElement('i'); dotsBox.appendChild(i); svc.dots.push(i); }); }
    layoutServices();
    svc.scroller.addEventListener('scroll', () => { dirty = true; }, { passive: true });
    if (fine) {
      svc.cards.forEach(card => {
        card.addEventListener('pointermove', e => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
          card.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          if (innerWidth >= 1024 && !reduce) { card.style.setProperty('--ry', ((px - .5) * 12).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((.5 - py) * 12).toFixed(2) + 'deg'); }
        });
        card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
      });
    }
  }
  function layoutServices() {
    if (!svc.sec) return;
    const want = innerWidth >= 1024 && !reduce;
    if (want) {
      svc.sec.classList.add('is-pinned'); svc.pinned = true;
      svc.track.style.transform = '';
      svc.shift = Math.max(0, svc.track.scrollWidth - innerWidth);
      svc.sec.style.setProperty('--svc-h', (innerHeight + svc.shift) + 'px');
    } else {
      svc.sec.classList.remove('is-pinned'); svc.pinned = false;
      svc.sec.style.removeProperty('--svc-h');
      svc.track.style.transform = '';
      svc.cards.forEach(c => { c.style.removeProperty('--sc'); c.style.opacity = ''; });
    }
  }
  function updateServices() {
    if (!svc.sec) return;
    let centerIdx = 0;
    if (svc.pinned) {
      const r = svc.sec.getBoundingClientRect();
      const total = r.height - innerHeight;
      const p = total > 0 ? clamp(-r.top / total) : 0;
      svc.track.style.transform = 'translate3d(' + (-p * svc.shift).toFixed(1) + 'px,0,0)';
      const mid = innerWidth / 2; let best = 1e9;
      svc.cards.forEach((c, i) => {
        const cr = c.getBoundingClientRect(), cx = cr.left + cr.width / 2, d = Math.abs(cx - mid);
        const k = clamp(1 - d / (innerWidth * .45));
        c.style.setProperty('--sc', (0.94 + .06 * k).toFixed(3));
        c.style.opacity = (0.55 + .45 * k).toFixed(2);
        if (d < best) { best = d; centerIdx = i; }
      });
      svc.sec.style.setProperty('--sp', p.toFixed(3));
      if (svc.bar) svc.bar.parentElement.style.setProperty('--sp', p.toFixed(3));
    } else {
      const sr = svc.scroller.getBoundingClientRect(), mid = sr.left + sr.width / 2; let best = 1e9;
      svc.cards.forEach((c, i) => { const cr = c.getBoundingClientRect(), d = Math.abs(cr.left + cr.width / 2 - mid); if (d < best) { best = d; centerIdx = i; } });
    }
    svc.cards.forEach((c, i) => c.classList.toggle('is-center', i === centerIdx));
    svc.dots.forEach((d, i) => d.classList.toggle('on', i === centerIdx));
    if (svc.count) svc.count.textContent = String(centerIdx + 1).padStart(2, '0') + ' / ' + String(svc.cards.length).padStart(2, '0');
  }

  /* ---------- Restauración: foto que se abre + secuencia anclada ---------- */
  const resto = { sec: null, frame: null, slides: [], imgs: [], pinned: false, num: null, rail: [], title: null, ui: null };
  function initResto() {
    resto.sec = $('#restauracion'); if (!resto.sec) return;
    resto.frame = $('#restoFrame');
    resto.slides = $$('.slide', resto.sec);
    resto.imgs = resto.slides.map(s => $('img', s));
    resto.num = $('#restoNum');
    resto.rail = $$('#restoRail li');
    resto.title = $('.resto__title', resto.sec);
    resto.ui = $('.resto__ui', resto.sec);
    layoutResto();
  }
  function layoutResto() {
    if (!resto.sec) return;
    const want = !reduce;
    if (want) {
      resto.sec.classList.add('is-pinned'); resto.pinned = true;
      // Cargar ya las fotos de la secuencia (en modo anclado se ven apiladas)
      resto.imgs.forEach(i => { if (i) i.loading = 'eager'; });
    } else {
      resto.sec.classList.remove('is-pinned'); resto.pinned = false;
      if (resto.frame) resto.frame.style.clipPath = '';
      resto.slides.forEach(s => { s.style.clipPath = ''; s.style.zIndex = ''; });
      resto.imgs.forEach(i => { if (i) i.style.transform = ''; });
    }
  }
  function updateResto() {
    if (!resto.sec || !resto.pinned) return;
    const r = resto.sec.getBoundingClientRect();
    const total = r.height - innerHeight;
    const p = total > 0 ? clamp(-r.top / total) : 0;
    const A = .22;
    const tA = clamp(p / A), e = easeInOut(tA);
    const inset = 18 * (1 - e), insetX = 8 * (1 - e), rad = 28 * (1 - e);
    resto.frame.style.clipPath = e >= 1 ? 'none' : 'inset(' + inset.toFixed(2) + '% ' + insetX.toFixed(2) + '% ' + inset.toFixed(2) + '% ' + insetX.toFixed(2) + '% round ' + rad.toFixed(1) + 'px)';
    resto.sec.dataset.phase = p < A ? 'a' : 'b';
    const B = (p - A) / (1 - A);
    const n = resto.slides.length;
    const seg = 1 / n;
    let active = 0;
    resto.slides.forEach((s, i) => {
      s.style.zIndex = String(i + 1);
      let local = 0;
      if (i === 0) {
        s.style.clipPath = 'none';
        local = clamp(B / seg);
      } else {
        const start = i * seg;
        const rv = clamp((B - start + .035) / .06);
        s.style.clipPath = rv >= 1 ? 'none' : 'inset(0 0 0 ' + ((1 - easeInOut(rv)) * 100).toFixed(2) + '%)';
        local = clamp((B - start) / seg);
        if (B >= start) active = i;
      }
      const img = resto.imgs[i];
      if (img) {
        const sc = i === 0 && p < A ? lerp(1.25, 1.04, e) : lerp(1.08, 1, easeOutCubic(local));
        img.style.transform = 'scale(' + sc.toFixed(4) + ')';
      }
    });
    resto.slides.forEach((s, i) => s.classList.toggle('is-on', i === active && p >= A));
    if (resto.num) resto.num.textContent = String(active + 1).padStart(2, '0');
    resto.rail.forEach((li, i) => li.classList.toggle('on', i <= active));
    // Titular: aparece al final de la fase A y se va al empezar la B
    const tOp = clamp((tA - .55) / .35) * (1 - clamp((p - A) / .05));
    resto.sec.style.setProperty('--t-op', tOp.toFixed(3));
    resto.sec.style.setProperty('--t-y', ((1 - tOp) * 30).toFixed(1) + 'px');
    resto.sec.style.setProperty('--ui-op', clamp((p - A) / .04).toFixed(3));
  }

  /* ---------- Proceso: el camino ---------- */
  let roadSteps = [];
  function updateRoad() {
    const road = $('#road'); if (!road) return;
    const r = road.getBoundingClientRect(), vh = innerHeight;
    const p = reduce ? 1 : clamp((vh * .75 - r.top) / r.height);
    road.style.setProperty('--p', p.toFixed(4));
    if (!roadSteps.length) roadSteps = $$('.step', road);
    const horizontal = innerWidth >= 1024;
    roadSteps.forEach(st => {
      const node = $('.step__node', st); const nr = node.getBoundingClientRect();
      const pos = horizontal ? (nr.left + nr.width / 2 - r.left) / r.width : (nr.top + nr.height / 2 - r.top) / r.height;
      st.classList.toggle('lit', p >= pos - .005 && p > 0);
    });
  }

  /* ---------- Marcas: fila activa ---------- */
  function initBrands() {
    const items = $$('#brands li'); if (!items.length) return;
    let idx = 0, hold = false, timer = null;
    const set = i => { idx = i; items.forEach((li, k) => li.classList.toggle('on', k === i)); };
    set(0);
    items.forEach((li, i) => {
      li.addEventListener('mouseenter', () => { hold = true; set(i); });
      li.addEventListener('mouseleave', () => { hold = false; });
      li.addEventListener('focusin', () => { hold = true; set(i); });
      li.addEventListener('focusout', () => { hold = false; });
      li.addEventListener('click', () => { hold = true; set(i); setTimeout(() => { hold = false; }, 4000); });
    });
    if (reduce) return;
    timer = setInterval(() => { if (!hold && !document.hidden) set((idx + 1) % items.length); }, 1400);
  }

  /* ---------- Bento: spotlight + insignia en vivo ---------- */
  function initBento() {
    if (fine) {
      $$('.spot').forEach(c => c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }));
    }
    const badge = $('#liveBadge'); if (!badge) return;
    const txt = $('span', badge);
    const upd = () => {
      let parts;
      try {
        parts = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', weekday: 'short', hour: 'numeric', hour12: false, minute: 'numeric' }).formatToParts(new Date());
      } catch (e) { return; }
      const get = t => (parts.find(p => p.type === t) || {}).value || '';
      const wd = get('weekday').toLowerCase().replace('.', '');
      const h = parseInt(get('hour'), 10) % 24;
      const weekdayOpen = ['lun', 'mar', 'mié', 'mie', 'jue', 'vie'].some(d => wd.startsWith(d));
      const open = weekdayOpen && h >= 9 && h < 18;
      badge.classList.toggle('off', !open);
      txt.textContent = open ? 'ABIERTO AHORA' : 'CERRADO · ABRE LUNES 9:00';
      if (!open && weekdayOpen && h < 9) txt.textContent = 'CERRADO · ABRE HOY 9:00';
      if (!open && weekdayOpen && h >= 18 && wd.startsWith('vie') === false) txt.textContent = 'CERRADO · ABRE MAÑANA 9:00';
    };
    upd(); setInterval(upd, 30000);
  }

  /* ---------- Cinta: velocidad y skew por scroll ---------- */
  const mq = { anims: [], skews: [], vel: 0, lastY: 0 };
  function initMarquee() {
    mq.skews = [$('#mqSkewA'), $('#mqSkewB')].filter(Boolean);
    if (reduce) return;
    $$('.mq__track').forEach(t => { try { const a = t.getAnimations()[0]; if (a) mq.anims.push(a); } catch (e) { /* sin WAAPI */ } });
    mq.lastY = scrollY;
  }
  function updateMarquee() {
    if (reduce) return;
    const y = scrollY, dy = y - mq.lastY; mq.lastY = y;
    mq.vel = lerp(mq.vel, clamp(dy, -60, 60), .12);
    const rate = 1 + Math.min(Math.abs(mq.vel) * .25, 6);
    mq.anims.forEach(a => { try { a.playbackRate = rate; } catch (e) { /* noop */ } });
    const sk = clamp(mq.vel * -.25, -8, 8);
    mq.skews.forEach(s => s.style.setProperty('--skew', sk.toFixed(2) + 'deg'));
  }

  /* ---------- Parallax, zoom y palabras gigantes ---------- */
  function updateParallax() {
    const vh = innerHeight;
    $$('[data-par]').forEach(img => {
      const box = img.parentElement, r = box.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const off = (r.top + r.height / 2 - vh / 2) / vh;
      const f = parseFloat(img.getAttribute('data-par')) || 0;
      img.style.setProperty('--py', (off * f * 160).toFixed(1) + 'px');
    });
    const z = $('[data-zoom]');
    if (z) {
      const r = z.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) { const p = clamp((vh - r.top) / (vh + r.height)); z.style.setProperty('--z', (1.12 - .12 * p).toFixed(4)); }
    }
    const pw = $('#pistaWord');
    if (pw) {
      const sec = pw.parentElement, r = sec.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) { const p = clamp((vh - r.top) / (vh + r.height)); pw.style.setProperty('--wx', lerp(8, -42, p).toFixed(1) + 'vw'); }
    }
    const bg = $('#bgGear');
    if (bg) bg.style.setProperty('--rot', (scrollY * .06).toFixed(1) + 'deg');
  }

  /* ---------- Encabezado: estado, progreso y sección activa ---------- */
  let navLinks = [], navSecs = [], navInd = null;
  function initNav() {
    navLinks = $$('.nav a'); navInd = $('.nav__ind');
    const map = { servicios: 'servicios', restauracion: 'restauracion', proceso: 'proceso', pista: 'pista', ubicacion: 'ubicacion' };
    navSecs = navLinks.map(a => $(a.getAttribute('href')));
  }
  let activeNav = -1;
  function updateHeader() {
    const hdr = $('#hdr'); if (!hdr) return;
    hdr.classList.toggle('is-solid', scrollY > 40);
    const max = document.documentElement.scrollHeight - innerHeight;
    hdr.style.setProperty('--sp', max > 0 ? clamp(scrollY / max).toFixed(4) : 0);
    if (innerWidth < 1024 || !navSecs.length) return;
    let cur = -1;
    navSecs.forEach((s, i) => { if (!s) return; const r = s.getBoundingClientRect(); if (r.top <= innerHeight * .4 && r.bottom > innerHeight * .4) cur = i; });
    if (cur !== activeNav) {
      activeNav = cur;
      navLinks.forEach((a, i) => a.classList.toggle('is-active', i === cur));
      if (navInd) {
        if (cur < 0) navInd.style.opacity = '0';
        else {
          const a = navLinks[cur], nav = a.parentElement;
          navInd.style.opacity = '1'; navInd.style.width = (a.offsetWidth - 32) + 'px';
          navInd.style.transform = 'translateX(' + (a.offsetLeft + 16) + 'px)';
        }
      }
    }
  }

  /* ---------- Pie ---------- */
  function updateFooter() {
    const f = $('#foot'), big = $('#footBig'); if (!f || !big) return;
    const r = f.getBoundingClientRect(), vh = innerHeight;
    const p = reduce ? 1 : clamp((vh - r.top) / (vh * .9));
    big.style.setProperty('--fp', p.toFixed(3));
  }

  /* ---------- Botones magnéticos ---------- */
  function initMagnetic() {
    if (!fine || reduce) return;
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * .22, y = (e.clientY - (r.top + r.height / 2)) * .3;
        b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- Formulario → WhatsApp ---------- */
  function initForm() {
    const form = $('#ticket'); if (!form) return;
    const dEl = $('#ticketDate');
    if (dEl) {
      try { dEl.textContent = new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' }).toUpperCase(); }
      catch (e) { dEl.textContent = new Date().toLocaleDateString(); }
    }
    if (!WHATSAPP_NUMBER) { const b = $('#ticketBtn'); if (b) b.style.display = 'none'; const n = $('.ticket__note', form); if (n) n.textContent = 'Escríbenos o llámanos para agendar tu cita.'; }
    const check = (id, errId, msg) => {
      const el = $('#' + id), er = $('#' + errId); const ok = el.value.trim().length > 1;
      el.parentElement.classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); er.textContent = ok ? '' : msg;
      return ok;
    };
    ['f-nombre', 'f-auto'].forEach(id => $('#' + id).addEventListener('input', () => { $('#' + id).parentElement.classList.remove('bad'); $('#e-' + id.slice(2)).textContent = ''; }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!WHATSAPP_NUMBER) return;
      const a = check('f-nombre', 'e-nombre', 'Escribe tu nombre para saber con quién hablamos.');
      const b = check('f-auto', 'e-auto', 'Cuéntanos la marca y modelo de tu auto.');
      if (!a || !b) { (!a ? $('#f-nombre') : $('#f-auto')).focus(); return; }
      const v = id => $('#' + id).value.trim();
      const det = v('f-det');
      const msg = 'Hola, soy ' + v('f-nombre') + '. Quiero agendar una cita en Caballero Service. Auto: ' + v('f-auto') + '. Servicio: ' + v('f-serv') + '. Día preferido: ' + v('f-dia') + '.' + (det ? ' Detalles: ' + det + '.' : ' Detalles: ninguno.');
      const w = window.open(waLink(msg), '_blank', 'noopener');
      if (!w) window.location.href = waLink(msg);
      form.classList.add('is-sent');
      setTimeout(() => form.classList.remove('is-sent'), 4500);
    });
  }

  /* ---------- Botón flotante ---------- */
  function initFab() {
    const bub = $('#fabBubble'), close = $('#fabClose');
    if (!bub || !WHATSAPP_NUMBER) return;
    setTimeout(() => {
      bub.classList.add('show');
      setTimeout(() => bub.classList.remove('show'), 5000);
    }, 6000);
    if (close) close.addEventListener('click', () => bub.classList.remove('show'));
  }

  /* ---------- Volver arriba ---------- */
  function initToTop() {
    const b = $('#toTop'); if (!b) return;
    b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  }

  /* ---------- Bucle principal ---------- */
  let dirty = true, lastY = -1, lastT = performance.now();
  function updateScrollFx() {
    updateHeader();
    updateParallax();
    updateServices();
    updateResto();
    updateRoad();
    updateFooter();
    // Manifiesto
    if (words.length && !reduce) {
      const p = $('#manText').getBoundingClientRect(), vh = innerHeight;
      const prog = clamp((vh * .85 - p.top) / (vh * .4 + p.height));
      const n = words.length;
      words.forEach((w, i) => w.classList.toggle('on', i / n < prog * 1.02));
    }
    revealByGeometry();
  }
  function frame(now) {
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    if (scrollY !== lastY || dirty) { lastY = scrollY; dirty = false; updateScrollFx(); }
    updateMarquee();
    // Hero: solo si está en pantalla
    if (heroState.visible && !document.hidden) {
      drawHex(now);
      updateTach(now, dt);
    }
    // Parallax del hero (canvas 25 %, tacómetro 35 %)
    if (heroState.visible && !reduce) {
      const y = scrollY;
      const cv = $('#hex'); if (cv) cv.style.transform = 'translate3d(0,' + (y * .25).toFixed(1) + 'px,0)';
      const ts = $('#tachStage'); if (ts) ts.style.setProperty('--py', (y * .35).toFixed(1) + 'px');
      const ht = $('#heroText'); if (ht) ht.style.transform = '';
    }
    requestAnimationFrame(frame);
  }

  function initHeroVisibility() {
    const hero = $('#inicio'); if (!hero) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => { es.forEach(e => { heroState.visible = e.isIntersecting; }); }, { threshold: 0 }).observe(hero);
    }
  }

  /* ---------- Arranque ---------- */
  function boot() {
    initWhatsApp();
    initLoader();
    initMenu();
    initManifesto();
    initReveal();
    initHex();
    initTach();
    initServices();
    initResto();
    initBrands();
    initBento();
    initMarquee();
    initNav();
    initMagnetic();
    initForm();
    initFab();
    initToTop();
    initHeroVisibility();
    let rr;
    window.addEventListener('resize', () => {
      clearTimeout(rr);
      rr = setTimeout(() => { layoutServices(); layoutResto(); roadSteps = []; dirty = true; revealByGeometry(); }, 120);
    });
    window.addEventListener('scroll', () => { dirty = true; }, { passive: true });
    window.addEventListener('load', () => { layoutServices(); dirty = true; });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layoutServices(); dirty = true; });
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
