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

/* ── Delivered versus worth it: more output feeds both heaps, better choices move leaves from one to the other ── */
{
  const section = $('.worth');
  const ground = $('.ground');
  const made = $('#made');
  const odds = $('#odds');
  const ODDS = [10, 8, 6, 5, 4, 3, 2]; // one in this many makes a customer better off
  const QUARTERS = 4;
  const MOST = Number(made.max) * QUARTERS; // one leaf for each feature shipped in a year
  const heaps = { good: { seed: 3, leaves: [] }, rest: { seed: 7, leaves: [] } };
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
    const text = $('.worth-text', section).getBoundingClientRect();
    const left = wide ? text.right - section.getBoundingClientRect().left : 0; // on wide screens the heaps lie beside the text
    const free = w - left;
    const base = wide ? Math.min(free * 0.78, 660) : Math.min(w * 0.82, 440);
    const peak = wide ? Math.min(h * 0.58, 480) : 215;
    f.size = wide ? 36 : 25;
    heaps.good.at = left + free * 0.24;
    heaps.rest.at = left + free * 0.68;
    ground.style.setProperty('--good-x', `${heaps.good.at}px`);
    ground.style.setProperty('--rest-x', `${heaps.rest.at}px`);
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
    const ceiling = field.w >= 960 ? 0 : field.h - 215; // on a phone, start below the text
    for (let k = 0; leaves.length < count; k++) {
      const i = leaves.length;
      const spot = heap.spots[i];
      const leaf = field.add({ place: () => [heap.spots[i].x, heap.spots[i].y], scale: spot.scale, rot: spot.rot, flat: spot.flat });
      field.fall(leaf, { from: [spot.x + between(-60, 60), Math.max(ceiling, spot.y - between(200, 420))], delay: k * pace });
      leaves.push(leaf);
    }
    for (let k = 0; leaves.length > count; k++) {
      field.blow(leaves.pop(), { dir: heap === heaps.rest ? -1 : 1, delay: k * pace * 0.6 });
    }
  };

  // Screen readers get the outcome once the dragging stops.
  const status = $('#worth-status');
  let saying = 0;
  const say = () => {
    clearTimeout(saying);
    saying = setTimeout(() => { status.textContent = $('.outcome', section).textContent; }, 700);
  };

  const update = () => {
    const total = made.value * QUARTERS;
    const good = Math.round(total / ODDS[odds.value]);
    const texts = { made: `${made.value} features`, odds: `1 in ${ODDS[odds.value]}`, good: `${good}`, rest: `${total - good}` };
    for (const dial of [made, odds]) {
      dial.style.setProperty('--p', (dial.value - dial.min) / (dial.max - dial.min));
      dial.setAttribute('aria-valuetext', texts[dial.id]);
    }
    for (const el of $$('[data-show]')) show(el, texts[el.dataset.show]);
    if (!started) return;
    setHeap(heaps.good, good);
    setHeap(heaps.rest, total - good);
  };

  for (const dial of [made, odds]) {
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
  whenSeen($('.outcome', section), () => { started = true; field.resize(); update(); }, 0.1);
}

