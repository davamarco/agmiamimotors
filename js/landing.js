/* ================================================================
   AG MOTORS MIAMI - landing.js (exotic-car-rental-miami.html)
   FAQ accordion only. The page loads no animation libraries; WhatsApp,
   Call and Book Now clicks are tracked by nav.js.
   ================================================================ */
(function () {
  'use strict';
  const items = document.querySelectorAll('.faq-item');
  items.forEach(item => {
    const btn = item.querySelector('.faq-item__q');
    btn.addEventListener('click', () => {
      const wasOpen = item.classList.contains('is-open');
      items.forEach(i => {
        i.classList.remove('is-open');
        i.querySelector('.faq-item__q').setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });
})();
