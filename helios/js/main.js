// Séquence pilotée par le défilement. Script classique : marche aussi en ouvrant index.html par double-clic.
(() => {
  const root = document.documentElement;
  const sequence = document.querySelector('.sequence');
  const hero = sequence.querySelector('.hero');
  const [mirrors, receiver, ground] = ['mirrors', 'receiver', 'ground'].map(id => document.getElementById(id).closest('.step'));
  const heroSlot = hero.querySelector('.station'), openSlot = mirrors.querySelector('.station');
  // Images fixes si le système demande moins d'animation, ou si l'écran est trop bas pour la séquence (téléphone couché, zoom fort).
  const calm = matchMedia('(prefers-reduced-motion: reduce), (max-height: 499px)');
  // Quand la 3D tourne, un carré vide garde la place des images de secours : elles ne sont pas téléchargées.
  const spare = [...sequence.querySelectorAll('.step .station')].map(img => [img, img.src]);
  const BLANK = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221400%22 height=%221400%22/%3E';
  const INTRO = 2.4, DRIFT = 4.8; // secondes. La dérive s'arrête seule avant 5 s : rien ne bouge sans fin.

  let draw, canvas, start, end, view, cues, born = 0, last = 0, frame = 0, dirty = true;
  let at = -1, look = [0, 0], aim = [0, 0];

  const clamp = x => Math.min(1, Math.max(0, x));
  const isLive = () => root.classList.contains('live');
  const middle = (slot, parent) => {
    const a = slot.getBoundingClientRect(), b = parent.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, size: Math.min(a.width, a.height) };
  };

  function measure() {
    if (!isLive()) return;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    start = middle(heroSlot, sequence);
    end = middle(openSlot, openSlot.parentElement);
    view = canvas.clientHeight;
    // Repères de défilement [début, fin] : déplacement, miroirs, lumière, faisceau.
    const around = s => [s.offsetTop - view * 0.55, s.offsetTop + view * 0.35];
    cues = { move: [0, hero.offsetHeight], open: [0, mirrors.offsetTop + view * 0.35], gather: around(receiver), send: around(ground) };
    dirty = true; // le canvas redimensionné est vide
    wake();
  }

  function tick(now) {
    frame = 0;
    if (!isLive()) return;
    born ||= now;
    const age = (now - born) / 1000, dt = Math.min(now - last, 50);
    last = now;
    // Léger amorti : la molette avance par à-coups, la station non.
    const ease = (from, to, ms, tiny) => Math.abs(to - from) < tiny ? to : from + (to - from) * (1 - Math.exp(-dt / ms));
    const target = Math.min(Math.max(0, scrollY), cues.send[1]);
    const before = [at, ...look].join();
    at = at < 0 ? target : ease(at, target, 90, 0.3);
    look = look.map((v, i) => ease(v, aim[i], 220, 0.0005));
    const drifting = age < DRIFT;
    if (dirty || drifting || before !== [at, ...look].join()) {
      const dpr = canvas.width / canvas.clientWidth;
      const part = ([a, b]) => clamp((at - a) / (b - a));
      const m = part(cues.move), e = m * m * (3 - 2 * m);
      const place = k => (start[k] + (end[k] - start[k]) * e) * dpr;
      draw({
        open: part(cues.open), gather: part(cues.gather), send: part(cues.send),
        look, x: place('x'), y: place('y'), size: place('size'),
        intro: 1 - (1 - clamp(age / INTRO)) ** 3,
        time: 6 * (1 - (1 - clamp(age / DRIFT)) ** 2),
      });
      dirty = false;
    }
    if (drifting || at !== target || look.some((v, i) => v !== aim[i])) frame = requestAnimationFrame(tick);
  }
  function wake() { if (!frame && draw) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  const swap = () => spare.forEach(([img, src]) => { img.src = root.classList.contains('live') ? BLANK : src; });
  let starting = false;
  async function update() {
    if (!calm.matches && !draw) {
      if (starting) return;
      starting = true;
      canvas = document.createElement('canvas');
      try { draw = await createStation(canvas); } catch (error) { console.warn('Station 3D indisponible, images fixes utilisées.', error); }
      starting = false;
      if (!root.classList.contains('waiting')) born = -1e6; // image fixe déjà montrée : pas d'arrivée animée
      if (draw) {
        const stage = Object.assign(document.createElement('div'), { className: 'stage' });
        stage.setAttribute('aria-hidden', 'true');
        stage.append(canvas);
        canvas.addEventListener('webglcontextlost', () => { draw = null; stage.remove(); root.classList.remove('live'); swap(); });
        sequence.prepend(stage);
        new ResizeObserver(measure).observe(canvas);
      }
    }
    root.classList.toggle('live', !!draw && !calm.matches);
    root.classList.remove('waiting');
    swap();
    measure();
  }

  addEventListener('scroll', wake, { passive: true });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', e => {
    aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1];
    wake();
  }, { passive: true });
  calm.addEventListener('change', update);
  document.fonts.addEventListener('loadingdone', measure); // la police change la hauteur du texte, donc la place de la station
  requestAnimationFrame(() => setTimeout(update)); // le texte s'affiche avant de lancer la 3D
})();
