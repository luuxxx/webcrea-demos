import { TARGETS, view } from './views.js';
import { INSTRUMENTS } from './instruments.js';
import { byId, idOf, readIds, writeIds } from './catalogue.js';
import { $, focusOn, grade, price, productLink, readTarget, shot } from './parts.js';
import { showTarget } from './sidebar.js';

const START = ['first-light-70', 'field-130', 'garden-200'].map(byId);
const options = INSTRUMENTS.toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
const slots = [...document.querySelectorAll('.slot')];

const ROWS = {
  'What you see': (item, key) => TARGETS[key].sees(view(item, TARGETS[key])),
  Price: item => price(item.price),
  Type: item => item.kind[0].toUpperCase() + item.kind.slice(1),
  'Lens or mirror width': item => `${item.aperture} mm`,
  'Magnification used': (item, key) => `${Math.round(view(item, TARGETS[key]).power)}×`,
  Condition: grade,
  Level: item => item.level[0].toUpperCase() + item.level.slice(1),
  Length: item => `${item.tube} cm`,
  Weight: item => `${item.weight} kg`,
};

function chosen() {
  const items = readIds(new URLSearchParams(location.search).get('i')).slice(0, 3);
  // Comparing needs two: complete a short list with the starting ones.
  for (const item of items.length ? START : []) if (items.length < 2 && !items.includes(item)) items.push(item);
  return items.length ? items : START;
}

function render() {
  const items = chosen(), key = readTarget();
  document.querySelector(`#picker [value=${key}]`).checked = true;
  slots.forEach((slot, i) => {
    const item = items[i], select = slot.querySelector('select'), box = slot.querySelector('.box');
    select.innerHTML = (i === 2 ? '<option value="">None</option>' : '')
      + options.filter(o => o === item || !items.includes(o)).map(o => `<option value="${idOf(o)}">${o.name}</option>`).join('');
    select.value = item ? idOf(item) : '';
    // Keep the eyepiece when the instrument stays, so only the target refocuses.
    if (box.dataset.id !== select.value) {
      box.dataset.id = select.value;
      box.innerHTML = item ? shot(item) : '';
    }
    box.hidden = !item;
    focusOn(box, key);
  });
  $('table').style.setProperty('--n', items.length);
  $('table').innerHTML = `<caption class="hidden">Instruments compared on ${TARGETS[key].name.replace('The', 'the')}</caption>
    <thead><tr><td></td>${items.map(item => `<th scope="col"><a href="${productLink(item, key)}">${item.name}</a></th>`).join('')}</tr></thead>
    <tbody>${Object.entries(ROWS).map(([name, value]) =>
      `<tr><th scope="row">${name}</th>${items.map(item => `<td>${value(item, key)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('side').textContent = `${TARGETS[key].name}, side by side`;
  $('note').textContent = TARGETS[key].note;
  showTarget(key);
}

function go(items, key) {
  history.pushState(null, '', `?i=${writeIds(items)}${key === 'saturn' ? '' : `&see=${key}`}`);
  render();
}
$('picker').addEventListener('change', e => go(chosen(), e.target.value));
$('picker').addEventListener('submit', e => e.preventDefault());
document.addEventListener('target', e => go(chosen(), e.detail)); // from the rail
$('slots').addEventListener('change', () => go(slots.map(s => byId(s.querySelector('select').value)).filter(Boolean), readTarget()));
addEventListener('popstate', render);
render();
