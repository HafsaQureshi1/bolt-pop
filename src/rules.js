// Rules, dealing and solver. Pure JavaScript: shared by the game and the tools.
export const BOX = 3, STANDS = 2, TRAY = 5;

/**
 * level = { colors:[per screw], boxes:[colour per box], part:[per screw],
 *           cover:[mask of parts lying on each screw], sight:[[masks of parts in the way, per view]],
 *           held:[mask of parts resting on each part] }
 */
export class Game {
  constructor(level, traySize = TRAY) {
    this.lv = level;
    this.traySize = traySize;
    this.out = level.colors.map(() => false);
    this.left = level.held.map((_, p) => level.part.filter((q) => q === p).length);
    this.alive = level.held.reduce((m, _, p) => (m | (1 << p)) >>> 0, 0);
    this.stands = Array.from({ length: STANDS }, (_, i) => ({ box: i < level.boxes.length ? i : -1, s: [] }));
    this.next = Math.min(STANDS, level.boxes.length);
    this.tray = [];
    this.moves = [];
    this.peak = 0;
    this.score = 0;
  }

  clone() {
    const g = Object.create(Game.prototype);
    Object.assign(g, this, { out: [...this.out], left: [...this.left], stands: this.stands.map((s) => ({ box: s.box, s: [...s.s] })), tray: [...this.tray], moves: [...this.moves] });
    return g;
  }

  /** Plays a saved list of screws again. Null if it no longer fits. */
  static replay(level, moves, traySize) {
    const g = new Game(level, traySize);
    for (const s of moves) if (!Number.isInteger(s) || s < 0 || s >= g.out.length || !g.tap(s)) return null;
    return g;
  }

  get won() { return this.moves.length === this.out.length; }
  get trayCount() { return this.tray.filter((x) => x >= 0).length; }
  get trayFull() { return this.trayCount >= this.traySize; }
  isAlive(p) { return (this.alive & (1 << p)) !== 0; }
  covered(s) { return (this.lv.cover[s] & this.alive) !== 0; }

  /** Reachable: nothing lies on it, and it can be seen from some camera angle. */
  free(s) { return !this.out[s] && !this.covered(s) && this.lv.sight[s].some((m) => (m & this.alive) === 0); }
  freeScrews() { return this.out.map((_, s) => s).filter((s) => this.free(s)); }

  /** The stand taking colour c (the fuller one if both do), or -1. */
  standFor(c) {
    let best = -1;
    this.stands.forEach((st, k) => {
      if (st.box < 0 || this.lv.boxes[st.box] !== c) return;
      if (best < 0 || st.s.length > this.stands[best].s.length) best = k;
    });
    return best;
  }

  get lost() { return !this.won && this.trayFull && !this.freeScrews().some((s) => this.standFor(this.lv.colors[s]) >= 0); }

  stars(extra) { return Math.max(1, (this.peak <= 3 ? 3 : this.peak === 4 ? 2 : 1) - (extra ? 1 : 0)); }

