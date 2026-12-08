// The shapes, as plain data, from the simplest to the biggest. Units: y is up, +z is the front.
// `on` names what a part rests on: that part stays until everything resting on it has gone.
const c = {
  red: '#ff0022', pink: '#ff0a8c', rose: '#ff4fb4', cream: '#ffcf5c', white: '#ffffff', sky: '#00b7ff', blue: '#0048ff', navy: '#2a1fb8',
  green: '#00d62f', leaf: '#00a82b', mint: '#00f09a', yellow: '#ffd500', orange: '#ff7a00', purple: '#9500ff', lilac: '#b45cff',
  grey: '#a9bbd6', dark: '#2c3566', wood: '#f26a0f', bark: '#b3440a', teal: '#00cfc0', coral: '#ff3d1f',
};
const D = Math.PI / 180;
const rot = (r) => (r || [0, 0, 0]).map((v) => v * D);
const B = (name, color, size, pos, on, r, look) => ({ kind: 'box', name, color, size, pos, on, rot: rot(r), look });
const AX = { x: [0, 0, -90], y: [0, 0, 0], z: [90, 0, 0] };
/** Cylinder, or a cone when top differs. Its own +y points along the axis. */
const K = (name, color, r, h, pos, on, axis = 'y', top = r, r3) => ({ kind: 'cyl', name, color, size: [r, h, top], pos, on, rot: rot(r3 || AX[axis]) });
const S = (name, color, r, pos, on, r3) => ({ kind: 'ball', name, color, size: Array.isArray(r) ? r : [r, r, r], pos, on, rot: rot(r3) });
/** Triangle block: [width, height, thickness], pos is the middle of its base. */
const P = (name, color, size, pos, on, r) => ({ kind: 'prism', name, color, size, pos, on, rot: rot(r) });

const A = Math.atan2(1.7, 2.2); // house roof slope
const roof = (s, t, up, z = 0) => [s * (Math.cos(A) * t + Math.sin(A) * up), 4.8 - Math.sin(A) * t + Math.cos(A) * up, z];
const roofR = (s) => [0, 0, (-s * A) / D];
const around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * Math.PI, i));
const ring = (n, r, start = 0) => around(n, (a) => [Math.sin(a + start) * r, Math.cos(a + start) * r, ((a + start) / D)]);

