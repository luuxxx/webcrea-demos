// Site directory, built here once for every page. The browser's popover does the button, Escape and the
// click outside; this file adds the two-finger swipe, the current page and section, and the focus.
import { INSTRUMENTS } from './instruments.js';
import { byId, idOf } from './catalogue.js';
import { basket } from './basket.js';

const page = document.body.dataset.page;
const here = byId(new URLSearchParams(location.search).get('i'));
const PLANETS = [['moon', 'The Moon', 'moon'], ['saturn', 'Saturn', 'saturn'], ['jupiter', 'Jupiter', 'jupiter'], ['andromeda', 'Andromeda', 'andromeda-photo']];

const HOME = page === 'home' ? '' : './';
const list = links => `<ul>${links.map(html => `<li>${html}</li>`).join('')}</ul>`;
const sections = (name, file, items) => list(items.map(([id, text, more = '']) => `<a href="${page === name ? '' : file}#${id}">${text}</a>${more}`));
const pageLink = (name, file, text) => `<a class="page" href="${file}"${page === name ? ' aria-current="page"' : ''}>${text}</a>`;

document.querySelector('header').insertAdjacentHTML('afterend', `
<nav class="rail" aria-label="Change what you see">${PLANETS.map(([key, name, file]) =>
  `<a href="${HOME}?see=${key}" data-see="${key}" title="${name}"><img src="img/${file}.webp" alt="${name}" width="34" height="34"></a>`).join('')}</nav>
<nav class="directory" id="directory" popover aria-label="Site directory">
  <button type="button" class="closer" popovertarget="directory" popovertargetaction="hide" aria-label="Close the site directory"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
  ${list([
    pageLink('home', './', 'Home') + sections('home', './', [
      ['question', 'What to see tonight', list(PLANETS.map(([key, name, file]) => `<a href="${HOME}?see=${key}"><img src="img/${file}.webp" alt="" width="28" height="28">${name}</a>`))],
      ['results-title', 'Used instruments', list([
        `<a href="${HOME}?type=telescopes">Telescopes</a>`, `<a href="${HOME}?type=binoculars">Binoculars</a>`,
        `<details><summary>All ${INSTRUMENTS.length} by name</summary>${list(INSTRUMENTS.toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map(item =>
          `<a href="product.html?i=${idOf(item)}"${page === 'product' && item === here ? ' aria-current="page"' : ''}>${item.name}</a>`))}</details>`])],
      ['first', 'Your first instrument'], ['condition', 'Condition grades'], ['views', 'How the views are calculated'],
      ['questions', 'Common questions'], ['credits', 'Photo credits']]),
    ...(page === 'product' && here ? [`<a class="page" href="#name" aria-current="page">${here.name}</a>` + sections('product', '', [
      ['view-title', 'Simulated views'], ['details', 'Condition'], ['size', 'Size'], ['near-title', 'Similar instruments']])] : []),
    pageLink('compare', 'compare.html', 'Compare') + sections('compare', 'compare.html', [['title', 'What to look at'], ['side', 'Side by side']]),
    pageLink('basket', 'basket.html', 'Basket'),
    pageLink('sell', 'sell.html', 'Sell yours') + sections('sell', 'sell.html', [['steps', 'How it would work'], ['prepare', 'What to prepare'], ['worth', 'What sets the price']]),
  ])}
</nav>`);

// Pages with an eyepiece change their target from the rail; the others send the visitor to the catalogue.
const rail = document.querySelector('.rail');
export function showTarget(key) {
  for (const a of rail.children) {
    const params = new URLSearchParams(location.search);
    params.set('see', a.dataset.see);
    a.href = `?${params}`;
    a.dataset.see === key ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}
rail.addEventListener('click', e => {
  const a = e.target.closest('a[href^="?"]');
  if (!a || page === 'home' || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  document.dispatchEvent(new CustomEvent('target', { detail: a.dataset.see }));
});

function showBasketCount() {
  document.querySelector('.basket').textContent = `Basket (${basket().length})`;
}
showBasketCount();
document.addEventListener('basket', showBasketCount);

const panel = document.getElementById('directory');
const opener = document.querySelector('.opener');
const isOpen = () => panel.matches(':popover-open');

function swipe(direction) {
  if (direction === 'right' && !isOpen()) panel.showPopover({ source: opener });
  if (direction === 'left' && isOpen()) panel.hidePopover();
}

// Areas that scroll sideways, and sliders, keep their own gesture.
const scrollsSideways = el => {
  for (; el && el !== document.documentElement; el = el.parentElement) {
    if (el.matches('input[type=range]')) return true;
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
};

// Touch screen. Listeners are passive, so pinch zoom and scrolling are never blocked.
let start = null, last = null;
const read = ([a, b]) => ({
  a: a.clientX, b: b.clientX, y: (a.clientY + b.clientY) / 2,
  spread: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
});
addEventListener('touchstart', e => {
  const usable = e.touches.length === 2 && visualViewport.scale < 1.05 && !scrollsSideways(e.target);
  start = last = usable ? read(e.touches) : null;
}, { passive: true });
addEventListener('touchmove', e => { if (start && e.touches.length === 2) last = read(e.touches); }, { passive: true });
addEventListener('touchcancel', () => { start = null; });
addEventListener('touchend', e => {
  if (!start || e.touches.length) return; // wait for the last finger, or its release would close the panel
  const a = last.a - start.a, b = last.b - start.b, y = Math.abs(last.y - start.y);
  const together = Math.sign(a) === Math.sign(b) && Math.min(Math.abs(a), Math.abs(b)) > 50;
  const pinched = Math.abs(last.spread - start.spread) > 40;
  if (together && !pinched && y < Math.abs(a + b) / 4) swipe(a > 0 ? 'right' : 'left');
  start = null;
});

// Trackpad: a two-finger swipe arrives as sideways wheel events, followed by momentum.
let travelled = 0, done = false, quiet;
addEventListener('wheel', e => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || scrollsSideways(e.target)) return;
  e.preventDefault(); // otherwise some browsers go back one page
  clearTimeout(quiet);
  quiet = setTimeout(() => { travelled = 0; done = false; }, 200);
  travelled += e.deltaX;
  if (done || Math.abs(travelled) < 80) return;
  done = true;
  swipe(travelled < 0 ? 'right' : 'left');
}, { passive: false });

// Current section: the last one whose top has passed the upper third of the screen.
const links = [...panel.querySelectorAll('a[href^="#"]:not(.page)')];
function markSection() {
  if (!isOpen() || !links.length) return;
  const passed = links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top < innerHeight / 3);
  const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? links.at(-1) : passed.at(-1) ?? links[0];
  for (const a of links) a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}
addEventListener('scroll', markSection, { passive: true });

panel.addEventListener('toggle', () => {
  markSection();
  if (!isOpen() && [document.body, document.querySelector('main')].includes(document.activeElement)) opener.focus({ preventScroll: true });
});
panel.addEventListener('click', e => { if (e.target.closest('a')) panel.hidePopover(); });
