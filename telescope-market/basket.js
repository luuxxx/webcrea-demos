// The demo basket: a list of instrument ids kept in this browser. Every instrument is unique, so no quantities.
import { byId, idOf } from './catalogue.js';

const KEY = 'telescope-market-basket';
let memory = '[]'; // used when the browser refuses storage: the basket then lasts until the page closes

// Every page part that shows the basket listens to this one event.
const announce = () => globalThis.document?.dispatchEvent(new Event('basket'));
if (globalThis.window) {
  addEventListener('storage', announce); // changed in another tab
  addEventListener('pageshow', announce); // back button
}

export const toggle = item => {
  const items = basket();
  setBasket(items.includes(item) ? items.filter(i => i !== item) : [...items, item]);
};

export function basket() {
  let ids;
  try { ids = JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { ids = JSON.parse(memory); }
  return Array.isArray(ids) ? [...new Set(ids)].map(byId).filter(Boolean) : [];
}

export function setBasket(items) {
  memory = JSON.stringify(items.map(idOf));
  try { localStorage.setItem(KEY, memory); } catch { /* kept in memory */ }
  announce();
}

export const total = items => items.reduce((sum, item) => sum + item.price, 0);
