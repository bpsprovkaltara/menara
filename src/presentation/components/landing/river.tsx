"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createLoop, type Loop } from "./loop";
import { ketintingGeometry, METER, speedboatGeometry } from "./river-boats";
import { drawLeaves, houseGeometry, officeGeometry } from "./river-models";
import {
  boatFragment,
  boatVertex,
  flagFragment,
  flagVertex,
  houseFragment,
  houseVertex,
  landFragment,
  landVertex,
  sidingFragment,
  sidingVertex,
  skyFragment,
  sprayFragment,
  sprayVertex,
  treeFragment,
  treeVertex,
  wakeFragment,
  wakeVertex,
} from "./river-shaders";

/** Sungai Kayan menjelang malam: sungai lebar, hutan, bukit berkabut, dan permukiman rendah di satu tepinya. */
const BANK = 31;
const bend = (z: number) => Math.sin(z * 0.0088 + 0.25) * 21 * Math.min(1, Math.max(0, -z / 150));
const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Jalur speedboat: menyusuri sungai ke arah kita, dari sisi siring ke tengah, supaya sisi kabinnya terlihat dan ia tetap di layar ponsel. */
const lane = (z: number) => bend(z) + 17 - 19 * ease(-130, 0, z);
/** Penampang siring dari air ke darat: [jarak, tinggi, bahan ruas berikutnya, terangnya]. Bahan: 0 beton, 1 keramik, 2 taman, 3 aspal, 4 bibir. */
const SIRING: [number, number, number, number][] = [
  [-0.5, 0, 0, 0.82],
  [-0.5, 2.3, 4, 0.98],
  [0.05, 2.3, 0, 0.6],
  [0.05, 1.9, 1, 1],
  [4.6, 2.05, 0, 0.8],
  [4.6, 2.65, 4, 0.98],
  [4.9, 2.65, 2, 1],
  [7.6, 2.95, 4, 0.98],
  [7.9, 2.95, 4, 0.55],
  [7.9, 2.8, 3, 1],
  [13.6, 3.1, 4, 0.75],
  [13.6, 3.35, 1, 0.86],
  [15.2, 3.4, 0, 0.7],
  [15.4, 2, 0, 0.7],
];
const SIRING_END = -400;
/** Tinggi tanah pada jarak `d` dari tepi air: landai di dekat sungai, berbukit di belakangnya. */
const land = (side: number, d: number, z: number) => {
  const swell = 0.5 + 0.28 * Math.sin(z * 0.021 + side * 2.2 + d * 0.013) + 0.22 * Math.sin(z * 0.043 - side + d * 0.03);
  // Kota di tepi kanan berdiri lebih tinggi, sejajar dengan jalan di belakang siring.
  const raised = side > 0 && z > SIRING_END ? ease(11, 15.5, d) * 1.9 : 0;
  return -0.6 + ease(-1.5, 3, d) * 1.9 + raised + ease(48, 170, d) * (5 + swell * 30);
};

interface RiverProps {
  night?: boolean;
  /** Bagian tinggi wadah yang berlanjut di bawah bingkainya; bingkai kamera mengikuti sisanya. */
  spill?: number;
}

