// Plain solids for a part: used for ray casting (tool) and, for some kinds, on screen.
export function solidGeometry(THREE, p, detail = 1) {
  const s = p.size;
  if (p.kind === 'box') return new THREE.BoxGeometry(...s);
  if (p.kind === 'cyl') return new THREE.CylinderGeometry(s[2], s[0], s[1], 24 * detail);
  if (p.kind === 'ball') return new THREE.SphereGeometry(1, 24 * detail, 16 * detail).scale(...s);
  const shape = new THREE.Shape();
  shape.moveTo(-s[0] / 2, 0);
  shape.lineTo(s[0] / 2, 0);
  shape.lineTo(0, s[1]);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: s[2], bevelEnabled: false }).translate(0, 0, -s[2] / 2);
}

/** Is a point (in the part's own frame) inside it, grown by g? */
export function contains(p, [x, y, z], g = 0) {
  const s = p.size;
  if (p.kind === 'box') return Math.abs(x) < s[0] / 2 + g && Math.abs(y) < s[1] / 2 + g && Math.abs(z) < s[2] / 2 + g;
  if (p.kind === 'cyl') {
    const t = y / s[1] + 0.5;
    return t * s[1] > -g && t * s[1] < s[1] + g && Math.hypot(x, z) < s[0] + (s[2] - s[0]) * t + g;
  }
  if (p.kind === 'ball') return (x / (s[0] + g)) ** 2 + (y / (s[1] + g)) ** 2 + (z / (s[2] + g)) ** 2 < 1;
  const [w, h, d] = s, k = h / Math.hypot(h, w / 2);
  return Math.abs(z) < d / 2 + g && y > -g && Math.abs(x) * k + (y - h) * (w / 2) / Math.hypot(h, w / 2) < g;
}

/** Points all over a part's surface with their normals, in its own frame. */
export function surface(p) {
  const s = p.size, out = [], add = (pos, n) => out.push({ p: pos, n });
  const span = (w, step = 0.2) => { const n = Math.max(0, Math.floor((w / 2 - 0.2) / step)); return Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * step); };
  if (p.kind === 'box') {
    for (const sg of [1, -1]) {
      for (const u of span(s[2])) for (const v of span(s[1])) add([sg * s[0] / 2, v, u], [sg, 0, 0]);
      for (const u of span(s[0])) for (const v of span(s[2])) add([u, sg * s[1] / 2, v], [0, sg, 0]);
      for (const u of span(s[0])) for (const v of span(s[1])) add([u, v, sg * s[2] / 2], [0, 0, sg]);
    }
  } else if (p.kind === 'cyl') {
    const [r, h, t] = s, slope = (r - t) / h, l = Math.hypot(1, slope);
    for (const y of span(h)) {
      const q = r + (t - r) * (y / h + 0.5), n = Math.max(8, Math.round((q * 6.28) / 0.28));
      for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; add([Math.sin(a) * q, y, Math.cos(a) * q], [Math.sin(a) / l, slope / l, Math.cos(a) / l]); }
    }
    for (const [sg, R] of [[1, t], [-1, r]]) for (let q = 0; q <= R - 0.2; q += 0.22) { const n = q ? Math.round((q * 6.28) / 0.26) : 1; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; add([Math.sin(a) * q, sg * h / 2, Math.cos(a) * q], [0, sg, 0]); } }
  } else if (p.kind === 'ball') {
    const n = Math.round(60 + 60 * Math.max(...s) ** 2);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [Math.cos(a) * r, y, Math.sin(a) * r];
      const m = d.map((v, k) => v / s[k]), l = Math.hypot(...m);
      add(d.map((v, k) => v * s[k]), m.map((v) => v / l));
    }
  } else {
    const [w, h, d] = s, l = Math.hypot(h, w / 2);
    for (let y = 0.2; y < h; y += 0.16) for (let x = -w / 2; x <= w / 2; x += 0.16) for (const sg of [1, -1]) add([x, y, sg * d / 2], [0, 0, sg]);
    for (const sg of [1, -1]) for (let t = 0.15; t < 0.9; t += 0.1) add([sg * (w / 2) * (1 - t), h * t, 0], [sg * h / l, (w / 2) / l, 0]);
  }
  return out;
}
