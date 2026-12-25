// Le camion arrive, freine, lève sa benne et vide ses gravats. Tout se calcule à partir du temps t (en secondes),
// donc une image donnée est toujours la même. Unités : celles du viewBox, 70 unités = 1 m, sol à y = 0.
(() => {
  const $ = id => document.getElementById(id), piste = $('piste'), toile = $('gravats'), bouton = $('lecture');
  const c = toile.getContext('2d');
  if (!c) return; // le camion garé du HTML reste affiché

  const L = 760, H = 490, RAYON = 41, FIN = 9.2, G = 620;
  const DEPART = 820, ARRET = 88, T1 = 1.1, T2 = 2.9;           // freinage de T1 à T2, puis petite avancée pendant le vidage
  const LEVEE = [3.3, 5.6], VIDAGE = [4.55, 7], AVANCEE = [5.5, 7], ANGLE = 42;
  const AXE = [525, -100], PIVOT = [300, -80];
  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const doux = (t, [a, b]) => { const u = borne((t - a) / (b - a)); return u * u * u * (u * (6 * u - 15) + 10); };
  const rad = d => d * Math.PI / 180;
  let graine = 11;
  const alea = (a = 0, b = 1) => { graine = graine * 16807 % 2147483647; return a + (b - a) * graine / 2147483647; };
  const tourne = ([x, y], [ox, oy], a) => { const s = Math.sin(a), k = Math.cos(a); return [ox + (x - ox) * k - (y - oy) * s, oy + (x - ox) * s + (y - oy) * k]; };

  const V0 = (DEPART - ARRET) / (T1 + (T2 - T1) / 2);
  const position = t => {
    const f = borne(t - T1, 0, T2 - T1);
    return DEPART - V0 * (Math.min(t, T1) + f - f * f / (2 * (T2 - T1))) - ARRET * doux(t, AVANCEE);
  };
  // Suspension : réponse d'un ressort amorti quand le freinage commence, puis quand il cesse.
  const ressort = t => t <= 0 ? 0 : 1 - Math.exp(-2.1 * t) * (Math.cos(7.2 * t) + .29 * Math.sin(7.2 * t));
  const charge = t => 1 - doux(t, VIDAGE);
  const caisse = t => {
    const roule = borne((T2 - t) / T2), coule = t > VIDAGE[0] && t < VIDAGE[1] ? 1 : 0;
    return {
      angle: rad(-1.5 * (ressort(t - T1) - ressort(t - T2)) + .5 * charge(t) + .5 * doux(t, LEVEE) * charge(t) + coule * .07 * Math.sin(t * 41)),
      y: 4 * charge(t) + roule * (1.3 * Math.sin(t * 17) + .7 * Math.sin(t * 29)),
    };
  };
  const angleBenne = t => rad(ANGLE) * doux(t, LEVEE);
  const versPiste = (p, t) => { const k = caisse(t), q = tourne(tourne(p, AXE, angleBenne(t)), PIVOT, k.angle); return [q[0] + position(t), q[1] + k.y]; };

  // --- Gravats : place dans la benne, chute, puis place dans le tas ---
  const hauteur = new Float32Array(L), N = 330;
  const pierres = Array.from({ length: N }, () => {
    const x = alea(214, 530), r = alea(4, 9.5), n = 5 + Math.floor(alea(0, 3));
    return { x, r, y: -212 - 36 * Math.sin((x - 206) / 332 * Math.PI) ** .7 + alea() ** 2 * 80, spin: alea(-7, 7), a0: alea(0, 6),
      forme: Array.from({ length: n }, (_, i) => { const a = (i + alea(-.25, .25)) / n * 6.283, k = r * alea(.8, 1.12); return [Math.cos(a) * k, Math.sin(a) * k * .85]; }) };
  }).sort((a, b) => (b.x - b.y * .5) - (a.x - a.y * .5));
  pierres.forEach((p, i) => {
    p.t = VIDAGE[0] + (VIDAGE[1] - VIDAGE[0]) * (i / N) ** .85;
    p.debut = LEVEE[0] + .75 + .8 * (530 - p.x) / 316;
    p.bord = [541, -108 - alea(0, 34)];
    p.p0 = versPiste(p.bord, p.t);
    const a = angleBenne(p.t), v = alea(130, 235);
    p.v = [v * Math.cos(a), v * Math.sin(a) * .8];
    // Point d'impact : là où la chute rencontre le tas du moment.
    let d = 0, x, y;
    do { d += .01; x = p.p0[0] + p.v[0] * d; y = p.p0[1] + p.v[1] * d + G / 2 * d * d; } while (y < -hauteur[borne(Math.round(x), 0, L - 1)] - p.r * .5 && d < 2);
    p.chute = d; p.impact = [x, y];
    // Puis la pierre rejoint le creux le plus proche, selon une pente naturelle d'environ 32°. Le tas remonte en pente
    // depuis x = 552 pour ne pas passer sous le camion.
    const x0 = borne(Math.round(x), 600, L - 16), cout = k => hauteur[k] + Math.abs(k - x0) * .62 + (hauteur[k] > Math.min(k - 552, 756 - k) * .74 ? 1e3 : 0);
    let q = x0;
    for (let k = 560; k <= L - 16; k++) if (cout(k) < cout(q)) q = k;
    p.repos = [q, -hauteur[q] - p.r * .35];
    for (let k = -14; k <= 14; k++) if (hauteur[q + k] !== undefined) hauteur[q + k] += p.r * p.r * .036 * (1 - Math.abs(k) / 15);
  });
  console.assert(pierres.every(p => p.repos[0] < L && p.repos[1] > -110), 'Le tas sort du dessin');

  // --- Poussière : sous les roues au freinage, puis au pied du tas ---
  const grains = Array.from({ length: 340 }, (_, i) => {
    if (i < 70) { const t = T1 + .5 + i * .02; return { t, x: position(t) + (i % 2 ? 530 : 150) + alea(-14, 14), y: -3, vx: alea(6, 50), vy: alea(-32, -4), vie: alea(.5, 1.2) }; }
    const p = pierres[Math.floor((i - 70) / 270 * N)];
    return { t: p.t + p.chute, x: p.impact[0] + alea(-12, 12), y: Math.min(-4, p.impact[1]), vx: alea(-60, 60), vy: alea(-75, -8), vie: alea(.7, 1.6) };
  });

  const pierre = (p, x, y, a) => {
    c.save(); c.translate(x, y); c.rotate(p.a0 + a);
    c.beginPath(); p.forme.forEach(([fx, fy], i) => i ? c.lineTo(fx, fy) : c.moveTo(fx, fy)); c.closePath();
    c.fill(); c.stroke(); c.restore();
  };

  const camion = $('camion'), svgCaisse = $('caisse'), benne = $('benne'), porte = $('porte');
  const roues = [...document.querySelectorAll('.roue')], verin = [...$('verin').children], deg = a => a * 180 / Math.PI;
  function dessine(t) {
    const x = position(t), k = caisse(t), b = angleBenne(t), tour = deg((x - DEPART) / RAYON);
    camion.setAttribute('transform', `translate(${x.toFixed(2)} 0)`);
    svgCaisse.setAttribute('transform', `translate(0 ${k.y.toFixed(2)}) rotate(${deg(k.angle).toFixed(3)} ${PIVOT})`);
    benne.setAttribute('transform', `rotate(${deg(b).toFixed(2)} ${AXE})`);
    // La porte pend à la verticale, le flux de gravats la pousse un peu plus loin.
    const flux = doux(t, [4.4, 4.9]) * (1 - doux(t, [6.7, 7.5]));
    porte.setAttribute('transform', `rotate(${(-deg(b) - 16 * flux * (1 + .08 * Math.sin(t * 23))).toFixed(2)} 541 -209)`);
    [112, 400, 490].forEach((rx, i) => roues[i].setAttribute('transform', `translate(${rx} -${RAYON}) rotate(${tour.toFixed(1)})`));
    const bas = [206, -92], haut = tourne([206, -196], AXE, b);
    verin.forEach((v, i) => {
      const long = Math.hypot(haut[0] - bas[0], haut[1] - bas[1]), f = i ? Math.min(1, (104 + (long - 104) * i / 3) / long) : 104 / long;
      v.setAttribute('d', `M${bas}L${bas[0] + (haut[0] - bas[0]) * f} ${bas[1] + (haut[1] - bas[1]) * f}`);
    });

    const e = toile.width / L;
    c.setTransform(e, 0, 0, e, 0, H * e);
    c.clearRect(0, -H, L, H);
    c.fillStyle = '#fff'; c.strokeStyle = '#191816'; c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, .8 * L / piste.clientWidth);
    for (const p of pierres) {
      const d = t - p.t;
      if (d < 0) {
        const u = borne((t - p.debut) / (p.t - p.debut)) ** 2;
        const [px, py] = versPiste([p.x + (p.bord[0] - p.x) * u, p.y + (p.bord[1] - p.y) * u], t);
        if (px < L + 12) pierre(p, px, py, b + u * p.spin * .15);
      } else if (d < p.chute) pierre(p, p.p0[0] + p.v[0] * d, p.p0[1] + p.v[1] * d + G / 2 * d * d, angleBenne(p.t) + p.spin * (.15 + d));
      else {
        const u = 1 - (1 - borne((d - p.chute) / .28)) ** 2;
        pierre(p, p.impact[0] + (p.repos[0] - p.impact[0]) * u, p.impact[1] + (p.repos[1] - p.impact[1]) * u, angleBenne(p.t) + p.spin * (.15 + p.chute + .12 * u));
      }
    }
    c.fillStyle = '#191816';
    for (const g of grains) {
      const u = (t - g.t) / g.vie, f = g.vie * (1 - (1 - u) ** 2) / 1.6; // la poussière part vite puis reste en suspension
      if (u <= 0 || u >= 1) continue;
      c.globalAlpha = .75 * (1 - u);
      c.beginPath(); c.arc(g.x + g.vx * f, g.y + g.vy * f, 1.3, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }

  let t = 0, avant = 0, image = 0;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const pose = () => { cancelAnimationFrame(image); image = 0; };
  const boucle = n => {
    t = Math.min(FIN, t + Math.min(.05, (n - avant) / 1000)); avant = n; // un onglet caché ne fait pas sauter la scène
    dessine(t);
    if (t < FIN) image = requestAnimationFrame(boucle); else { pose(); bouton.textContent = 'Rejouer'; }
  };
  const lance = () => { bouton.textContent = 'Pause'; avant = performance.now(); image = requestAnimationFrame(boucle); };
  bouton.onclick = () => {
    if (image) { pose(); bouton.textContent = 'Reprendre'; return; }
    if (t >= FIN) t = 0;
    lance();
  };
  const demarre = () => { pose(); bouton.hidden = calme.matches; if (calme.matches) dessine(t = FIN); else { t = 0; lance(); } };
  calme.onchange = demarre;
  new ResizeObserver(() => {
    toile.width = Math.round(piste.clientWidth * Math.min(2, devicePixelRatio)); toile.height = Math.round(toile.width * H / L);
    dessine(t);
  }).observe(piste);
  dessine(calme.matches ? FIN : 0);
  demarre();
})();
