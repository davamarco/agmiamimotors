/* ================================================================
   AG MOTORS MIAMI - nav.js
   Glass pill navigation: a soft highlight glides between links on
   hover, and rests on the current page / section.
   ================================================================ */
(function () {
  'use strict';

  const nav = document.querySelector('.header__nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll('.nav-link')];
  if (!links.length) return;

  const indicator = document.createElement('span');
  indicator.className = 'nav-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  nav.prepend(indicator);

  let active = null;    // link the highlight rests on
  let hovered = null;
  let placed = false;   // first placement shouldn't animate

  function move(link) {
    if (!link) { indicator.classList.remove('is-visible'); return; }
    indicator.style.width = link.offsetWidth + 'px';
    indicator.style.transform = 'translate3d(' + link.offsetLeft + 'px,0,0)';
    if (!placed) {
      indicator.style.transition = 'none';
      indicator.getBoundingClientRect();
      indicator.style.transition = '';
      placed = true;
    }
    indicator.classList.add('is-visible');
  }

  function rest() { move(hovered || active); }

  function setActive(link) {
    if (active === link) return;
    active = link;
    links.forEach(l => {
      l.classList.toggle('is-active', l === link);
      if (l === link) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
    });
    rest();
  }

  links.forEach(link => {
    link.addEventListener('mouseenter', () => { hovered = link; rest(); });
    link.addEventListener('focus', () => { hovered = link; rest(); });
    link.addEventListener('blur', () => { hovered = null; rest(); });
  });
  nav.addEventListener('mouseleave', () => { hovered = null; rest(); });
  window.addEventListener('resize', rest);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placed = false; rest(); });

  /* Mobile burger menu */
  const header = document.getElementById('header');
  const toggle = document.querySelector('.nav-toggle');
  if (header && toggle) {
    const setOpen = open => {
      header.classList.toggle('is-menu-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
    };
    toggle.addEventListener('click', e => { e.stopPropagation(); setOpen(!header.classList.contains('is-menu-open')); });
    nav.addEventListener('click', e => { if (e.target.closest('.nav-link')) setOpen(false); });
    document.addEventListener('click', e => { if (!header.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 768) setOpen(false); });
  }

  const byKey = key => links.find(l => l.dataset.nav === key) || null;
  const path = location.pathname;

  /* Sub-pages: fixed active link */
  if (/\/cars\//.test(path)) { setActive(byKey('fleet')); return; }
  if (/\/chauffeur(\.html)?\/?$/.test(path)) { setActive(byKey('chauffeur')); return; }
  if (/\/about\/?$/.test(path)) { setActive(byKey('about')); return; }
  if (!document.getElementById('fleet')) { return; }   // e.g. privacy policy: nothing highlighted

  /* Home page: scroll-spy */
  const sections = [
    { key: 'home',  el: document.getElementById('hero') },
    { key: 'fleet', el: document.getElementById('fleet') },
    { key: 'reviews', el: document.getElementById('reviews') },
    { key: 'faq',   el: document.getElementById('faq') },
  ].filter(s => s.el && byKey(s.key));

  let lockUntil = 0;
  links.forEach(link => link.addEventListener('click', () => {
    setActive(link);
    lockUntil = performance.now() + 400;    // let the jump settle before the spy takes over
  }));

  function spy() {
    if (performance.now() < lockUntil) return;
    const line = window.innerHeight * 0.4;
    let cur = sections[0];
    sections.forEach(s => { if (s.el.getBoundingClientRect().top <= line) cur = s; });
    setActive(byKey(cur.key));
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; spy(); });
  }, { passive: true });
  spy();
})();

/* ================================================================
   Shared on every page: header scroll state, mobile action bar and
   click tracking for the phone / Book Now buttons.
   ================================================================ */
