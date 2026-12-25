// Filtering and sorting. Filter values come straight from the form, so they are strings.
import { view } from './views.js';
import { INSTRUMENTS } from './instruments.js';

const plain = text => text.toLowerCase().replaceAll('×', 'x');

const TESTS = {
  q: (item, words) => {
    const text = plain(`${item.name} ${item.aperture} mm ${item.aperture}mm ${item.kind} ${item.kind === 'binoculars' ? '' : 'telescope'} ${item.condition} ${item.level}`);
    return plain(words).split(/\s+/).every(word => text.includes(word));
  },
  budget: (item, max) => item.price <= Number(max),
  type: (item, type) => type === 'telescopes' ? item.kind !== 'binoculars' : item.kind === type,
  condition: (item, condition) => item.condition === condition,
  level: (item, level) => item.level === level,
};

export const matches = (item, filters) =>
  Object.entries(filters).every(([name, value]) => TESTS[name](item, value));

export function sort(items, by, target) {
  if (by === 'cheap') return items.toSorted((a, b) => a.price - b.price);
  if (by === 'expensive') return items.toSorted((a, b) => b.price - a.price);
  if (by === 'view') return items.toSorted((a, b) => view(b, target).score - view(a, target).score || b.aperture - a.aperture);
  return items;
}

// For an empty result: each filter whose removal brings instruments back, most first.
export const rescues = (items, filters) =>
  Object.keys(filters).map(name => {
    const { [name]: _, ...rest } = filters;
    return { name, count: items.filter(item => matches(item, rest)).length };
  }).filter(r => r.count).sort((a, b) => b.count - a.count);

// Addresses: "Dusk 10×50" is dusk-10x50, and a list of instruments is joined with dots.
export const idOf = item => plain(item.name).replaceAll(' ', '-');
export const byId = id => INSTRUMENTS.find(item => idOf(item) === id);
export const readIds = text => [...new Set((text ?? '').split('.'))].map(byId).filter(Boolean);
export const writeIds = items => items.map(idOf).join('.');

// Same kind first, then the closest in aperture and price (ratios, so 50 to 60 mm counts more than 200 to 210).
export function similar(item, count) {
  const gap = other => (other.kind === item.kind ? 0 : 10)
    + Math.abs(Math.log(other.aperture / item.aperture)) + Math.abs(Math.log(other.price / item.price)) / 2;
  return INSTRUMENTS.filter(other => other !== item).sort((a, b) => gap(a) - gap(b)).slice(0, count);
}
