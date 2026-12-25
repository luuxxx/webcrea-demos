import { basket, setBasket, total } from './basket.js';
import { idOf } from './catalogue.js';
import { $, picture, price, productLink, summary } from './parts.js';
import './sidebar.js';

function render() {
  const items = basket();
  $('full').hidden = !items.length;
  $('empty').hidden = items.length > 0;
  $('items').innerHTML = items.map(item => `<li>
      ${picture(item)}
      <div><h2><a href="${productLink(item, 'saturn')}">${item.name}</a></h2><p>${summary(item)}</p></div>
      <p class="price">${price(item.price)}</p>
      <button type="button" class="plain" data-id="${idOf(item)}" aria-label="Remove ${item.name}">Remove</button>
    </li>`).join('');
  $('count').textContent = `Total for ${items.length} instrument${items.length === 1 ? '' : 's'}`;
  $('total').textContent = price(total(items));
}

$('items').addEventListener('click', e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (!id) return;
  const removed = basket().find(item => idOf(item) === id);
  setBasket(basket().filter(item => item !== removed));
  $('status').textContent = `${removed.name} removed.`;
  $('title').focus(); // the button that was pressed is gone
});
document.addEventListener('basket', render);
render();