export const models = [
  ['Lollipop', [
    K('stick', c.cream, 0.34, 3.2, [0, 0.6, 0]),
    K('candy', c.pink, 1.75, 0.9, [0, 3.4, 0], 'stick', 'z'),
    K('front', c.yellow, 0.95, 0.4, [0, 3.4, 0.6], 'candy', 'z'),
    K('back', c.sky, 0.95, 0.4, [0, 3.4, -0.6], 'candy', 'z'),
  ]],
  ['Mushroom', [
    K('ground', c.green, 2.0, 0.45, [0, 0.22, 0]),
    K('stem', c.cream, 0.95, 1.9, [0, 1.35, 0], 'ground', 'y', 0.75),
    S('cap', c.red, [2.1, 1.35, 2.1], [0, 2.95, 0], 'stem'),
    ...[[0, 1.05, 0.1], [1.35, 0.55, 1.1], [-1.4, 0.6, 0.95], [1.1, 0.6, -1.25], [-1.1, 0.65, -1.2]].map(([x, y, z], i) => S(`dot${i}`, c.white, [0.5, 0.42, 0.5], [x, 2.95 + y, z], 'cap')),
  ]],
  ['Ice Cream', [
    K('cone', c.wood, 0.3, 2.4, [0, 1.2, 0], undefined, 'y', 1.1),
    K('rim', c.bark, 1.25, 0.45, [0, 2.5, 0], 'cone'),
    S('scoop1', c.pink, 1.25, [0, 3.2, 0], 'rim'),
    S('scoop2', c.mint, 1.0, [0, 4.6, 0], 'scoop1'),
    S('cherry', c.red, 0.45, [0, 5.75, 0], 'scoop2'),
    B('wafer', c.yellow, [0.5, 1.8, 0.28], [1.05, 4.7, -0.1], 'scoop1', [0, 0, -28]),
  ]],
  ['Balloon', [
    B('basket', c.wood, [1.5, 1.1, 1.5], [0, 0.7, 0]),
    B('band', c.bark, [1.8, 0.35, 1.8], [0, 1.2, 0], 'basket'),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z], i) => K(`rope${i}`, c.cream, 0.22, 1.7, [x * 0.72, 2.1, z * 0.72], 'band')),
    S('air', c.red, [2.0, 2.1, 2.0], [0, 4.6, 0], 'rope0'),
    K('belt', c.yellow, 2.12, 0.5, [0, 4.5, 0], 'air'),
    S('crown', c.sky, [0.95, 0.5, 0.95], [0, 6.5, 0], 'air'),
  ]],
  ['Fish', [
    S('body', c.orange, [2.2, 1.45, 1.0], [0, 2.2, 0]),
    P('tail', c.coral, [2.2, 1.5, 0.5], [3.2, 2.2, 0], 'body', [0, 0, 90]),
    P('topFin', c.coral, [1.7, 1.1, 0.4], [0.2, 3.35, 0], 'body'),
    P('lowFin', c.coral, [1.9, 1.3, 0.5], [0.3, 1.15, 0], 'body', [180, 0, 0]),
    K('eyeF', c.white, 0.46, 0.4, [-1.1, 2.6, 0.78], 'body', 'z'),
    K('eyeB', c.white, 0.46, 0.4, [-1.1, 2.6, -0.78], 'body', 'z'),
    S('sideF', c.yellow, [0.75, 0.42, 0.26], [0.45, 2.1, 0.98], 'body'),
    S('sideB', c.yellow, [0.75, 0.42, 0.26], [0.45, 2.1, -0.98], 'body'),
    S('lips', c.red, [0.38, 0.42, 0.45], [-2.15, 2.1, 0], 'body'),
  ]],
  ['Tree', [
    K('ground', c.green, 2.3, 0.45, [0, 0.22, 0]),
    K('trunk', c.bark, 0.62, 2.2, [0, 1.5, 0], 'ground', 'y', 0.48),
    S('leaves', c.leaf, 1.6, [0, 3.7, 0], 'trunk'),
    S('leafL', c.green, 1.0, [-1.5, 3.2, 0.3], 'leaves'), S('leafR', c.green, 1.0, [1.5, 3.2, -0.2], 'leaves'),
    S('leafT', c.mint, 0.95, [0, 5.1, 0], 'leaves'), S('leafB', c.green, 0.9, [0.1, 3.3, -1.45], 'leaves'),
    ...[[0.1, 3.9, 1.6], [-1.9, 3.5, 1.1], [2.2, 3.5, 0.45], [0.6, 5.5, 0.75]].map((p, i) => S(`apple${i}`, c.red, 0.4, p, ['leaves', 'leafL', 'leafR', 'leafT'][i])),
    S('stone', c.grey, [0.6, 0.45, 0.5], [1.45, 0.6, 1.0], 'ground'),
  ]],
  ['Flower Pot', [
    K('pot', c.wood, 0.9, 1.7, [0, 0.85, 0], undefined, 'y', 1.25),
    K('rim', c.bark, 1.45, 0.5, [0, 1.75, 0], 'pot'),
    K('soil', c.dark, 1.1, 0.24, [0, 2.1, 0], 'rim'),
    K('stem', c.leaf, 0.3, 2.4, [0, 3.2, 0], 'soil'),
    S('leafL', c.green, [1.05, 0.28, 0.5], [-1.1, 3.0, 0.1], 'stem', [0, 0, -25]),
    S('leafR', c.green, [1.05, 0.28, 0.5], [1.1, 3.3, 0], 'stem', [0, 0, 25]),
    K('head', c.orange, 0.85, 0.6, [0, 4.9, 0.1], 'stem', 'z'),
    ...ring(7, 1.45).map(([x, y, a], i) => S(`petal${i}`, i % 2 ? c.pink : c.rose, [0.56, 0.85, 0.28], [x, 4.9 + y, 0], 'head', [0, 0, -a])),
    K('face', c.yellow, 0.62, 0.4, [0, 4.9, 0.55], 'head', 'z'),
  ]],
  ['Cupcake', [
    K('cup', c.blue, 1.15, 1.7, [0, 0.85, 0], undefined, 'y', 1.6),
    ...ring(6, 1.5).map(([x, z, a], i) => B(`pleat${i}`, c.sky, [0.5, 1.2, 0.26], [x * 0.99, 0.95, z * 0.99], 'cup', [-15, a, 0])),
    S('cream1', c.pink, [1.85, 0.75, 1.85], [0, 2.1, 0], 'cup'),
    S('cream2', c.rose, [1.35, 0.7, 1.35], [0, 3.0, 0], 'cream1'),
    S('cream3', c.pink, [0.85, 0.6, 0.85], [0, 3.8, 0], 'cream2'),
    S('cherry', c.red, 0.45, [0, 4.6, 0], 'cream3'),
    ...ring(4, 1.5, 0.5).map(([x, z], i) => S(`sweet${i}`, [c.yellow, c.mint, c.sky, c.purple][i], [0.38, 0.32, 0.38], [x, 2.55, z], 'cream1')),
  ]],
  ['Sailboat', [
    B('sea', c.sky, [6.0, 0.4, 3.6], [0, 0.2, 0]),
    B('hull', c.red, [4.0, 0.9, 1.7], [0, 0.95, 0], 'sea'),
    P('bow', c.red, [1.7, 1.0, 0.9], [2.0, 0.95, 0], 'hull', [0, 90, -90]),
    B('deck', c.wood, [3.4, 0.3, 1.3], [-0.1, 1.5, 0], 'hull'),
    B('stripeF', c.white, [3.4, 0.5, 0.26], [0, 0.95, 0.92], 'hull'), B('stripeB', c.white, [3.4, 0.5, 0.26], [0, 0.95, -0.92], 'hull'),
    B('cabin', c.cream, [1.1, 0.8, 1.0], [-1.1, 2.0, 0], 'deck'), B('cabinTop', c.navy, [1.4, 0.26, 1.3], [-1.1, 2.5, 0], 'cabin'),
    K('mast', c.bark, 0.24, 4.2, [0.3, 3.7, 0], 'deck'),
    P('sailA', c.yellow, [3.0, 1.7, 0.36], [0.6, 4.0, 0], 'mast', [0, 0, -90]),
    P('sailB', c.white, [2.1, 1.2, 0.36], [0.05, 4.3, 0], 'mast', [0, 0, 90]),
    P('flag', c.blue, [0.8, 1.0, 0.3], [0.5, 5.85, 0], 'mast', [0, 0, -90]),
    S('buoy', c.orange, 0.5, [-2.2, 0.75, 1.3], 'sea'),
  ]],
  ['Rocket', [
    K('body', c.white, 1.15, 3.4, [0, 2.9, 0]),
    K('nose', c.red, 1.15, 1.6, [0, 5.4, 0], 'body', 'y', 0.22),
    K('tip', c.yellow, 0.4, 0.5, [0, 6.35, 0], 'nose', 'y', 0.3),
    K('skirt', c.grey, 1.0, 0.6, [0, 0.95, 0], undefined, 'y', 1.15),
    K('belt', c.blue, 1.3, 0.5, [0, 1.75, 0], 'body'),
    ...ring(3, 1.55).map(([x, z, a], i) => B(`fin${i}`, c.red, [0.4, 1.5, 1.1], [x, 1.2, z], 'body', [0, a, 0])),
    K('portF', c.sky, 0.6, 0.5, [0, 3.7, 1.1], 'body', 'z'), K('portB', c.sky, 0.6, 0.5, [0, 3.7, -1.1], 'body', 'z'),
    K('lightL', c.yellow, 0.42, 0.4, [-1.15, 3.2, 0], 'body', 'x'), K('lightR', c.yellow, 0.42, 0.4, [1.15, 3.2, 0], 'body', 'x'),
    K('fire', c.orange, 0.62, 0.9, [0, 0.3, 0], 'skirt'),
  ]],
  ['Cat', [
    S('body', c.orange, [1.45, 1.5, 1.2], [0, 1.5, 0]),
    S('belly', c.cream, [0.9, 1.0, 0.4], [0, 1.4, 1.02], 'body'),
    S('head', c.orange, [1.6, 1.3, 1.3], [0, 3.8, 0.1], 'body'),
    P('earL', c.coral, [1.1, 0.95, 0.5], [-1.0, 4.6, 0.1], 'head', [0, 0, 14]), P('earR', c.coral, [1.1, 0.95, 0.5], [1.0, 4.6, 0.1], 'head', [0, 0, -14]),
    S('eyeL', c.mint, [0.38, 0.45, 0.26], [-0.65, 4.0, 1.25], 'head'), S('eyeR', c.mint, [0.38, 0.45, 0.26], [0.65, 4.0, 1.25], 'head'),
    S('nose', c.pink, [0.4, 0.3, 0.32], [0, 3.4, 1.4], 'head'),
    K('collar', c.red, 1.0, 0.4, [0, 2.75, 0.05], 'body'), S('bell', c.yellow, 0.4, [0, 2.55, 1.05], 'collar'),
    S('pawL', c.cream, [0.5, 0.36, 0.6], [-0.75, 0.3, 1.0], 'body'), S('pawR', c.cream, [0.5, 0.36, 0.6], [0.75, 0.3, 1.0], 'body'),
    K('tail', c.coral, 0.34, 2.0, [1.3, 1.9, -0.9], 'body', 'y', 0.3, [-15, 0, -32]), S('tailTip', c.cream, 0.45, [1.85, 2.85, -1.15], 'tail'),
    S('patch', c.coral, [0.9, 0.7, 0.4], [0, 1.9, -1.05], 'body'),
  ]],
  ['Car', [
    B('floor', c.dark, [5.0, 0.4, 2.2], [0, 0.75, 0]),
    B('body', c.red, [5.2, 1.1, 2.4], [0, 1.45, 0], 'floor'),
    B('cabin', c.sky, [2.6, 1.0, 2.0], [-0.2, 2.5, 0], 'body'), B('roof', c.red, [2.9, 0.34, 2.3], [-0.2, 3.15, 0], 'cabin'),
    B('rack', c.yellow, [1.6, 0.3, 1.2], [-0.2, 3.45, 0], 'roof'),
    B('bonnet', c.coral, [1.1, 0.26, 1.8], [1.85, 2.1, 0], 'body'), B('boot', c.coral, [0.8, 0.26, 1.8], [-2.1, 2.1, 0], 'body'),
    ...[[1.55, 1], [-1.55, 1], [1.55, -1], [-1.55, -1]].map(([x, z], i) => K(`wheel${i}`, c.navy, 0.72, 0.5, [x, 0.75, z * 1.4], 'floor', 'z')),
    ...[[1.55, 1], [-1.55, 1], [1.55, -1], [-1.55, -1]].map(([x, z], i) => K(`hub${i}`, c.grey, 0.4, 0.26, [x, 0.75, z * 1.72], `wheel${i}`, 'z')),
    K('lampL', c.yellow, 0.36, 0.34, [2.65, 1.55, 0.75], 'body', 'x'), K('lampR', c.yellow, 0.36, 0.34, [2.65, 1.55, -0.75], 'body', 'x'),
    B('bumper', c.grey, [0.34, 0.4, 2.2], [-2.7, 1.1, 0], 'body'),
    B('doorF', c.white, [1.2, 0.7, 0.26], [0, 1.5, 1.28], 'body'), B('doorB', c.white, [1.2, 0.7, 0.26], [0, 1.5, -1.28], 'body'),
  ]],
  ['Snowman', [
    K('ice', c.sky, 2.4, 0.4, [0, 0.2, 0]),
    S('ball1', c.white, [1.65, 1.5, 1.65], [0, 1.7, 0], 'ice'), S('ball2', c.white, 1.2, [0, 3.7, 0], 'ball1'), S('ball3', c.white, 0.95, [0, 5.4, 0], 'ball2'),
    K('scarf', c.red, 1.0, 0.45, [0, 4.6, 0], 'ball2'), B('scarfEnd', c.red, [0.55, 1.2, 0.3], [0.55, 3.95, 1.1], 'scarf', [0, 0, 8]),
    K('brim', c.dark, 1.55, 0.36, [0, 6.15, 0], 'ball3'), K('hat', c.dark, 0.75, 1.0, [0, 6.75, 0], 'brim'), K('hatBand', c.yellow, 0.95, 0.5, [0, 6.6, 0], 'hat'),
    K('nose', c.orange, 0.32, 0.9, [0, 5.4, 1.2], 'ball3', 'z', 0.2),
    S('btn1', c.navy, 0.34, [0, 3.95, 1.12], 'ball2'), S('btn2', c.navy, 0.34, [0, 3.25, 1.1], 'ball2'),
    K('armL', c.bark, 0.24, 1.9, [-1.8, 4.2, 0], 'ball2', 'y', 0.22, [0, 0, 62]), K('armR', c.bark, 0.24, 1.9, [1.8, 4.2, 0], 'ball2', 'y', 0.22, [0, 0, -62]),
    S('mitL', c.green, 0.42, [-2.65, 4.65, 0], 'armL'), S('mitR', c.green, 0.42, [2.65, 4.65, 0], 'armR'),
    K('gift', c.purple, 0.65, 0.8, [1.6, 0.75, 1.3], 'ice'), S('bow', c.yellow, [0.5, 0.3, 0.5], [1.6, 1.3, 1.3], 'gift'),
  ]],
  ['Lighthouse', [
    K('sea', c.sky, 2.8, 0.36, [0, 0.18, 0]), K('rock', c.grey, 2.1, 0.8, [0, 0.7, 0], 'sea', 'y', 1.7),
    K('tower1', c.white, 1.4, 1.4, [0, 1.75, 0], 'rock', 'y', 1.22), K('tower2', c.red, 1.22, 1.3, [0, 3.05, 0], 'tower1', 'y', 1.05), K('tower3', c.white, 1.05, 1.2, [0, 4.25, 0], 'tower2', 'y', 0.92),
    K('deck', c.navy, 1.35, 0.34, [0, 5.0, 0], 'tower3'), K('lamp', c.yellow, 0.75, 0.9, [0, 5.6, 0], 'deck'), K('roof', c.red, 1.2, 0.9, [0, 6.5, 0], 'lamp', 'y', 0.3), S('knob', c.orange, 0.36, [0, 7.15, 0], 'roof'),
    B('door', c.wood, [0.8, 1.1, 0.34], [0, 1.65, 1.35], 'tower1'), B('step', c.cream, [1.2, 0.3, 0.6], [0, 1.2, 1.75], 'rock'),
    K('winF', c.sky, 0.42, 0.4, [0, 3.2, 1.12], 'tower2', 'z'), K('winB', c.sky, 0.42, 0.4, [0, 3.2, -1.12], 'tower2', 'z'), K('winL', c.sky, 0.38, 0.4, [-0.98, 4.3, 0], 'tower3', 'x'),
    B('boat', c.orange, [1.1, 0.5, 0.6], [-1.6, 0.6, 1.75], 'sea', [0, 40, 0]), S('bush', c.green, [0.6, 0.5, 0.6], [1.3, 1.3, -0.9], 'rock'),
  ]],
  ['Windmill', [
    K('ground', c.green, 2.7, 0.4, [0, 0.2, 0]),
    K('tower1', c.cream, 1.45, 1.8, [0, 1.3, 0], 'ground', 'y', 1.25), K('tower2', c.cream, 1.25, 1.8, [0, 3.1, 0], 'tower1', 'y', 1.0),
    K('belt', c.wood, 1.42, 0.5, [0, 2.2, 0], 'tower2'), K('roof', c.red, 1.25, 1.1, [0, 4.55, 0], 'tower2', 'y', 0.35), S('knob', c.yellow, 0.36, [0, 5.25, 0], 'roof'),
    K('axle', c.dark, 0.4, 1.0, [0, 3.7, 1.25], 'tower2', 'z'),
    ...[45, 135, 225, 315].map((a, i) => B(`blade${i}`, i % 2 ? c.sky : c.white, [0.75, 2.1, 0.26], [Math.sin(a * D) * 1.55, 3.7 + Math.cos(a * D) * 1.55, 1.55], 'axle', [0, 0, -a])),
    K('hub', c.orange, 0.55, 0.4, [0, 3.7, 1.82], 'axle', 'z'),
    B('door', c.wood, [0.85, 1.2, 0.34], [0, 1.0, 1.38], 'tower1'), K('winB', c.sky, 0.42, 0.4, [0, 3.2, -1.15], 'tower2', 'z'), K('winL', c.sky, 0.42, 0.4, [-1.4, 1.5, 0], 'tower1', 'x'), K('winR', c.sky, 0.42, 0.4, [1.4, 1.5, 0], 'tower1', 'x'),
    S('bush1', c.leaf, 0.6, [-1.9, 0.75, 1.0], 'ground'), S('bush2', c.leaf, 0.55, [1.9, 0.7, -0.9], 'ground'), K('barrel', c.bark, 0.42, 0.75, [1.75, 0.75, 1.0], 'ground'),
  ]],
  ['Owl', [
    K('log', c.bark, 0.5, 5.0, [0, 0.5, 0], undefined, 'x'),
    S('body', c.purple, [1.7, 2.0, 1.3], [0, 2.8, 0], 'log'), S('belly', c.lilac, [1.05, 1.2, 0.4], [0, 2.2, 1.15], 'body'),
    S('head', c.purple, [1.55, 1.1, 1.25], [0, 4.9, 0.05], 'body'),
    P('earL', c.navy, [0.8, 0.9, 0.5], [-1.0, 5.55, 0], 'head', [0, 0, 22]), P('earR', c.navy, [0.8, 0.9, 0.5], [1.0, 5.55, 0], 'head', [0, 0, -22]),
    K('eyeL', c.white, 0.62, 0.4, [-0.66, 5.0, 1.15], 'head', 'z'), K('eyeR', c.white, 0.62, 0.4, [0.66, 5.0, 1.15], 'head', 'z'),
    K('pupL', c.yellow, 0.4, 0.26, [-0.66, 5.0, 1.45], 'eyeL', 'z'), K('pupR', c.yellow, 0.4, 0.26, [0.66, 5.0, 1.45], 'eyeR', 'z'),
    S('beak', c.orange, [0.34, 0.42, 0.4], [0, 4.45, 1.35], 'head'),
    S('wingL', c.navy, [0.5, 1.35, 0.85], [-1.65, 2.9, 0], 'body'), S('wingR', c.navy, [0.5, 1.35, 0.85], [1.65, 2.9, 0], 'body'),
    S('footL', c.orange, [0.45, 0.32, 0.5], [-0.65, 1.05, 0.6], 'body'), S('footR', c.orange, [0.45, 0.32, 0.5], [0.65, 1.05, 0.6], 'body'),
    S('tail', c.navy, [0.8, 1.0, 0.36], [0, 1.6, -1.15], 'body', [25, 0, 0]), S('leafA', c.green, [0.65, 0.28, 0.45], [2.1, 1.05, 0.1], 'log'), S('leafB', c.green, [0.6, 0.28, 0.45], [-2.1, 1.05, 0], 'log'),
    S('back', c.lilac, [0.8, 0.9, 0.36], [0, 3.6, -1.2], 'body'),
  ]],
  ['Robot', [
    B('footL', c.dark, [1.1, 0.5, 1.5], [-0.75, 0.25, 0.1]), B('footR', c.dark, [1.1, 0.5, 1.5], [0.75, 0.25, 0.1]),
    K('legL', c.grey, 0.42, 1.0, [-0.75, 1.0, 0], 'footL'), K('legR', c.grey, 0.42, 1.0, [0.75, 1.0, 0], 'footR'),
    B('hips', c.navy, [2.4, 0.5, 1.4], [0, 1.7, 0], ['legL', 'legR']), B('body', c.blue, [2.8, 2.0, 1.7], [0, 2.95, 0], 'hips'),
    B('panel', c.yellow, [1.6, 1.1, 0.3], [0, 3.0, 0.95], 'body'), K('dial', c.red, 0.42, 0.3, [0, 3.0, 1.2], 'panel', 'z'), B('pack', c.orange, [1.7, 1.3, 0.5], [0, 3.0, -1.05], 'body'),
    K('tankL', c.teal, 0.36, 1.3, [-0.45, 3.0, -1.5], 'pack'), K('tankR', c.teal, 0.36, 1.3, [0.45, 3.0, -1.5], 'pack'),
    S('shL', c.red, 0.58, [-1.75, 3.6, 0], 'body'), S('shR', c.red, 0.58, [1.75, 3.6, 0], 'body'), K('armL', c.grey, 0.34, 1.4, [-1.95, 2.6, 0], 'shL'), K('armR', c.grey, 0.34, 1.4, [1.95, 2.6, 0], 'shR'), S('handL', c.dark, 0.48, [-1.95, 1.7, 0], 'armL'), S('handR', c.dark, 0.48, [1.95, 1.7, 0], 'armR'),
    K('neck', c.grey, 0.55, 0.4, [0, 4.1, 0], 'body'), B('head', c.sky, [2.2, 1.5, 1.6], [0, 5.0, 0], 'neck'), K('eyeL', c.white, 0.44, 0.34, [-0.5, 5.2, 0.85], 'head', 'z'), K('eyeR', c.white, 0.44, 0.34, [0.5, 5.2, 0.85], 'head', 'z'), B('mouth', c.navy, [1.2, 0.42, 0.28], [0, 4.55, 0.88], 'head'),
    K('earL', c.orange, 0.42, 0.4, [-1.2, 5.0, 0], 'head', 'x'), K('earR', c.orange, 0.42, 0.4, [1.2, 5.0, 0], 'head', 'x'), K('aerial', c.dark, 0.24, 0.7, [0, 6.0, 0], 'head'), S('bulb', c.red, 0.4, [0, 6.6, 0], 'aerial'),
  ]],
  ['House', [
    B('base', c.leaf, [6.6, 0.5, 5.8], [0, 0.25, 0]),
    B('frontWall', c.pink, [4.4, 2.6, 0.36], [0, 1.8, 1.8], 'base'), B('backWall', c.pink, [4.4, 2.6, 0.36], [0, 1.8, -1.8], 'base'), B('leftWall', c.pink, [0.36, 2.6, 3.22], [-2.02, 1.8, 0], 'base'), B('rightWall', c.pink, [0.36, 2.6, 3.22], [2.02, 1.8, 0], 'base'),
    B('chest', c.purple, [1.5, 1.2, 1.3], [0, 1.1, 0], 'base'),
    P('frontGable', c.yellow, [4.4, 1.7, 0.36], [0, 3.1, 1.8], 'frontWall'), P('backGable', c.yellow, [4.4, 1.7, 0.36], [0, 3.1, -1.8], 'backWall'),
    B('roofL', c.red, [3.2, 0.28, 4.7], roof(-1, 1.62, 0.15), ['frontGable', 'backGable', 'leftWall'], roofR(-1)), B('roofR', c.red, [3.2, 0.28, 4.7], roof(1, 1.62, 0.15), ['frontGable', 'backGable', 'rightWall'], roofR(1)),
    B('stripeL1', c.white, [2.5, 0.26, 0.8], roof(-1, 1.75, 0.42, 1.0), 'roofL', roofR(-1)), B('stripeL2', c.white, [2.5, 0.26, 0.8], roof(-1, 1.75, 0.42, -0.95), 'roofL', roofR(-1)), B('stripeR', c.white, [2.5, 0.26, 0.8], roof(1, 1.75, 0.42, 0.75), 'roofR', roofR(1)),
    K('ridge', c.orange, 0.3, 5.0, [0, 5.02, 0], ['roofL', 'roofR'], 'z'),
    B('chimney', c.wood, [0.95, 1.7, 0.95], [1.35, 4.75, -1.25], 'roofR'), B('chimneyCap', c.grey, [1.25, 0.3, 1.25], [1.35, 5.75, -1.25], 'chimney'),
    B('door', c.blue, [1.1, 1.75, 0.26], [0, 1.48, 2.11], 'frontWall', null, 'door'), B('step', c.grey, [1.7, 0.46, 0.75], [0, 0.73, 2.37], 'base'),
    B('winFL', c.sky, [0.9, 0.9, 0.26], [-1.35, 2.0, 2.11], 'frontWall', null, 'window'), B('winFR', c.sky, [0.9, 0.9, 0.26], [1.35, 2.0, 2.11], 'frontWall', null, 'window'), K('roundWin', c.sky, 0.5, 0.26, [0, 3.8, 2.11], 'frontGable', 'z'),
    B('winL', c.sky, [0.26, 0.95, 1.2], [-2.33, 2.0, 0], 'leftWall'), B('winR', c.sky, [0.26, 0.95, 1.2], [2.33, 2.0, 0], 'rightWall'), B('backDoor', c.orange, [1.2, 1.7, 0.26], [0, 1.6, -2.11], 'backWall'),
    K('potL', c.orange, 0.42, 0.7, [-2.7, 0.85, 2.25], 'base'), S('bushL', c.green, 0.68, [-2.7, 1.72, 2.25], 'potL'), K('potR', c.orange, 0.42, 0.7, [2.7, 0.85, -2.25], 'base'), S('bushR', c.green, 0.68, [2.7, 1.72, -2.25], 'potR'),
  ]],
  ['Castle', [
    B('base', c.leaf, [6.4, 0.45, 6.0], [0, 0.22, 0]), B('keep', c.lilac, [2.6, 3.6, 2.4], [0, 2.25, 0], 'base'),
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z], i) => K(`tower${i}`, c.grey, 0.78, 2.8, [x * 2.2, 1.85, z * 2.0], 'base')),
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z], i) => K(`roof${i}`, i % 2 ? c.blue : c.red, 1.05, 1.5, [x * 2.2, 4.0, z * 2.0], `tower${i}`, 'y', 0.24)),
    B('wallF', c.grey, [3.0, 1.6, 0.5], [0, 1.25, 2.1], 'base'), B('wallB', c.grey, [3.0, 1.6, 0.5], [0, 1.25, -2.1], 'base'), B('wallL', c.grey, [0.5, 1.6, 2.6], [-2.2, 1.25, 0], 'base'), B('wallR', c.grey, [0.5, 1.6, 2.6], [2.2, 1.25, 0], 'base'),
    B('gate', c.wood, [1.3, 1.3, 0.34], [0, 1.1, 2.45], 'wallF'), B('bridge', c.bark, [1.5, 0.28, 1.0], [0, 0.58, 2.75], 'base'),
    B('crownT', c.purple, [3.0, 0.45, 2.8], [0, 4.2, 0], 'keep'), K('turret', c.lilac, 0.8, 1.4, [0, 5.1, 0], 'crownT'), K('spire', c.red, 1.1, 1.5, [0, 6.5, 0], 'turret', 'y', 0.24), S('gem', c.yellow, 0.36, [0, 7.45, 0], 'spire'),
    B('winF', c.sky, [0.75, 0.95, 0.28], [0, 3.0, 1.28], 'keep'), B('winB', c.sky, [0.75, 0.95, 0.28], [0, 3.0, -1.28], 'keep'), B('flagL', c.yellow, [0.28, 1.1, 0.75], [-1.38, 3.0, 0], 'keep'), B('flagR', c.yellow, [0.28, 1.1, 0.75], [1.38, 3.0, 0], 'keep'),
    B('tipF', c.orange, [0.9, 0.4, 0.6], [-0.8, 2.2, 2.1], 'wallF'), B('tipF2', c.orange, [0.9, 0.4, 0.6], [0.8, 2.2, 2.1], 'wallF'),
  ]],
  ['Train', [
    B('rail', c.dark, [7.4, 0.36, 2.6], [0, 0.18, 0]), B('chassis', c.navy, [4.2, 0.5, 1.7], [1.1, 1.0, 0], 'rail'),
    K('boiler', c.red, 0.95, 2.4, [1.9, 2.15, 0], 'chassis', 'x'), K('face', c.yellow, 0.75, 0.34, [3.2, 2.15, 0], 'boiler', 'x'), K('lamp', c.white, 0.38, 0.3, [3.45, 2.3, 0], 'face', 'x'),
    K('funnel', c.dark, 0.42, 1.1, [2.5, 3.4, 0], 'boiler', 'y', 0.65), K('dome', c.orange, 0.5, 0.6, [1.4, 3.15, 0], 'boiler'), K('hoop', c.blue, 1.08, 0.4, [1.5, 2.15, 0], 'boiler', 'x'),
    B('cab', c.red, [1.5, 2.2, 1.8], [-0.25, 2.35, 0], 'chassis'), B('cabRoof', c.navy, [2.0, 0.34, 2.3], [-0.25, 3.6, 0], 'cab'), B('cabWinF', c.sky, [0.8, 0.8, 0.28], [-0.25, 2.7, 0.98], 'cab'), B('cabWinB', c.sky, [0.8, 0.8, 0.28], [-0.25, 2.7, -0.98], 'cab'),
    ...[[2.5, 1], [0.9, 1], [2.5, -1], [0.9, -1]].map(([x, z], i) => K(`wheel${i}`, c.yellow, 0.62, 0.4, [x, 0.95, z * 1.1], 'chassis', 'z')),
    B('bar1', c.grey, [2.3, 0.4, 0.28], [1.7, 0.95, 1.42], ['wheel0', 'wheel1']), B('bar2', c.grey, [2.3, 0.4, 0.28], [1.7, 0.95, -1.42], ['wheel2', 'wheel3']),
    B('plough', c.orange, [0.5, 0.7, 1.6], [3.35, 0.75, 0], 'chassis', [0, 0, -20]),
    B('truck', c.green, [2.0, 1.1, 1.8], [-2.45, 1.45, 0], 'rail'), K('tw0', c.yellow, 0.5, 0.36, [-2.45, 0.8, 1.05], 'truck', 'z'), K('tw1', c.yellow, 0.5, 0.36, [-2.45, 0.8, -1.05], 'truck', 'z'),
    S('load1', c.purple, 0.6, [-2.9, 2.3, 0.35], 'truck'), S('load2', c.pink, 0.6, [-2.0, 2.3, -0.3], 'truck'),
  ]],
  ['Burger', [
    K('plate', c.sky, 2.4, 0.36, [0, 0.18, 0]),
    K('bunLow', c.wood, 1.75, 0.7, [0, 0.7, 0], 'plate'),
    K('patty', c.bark, 1.9, 0.7, [0, 1.4, 0], 'bunLow'),
    B('cheese', c.yellow, [3.2, 0.5, 3.2], [0, 1.98, 0], 'patty', [0, 30, 0]),
    K('tomato', c.red, 1.6, 0.6, [0, 2.5, 0], 'cheese'),
    K('salad', c.green, 1.9, 0.5, [0, 3.0, 0], 'tomato'),
    S('bunTop', c.wood, [1.8, 1.15, 1.8], [0, 3.45, 0], 'salad'),
  ]],
  ['Gift', [
    B('tray', c.lilac, [4.0, 0.36, 4.0], [0, 0.18, 0]),
    B('box', c.purple, [3.0, 2.4, 3.0], [0, 1.55, 0], 'tray'),
    B('lid', c.pink, [3.4, 0.7, 3.4], [0, 3.05, 0], 'box'),
    B('bandF', c.yellow, [0.7, 2.2, 0.26], [0, 1.5, 1.6], 'box'), B('bandB', c.yellow, [0.7, 2.2, 0.26], [0, 1.5, -1.6], 'box'),
    B('bandL', c.yellow, [0.26, 2.2, 0.7], [-1.6, 1.5, 0], 'box'), B('bandR', c.yellow, [0.26, 2.2, 0.7], [1.6, 1.5, 0], 'box'),
    S('bowL', c.red, [0.85, 0.5, 0.5], [-0.8, 3.75, 0], 'lid', [0, 0, 20]), S('bowR', c.red, [0.85, 0.5, 0.5], [0.8, 3.75, 0], 'lid', [0, 0, -20]),
    S('knot', c.orange, 0.5, [0, 3.75, 0], ['bowL', 'bowR']),
  ]],
  ['Cactus', [
    K('pot', c.coral, 1.0, 1.5, [0, 0.75, 0], undefined, 'y', 1.35), K('rim', c.orange, 1.55, 0.5, [0, 1.6, 0], 'pot'), K('sand', c.cream, 1.25, 0.24, [0, 1.93, 0], 'rim'),
    K('trunk', c.leaf, 0.85, 2.6, [0, 3.2, 0], 'sand'), S('top', c.leaf, 0.88, [0, 4.5, 0], 'trunk'),
    K('armL', c.green, 0.42, 1.1, [-1.3, 3.1, 0], 'trunk', 'x'), K('upL', c.green, 0.44, 1.2, [-1.75, 3.7, 0], 'armL'),
    K('armR', c.green, 0.42, 1.1, [1.3, 3.6, 0], 'trunk', 'x'), K('upR', c.green, 0.44, 1.1, [1.75, 4.15, 0], 'armR'),
    S('bloom', c.pink, [0.62, 0.4, 0.62], [0, 5.4, 0], 'top'), S('bloomL', c.yellow, 0.42, [-1.75, 4.5, 0], 'upL'),
  ]],
  ['Duck', [
    K('water', c.sky, 2.8, 0.36, [0, 0.18, 0]), S('body', c.yellow, [1.9, 1.15, 1.4], [0, 1.3, 0], 'water'),
    S('tail', c.orange, [0.7, 0.5, 0.6], [-1.8, 1.9, 0], 'body', [0, 0, -30]), S('wingF', c.orange, [0.95, 0.6, 0.36], [-0.25, 1.45, 1.35], 'body'), S('wingB', c.orange, [0.95, 0.6, 0.36], [-0.25, 1.45, -1.35], 'body'),
    S('head', c.yellow, 1.05, [1.2, 3.0, 0], 'body'), B('beak', c.red, [0.8, 0.5, 0.9], [2.3, 2.85, 0], 'head'),
    K('eyeF', c.white, 0.4, 0.34, [1.5, 3.35, 0.85], 'head', 'z'), K('eyeB', c.white, 0.4, 0.34, [1.5, 3.35, -0.85], 'head', 'z'),
    S('tuft', c.orange, [0.42, 0.4, 0.42], [1.05, 4.1, 0], 'head'),
    S('lily', c.green, [0.8, 0.28, 0.8], [-1.5, 0.5, 1.6], 'water'),
  ]],
  ['UFO', [
    K('beam', c.mint, 1.5, 1.6, [0, 0.8, 0], undefined, 'y', 0.8), K('ring', c.grey, 1.3, 0.5, [0, 1.8, 0], 'beam', 'y', 1.7),
    S('saucer', c.purple, [2.7, 0.75, 2.7], [0, 2.5, 0], 'ring'), K('deck', c.navy, 1.7, 0.4, [0, 3.1, 0], 'saucer'), S('dome', c.sky, [1.25, 1.2, 1.25], [0, 3.5, 0], 'deck'), S('bulb', c.red, 0.42, [0, 4.8, 0], 'dome'),
    ...ring(6, 2.35).map(([x, z], i) => S('lamp' + i, [c.yellow, c.pink, c.green][i % 3], 0.46, [x, 2.6, z], 'saucer')),
  ]],
  ['Bee', [
    S('body', c.yellow, [1.9, 1.25, 1.25], [0, 2.4, 0]), K('band1', c.dark, 1.28, 0.5, [-0.35, 2.4, 0], 'body', 'x'), K('band2', c.dark, 1.08, 0.46, [-1.15, 2.4, 0], 'body', 'x'),
    S('head', c.orange, 0.95, [1.95, 2.6, 0], 'body'), K('eyeF', c.white, 0.42, 0.34, [2.3, 2.95, 0.85], 'head', 'z'), K('eyeB', c.white, 0.42, 0.34, [2.3, 2.95, -0.85], 'head', 'z'), S('nose', c.red, 0.38, [2.9, 2.45, 0], 'head'),
    S('wingF', c.sky, [0.75, 1.25, 0.28], [0, 3.95, 0.75], 'body', [30, 0, 10]), S('wingB', c.sky, [0.75, 1.25, 0.28], [0, 3.95, -0.75], 'body', [-30, 0, 10]),
    K('sting', c.dark, 0.42, 0.9, [-2.1, 2.4, 0], 'body', 'x', 0.3, [0, 0, 90]),
    K('feelF', c.dark, 0.22, 0.9, [2.1, 3.75, 0.4], 'head', 'y', 0.22, [18, 0, -8]), K('feelB', c.dark, 0.22, 0.9, [2.1, 3.75, -0.4], 'head', 'y', 0.22, [-18, 0, -8]),
    S('tipF', c.pink, 0.38, [2.2, 4.3, 0.55], 'feelF'), S('tipB', c.pink, 0.38, [2.2, 4.3, -0.55], 'feelB'),
  ]],
  ['Turtle', [
    S('belly', c.cream, [2.0, 0.6, 1.7], [0, 1.0, 0]), S('shell', c.leaf, [2.1, 1.5, 1.8], [0, 1.6, 0], 'belly'),
    S('plateT', c.yellow, [0.85, 0.36, 0.8], [0, 3.0, 0], 'shell'), ...ring(5, 1.35).map(([x, z], i) => S('spot' + i, i % 2 ? c.orange : c.mint, [0.52, 0.48, 0.52], [x, 2.4, z * 0.9], 'shell')),
    K('neck', c.green, 0.55, 1.1, [2.1, 1.6, 0], 'shell', 'x'), S('head', c.green, 0.85, [3.0, 2.1, 0], 'neck'), K('eyeF', c.white, 0.4, 0.32, [3.25, 2.45, 0.78], 'head', 'z'), K('eyeB', c.white, 0.4, 0.32, [3.25, 2.45, -0.78], 'head', 'z'),
    ...[[1.2, 1], [-1.2, 1], [1.2, -1], [-1.2, -1]].map(([x, z], i) => S('leg' + i, c.green, [0.6, 0.55, 0.55], [x, 0.6, z * 1.45], 'belly')), S('tail', c.green, [0.6, 0.38, 0.38], [-2.2, 1.1, 0], 'belly'),
  ]],
  ['Penguin', [
    K('ice', c.sky, 2.3, 0.4, [0, 0.2, 0]), S('footL', c.orange, [0.6, 0.34, 0.75], [-0.65, 0.6, 0.55], 'ice'), S('footR', c.orange, [0.6, 0.34, 0.75], [0.65, 0.6, 0.55], 'ice'),
    S('body', c.navy, [1.6, 1.8, 1.35], [0, 2.3, 0], ['footL', 'footR']), S('tummy', c.white, [1.05, 1.25, 0.45], [0, 2.1, 1.1], 'body'), S('wingL', c.navy, [0.4, 1.1, 0.65], [-1.65, 2.5, 0], 'body', [0, 0, -14]), S('wingR', c.navy, [0.4, 1.1, 0.65], [1.65, 2.5, 0], 'body', [0, 0, 14]),
    S('head', c.navy, 1.2, [0, 4.5, 0], 'body'), S('face', c.white, [0.85, 0.7, 0.4], [0, 4.45, 1.0], 'head'), K('eyeL', c.mint, 0.4, 0.3, [-0.45, 4.75, 1.3], 'face', 'z'), K('eyeR', c.mint, 0.4, 0.3, [0.45, 4.75, 1.3], 'face', 'z'), S('beak', c.orange, [0.42, 0.34, 0.45], [0, 4.2, 1.5], 'face'),
    K('scarf', c.red, 1.15, 0.42, [0, 3.6, 0], 'body'), B('scarfEnd', c.red, [0.6, 1.0, 0.3], [-0.7, 3.1, 1.25], 'scarf', [0, 0, -8]),
    K('hat', c.red, 1.0, 0.8, [0, 5.7, 0], 'head', 'y', 0.55), S('pom', c.white, 0.42, [0, 6.3, 0], 'hat'), S('egg', c.cream, [0.5, 0.62, 0.5], [1.55, 0.95, 1.0], 'ice'),
  ]],
  ['Cake', [
    K('dish', c.grey, 3.0, 0.36, [0, 0.18, 0]), K('tier1', c.pink, 2.2, 1.3, [0, 1.0, 0], 'dish'), K('trim1', c.white, 2.35, 0.5, [0, 0.75, 0], 'tier1'), K('tier2', c.cream, 1.55, 1.2, [0, 2.2, 0], 'tier1'), K('trim2', c.purple, 1.7, 0.5, [0, 2.1, 0], 'tier2'), K('tier3', c.mint, 0.95, 1.0, [0, 3.3, 0], 'tier2'), K('trim3', c.red, 1.1, 0.5, [0, 3.2, 0], 'tier3'),
    K('candle', c.yellow, 0.34, 1.0, [0, 4.25, 0], 'tier3'), S('flame', c.orange, [0.36, 0.5, 0.36], [0, 5.0, 0], 'candle'),
    ...ring(5, 1.9, 0.3).map(([x, z], i) => S('berry' + i, i % 2 ? c.blue : c.red, 0.42, [x, 1.75, z], 'tier1')),
    ...ring(4, 1.25, 0.8).map(([x, z], i) => S('drop' + i, c.sky, 0.38, [x, 2.85, z], 'tier2')),
  ]],
  ['Plane', [
    K('body', c.white, 0.95, 4.2, [0, 2.4, 0], undefined, 'x'), S('nose', c.red, [0.8, 0.95, 0.95], [2.2, 2.4, 0], 'body'), K('spin', c.dark, 0.42, 0.9, [3.2, 2.4, 0], 'nose', 'x'),
    B('bladeA', c.yellow, [0.26, 2.2, 0.6], [3.6, 2.4, 0], 'spin', [35, 0, 0]), K('cap', c.orange, 0.45, 0.34, [3.85, 2.4, 0], 'bladeA', 'x'),
    S('rear', c.white, [1.1, 0.9, 0.9], [-2.2, 2.4, 0], 'body'), B('wingF', c.blue, [1.5, 0.34, 2.4], [0.4, 2.1, 1.9], 'body'), B('wingB', c.blue, [1.5, 0.34, 2.4], [0.4, 2.1, -1.9], 'body'),
    K('tankF', c.red, 0.4, 1.4, [0.4, 2.1, 3.2], 'wingF', 'x'), K('tankB', c.red, 0.4, 1.4, [0.4, 2.1, -3.2], 'wingB', 'x'),
    B('fin', c.red, [1.0, 1.3, 0.34], [-2.6, 3.6, 0], 'rear'), B('tailWing', c.blue, [0.9, 0.3, 2.8], [-2.8, 2.6, 0], 'rear'),
    S('glass', c.sky, [0.95, 0.65, 0.65], [0.5, 3.2, 0], 'body'), K('winF', c.sky, 0.4, 0.34, [-0.8, 2.6, 0.9], 'body', 'z'), K('winB', c.sky, 0.4, 0.34, [-0.8, 2.6, -0.9], 'body', 'z'), K('belt', c.green, 1.1, 0.55, [-1.5, 2.4, 0], 'body', 'x'),
    B('legF', c.grey, [0.4, 0.9, 0.4], [0.9, 1.2, 0.7], 'body'), B('legB', c.grey, [0.4, 0.9, 0.4], [0.9, 1.2, -0.7], 'body'), K('wheelF', c.dark, 0.55, 0.4, [0.9, 0.6, 1.05], 'legF', 'z'), K('wheelB', c.dark, 0.55, 0.4, [0.9, 0.6, -1.05], 'legB', 'z'),
  ]],
].map(([name, parts]) => ({ name, parts })).sort((a, b) => a.parts.length - b.parts.length);

