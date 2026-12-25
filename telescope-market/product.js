import { TARGETS, view } from './views.js';
import { byId, idOf, similar, writeIds } from './catalogue.js';
import { basket } from './basket.js';
import { $, basketButton, card, drawing, eyepiece, focusOn, grade, kind, picture, price, readTarget, updateCard } from './parts.js';
import { showTarget } from './sidebar.js';

const LEVELS = {
  beginner: 'Beginner. Simple to set up and point.',
  intermediate: 'Intermediate. Allow a few evenings to learn how it works.',
  advanced: 'Advanced. Heavy or slow to set up, better as a second instrument.',
};
const item = byId(new URLSearchParams(location.search).get('i'));

if (!item) {
  $('missing').hidden = false;
} else {
  $('product').hidden = false;
  document.title = `${item.name}, ${item.aperture} mm ${item.kind}: Telescope Market (concept)`;
  $('name').textContent = item.name;
  $('kind').textContent = kind(item);
  $('grade').textContent = grade(item);
  $('about').textContent = item.about;
  $('picture').innerHTML = picture(item).replace(' loading="lazy"', '');
  $('price').textContent = price(item.price);
  $('eyepiece').innerHTML = eyepiece(item);
  $('drawing').innerHTML = drawing(item);
  $('wear').textContent = item.wear;

  const pictures = { moon: 'moon', saturn: 'saturn', jupiter: 'jupiter', andromeda: 'andromeda-photo' };
  $('targets').innerHTML = Object.entries(TARGETS).map(([key, target]) => {
    const v = view(item, target);
    return `<label><input type="radio" name="see" value="${key}"><img src="img/${pictures[key]}.webp" alt="" width="56" height="56">
      <span><b>${target.name}</b> ${target.sees(v)}</span> <span class="power">${Math.round(v.power)}×</span></label>`;
  }).join('');

  const facts = {
    Level: LEVELS[item.level],
    [item.kind === 'reflector' ? 'Mirror width' : 'Lens width']: `${item.aperture} mm`,
    ...(item.fixedPower ? { Magnification: `${item.fixedPower}×` } : {
      'Focal length': `${item.focal.toLocaleString('en')} mm`,
      'Eyepieces included': item.eyepieces.map(mm => `${mm} mm (${Math.round(item.focal / mm)}×)`).join(', '),
    }),
    [item.fixedPower ? 'Length' : 'Tube length']: `${item.tube} cm`,
    [item.fixedPower ? 'Weight' : 'Weight with the mount']: `${item.weight} kg`,
  };
  $('facts').innerHTML = Object.entries(facts).map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');

  const near = similar(item, 6).map(other => [other, card(other)]);
  $('near').append(...near.map(([, li], i) => { li.style.setProperty('--i', i); return li; }));

  const render = () => {
    const key = readTarget();
    document.querySelector(`#targets [value=${key}]`).checked = true;
    focusOn($('eyepiece'), key);
    $('note').textContent = TARGETS[key].note;
    for (const [other, li] of near) updateCard(li, other, key);
    $('compare').href = `compare.html?i=${writeIds([item, ...similar(item, 2)])}${key === 'saturn' ? '' : `&see=${key}`}`;
    $('back').href = key === 'saturn' ? './' : `./?see=${key}`;
    showTarget(key);
  };
  const choose = key => {
    history.pushState(null, '', `?i=${idOf(item)}${key === 'saturn' ? '' : `&see=${key}`}`);
    render();
  };
  $('targets').addEventListener('change', e => choose(e.target.value));
  document.addEventListener('target', e => choose(e.detail)); // from the rail
  addEventListener('popstate', render);

  basketButton($('add'), item);
  const showAdded = () => { $('added').hidden = !basket().includes(item); };
  document.addEventListener('basket', showAdded);
  showAdded();
  render();
}
