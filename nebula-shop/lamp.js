// Ring 01 drawn in ASCII. Units: the glass globe has radius 1 and sits at (0, 0), y goes up.
const stage = document.getElementById('stage');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const dimmer = stage.querySelector('.dimmer');
const slider = dimmer.querySelector('input');
const still = matchMedia('(prefers-reduced-motion: reduce)');

const DESK = -2.05;       // height of the desk under the globe
const FLAT = 0.26;        // how much the camera flattens the desk
const LEVELS = 16;
// One row of glyphs per material, from faint to bright.
const INKS = [
  { color: '#fff3df', ramp: '.,:;i1tfLCG0088@' },  // glass
  { color: '#ff9f2e', ramp: '....,,::::;;;+++' },  // light in the air and on the desk
  { color: '#ff9f2e', ramp: '..--~~==++**##%%' },  // ring
  { color: '#d8d3c8', ramp: '..::;;||iIIHHHH#' },  // steel
];
const [GLASS, LIGHT, RING, STEEL] = [0, 1, 2, 3];

let cols, rows, cw, ch, scale, cx, cy;
let sheet, picture, pixels;  // the glyph sheet and the picture, as raw pixels: much faster than drawing each letter
let dim, noise;  // per cell, computed once per size
let light = 0, turn = 0, roll = -0.36, pitch = 0.3, spin = 0;
let aimRoll = roll, aimPitch = pitch, push = 0, last = 0, frame = 0, visible = true;

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  cw = Math.round(Math.min(6, Math.max(4.5, w / 118)) * dpr);
  ch = Math.round(cw * 1.65);
  cols = Math.floor(w * dpr / cw);
  rows = Math.floor(h * dpr / ch);
  canvas.width = cols * cw;
  canvas.height = rows * ch;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  picture = ctx.createImageData(canvas.width, canvas.height);
  pixels = new Uint32Array(picture.data.buffer);
  // The lamp is 3.7 wide and 3.6 tall with its ring and base; keep room for the header and the dimmer.
  const top = parseFloat(getComputedStyle(stage).paddingTop), bottom = 44;
  scale = Math.min(w / 3.9, (h - top - bottom) / 3.5) * dpr;
  cx = canvas.width / 2;
  cy = top * dpr + scale * 1.08 + Math.max(0, (h - top - bottom) * dpr - scale * 3.5) / 2;
  const atlas = document.createElement('canvas');
  atlas.width = cw * LEVELS;
  atlas.height = ch * INKS.length;
  const a = atlas.getContext('2d', { willReadFrequently: true });
  // Glass, ring and steel are solid and hide the sky. Light is not.
  a.fillStyle = '#070707';
  INKS.forEach((_, ink) => { if (ink !== LIGHT) a.fillRect(0, ink * ch, atlas.width, ch); });
  a.font = `600 ${ch * 0.92}px ui-monospace, Menlo, Consolas, "Roboto Mono", monospace`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  INKS.forEach(({ color, ramp }, ink) => {
    a.fillStyle = color;
    for (let i = 0; i < LEVELS; i++) {
      a.globalAlpha = Math.min(1, (ink === GLASS ? 0.4 : 0.28) + 0.8 * (i / (LEVELS - 1)));
      a.fillText(ramp[i], (i + 0.5) * cw, (ink + 0.5) * ch);
    }
  });
  sheet = new Uint32Array(a.getImageData(0, 0, atlas.width, atlas.height).data.buffer);
  dim = new Float32Array(cols * rows);
  noise = new Float32Array(cols * rows);
  for (let j = 0, k = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++, k++) {
      noise[k] = grain(i, j);
      // No hard edge where the canvas stops.
      const edge = Math.min(i * cw * 0.5, (cols - i) * cw * 0.5, j * ch, (rows - j) * ch) / scale * 2.2;
      dim[k] = Math.max(0, 1 - edge) * 0.35;
    }
  }
  wake();
}

const grain = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };

// The story told by scrolling. Step 0 is the finished lamp, 1 a planet, 2 lit glass, 3 the lamp on its base, 4 the ring at work.
const steps = [...document.querySelectorAll('.step')];
const facts = document.querySelector('.facts');
const SHOTS = {        // 0  1     2     3  4
  stand: [1, 0, 0, 1, 1],        // stem and base
  zoom: [1, 1.18, 1.18, 1, 1],
  sun: [0, 1, 0, 0, 0],          // lit from outside, like a planet
};
let story = 0;
const clamp = v => Math.max(0, Math.min(1, v));
const ease3 = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
const shot = name => { const i = Math.min(3, Math.floor(story)); return SHOTS[name][i] + (SHOTS[name][i + 1] - SHOTS[name][i]) * (story - i); };

// Returns the step to show and, in the last step, how far the ring has dimmed the light.
function readScroll() {
  if (!steps.length || still.matches) return { at: 0, power: 1 };
  const view = innerHeight, tall = steps[0].offsetHeight;
  const q = Math.max(0, (view * 0.6 - steps[0].getBoundingClientRect().top) / tall);
  steps.forEach((step, i) => {
    const f = q - i, last = i === steps.length - 1;
    step.firstElementChild.style.opacity = ease3((f - 0.2) / 0.18) * (last ? 1 : 1 - ease3((f - 0.8) / 0.13));
  });
  facts.style.opacity = 1 - ease3(scrollY / (view * 0.25));
  const i = Math.min(steps.length, Math.floor(q)), f = q - i;
  const at = Math.min(steps.length, i + ease3(f / 0.5));
  const power = q > 3 ? 1 - 0.88 * Math.sin(Math.PI * clamp((q - 3.3) / 0.75)) : 1;
  return { at, power };
}

function draw() {
  const stand = shot('stand'), sun = shot('sun'), zoom = scale * shot('zoom');
  const midY = cy + (canvas.height * 0.47 - cy) * (1 - stand);
  const foot = -0.8 + (DESK + 0.8) * stand;   // the base slides down from behind the globe
  const glowing = light * (1 - sun * 0.85);
  pixels.fill(0);
  const wide = canvas.width, sheetWide = cw * LEVELS;
  const sr = Math.sin(roll), cr = Math.cos(roll), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const nx = -sr * cp, ny = cr * cp, nz = sp;  // ring axis, also the planet's axis

  for (let j = 0; j < rows; j++) {
    const y = (midY - (j + 0.5) * ch) / zoom;
    for (let i = 0; i < cols; i++) {
      const x = ((i + 0.5) * cw - cx) / zoom;
      const k = j * cols + i, g = noise[k];
      const d2 = x * x + y * y;
      let ink = LIGHT, v = 0;

      // Light on the desk, strongest around the base.
      const deep = (y - foot) / FLAT;
      if (y < foot + 0.62) v = light * stand ** 3 * 1.5 / Math.pow(1 + (x * x + deep * deep) * 0.42, 1.5) * (0.7 + 0.5 * g) - 0.12;
      // Glow in the air around the globe.
      const glow = glowing * 0.62 * Math.exp((1 - Math.sqrt(d2)) * 2.3) - g * 0.24;
      if (d2 > 1 && glow > v) v = glow;
      v -= dim[k];

      // Steel: cord, base, stem, and the collar that holds the glass.
      const lit = 0.2 + 0.8 * light;
      if (stand > 0.9 && x > 0.5 && Math.abs(y - (foot + 0.1 + 0.09 * Math.sin(x * 2.1))) < ch / zoom / 2) { ink = STEEL; v = 0.42 * lit; }
      const base = (x * x + deep * deep) / 0.42;
      const rim = (x * x + (deep + 0.3) * (deep + 0.3)) / 0.42;
      if (stand < 0.02) { /* no base yet */ }
      else if (base < 1) { ink = STEEL; v = lit * (0.95 - 0.5 * base); }
      else if (rim < 1 && deep < 0) { ink = STEEL; v = 0.2 * lit; }
      if (y < -0.95 && y > foot && Math.abs(x) < 0.055) { ink = STEEL; v = lit * (0.95 + (y + 1) * 0.4); }
      if (stand > 0.02 && y < -0.9 && y > -1.16 && Math.abs(x) < 0.25) { ink = STEEL; v = lit * (0.85 - Math.abs(x) * 1.6); }

      // Glass globe, lit from the inside, with the cloud bands of a gas planet.
      const z = d2 < 1 ? Math.sqrt(1 - d2) : -9;
      if (d2 < 1) {
        const lat = x * nx + y * ny + z * nz;
        const lon = Math.atan2(x * cr + y * sr, z * cp - (y * cr - x * sr) * sp) + spin;
        const flow = 0.22 * Math.sin(lon * 3 + lat * 5) + 0.12 * Math.sin(lon * 7 - lat * 11);
        const bands = Math.sin(lat * 10 + flow * 4) * 0.6 + Math.sin(lat * 23 + flow * 7) * 0.4;
        ink = GLASS;
        const inside = light * (0.44 + 0.46 * z + bands * 0.25);
        const outside = Math.max(0, -0.6 * x + 0.5 * y + 0.62 * z) * (0.8 + bands * 0.35);
        v = 0.07 + inside * (1 - sun) + outside * sun + (g - 0.5) * 0.04;
      }

      // The ring: where the line of sight crosses its plane.
      const rz = -(nx * x + ny * y) / nz;
      const r = Math.sqrt(d2 + rz * rz);
      if (r > 1.36 && r < 1.8 && rz > z) {
        const angle = Math.atan2(rz * cp - (y * cr - x * sr) * sp, x * cr + y * sr) + turn;
        const notch = ((angle / (Math.PI * 2) * 48) % 1 + 1) % 1 < 0.22;
        ink = RING;
        v = (0.3 + 0.7 * light) * (r < 1.44 ? 1 : notch ? 0.25 : 0.72 - (r - 1.44) * 0.5);
      }

      if (v <= 0.02) continue;
      const level = Math.min(LEVELS - 1, Math.floor(v * LEVELS));
      for (let row = 0; row < ch; row++) {
        const from = (ink * ch + row) * sheetWide + level * cw, to = (j * ch + row) * wide + i * cw;
        for (let n = 0; n < cw; n++) pixels[to + n] = sheet[from + n];
      }
    }
  }
  ctx.putImageData(picture, 0, 0);
}