  /** Takes screw s out. Null when it is covered, or has nowhere to go. */
  tap(s) {
    if (this.out[s] || this.covered(s)) return null;
    const c = this.lv.colors[s], k = this.standFor(c);
    if (k < 0 && this.trayFull) return null;
    const ev = { screw: s, box: -1, slot: -1, tray: -1, fell: [], swaps: [], fromTray: [], loose: -1 };
    const part = this.lv.part[s];
    this.out[s] = true;
    this.moves.push(s);
    if (--this.left[part] === 1) ev.loose = part;

    // Parts with no screws drop once nothing rests on them (which may free the one below).
    for (let again = true; again;) {
      again = false;
      this.left.forEach((n, p) => {
        if (n === 0 && this.isAlive(p) && !(this.lv.held[p] & this.alive)) {
          this.alive = (this.alive & ~(1 << p)) >>> 0;
          this.score += 20;
          ev.fell.push(p);
          again = true;
        }
      });
    }

    if (k < 0) {
      let slot = 0;
      while (this.tray[slot] >= 0) slot++;
      this.tray[slot] = s;
      ev.tray = slot;
      this.score += 2;
      this.peak = Math.max(this.peak, this.trayCount);
      return ev;
    }
    const st = this.stands[k];
    ev.box = st.box;
    ev.slot = st.s.length;
    st.s.push(s);
    this.score += 10;
    while (st.box >= 0 && st.s.length >= BOX) {
      const old = st.box;
      this.score += 30;
      st.box = this.next < this.lv.boxes.length ? this.next++ : -1;
      st.s = [];
      ev.swaps.push({ stand: k, old, box: st.box });
      if (st.box < 0) break;
      for (let i = 0; i < this.tray.length && st.s.length < BOX; i++) {
        const t = this.tray[i];
        if (t >= 0 && this.lv.colors[t] === this.lv.boxes[st.box]) {
          this.tray[i] = -1;
          ev.fromTray.push({ screw: t, box: st.box, slot: st.s.length });
          st.s.push(t);
          this.score += 5;
        }
      }
    }
    return ev;
  }
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deals colours along a real unscrewing order, so that order always works. */
/** like[s] lists colours too close to the part screw s sits on: avoided whenever there is a choice. */
export function deal(geo, nColors, trayChance, trayLimit, rand, like = []) {
  const n = geo.part.length, count = n / BOX;
  if (n % BOX) throw new Error(`screw count ${n} is not a multiple of ${BOX}`);
  const boxes = Array.from({ length: count }, (_, i) => i % nColors);
  for (let i = boxes.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }
  if (boxes[0] === boxes[1]) return null;
  const lv = { ...geo, boxes, colors: Array(n).fill(-1) };
  const room = Array(nColors).fill(0);
  boxes.forEach((b) => (room[b] += BOX));
  const g = new Game(lv);
  while (!g.won) {
    const free = g.freeScrews();
    if (!free.length) return null;
    let s = -1, c = -1;
    for (let tries = 0; tries < 16; tries++) {
      s = free[Math.floor(rand() * free.length)];
      c = -1;
      if (g.trayCount < trayLimit && rand() < trayChance) {
        const later = boxes.slice(g.next).filter((b) => g.standFor(b) < 0 && room[b] > 0);
        if (later.length) c = later[0];
      }
      if (c < 0) {
        const open = g.stands.filter((st) => st.box >= 0);
        if (!open.length) return null;
        c = boxes[open[Math.floor(rand() * open.length)].box];
      }
      if (!like[s]?.includes(c)) break;
    }
    lv.colors[s] = c;
    room[c]--;
    if (!g.tap(s)) return null;
  }
  return lv;
}

/** Depth-first search, independent of the dealt order. */
export function solve(lv, budget = 100000) {
  const seen = new Set();
  let nodes = 0;
  const dfs = (g) => {
    if (g.won) return g.moves;
    if (++nodes > budget) return null;
    const tray = g.tray.filter((t) => t >= 0).map((t) => lv.colors[t]).sort().join('');
    const key = `${g.out.map(Number).join('')}${g.stands.map((s) => `|${s.box}:${s.s.length}`).join('')}|${tray}`;
    if (seen.has(key)) return null;
    seen.add(key);
    const ranked = g.freeScrews().map((s) => {
      const c = lv.colors[s];
      if (g.standFor(c) >= 0) return [s, 100 + (g.left[lv.part[s]] === 1 ? 10 : 0)];
      if (g.trayFull) return [s, -1];
      const soon = lv.boxes.indexOf(c, g.next);
      return [s, 50 - (soon < 0 ? 40 : soon - g.next) + (g.left[lv.part[s]] === 1 ? 0.5 : 0)];
    }).filter((x) => x[1] >= 0).sort((a, b) => b[1] - a[1]);
    for (const [s] of ranked) {
      const h = g.clone();
      if (!h.tap(s)) continue;
      const r = dfs(h);
      if (r) return r;
      if (nodes > budget) return null;
    }
    return null;
  };
  return { moves: dfs(new Game(lv)), nodes };
}

/** Fingerprint of a level, so an old save never lands on a changed one. */
export function signature(lv) {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify([lv.part, lv.colors, lv.boxes, lv.cover, lv.held, lv.screws])) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16);
}
