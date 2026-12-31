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
  const claim = $('.claim', title);
  const answer = $('.answer', title);
  const foot = $('.hero-foot', hero);
  const field = new LeafField($('.leaves', hero), { colors: GREENS, edge: PAPER, size: 34 });
  field.listen(hero);

  const kept = claim.textContent.trim().split(/\s+/);
  const isKept = [];
  for (const word of claim.dataset.draft.split(' ')) isKept.push([word, word === kept[isKept.filter(([, k]) => k).length]]);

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
    const cut = isKept.filter(([, k]) => !k).flatMap(([word]) => Array(Math.ceil(word.length / 4)).fill(0));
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
    const words = isKept.map(([word, keep]) => {
      const span = document.createElement('span');
      span.textContent = word;
      span.style.opacity = 0;
      draft.append(span, ' ');
      return { span, keep };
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
    const targets = wordBoxes(claim);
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

/* ── Review backlog: one leaf for every change merged unread in a quarter ── */
{
  const section = $('.backlog');
  const opened = $('#opened');
  const reviewed = $('#reviewed');
  const WEEKS = 13;
  const MAX = WEEKS * Number(opened.max);
  const pile = [];
  let spots = [];
  let started = false;

  // Same random numbers every time, so the pile keeps its shape when the page is resized.
  const seeded = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // The heap grows the way a real one does: every new leaf lands somewhere on its current surface.
  const stack = (f) => {
    const { w, h } = f;
    const wide = w >= 960;
    const random = seeded(7);
    const middle = w * (wide ? 0.74 : 0.5);
    const base = wide ? Math.min(w * 0.6, 900) : w * 1.1;
    const peak = wide ? Math.min(h * 0.62, 600) : 235;
    f.size = wide ? 27 : 19;
    spots = Array.from({ length: MAX }, (_, i) => {
      const grown = Math.sqrt((i + 1) / MAX);
      const across = random() * 2 - 1;
      return {
        x: middle + across * grown * base / 2 + (random() - 0.5) * f.size,
        y: h - peak * grown * (0.5 + 0.5 * Math.cos(Math.PI * across)) - f.size * random() * 0.4,
        scale: 0.8 + random() * 0.45,
        rot: random() * 6.28,
        flat: 0.62 + random() * 0.38,
      };
    });
    pile.forEach((leaf, i) => { leaf.scale = spots[i].scale; });
  };

  const field = new LeafField($('.leaves', section), { colors: PALES, edge: GREEN, size: 19, onlayout: stack });
  field.listen(section);

  const setPile = (count) => {
    if (!field.w) return;
    const change = Math.abs(count - pile.length);
    const pace = Math.min(0.012, 1.1 / change);
    for (let k = 0; pile.length < count; k++) {
      const i = pile.length;
      const spot = spots[i];
      const leaf = field.add({ place: () => [spots[i].x, spots[i].y], scale: spot.scale, rot: spot.rot, flat: spot.flat });
      const ceiling = field.w >= 960 ? 0 : field.h - 290; // on a phone, stay below the text
      field.fall(leaf, { from: [spot.x + between(-70, 70), Math.max(ceiling, spot.y - between(200, 420))], delay: k * pace });
      pile.push(leaf);
    }
    for (let k = 0; pile.length > count; k++) {
      field.blow(pile.pop(), { dir: Math.random() < 0.75 ? 1 : -1, delay: k * pace * 0.6 });
    }
  };

  // Numbers roll to their new value instead of jumping.
  const counter = $('#backlog-count');
  let frame = 0;
  const roll = (to) => {
    cancelAnimationFrame(frame);
    const from = Number(counter.textContent);
    const start = performance.now();
    const tick = (now) => {
      const p = calm.matches ? 1 : Math.min((now - start) / 350, 1);
      counter.textContent = Math.round(from + (to - from) * (1 - (1 - p) ** 3));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  // Screen readers get the outcome once the dragging stops.
  const status = $('#backlog-status');
  let saying = 0;
  const say = (unread) => {
    clearTimeout(saying);
    saying = setTimeout(() => {
      status.textContent = unread
        ? $('#backlog-some').textContent
        : $('#backlog-none').textContent;
    }, 700);
  };

  const update = () => {
    for (const dial of [opened, reviewed]) {
      dial.style.setProperty('--p', (dial.value - dial.min) / (dial.max - dial.min));
      $(`#${dial.id}-value`).textContent = dial.value;
    }
    const unread = Math.max(0, opened.value - reviewed.value) * WEEKS;
    $('#backlog-some').hidden = unread === 0;
    $('#backlog-none').hidden = unread > 0;
    $('#backlog-caption').style.visibility = unread ? '' : 'hidden';
    if (unread) roll(unread);
    if (started) setPile(unread);
  };

  for (const dial of [opened, reviewed]) {
    let last = Number(dial.value);
    let rest = 0;
    dial.addEventListener('input', () => {
      const lean = Math.max(-55, Math.min(55, (dial.value - last) * 7));
      last = Number(dial.value);
      dial.style.setProperty('--tilt', `${lean}deg`);
      clearTimeout(rest);
      rest = setTimeout(() => dial.style.setProperty('--tilt', '0deg'), 110);
      update();
      say(opened.value - reviewed.value > 0);
    });
  }
  update();
  whenSeen($('.backlog-result'), () => { started = true; field.resize(); update(); }, 0.1);
}

/* ── Codebase audit: resolve the three review comments and the lines they mark fall away ── */
{
  const pr = $('#pr');
  const body = $('.pr-body', pr);
  const lines = $$('.line', pr);
  const notes = $$('.note', pr);
  const result = $('.pr-result', pr);
  const counter = $('#pr-lines');
  const status = $('#pr-status');
  const field = new LeafField($('.leaves', pr), { colors: PALES, edge: GREEN, size: 26 });
  field.listen(pr);

  const KEYWORDS = /\b(export|async|function|try|catch|const|return|await|if|throw|new|null)\b/;
  const write = (line, text) => {
    line.replaceChildren(...text.split(KEYWORDS).map((part) => {
      if (!KEYWORDS.test(part) || text.startsWith('//')) return document.createTextNode(part);
      const word = document.createElement('span');
      word.className = 'k';
      word.textContent = part;
      return word;
    }));
  };
  const first = new Map(lines.map((line) => [line, line.textContent]));
  for (const [line, text] of first) write(line, text);

  const heading = $('.pr-bar span', pr);
  const before = heading.textContent;
  const count = () => { counter.textContent = lines.filter((l) => !l.hidden && !('leaving' in l.dataset)).length; };

  // Animate an element's height to or from nothing.
  const fold = (el, open, options = {}) => {
    if (calm.matches) return Promise.resolve();
    const style = getComputedStyle(el);
    const full = { height: `${el.offsetHeight}px`, minHeight: 0, marginBlock: style.marginBlock, paddingBlock: style.paddingBlock };
    const none = { height: 0, minHeight: 0, marginBlock: 0, paddingBlock: 0 };
    return el.animate(open ? [none, full] : [full, none], { duration: 480, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: open ? 'none' : 'forwards', ...options }).finished;
  };

  const shed = (line, i) => {
    const origin = field.canvas.getBoundingClientRect();
    const box = line.getBoundingClientRect();
    const indent = parseFloat(getComputedStyle(line).paddingLeft);
    const text = line.textContent.trim();
    const width = Math.min(box.width - indent, text.length * parseFloat(getComputedStyle(line).fontSize) * 0.6);
    for (let n = 0; n < Math.ceil(text.length / 16); n++) {
      const x = box.left - origin.left + indent + Math.random() * width;
      const u = Math.min(0.97, Math.max(0.03, x / field.w + between(-0.1, 0.4)));
      const lift = between(4, 10 + field.leaves.length * 0.8);
      const leaf = field.add({ place: (w, h) => [u * w, h - lift], flat: between(0.6, 0.95) });
      field.fall(leaf, { from: [x, box.top - origin.top + box.height / 2], delay: 0.05 + i * 0.035 });
    }
  };

  const resolve = async (note) => {
    const name = note.dataset.finding;
    const button = $('button', note);
    if (button.disabled) return;
    button.disabled = true;
    body.style.minHeight = `${body.offsetHeight}px`; // the space that opens up stays open

    const cut = lines.filter((l) => l.dataset.cut === name && !l.hidden);
    cut.forEach((line, i) => {
      line.dataset.leaving = '';
      if (line.textContent) shed(line, i);
      if (!calm.matches) {
        line.animate([
          { transform: 'none', opacity: 1 },
          { transform: `translate(${between(4, 18)}px, ${between(14, 30)}px) rotate(${between(-3, 5)}deg)`, opacity: 0 },
        ], { duration: 380, delay: i * 35, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });
      }
    });

    for (const line of lines.filter((l) => l.dataset[name] && l.dataset.cut !== name)) {
      write(line, line.dataset[name]);
      line.classList.remove('fresh');
      void line.offsetWidth;
      line.classList.add('fresh');
    }
    pr.classList.toggle('errors-done', pr.classList.contains('errors-done') || name === 'errors');
    for (const line of lines.filter((l) => l.dataset.add === name)) {
      line.hidden = false;
      line.classList.add('fresh');
      fold(line, true, { duration: 360 });
    }
    count();

    const left = notes.filter((n) => !$('button', n).disabled);
    status.textContent = left.length
      ? `${cut.length} lines removed, ${counter.textContent} left.`
      : `${cut.length} lines removed. ${$('p', result).textContent}`;

    if (!calm.matches) {
      note.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
      await wait(140 + cut.length * 18);
    }
    await Promise.all([...cut, note].map((el) => fold(el, false)));
    for (const el of [...cut, note]) {
      el.hidden = true;
      delete el.dataset.leaving;
      for (const animation of el.getAnimations()) animation.cancel();
    }
    const next = notes.find((n) => !$('button', n).disabled);
    if (next) {
      if (document.activeElement === document.body || document.activeElement === button) $('button', next).focus({ preventScroll: true });
      return;
    }
    if (notes.some((n) => !n.hidden)) return; // another comment is still folding away and will finish this
    result.hidden = false;
    heading.textContent = 'What we’d merge';
    if (!calm.matches) result.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    $('button', result).focus({ preventScroll: true });
  };

  const reset = () => {
    for (const leaf of field.leaves) field.blow(leaf, { dir: 1, delay: Math.random() * 0.2 });
    pr.classList.remove('errors-done');
    for (const [line, text] of first) {
      write(line, text);
      line.hidden = Boolean(line.dataset.add);
      line.classList.remove('fresh');
    }
    for (const note of notes) { note.hidden = false; $('button', note).disabled = false; }
    result.hidden = true;
    heading.textContent = before;
    body.style.minHeight = '';
    status.textContent = '';
    count();
    if (!calm.matches) for (const el of $$('.code, .note', pr)) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    $('button', notes[0]).focus({ preventScroll: true });
  };

  for (const note of notes) $('button', note).addEventListener('click', () => resolve(note));
  $('button', result).addEventListener('click', reset);
}

/* ── Review setup: 24 changes fall through the checks, and what no check stops lands on the team ── */
{
  const box = $('#gates');
  const area = $('.gates-field', box);
  const gates = $$('.gate', area);
  const result = $('#gates-result');
  const STOPS = [7, 5, 4]; // how many changes each check would stop
  const TOTAL = 24;
  const TEAM = gates.length;
  const field = new LeafField($('.leaves', area), { colors: GREENS, edge: PAPER, onlayout: (f) => { f.size = f.w < 520 ? 25 : 30; } });
  field.listen(area);

  const isOn = (gate) => $('button', gate).getAttribute('aria-checked') === 'true';

  // Each change knows which check would stop it, and has its own spot on that line and on the team's line.
  const changes = [];
  STOPS.forEach((stops, check) => {
    for (let i = 0; i < stops; i++) changes.push({ check, u: (i + 0.5) / stops });
  });
  while (changes.length < TOTAL) changes.push({ check: TEAM });
  changes.forEach((change, i) => { change.team = ((i * 7) % TOTAL + 0.5) / TOTAL; });

  const spot = (change, level) => {
    const onTeam = level === TEAM;
    const nudge = between(-0.02, 0.02);
    const lift = between(7, onTeam ? 19 : 13);
    return (w) => {
      // Stay clear of the labels on the left.
      const from = onTeam ? Math.max(100, w * 0.3) : Math.max(196, w * 0.35);
      const u = onTeam ? change.team : change.u;
      const floor = onTeam ? area.clientHeight : gates[level].offsetTop + gates[level].offsetHeight;
      return [from + (u + nudge) * (w - from - 16), floor - lift];
    };
  };

  const send = (change, delay) => {
    const level = change.check < TEAM && isOn(gates[change.check]) ? change.check : TEAM;
    change.leaf = field.add({ place: spot(change, level), flat: between(0.6, 0.95) });
    field.fall(change.leaf, { from: [change.leaf.x + between(-40, 40), -20], delay });
  };

  const report = () => {
    const people = TOTAL - changes.filter((c) => c.check < TEAM && isOn(gates[c.check])).length;
    result.textContent = people === TOTAL
      ? `All ${TOTAL} need a person.`
      : `${people} of ${TOTAL} need a person. The rest go back to the agent.`;
  };

  let started = false;
  whenSeen(area, () => {
    started = true;
    field.resize();
    changes.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).forEach(([, c], i) => send(c, i * 0.06));
  }, 0.4);

  gates.forEach((gate, check) => {
    const button = $('button', gate);
    button.addEventListener('click', () => {
      const on = !isOn(gate);
      button.setAttribute('aria-checked', on);
      report();
      if (!started) return;
      changes.filter((c) => c.check === check).forEach((change, i) => {
        const { leaf } = change;
        if (on) {
          field.blow(leaf, { dir: 1, delay: i * 0.03 });
          send(change, 0.25 + i * 0.06);
        } else {
          const from = [leaf.px ?? leaf.x, leaf.py ?? leaf.y];
          leaf.place = spot(change, TEAM);
          [leaf.x, leaf.y] = leaf.place(field.w, field.h);
          field.fall(leaf, { from, delay: 0.12 + i * 0.04, fade: false });
        }
      });
    });
  });
}

/* ── Team redesign: each old answer is struck out and the new one written in ── */
for (const row of $$('.shift > div')) whenSeen(row, () => row.classList.add('seen'), 0.9);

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
