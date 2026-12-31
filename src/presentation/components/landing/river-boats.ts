import * as THREE from "three";

/** Satu meter dalam satuan adegan, dihitung dari orang di siring: 1,9 satuan untuk tinggi 1,65 m. Semua ukuran di berkas ini dalam meter. */
export const METER = 1.9 / 1.65;

type Point = number[];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const hue = (hex: string) => new THREE.Color(hex).convertLinearToSRGB();

/** Kumpulan bidang berwarna. Atribut `paint` berisi warna, dan angka keempatnya 1 untuk kaca. */
class Shell {
  private points: number[] = [];
  private paints: number[] = [];

  quad(corners: Point[], paint: THREE.Color, glass = 0) {
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      this.points.push(...corners[corner]);
      this.paints.push(paint.r, paint.g, paint.b, glass);
    }
  }
  /** Bidang di satu sisi lambung; sisi kiri dibalik supaya tetap menghadap ke luar. */
  side(side: number, corners: Point[], paint: THREE.Color, glass = 0) {
    this.quad(side < 0 ? [...corners].reverse() : corners, paint, glass);
  }
  box([x, y, z]: Point, [w, h, l]: Point, paint: THREE.Color) {
    const p = (i: number, j: number, k: number) => [x + (i * w) / 2, y + (j * h) / 2, z + (k * l) / 2];
    this.quad([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], paint);
    this.quad([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], paint);
    this.quad([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], paint);
    this.quad([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], paint);
    this.quad([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], paint);
  }
  tube([ax, ay, az]: Point, [bx, by, bz]: Point, thick: number, paint: THREE.Color) {
    const [a, b] = [new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)];
    const way = b.clone().sub(a).normalize();
    const u = new THREE.Vector3(0, 0, 1).cross(way).normalize();
    const v = way.clone().cross(u);
    const at = (end: THREE.Vector3, i: number) =>
      end
        .clone()
        .addScaledVector(u, Math.cos((i / 3) * Math.PI) * thick)
        .addScaledVector(v, Math.sin((i / 3) * Math.PI) * thick)
        .toArray();
    for (let i = 0; i < 6; i++) this.quad([at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], paint);
  }
  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.points, 3));
    geometry.setAttribute("paint", new THREE.Float32BufferAttribute(this.paints, 4));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Speedboat Tarakan–Tanjung Selor, 10 m × 2,2 m: lambung putih berlis biru, satu kabin berjendela, dua mesin tempel. Haluan ke +x. */
export function speedboatGeometry() {
  const shell = new Shell();
  const [white, blue, bottom, deck, glass, dark] = ["#f4f3ee", "#1f5fa8", "#27364a", "#d9dcdc", "#141c28", "#20242c"].map(hue);
  const X = (t: number) => (t - 0.5) * 10;
  const half = (t: number) => 1.11 * (t < 0.5 ? mix(0.93, 1, t / 0.5) : 1 - ((t - 0.5) / 0.5) ** 2.5);
  const sheer = (t: number) => 0.8 + 0.43 * step(0.45, 1, t);
  // Penampang dari lunas ke bibir: dasar, badan putih, satu lis biru.
  const ring = (t: number, side: number) => {
    const low = mix(0.13, 0.93, step(0.62, 1, t) ** 1.25);
    const at = (k: number) => [X(t), mix(low, sheer(t), k), side * half(t) * mix(0.84, 1, k ** 0.7)];
    return [[X(t), mix(-0.3, 1.04, step(0.68, 1.02, t) ** 1.6), 0], at(0), at(0.62), at(1)];
  };
  const bands = [bottom, white, blue];
  const rows = 40;
  for (let i = 0; i < rows; i++) {
    const [s, t] = [i / rows, (i + 1) / rows];
    for (const side of [-1, 1]) {
      const [a, b] = [ring(s, side), ring(t, side)];
      bands.forEach((band, k) => shell.side(side, [a[k], b[k], b[k + 1], a[k + 1]], band));
    }
    shell.quad(
      [
        [X(s), sheer(s), half(s)],
        [X(t), sheer(t), half(t)],
        [X(t), sheer(t), -half(t)],
        [X(s), sheer(s), -half(s)],
      ],
      deck,
    );
  }
  const stern = [ring(0, 1), ring(0, -1)];
  bands.forEach((band, k) => shell.quad([stern[1][k], stern[0][k], stern[0][k + 1], stern[1][k + 1]], band));

  // Kabin: dinding sedikit miring, atap melengkung, kaca depan miring.
  const [back, front, nose] = [0.17, 0.66, 0.79];
  const top = (t: number) => sheer(0.3) + 0.89 - 0.09 * step(0.5, front, t);
  const profile = (t: number, side: number) => [
    [X(t), sheer(t) - 0.014, side * half(t) * 0.85],
    [X(t), top(t) - 0.09, side * half(t) * 0.77],
    [X(t), top(t), side * half(t) * 0.62],
    [X(t), top(t) + 0.05, 0],
  ];
  const foot = (z: number) => [X(nose) - Math.abs(z) * 0.43, sheer(nose) + 0.04, z * half(nose) * 0.84];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const [a, b] = [profile(mix(back, front, i / 14), side), profile(mix(back, front, (i + 1) / 14), side)];
      for (let k = 0; k < 3; k++) shell.side(side, [a[k], b[k], b[k + 1], a[k + 1]], white);
    }
    for (let pane = 0; pane < 4; pane++) {
      const point = (at: number, up: number) => {
        const [low, high] = profile(mix(back + 0.02, front - 0.005, at / 4), side);
        return [low[0], mix(low[1], high[1], up), mix(low[2], high[2], up) + side * 0.018];
      };
      shell.side(side, [point(pane + 0.05, 0.4), point(pane + 0.95, 0.4), point(pane + 0.95, 0.9), point(pane + 0.05, 0.9)], glass, 1);
    }
    const [wall, eave, roof, ridge] = profile(front, side);
    shell.side(side, [wall, foot(side), eave, eave], glass, 1);
    shell.side(side, [foot(side), roof, eave, eave], glass, 1);
    shell.side(side, [foot(side), foot(0), ridge, roof], glass, 1);
    shell.tube(foot(side), eave, 0.036, white);
  }
  const rear = [profile(back, 1), profile(back, -1)];
  for (let k = 0; k < 3; k++) shell.quad([rear[0][k], rear[0][k + 1], rear[1][k + 1], rear[1][k]], white);
  shell.box([X(back) - 0.02, 1.17, 0], [0.04, 0.71, 0.57], dark);

  shell.tube([-4.8, 0.8, 0], [-4.8, 2.29, 0], 0.036, dark); // Tiang bendera.
  for (const z of [-0.3, 0.3]) {
    shell.box([-5.28, 0.89, z], [0.44, 0.39, 0.33], dark);
    shell.box([-5.27, 0.39, z], [0.21, 0.68, 0.14], dark);
  }
  return shell.build();
}

