// Run from bolt-pop-3d:  node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS, models, nameOf, partsFor } from '../src/models.js';
import { BOX, Game, STANDS, TRAY, signature, solve } from '../src/rules.js';

const levels = JSON.parse(fs.readFileSync(new URL('../src/levels.json', import.meta.url), 'utf8'));

test('60 well formed levels from 30 shapes', () => {
  assert.equal(levels.length, LEVELS);
  assert.equal(LEVELS, 60);
  assert.equal(models.length, 30);
  // No shape comes back within 30 levels.
  for (let a = 1; a <= LEVELS; a++) for (let b = a + 1; b <= LEVELS && b < a + 30; b++) assert.notEqual(nameOf(a), nameOf(b), `levels ${a} and ${b}`);
  levels.forEach((lv, i) => {
    const parts = partsFor(i + 1), n = lv.colors.length;
    assert.equal(n % BOX, 0);
    assert.equal(lv.boxes.length * BOX, n);
    for (const key of ['part', 'cover', 'sight', 'screws']) assert.equal(lv[key].length, n, `level ${i + 1} ${key}`);
    assert.equal(lv.held.length, parts.length);
    parts.forEach((p, k) => assert.ok(lv.part.includes(k), `level ${i + 1}: ${p.name} has no screw`));
    const count = (list, c) => list.filter((x) => x === c).length;
    for (const c of new Set(lv.colors)) assert.equal(count(lv.colors, c), count(lv.boxes, c) * BOX, `level ${i + 1} colour ${c}`);
    assert.notEqual(lv.boxes[0], lv.boxes[1]);
  });
  assert.equal(new Set(levels[0].colors).size, 3);
  assert.equal(new Set(levels[59].colors).size, 9);
});

test('every level can be won, and nothing is left hanging', () => {
  levels.forEach((lv, i) => {
    const r = solve(lv);
    assert.ok(r.moves, `level ${i + 1} not solved`);
    const g = new Game(lv);
    for (const s of r.moves) {
      assert.ok(g.free(s), `level ${i + 1}: screw ${s} not reachable`);
      assert.ok(g.tap(s));
      assert.ok(g.trayCount <= TRAY);
    }
    assert.ok(g.won);
    assert.equal(g.alive, 0);
  });
});

test('screws are on more than one side', () => {
  levels.forEach((lv, i) => {
    const dirs = new Set(lv.screws.map(([, , , x, y, z]) => (Math.abs(x) > Math.abs(y) && Math.abs(x) > Math.abs(z) ? `x${Math.sign(x)}` : Math.abs(y) > Math.abs(z) ? `y${Math.sign(y)}` : `z${Math.sign(z)}`)));
    assert.ok(dirs.size >= 3, `level ${i + 1} only has ${[...dirs]}`);
  });
});

test('covered screws are stuck, and a part waits for what rests on it', () => {
  const lv = levels[models.findIndex((m) => m.name === 'House')], g = new Game(lv);
  lv.cover.forEach((m, s) => { if (m) assert.equal(g.clone().tap(s), null); });
  for (const s of solve(lv).moves) {
    const ev = g.tap(s);
    for (const p of ev.fell) assert.equal(g.left[p], 0);
    lv.held.forEach((m, p) => { if (m & g.alive) assert.ok(g.isAlive(p), 'a part fell from under another'); });
  }
});

test('full tray: refused, then one more slot helps', () => {
  const lv = levels[40], g = new Game(lv);
  for (let i = 0; i < 200 && !g.trayFull; i++) {
    const s = g.freeScrews().find((x) => g.standFor(lv.colors[x]) < 0) ?? g.freeScrews()[0];
    g.tap(s);
  }
  assert.equal(g.trayCount, TRAY);
  const s = g.freeScrews().find((x) => g.standFor(lv.colors[x]) < 0);
  assert.equal(g.tap(s), null);
  g.traySize = TRAY + 1;
  assert.ok(g.tap(s));
});

test('stars, replay and signature', () => {
  const lv = levels[20], moves = solve(lv).moves;
  const g = Game.replay(lv, moves.slice(0, 9), TRAY);
  assert.deepEqual(g.moves, moves.slice(0, 9));
  assert.equal(g.stands.length, STANDS);
  assert.equal(Game.replay(lv, [0, 0], TRAY), null);
  assert.equal(Game.replay(lv, [999], TRAY), null);
  assert.equal(new Game(lv).stars(false), 3);
  assert.equal(new Game(lv).stars(true), 2);
  assert.equal(new Set(levels.map(signature)).size, LEVELS);
});
