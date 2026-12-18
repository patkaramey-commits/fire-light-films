import { Lenis } from '/assets/app/vendor.js';
import { journeyMotion } from './journey-motion.js';

{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const scene = $('scene'), journey = $('journey'), fog = $('fog');
  const chaps = [...document.querySelectorAll('.chap')], cta = $('contact'), intro = $('intro');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  const D2R = Math.PI / 180;

  // ---- Timeline: intro, 4 islands, finale. [arrive, leave] per stop ----
  const STOPS = [[0.075, 0.165], [0.255, 0.345], [0.435, 0.525], [0.615, 0.705], [0.83, 1]];

  const lenis = reduce ? null : new Lenis({lerp: .14, smoothWheel: true, syncTouch: false});
  const motion = journeyMotion($('stage'), chaps, goTo, reduce);
  const outgoing = [...document.querySelectorAll('.vista > :not(#first-plate)')];
  let L, objs = [], keys = [], bridges = [];

  const portrait = matchMedia('(max-width: 860px) and (orientation: portrait), (max-width: 560px)');
  function layout() {
    const phone = portrait.matches;
    const W = phone ? 400 : 640, gapZ = 2600, X = phone ? 70 : 380, dy = 260;
    const isles = [
      { src: 'island-01-brand-strategy.webp', ar: 1834 / 1577, hs: [['Design studio', .30, .16, -1], ['Brand boards', .93, .37, 1], ['Colour palette', .07, .27, -1]] },
      { src: 'island-02-films-video.webp', ar: 1387 / 1198, hs: [['Cinema camera', .62, .13, 1], ['Showreel', .12, .145, -1], ['Film reels', .915, .315, 1]] },
      { src: 'island-03-photo-shoots.webp', ar: 1872 / 1598, hs: [['Studio backdrop', .44, .13, -1], ['Lighting kit', .79, .33, 1], ['Camera rig', .57, .42, 1]] },
      { src: 'island-04-ai-powered.webp', ar: 1882 / 1575, hs: [['AI render dome', .52, .30, 1], ['Neural generation', .86, .12, 1], ['Data panels', .16, .17, -1]] },
    ].map((d, i) => ({ ...d, w: W, h: W * d.ar, x: (i % 2 ? X : -X), y: i * dy, z: -i * gapZ }));
    const look = { src: 'hero-island.webp', w: phone ? 606 : 890, ar: 752 / 1537, x: phone ? -30 : -60, y: 4 * dy + 380, z: -4 * gapZ - 400 };
    look.h = look.w * look.ar;
    L = { phone, isles };

    scene.innerHTML = '';
    objs = [];
    const add = (cls, x, y, z, w, html, departure) => {
      const o = document.createElement('div');
      o.className = 'obj ' + cls;
      o.innerHTML = `<div class="in" style="width:${w ? w + 'px' : 'auto'}">${html}</div>`;
      scene.appendChild(o);
      objs.push({ el: o, x, y, z, departure });
      return o;
    };
    isles.forEach((d, i) => {
      const P = v => (v * 100).toFixed(2) + '%';
      const hots = d.hs.map(([t, x, y, side]) => `<div class="hs ${side < 0 ? 'lft' : ''}" style="left:${P(x)};top:${P(y)}"><i></i><span><b>${t}</b></span></div>`).join('');
      d.el = add('isle', d.x, d.y, d.z, d.w, `<div class="bob"><div class="plate"><img src="/services/assets/${d.src}" alt=""></div>${hots}</div>`, STOPS[i][1]);
    });
    add('isle', look.x, look.y, look.z, look.w, `<div class="bob"><div class="plate"><img src="/services/assets/${look.src}" alt=""></div></div>`);

    motion.mount?.();

    // rope bridges between consecutive islands (and to the lookout)
    bridges = [];
    const all = [...isles, look];
    for (let i = 0; i < all.length - 1; i++) {
      const a = all[i], b = all[i + 1];
      const dir = Math.sign(b.x - a.x) || 1;
      const A = [a.x + dir * a.w * .3, a.y - a.h * .02, a.z];
      const B = [b.x - dir * b.w * (b === look ? .2 : .3), b.y - b.h * (b === look ? .25 : .12), b.z];
      const N = 18, sag = 160, segs = [];
      const P = s => [lerp(A[0], B[0], s), lerp(A[1], B[1], s) + sag * 4 * s * (1 - s), lerp(A[2], B[2], s)];
      for (let k = 0; k < N; k++) {
        const p = P(k / N), q = P((k + 1) / N);
        const dx = q[0] - p[0], dy2 = q[1] - p[1], dz = q[2] - p[2];
        const h = Math.hypot(dx, dz), len = Math.hypot(h, dy2);
        const yaw = Math.atan2(-dz, dx), pitch = Math.atan2(dy2, h);
        const s = document.createElement('div');
        s.className = 'seg';
        s.style.width = (len + 2).toFixed(1) + 'px';
        s.innerHTML = '<div class="deck"></div><div class="rail r1"></div><div class="rail r2"></div>';
        s.dataset.base = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,${p[2].toFixed(1)}px) rotateY(${yaw.toFixed(4)}rad) rotateZ(${pitch.toFixed(4)}rad)`;
        s.style.transform = s.dataset.base;
        scene.appendChild(s);
        segs.push({ el: s, z: p[2], x: p[0], y: p[1] });
      }
      bridges.push({ segs, from: i });
    }

    // ---- Camera keyframes ----
    const D = phone ? 560 : 520, H = phone ? 150 : 170;
    const frame = (d, push = 0, look = false) => ({
      // The lookout artwork has transparent space to its right. Center the cliff itself.
      x: look ? d.x - d.w * .11 : d.x * (phone ? .9 : -.12),
      y: d.y - H - (look ? (phone ? 240 : 42) : 0),
      z: d.z + D - push + (look ? 500 : 0),
      yaw: 0, pitch: -Math.atan(H / D) / D2R * .9, roll: 0
    });
    keys = [{ t: 0, c: { x: 0, y: -900, z: 2600, yaw: 0, pitch: -6, roll: 0 } }];
    all.forEach((d, i) => {
      const [a, l] = STOPS[i];
      const isLook = d === look;
      keys.push({ t: a, c: frame(d, 0, isLook) });
      keys.push({ t: l, c: frame(d, isLook ? 120 : 160, isLook) });
      if (i < all.length - 1) {
        const n = all[i + 1], from = frame(d, 160), to = frame(n, 0, n === look);
        const side = Math.sign(n.x - d.x) || 1;
        keys.push({ t: (l + STOPS[i + 1][0]) / 2, c: {
          x: lerp(from.x, to.x, .5) + side * (phone ? 40 : 160), y: lerp(from.y, to.y, .5) - 220, z: lerp(from.z, to.z, .5),
          yaw: -side * 9, pitch: -16, roll: side * 5 } });
      }
    });
    keys.sort((a, b) => a.t - b.t);
  }

  function camAt(t) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    const u = ease(clamp((t - a.t) / (b.t - a.t)));
    const c = {};
    for (const k in a.c) c[k] = lerp(a.c[k], b.c[k], u);
    return c;
  }

  // travel phase: 0 while holding a stop, rises to 1 mid-flight
  function travel(t) {
    for (let i = 0; i < STOPS.length - 1; i++) {
      const l = STOPS[i][1], a = STOPS[i + 1][0];
      if (t > l && t < a) return Math.sin(Math.PI * (t - l) / (a - l));
    }
    return 0;
  }

  function vis(t, [a, l], last) {
    const fin = clamp((t - (a - .035)) / .045);
    const fout = last ? 1 : 1 - clamp((t - (l - .005)) / .035);
    return Math.min(fin, fout);
  }

  let cam = {x:0, y:0, z:0, yaw:0, pitch:0, roll:0}, travelNow=0;

  // ---- Birds: small flocks with flapping wings ----
  const bc = $('birds'), bx = bc.getContext('2d');
  let flocks = [], nextFlock = 5;
  function sizeBirds() { const d = Math.min(2, devicePixelRatio || 1); bc.width = innerWidth * d; bc.height = innerHeight * d; bx.setTransform(d, 0, 0, d, 0, 0); }
  sizeBirds();
  setTimeout(() => { newFlock(true); newFlock(true); }, 0);
  function newFlock(onScreen) {
    const dir = Math.random() < .5 ? 1 : -1, n = 3 + ((Math.random() * 7) | 0);
    const far = Math.random(), size = 7 + (1 - far) * 14, y0 = innerHeight * (.15 + Math.random() * .45);
    const speed = (40 + (1 - far) * 70) * dir;
    const birds = [];
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      birds.push({ ox: -Math.abs(k) * size * 2.6 * dir + (Math.random() - .5) * size * 2, oy: Math.abs(k) * size * 1.2 + (Math.random() - .5) * size * 1.5,
        ph: Math.random() * 6.28, rate: 7 + Math.random() * 3, s: size * (.85 + Math.random() * .3), glide: Math.random() * 6.28 });
    }
    flocks.push({ x: onScreen ? innerWidth * (.2 + Math.random() * .6) : dir > 0 ? -size * 12 : innerWidth + size * 12, y: y0, dir, speed, far, birds, wob: Math.random() * 6.28, climb: (Math.random() - .5) * 12 });
  }
  function drawBird(x, y, s, flap, dir, alpha) {
    // wings: flap in [-1,1]; tips rise and fall, gull-like bend at the wrist
    const up = flap * s * .55, wrist = flap * s * .2;
    bx.globalAlpha = alpha;
    bx.beginPath();
    bx.moveTo(x - s, y - up);
    bx.quadraticCurveTo(x - s * .55, y - wrist - s * .18, x - s * .12, y);
    bx.quadraticCurveTo(x, y + s * .12, x + s * .12, y);
    bx.quadraticCurveTo(x + s * .55, y - wrist - s * .18, x + s, y - up);
    bx.quadraticCurveTo(x + s * .5, y - wrist + s * .02, x + s * .1, y + s * .1);
    bx.quadraticCurveTo(x, y + s * .22, x - s * .1, y + s * .1);
    bx.quadraticCurveTo(x - s * .5, y - wrist + s * .02, x - s, y - up);
    bx.fill();
    // body + head
    bx.beginPath(); bx.ellipse(x + dir * s * .08, y + s * .08, s * .22, s * .09, 0, 0, 7); bx.fill();
  }

  let ambientLast = performance.now();
  function ambient(now) {
    lenis?.raf(now);
    const dt = Math.min(.05, (now - ambientLast) / 1000); ambientLast = now;
    motion.frame?.(dt,travelNow);
    const W = innerWidth, H = innerHeight;
    // birds
    nextFlock -= dt;
    if (nextFlock <= 0 && flocks.length < 3) { newFlock(); nextFlock = 6 + Math.random() * 8; }
    bx.clearRect(0, 0, W, H);
    flocks = flocks.filter(f => (f.dir > 0 ? f.x < W + 400 : f.x > -400));
    for (const f of flocks) {
      f.x += f.speed * dt; f.wob += dt; f.y += f.climb * dt;
      const shade = Math.round(40 + f.far * 60);
      bx.fillStyle = `rgb(${shade},${shade + 8},${shade + 10})`;
      for (const b of f.birds) {
        b.ph += b.rate * dt; b.glide += dt * .7;
        const gliding = Math.sin(b.glide) > .55;              // short glides between flapping bursts
        const flap = gliding ? .15 + Math.sin(b.ph * .15) * .05 : Math.sin(b.ph);
        const x = f.x + b.ox - cam.yaw * 6, y = f.y + b.oy + Math.sin(f.wob * 1.3 + b.ph * .05) * 4 - cam.pitch * 3;
        drawBird(x, y, b.s, flap, f.dir, .85 - f.far * .35);
      }
    }
    bx.globalAlpha = 1;
    if (!reduce && !catalogue.open) ambientFrame = requestAnimationFrame(ambient);
  }
  addEventListener('resize', sizeBirds);

  const catalogue = $('catalogue');
  const sections = [...catalogue.querySelectorAll('details')];
  const vista = $('vista');
  const explore = $('explore');
  const positions = [0, ...STOPS.map(([a, l]) => (a + l) / 2)];
  const closest = t => positions.reduce((i, p, j) => Math.abs(t - p) < Math.abs(t - positions[i]) ? j : i, 0);
  let active = -1, ambientFrame;
  function setActive(index) {
    if (active === index) return;
    active = index;
    $('prev').disabled = index === 0;
    $('next').disabled = index === STOPS.length;
    $('announcement').textContent = [intro, ...chaps, cta][index].querySelector('h1,h2').textContent;
  }

  // Keep the field of view constant as the scene scales to the viewport.
  function fit() {
    const height = $('stage').clientHeight;
    L.short = height <= 550 && innerWidth > height;
    L.scale = L.phone ? Math.min(innerWidth / 410, height / 940) : Math.min(innerWidth / 1440, height / 885);
    $('stage').style.setProperty('--persp', 1600 * L.scale + 'px');
  }
  let target = 0, running = false, settleTimer, forward = true;
  // A short wheel or touch gesture can end in the clouds between two stops.
  function finishFlight() {
    if (catalogue.open || !$('mobile-menu').hidden) return;
    const i = STOPS.findIndex(([a]) => target < a);
    if (i < 0) return;
    const leave = i === 0 ? .018 : STOPS[i - 1][1];
    if (target <= leave) return;
    goTo(forward ? i + 1 : i);
  }

  function readScroll() {
    const r = journey.getBoundingClientRect();
    const len = journey.offsetHeight - innerHeight;
    const progress = clamp(-r.top / len);
    if (progress !== target) forward = progress > target;
    target = progress;
    if (reduce) target = positions[closest(target)];
    else {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(finishFlight, 340);
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function render(t) {
    const c = camAt(t);
    // Leave room below the last island for the contact link on shallow screens.
    if (L.short) c.y += 250 * ease(clamp((t - .72) / .12));
    cam = c;
    travelNow = travel(t);
    scene.style.transform =
      `scale3d(${L.scale},${L.scale},${L.scale}) rotateZ(${c.roll}deg) rotateX(${c.pitch}deg) rotateY(${c.yaw}deg) translate3d(${-c.x}px,${-c.y}px,${-c.z}px)`;
    const arrival = ease(clamp((t-.064)/.011));
    const zoom = ease(clamp(t/.066));
    vista.style.visibility = t >= .075 ? 'hidden' : 'visible';
    vista.style.opacity = String(1-arrival);
    if (t <= .08) for (const plane of outgoing) {
      plane.style.opacity = String((1-zoom)*(plane.classList.contains('distant') ? .73 : 1));
      plane.style.scale = String(1+zoom*.85);
    }
    setActive(closest(t));
    const position = clamp((t - positions[1]) / (positions[chaps.length]-positions[1])) * (chaps.length-1);
    motion.scroll(position, t>.045 && t<.81, t, L);
    // objects: atmospheric fade with distance, fade when flying past
    for (const o of objs) {
      const dz = c.z - o.z; // distance in front of camera
      let op = clamp((dz - 60) / 260) * clamp(1 - (dz - 1600) / 1780);
      op *= arrival;
      // Push past the near island as the next one comes into view.
      const push = !reduce && o.departure ? ease(clamp((t - o.departure + .036) / .068)) : 0;
      o.el.style.opacity = op.toFixed(3);
      o.el.style.visibility = op < .01 ? 'hidden' : 'visible';
      o.el.style.transform = `translate3d(${o.x}px,${o.y}px,${o.z}px) rotateY(${-c.yaw}deg) rotateX(${-c.pitch}deg) scale(${1 + push * .52})`;
    }
    // hotspots pop in one by one while the camera holds on an island
    L.isles.forEach((d, i) => {
      const [a, l] = STOPS[i];
      if (!d.hsEl) d.hsEl = [...d.el.querySelectorAll('.hs')];
      const out = 1 - clamp((t - (l - .004)) / .02);
      d.hsEl.forEach((h, j) => {
        const v = clamp((t - (a - .004 + j * .011)) / .012) * out;
        const pop = v < 1 ? 1 + Math.sin(v * Math.PI) * .12 : 1;
        h.style.opacity = v.toFixed(3);
        h.firstChild.style.transform = `scale(${(v * pop).toFixed(3)})`;
        h.lastChild.style.transform = `scaleX(${ease(v).toFixed(3)})`;
        h.lastChild.style.opacity = clamp(v * 1.4 - .4).toFixed(3);
      });
    });
    for (const b of bridges) {
      // bridge builds plank by plank as the camera approaches the island it leaves from
      const [, l] = STOPS[b.from];
      const g = clamp((t - (l - .038)) / .055);
      const departing = clamp((STOPS[b.from + 1][0] - t) / .035);
      const n = b.segs.length;
      b.segs.forEach((s, k) => {
        const dz = c.z - s.z;
        const on = reduce ? 0 : departing * clamp(g * n - k);
        const op = on * clamp((dz - 40) / 200) * clamp(1 - (dz - 2600) / 2000);
        s.el.style.opacity = op.toFixed(3);
        s.el.style.visibility = op < .01 ? 'hidden' : 'visible';
      });
    }
    // cinematic overlays
    const tr = travelNow;
    fog.style.opacity = reduce ? '0' : (.045 + Math.pow(tr, 2) * .75).toFixed(3);
    fog.style.transform = 'translate3d(' + (c.yaw * .8) + '%, ' + (-tr * 18) + '% ,0) scale(' + (1.05 + tr * .85) + ')';
    $('barT').style.transform = $('barB').style.transform = 'scaleY(' + (tr * .9).toFixed(3) + ')';
    $('prog').style.transform = `scaleX(${t.toFixed(4)})`;
    // copy
    const io = 1 - clamp(t / .04);
    intro.style.opacity = io.toFixed(3);
    intro.style.transform = `translateY(${((1 - io) * -40).toFixed(1)}px)`;
    explore.inert = io < .5;
    intro.classList.toggle('exposed', io > .15);
    explore.style.opacity = io.toFixed(3);
    chaps.forEach((ch, i) => {
      const v = vis(t, STOPS[i]);
      ch.style.opacity = v.toFixed(3);
      ch.inert = v < .5;
      ch.classList.toggle('exposed', v > .22);
      ch.style.transform = 'translateY(' + ((1 - v) * 40).toFixed(1) + 'px)';
    });
    const cv = vis(t, STOPS.at(-1), true);
    cta.style.opacity = cv.toFixed(3);
    cta.style.transform = `translateY(${((1 - cv) * 60).toFixed(1)}px)`;
    cta.inert = cv < .5;
    cta.classList.toggle('exposed', cv > .22);
  }

  // Lenis provides inertia. The camera reads the resulting position directly.
  function tick() {
    running = false;
    render(target);
  }

  function goTo(i) {
    const index = clamp(i, 0, positions.length - 1);
    const y = index === STOPS.length ? 1 : positions[index];
    const top = journey.offsetTop + y * (journey.offsetHeight - innerHeight);
    if (!lenis) scrollTo({top, behavior: 'instant'});
    // The camera already eases at each keyframe. Leave time for the flight
    // between holds instead of applying the same steep curve twice.
    else lenis.scrollTo(top, {duration: 1.42, easing: t => lerp(t, ease(t), .18)});
  }

  explore.addEventListener('click', () => goTo(1));
  $('prev').addEventListener('click', () => goTo(active - 1));
  $('next').addEventListener('click', () => goTo(active + 1));
  addEventListener('keydown', e => {
    if (catalogue.open || !$('mobile-menu').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key];
    if (!step) return;
    e.preventDefault();
    if (!e.repeat) goTo(active + step);
  });

  function showCatalogue(section) {
    clearTimeout(settleTimer);
    lenis?.stop();
    cancelAnimationFrame(ambientFrame);
    sections.forEach(item => { item.open = item === section; });
    if (!catalogue.open) catalogue.showModal();
    catalogue.scrollTop = 0;
    if (section) {
      section.querySelector('summary').focus({preventScroll: true});
      section.scrollIntoView({block: 'start'});
    }
  }
  document.querySelectorAll('[data-service]').forEach(button => {
    button.addEventListener('click', () => showCatalogue($(button.dataset.service)));
  });
  catalogue.querySelectorAll('[data-film]').forEach(link => {
    const film = window.FIRELIGHT_CONFIG?.video?.find(item => item.id === link.dataset.film);
    if (!film?.watchUrl) return;
    link.href = film.watchUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', 'Watch ' + film.title + ' in a new tab');
  });
  const film = catalogue.querySelector('video');
  film.closest('details').addEventListener('toggle', () => {
    if (!film.closest('details').open) film.pause();
  });
  $('dismiss').addEventListener('click', () => catalogue.close());
  catalogue.addEventListener('click', e => {
    if (e.target !== catalogue) return;
    const box = catalogue.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) catalogue.close();
  });
  catalogue.addEventListener('close', () => {
    film.pause();
    lenis?.start();
    if (!reduce) ambientFrame = requestAnimationFrame(ambient);
    if (sections.some(item => item.id === location.hash.slice(1))) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });

  function followLink() {
    const section = $(location.hash.slice(1));
    if (sections.includes(section)) showCatalogue(section);
    else if (chaps.includes(section)) goTo(chaps.indexOf(section) + 1);
    else if (section === cta) goTo(STOPS.length);
  }

  layout();
  fit();
  ambient(performance.now());
  readScroll();
  render(target);
  followLink();
  addEventListener('hashchange', followLink);
  addEventListener('scroll', readScroll, {passive: true});
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (portrait.matches !== L.phone) layout();
      fit();
      lenis?.resize();
      readScroll();
    }, 100);
  });
}