/* ── Measure the right things: resolve the three comments and the numbers they mark fall away ── */
{
  const report = $('#report');
  const body = $('.report-body', report);
  const entries = $$('.entry', report);
  const notes = $$('.note', report);
  const result = $('.report-result', report);
  const total = $('#report-total');
  const status = $('#report-status');
  const field = new LeafField($('.leaves', report), { colors: PALES, edge: GREEN, size: 28 });
  field.listen(report);

  const left = () => entries.filter((entry) => !entry.hidden && !entry.classList.contains('leaving')).length;

  // A few leaves come loose along the words of an entry.
  const shed = (entry, i) => {
    const origin = field.canvas.getBoundingClientRect();
    const box = $('.what', entry).getBoundingClientRect();
    const text = $('.what', entry).textContent;
    for (let n = 0; n < Math.ceil(text.length / 6); n++) {
      const x = box.left - origin.left + Math.random() * Math.min(box.width, text.length * 10);
      const u = Math.min(0.97, Math.max(0.03, x / field.w + between(-0.1, 0.55)));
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
    const button = $('button', note);
    if (button.disabled) return;
    button.disabled = true;
    body.style.minHeight = `${body.offsetHeight}px`; // the space that opens up stays open

    const cut = entries.filter((entry) => entry.dataset.cut === note.dataset.finding);
    cut.forEach((entry, i) => {
      shed(entry, i);
      entry.classList.add('leaving');
      if (calm.matches) return;
      $('.row', entry).animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${between(6, 24)}px, ${between(20, 38)}px) rotate(${between(-2, 4)}deg)`, opacity: 0 },
      ], { duration: 440, delay: i * 90, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });
    });
    show(total, `${left()} numbers`);
    status.textContent = `${cut.length} numbers removed, ${left()} left.`;

    if (!calm.matches) {
      note.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      await wait(240 + cut.length * 60);
    }
    await Promise.all(cut.map(fold));
    for (const entry of cut) {
      entry.hidden = true;
      for (const animation of entry.getAnimations({ subtree: true })) animation.cancel();
    }

    const next = notes.find((n) => !$('button', n).disabled);
    if (next) {
      if (document.activeElement === document.body || document.activeElement === button) $('button', next).focus({ preventScroll: true });
      return;
    }
    if (notes.some((n) => !n.closest('.entry').hidden)) return; // another comment is still folding away and will finish this
    result.hidden = false;
    status.textContent = $('p', result).textContent;
    if (!calm.matches) result.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    $('button', result).focus({ preventScroll: true });
  };

  const reset = () => {
    for (const leaf of field.leaves) field.blow(leaf, { dir: 1, delay: Math.random() * 0.2 });
    for (const entry of entries) {
      entry.hidden = false;
      entry.classList.remove('leaving');
    }
    for (const note of notes) $('button', note).disabled = false;
    result.hidden = true;
    body.style.minHeight = '';
    status.textContent = '';
    show(total, `${left()} numbers`);
    if (!calm.matches) $('.entries', report).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    $('button', notes[0]).focus({ preventScroll: true });
  };

  for (const note of notes) $('button', note).addEventListener('click', () => resolve(note));
  $('button', result).addEventListener('click', reset);
}

/* ── Choose what's worth making: 24 ideas fall until a question stops them ── */
{
  const area = $('.ideas-field');
  const questions = $$('.question', area);
  const result = $('#ideas-result');
  const STOPS = [9, 6, 5]; // how many ideas each question stops
  const TOTAL = 24;
  const MADE = questions.length;
  const field = new LeafField($('.leaves', area), { colors: GREENS, edge: PAPER, onlayout: (f) => { f.size = f.w < 520 ? 25 : 32; } });
  field.listen(area);

  const isOn = (question) => $('button', question).getAttribute('aria-checked') === 'true';

  // Each idea knows which question would stop it, and has its own spot there and among what gets made.
  const ideas = [];
  STOPS.forEach((count, question) => {
    for (let i = 0; i < count; i++) ideas.push({ question, u: (i + 0.5) / count });
  });
  while (ideas.length < TOTAL) ideas.push({ question: MADE });
  ideas.forEach((idea, i) => { idea.made = ((i * 7) % TOTAL + 0.5) / TOTAL; });

  const spot = (idea, level) => {
    const made = level === MADE;
    const nudge = between(-0.02, 0.02);
    const lift = between(7, made ? 21 : 16);
    return (w) => {
      // Stay clear of the labels on the left.
      const from = made ? Math.max(116, w * 0.3) : Math.max(236, w * 0.38);
      const u = made ? idea.made : idea.u;
      const floor = made ? area.clientHeight : questions[level].offsetTop + questions[level].offsetHeight;
      return [from + (u + nudge) * (w - from - 16), floor - lift];
    };
  };

  const send = (idea, delay) => {
    const level = idea.question < MADE && isOn(questions[idea.question]) ? idea.question : MADE;
    idea.leaf = field.add({ place: spot(idea, level), flat: between(0.6, 0.95) });
    field.fall(idea.leaf, { from: [idea.leaf.x + between(-40, 40), -20], delay });
  };

  const report = () => {
    const wasted = ideas.filter((idea) => idea.question < MADE && !isOn(questions[idea.question])).length;
    const made = wasted + ideas.filter((idea) => idea.question === MADE).length;
    if (!wasted) result.textContent = `${made} of ${TOTAL} get made, and you’ll know whether they worked.`;
    else result.textContent = `${made === TOTAL ? `All ${TOTAL}` : `${made} of ${TOTAL}`} get made. ${wasted} of them weren’t worth it.`;
  };

  let started = false;
  whenSeen(area, () => {
    started = true;
    field.resize();
    ideas.map((idea) => [Math.random(), idea]).sort((a, b) => a[0] - b[0]).forEach(([, idea], i) => send(idea, i * 0.06));
  }, 0.4);

  questions.forEach((question, index) => {
    const button = $('button', question);
    button.addEventListener('click', () => {
      const on = !isOn(question);
      button.setAttribute('aria-checked', on);
      report();
      if (!started) return;
      ideas.filter((idea) => idea.question === index).forEach((idea, i) => {
        const { leaf } = idea;
        if (on) {
          field.blow(leaf, { dir: 1, delay: i * 0.03 });
          send(idea, 0.25 + i * 0.06);
        } else {
          const from = [leaf.px ?? leaf.x, leaf.py ?? leaf.y];
          leaf.place = spot(idea, MADE);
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
