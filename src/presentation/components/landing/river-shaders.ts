const shared = /* glsl */ `
uniform float time, night;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 9.0) * 0.27 + noise(p * 4.3 + 3.0) * 0.15 + noise(p * 8.9) * 0.08; }
vec3 mist() { return mix(vec3(0.90, 0.47, 0.25), vec3(0.085, 0.050, 0.062), night); }
/** Terang lampu jalan di permukiman tepi kanan; paling kuat di bibir sungai. */
float townLight(vec3 world) {
  float z = world.z;
  float side = world.x - sin(z * 0.0088 + 0.25) * 21.0 * clamp(-z / 150.0, 0.0, 1.0) - 31.0;
  float along = abs(fract((z + 44.0) / 12.0 + 0.5) - 0.5) * 12.0;
  float up = world.y - 5.4;
  float front = 1.0 / (1.0 + ((side - 4.7) * (side - 4.7) * 0.7 + up * up * 0.6 + along * along * 0.8) * 0.034);
  float back = exp(-pow((side - 22.0) / 24.0, 2.0) - up * up * 0.012) * 0.42;
  return (front + back) * smoothstep(0.0, -20.0, z) * smoothstep(-350.0, -300.0, z) * smoothstep(-4.0, 0.0, side);
}
vec3 dark(float base, vec3 world) { return mix(vec3(1.0), vec3(base) + vec3(1.30, 0.80, 0.42) * townLight(world), night); }
vec3 air(vec3 color, vec3 world) {
  float far = length(world - cameraPosition);
  float depth = 1.0 - exp(-pow(far / 330.0, 1.55));
  // Kabut rendah menggenang di lembah, puncak pohon menyembul di atasnya.
  float low = smoothstep(90.0, 300.0, far) * exp(-max(abs(world.y) - 3.0, 0.0) * 0.075) * 0.62;
  return mix(color, mist(), clamp(depth + low * (1.0 - depth), 0.0, 0.96) * (1.0 - 0.45 * night * townLight(world)));
}`;

export const skyFragment = /* glsl */ `
varying vec3 direction;
${shared}
vec3 dusk(vec3 d) {
  float up = max(d.y, 0.0);
  float sun = max(0.0, dot(d, normalize(vec3(-0.205, 0.088, -1.0))));
  vec3 color = mix(vec3(0.98, 0.58, 0.28), vec3(0.80, 0.33, 0.14), smoothstep(0.0, 0.13, up));
  color = mix(color, vec3(0.42, 0.155, 0.09), smoothstep(0.09, 0.27, up));
  color = mix(color, vec3(0.17, 0.062, 0.05), smoothstep(0.22, 0.52, up));
  float cloud = fbm(vec2(d.x * 2.6 + 4.0, up * 15.0));
  float lit = smoothstep(0.46, 0.80, cloud) * smoothstep(0.02, 0.09, up) * smoothstep(0.50, 0.16, up);
  color = mix(color, mix(vec3(1.0, 0.66, 0.36), vec3(0.56, 0.20, 0.13), smoothstep(0.08, 0.32, up)), lit * 0.62);
  color += vec3(1.0, 0.62, 0.26) * (pow(sun, 90.0) * 0.42 + pow(sun, 12.0) * 0.12);
  color = mix(color, vec3(1.0, 0.93, 0.74), smoothstep(0.99915, 0.99945, sun) * (1.0 - night));
  vec3 dark = color * vec3(0.17, 0.12, 0.17) + vec3(0.024, 0.014, 0.028);
  vec2 sown = d.xy * 26.0, cell = floor(sown);
  float star = length(fract(sown) - 0.2 - 0.6 * vec2(hash(cell), hash(cell + 7.0)));
  dark += vec3(1.0, 0.9, 0.78) * smoothstep(0.034, 0.008, star) * step(0.35, hash(cell + 3.0)) * smoothstep(0.07, 0.28, up) * (0.25 + 0.75 * hash(cell + 5.0));
  return mix(color, dark, night);
}
void main() {
  vec3 d = normalize(direction);
  float below = step(d.y, 0.0);
  vec3 look = d;
  float wave = 0.0;
  if (below > 0.5) {
    // Permukaan air di titik yang dilihat, sehingga riaknya mengecil menuju cakrawala.
    vec2 at = cameraPosition.xz + d.xz * cameraPosition.y / max(-d.y, 0.0006);
    float calm = exp(-length(at - cameraPosition.xz) * 0.0062);
    wave = (noise(at * vec2(0.16, 0.52) + vec2(time * 0.25, time * 0.5)) + noise(at * vec2(0.5, 1.5) - vec2(time * 0.4, time * 0.2)) * 0.6 - 0.8) * calm;
    look = normalize(vec3(d.x + wave * 0.05, -d.y + wave * 0.14 + 0.012 * smoothstep(0.0, 0.05, -d.y), d.z));
  }
  vec3 color = dusk(look);
  float up = abs(look.y);
  // Pegunungan berlapis: makin jauh makin pucat.
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    float x = look.x / max(0.2, -look.z) * (3.4 + n * 1.5) + n * 17.3 + 2.0;
    float ridge = (0.105 - n * 0.021) * (0.22 + 0.98 * pow(fbm(vec2(x, n)), 1.35)) + 0.004 * noise(vec2(x * 16.0, n));
    vec3 hill = mix(vec3(0.70, 0.34, 0.25), vec3(0.44, 0.215, 0.150), n / 3.0);
    hill = mix(hill, hill * vec3(0.13, 0.11, 0.17) + vec3(0.012, 0.008, 0.014), night);
    hill = mix(mist(), hill, smoothstep(-0.012, ridge, up));
    color = mix(color, hill, smoothstep(0.0011, -0.0011, up - ridge));
  }
  if (below > 0.5) {
    vec3 silt = mix(vec3(0.33, 0.150, 0.075), vec3(0.030, 0.016, 0.018), night);
    color = mix(color * vec3(0.86, 0.80, 0.78), silt, smoothstep(0.04, 0.42, -d.y) * 0.72);
    color = mix(mist() * 0.94, color, smoothstep(0.0, 0.040, -d.y));
    color += mix(vec3(0.95, 0.50, 0.22), vec3(0.05, 0.035, 0.04), night) * max(wave, 0.0) * 0.30;
  }
  color += (hash(gl_FragCoord.xy) - 0.5) / 130.0;
  gl_FragColor = vec4(color, 1.0);
}`;

