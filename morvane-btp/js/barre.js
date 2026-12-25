// Barre latérale : le bouton, Échap et le clic à côté sont gérés par le navigateur (popover). Ici : gestes à deux doigts, focus et section en cours.
(() => {
  const menu = document.getElementById('menu'), bouton = document.getElementById('ouvre-menu'), repere = document.getElementById('repere');
  if (!menu.showPopover) return;
  const ouvert = () => menu.matches(':popover-open');
  const regle = ouvrir => { if (ouvrir !== ouvert()) ouvrir ? menu.showPopover() : menu.hidePopover(); };

  menu.addEventListener('toggle', e => {
    if (e.newState === 'closed' && (document.activeElement === document.body || menu.contains(document.activeElement))) bouton.focus({ preventScroll: true });
  });
  menu.addEventListener('click', e => {
    const lien = e.target.closest('a[href^="#"]'); // les liens vers une autre page suivent leur cours
    if (!lien) return;
    regle(false);
    document.querySelector(lien.hash).focus({ preventScroll: true });
  });

  // Une zone qui défile en largeur garde son propre défilement.
  const defileEnLargeur = el => {
    for (; el && el !== document.body; el = el.parentElement)
      if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    return false;
  };

  // Écran tactile : deux doigts qui avancent ensemble. S'ils s'écartent ou se rapprochent, c'est un zoom.
  let depart = null;
  const mesure = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, ecart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) });
  addEventListener('touchstart', e => {
    depart = e.touches.length === 2 && (window.visualViewport?.scale ?? 1) < 1.05 && !defileEnLargeur(e.target) ? mesure(e.touches) : null;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!depart || e.touches.length !== 2) return;
    const m = mesure(e.touches), dx = m.x - depart.x, dy = Math.abs(m.y - depart.y), ecart = Math.abs(m.ecart - depart.ecart);
    if (ecart > 40 || dy > 60) { depart = null; return; }
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * dy) { regle(dx > 0); depart = null; }
  }, { passive: true });
  addEventListener('touchend', () => { depart = null; }, { passive: true });
  addEventListener('touchcancel', () => { depart = null; }, { passive: true });

  // Pavé tactile : le glissement arrive comme une molette horizontale. Doigts vers la droite = deltaX négatif (défilement « naturel », réglage d'usine).
  let cumul = 0, dernier = 0, fait = false;
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) <= 2 * Math.abs(e.deltaY) || defileEnLargeur(e.target)) return;
    if (e.cancelable) e.preventDefault(); // évite le retour arrière du navigateur
    if (e.timeStamp - dernier > 200) { cumul = 0; fait = false; }
    dernier = e.timeStamp;
    cumul += e.deltaX;
    if (!fait && Math.abs(cumul) > 100) { regle(cumul < 0); fait = true; } // une seule action par geste, l'élan est ignoré
  }, { passive: false });

  // Section en cours : celle qui passe au milieu de l'écran.
  const liens = [...menu.querySelectorAll('a[href^="#"]')];
  const vigie = new IntersectionObserver(vues => {
    for (const v of vues) if (v.isIntersecting) liens.forEach(l => {
      const ici = l.hash === '#' + v.target.id;
      l.classList.toggle('ici', ici);
      if (ici) repere.textContent = l.textContent;
      if (l.classList.contains('page')) return; // garde aria-current="page"
      if (ici) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  liens.forEach(l => vigie.observe(document.querySelector(l.hash)));
})();
