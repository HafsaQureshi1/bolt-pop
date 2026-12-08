// Builds all 60 levels: places the screws, works out what covers and hides each one,
// deals the colours, solves the result, and writes src/levels.json.
//   node tool/levels.mjs [level]
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { LEVELS, SCREW_COLORS, models, nameOf, partsFor } from '../src/models.js';
import { Game, deal, rng, solve } from '../src/rules.js';
import { contains, solidGeometry, surface } from '../src/solid.js';

const R = 0.2, RAISE = 0.2, GAP = 0.5;
const V = (a) => new THREE.Vector3(...a);
const round = (v) => Math.round(v * 1000) / 1000;
const ringOf = (n) => {
  const u = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? V([1, 0, 0]) : V([0, 1, 0])).normalize();
  const w = new THREE.Vector3().crossVectors(n, u);
  return [V([0, 0, 0]), ...Array.from({ length: 8 }, (_, k) => u.clone().multiplyScalar(Math.cos((k * Math.PI) / 4) * R * 0.95).addScaledVector(w, Math.sin((k * Math.PI) / 4) * R * 0.95))];
};

function params(n) {
  const t = (n - 1) / (LEVELS - 1);
  return { colors: Math.round(3 + 6 * t), rich: n > models.length ? (partsFor(n).length > 22 ? 0.95 : 1.45) : 0.95 + 0.15 * t, chance: n <= 2 ? 0 : 0.2 + 0.4 * t, limit: n <= 2 ? 0 : 1 + Math.round(2 * t) };
}