export const landVertex = "varying vec3 world; void main() { world = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }";
export const landFragment = /* glsl */ `
varying vec3 world;
${shared}
void main() {
  vec3 color = mix(vec3(0.075, 0.060, 0.026), vec3(0.150, 0.095, 0.040), noise(world.xz * 0.4));
  color = mix(color, vec3(0.30, 0.16, 0.085), smoothstep(1.3, 0.2, world.y));
  color *= dark(0.24, world);
  gl_FragColor = vec4(air(color, world), 1.0);
}`;

/** Siring: tembok, lantai keramik, taman, dan aspal dibedakan oleh `kind`. */
export const sidingVertex = /* glsl */ `
attribute vec2 kind;
uniform float mirror;
varying vec3 world;
varying vec2 what;
varying float side;
void main() {
  world = position;
  what = kind;
  side = uv.x;
  vec3 at = position;
  if (mirror > 0.5) at.y = -at.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
export const sidingFragment = /* glsl */ `
uniform float mirror;
varying vec3 world;
varying vec2 what;
varying float side;
${shared}
void main() {
  vec3 color;
  float soft = smoothstep(260.0, 60.0, length(world - cameraPosition));
  if (what.x < 0.5) {
    // Beton: bernoda di dekat air, bersekat tiap beberapa langkah.
    color = mix(vec3(0.40, 0.255, 0.170), vec3(0.62, 0.42, 0.285), smoothstep(0.0, 2.6, world.y));
    color *= 0.88 + 0.16 * noise(vec2(world.z * 0.7, world.y * 2.0));
    color *= 1.0 - 0.28 * soft * step(0.94, fract(world.z / 6.0));
  } else if (what.x < 1.5) {
    vec2 tile = vec2(side, world.z) / 1.05;
    color = mix(vec3(0.80, 0.585, 0.420), vec3(0.70, 0.480, 0.330), step(0.5, fract((floor(tile.x) + floor(tile.y)) * 0.5)) * soft);
    color *= 0.94 + 0.08 * noise(world.xz * 0.5);
  } else if (what.x < 2.5) {
    color = mix(vec3(0.150, 0.165, 0.048), vec3(0.260, 0.235, 0.075), noise(world.xz * 1.7));
    // Petak bunga di sela rumput.
    float bed = smoothstep(0.55, 0.75, noise(vec2(world.z * 0.22, 3.0))) * smoothstep(1.2, 0.5, abs(side - 6.25));
    color = mix(color, mix(vec3(0.70, 0.20, 0.10), vec3(0.88, 0.52, 0.14), step(0.5, hash(floor(world.xz * 2.4)))), bed * step(0.45, hash(floor(world.xz * 2.4) + 5.0)) * 0.85);
  } else if (what.x < 3.5) {
    color = vec3(0.225, 0.150, 0.115) * (0.92 + 0.12 * noise(world.xz * 2.0));
    float lane = abs(side - 10.75);
    color = mix(color, vec3(0.86, 0.66, 0.46), step(lane, 0.09) * step(0.62, fract(world.z / 11.0)));
  } else {
    color = vec3(0.84, 0.62, 0.44);
  }
  color *= what.y;
  color *= dark(0.17, world);
  color = air(color, world);
  gl_FragColor = vec4(mirror > 0.5 ? color * vec3(0.72, 0.64, 0.60) : color, mirror > 0.5 ? 0.55 : 1.0);
}`;

export const treeVertex = /* glsl */ `
attribute vec3 root;
attribute vec4 shape;
uniform float mirror;
varying vec2 at;
varying vec3 world;
varying float tone, glow;
${shared}
void main() {
  at = vec2((uv.x + shape.z) * 0.25, uv.y);
  tone = shape.w;
  world = root + vec3(position.x * shape.x, (position.y + 0.5) * shape.y, 0.0);
  world.x += sin(time * 0.7 + root.x * 0.3 + root.z * 0.17) * uv.y * uv.y * shape.y * 0.010;
  glow = exp(-abs(root.x / max(30.0, -root.z)) * 3.4);
  vec3 seen = world;
  if (mirror > 0.5) { seen.y = -seen.y; seen.x += sin(seen.y * 1.4 + time * 1.2) * 0.16; }
  gl_Position = projectionMatrix * viewMatrix * vec4(seen, 1.0);
}`;
export const treeFragment = /* glsl */ `
uniform sampler2D leaves;
uniform float mirror;
varying vec2 at;
varying vec3 world;
varying float tone, glow;
${shared}
void main() {
  vec4 leaf = texture2D(leaves, at);
  if (leaf.a < 0.04) discard;
  float light = leaf.r / leaf.a;
  vec3 color = mix(vec3(0.036, 0.040, 0.016), mix(vec3(0.190, 0.185, 0.060), vec3(0.265, 0.170, 0.060), tone), light);
  color += vec3(0.62, 0.27, 0.075) * light * light * (0.16 + 0.72 * glow);
  color *= dark(0.15, world);
  color = air(color, world);
  float alpha = leaf.a;
  if (mirror > 0.5) { color *= vec3(0.80, 0.72, 0.68); alpha *= 0.74 * exp(-world.y * 0.040); }
  gl_FragColor = vec4(color, alpha);
}`;

export const houseVertex = /* glsl */ `
attribute float roof;
attribute vec3 paint;
uniform float mirror;
varying vec3 world, side, local, size, tint, face;
varying float isRoof, seed;
void main() {
  face = normal;
  vec4 at = instanceMatrix * vec4(position, 1.0);
  size = vec3(length(instanceMatrix[0].xyz), instanceMatrix[1].y, length(instanceMatrix[2].xyz));
  world = at.xyz;
  local = position * size;
  side = normalize(mat3(instanceMatrix) * (normal / (size * size)));
  tint = paint;
  isRoof = roof;
  seed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);
  if (mirror > 0.5) at.y = -at.y;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
