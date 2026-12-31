const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const root = document.documentElement;

const GREENS = ['#0B3D2E', '#134D3A', '#1D5C47', '#0B3D2E'];
const PALES = ['#F5F5F0', '#E3EAE1', '#CDDCD2', '#F5F5F0'];
const PAPER = '#F5F5F0';
const GREEN = '#0B3D2E';

/* ── Header and menu ── */
{
  const header = $('.site-header');
  const toggle = $('.menu-toggle');
  const nav = $('.site-nav');
  const behind = [$('main'), $('.site-footer')];

  const onscroll = () => header.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onscroll, { passive: true });
  onscroll();

  const setMenu = (open) => {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', open);
    for (const el of behind) el.inert = open;
  };
  toggle.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 48em)').addEventListener('change', () => setMenu(false));
}

/* ── Hero: the headline is cut back to what matters, and every cut word falls as leaves ── */
{
  const hero = $('.hero');
  const title = $('h1', hero);
  const claims = $$('.claim', title);
  const answer = $('.answer', title);
  const foot = $('.hero-foot', hero);
  const field = new LeafField($('.leaves', hero), { colors: GREENS, edge: PAPER, size: 34 });
  field.listen(hero);

  // For each sentence, the words of its draft and whether each one survives.
  const drafts = claims.map((claim) => {
    const kept = claim.textContent.trim().split(/\s+/);
    let next = 0;
    return claim.dataset.draft.split(' ').map((word) => {
      const keep = word === kept[next];
      if (keep) next += 1;
      return { word, keep };
    });
  });

  // Leaves lie along the bottom edge, drifting right of where they started.
  const drop = (x, y, delay) => {
    const u = Math.min(0.985, Math.max(0.015, x / field.w + between(-0.06, 0.42)));
    const lift = between(4, 17);
    const leaf = field.add({ place: (w, h) => [u * w, h - lift], flat: between(0.55, 0.9) });
    field.fall(leaf, { from: [x, y], delay });
  };

  const wordBoxes = (node) => {
    const text = node.firstChild;
    const range = document.createRange();
    return [...text.data.matchAll(/\S+/g)].map((m) => {
      range.setStart(text, m.index);
      range.setEnd(text, m.index + m[0].length);
      return range.getBoundingClientRect();
    });
  };

  const settle = () => {
    // Without the animation, the leaves are simply already there.
    field.resize();
    const cut = drafts.flat().filter((d) => !d.keep).flatMap((d) => Array(Math.ceil(d.word.length / 4)).fill(0));
    for (const _ of cut) drop(between(0.05, 0.6) * field.w, 0, 0);
    for (const leaf of field.leaves) leaf.mode = 'rest';
  };

  const prune = async () => {
    let stopped = false;
    const running = [];
    const play = (el, frames, options) => {
      const animation = el.animate(frames, { fill: 'both', ...options });
      running.push(animation);
      return animation;
    };

    title.classList.add('pruning');
    const draft = document.createElement('span');
    draft.className = 'draft';
    draft.setAttribute('aria-hidden', 'true');
    const words = drafts.flatMap((sentence) => {
      const line = document.createElement('span');
      line.className = 'draft-line';
      draft.append(line);
      return sentence.map(({ word, keep }) => {
        const span = document.createElement('span');
        span.textContent = word;
        span.style.opacity = 0;
        line.append(span, ' ');
        return { span, keep };
      });
    });
    title.append(draft);

    // Everything below starts lower, to make room for the longer draft.
    const room = Math.max(0, draft.getBoundingClientRect().bottom - answer.getBoundingClientRect().bottom);
    const lowered = play(foot, [{ transform: `translateY(${room}px)` }, { transform: 'none' }], { duration: 800, easing: 'cubic-bezier(0.65, 0, 0.2, 1)' });
    lowered.pause();

    // Turning the phone moves every word, so go straight to the finished headline.
    const width = window.innerWidth;
    const turned = () => { if (window.innerWidth !== width) end(); };
    window.addEventListener('resize', turned);
    const end = () => {
      if (stopped) return;
      stopped = true;
      window.removeEventListener('resize', turned);
      for (const animation of running) animation.cancel();
      draft.remove();
      title.classList.remove('pruning');
      if (!field.leaves.length) settle();
    };

    // 1. The draft streams in, word by word.
    for (const { span } of words) {
      span.style.opacity = 1;
      await wait(38);
    }
    await wait(380);
    if (stopped) return;

    // 2. The words that add nothing are struck.
    const cuts = words.filter((w) => !w.keep);
    for (const { span } of cuts) {
      span.classList.add('struck');
      await wait(48);
    }
    await wait(280);
    if (stopped) return;

    // 3. They break up and fall as leaves.
    const origin = field.canvas.getBoundingClientRect();
    cuts.forEach(({ span }, i) => {
      const box = span.getBoundingClientRect();
      const letters = [...span.textContent];
      span.textContent = '';
      span.classList.add('cut');
      letters.forEach((letter, j) => {
        const bit = document.createElement('span');
        bit.textContent = letter;
        span.append(bit);
        play(bit, [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${between(-0.3, 0.5)}em, ${between(0.5, 1.3)}em) rotate(${between(-80, 80)}deg) scale(0.6)`, opacity: 0 },
        ], { duration: between(380, 640), delay: i * 45 + j * 10, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' });
        if (j % 4 === 0) {
          const x = box.left - origin.left + ((j + between(0.5, 3)) / letters.length) * box.width;
          drop(Math.min(x, box.right - origin.left), box.top - origin.top + box.height * between(0.5, 0.8), 0.12 + i * 0.045 + j * 0.01);
        }
      });
    });
    await wait(200);
    if (stopped) return;

    // 4. What is left closes up into the sentence it should have been.
    const targets = claims.flatMap(wordBoxes);
    const moves = words.filter((w) => w.keep).map(({ span }, i) => {
      const range = document.createRange();
      range.selectNodeContents(span);
      const now = range.getBoundingClientRect();
      const to = targets[i];
      return play(span, [
        { transform: 'none' },
        { transform: `translate(${to.left - now.left}px, ${to.top - now.top}px)` },
      ], { duration: 600, delay: i * 30, easing: 'cubic-bezier(0.65, 0, 0.2, 1)' });
    });
    lowered.play();
    await Promise.all(moves.map((m) => m.finished)).catch(() => {});
    if (stopped) return;
    end();
    answer.animate([
      { opacity: 0, transform: 'translateY(0.18em)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };

  const fontReady = Promise.race([document.fonts.load('1em "Instrument Serif"', 'AI'), wait(1500)]);
  fontReady.then(() => {
    const skip = calm.matches || document.hidden || window.scrollY > 80 || !document.fonts.check('1em "Instrument Serif"');
    if (skip) settle();
    else { field.resize(); prune(); }
    root.classList.add('headline-ready');
  });
}

/* ── Run something once, when an element is well into view ── */
const whenSeen = (el, run, threshold = 0.35) => {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    run();
  }, { threshold });
  observer.observe(el);
};

/* ── Set a value, with a small nudge so the eye catches what changed ── */
const show = (el, text) => {
  if (el.textContent === text) return;
  el.textContent = text;
  if (!calm.matches) el.animate([{ opacity: 0.2, transform: 'translateY(0.22em)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
};
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/* ── Work versus waiting: AI shrinks the small heap, fewer desks shrink the large one ── */
{
  const section = $('.waiting');
  const ground = $('.ground');
  const speed = $('#speed');
  const desks = $('#desks');
  const WORK = 6 * 60; // minutes of work in the request
  const DAY = 8 * 60;
  const DAYS_PER_DESK = 2;
  const LEAF = 15; // minutes
  const MOST = (Number(desks.max) * DAYS_PER_DESK * DAY) / LEAF;
  const heaps = { work: { seed: 3, leaves: [] }, waiting: { seed: 7, leaves: [] } };
  let started = false;

  // Same random numbers every time, so a heap keeps its shape when the page is resized.
  const seeded = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // A heap grows the way a real one does: every new leaf lands somewhere on its current surface.
  // Both heaps use the same scale, so their sizes can be compared.
  const stack = (f) => {
    const { w, h } = f;
    const wide = w >= 960;
    const side = parseFloat(getComputedStyle($('.wrap', section)).paddingLeft);
    const base = wide ? Math.min(w * 0.46, 680) : Math.min(w * 0.8, 420);
    const peak = wide ? Math.min(h * 0.56, 440) : 215;
    f.size = wide ? 34 : 24;
    heaps.work.at = side + base / 8;
    heaps.waiting.at = wide ? w - side - base * 0.44 : w * 0.6;
    heaps.work.room = wide ? 150 : 215;
    heaps.waiting.room = wide ? h : 215;
    ground.style.setProperty('--waiting-x', `${heaps.waiting.at}px`);
    for (const heap of Object.values(heaps)) {
      const random = seeded(heap.seed);
      heap.spots = Array.from({ length: MOST }, (_, i) => {
        const grown = Math.sqrt((i + 1) / MOST);
        const across = random() * 2 - 1;
        return {
          x: heap.at + across * grown * base / 2 + (random() - 0.5) * f.size * 0.8,
          y: h - peak * grown * (0.5 + 0.5 * Math.cos(Math.PI * across)) - f.size * (0.12 + random() * 0.3),
          scale: 0.8 + random() * 0.45,
          rot: random() * 6.28,
          flat: 0.62 + random() * 0.38,
        };
      });
      heap.leaves.forEach((leaf, i) => { leaf.scale = heap.spots[i].scale; });
    }
  };

  const field = new LeafField($('.leaves', section), { colors: PALES, edge: GREEN, onlayout: stack });
  field.listen(section);

  const setHeap = (heap, count) => {
    const { leaves } = heap;
    const pace = Math.min(0.014, 1.1 / Math.abs(count - leaves.length));
    for (let k = 0; leaves.length < count; k++) {
      const i = leaves.length;
      const spot = heap.spots[i];
      const leaf = field.add({ place: () => [heap.spots[i].x, heap.spots[i].y], scale: spot.scale, rot: spot.rot, flat: spot.flat });
      const ceiling = field.h - heap.room; // start below any text that stands above this heap
      field.fall(leaf, { from: [spot.x + between(-60, 60), Math.max(ceiling, spot.y - between(200, 420))], delay: k * pace });
      leaves.push(leaf);
    }
    for (let k = 0; leaves.length > count; k++) {
      field.blow(leaves.pop(), { dir: Math.random() < 0.75 ? 1 : -1, delay: k * pace * 0.6 });
    }
  };

  const length = (minutes) => (minutes % 60 === 0 ? plural(minutes / 60, 'hour') : `${Math.round(minutes)} minutes`);

  // Screen readers get the outcome once the dragging stops.
  const status = $('#waiting-status');
  let saying = 0;
  const say = () => {
    clearTimeout(saying);
    saying = setTimeout(() => { status.textContent = $('.outcome > :not([hidden])').textContent; }, 700);
  };

  const update = () => {
    const work = WORK / speed.value;
    const days = desks.value * DAYS_PER_DESK;
    const texts = {
      work: length(work),
      days: days ? plural(days, 'day') : 'none',
      desks: days ? plural(Number(desks.value), 'desk') : 'no desks',
      each: [' at all', ' and waits two days there'][desks.value] ?? ' and waits two days at each',
    };
    for (const dial of [speed, desks]) dial.style.setProperty('--p', (dial.value - dial.min) / (dial.max - dial.min));
    speed.setAttribute('aria-valuetext', texts.work);
    desks.setAttribute('aria-valuetext', texts.desks);
    for (const el of $$('[data-show]')) show(el, texts[el.dataset.show]);
    $('#outcome-wait').hidden = days === 0;
    $('#outcome-none').hidden = days > 0;
    if (!started) return;
    setHeap(heaps.work, Math.max(1, Math.round(work / LEAF)));
    setHeap(heaps.waiting, (days * DAY) / LEAF);
  };

  for (const dial of [speed, desks]) {
    let last = Number(dial.value);
    let rest = 0;
    dial.addEventListener('input', () => {
      const span = dial.max - dial.min;
      const lean = Math.max(-55, Math.min(55, ((dial.value - last) / span) * 240));
      last = Number(dial.value);
      dial.style.setProperty('--tilt', `${lean}deg`);
      clearTimeout(rest);
      rest = setTimeout(() => dial.style.setProperty('--tilt', '0deg'), 110);
      update();
      say();
    });
  }
  update();
  whenSeen($('.outcome'), () => { started = true; field.resize(); update(); }, 0.1);
}

/* ── Cut the steps: resolve the three comments and the steps they mark fall away ── */
{
  const demo = $('#process');
  const body = $('.process-body', demo);
  const steps = $$('.step', demo);
  const notes = $$('.note', demo);
  const result = $('.process-result', demo);
  const total = $('#process-total');
  const status = $('#process-status');
  const field = new LeafField($('.leaves', demo), { colors: PALES, edge: GREEN, size: 28 });
  field.listen(demo);

  const wording = new Map(steps.map((step) => [step, $('.what', step).textContent]));
  const left = () => steps.filter((step) => !step.hidden && !step.classList.contains('leaving'));
  const tally = () => {
    const days = left().reduce((sum, step) => sum + Number(step.dataset.days ?? 0), 0);
    show(total, `${plural(left().length, 'step')}, ${plural(days, 'day')}`);
  };

  // A few leaves come loose along the words of a step.
  const shed = (step, i) => {
    const origin = field.canvas.getBoundingClientRect();
    const box = $('.what', step).getBoundingClientRect();
    const text = $('.what', step).textContent;
    for (let n = 0; n < Math.ceil(text.length / 7); n++) {
      const x = box.left - origin.left + Math.random() * Math.min(box.width, text.length * 10);
      const u = Math.min(0.97, Math.max(0.03, x / field.w + between(-0.1, 0.45)));
      const lift = between(4, 10 + field.leaves.length * 0.8);
      const leaf = field.add({ place: (w, h) => [u * w, h - lift], flat: between(0.6, 0.95) });
      field.fall(leaf, { from: [x, box.top - origin.top + box.height / 2], delay: 0.05 + i * 0.09 + n * 0.02 });
    }
  };

  const fold = (el) => {
    if (calm.matches) return Promise.resolve();
    return el.animate([{ height: `${el.offsetHeight}px` }, { height: 0 }], { duration: 520, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: 'forwards' }).finished;
  };

  const resolve = async (note) => {
    const name = note.dataset.finding;
    const button = $('button', note);
    if (button.disabled) return;
    button.disabled = true;
    body.style.minHeight = `${body.offsetHeight}px`; // the space that opens up stays open

    const cut = steps.filter((step) => step.dataset.cut === name);
    cut.forEach((step, i) => {
      shed(step, i);
      step.classList.add('leaving');
      if (calm.matches) return;
      $('.row', step).animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${between(6, 24)}px, ${between(20, 38)}px) rotate(${between(-2, 4)}deg)`, opacity: 0 },
      ], { duration: 440, delay: i * 90, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });
    });
    for (const step of steps.filter((s) => s.dataset[name])) {
      const what = $('.what', step);
      what.textContent = step.dataset[name];
      what.classList.add('fresh');
    }
    tally();
    status.textContent = `${plural(cut.length, 'step')} removed, ${left().length} left.`;

    if (!calm.matches) {
      note.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      await wait(240 + cut.length * 60);
    }
    await Promise.all(cut.map(fold));
    for (const step of cut) {
      step.hidden = true;
      for (const animation of step.getAnimations({ subtree: true })) animation.cancel();
    }

    const next = notes.find((n) => !$('button', n).disabled);
    if (next) {
      if (document.activeElement === document.body || document.activeElement === button) $('button', next).focus({ preventScroll: true });
      return;
    }
    if (notes.some((n) => !n.closest('.step').hidden)) return; // another comment is still folding away and will finish this
    result.hidden = false;
    status.textContent = $('p', result).textContent;
    if (!calm.matches) result.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    $('button', result).focus({ preventScroll: true });
  };

  const reset = () => {
    for (const leaf of field.leaves) field.blow(leaf, { dir: 1, delay: Math.random() * 0.2 });
    for (const [step, text] of wording) {
      step.hidden = false;
      step.classList.remove('leaving');
      $('.what', step).textContent = text;
      $('.what', step).classList.remove('fresh');
    }
    for (const note of notes) $('button', note).disabled = false;
    result.hidden = true;
    body.style.minHeight = '';
    status.textContent = '';
    tally();
    if (!calm.matches) $('.steps', demo).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    $('button', notes[0]).focus({ preventScroll: true });
  };

  for (const note of notes) $('button', note).addEventListener('click', () => resolve(note));
  $('button', result).addEventListener('click', reset);
}