// The loop only runs while something moves, then stops by itself.
function tick(now) {
  frame = 0;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  const { at, power } = readScroll();
  const target = slider.value / 100 * power;
  if (still.matches) {
    light = target; turn = target * 4; story = 0; draw();
    return;
  }
  const ease = 1 - Math.exp(-dt * 5);
  story += (at - story) * ease;
  light += (target - light) * ease;
  turn += (target * 4 - turn) * ease;
  roll += (aimRoll - roll) * ease;
  pitch += (aimPitch - pitch) * ease;
  push *= Math.exp(-dt * 1.4);
  spin += push * dt;
  draw();
  const moving = Math.abs(at - story) + Math.abs(target - light) + Math.abs(target * 4 - turn) + Math.abs(aimRoll - roll) + Math.abs(aimPitch - pitch) + Math.abs(push) > 0.01;
  if (moving) wake();
}
function wake() {
  if (!frame && visible && cols) frame = requestAnimationFrame(tick);
}
function shove(amount) {
  push = Math.max(-2.5, Math.min(2.5, push + amount));
  wake();
}

let grab = null;
stage.addEventListener('pointerdown', e => {
  if (!e.isPrimary) grab = null;  // a second finger: this is the directory gesture, not a drag
  if (!e.isPrimary || e.button || dimmer.contains(e.target)) return;
  grab = { x: e.clientX, value: +slider.value };
  stage.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', e => {
  const box = stage.getBoundingClientRect();
  if (grab) slider.value = grab.value + (e.clientX - grab.x) / box.width * 160;
  if (!still.matches) {
    aimRoll = -0.36 + ((e.clientX - box.left) / box.width - 0.5) * 0.45;
    aimPitch = 0.3 + ((e.clientY - box.top) / box.height - 0.5) * 0.36;
    shove(e.movementX * 0.012);
  }
  wake();
});
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { grab = null; });
slider.addEventListener('input', wake);
still.addEventListener('change', wake);

let scrolled = scrollY;
addEventListener('scroll', () => {
  if (!still.matches) shove((scrollY - scrolled) * 0.02);
  scrolled = scrollY;
  wake();
}, { passive: true });

new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
new ResizeObserver(resize).observe(stage);
dimmer.hidden = false;
push = 1.6;  // the globe turns a little as the lamp switches on
