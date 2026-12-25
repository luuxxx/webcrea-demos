// The site directory on the left. The <dialog> element handles focus, Escape and the inert page behind it.
{
  const menu = document.getElementById('menu');
  const button = document.querySelector('.rail button');

  // Marks the section being read: the last one whose top has passed the upper part of the screen.
  const mark = () => {
    const links = [...menu.querySelectorAll('[data-here] a[href*="#"]')];
    let current = links[0];
    for (const link of links) {
      const section = document.getElementById(link.hash.slice(1));
      if (section.getBoundingClientRect().top < innerHeight * 0.4) current = link;
    }
    for (const link of links) link === current ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current');
  };
  const open = () => {
    if (menu.open) return;
    mark();
    menu.showModal();
    button.setAttribute('aria-expanded', 'true');
  };
  button.addEventListener('click', open);
  menu.addEventListener('close', () => button.setAttribute('aria-expanded', 'false'));
  menu.addEventListener('click', e => {
    // A click on the dialog itself, and not on its content, is a click outside the panel.
    if (e.target === menu || e.target.closest('a, .close')) menu.close();
  });
  addEventListener('scroll', () => { if (menu.open) mark(); }, { passive: true });

  const swipe = right => (right ? open() : menu.close());
  const scrollsSideways = el => {
    for (; el instanceof Element && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    }
    return false;
  };

  // Touch screen: two fingers moving sideways together. Pinching and vertical scrolling stay with the browser.
  let start = null;
  const read = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, gap: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
  addEventListener('touchstart', e => {
    const zoomed = visualViewport && visualViewport.scale > 1.05;
    start = e.touches.length === 2 && !zoomed && !scrollsSideways(e.target) ? read(e.touches) : null;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!start || e.touches.length !== 2) return;
    const now = read(e.touches), dx = now.x - start.x;
    if (Math.abs(dx) < Math.abs(now.y - start.y) * 1.5 || Math.abs(dx) < Math.abs(now.gap - start.gap) * 1.5) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dx) > 60) { start = null; swipe(dx > 0); }
  }, { passive: false });
  addEventListener('touchend', () => { start = null; });

  // Trackpad: browsers report the same gesture as sideways wheel events. style.css blocks the "go back" swipe.
  let total = 0, last = 0, done = false;
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5 || scrollsSideways(e.target)) return;
    if (e.timeStamp - last > 250) { total = 0; done = false; }  // a new gesture
    last = e.timeStamp;
    total += e.deltaX;
    if (!done && Math.abs(total) > 80) { done = true; swipe(total < 0); }
  }, { passive: true });
}
