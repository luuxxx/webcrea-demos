// Devis de démonstration : on vérifie les champs et on affiche un récapitulatif. Rien ne quitte la page.
(() => {
  const f = document.getElementById('formulaire'), retour = document.getElementById('retour'), date = f.elements.date;
  const j = new Date();
  date.min = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`;
  f.querySelector('button').disabled = false;
  const champs = [...f.querySelectorAll('select, input')];
  const verifie = c => {
    const ok = c.checkValidity() && (c.type !== 'text' || c.value.trim() !== '');
    c.setAttribute('aria-invalid', !ok);
    document.getElementById(c.getAttribute('aria-describedby')).textContent = ok ? '' : c.dataset.erreur;
    return ok;
  };
  champs.forEach(c => c.addEventListener('change', () => { retour.textContent = ''; if (c.getAttribute('aria-invalid') === 'true') verifie(c); }));
  f.addEventListener('submit', e => {
    e.preventDefault();
    retour.textContent = '';
    const faux = champs.filter(c => !verifie(c));
    if (faux.length) { faux[0].focus(); return; }
    const v = f.elements, quand = new Date(date.value + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    retour.textContent = `Démonstration terminée, rien n’a été envoyé. Votre demande : ${v.travaux.value.toLowerCase()}, ${v.surface.value} m² à ${v.commune.value.trim()}, à partir du ${quand}.`;
  });
})();
