(() => {
  'use strict';

  const films = window.FIRELIGHT_CONFIG.video;
  const $ = selector => document.querySelector(selector);
  const stage = $('.showcase');
  const rail = $('.rail');
  const backdrops = $('.backdrops');
  const copy = $('.copy');
  const dialog = $('.screening');
  const play = $('.watch');
  const auto = $('.autoplay');
  const menu = $('#mobile-menu');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const ease = 'cubic-bezier(.65,0,.28,1)';
  const settle = 'cubic-bezier(.22,1,.36,1)';
  const wrap = i => (i + films.length) % films.length;

  // Card focal point, title break, and desktop crop (left, right, vertical focus).
  // Keep printed titles in the artwork clear of the live headings.
  const framing = {
    'video-01': [.74, 1, .19, 1, 1],
    'video-02': [.93, 2, .20, 1, 0],
    'video-03': [.44, 2, 0, .744, .12],
    'video-04': [.76, 2, .19, 1, .5],
    'video-05': [.78, 1, .16, 1, .02],
    'video-06': [.10, 3, 0, .76, 0],
    'video-07': [.46, 1, 0, .72, .96],
    'video-08': [.68, 1, .17, 1, .14]
  };
  const focus = i => framing[films[i].id]?.[0] ?? .5;
  let current = 0;
  let moving = false;
  let paused = reduced.matches;
  let clock;
  let pointerOverCards = false;
  let keyboardFocus = false;
  let touch;

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function titleLines(i) {
    const words = films[i].title.split(' ');
    const split = framing[films[i].id]?.[1] ?? Math.ceil(words.length / 2);
    return [words.slice(0, split).join(' '), words.slice(split).join(' ')].filter(Boolean);
  }

  function artwork(src) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.src = src;
    return img;
  }

  const cards = films.map((film, i) => {
    const card = element('button', 'preview');
    card.type = 'button';
    card.style.setProperty('--focus', focus(i) * 100 + '%');
    card.setAttribute('aria-label', 'Show ' + film.title);
    const caption = element('span', 'preview-text');
    const title = element('span', 'mini-title card-title');
    for (const line of titleLines(i)) title.append(element('span', '', line));
    caption.append(element('span', 'mini-tag slide-counter', film.tag), title);
    card.append(artwork(film.thumb), caption);
    card.addEventListener('click', () => change(i));
    rail.append(card);
    return card;
  });

  function arrange() {
    cards.forEach((card, i) => {
      const slot = wrap(i - current) - 1;
      card.hidden = slot < 0 || slot > 4;
      card.style.setProperty('--slot', slot);
    });
    // Use the resting positions, even during a slide or orientation change.
    const visibleWidth = rail.clientWidth;
    for (const card of cards) {
      if (!card.hidden) card.inert = card.offsetLeft >= visibleWidth - 20;
    }
  }

  function createCover(i) {
    const layer = element('div', 'cover');
    layer.dataset.art = films[i].id;
    layer.append(artwork(films[i].backdrop), element('div', 'shade'));
    return layer;
  }

  // Position the source at its natural aspect ratio. The card and full-size
  // frame share one focal point, even when the viewport changes shape.
  function fit(layer, i) {
    const img = layer.firstElementChild;
    const aspect = img.naturalWidth / img.naturalHeight || 16 / 9;
    const [, , left, right, vertical] = framing[films[i].id] ?? [0, 0, 0, 1, .5];
    const width = Math.max(stage.clientWidth / (right - left), stage.clientHeight * aspect);
    const height = width / aspect;
    const x = portrait.matches
      ? (stage.clientWidth - width) * focus(i)
      : (stage.clientWidth - width * (right - left)) * focus(i) - width * left;
    const y = (stage.clientHeight - height) * vertical;
    Object.assign(img.style, {
      left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px'
    });
    return { width, height, x, y };
  }

  let active = createCover(current);
  backdrops.append(active);
  fit(active, current);
  active.firstElementChild.addEventListener('load', () => fit(active, current), { once: true });

  function reveal(el, from, duration, delay = 0, easing = settle) {
    return el.animate([from, { transform: 'none', opacity: 1 }], {
      duration, delay, easing, fill: 'backwards'
    });
  }

  function renderText(delay = 0) {
    const film = films[current];
    const heading = element('h1', 'film-title');
    heading.setAttribute('aria-label', film.title);
    const category = element('div', 'category eyebrow');
    category.append(element('span', 'studio-label', 'Firelight Films'), film.tag);
    const description = element('p', 'synopsis route-lead', film.desc);
    titleLines(current).forEach((line, index) => {
      const mask = element('span', 'title-line');
      mask.append(element(index ? 'em' : 'span', '', line));
      heading.append(mask);
    });
    copy.replaceChildren(category, heading, description);
    play.setAttribute('aria-label', 'Play film: ' + film.title);
    const number = element('span', '', String(current + 1).padStart(2, '0'));
    $('.number').replaceChildren(number);
    $('.track span').style.transform = 'scaleX(' + (current + 1) / films.length + ')';
    if (!delay) return;
    reveal(category, { opacity: 0, transform: 'translateY(18px)' }, 400, delay);
    heading.querySelectorAll('.title-line > *').forEach((line, i) => {
      reveal(line, { transform: 'translateY(132%)' }, 485, delay + 35 + i * 75);
    });
    reveal(description, { opacity: 0, transform: 'translateY(24px)' }, 440, delay + 140);
    reveal($('.actions'), { opacity: 0, transform: 'translateY(14px)' }, 375, delay + 215);
    reveal(number, { transform: 'translateY(105%)' }, 450);
  }

  function updateClock() {
    auto.classList.toggle('paused', paused);
    auto.title = paused ? 'Resume slideshow' : 'Pause slideshow';
    auto.setAttribute('aria-label', auto.title);
    if (!clock || moving) return;
    const stop = paused || document.hidden || dialog.open || !menu.hidden || keyboardFocus || pointerOverCards || touch;
    if (stop) clock.pause();
    else clock.play();
  }

  function restartClock() {
    clock?.cancel();
    clock = $('.timer').animate([{transform: 'scaleX(0)'}, {transform: 'scaleX(1)'}],
      {duration: 3200, fill: 'both'});
    clock.onfinish = () => change(wrap(current + 1), false, true);
    updateClock();
  }

  // Move the crop and scale the picture separately. This avoids stretching a
  // vertical card into a landscape photo as it opens behind the remaining rail.
  function expand(layer, i, rect, reverse) {
    const img = layer.firstElementChild;
    const box = fit(layer, i);
    const ratio = Math.max(rect.width / box.width, rect.height / box.height);
    const x = rect.left + (rect.width - box.width * ratio) * focus(i) - box.x;
    const y = rect.top + (rect.height - box.height * ratio) * .5 - box.y;
    const clip = 'inset(' + [rect.top, stage.clientWidth - rect.right,
      stage.clientHeight - rect.bottom, rect.left].map(v => v + 'px').join(' ') +
      ' round ' + getComputedStyle(cards[i]).borderRadius + ')';
    const timing = {duration: 710, easing: ease, direction: reverse ? 'reverse' : 'normal', fill: 'both'};
    layer.animate([{clipPath: clip}, {clipPath: 'inset(0px 0px 0px 0px round 0px)'}], timing);
    img.animate([{transform: 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + ratio + ')'},
      {transform:'none'}], timing);
    layer.lastElementChild.animate([{opacity:0}, {opacity:1}], timing);
  }

  async function change(next, reverse = false, automatic = false) {
    if (moving || dialog.open || !menu.hidden || current === next) return;
    moving = true;
    clock?.cancel();
    const previous = current;
    const old = active;
    const target = cards[next];
    const rect = target.getBoundingClientRect();
    const origin = cards[wrap(previous + 1)].getBoundingClientRect();
    const wasFocused = rail.contains(document.activeElement);
    // Keep keyboard navigation in the same order as the visible posters.
    if (reverse) rail.prepend(target);
    else for (let i = previous; i !== next; i = wrap(i + 1)) rail.append(cards[i]);
    current = next;
    active = createCover(next);
    if (reverse) backdrops.prepend(active);
    else backdrops.append(active);
    fit(active, next);
    arrange();

    if (reduced.matches) {
      old.remove();
      renderText();
    } else {
      const first = cards[wrap(current + 1)];
      if (reverse) {
        first.style.visibility = 'hidden';
        expand(old, previous, first.getBoundingClientRect(), true);
      } else {
        expand(active, next, rect.width ? rect : origin, false);
        old.animate([{opacity:1},{opacity:.05}], {duration:620,easing:ease,fill:'both'});
      }
      const step = cards[wrap(current + 2)].offsetLeft;
      const distance = reverse ? -step : step * Math.min(wrap(next - previous), 4);
      for (const card of cards) {
        if (!card.hidden && !(reverse && card === first)) {
          reveal(card, {transform:'translate3d(' + distance + 'px,0,0)'}, 670, 105, ease);
        }
      }
      const fade = $('.spotlight').animate([
        {opacity:1,transform:'none'}, {opacity:0,transform:'translateX(-8vw)'}
      ], {duration:365, easing:'ease-in', fill:'forwards'});
      $('.number span').animate([{transform:'none'},{transform:'translateY(-110%)'}], {duration:365});
      await fade.finished;
      renderText(110);
      fade.cancel();
      // Once the crop covers the screen, retire the old artwork and all
      // temporary animation styles so resizing has no stale pixel coordinates.
      await Promise.all(stage.getAnimations({subtree:true}).map(a => a.finished.catch(() => {})));
      first.style.visibility = '';
      old.remove();
      active.getAnimations({subtree:true}).forEach(a => a.cancel());
      fit(active, current);
    }
    if (wasFocused && (document.activeElement === document.body || rail.contains(document.activeElement))) {
      cards[wrap(current + 1)].focus({preventScroll:true});
    }
    if (!automatic) $('.announcer').textContent = films[current].title + ', film ' + (current + 1) + ' of ' + films.length;
    moving = false;
    restartClock();
  }

  const advance = dir => change(wrap(current + dir), dir < 0);
  $('.previous').addEventListener('click', () => advance(-1));
  $('.next').addEventListener('click', () => advance(1));
  auto.addEventListener('click', () => {
    paused = !paused;
    keyboardFocus = false;
    updateClock();
  });
  play.addEventListener('click', () => {
    const film = films[current];
    if (moving && $('.film-title').getAttribute('aria-label') !== film.title) return;
    const frame = document.createElement('iframe');
    frame.title = film.title;
    frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    frame.allowFullscreen = true;
    frame.src = film.embedUrl + '?autoplay=1&playsinline=1';
    $('#screening-title').textContent = film.title;
    $('.credits').textContent = film.credits;
    $('.external').href = film.watchUrl;
    $('.external').textContent = 'Watch on ' + (film.watchUrl.includes('vimeo.com') ? 'Vimeo' : 'YouTube') + ' ↗';
    $('.player').replaceChildren(frame);
    dialog.showModal();
    updateClock();
  });
  $('.close-film').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { $('.player').replaceChildren(); updateClock(); });

  document.addEventListener('keydown', e => {
    if (dialog.open || !menu.hidden || e.altKey || e.metaKey || e.ctrlKey) return;
    if (['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) advance(['ArrowRight','ArrowDown'].includes(e.key) ? 1 : -1);
    }
  });
  let wheelTotal = 0;
  let lastWheel = 0;
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey || dialog.open || !menu.hidden) return;
    if (e.timeStamp - lastWheel > 180) wheelTotal = 0;
    lastWheel = e.timeStamp;
    if (moving) { wheelTotal = 0; return; }
    wheelTotal += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 20 : 1);
    if (Math.abs(wheelTotal) >= 42) { advance(Math.sign(wheelTotal)); wheelTotal = 0; }
  }, {passive:true});
  stage.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
    updateClock();
  }, {passive:true});
  function endTouch(e) {
    if (!touch) return;
    const dx = touch.clientX - e.changedTouches[0].clientX;
    const dy = touch.clientY - e.changedTouches[0].clientY;
    touch = null;
    if (e.type === 'touchend' && Math.max(Math.abs(dx),Math.abs(dy)) > 42) {
      advance(Math.sign(Math.abs(dx) > Math.abs(dy) ? dx : dy));
    }
    updateClock();
  }
  stage.addEventListener('touchend', endTouch);
  stage.addEventListener('touchcancel', endTouch);
  rail.addEventListener('pointerenter', e => {
    pointerOverCards = e.pointerType === 'mouse';
    updateClock();
  });
  rail.addEventListener('pointerleave', () => { pointerOverCards = false; updateClock(); });
  document.addEventListener('focusin', e => {
    keyboardFocus = stage.contains(e.target) && e.target.matches('button:focus-visible');
    updateClock();
  });
  document.addEventListener('visibilitychange', updateClock);
  new MutationObserver(updateClock).observe(menu, {attributes:true, attributeFilter:['hidden']});
  reduced.addEventListener('change', () => { paused = reduced.matches; updateClock(); });
  new ResizeObserver(() => { fit(active, current); arrange(); }).observe(stage);

  renderText(reduced.matches ? 0 : 80);
  arrange();
  if (!reduced.matches) {
    cards.forEach((card, i) => {
      if (!card.hidden) reveal(card, {opacity:0, transform:'translateX(9vw)'}, 600, 100 + i * 75);
    });
  }
  restartClock();
})();