/** Screw and box colours, each with its darker edge. */
export const SCREW_COLORS = [['#ff0022', '#9c0015'], ['#0055ff', '#002a8f'], ['#00d936', '#00701c'], ['#ffe100', '#a37c00'], ['#9b00ff', '#50008a'], ['#ff7a00', '#9c4300'], ['#00ccff', '#00708f'], ['#ff0a96', '#94004f'], ['#28346f', '#0c1230']];

// The second time round a shape is mirrored and in fresh colours.
const swap = new Map([['red', 'blue'], ['pink', 'mint'], ['orange', 'purple'], ['yellow', 'sky'], ['green', 'coral'], ['rose', 'teal'], ['lilac', 'cream']].flatMap(([a, b]) => [[c[a], c[b]], [c[b], c[a]]]));

const shapeOf = (n) => models[(n - 1) % models.length];
/** Parts of level n. Every level has another shape; one comes back only after all the others. */
export function partsFor(n) {
  const again = n > models.length;
  return shapeOf(n).parts.map((p) => (again ? { ...p, pos: [-p.pos[0], p.pos[1], p.pos[2]], rot: [p.rot[0], -p.rot[1], -p.rot[2]], color: swap.get(p.color) || p.color } : { ...p }));
}
export const nameOf = (n) => shapeOf(n).name;
export const LEVELS = 60;