/** Everything about a shape that does not depend on the random choices. */
function study(n) {
  const parts = partsFor(n), index = {};
  if (parts.length > 31) throw new Error(`${nameOf(n)}: too many parts`);
  parts.forEach((p, i) => { if (index[p.name] !== undefined) throw new Error(`${nameOf(n)}: two parts called ${p.name}`); index[p.name] = i; });
  const meshes = parts.map((p, i) => {
    const m = new THREE.Mesh(solidGeometry(THREE, p), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.position.set(...p.pos);
    m.rotation.set(...p.rot);
    m.updateMatrixWorld(true);
    m.userData = { part: i, inv: m.matrixWorld.clone().invert() };
    return m;
  });
  const held = parts.map(() => 0);
  parts.forEach((p, i) => [p.on].flat().forEach((o) => {
    if (!o) return;
    if (index[o] === undefined) throw new Error(`${nameOf(n)}: ${p.name} rests on unknown ${o}`);
    held[index[o]] |= 1 << i;
  }));
  const hit = (i, w, g = 0) => contains(parts[i], w.clone().applyMatrix4(meshes[i].userData.inv).toArray(), g);
  const spots = parts.map((p, i) => {
    const list = [];
    for (const s of surface(p)) {
      const w = V(s.p).applyMatrix4(meshes[i].matrixWorld), nn = V(s.n).transformDirection(meshes[i].matrixWorld);
      if (nn.y < -0.35) continue;
      const ring = ringOf(nn);
      // The whole head must sit on this part.
      if (!ring.every((r) => hit(i, w.clone().add(r).addScaledVector(nn, -0.14)) && !hit(i, w.clone().add(r).addScaledVector(nn, 0.05)))) continue;
      // What lies on it: all of the head, or nothing at all.
      let mask = 0, bad = false;
      for (let q = 0; q < parts.length && !bad; q++) {
        if (q === i) continue;
        let votes = 0;
        for (const r of ring) if ([0.03, 0.1, 0.17, 0.24].some((d) => hit(q, w.clone().add(r).addScaledVector(nn, d), 0.02))) votes++;
        if (votes >= 8) mask |= 1 << q;
        else if (votes) bad = true;
      }
      if (!bad) list.push({ p: s.p, n: s.n, w, nn, mask: mask >>> 0 });
    }
    return list;
  });
  return { parts, meshes, held, spots, area: spots.map((l) => l.filter((s) => !s.mask).length) };
}

const ray = new THREE.Raycaster();
function sightOf(st, part, s) {
  const o = s.w.clone().addScaledVector(s.nn, RAISE + 0.02), masks = new Map();
  for (const polar of [0.35, 0.7, 1.05, 1.35, 1.55]) {
    for (let a = 0; a < 24; a++) {
      const d = new THREE.Vector3().setFromSphericalCoords(1, polar, (a / 24) * Math.PI * 2);
      if (d.dot(s.nn) < 0.38) continue;
      ray.set(o, d);
      let m = 0;
      ray.intersectObjects(st.meshes, false).forEach((h) => { m |= 1 << h.object.userData.part; });
      masks.set(m >>> 0, (masks.get(m >>> 0) || 0) + 1);
    }
  }
  // Keep only the views that matter: drop any that need more parts gone than another.
  // A view counts only if it is not a lucky sliver between parts.
  const list = [...masks].filter(([m, n]) => n >= 3 && !(m & (1 << part))).map(([m]) => m);
  return list.filter((m) => !list.some((x) => x !== m && (x & m) >>> 0 === x)).sort((a, b) => a - b);
}

function place(st, prm, rand, n) {
  const { parts, spots, area } = st, chosen = parts.map(() => []), all = [];
  const clear = (s) => all.every((o) => {
    const d = o.w.distanceTo(s.w);
    if (d >= GAP) return true;
    // Closer is fine only when one is buried under a part and the other is not, or they face apart.
    return d > 0.24 && (s.mask !== o.mask || o.nn.dot(s.nn) < -0.5);
  });
  const put = (i, s) => {
    s.sight ??= sightOf(st, i, s);
    if (!s.sight.length) return false;
    chosen[i].push(s);
    all.push(s);
    return true;
  };
  const far = (i, pool) => {
    let best = null, bd = -1;
    for (const s of pool) {
      if (s.dead || !clear(s)) continue;
      let d = chosen[i].length ? Math.min(...chosen[i].map((o) => o.w.distanceTo(s.w))) : 1 + rand() * 2;
      d += rand() * 0.5;
      if (d > bd) { bd = d; best = s; }
    }
    return best;
  };
  const addFrom = (i, pool) => {
    for (let t = 0; t < 8; t++) {
      const s = far(i, pool);
      if (!s) return false;
      if (put(i, s)) return true;
      s.dead = true; // can never be seen
    }
    return false;
  };
  const open = spots.map((l) => l.filter((s) => !s.mask));
  const order = parts.map((_, i) => i).sort((a, b) => area[a] - area[b]);
  for (const i of order) {
    // Now and then one hidden under a part resting on this one.
    for (let q = 0; q < parts.length; q++) if (st.held[i] & (1 << q) && rand() < 0.75) addFrom(i, spots[i].filter((x) => x.mask === (1 << q) >>> 0));
    const want = Math.max(1, Math.min(n > models.length ? 6 : 4, Math.round(((parts.length < 14 ? 1.9 : 1) + area[i] / 60) * prm.rich)));
    for (let k = 0; k < want; k++) if (!addFrom(i, open[i])) break;
    if (!chosen[i].length) return { fail: parts[i].name };
  }
  const need = Math.max(3 * prm.colors, Math.ceil(all.length / 3) * 3);
  const big = [...order].reverse();
  for (let g = 0; all.length < need && g < 400; g++) { const i = big[Math.floor(rand() * rand() * big.length)]; addFrom(i, open[i]); }
  return all.length === need ? { chosen } : { fail: 'count' };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const close = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) < 120;

function makeLevel(n) {
  const prm = params(n), st = study(n), fails = {};
  for (let seed = 1; seed < 400; seed++) {
    const rand = rng(n * 7919 + seed), pl = place(st, prm, rand, n);
    if (pl.fail) { fails[pl.fail] = (fails[pl.fail] || 0) + 1; if (seed > 30 && fails[pl.fail] === seed) break; continue; }
    const flat = pl.chosen.flatMap((list, part) => list.map((s) => ({ part, s })));
    const geo = {
      part: flat.map((f) => f.part), cover: flat.map((f) => f.s.mask), sight: flat.map((f) => f.s.sight), held: st.held.map((m) => m >>> 0),
      screws: flat.map((f) => [...f.s.p, ...f.s.n].map(round)),
    };
    const like = geo.part.map((q) => SCREW_COLORS.map((_, i) => i).filter((i) => close(SCREW_COLORS[i][0], st.parts[q].color)));
    for (let k = 0; k < 40; k++) {
      const lv = deal(geo, prm.colors, prm.chance, prm.limit, rand, like);
      if (lv && k < 34 && lv.colors.filter((c, i) => like[i].includes(c)).length > flat.length * 0.04) continue;
      if (!lv) { fails.deal = (fails.deal || 0) + 1; continue; }
      const r = solve(lv);
      if (!r.moves) { fails.solve = (fails.solve || 0) + 1; continue; }
      const g = new Game(lv);
      for (const s of r.moves) if (!g.free(s) || !g.tap(s)) throw new Error('solver move rejected');
      if (!g.won || g.alive !== 0) throw new Error('a part is left hanging');
      const same = lv.colors.filter((c, i) => like[i].includes(c)).length;
      return { lv, info: `same ${same} parts ${st.parts.length} screws ${flat.length} colours ${prm.colors} open ${new Game(lv).freeScrews().length} covered ${geo.cover.filter(Boolean).length} nodes ${r.nodes}` };
    }
  }
  throw new Error(`level ${n} (${nameOf(n)}) failed: ${JSON.stringify(fails)}`);
}

const only = Number(process.argv[2]) || 0, t0 = Date.now(), out = [];
let errors = 0;
for (let n = only || 1; n <= (only || LEVELS); n++) {
  try {
    const { lv, info } = makeLevel(n);
    out.push(lv);
    console.log(`L${n} ${nameOf(n)}: ${info}`);
  } catch (e) {
    errors++;
    console.log(`! ${e.message}`);
  }
}
if (errors) { console.log(`${errors} errors: nothing written`); process.exit(1); }
if (!only) {
  const file = new URL('../src/levels.json', import.meta.url);
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`wrote ${out.length} levels, ${Math.round(fs.statSync(file).size / 1024)} KB, ${Math.round((Date.now() - t0) / 1000)} s`);
}
