// The space behind every page: two still ASCII layers that slide at different speeds as you scroll.
{
  const CW = 7, CH = 12;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const hash = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  const smooth = t => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
    return top * (1 - v) + low * v;
  };
  const cloud = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;

  // Far layer: the nebula and faint stars. Near layer: a few brighter stars.
  const layers = [
    { speed: 0.12, cell(i, j) {
      // Slanted, bent axes, so the clouds do not follow the grid of the letters.
      const x = i * 0.016 + j * 0.016, y = j * 0.03 - i * 0.012;
      const v = (cloud(x + noise(y * 1.5 + 40, x) * 2, y + noise(x * 1.5, y + 70) * 2) - 0.5) * 2.4 + (hash(i, j) - 0.5) * 0.35;
      if (v > 0.08) return ['..,::;;+'[Math.min(7, Math.floor(v * 9))], '#ff9f2e', 0.14 + Math.min(1, v) * 0.32];
      return hash(j, i) > 0.994 ? ['.', '#eeece4', 0.6] : null;
    } },
    { speed: 0.35, cell(i, j) {
      const h = hash(i + 7, j + 3);
      return h > 0.9975 ? [h > 0.9993 ? '+' : '.', h > 0.999 ? '#ff9f2e' : '#eeece4', 0.85] : null;
    } },
  ];
  for (const layer of layers) {
    layer.canvas = document.createElement('canvas');
    layer.canvas.className = 'space';
    layer.canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(layer.canvas);
  }

  const slide = () => {
    for (const { canvas, speed } of layers) canvas.style.transform = calm.matches ? '' : `translate3d(0, ${-scrollY * speed}px, 0)`;
  };
  let size = '';
  const paint = () => {
    const w = document.documentElement.clientWidth, travel = document.documentElement.scrollHeight - innerHeight;
    if (size === `${w} ${travel}`) return;
    size = `${w} ${travel}`;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const { canvas, speed, cell } of layers) {
      const h = innerHeight + 120 + travel * speed;  // 120: the address bar of a phone can hide
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.font = '600 10px ui-monospace, Menlo, Consolas, "Roboto Mono", monospace';
      for (let j = 0; j < h / CH; j++) for (let i = 0; i < w / CW; i++) {
        const c = cell(i, j);
        if (!c) continue;
        [, ctx.fillStyle, ctx.globalAlpha] = c;
        ctx.fillText(c[0], i * CW, (j + 1) * CH);
      }
    }
    slide();
  };
  new ResizeObserver(paint).observe(document.body);
  addEventListener('scroll', slide, { passive: true });
  calm.addEventListener('change', slide);
}