/* ── Settle who decides: 24 requests fall until someone is allowed to decide them ── */
{
  const area = $('.levels-field');
  const levels = $$('.level', area);
  const result = $('#levels-result');
  const DECIDED = [10, 7, 4]; // how many requests each level can settle
  const TOTAL = 24;
  const TOP = levels.length;
  const field = new LeafField($('.leaves', area), { colors: GREENS, edge: PAPER, onlayout: (f) => { f.size = f.w < 520 ? 25 : 32; } });
  field.listen(area);

  const isOn = (level) => $('button', level).getAttribute('aria-checked') === 'true';

  // Each request knows which level can settle it, and has its own spot there and with the management team.
  const requests = [];
  DECIDED.forEach((count, level) => {
    for (let i = 0; i < count; i++) requests.push({ level, u: (i + 0.5) / count });
  });
  while (requests.length < TOTAL) requests.push({ level: TOP });
  requests.forEach((request, i) => { request.top = ((i * 7) % TOTAL + 0.5) / TOTAL; });

  const spot = (request, level) => {
    const atTop = level === TOP;
    const nudge = between(-0.02, 0.02);
    const lift = between(7, atTop ? 21 : 16);
    return (w) => {
      // Stay clear of the labels on the left.
      const from = atTop ? Math.max(160, w * 0.3) : Math.max(213, w * 0.38);
      const u = atTop ? request.top : request.u;
      const floor = atTop ? area.clientHeight : levels[level].offsetTop + levels[level].offsetHeight;
      return [from + (u + nudge) * (w - from - 16), floor - lift];
    };
  };

  const send = (request, delay) => {
    const level = request.level < TOP && isOn(levels[request.level]) ? request.level : TOP;
    request.leaf = field.add({ place: spot(request, level), flat: between(0.6, 0.95) });
    field.fall(request.leaf, { from: [request.leaf.x + between(-40, 40), -20], delay });
  };

  const report = () => {
    const waiting = TOTAL - requests.filter((r) => r.level < TOP && isOn(levels[r.level])).length;
    result.textContent = waiting === TOTAL
      ? `All ${TOTAL} wait for the management team.`
      : `${waiting} of ${TOTAL} wait for the management team. The rest are already done.`;
  };

  let started = false;
  whenSeen(area, () => {
    started = true;
    field.resize();
    requests.map((r) => [Math.random(), r]).sort((a, b) => a[0] - b[0]).forEach(([, r], i) => send(r, i * 0.06));
  }, 0.4);

  levels.forEach((level, index) => {
    const button = $('button', level);
    button.addEventListener('click', () => {
      const on = !isOn(level);
      button.setAttribute('aria-checked', on);
      report();
      if (!started) return;
      requests.filter((r) => r.level === index).forEach((request, i) => {
        const { leaf } = request;
        if (on) {
          field.blow(leaf, { dir: 1, delay: i * 0.03 });
          send(request, 0.25 + i * 0.06);
        } else {
          const from = [leaf.px ?? leaf.x, leaf.py ?? leaf.y];
          leaf.place = spot(request, TOP);
          [leaf.x, leaf.y] = leaf.place(field.w, field.h);
          field.fall(leaf, { from, delay: 0.12 + i * 0.04, fade: false });
        }
      });
    });
  });
}