/** Ketinting Kalimantan Utara, 6,5 m × 0,75 m: lambung kayu rendah di air, haluan runcing terangkat, mesin berporos panjang di buritan. */
export function ketintingGeometry(paint: string) {
  const shell = new Shell();
  const [body, rim, inside, dark] = [paint, "#efe6d2", "#5b3a26", "#23252b"].map(hue);
  const X = (t: number) => (t - 0.5) * 6.5;
  // Buritan tumpul, badan lurus, haluan meruncing dan naik.
  const half = (t: number) => 0.375 * (t < 0.3 ? mix(0.66, 1, step(0, 0.3, t)) : 1 - step(0.52, 1.04, t) ** 1.15);
  const ring = (t: number, side: number, inset = 0) => {
    const w = Math.max(0.01, half(t) - inset);
    const low = -0.12 + 0.72 * step(0.66, 1.02, t) ** 1.8 + inset;
    const high = 0.31 + 0.05 * (1 - step(0, 0.2, t)) + 0.55 * step(0.5, 1.02, t) ** 1.7;
    return [
      [X(t), low, 0],
      [X(t), mix(low, high, 0.18), side * w * 0.7],
      [X(t), mix(low, high, 0.82), side * w * 0.97],
      [X(t), high, side * w],
    ];
  };
  const bands = [body, body, rim];
  const rows = 28;
  for (const side of [-1, 1])
    for (let i = 0; i < rows; i++) {
      const [s, t] = [i / rows, (i + 1) / rows];
      const [a, b, c, d] = [ring(s, side), ring(t, side), ring(s, side, 0.04), ring(t, side, 0.04)];
      bands.forEach((band, k) => {
        shell.side(side, [a[k], b[k], b[k + 1], a[k + 1]], band);
        shell.side(side, [d[k], c[k], c[k + 1], d[k + 1]], inside);
      });
      shell.side(side, [a[3], b[3], d[3], c[3]], rim);
    }
  const stern = [ring(0, 1), ring(0, -1)];
  bands.forEach((band, k) => shell.quad([stern[1][k], stern[0][k], stern[0][k + 1], stern[1][k + 1]], band));
  for (const t of [0.3, 0.5, 0.66]) shell.box([X(t), 0.2, 0], [0.17, 0.04, half(t) * 1.9], inside);
  shell.box([X(0.045), 0.52, 0], [0.36, 0.3, 0.3], dark);
  shell.tube([X(0.03), 0.46, 0], [X(0) - 1.35, -0.08, 0.1], 0.026, dark);
  return shell.build();
}