(function () {
  'use strict';

  /* Analytics: names start with booking_ so the site's GTM tag (rental_*,
     booking_*, chauffeur_*) forwards them to GA4. Keys are reset on every
     push so values from an earlier event never leak into this one. */
  const KEYS = ['form_type', 'car_name', 'daily_rate', 'rental_days', 'rental_start', 'rental_end',
    'discount_pct', 'value', 'currency', 'form_location', 'form_action', 'error_type', 'error_fields', 'reason', 'lead_source'];
  function track(event, params) {
    try {
      const payload = { event };
      KEYS.forEach(k => { payload[k] = undefined; });
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign(payload, params));
    } catch (err) { /* analytics must never break the page */ }
  }
  const hero = document.querySelector('.car-hero[data-car-name]');
  const pageCar = hero ? hero.dataset.carName : undefined;
  const WA_ICON = 'M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z';

  /* Header: dark translucent bar with blur once the page is scrolled */
  const header = document.getElementById('header');
  if (header) {
    let ticking = false;
    const update = () => { ticking = false; header.classList.toggle('is-scrolled', window.scrollY > 40); };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* Mobile action bar (CSS shows it below 769px only).
     Car pages and the exotic landing page (ad traffic): [WhatsApp] [Call] [Check dates].
     Elsewhere: [Book Now] [Call]. */
  const onHome = !!document.getElementById('fleet');
  const landing = document.body.dataset.mbar === 'landing';
  const withWhatsApp = !!hero || landing;
  const bar = document.createElement('div');
  bar.className = 'mbar' + (withWhatsApp ? ' mbar--3' : '');
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Quick actions');
  bar.innerHTML =
    (withWhatsApp
      ? '<button type="button" class="mbar__btn mbar__btn--wa" data-whatsapp-location="sticky_bar" aria-label="Message AG Motors Miami on WhatsApp">' +
        '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="' + WA_ICON + '"/></svg><span>WhatsApp</span></button>'
      : '') +
    '<a class="mbar__btn mbar__btn--call" href="tel:+19543108470" data-phone-location="sticky_bar" aria-label="Call AG Motors Miami">' +
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25c1.1.37 2.3.57 3.6.57a1 1 0 011 1V20a1 1 0 01-1 1C10.6 21 3 13.4 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.5.57 3.6a1 1 0 01-.25 1z"/></svg><span>Call</span></a>' +
    '<a class="mbar__btn mbar__btn--book" data-cta-location="sticky_bar"></a>';
  const book = bar.querySelector('.mbar__btn--book');
  book.textContent = withWhatsApp ? 'Check dates' : 'Book Now';
  book.href = hero ? '#car-hero' : landing ? '#cars' : onHome ? '#fleet' : 'https://agmotorsmiami.com/#fleet';
  if (pageCar) book.dataset.carName = pageCar;
  book.addEventListener('click', e => {
    // On a car page: open this car's booking (or bring its calendar up)
    if (hero && typeof window.AGOpenBooking === 'function') { e.preventDefault(); window.AGOpenBooking('sticky_bar'); }
  });
  document.body.appendChild(bar);
  document.body.classList.add('has-mbar');

  /* WhatsApp buttons (sticky bar, landing hero): a <button>, not a wa.me link, so
     GTM counts one booking_whatsapp_click per tap and no extra outbound-link click. */
  document.addEventListener('click', e => {
    const wa = e.target.closest('[data-whatsapp-location]');
    if (!wa) return;
    const car = wa.dataset.carName || pageCar;
    // data-wa-text: the button's own message, {car} = this page's car
    const text = wa.dataset.waText && car ? wa.dataset.waText.replace('{car}', car)
               : car ? `Hi AG Motors! I'm interested in the ${car}.`
                     : "Hi AG Motors! I'm interested in renting an exotic car in Miami.";
    track('booking_whatsapp_click', { car_name: car, form_location: wa.dataset.whatsappLocation });
    window.open('https://wa.me/19543108470?text=' + encodeURIComponent(text), '_blank', 'noopener');
  });

  /* Click tracking (capture phase: runs even if the link navigates away) */
  document.addEventListener('click', e => {
    const tel = e.target.closest('a[href^="tel:"]');
    if (tel) {
      const sec = tel.closest('section, header, footer');
      track('booking_phone_click', {
        car_name: pageCar,
        form_location: tel.dataset.phoneLocation || (sec ? (sec.id || sec.className.split(' ')[0]) : 'page'),
      });
      return;
    }
    const cta = e.target.closest('[data-cta-location]');
    if (cta) track('booking_cta_click', { car_name: cta.dataset.carName || pageCar, form_location: cta.dataset.ctaLocation });
  }, true);
})();