export default function River({ night = false, spill = 0 }: RiverProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 1, 2000);
    const common = { night: { value: night ? 1 : 0 }, time: { value: 0 } };
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const leaves = drawLeaves(random);

    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number, parent: THREE.Object3D = scene) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      parent.add(mesh);
      return mesh;
    };

    add(
      new THREE.SphereGeometry(900, 48, 32),
      new THREE.ShaderMaterial({
        uniforms: common,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader:
          "varying vec3 direction; void main() { direction = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }",
        fragmentShader: skyFragment,
      }),
      -10,
    );

    // Daratan kedua tepi.
    const soil = new THREE.ShaderMaterial({ uniforms: common, vertexShader: landVertex, fragmentShader: landFragment, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const points: number[] = [];
      const faces: number[] = [];
      const rows = 130;
      const columns = 26;
      for (let row = 0; row <= rows; row++)
        for (let column = 0; column <= columns; column++) {
          const z = 40 - (row / rows) ** 1.3 * 860;
          const d = (side > 0 && z > SIRING_END ? 0 : -1.5) + (column / columns) ** 2.2 * 420;
          points.push(bend(z) + side * (BANK + d), land(side, d, z), z);
          if (row && column) {
            const at = row * (columns + 1) + column;
            faces.push(at, at - 1, at - columns - 1, at - 1, at - columns - 2, at - columns - 1);
          }
        }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geometry.setIndex(faces);
      add(geometry, soil, 0);
    }

    // Siring Tanjung Selor: tembok sungai, jalur pejalan kaki, taman memanjang, lalu jalan raya.
    {
      const points: number[] = [];
      const kinds: number[] = [];
      const sides: number[] = [];
      for (let z = 40; z > SIRING_END; z -= 5)
        for (let at = 0; at < SIRING.length - 1; at++) {
          const [d, y, kind, light] = SIRING[at];
          const [e, h] = SIRING[at + 1];
          for (const [far, side, high] of [
            [0, d, y],
            [0, e, h],
            [1, d, y],
            [1, d, y],
            [0, e, h],
            [1, e, h],
          ]) {
            const here = z - far * 5;
            points.push(bend(here) + BANK + side, high, here);
            kinds.push(kind, light);
            sides.push(side, 0);
          }
        }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      geometry.setAttribute("kind", new THREE.Float32BufferAttribute(kinds, 2));
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(sides, 2));
      for (const mirror of [1, 0])
        add(
          geometry,
          new THREE.ShaderMaterial({
            uniforms: { ...common, mirror: { value: mirror } },
            vertexShader: sidingVertex,
            fragmentShader: sidingFragment,
            side: THREE.DoubleSide,
            transparent: Boolean(mirror),
            depthWrite: !mirror,
          }),
          mirror ? -5 : 1,
        );
    }

    // Permukiman: berderet di seberang jalan pada tepi kanan, beberapa rumah saja di tepi lainnya.
    const roofs = ["#a3412a", "#2f6f73", "#8b8178", "#7c3322", "#4a6b45", "#a86a35", "#5d6f7d"].map((hex) => new THREE.Color(hex).convertLinearToSRGB());
    const homes: { matrix: THREE.Matrix4; paint: THREE.Color; near: boolean; x: number; z: number }[] = [];
    const place = new THREE.Object3D();
    const settle = (side: number, d: number, z: number, size = 1) => {
      const wide = (6.5 + random() * 3) * size;
      const x = bend(z) + side * (BANK + d);
      place.position.set(x, land(side, d, z) - 0.1, z);
      place.rotation.y = (random() < 0.6 ? Math.PI / 2 : 0) + (random() - 0.5) * 0.3;
      place.scale.set(wide, (random() < 0.2 ? 8.2 : 5.6 + random()) * size, wide * (1.05 + random() * 0.5));
      place.updateMatrix();
      homes.push({ matrix: place.matrix.clone(), paint: roofs[Math.floor(random() * roofs.length)], near: d < 24, x, z });
    };
    for (let z = -40; z > -330; z -= 12 + random() * 6) {
      settle(1, 20 + random() * 1.5, z);
      if (random() < 0.62) settle(1, 33 + random() * 5, z - 5);
      if (random() < 0.34) settle(1, 48 + random() * 9, z - 3);
    }
    for (const z of [-118, -134, -205, -222, -238, -330]) settle(-1, 8 + random() * 5, z);

    // Pusat kota kecil di belakang permukiman: beberapa kantor tiga sampai enam lantai.
    const offices = [
      [1, 45, -118, 21, 12, 17, 1],
      [1, 64, -156, 16, 13, 21, 0],
      [1, 43, -190, 22, 12, 16, 0],
      [1, 62, -230, 15, 14, 27, 0],
      [1, 44, -266, 24, 13, 18, 1],
      [-1, 40, -232, 20, 12, 15, 1],
    ].map(([side, d, z, wide, deep, high, hip]) => {
      const x = bend(z) + side * (BANK + d);
      place.position.set(x, land(side, d, z) - 0.3, z);
      place.rotation.y = side * -0.22;
      place.scale.set(wide, high, deep);
      place.updateMatrix();
      return { matrix: place.matrix.clone(), hip: Boolean(hip), x, z, wide };
    });
    for (const hip of [true, false]) {
      const shown = offices.filter((office) => office.hip === hip);
      const geometry = officeGeometry(hip);
      const paint = new THREE.Color(hip ? "#9a4a2c" : "#c9b19a").convertLinearToSRGB();
      geometry.setAttribute("paint", new THREE.InstancedBufferAttribute(new Float32Array(shown.flatMap(() => paint.toArray())), 3));
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.ShaderMaterial({
          uniforms: { ...common, mirror: { value: 0 }, office: { value: 1 } },
          vertexShader: houseVertex,
          fragmentShader: houseFragment,
          side: THREE.DoubleSide,
        }),
        shown.length,
      );
      shown.forEach(({ matrix }, at) => mesh.setMatrixAt(at, matrix));
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      scene.add(mesh);
    }

    const house = houseGeometry();
    for (const mirror of [1, 0]) {
      const shown = mirror ? homes.filter(({ near }) => near) : homes;
      const geometry = house.clone();
      geometry.setAttribute("paint", new THREE.InstancedBufferAttribute(new Float32Array(shown.flatMap(({ paint }) => paint.toArray())), 3));
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.ShaderMaterial({
          uniforms: { ...common, mirror: { value: mirror }, office: { value: 0 } },
          vertexShader: houseVertex,
          fragmentShader: houseFragment,
          side: THREE.DoubleSide,
          transparent: Boolean(mirror),
        }),
        shown.length,
      );
      shown.forEach(({ matrix }, at) => mesh.setMatrixAt(at, matrix));
      mesh.frustumCulled = false;
      mesh.renderOrder = mirror ? -4 : 1;
      scene.add(mesh);
    }

    // Hutan: digambar dari yang terjauh supaya tepi daunnya tetap halus.
    const trees: { x: number; y: number; z: number; wide: number; high: number; kind: number; tone: number; near: boolean }[] = [];
    const grow = (side: number, d: number, z: number, kind: number, high: number, floor = land(side, d, z)) => {
      const x = bend(z) + side * (BANK + d);
      if (homes.some((home) => Math.abs(home.x - x) < 6.5 && z - home.z < 11 && z - home.z > -5)) return;
      // Pohon tinggi tidak menutup muka gedung.
      if (high > 8 && offices.some((office) => Math.abs(office.x - x) < office.wide / 2 + 2 && z - office.z < 42 && z - office.z > -7)) return;
      const wide = high * (kind === 0 ? 1.3 : kind === 1 ? 0.95 : kind === 2 ? 0.92 : 0.86) * (0.9 + random() * 0.25);
      trees.push({ x, y: floor - 0.4, z, wide: random() < 0.5 ? wide : -wide, high, kind, tone: random(), near: d < 26 });
    };
    for (const side of [-1, 1]) {
      const town = side > 0;
      // Di sepanjang siring, pohon liar mulai di belakang jalan.
      const paved = (z: number, d: number) => town && z > SIRING_END && d < 17;
      for (let z = -8; z > -640; z -= 3.4 + -z * 0.012) {
        const inTown = town && z < -38 && z > -335;
        // Semak dan tajuk rendah di bibir sungai.
        if (random() < 0.95 && !paved(z, 0)) grow(side, 1.5 + random() * 3, z, 0, 4 + random() * 4);
        for (let d = 5; d < 300; d += 6 + d * 0.085 + random() * 5) {
          const open = inTown && d < 52;
          if (paved(z, d) || (open && random() < 0.6)) continue;
          const pick = random();
          const palm = open ? 0.42 : d < 30 ? 0.13 : 0;
          if (pick < palm) grow(side, d, z, 3, 11 + random() * 6);
          else if (pick > 0.965 && !open) grow(side, d, z, 2, 24 + random() * 10);
          else grow(side, d, z, pick > 0.6 ? 1 : 0, (open ? 6 : 10) + random() * (open ? 5 : 8));
        }
      }
    }
    // Taman siring: pohon bertajuk payung berselang-seling dengan perdu.
    for (let z = -26; z > SIRING_END; z -= 12) {
      grow(1, 6.3, z, 2, 6.2 + random() * 1.4, 2.9);
      grow(1, 6.3, z - 4 - random() * 3, 0, 1.5 + random() * 0.6, 2.9);
    }
    // Pembingkai di kedua sisi pandangan.
    for (const [side, d, z, kind, high] of [
      [-1, 3, -40, 3, 17],
      [-1, 7, -46, 3, 21],
      [-1, 12, -52, 2, 32],
      [1, 27, -62, 3, 18],
      [1, 27, -96, 3, 16],
      [-1, 10, -95, 2, 30],
    ])
      grow(side, d, z, kind, high);
    trees.sort((a, b) => a.z - b.z);
    const plane = new THREE.PlaneGeometry();
    for (const mirror of [1, 0]) {
      const shown = mirror ? trees.filter(({ near }) => near) : trees;
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.index = plane.index;
      for (const name of ["position", "uv"]) geometry.setAttribute(name, plane.getAttribute(name));
      geometry.setAttribute("root", new THREE.InstancedBufferAttribute(new Float32Array(shown.flatMap(({ x, y, z }) => [x, y, z])), 3));
      geometry.setAttribute(
        "shape",
        new THREE.InstancedBufferAttribute(new Float32Array(shown.flatMap(({ wide, high, kind, tone }) => [wide, high, kind, tone])), 4),
      );
      geometry.instanceCount = shown.length;
      add(
        geometry,
        new THREE.ShaderMaterial({
          uniforms: { ...common, mirror: { value: mirror }, leaves: { value: leaves } },
          vertexShader: treeVertex,
          fragmentShader: treeFragment,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
        mirror ? -3 : 2,
      );
    }

    // Lampu tepian dan bayangannya yang memanjang di air.
    const lamps: number[] = [];
    for (let z = -20; z > -390; z -= 12) lamps.push(bend(z) + BANK + 4.75, 6.7, z);
    const posts = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.13, 4, 0.13),
      new THREE.MeshBasicMaterial({ color: night ? "#2a1712" : "#3d1d12" }),
      lamps.length / 3,
    );
    for (let at = 0; at < lamps.length / 3; at++) posts.setMatrixAt(at, place.matrix.makeTranslation(lamps[at * 3], 4.7, lamps[at * 3 + 2]));
    posts.frustumCulled = false;
    posts.renderOrder = 2;
    scene.add(posts);
    if (night) {
      // Halaman rumah di seberang jalan, dan beberapa rumah di seberang sungai.
      for (let z = -52; z > -320; z -= 17) lamps.push(bend(z) + BANK + 16, 6.4, z);
      for (const z of [-116, -132, -206, -222, -238]) lamps.push(bend(z) - BANK - 2.5, 3.6, z);
    }
    const light = new THREE.InstancedBufferGeometry();
    light.index = plane.index;
    for (const name of ["position", "uv"]) light.setAttribute(name, plane.getAttribute(name));
    light.setAttribute("root", new THREE.InstancedBufferAttribute(new Float32Array(lamps), 3));
    light.instanceCount = lamps.length / 3;
    for (const mirror of [0, 1])
      add(
        light,
        new THREE.ShaderMaterial({
          uniforms: { ...common, mirror: { value: mirror } },
          vertexShader: `attribute vec3 root; uniform float mirror, night; varying vec2 at; varying float far;
            void main() {
              at = uv * 2.0 - 1.0;
              vec3 world = mirror > 0.5 ? vec3(root.x - 5.6 * sign(root.x), -5.0 - 3.0 * night, root.z) + position * vec3(1.5 + night * 0.7, 10.0 + 6.0 * night, 0.0) : root + position * mix(5.4, 8.0, night);
              vec4 seen = viewMatrix * vec4(world, 1.0);
              far = -seen.z;
              gl_Position = projectionMatrix * seen;
            }`,
          fragmentShader: `uniform float mirror, night, time; varying vec2 at; varying float far;
            void main() {
              float glow = mirror > 0.5
                ? exp(-at.x * at.x * 7.0) * smoothstep(-1.0, 0.7, at.y) * (0.8 + 0.2 * sin(at.y * 22.0 + time * 2.0)) * mix(0.34, 0.62, night)
                : exp(-dot(at, at) * 9.0) * 0.55 + exp(-dot(at, at) * mix(190.0, 300.0, night)) * 1.3;
              gl_FragColor = vec4(vec3(1.0, 0.70, 0.32) * glow * mix(0.62, 1.0, night) * exp(-far * 0.004), 1.0);
            }`,
          transparent: true,
          depthWrite: false,
          depthTest: !mirror,
          blending: THREE.AdditiveBlending,
        }),
        mirror ? -2 : 3,
      );

    // Perahu dan dermaga kayu.
    const flat = (color: string) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const hull = flat(night ? "#0d0607" : "#2a110a");
    const shade = flat(night ? "#160b0b" : "#4d2413");
    const box = new THREE.BoxGeometry();
    const block = (parent: THREE.Object3D, material: THREE.Material, order: number, [x, y, z]: number[], [w, h, l]: number[]) => {
      const mesh = add(box, material, order, parent);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, l);
    };
    // Tiap perahu punya bayangan terbalik di air.
    const boat = (geometry: THREE.BufferGeometry, shown = { value: 1 }) => {
      const group = new THREE.Group();
      for (const mirror of [1, 0]) {
        const material = new THREE.ShaderMaterial({
          uniforms: { ...common, shown, mirror: { value: mirror } },
          vertexShader: boatVertex,
          fragmentShader: boatFragment,
          side: THREE.DoubleSide,
          transparent: true,
        });
        add(geometry, material, mirror ? -1 : 4, group).scale.y = mirror ? -1 : 1;
      }
      group.scale.setScalar(METER);
      scene.add(group);
      return group;
    };
    const shown = { value: 1 };
    const moving = { ...common, shown };
    const sailing = boat(speedboatGeometry(), shown);
    sailing.rotation.order = "YXZ";
    const flag = add(
      new THREE.PlaneGeometry(0.71, 0.44, 14, 4).translate(-0.355, 0, 0),
      new THREE.ShaderMaterial({ uniforms: moving, vertexShader: flagVertex, fragmentShader: flagFragment, side: THREE.DoubleSide, transparent: true }),
      4.2,
      sailing,
    );
    flag.position.set(-4.8, 2.04, 0);
    flag.rotation.y = 0.75;
    // Dua ketinting tertambat: di sisi dermaga dan merapat ke siring.
    const docked = boat(ketintingGeometry("#2f8a5b"));
    docked.position.set(bend(-97) + BANK - 6.4, 0, -94.6);
    docked.rotation.y = 0.04;
    const moored = boat(ketintingGeometry("#2c6cab"));
    moored.position.set(bend(-70) + BANK - 2.6, 0, -70);
    moored.rotation.y = -1.05;
    const pier = new THREE.Group();
    pier.position.set(bend(-97) + BANK, 0, -97);
    block(pier, shade, 4, [-5, 1.25, 0], [9, 0.22, 2.2]);
    for (const x of [-9, -6, -3]) block(pier, hull, 4, [x, 0.9, 0.9], [0.2, 2.5, 0.2]);
    scene.add(pier);

    // Pergola tiang batu dengan palang biru dan kuning, seperti di tepian aslinya.
    const stone = flat(night ? "#4a3026" : "#6b4634");
    const blue = flat(night ? "#1c2f4a" : "#2f5f8f");
    const yellow = flat(night ? "#7a4f14" : "#e0a02c");
    for (const z of [-66, -78, -150, -162]) {
      const pergola = new THREE.Group();
      pergola.position.set(bend(z) + BANK + 1.2, 1.9, z);
      pergola.rotation.y = Math.atan2(bend(z - 1) - bend(z + 1), -2);
      for (const end of [-2.6, 2.6]) {
        block(pergola, stone, 1.5, [0, 1.05, end], [0.62, 2.1, 0.62]);
        block(pergola, blue, 1.5, [0, 2.55, end], [0.16, 1, 0.16]);
      }
      for (const rail of [-0.7, 0, 0.7]) block(pergola, rail ? blue : yellow, 1.5, [rail, 3.1, 0], [0.16, 0.16, 7]);
      for (const rung of [-3, -1.8, -0.6, 0.6, 1.8, 3]) block(pergola, yellow, 1.5, [0, 3.22, rung], [1.9, 0.12, 0.14]);
      scene.add(pergola);
    }
    // Pejalan kaki di siring dan kendaraan di jalan; keduanya bergerak mengikuti tepian.
    const along: { group: THREE.Group; d: number; start: number; speed: number }[] = [];
    const walk = (material: THREE.Material, d: number, start: number, speed: number) => {
      const group = new THREE.Group();
      block(group, hull, 1.6, [0, 2.4, 0], [0.34, 0.85, 0.34]);
      block(group, material, 1.6, [0, 3.1, 0], [0.52, 0.72, 0.4]);
      add(new THREE.SphereGeometry(0.21, 10, 8), hull, 1.6, group).position.y = 3.68;
      scene.add(group);
      along.push({ group, d, start, speed });
    };
    const shirts = (night ? ["#5a3a30", "#3b3440", "#6a4420"] : ["#f0d2ae", "#8d3b2a", "#4d6a78"]).map((color) => flat(color));
    for (const [d, start, speed] of [
      [1.6, 52, 0.9],
      [2.4, 53, 0.9],
      [2.9, 88, -0.8],
      [1.4, 108, 0.7],
      [2.2, 128, -0.9],
      [3, 129, -0.9],
      [1.9, 171, 0.8],
      [2.6, 204, -0.7],
    ])
      walk(shirts[start % 3], d, start, speed);
    const lens = (color: string) => new THREE.MeshBasicMaterial({ color });
    const drive = (paint: string, d: number, start: number, speed: number) => {
      const group = new THREE.Group();
      block(group, flat(night ? "#2b1a17" : paint), 1.6, [0, 2.45, 0], [1.75, 0.75, 4]);
      block(group, flat(night ? "#170d0d" : "#3a1f17"), 1.6, [0, 3.1, 0.1], [1.5, 0.65, 2.2]);
      for (const x of [-0.6, 0.6]) block(group, lens(speed < 0 ? "#ffe9bd" : "#d8301a"), 1.7, [x, 2.5, 2.02], [0.36, 0.24, 0.06]);
      scene.add(group);
      along.push({ group, d, start, speed });
    };
    drive("#e6cdb0", 9.3, 70, 5);
    drive("#8a2f22", 12.2, 118, -5);
    drive("#d9b48c", 12.2, 210, -5);
    drive("#51626b", 9.3, 250, 5);

    const wake = add(
      new THREE.PlaneGeometry(34, 17).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ uniforms: moving, vertexShader: wakeVertex, fragmentShader: wakeFragment, transparent: true, depthWrite: false }),
      -0.5,
      sailing,
    );
    wake.position.set(-13, 0.04, 0);
    const tall = { value: 1 };
    const spray = new THREE.Points(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 600 }, random), 3)),
      new THREE.ShaderMaterial({ uniforms: { ...moving, tall }, vertexShader: sprayVertex, fragmentShader: sprayFragment, transparent: true, depthWrite: false }),
    );
    spray.frustumCulled = false;
    spray.renderOrder = 5;
    sailing.add(spray);

    let loop: Loop;
    let began: number | undefined;
    try {
      loop = createLoop(
        container.current!,
        (clock) => {
          // Mulai dari keadaan gambar diamnya, supaya pergantian ke kanvas tidak membuat perahu melompat.
          began ??= clock;
          const now = clock - began;
          common.time.value = now;
          const drift = Math.sin(now * 0.08);
          camera.position.set(drift * 1.6, 10.5 + Math.cos(now * 0.07) * 0.35, 34);
          camera.rotation.set(0, -drift * 0.012, 0);
          // Speedboat muncul dari kabut di tikungan, lewat di depan kita, lalu mengulang. Lajunya sekitar 27 km/jam.
          const z = -250 + ((now * 8.8 + 178) % 280);
          shown.value = 1 - ease(240, 284, camera.position.z - z);
          sailing.position.set(lane(z), 0.1 + Math.sin(now * 2.6) * 0.045, z);
          sailing.rotation.set(Math.sin(now * 1.7) * 0.015, Math.atan2(-2, lane(z + 1) - lane(z - 1)), 0.035 + Math.sin(now * 2.6) * 0.006);
          for (const { group, d, start, speed } of along) {
            const z = -20 - ((((start - 20 + now * speed) % 330) + 330) % 330);
            group.position.set(bend(z) + BANK + d, d > 8 ? 1.05 : 0, z);
            group.rotation.y = Math.atan2(bend(z - 1) - bend(z + 1), -2) + Math.PI;
          }
          docked.position.y = Math.sin(now * 0.9) * 0.05;
          moored.position.y = Math.sin(now * 0.8 + 2) * 0.05;
          loop.renderer.render(scene, camera);
        },
        (width, height) => {
          const main = height * (1 - spill);
          camera.aspect = width / main;
          camera.fov = width > main ? 36 : 44;
          // Cakrawala di sepertiga bawah; langit di atasnya untuk judul.
          // Layar tegak digeser ke kanan supaya siringnya tetap terlihat.
          camera.setViewOffset(width, main, width > main ? 0 : width * 0.2, -main * 0.19, width, height);
          camera.updateProjectionMatrix();
          tall.value = (main * loop.renderer.getPixelRatio()) / 2;
        },
        { pixelRatio: 1.5 },
      );
    } catch {
      return; // Konteks WebGL gagal dibuat; gambar diam tetap tampak.
    }
    return () => {
      loop.dispose();
      leaves.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return;
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      });
    };
  }, [night, spill]);

  return <div ref={container} className="absolute inset-0" />;
}
