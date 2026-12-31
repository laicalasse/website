// A canvas of leaves that fall, rest, rustle and blow away.
// On this site a leaf stands for something that was removed, or that still needs a person to look at it.

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const between = (a, b) => a + Math.random() * (b - a);

class LeafField {
  static shape = new Path2D(document.querySelector('#leaf path').getAttribute('d'));

  // colors: fills to pick from. edge: the ground colour, drawn as an outline so overlapping leaves stay readable.
  constructor(canvas, { colors, edge, size = 20, onlayout }) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.colors = colors;
    this.edge = edge;
    this.size = size;
    this.onlayout = onlayout;
    this.leaves = [];
    this.frame = 0;
    this.visible = false;
    this.w = this.h = 0;

    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.wake();
    }).observe(canvas);
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.onlayout?.(this);
    this.sprites = this.colors.map((fill) => this.sprite(fill));
    for (const leaf of this.leaves) {
      leaf.size = leaf.scale * this.size;
      [leaf.x, leaf.y] = leaf.place(w, h);
    }
    this.wake();
  }

  sprite(fill) {
    const px = Math.ceil(this.size * 1.4 * this.dpr);
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    g.scale(px / 460, px / 460);
    g.translate(230 - 553, 230 - 491);
    g.lineJoin = 'round';
    g.lineWidth = 36;
    g.strokeStyle = this.edge;
    g.stroke(LeafField.shape);
    g.fillStyle = fill;
    g.fill(LeafField.shape);
    return c;
  }

  // place(w, h) returns the resting point, so leaves find their spot again after a resize.
  add({ place, scale = between(0.8, 1.2), rot = between(-3.1, 3.1), flat = between(0.7, 1) }) {
    const [x, y] = place(this.w, this.h);
    const leaf = {
      place, x, y, rot, flat, scale, size: scale * this.size,
      color: Math.floor(Math.random() * this.colors.length),
      mode: 'rest', alpha: 1, ox: 0, oy: 0, or: 0, vx: 0, vy: 0, vr: 0,
    };
    this.leaves.push(leaf);
    this.wake();
    return leaf;
  }

  // Drop a leaf from a point to its resting place. A dim leaf stays faint until it lands, to keep text readable.
  fall(leaf, { from, delay = 0, fade = true, dim = false }) {
    if (calm.matches) return;
    const drop = Math.max(leaf.y - from[1], 0);
    Object.assign(leaf, {
      mode: 'fall', from, t: -delay, fade, dim,
      time: 0.55 + drop / between(330, 480),
      turns: Math.max(1, Math.round(drop / between(130, 220))) / 2 + 0.5,
      sway: between(12, 34) * (Math.random() < 0.5 ? -1 : 1),
      spin: between(-2.4, 2.4),
    });
    this.wake();
  }

  // Blow a leaf away and forget it, from wherever it is now.
  blow(leaf, { dir = 1, delay = 0 } = {}) {
    if (calm.matches || (leaf.mode === 'fall' && leaf.t <= 0)) {
      leaf.mode = 'gone';
      this.wake();
      return;
    }
    if (leaf.mode === 'fall') Object.assign(leaf, { x: leaf.px, y: leaf.py, rot: leaf.pr, flat: leaf.pf });
    Object.assign(leaf, {
      mode: 'blow', t: -delay,
      vx: dir * between(160, 420), vy: -between(40, 220), vr: between(-7, 7),
    });
    this.wake();
  }

  // Push resting leaves near a point, as a hand or a gust would.
  rustle(x, y, dx, dy, reach = 70) {
    if (calm.matches) return;
    let hit = false;
    for (const l of this.leaves) {
      if (l.mode !== 'rest') continue;
      const ex = l.x + l.ox - x;
      const ey = l.y + l.oy - y;
      const d = Math.hypot(ex, ey);
      if (d > reach) continue;
      const f = (1 - d / reach) ** 2;
      l.vx += (dx * 9 + ex * 2) * f;
      l.vy -= (Math.abs(dx) + Math.abs(dy)) * 7 * f;
      l.vr += dx * 0.5 * f * (l.flat > 0.85 ? 1 : -1);
      hit = true;
    }
    if (hit) this.wake();
  }

  // Let pointer and touch movement over an element rustle the leaves.
  listen(element) {
    let last = null;
    const move = (cx, cy) => {
      const box = this.canvas.getBoundingClientRect();
      const x = cx - box.left;
      const y = cy - box.top;
      if (last) {
        const clamp = (v) => Math.max(-30, Math.min(30, v));
        this.rustle(x, y, clamp(x - last[0]), clamp(y - last[1]));
      }
      last = [x, y];
    };
    element.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX, e.clientY); }, { passive: true });
    element.addEventListener('pointerleave', () => { last = null; });
    element.addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    element.addEventListener('touchend', () => { last = null; }, { passive: true });
  }

  wake() {
    if (this.frame || !this.visible || !this.w) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  tick(now) {
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    let busy = false;
    let gone = false;
    for (const leaf of this.leaves) {
      if (leaf.mode !== 'gone' && this.move(leaf, dt)) busy = true;
      if (leaf.mode === 'gone') gone = true;
      else this.paint(leaf);
    }
    if (gone) this.leaves = this.leaves.filter((l) => l.mode !== 'gone');
    this.frame = busy && this.visible ? requestAnimationFrame((t) => this.tick(t)) : 0;
  }

  // Advance one leaf. Returns true while it still has somewhere to go.
  move(l, dt) {
    if (l.mode === 'fall') {
      l.t += dt;
      const p = Math.min(Math.max(l.t / l.time, 0), 1);
      const left = 1 - p;
      const k = 0.16; // how quickly a leaf reaches its steady falling speed
      const drop = (p - k * (1 - Math.exp(-p / k))) / (1 - k * (1 - Math.exp(-1 / k)));
      const swing = p * l.turns * Math.PI * 2;
      l.px = l.from[0] + (l.x - l.from[0]) * p * p * (3 - 2 * p) + Math.sin(swing) * l.sway * left;
      l.py = l.from[1] + (l.y - l.from[1]) * drop - Math.abs(Math.sin(swing)) * 8 * left;
      l.pr = l.rot + (l.spin + Math.cos(swing) * 0.7) * left;
      l.pf = l.flat + (Math.abs(Math.cos(swing * 0.75)) - l.flat) * left;
      l.alpha = l.fade ? Math.min(Math.max(l.t * 5, 0), 1) : 1;
      if (l.dim) l.alpha *= 0.16 + 0.84 * p ** 5;
      if (p === 1) {
        l.mode = 'rest';
        l.vr = between(-2, 2);
      }
      return true;
    }
    if (l.mode === 'blow') {
      l.t += dt;
      if (l.t > 0) {
        l.vy += 160 * dt;
        l.ox += l.vx * dt;
        l.oy += l.vy * dt;
        l.or += l.vr * dt;
        l.alpha = 1 - l.t / 0.8;
        if (l.alpha <= 0) l.mode = 'gone';
      }
      this.settle(l);
      return true;
    }
    const moving = Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.vr) * 6 + Math.abs(l.ox) + Math.abs(l.oy) + Math.abs(l.or) * 6 > 0.6;
    if (moving) {
      const pull = 70;
      const drag = Math.exp(-9 * dt);
      l.vx = (l.vx - l.ox * pull * dt) * drag;
      l.vy = (l.vy - l.oy * pull * dt) * drag;
      l.vr = (l.vr - l.or * pull * dt) * drag;
      l.ox += l.vx * dt;
      l.oy += l.vy * dt;
      l.or += l.vr * dt;
    } else {
      l.vx = l.vy = l.vr = l.ox = l.oy = l.or = 0;
    }
    this.settle(l);
    return moving;
  }

  settle(l) {
    l.px = l.x + l.ox;
    l.py = l.y + l.oy;
    l.pr = l.rot + l.or;
    l.pf = l.flat;
  }

  paint(l) {
    if (l.alpha <= 0) return;
    const { g, dpr } = this;
    const cos = Math.cos(l.pr) * dpr;
    const sin = Math.sin(l.pr) * dpr;
    g.setTransform(cos, sin, -sin * l.pf, cos * l.pf, l.px * dpr, l.py * dpr);
    g.globalAlpha = Math.min(l.alpha, 1);
    g.drawImage(this.sprites[l.color], -l.size / 2, -l.size / 2, l.size, l.size);
    g.globalAlpha = 1;
  }
}