export const houseFragment = /* glsl */ `
uniform float mirror, office;
varying vec3 world, side, local, size, tint, face;
varying float isRoof, seed;
${shared}
void main() {
  vec3 color;
  if (office > 0.5) {
    // Gedung kantor: dinding krem, jendela berderet per lantai, atap limas atau datar.
    float lit3 = 0.50 + 0.42 * abs(side.x) + 0.35 * max(0.0, side.y);
    color = (isRoof > 0.5 ? tint : mix(vec3(0.74, 0.55, 0.40), vec3(0.62, 0.42, 0.30), seed)) * lit3;
    color *= dark(0.20, world);
    if (isRoof < 0.5 && abs(side.y) < 0.5) {
      float across = abs(face.x) > abs(face.z) ? local.z : local.x;
      vec2 grid = vec2(across / 2.3 + 0.5, local.y / 3.5);
      vec2 inside = fract(grid), cell = floor(grid);
      float pane = step(0.16, inside.x) * step(inside.x, 0.84) * step(0.34, inside.y) * step(inside.y, 0.80) * step(local.y, size.y * 0.80);
      float on = step(hash(cell + floor(seed * 911.0)), mix(0.36, 0.66, night));
      color = mix(color, mix(color * 0.36, mix(vec3(1.0, 0.70, 0.32), vec3(1.0, 0.86, 0.58), hash(cell + 3.7)), on), pane);
      color *= 1.0 - 0.22 * step(inside.y, 0.07);
    }
  } else if (isRoof > 0.5) {
    color = tint * (0.55 + 0.55 * max(0.0, side.y) + 0.45 * abs(side.x));
    color *= 0.90 + 0.10 * step(0.5, fract(local.z * 1.6));
    color *= dark(0.19, world);
  } else {
    color = mix(vec3(0.30, 0.165, 0.095), vec3(0.50, 0.33, 0.22), seed) * (0.52 + 0.4 * abs(side.x));
    color *= dark(0.18, world);
    float across = abs(face.x) > abs(face.z) ? local.z : local.x;
    if (local.y < 0.9) color *= 0.22 + 0.5 * step(0.80, fract(across * 0.55));
    else {
      vec2 grid = vec2(across / 1.9 + 0.5, (local.y - 0.9) / 2.5);
      vec2 inside = fract(grid), cell = floor(grid);
      float pane = step(0.30, inside.x) * step(inside.x, 0.70) * step(0.30, inside.y) * step(inside.y, 0.74);
      float lit = step(hash(cell + floor(seed * 911.0)), mix(0.42, 0.88, night));
      color = mix(color, mix(color * 0.35, mix(vec3(1.0, 0.66, 0.26), vec3(1.0, 0.82, 0.50), hash(cell + 3.7)), lit), pane);
    }
  }
  color = air(color, world);
  gl_FragColor = vec4(mirror > 0.5 ? color * vec3(0.80, 0.72, 0.68) : color, mirror > 0.5 ? 0.6 : 1.0);
}`;

