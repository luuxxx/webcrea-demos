// Pieces shared by the pages: the eyepiece, the words for an instrument, its drawing and its links.
import { TARGETS, view } from './views.js';
import { idOf } from './catalogue.js';
import { basket, toggle } from './basket.js';

export const $ = id => document.getElementById(id);
export const readTarget = () => {
  const key = new URLSearchParams(location.search).get('see');
  return Object.hasOwn(TARGETS, key) ? key : 'saturn';
};
export const price = euros => `€${euros.toLocaleString('en')}`;
export const condition = item => item.condition === 'like new' ? 'like new' : `${item.condition} condition`;
export const kind = item => `${item.aperture} mm ${item.kind}`;
export const grade = item => item.condition[0].toUpperCase() + item.condition.slice(1);
export const picture = item => `<img class="item" src="img/items/${idOf(item)}.webp" alt="" width="720" height="720" loading="lazy">`;
export const summary = item => `${item.aperture} mm ${item.kind}, ${condition(item)}`;
export const productLink = (item, see) => `product.html?i=${idOf(item)}${see === 'saturn' ? '' : `&see=${see}`}`;

// Every target is already in the eyepiece; focusOn only moves the .on class, CSS does the focusing.
export const eyepiece = item => `<div class="eyepiece" aria-hidden="true"><div class="field">${
  Object.entries(TARGETS).map(([key, target]) => {
    const v = view(item, target);
    return `<img src="img/${key}.webp" alt="" data-key="${key}" style="width:${v.size.toFixed(2)}%;--blur:${v.blur.toFixed(3)}cqw;--light:${v.light.toFixed(2)};--defocus:${Math.min(7, Math.max(1.2, v.size * .15)).toFixed(2)}cqw">`;
  }).join('')}</div></div>`;
export const focusOn = (root, key) => {
  for (const img of root.querySelectorAll('.field img')) img.classList.toggle('on', img.dataset.key === key);
};

// Side view to scale: 1 unit = 1 cm, the ground is at y = 180, the person is 170 cm tall.
export function drawing(item) {
  const L = item.tube, A = item.aperture / 10, wide = A * 1.25;
  const person = '<g fill="#b9c7dc"><circle cx="34" cy="21" r="11"/><rect x="19" y="35" width="30" height="72" rx="13"/><rect x="21" y="80" width="12" height="100" rx="6"/><rect x="35" y="80" width="12" height="100" rx="6"/></g>';
  let shape;
  if (item.kind === 'binoculars') {
    shape = `<g fill="#1a2233" transform="translate(45 ${20 - A})"><rect width="${L * .55}" height="${A * .8}" y="${A * .1}" rx="1"/><rect x="${L * .5}" width="${L * .5}" height="${A}" rx="1"/></g>`;
  } else {
    const onBase = item.name.startsWith('Garden');
    const pivot = onBase ? 180 - Math.max(38, L * .46) : 92;
    const stand = onBase
      ? `<path d="M${140 - wide} 180V${pivot}h${wide * 2}V180z" fill="#7c889d"/>`
      : `<path d="M140 ${pivot}V125M140 122L112 180M140 122L168 180M140 122V178" stroke="#7c889d" stroke-width="4" stroke-linecap="round" fill="none"/>`;
    // Lens telescopes and Ridges are looked into from the back, the other mirrors from the side near the top.
    const fromBack = item.kind === 'refractor' || item.name.startsWith('Ridge');
    const eye = fromBack ? `<rect x="${-L / 2 - 9}" y="-2" width="10" height="4"/>` : `<rect x="${L / 2 - 16}" y="${-wide / 2 - 7}" width="4" height="8"/>`;
    const hood = item.kind === 'refractor' ? `<rect x="${L / 2 - 14}" y="${-wide * .65}" width="14" height="${wide * 1.3}" rx="1"/>` : '';
    shape = `${stand}<g fill="#1a2233" transform="translate(140 ${pivot}) rotate(-42)"><rect x="${-L / 2}" y="${-wide / 2}" width="${L}" height="${wide}" rx="1.5"/>${hood}${eye}</g>`;
  }
  return `<svg class="drawing" viewBox="0 0 230 190" role="img" aria-label="${item.name} drawn to scale next to a person 1.70 m tall">${person}${shape}<path d="M4 180.5H226" stroke="#7c889d"/></svg>`;
}

// Cards only animate while on screen: blurring many eyepieces at once drops frames.
export const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) target.classList.toggle('on-screen', isIntersecting);
});
export const shot = item => `<div class="shot">${picture(item)}${eyepiece(item)}</div>`;
export function basketButton(button, item) {
  const show = () => {
    const inside = basket().includes(item);
    button.innerHTML = `${inside ? 'In your basket' : 'Add to basket'}<span class="hidden">: ${item.name}</span>`;
    button.setAttribute('aria-pressed', inside);
  };
  button.addEventListener('click', () => toggle(item));
  document.addEventListener('basket', show);
  show();
}
export function card(item) {
  const li = document.createElement('li');
  li.className = 'card';
  li.innerHTML = `${shot(item)}
    <div class="text">
      <p class="price">${price(item.price)}</p>
      <h3><a>${item.name}</a></h3>
      <p class="specs">${kind(item)}</p>
      <p class="about">${item.about}</p>
      <p class="sees"></p>
      <button type="button" class="button"></button>
    </div>`;
  li.querySelector('.shot').insertAdjacentHTML('beforeend', `<span class="tag">${grade(item)}</span>`);
  basketButton(li.querySelector('.button'), item);
  watcher.observe(li);
  return li;
}
export function updateCard(li, item, key) {
  const target = TARGETS[key];
  focusOn(li, key);
  li.querySelector('.sees').innerHTML = `<b>${target.name}:</b> ${target.sees(view(item, target)).replace(/^./, first => first.toLowerCase())}`;
  li.querySelector('h3 a').href = productLink(item, key);
}
