import { TARGETS } from './views.js';
import { INSTRUMENTS } from './instruments.js';
import { matches, readIds, rescues, sort, writeIds } from './catalogue.js';
import { $, card, updateCard } from './parts.js';
import './sidebar.js';

const form = $('picker'), list = $('instruments'), field = form.elements;
const FILTERS = ['q', 'budget', 'type', 'condition', 'level'];
const DEFAULTS = { see: 'saturn', q: '', budget: field.budget.max, type: '', condition: '', level: '', sort: '' };
const DROP = { q: 'Clear the search', budget: 'Remove the budget limit', type: 'Show every type', condition: 'Accept any condition', level: 'Include every level' };

let picked = []; // instruments ticked for comparison, three at most

const cards = new Map(INSTRUMENTS.map((item, i) => {
  const li = card(item);
  li.classList.toggle('on-screen', i < 12); // for the first focusing, before the watcher answers
  li.querySelector('.text').insertAdjacentHTML('beforeend', `<label class="pick"><input type="checkbox" aria-label="Compare ${item.name}">Compare</label>`);
  li.querySelector('input').addEventListener('change', e => {
    picked = e.target.checked ? [...picked, item] : picked.filter(p => p !== item);
    save();
    render();
  });
  return [item, li];
}));

// The address holds only what differs from the defaults. The form is the state, the address its saved copy.
const query = (keep = Object.keys(DEFAULTS)) => {
  const params = new URLSearchParams();
  for (const name of keep) {
    const value = field[name].value.trim();
    if (value !== DEFAULTS[name]) params.set(name, value);
  }
  if (keep !== FILTERS && picked.length) params.set('compare', writeIds(picked));
  return params;
};

function readAddress() {
  const params = new URLSearchParams(location.search);
  for (const name in DEFAULTS) {
    field[name].value = params.get(name) ?? DEFAULTS[name];
    if (!field[name].value) field[name].value = DEFAULTS[name]; // unknown value in the address
  }
  picked = readIds(params.get('compare')).slice(0, 3);
  if (!(Number(params.get('budget')) > 0)) field.budget.value = DEFAULTS.budget; // a range turns nonsense into its midpoint
}

function render() {
  const key = field.see.value, target = TARGETS[key];
  const filters = Object.fromEntries(query(FILTERS));
  const active = Object.keys(filters).length;

  const order = sort(INSTRUMENTS, field.sort.value, target).map(item => cards.get(item));
  // Moving cards replays their focusing, so only move them when the order really changes.
  if (order.some((li, i) => li !== list.children[i])) list.replaceChildren(...order);

  for (const [item, li] of cards) {
    li.hidden = !matches(item, filters);
    updateCard(li, item, key);
    const box = li.querySelector('.pick input');
    box.checked = picked.includes(item);
    box.disabled = picked.length === 3 && !box.checked;
  }
  const found = order.filter(li => !li.hidden), shown = found.length;
  found.forEach((li, i) => li.style.setProperty('--i', i % 6));

  $('results-title').textContent = shown ? `${target.name} through ${shown} used instrument${shown === 1 ? '' : 's'}` : 'No instrument matches these filters';
  $('note').textContent = target.note;
  $('budget-text').textContent = 'budget' in filters ? `up to €${filters.budget}` : 'any';
  field.budget.setAttribute('aria-valuetext', $('budget-text').textContent);
  $('toggle').textContent = active ? `Filter and sort (${active} on)` : 'Filter and sort';
  $('clear').hidden = !active;
  $('empty').hidden = shown > 0;
  if (!shown) $('rescues').innerHTML = rescues(INSTRUMENTS, filters).map(r =>
    `<button type="button" data-drop="${r.name}">${DROP[r.name]} <span>(${r.count} instrument${r.count === 1 ? '' : 's'})</span></button>`).join('')
    || '<button type="button" data-drop="all">Clear all filters</button>';

  $('tray').hidden = !picked.length;
  $('tray-text').textContent = picked.map(item => item.name).join(', ') + (picked.length === 1 ? '. Tick one or two more to compare.' : '');
  $('tray-go').hidden = picked.length < 2;
  $('tray-go').href = `compare.html?i=${writeIds(picked)}${key === 'saturn' ? '' : `&see=${key}`}`;

  for (const a of document.querySelectorAll('.chips a')) {
    const wanted = new URLSearchParams(a.search);
    if (!wanted.get('type')) wanted.delete('type'); // "All articles"
    wanted.toString() === query(FILTERS).toString() ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
  for (const a of document.querySelectorAll('nav:not(.chips) a[href^="?"]')) {
    const [[name, value]] = new URLSearchParams(a.search);
    field[name].value === value ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}

function save() {
  const search = query().toString();
  if (search !== location.search.slice(1)) history.pushState(null, '', search ? `?${search}` : location.pathname);
}

function drop(names) {
  for (const name of names) field[name].value = DEFAULTS[name];
  save();
  render();
  $('results-title').focus(); // the button that was pressed is gone
}

document.addEventListener('input', e => e.target.form === form && render());
document.addEventListener('change', e => e.target.form === form && save());
form.addEventListener('submit', e => {
  e.preventDefault();
  save();
  $('results-title').focus({ preventScroll: true }); // also closes the phone keyboard
  $('results-title').scrollIntoView();
});
// Links such as ?see=moon or ?type=binoculars change the catalogue without reloading the page.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="?"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const params = new URLSearchParams(a.search);
  if (!params.has('see')) for (const name of FILTERS) field[name].value = DEFAULTS[name];
  for (const [name, value] of params) field[name].value = value;
  save();
  render();
  if (a.closest('.rail, .chips')) return; // these change the list without leaving the place
  const title = $(params.has('see') ? 'question' : 'results-title');
  title.focus({ preventScroll: true });
  title.scrollIntoView();
});
$('tray-clear').addEventListener('click', () => {
  picked = [];
  save();
  render();
  $('results-title').focus({ preventScroll: true });
});
$('clear').addEventListener('click', () => drop(FILTERS));
$('rescues').addEventListener('click', e => {
  const name = e.target.closest('button')?.dataset.drop;
  if (name) drop(name === 'all' ? FILTERS : [name]);
});
$('toggle').addEventListener('click', () => {
  $('toggle').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
});
addEventListener('popstate', () => { readAddress(); render(); });
readAddress();
render();