/** Perahu dan bayangannya. `paint.a` 1 untuk kaca; `high` tinggi di atas garis air dalam meter; `shown` 0 saat perahu masih di balik kabut. */
export const boatVertex = /* glsl */ `
attribute vec4 paint;
varying vec4 tint;
varying vec3 world, face;
varying float high;
void main() {
  tint = paint;
  high = position.y;
  vec4 at = modelMatrix * vec4(position, 1.0);
  world = at.xyz;
  face = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
export const boatFragment = /* glsl */ `
uniform float mirror, shown;
varying vec4 tint;
varying vec3 world, face;
varying float high;
${shared}
void main() {
  vec3 n = normalize(face);
  n.y *= 1.0 - 2.0 * mirror;
  vec3 eye = normalize(cameraPosition - world);
  // Matahari rendah di seberang sungai, langit jingga dari atas, dan pantulan air ke sisi yang menghadap kita.
  float direct = max(0.0, dot(n, normalize(vec3(0.42, 0.30, -0.86))));
  float above = 0.5 + 0.5 * n.y;
  float bounce = max(0.0, -n.y) * 0.5 + max(0.0, n.z) * 0.62;
  vec3 day = vec3(1.15, 0.69, 0.37) * direct + vec3(0.56, 0.41, 0.30) * above + vec3(0.72, 0.54, 0.41) * bounce + vec3(0.13, 0.09, 0.10);
  vec3 dim = vec3(0.42, 0.31, 0.30) * (above * 0.34 + bounce * 0.26) + vec3(0.055, 0.04, 0.045);
  vec3 color = tint.rgb * mix(day, dim, night);
  float edge = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
  color += vec3(1.0, 0.62, 0.34) * edge * mix(0.20, 0.04, night);
  // Kaca memantulkan langit di waktu senja dan menyala dari dalam di malam hari.
  vec3 sky = mix(vec3(0.17, 0.08, 0.08), vec3(0.85, 0.49, 0.26), smoothstep(1.0, 1.8, high) * 0.72 + edge * 0.3);
  color = mix(color, mix(sky, vec3(0.92, 0.66, 0.33), night), tint.a);
  color = air(color * mix(0.62, 1.0, smoothstep(0.0, 0.3, high)), world);
  float whole = shown;
  if (mirror > 0.5) {
    float band = sin(high * 12.3 - sin(world.x * 0.9 + time * 1.4) * 1.6 - time * 2.2) * -0.5 - sin(high * 5.2 + world.x * 0.35 + time * 1.1) * 0.5;
    whole *= 0.38 * smoothstep(-0.9, 0.5, band + 0.9 - high * 0.34) * exp(high * -0.16);
    color *= vec3(0.72, 0.56, 0.52);
  }
  gl_FragColor = vec4(color, whole);
}`;

export const flagVertex = /* glsl */ `
uniform float time;
varying vec2 at;
varying float fold;
void main() {
  at = uv;
  fold = sin(uv.x * 9.0 + time * 9.0);
  vec3 p = position + vec3(0.0, -0.04, fold * 0.06) * (1.0 - uv.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const flagFragment = /* glsl */ `
uniform float night, shown;
varying vec2 at;
varying float fold;
void main() {
  vec3 color = at.y > 0.5 ? vec3(0.86, 0.12, 0.10) : vec3(0.98, 0.90, 0.84);
  gl_FragColor = vec4(color * (0.88 + 0.14 * fold) * mix(1.0, 0.34, night), shown);
}`;

/** Buih di belakang mesin dan dua lengan ombak yang melebar dari haluan. */
export const wakeVertex = "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
export const wakeFragment = /* glsl */ `
uniform float shown;
varying vec2 at;
${shared}
void main() {
  float back = 1.0 - at.x; // 0 di haluan, 1 di ujung ekor.
  float off = abs(at.y - 0.5) * 2.0;
  float grain = noise(vec2(back * 90.0 + time * 7.0, off * 26.0)) * 0.6 + noise(vec2(back * 210.0 + time * 15.0, off * 60.0)) * 0.4;
  float stern = smoothstep(0.235, 0.27, back);
  float wash = stern * exp(-pow(off / (0.085 + back * 0.13), 2.0)) * exp(-(back - 0.25) * 3.4);
  float arm = exp(-pow((off - 0.05 - back * 0.62) * 17.0, 2.0)) * exp(-back * 2.1) * smoothstep(0.03, 0.12, back);
  float second = exp(-pow((off - back * 0.36) * 20.0, 2.0)) * stern * exp(-back * 2.6) * 0.6;
  float foam = (wash * 1.25 + arm * 1.05 + second) * smoothstep(0.18, 0.74, grain + (wash + arm) * 0.42);
  gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.72), vec3(0.40, 0.30, 0.27), night), min(0.94, foam) * 0.62 * shown);
}`;

/** Percikan di kedua sisi haluan dan di belakang mesin; `position` berisi tiga angka acak. `tall` setengah tinggi kanvas dalam piksel. */
export const sprayVertex = /* glsl */ `
uniform float time, tall;
varying float life;
void main() {
  vec3 r = position;
  life = fract(r.z + time * (0.9 + r.x * 0.5));
  float arc = life * (1.0 - life);
  vec3 p = r.y > 0.55
    ? vec3(-5.7 - life * 4.6, 0.11 + (0.68 * fract(r.y * 9.0) + 0.21) * arc * 4.2, (fract(r.x * 17.0) - 0.5) * (1.2 + life * 1.1))
    : vec3(2.4 - life * 4.9 + fract(r.y * 13.0) * 0.86, 0.13 + (0.39 + fract(r.x * 23.0) * 0.43) * arc * 3.2, sign(r.x - 0.5) * (0.89 + life * (0.93 + fract(r.y * 29.0) * 0.64)));
  vec4 seen = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.09 + 0.12 * fract(r.y * 41.0)) * projectionMatrix[1][1] * tall / -seen.z;
  gl_Position = projectionMatrix * seen;
}`;
export const sprayFragment = /* glsl */ `
uniform float night, shown;
varying float life;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(mix(vec3(1.0, 0.90, 0.80), vec3(0.46, 0.36, 0.32), night), smoothstep(1.0, 0.1, d) * 0.5 * (1.0 - life) * smoothstep(0.0, 0.1, life) * shown);
}`;
