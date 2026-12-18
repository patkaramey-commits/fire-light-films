(() => {
  'use strict';
  const stage = document.querySelector('#service-stage');
  const scenes = [...stage.querySelectorAll('section')];
  const template = document.querySelector('#scenery');
  const controls = stage.querySelector('.service-controls');
  const caption = controls.querySelector('.scene-caption');
  const count = controls.querySelector('.current');
  const menu = document.querySelector('#mobile-menu');
  const dialog = document.querySelector('#service-dialog');
  const content = document.querySelector('#dialog-content');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cursor = document.querySelector('.scene-cursor');
  const number = n => String(n).padStart(2, '0');
  const title = scene => scene.querySelector('h2').textContent;
  const atHash = () => scenes.findIndex(scene => '#' + scene.id === location.hash);
  let current = Math.max(0, atHash());
  let busy = false;
  let pendingHash = null;
  const obstructed = () => busy || dialog.open || !menu.hidden;
  const wrap = i => (i + scenes.length) % scenes.length;

  function node(tag, className, label) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (label) el.textContent = label;
    return el;
  }

  // Build a set on first visit and warm its neighbours, keeping the initial transfer small.
  function mount(index) {
    const scene = scenes[index];
    if (scene.querySelector('.set')) return;
    const set = template.content.firstElementChild.cloneNode(true);
    const subject = set.querySelector('.subject');
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    const src = '/services/' + scene.dataset.art + '.webp';
    image.fetchPriority = index === current ? 'high' : 'low';
    image.addEventListener('error', () => {
      subject.replaceChildren(node('span', 'readable', 'Image placeholder — ' + scene.dataset.caption));
    });
    image.src = src;
    subject.append(image);
    subject.style.setProperty('--art', 'url("' + src + '")');
    const embers = set.querySelector('.embers');
    for (let i = 0; i < 38; i++) {
      const spark = node('i');
      spark.style.left = ((37 * i + index * 23) % 99) + '%';
      spark.style.top = (17 + (i * 43 % 70)) + '%';
      spark.style.setProperty('--size', (i % 6 === 0 ? 2.6 : 1.5) + 'px');
      spark.style.animationDelay = -(i * 2.072) + 's';
      spark.style.animationDuration = (10 + i % 9) + 's';
      embers.append(spark);
    }
    const play = set.querySelector('.scene-play');
    play.setAttribute('aria-label', 'Play ' + title(scene) + ' film');
    play.addEventListener('click', openFilm);
    const copy = scene.querySelector('.scene-copy');
    const more = node('button', 'more studio-secondary-btn', 'What we offer');
    more.type = 'button';
    more.setAttribute('aria-haspopup', 'dialog');
    more.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M10 3v14"/></svg>');
    more.addEventListener('click', openDetails);
    copy.append(more);
    set.insertBefore(copy, play);
    scene.append(set);
  }

  function updateControls(index) {
    const scene = scenes[index];
    count.textContent = number(index + 1);
    caption.textContent = scene.dataset.caption;
    controls.querySelector('.counter').setAttribute('aria-label',
      'Service ' + (index + 1) + ' of ' + scenes.length + '. Show all services');
  }

  function settle(index) {
    current = index;
    scenes.forEach((scene, i) => {
      scene.hidden = i !== current;
      scene.inert = scene.hidden;
    });
    updateControls(current);
    stage.querySelector('.announcement').textContent =
      (current + 1) + ' of ' + scenes.length + '. ' + title(scenes[current]);
    const preload = () => {
      mount(wrap(current + 1));
      mount(wrap(current - 1));
    };
    if ('requestIdleCallback' in window) requestIdleCallback(preload, {timeout: 700});
    else setTimeout(preload, 200);
  }

  // The pointer moves independently of the slow camera push. The sky, type
  // and object move at different rates so the horizon stays level.
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let raf = 0;
  let lastFrame = 0;
  let cursorX = 0;
  let cursorY = 0;
  function parallax(now) {
    raf = 0;
    if (motion.matches || busy || dialog.open || document.hidden) return;
    const ease = 1 - Math.exp(-Math.min(80, now - lastFrame) / 160);
    lastFrame = now;
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;
    const scene = scenes[current];
    const x = pointer.x, y = pointer.y;
    scene.querySelector('.subject').style.transform = 'translate3d(' + 15*x + 'px,' + 7*y + 'px,0)';
    scene.querySelector('.story-headline').style.transform = 'translate(' + Math.round(-8*x) + 'px,' + Math.round(-4*y) + 'px)';
    scene.querySelector('.orbit').style.transform = 'translateX(' + 4*x + 'px)';
    scene.querySelector('.embers').style.transform = 'translate3d(' + 26*x + 'px,' + 12*y + 'px,0)';
    if (Math.abs(pointer.targetX - x) + Math.abs(pointer.targetY - y) > .003) scheduleParallax();
  }
  function scheduleParallax() {
    if (!raf && !motion.matches) raf = requestAnimationFrame(parallax);
  }
  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    cursorX = event.clientX;
    cursorY = event.clientY;
    cursor.style.transform = 'translate3d(' + cursorX + 'px,' + cursorY + 'px,0)';
    cursor.classList.toggle('visible', !event.target.closest('button, a'));
    pointer.targetX = cursorX / innerWidth * 2 - 1;
    pointer.targetY = cursorY / innerHeight * 2 - 1;
    scheduleParallax();
  });
  function resetPointer() {
    cursor.classList.remove('visible');
    pointer.targetX = pointer.targetY = 0;
    scheduleParallax();
  }
  stage.addEventListener('pointerleave', resetPointer);
  window.addEventListener('blur', resetPointer);

  // A slow dolly continues after the wipe, like the settled shots in the film.
  let dolly = [];
  function startDolly() {
    dolly.forEach(anim => anim.cancel());
    dolly = [];
    if (motion.matches || !stage.animate) return;
    const scene = scenes[current];
    const timing = {duration: 8500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out'};
    dolly = [
      scene.querySelector('.subject').animate({scale: [1, 1.07]}, timing),
      scene.querySelector('.sky').animate({scale: [1, 1.055]}, timing)
    ];
  }

  let sequence = [];
  const duration = 1400;
  function transition(outgoing, incoming, index) {
    const out = outgoing.querySelector('.set');
    const into = incoming.querySelector('.set');
    const play = out.querySelector('.scene-play');
    const sky = out.querySelector('.sky');
    const originX = play.offsetLeft;
    const originY = sky.offsetHeight;
    const center = originX + 'px ' + originY + 'px';
    const radius = Math.hypot(Math.max(originX, stage.clientWidth - originX),
                              Math.max(originY, stage.clientHeight - originY)) + 4;
    const animate = (el, frames, options = {}) => {
      const anim = el.animate(frames, {duration, fill: 'both', ...options});
      sequence.push(anim);
      return anim;
    };
    dolly.forEach(anim => anim.pause());
    incoming.style.zIndex = '2';
    // Measured aperture radii, as fractions of the farthest corner. The
    // opening lags behind the outgoing zoom, then accelerates past the title.
    const aperture = [[0,0],[.12,0],[.22,.032],[.32,.092],[.42,.194],
                      [.52,.36],[.62,.565],[.72,.773],[.82,.928],[.91,.992],[1,1.015]];
    animate(incoming, aperture.map(([offset, r]) => ({
      offset, clipPath: 'circle(' + (radius * r) + 'px at ' + center + ')'
    })));
    const push = {easing: 'cubic-bezier(.58,0,.28,1)'};
    animate(out, {transform: ['scale(1)','scale(1.8)']}, push);
    animate(out.querySelector('.scene-copy'), {translate: ['0 0','-52% 0']}, push);
    animate(out.querySelector('.subject'), {translate: ['-50% 0','-4% 0']}, push);
    animate(out.querySelector('.orbit'), {scale: ['1','2.15']}, {easing: 'cubic-bezier(.62,0,.4,1)'});
    animate(play, {transform: ['scale(1)','scale(.12)'], opacity: [1,0]}, {duration: 470, easing: 'ease-in'});
    animate(into, {transform: ['scale(.49)','scale(1)']}, {easing: 'cubic-bezier(.52,0,.39,1)'});
    animate(into.querySelector('.scene-play'), {opacity: [0,1], transform: ['scale(.32)','scale(1)']},
      {delay: 410, duration: 790, easing: 'ease-out'});
    for (const el of [caption, count]) {
      animate(el, [{opacity:1}, {opacity:0,offset:.39}, {opacity:0,offset:.46}, {opacity:1}],
        {duration: 650, delay: 235});
    }
    const swap = setTimeout(() => updateControls(index), 510);
    if (cursor.classList.contains('visible')) {
      const from = 'translate3d(' + cursorX + 'px,' + cursorY + 'px,0)';
      const to = 'translate3d(' + originX + 'px,' + originY + 'px,0)';
      animate(cursor, [
        {transform:from, opacity:.8}, {transform:from + ' scale(.8,1.55)', opacity:1, offset:.22},
        {transform:to + ' scale(.72,1.38)',opacity:.95,offset:.57},
        {transform:to + ' scale(.2)',opacity:0}
      ], {duration:650, easing:'ease-in-out'});
    }
    return Promise.allSettled(sequence.map(anim => anim.finished)).finally(() => clearTimeout(swap));
  }

  async function go(index) {
    if (obstructed() || index === current || !scenes[index]) return;
    busy = true;
    const old = scenes[current], incoming = scenes[index];
    const focus = old.contains(document.activeElement) ? document.activeElement : null;
    mount(index);
    incoming.hidden = false;
    try {
      if (!motion.matches && stage.animate) await transition(old, incoming, index);
    } finally {
      sequence.forEach(anim => anim.cancel());
      sequence = [];
      incoming.style.zIndex = '';
      settle(index);
      if (focus) incoming.querySelector(focus.matches('.scene-play') ? '.scene-play' : '.more').focus({preventScroll:true});
      busy = false;
      if (pendingHash === null) history.replaceState(null, '', '#' + incoming.id);
      startDolly();
      scheduleParallax();
      if (pendingHash !== null) {
        const next = pendingHash;
        pendingHash = null;
        go(next);
      }
    }
  }
  function finishMotion() { sequence.forEach(anim => anim.finish()); }
  window.addEventListener('resize', finishMotion);
  motion.addEventListener('change', () => {
    finishMotion();
    resetPointer();
    for (const el of stage.querySelectorAll('.subject,.story-headline,.orbit,.embers')) el.style.transform = '';
    startDolly();
  });
  window.addEventListener('hashchange', () => {
    const target = location.hash ? atHash() : 0;
    if (target < 0) return;
    if (dialog.open) dialog.close();
    if (busy) pendingHash = target;
    else go(target);
  });
  document.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => go(wrap(current + Number(button.dataset.step))));
  });

  let wheel = 0, lastWheel = 0, consumed = false;
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || dialog.open || !menu.hidden) return;
    event.preventDefault();
    const now = performance.now();
    const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    if (now - lastWheel > 160 || Math.sign(delta) !== Math.sign(wheel)) {
      wheel = 0;
      consumed = false;
    }
    lastWheel = now;
    if (busy) { consumed = true; wheel = delta; return; }
    if (consumed) return;
    wheel += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(wheel) >= 36) {
      consumed = true;
      go(wrap(current + Math.sign(wheel)));
    }
  }, {passive:false});

  window.addEventListener('keydown', event => {
    if (dialog.open || !menu.hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    const delta = {ArrowDown:1, ArrowUp:-1, ArrowLeft:-1, ArrowRight:1, PageDown:1, PageUp:-1}[event.key];
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? scenes.length - 1 :
      delta ? wrap(current + delta) : -1;
    if (index < 0) return;
    event.preventDefault();
    if (!event.repeat) go(index);
  });
  let touch = null;
  stage.addEventListener('touchstart', e => {
    touch = !obstructed() && e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; });
  stage.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const dx = touch.clientX - e.changedTouches[0].clientX;
    const dy = touch.clientY - e.changedTouches[0].clientY;
    touch = null;
    const distance = Math.abs(dy) > Math.abs(dx) ? dy : dx;
    if (Math.abs(distance) > 42) go(wrap(current + Math.sign(distance)));
  }, {passive:true});

  function panel(kind, name, ...items) {
    if (obstructed()) return;
    const heading = node('h2', '', name);
    heading.id = 'dialog-title';
    dialog.className = kind;
    content.replaceChildren(heading, ...items);
    dialog.showModal();
    content.scrollTop = 0;
    resetPointer();
    dolly.forEach(anim => anim.pause());
  }
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    content.querySelector('video')?.pause();
    content.replaceChildren();
    if (!busy) dolly.forEach(anim => anim.play());
    scheduleParallax();
  });

  function openDetails() {
    if (obstructed()) return;
    const scene = scenes[current];
    const photo = node('div', 'detail-photo');
    const img = node('img');
    const path = '/services/service-' + (current + 1);
    img.alt = '';
    img.sizes = '(max-width:760px) 100vw, 40vw';
    img.srcset = path + '.jpg 1536w, ' + path + '-3840.jpg 3840w, ' + path + '-7680.jpg 7680w';
    img.src = path + '.jpg';
    photo.append(img);
    const text = node('div', 'detail-text');
    const offerings = scene.querySelector('.offerings').cloneNode(true);
    offerings.querySelectorAll('li').forEach((item,i) => item.style.setProperty('--i',i));
    const contact = node('a','cta-film-btn','Start a Film');
    contact.href = '/contact/';
    text.append(node('p','readable',scene.querySelector('.scene-copy p').textContent), offerings, contact);
    panel('details', title(scene), photo, text);
    text.prepend(content.querySelector('h2'));
  }
  content.addEventListener('pointermove', event => {
    const img = content.querySelector('.detail-photo img');
    if (!img || motion.matches || event.pointerType !== 'mouse') return;
    img.style.transform = 'translate(' + (event.clientX / innerWidth - .5)*4 +
      '%, ' + (event.clientY / innerHeight - .5)*4 + '%)';
  });

  function openFilm() {
    if (obstructed()) return;
    const scene = scenes[current];
    const id = scene.dataset.film;
    const film = window.FIRELIGHT_CONFIG?.video?.find(entry => entry.id === id);
    if (id === 'local') {
      const video = node('video');
      video.controls = true;
      video.playsInline = true;
      video.src = '/assets/aistudio/gemini_generated_video_8187ab76_068f61a2.mp4';
      panel('film',title(scene),video,node('p','readable','AI Studio sample'));
      video.play().catch(() => {});
    } else if (film?.embedUrl) {
      const player = node('iframe');
      player.title = film.title;
      player.allow = 'autoplay; fullscreen; picture-in-picture';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.src = film.embedUrl + '?autoplay=1&dnt=1';
      const info = node('p','readable',film.credits + ' · ');
      const link = node('a', '', film.watchUrl.includes('vimeo') ? 'Watch on Vimeo' : 'Watch on YouTube');
      link.href = film.watchUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      info.append(link);
      panel('film',film.title, player, info);
    } else {
      const work = node('a','cta-film-btn','Explore our work');
      work.href = '/work/';
      panel('film',title(scene),node('p','placeholder','Video placeholder — no film available yet'),work);
    }
  }

  controls.querySelector('.counter').addEventListener('click', () => {
    const directory = scenes.map((scene,i) => {
      const button = node('button','directory-link');
      button.append(node('span','',number(i+1)),title(scene));
      if (i === current) button.setAttribute('aria-current','true');
      button.addEventListener('click', () => {
        dialog.close();
        go(i);
      });
      return button;
    });
    panel('directory', 'Our Services', ...directory);
  });
  document.querySelector('#share').addEventListener('click', () => {
    const url = new URL(location.href);
    url.hash = scenes[current].id;
    const input = node('input');
    input.readOnly = true;
    input.value = url.href;
    input.setAttribute('aria-label','Service link');
    const copy = node('button','studio-secondary-btn','Copy link');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        copy.textContent = 'Copied';
      } catch {
        input.select();
        copy.textContent = 'Select and copy the link';
      }
    });
    panel('share','Share this service',input,node('p','readable',title(scenes[current])),copy);
  });
  const notes = {
    Terms: 'For project terms or permission to use a film, please contact Fire Light Films.',
    Privacy: 'The gallery loads images from this site. Playing a hosted film connects your browser to Vimeo or YouTube.',
    Cookies: 'This gallery does not set cookies. External video players may use cookies when you open a film.'
  };
  document.querySelectorAll('[data-info]').forEach(button => button.addEventListener('click', () => {
    const contact = node('a','readable','info@firelightfilms.com');
    contact.href = 'mailto:info@firelightfilms.com';
    panel('information',button.dataset.info,node('p','readable',notes[button.dataset.info]),contact);
  }));

  mount(current);
  settle(current);
  controls.querySelector('.total').textContent = number(scenes.length);
  controls.hidden = false;
  document.querySelectorAll('.service-footer [hidden]').forEach(el => { el.hidden = false; });
  document.body.classList.add('gallery');
  startDolly();
})();
