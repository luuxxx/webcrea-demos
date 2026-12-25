// Barre latérale : bouton, clavier, glissement à deux doigts, section en cours. Puis le formulaire de démo.
(() => {
  const root = document.documentElement;
  const button = document.querySelector('.bar-button'), label = button.querySelector('.bar-label');
  const panel = document.getElementById('directory'), now = document.querySelector('.bar-now');
  const isOpen = () => root.classList.contains('bar-open');

  function toggle(open, focusButton = true) {
    if (open === isOpen()) return;
    root.classList.toggle('bar-open', open);
    panel.inert = !open;
    button.setAttribute('aria-expanded', open);
    label.textContent = open ? 'Close' : 'Menu';
    if (!open && focusButton) button.focus({ preventScroll: true });
  }
  panel.inert = true;
  button.addEventListener('click', () => toggle(!isOpen()));
  addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
  panel.addEventListener('click', e => { if (e.target.closest('a')) toggle(false); });
  const inside = el => el && (panel.contains(el) || button.contains(el));
  addEventListener('pointerdown', e => { if (isOpen() && !inside(e.target)) toggle(false, false); });
  // Tab au-delà de la barre : elle se referme pour ne pas cacher l'élément actif.
  panel.addEventListener('focusout', e => { if (e.relatedTarget && !inside(e.relatedTarget)) toggle(false, false); });

  /* ----- Deux doigts sur écran tactile. Écouteurs passifs : zoom et défilement restent ceux du navigateur. */
  let touch = null;
  const read = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, gap: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
  addEventListener('touchstart', e => { touch = e.touches.length === 2 ? read(e.touches) : null; }, { passive: true });
  const judge = fingers => {
    if (!touch || fingers.length !== 2) return;
    const p = read(fingers), dx = p.x - touch.x;
    if (Math.abs(p.gap - touch.gap) > 40) return; // les doigts s'écartent : c'est un zoom
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(p.y - touch.y)) { toggle(dx > 0); touch = null; }
  };
  addEventListener('touchmove', e => judge(e.touches), { passive: true });
  // Le navigateur espace les touchmove pendant un geste rapide : on juge aussi la position finale.
  addEventListener('touchend', e => { judge([...e.touches, ...e.changedTouches].sort((a, b) => a.identifier - b.identifier)); touch = null; }, { passive: true });

  /* ----- Deux doigts sur pavé tactile : le navigateur envoie un défilement horizontal. */
  // Le retour arrière est bloqué par overscroll-behavior-x (site.css).
  let sum = 0, done = false, rest;
  const scrollsSideways = el => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; };
  addEventListener('wheel', e => {
    clearTimeout(rest);
    rest = setTimeout(() => { sum = 0; done = false; }, 180); // un seul effet par geste, élan compris
    if (done || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) < 2 * Math.abs(e.deltaY) || scrollsSideways(e.target)) return;
    sum += e.deltaX;
    if (Math.abs(sum) > 80) { toggle(sum < 0); done = true; }
  }, { passive: true });

  /* ----- Section en cours */
  const links = [...panel.querySelectorAll('a[href^="#"]')];
  const targets = links.map(a => document.getElementById(a.hash.slice(1)));
  let current;
  function mark() {
    root.classList.toggle('scrolled', scrollY > 8);
    const bottom = scrollY + innerHeight >= root.scrollHeight - 4;
    let i = 0;
    targets.forEach((t, k) => { if (t.getBoundingClientRect().top <= innerHeight * 0.45) i = k; });
    if (bottom) i = links.length - 1;
    if (i === current) return;
    links[current]?.removeAttribute('aria-current');
    links[i].setAttribute('aria-current', 'location');
    now.textContent = links[i].textContent;
    current = i;
  }
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); }); } }, { passive: true });
  addEventListener('resize', mark);
  mark();

  /* ----- Formulaire de démo : contrôle les champs, n'envoie rien. */
  const form = document.querySelector('.form'), result = form.querySelector('.form-result');
  const check = field => {
    const error = document.getElementById(field.id + '-error');
    error.textContent = field.validity.valid ? '' : field.validity.valueMissing || !field.value.trim() ? field.dataset.missing : field.dataset.wrong;
    field.setAttribute('aria-invalid', !field.validity.valid);
    return field.validity.valid;
  };
  form.noValidate = true;
  form.addEventListener('input', e => { result.textContent = ''; if (e.target.getAttribute('aria-invalid') === 'true') check(e.target); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const wrong = [...form.querySelectorAll('input, textarea')].filter(f => !check(f));
    if (wrong.length) return wrong[0].focus();
    form.reset();
    result.textContent = 'The form works, and nothing was sent. Helios is a fictional company, so your message was not saved either.';
  });
})();
