import * as THREE from "three";

/** Empat siluet pohon dalam satu gambar: dua tajuk hutan, pohon menjulang, dan kelapa. */
export function drawLeaves(random: () => number) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const pen = canvas.getContext("2d")!;
  const tone = (light: number) => {
    const value = Math.round(Math.min(1, Math.max(0, light)) * 255);
    return `rgb(${value},${value},${value})`;
  };
  const crown = (left: number, x: number, y: number, wide: number, high: number, dabs: number) => {
    for (let at = 0; at < dabs; at++) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random());
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach;
      pen.fillStyle = tone(0.34 - dy * 0.36 + reach * 0.1 + (random() - 0.5) * 0.34);
      pen.beginPath();
      pen.ellipse(left + x + dx * wide, y + dy * high, 4 + random() * 8, 2.5 + random() * 4.5, random() * 3, 0, 7);
      pen.fill();
    }
  };
  for (const [cell, lumps] of [
    [
      0,
      [
        [250, 330, 150, 140],
        [140, 400, 105, 95],
        [370, 395, 108, 100],
        [210, 215, 95, 80],
        [320, 250, 100, 85],
        [256, 460, 205, 70],
      ],
    ],
    [
      1,
      [
        [256, 250, 120, 110],
        [180, 350, 110, 100],
        [335, 340, 112, 105],
        [240, 140, 80, 66],
        [256, 450, 160, 75],
      ],
    ],
  ] as const)
    for (const [x, y, wide, high] of [...lumps].reverse()) crown(cell * 512, x, y, wide, high, 620);

  // Pohon menjulang: batang lurus pucat dengan tajuk payung.
  pen.strokeStyle = tone(0.42);
  pen.lineCap = "round";
  const limb = (width: number, ...[x1, y1, cx, cy, x2, y2]: number[]) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(1024 + x1, y1);
    pen.quadraticCurveTo(1024 + cx, cy, 1024 + x2, y2);
    pen.stroke();
  };
  limb(13, 256, 512, 250, 330, 258, 190);
  limb(7, 256, 235, 220, 175, 150, 150);
  limb(7, 257, 215, 300, 165, 370, 140);
  for (const [x, y, wide, high] of [
    [150, 138, 88, 38],
    [368, 128, 92, 40],
    [258, 92, 118, 48],
    [215, 168, 60, 26],
    [320, 172, 58, 24],
  ])
    crown(1024, x, y, wide, high, 420);

  // Kelapa.
  pen.strokeStyle = tone(0.34);
  pen.lineWidth = 12;
  pen.beginPath();
  pen.moveTo(1536 + 226, 512);
  pen.quadraticCurveTo(1536 + 232, 320, 1536 + 262, 170);
  pen.stroke();
  for (let frond = 0; frond < 15; frond++) {
    const angle = -Math.PI * 1.13 + (frond / 14) * Math.PI * 1.26 + (random() - 0.5) * 0.12;
    const long = 150 + random() * 55;
    for (let step = 0; step < 42; step++) {
      const t = step / 41;
      const x = 1536 + 262 + Math.cos(angle) * long * t;
      const y = 168 + Math.sin(angle) * long * t * 0.8 + t * t * 118;
      const fall = 34 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12));
      pen.strokeStyle = tone(0.3 + (1 - t) * 0.12 - Math.sin(angle) * 0.34 + (random() - 0.5) * 0.18);
      pen.lineWidth = 3.4;
      pen.beginPath();
      pen.moveTo(x - fall * 0.36, y + fall);
      pen.quadraticCurveTo(x - 1, y + fall * 0.2, x, y);
      pen.quadraticCurveTo(x + 1, y + fall * 0.2, x + fall * 0.36, y + fall);
      pen.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  return texture;
}

/** Rumah satu satuan: badan dan atap pelana yang menjorok. */
export function houseGeometry() {
  const body = new THREE.BoxGeometry(1, 0.62, 1).toNonIndexed();
  body.translate(0, 0.31, 0);
  const [a, b, c, d, e, f] = [
    [-0.62, 0.56, 0.6],
    [0.62, 0.56, 0.6],
    [0, 1, 0.6],
    [-0.62, 0.56, -0.6],
    [0.62, 0.56, -0.6],
    [0, 1, -0.6],
  ];
  const roof = new THREE.BufferGeometry();
  roof.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f, a, d, e, a, e, b].flat(), 3));
  roof.computeVertexNormals();
  const join = (name: "position" | "normal") => new THREE.Float32BufferAttribute([...body.getAttribute(name).array, ...roof.getAttribute(name).array], 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", join("position"));
  geometry.setAttribute("normal", join("normal"));
  geometry.setAttribute("roof", new THREE.Float32BufferAttribute([...Array(36).fill(0), ...Array(24).fill(1)], 1));
  return geometry;
}

/** Gedung kantor satu satuan; atap limas untuk kantor pemerintah, atap datar berbibir untuk yang lain. */
export function officeGeometry(hip: boolean) {
  const body = new THREE.BoxGeometry(1, 0.84, 1).toNonIndexed().translate(0, 0.42, 0);
  const roof = hip
    ? new THREE.ConeGeometry(0.79, 0.24, 4, 1)
        .rotateY(Math.PI / 4)
        .toNonIndexed()
        .translate(0, 0.95, 0)
    : new THREE.BoxGeometry(1.04, 0.06, 1.04).toNonIndexed().translate(0, 0.87, 0);
  roof.computeVertexNormals();
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal"])
    geometry.setAttribute(name, new THREE.Float32BufferAttribute([...body.getAttribute(name).array, ...roof.getAttribute(name).array], 3));
  geometry.setAttribute(
    "roof",
    new THREE.Float32BufferAttribute([...Array(body.getAttribute("position").count).fill(0), ...Array(roof.getAttribute("position").count).fill(1)], 1),
  );
  return geometry;
}

/** Ketinting: lambung panjang dan ramping, haluan dan buritan sedikit naik. */
export function boatGeometry(long: number) {
  const points: number[] = [];
  const rows = 18;
  const ring = (at: number) => {
    const t = at / rows;
    const x = (t - 0.5) * long;
    const half = 0.85 * Math.sin(Math.PI * Math.min(0.985, t * 0.93 + 0.055)) ** 0.7;
    const rim = 0.62 + 1.0 * Math.abs(2 * t - 1) ** 3.5;
    return [
      [x, rim, -half],
      [x, rim - 0.78, 0],
      [x, rim, half],
    ];
  };
  for (let at = 0; at < rows; at++) {
    const [a, b, c] = ring(at);
    const [d, e, f] = ring(at + 1);
    points.push(...[a, b, d, d, b, e, b, c, e, e, c, f, a, d, c, c, d, f].flat());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}