/* ── Old habits are struck out and new ones written in; our half of each pair inks in ── */
for (const row of $$('.shift > div, .pairs li')) whenSeen(row, () => row.classList.add('seen'), 0.9);

/* ── Contact: one leaf is left ── */
{
  const EMAIL = 'hello@laicalasse.com';
  const section = $('.contact');
  const field = new LeafField($('.leaves', section), {
    colors: [PAPER], edge: GREEN, onlayout: (f) => { f.size = f.w < 960 ? 104 : 220; },
  });
  field.listen(section);
  whenSeen($('.copy', section), () => {
    field.resize();
    const side = () => parseFloat(getComputedStyle($('.wrap', section)).paddingRight);
    const leaf = field.add({ place: (w, h) => [w - side() - field.size * 0.45, h - field.size * 0.385], scale: 1, rot: 0, flat: 1 });
    field.fall(leaf, { from: [leaf.x - field.size * 0.9, -field.size * 0.5], dim: true });
    if (leaf.mode === 'fall') Object.assign(leaf, { time: leaf.time + 0.8, sway: field.size * 0.5, turns: 1.5, spin: -0.5 });
  }, 0.5);

  const copy = $('.copy', section);
  let timer = 0;
  copy.addEventListener('click', async () => {
    copy.style.minWidth = `${copy.offsetWidth}px`;
    let label = 'Copied';
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      getSelection().selectAllChildren($('.mail a'));
      label = 'Address selected';
    }
    copy.textContent = label;
    copy.classList.add('done');
    clearTimeout(timer);
    timer = setTimeout(() => { copy.textContent = 'Copy address'; copy.classList.remove('done'); }, 2200);
  });
}

/* ── Mark the current section in the navigation ── */
{
  const links = $$('.nav-link');
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const link = links.find((l) => l.hash === `#${entry.target.id}`);
      if (entry.isIntersecting) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -54% 0px' });
  for (const link of links) observer.observe($(link.hash));
}
