/* ================================================================
   AG MOTORS MIAMI - car-booking.js
   Hero date-range calendar + multi-day discount calculator,
   plus the shared reservation modal (Web3Forms + WhatsApp).
   ================================================================ */

'use strict';

(function () {
  const heroSection = document.querySelector('.car-hero[data-car-rate]');
  if (!heroSection) return;

  const CAR_NAME    = heroSection.dataset.carName;
  const DAILY_RATE  = parseFloat(heroSection.dataset.carRate);

  const monthEl      = heroSection.querySelector('[data-cal-month]');
  const daysEl        = heroSection.querySelector('[data-cal-days]');
  const prevBtn       = heroSection.querySelector('[data-cal-prev]');
  const nextBtn       = heroSection.querySelector('[data-cal-next]');
  const discountEls   = heroSection.querySelectorAll('[data-discount-days]');
  const summaryEl     = heroSection.querySelector('[data-cal-summary]');
  const rangeEl       = heroSection.querySelector('[data-cal-range]');
  const originalEl    = heroSection.querySelector('[data-cal-original]');
  const totalEl       = heroSection.querySelector('[data-cal-total]');
  const savingsEl     = heroSection.querySelector('[data-cal-savings]');
  const bookBtn       = heroSection.querySelector('[data-cal-book]');
  const clearBtn      = heroSection.querySelector('[data-cal-clear]');

  const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  // "Today" is Miami's date (the cars are in Miami), not the visitor's -
  // a tourist abroad past their midnight can still book for today.
  function miamiToday() {
    try {
      const p = {};
      new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' })
        .formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
      const d = new Date(+p.year, +p.month - 1, +p.day);
      if (!isNaN(d)) return d;
    } catch (err) { /* very old browser: fall back to local date */ }
    const d = new Date(); d.setHours(0, 0, 0, 0); return d;
  }
  const today = miamiToday();

  let viewYear   = today.getFullYear();
  let viewMonth  = today.getMonth();
  let rangeStart = null;
  let rangeEnd   = null;

  // Every time the selected rental period changes (any calendar day click that
  // completes/replaces a date range) this increments, so the resulting booking
  // state gets a fresh id. That id - not "the form" - is what submit-state
  // tracking below keys off, so a new date range is always a genuinely new
  // request even if the visitor picks the exact same dates again later.
  let bookingCounter = 0;

  function fmtMoney(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function fmtShort(d) { return MONTH_NAMES[d.getMonth()].slice(0, 3) + ' ' + d.getDate(); }
  function sameDay(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ── Analytics (GTM dataLayer -> GA4) ────────────────────────────
     Only booking facts go out (car, days, estimated total, where the form
     was opened). Never names, phones, emails or typed text.
     Every key below is sent on every event (unused ones as undefined):
     GTM keeps old dataLayer values around, so a value from an earlier
     event must never leak into a later one. ─────────────────────── */
  const EVENT_KEYS = ['form_type', 'car_name', 'daily_rate', 'rental_days', 'rental_start', 'rental_end',
    'discount_pct', 'value', 'currency', 'form_location', 'form_action', 'error_type', 'error_fields', 'reason', 'lead_source'];

  function track(event, params) {
    try {
      const payload = { event };
      EVENT_KEYS.forEach(k => { payload[k] = undefined; });
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign(payload, params));
    } catch (err) { /* never let analytics affect the page */ }
  }

  function bookingParams(state, extra) {
    if (!state) return Object.assign({ form_type: 'car_rental', car_name: CAR_NAME, daily_rate: DAILY_RATE }, extra);
    return Object.assign({
      form_type: 'car_rental',
      car_name: state.carName,
      daily_rate: DAILY_RATE,
      rental_days: state.days,
      rental_start: isoDate(state.rangeStart),
      rental_end: isoDate(state.rangeEnd),
      discount_pct: state.discountPct,
      value: state.total,
      currency: 'USD',
      form_location: state.formLocation,
    }, extra);
  }

  /* Pricing tiers. Default: 10/15/20% off for 3/5/7+ days.
     A car can instead set exact per-day prices on the hero, e.g.
     data-rate-tiers="1:349,2:299,4:274,7:249" (the step's price applies to
     EVERY day of the rental). Either way tierFor() is the single source for
     the per-day price, so tiles, popup, summary and booking always agree. */
  const RATE_TIERS = (heroSection.dataset.rateTiers || '')
    .split(',').map(x => x.split(':').map(Number))
    .filter(t => t.length === 2 && t[0] > 0 && t[1] > 0)
    .sort((a, b) => b[0] - a[0]);                      // longest first

  function tierFor(days) {
    if (RATE_TIERS.length) {
      const t = RATE_TIERS.find(([min]) => days >= min) || RATE_TIERS[RATE_TIERS.length - 1];
      const perDay = t[1];
      return { pct: 1 - perDay / DAILY_RATE, threshold: perDay < DAILY_RATE ? t[0] : 0, perDay, exact: true };
    }
    const pct = days >= 7 ? 0.20 : days >= 5 ? 0.15 : days >= 3 ? 0.10 : 0;
    const threshold = days >= 7 ? 7 : days >= 5 ? 5 : days >= 3 ? 3 : 0;
    return { pct, threshold, perDay: DAILY_RATE * (1 - pct), exact: false };
  }

  function renderCalendar() {
    monthEl.textContent = MONTH_NAMES[viewMonth] + ' ' + viewYear;
    daysEl.innerHTML = '';

    const firstDay     = new Date(viewYear, viewMonth, 1);
    const startOffset  = firstDay.getDay();
    const daysInMonth  = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (let i = 0; i < startOffset; i++) {
      const filler = document.createElement('span');
      filler.className = 'car-cal__day car-cal__day--empty';
      daysEl.appendChild(filler);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(viewYear, viewMonth, d);
      const btn  = document.createElement('button');
      btn.type = 'button';
      btn.className = 'car-cal__day';
      btn.textContent = String(d);

      if (date < today) {
        btn.disabled = true;
        btn.classList.add('car-cal__day--past');
      } else {
        btn.addEventListener('click', () => onDayClick(date));
      }

      if (rangeStart && sameDay(date, rangeStart)) btn.classList.add('is-edge');
      if (rangeEnd && sameDay(date, rangeEnd)) btn.classList.add('is-edge');
      if (rangeStart && rangeEnd && date > rangeStart && date < rangeEnd) btn.classList.add('is-in-range');

      daysEl.appendChild(btn);
    }
  }

  function onDayClick(date) {
    if (quickDays) {                       // a deal was chosen: one tap = whole range
      const n = quickDays;
      exitQuickPick();
      setRange(date, addDays(date, n));
      return;
    }
    if (!rangeStart || (rangeStart && rangeEnd)) {
      rangeStart = date; rangeEnd = null;
    } else if (sameDay(date, rangeStart)) {
      rangeStart = null; rangeEnd = null;
    } else if (date < rangeStart) {
      rangeStart = date; rangeEnd = null;
    } else {
      rangeEnd = date;
    }
    renderCalendar();
    updateSummary();
  }

  // Each step is a <button data-ladder-days> inside an <li>; state classes go on the <li>
  const ladderEls = heroSection.querySelectorAll('[data-ladder-days]');
  const stepBox = el => el.closest('li') || el;
  function markLadder(days) {
    let cur = null;
    ladderEls.forEach(el => { if (days && days >= +el.dataset.ladderDays) cur = el; });
    ladderEls.forEach(el => stepBox(el).classList.toggle('is-current', el === cur));
  }

  function updateSummary() {
    discountEls.forEach(el => el.classList.remove('is-active'));
    markLadder(0);

    if (!rangeStart || !rangeEnd) {
      summaryEl.hidden = true;
      bookBtn.disabled = true;
      clearBtn.hidden = !rangeStart;
      heroSection._bookingState = null;
      return;
    }

    const days     = Math.max(1, daysBetween(rangeStart, rangeEnd));
    const tier     = tierFor(days);
    const original = DAILY_RATE * days;
    const total    = tier.perDay * days;
    const savings  = original - total;

    rangeEl.textContent = `${fmtShort(rangeStart)} - ${fmtShort(rangeEnd)}, ${days} day${days === 1 ? '' : 's'}`;

    if (tier.pct > 0) {
      originalEl.hidden = false;
      originalEl.textContent = fmtMoney(original);
      savingsEl.hidden = false;
      savingsEl.textContent = tier.exact
        ? `${days} days × ${fmtMoney(tier.perDay)}/day. You save ${fmtMoney(savings)} vs the 1-day rate.`
        : `You save ${fmtMoney(savings)} with the ${Math.round(tier.pct * 100)}% ${tier.threshold}-day rate.`;
      const activeCard = heroSection.querySelector(`[data-discount-days="${tier.threshold}"]`);
      if (activeCard) activeCard.classList.add('is-active');
    } else {
      originalEl.hidden = true;
      savingsEl.hidden = true;
    }

    totalEl.textContent = fmtMoney(total);
    markLadder(days);

    summaryEl.hidden = false;
    bookBtn.disabled = false;
    clearBtn.hidden = false;

    heroSection._bookingState = { id: ++bookingCounter, carName: CAR_NAME, rangeStart, rangeEnd, days, total: Math.round(total), discountPct: Math.round(tier.pct * 100) };
    track('rental_dates_selected', bookingParams(heroSection._bookingState));
    // The total is rendered in the same step, right under the calendar.
    track('rental_quote_viewed', bookingParams(heroSection._bookingState));
  }

  prevBtn.addEventListener('click', () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderCalendar();
  });
  nextBtn.addEventListener('click', () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  });
  clearBtn.addEventListener('click', () => {
    rangeStart = null; rangeEnd = null;
    exitQuickPick();
    renderCalendar();
    updateSummary();
  });

  /* ── Discount tiles: tappable, they explain + pre-select the days ──
     Visitors tapped "10% OFF" etc. expecting a button and never picked
     dates. Now a tap opens a small card with the real per-day price and
     total for this car; "Pick start date" puts the calendar in quick-pick
     mode, so ONE tap on a start date selects the whole N-day range. The
     normal two-tap range selection keeps working as before, and the
     price always comes from the same tierFor() as the summary. ────── */
  const calCard  = heroSection.querySelector('.car-cal');
  const tilesRow = heroSection.querySelector('.car-cal__discounts');
  let quickDays = 0;          // >0 while waiting for a start date
  let pop = null, popFor = null;

  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function quoteFor(n) {
    const tier = tierFor(n);
    return { pct: Math.round(tier.pct * 100), perDay: tier.perDay, total: tier.perDay * n, full: DAILY_RATE * n };
  }

  // Hint above the tiles (built here so the 12 car pages need no HTML edits)
  const hint = document.createElement('p');
  hint.className = 'car-cal__deal-hint';
  hint.textContent = 'Tap a deal or pick your dates - the discount applies automatically.';
  tilesRow?.parentNode.insertBefore(hint, tilesRow);

  // Quick-pick banner shown over the calendar while waiting for a start date
  const pickBar = document.createElement('div');
  pickBar.className = 'car-cal__pickbar';
  pickBar.hidden = true;
  pickBar.innerHTML = '<span class="car-cal__pickbar-text"></span>' +
    '<button type="button" class="car-cal__pickbar-today">Start today</button>' +
    '<button type="button" class="car-cal__pickbar-x" aria-label="Cancel">&times;</button>';
  daysEl.parentNode.insertBefore(pickBar, daysEl);
  pickBar.querySelector('.car-cal__pickbar-x').addEventListener('click', () => { exitQuickPick(); renderCalendar(); });
  pickBar.querySelector('.car-cal__pickbar-today').addEventListener('click', () => {
    const n = quickDays;
    if (!n) return;
    exitQuickPick();
    setRange(today, addDays(today, n));
  });

  function enterQuickPick(n) {
    quickDays = n;
    discountEls.forEach(el => el.classList.toggle('is-armed', +el.dataset.discountDays === n));
    const q = quoteFor(n);
    pickBar.querySelector('.car-cal__pickbar-text').textContent = tierFor(n).exact
      ? `Tap your start date - we'll select ${n} day${n === 1 ? '' : 's'} at ${fmtMoney(q.perDay)}/day`
      : `Tap your start date - we'll select ${n} days at ${q.pct}% off`;
    pickBar.hidden = false;
    daysEl.classList.remove('is-picking'); void daysEl.offsetWidth; daysEl.classList.add('is-picking');
    // bring the prompt + calendar into view
    const top = pickBar.getBoundingClientRect().top;
    const bottom = daysEl.getBoundingClientRect().bottom;
    if (top < 80 || bottom > window.innerHeight - 70) {
      window.scrollTo({ top: window.scrollY + top - 96, behavior: 'smooth' });
    }
  }
  function exitQuickPick() {
    quickDays = 0;
    pickBar.hidden = true;
    daysEl.classList.remove('is-picking');
    discountEls.forEach(el => el.classList.remove('is-armed'));
    ladderEls.forEach(el => stepBox(el).classList.remove('is-armed'));
  }

  function closePop() {
    if (!pop) return;
    pop.remove(); pop = null;
    if (popFor) { popFor.setAttribute('aria-expanded', 'false'); popFor = null; }
  }

  function openPop(tile) {
    const n = +tile.dataset.discountDays;
    if (popFor === tile) { closePop(); return; }
    closePop();
    const q = quoteFor(n);
    const hasStart = !!rangeStart;
    pop = document.createElement('div');
    pop.className = 'car-cal__pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', `${q.pct}% off for ${n}+ days`);
    pop.innerHTML =
      '<button type="button" class="car-cal__pop-x" aria-label="Close">&times;</button>' +
      '<p class="car-cal__pop-title"></p>' +
      '<p class="car-cal__pop-price"><strong></strong> <span class="car-cal__pop-unit">/day</span> <s></s></p>' +
      '<p class="car-cal__pop-total"></p>' +
      '<button type="button" class="car-cal__pop-cta"></button>';
    pop.querySelector('.car-cal__pop-title').textContent = `Rent ${n}+ days, save ${q.pct}%`;
    pop.querySelector('.car-cal__pop-price strong').textContent = fmtMoney(q.perDay);
    pop.querySelector('.car-cal__pop-price s').textContent = fmtMoney(DAILY_RATE);
    pop.querySelector('.car-cal__pop-total').textContent =
      `${n} days: ${fmtMoney(q.total)} instead of ${fmtMoney(q.full)}. Applied automatically when your dates cover ${n}+ days.`;
    const cta = pop.querySelector('.car-cal__pop-cta');
    cta.textContent = hasStart ? `Make it ${n} days from ${fmtShort(rangeStart)}` : 'Pick start date';
    cta.addEventListener('click', () => {
      closePop();
      if (hasStart) {
        const start = rangeStart;
        exitQuickPick();
        setRange(start, addDays(start, n));
      } else {
        enterQuickPick(n);
        renderCalendar();
      }
    });
    pop.querySelector('.car-cal__pop-x').addEventListener('click', closePop);
    tilesRow.parentNode.insertBefore(pop, tilesRow);
    // point the little arrow at the tapped tile
    const tr = tile.getBoundingClientRect(), rr = tilesRow.getBoundingClientRect();
    pop.style.setProperty('--arrow-x', Math.round(tr.left - rr.left + tr.width / 2) + 'px');
    popFor = tile;
    tile.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => pop && pop.classList.add('is-open'));
    track('rental_discount_click', bookingParams(null, { rental_days: n, discount_pct: q.pct, form_location: 'discount_tile' }));
  }

  // Scroll so the calendar is visible, and the summary / "Check Availability"
  // under it when they fit on screen. Honours prefers-reduced-motion.
  function revealCalendarResult() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reduce ? 'auto' : 'smooth';
    requestAnimationFrame(() => {
      const calTop = daysEl.getBoundingClientRect().top;
      const target = (!summaryEl.hidden && bookBtn.getBoundingClientRect().bottom < window.innerHeight - 80)
        ? null : (calTop < 80 || calTop > window.innerHeight * 0.5 ? daysEl : null);
      if (target) window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - 96, behavior });
      else if (calTop < 80) window.scrollTo({ top: window.scrollY + calTop - 96, behavior });
    });
  }

  function setRange(start, end) {
    rangeStart = start; rangeEnd = end;
    // show the month where the range starts
    viewYear = start.getFullYear(); viewMonth = start.getMonth();
    renderCalendar();
    updateSummary();
  }

  discountEls.forEach(tile => {
    tile.setAttribute('role', 'button');
    tile.setAttribute('tabindex', '0');
    tile.setAttribute('aria-haspopup', 'dialog');
    tile.setAttribute('aria-expanded', 'false');
    tile.addEventListener('click', e => { e.stopPropagation(); openPop(tile); });
    tile.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPop(tile); }
    });
  });
  /* Rate ladder (tiered cars): each step is a button. With a start date
     already chosen it resizes the range at once; otherwise the calendar
     waits for one tap on a start date (or "Start today"). data-ladder-pick
     on each step sets how many days it selects. */
  ladderEls.forEach(step => {
    const n = +(step.dataset.ladderPick || step.dataset.ladderDays);
    step.setAttribute('aria-label', `Select ${n} day${n === 1 ? '' : 's'} at ${fmtMoney(tierFor(n).perDay)} per day`);
    const go = () => {
      closePop();
      track('rental_discount_click', bookingParams(null, { rental_days: n, discount_pct: quoteFor(n).pct, form_location: 'rate_ladder' }));
      // UX: one tap pre-selects the whole N-day range - from the start date
      // already chosen, otherwise from today (Miami date) - and brings the
      // calendar + total + "Check Availability" into view.
      const start = rangeStart || today;
      exitQuickPick();
      setRange(start, addDays(start, n));
      revealCalendarResult();
    };
    step.addEventListener('click', e => { e.stopPropagation(); go(); });
  });

  document.addEventListener('click', e => { if (pop && !pop.contains(e.target)) closePop(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (pop) closePop(); else if (quickDays) { exitQuickPick(); renderCalendar(); }
  });

  renderCalendar();
  updateSummary();

  /* Home "Book Now" links open cars/<car>.html#book: bring this car's
     booking calendar into view once the layout (fonts/images) has settled. */
  function scrollToBookingCalendar() {
    const card = heroSection.querySelector('.car-cal') || heroSection;
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 72;
    window.scrollTo({ top: Math.max(0, window.scrollY + card.getBoundingClientRect().top - headerH - 12), behavior: 'auto' });
  }
  if (location.hash === '#book') {
    const go = () => requestAnimationFrame(scrollToBookingCalendar);
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
    go();
  }
  window.addEventListener('hashchange', () => { if (location.hash === '#book') scrollToBookingCalendar(); });

  /* ── Check Availability (hero) opens the modal ────────────────────────────── */
  bookBtn.addEventListener('click', () => {
    if (bookBtn.disabled) return;
    openBookingModal(heroSection._bookingState, 'hero_calendar');
  });

  /* ── Other CTAs on the page (Check Availability) ───────── */
  // With dates picked: open the form. Without: bring the calendar into view.
  function openOrPickDates(location) {
    if (heroSection._bookingState) {
      openBookingModal(heroSection._bookingState, location);
    } else {
      const card = heroSection.querySelector('.car-cal') || heroSection;
      window.scrollTo({ top: window.scrollY + card.getBoundingClientRect().top - 90 });
    }
  }
  document.querySelectorAll('.js-book-cta').forEach(btn => {
    btn.addEventListener('click', () => openOrPickDates(ctaLocation(btn)));
  });
  // Used by the mobile "Book Now" bar (js/nav.js)
  window.AGOpenBooking = openOrPickDates;

  // Which "Check Availability" button opened the form, for analytics.
  function ctaLocation(btn) {
    if (btn.closest('.car-specs')) return 'specs_cta';
    if (btn.closest('.car-desc')) return 'description_cta';
    const section = btn.closest('section');
    return (section && section.classList[0] ? section.classList[0] : 'page') + '_cta';
  }

  /* ================== Booking Modal ================== */
  const modal       = document.getElementById('booking-modal');
  if (!modal) return;

  const modalCar      = modal.querySelector('[data-modal-car]');
  const modalSummary  = modal.querySelector('[data-modal-summary]');
  const formScreen    = modal.querySelector('[data-screen="form"]');
  const thanksScreen  = modal.querySelector('[data-screen="thanks"]');
  const form          = document.getElementById('booking-modal-form');
  const whatsappBtn   = modal.querySelector('[data-modal-whatsapp]');
  // Wheel inside the box scrolls the box; wheel over the backdrop must not
  // scroll the page underneath the open modal.
  const modalBox = modal.querySelector('.booking-modal__box');
  modalBox?.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
  modal.addEventListener('wheel', e => {
    if (!modalBox || !modalBox.contains(e.target)) e.preventDefault();
  }, { passive: false });

  let currentBooking = null;
  let formStarted = false;  // booking_form_start fires once per opening of the form

  // Per-booking-id submission state: 'submitting' | 'succeeded'. No entry = idle.
  // Keyed by the booking id (see bookingCounter above), never by anything
  // persisted to storage - this is purely an in-memory guard against duplicate
  // submits/events for one specific date-range selection, not a site-wide lock.
  const bookingStatus = new Map();

  function openBookingModal(state, formLocation) {
    if (!state) return;
    state.formLocation = formLocation;
    currentBooking = state;
    formStarted = false;
    modalCar.textContent = state.carName;
    modalSummary.textContent = `${fmtShort(state.rangeStart)} - ${fmtShort(state.rangeEnd)}, ${state.days} day${state.days === 1 ? '' : 's'}, ${fmtMoney(state.total)} est.`;

    hideFormError();

    // Re-opening a booking that already succeeded (or is mid-flight) must not
    // hand the visitor a fresh, resubmittable form - reflect its real status.
    const status = bookingStatus.get(state.id);
    if (status === 'succeeded') {
      formScreen.hidden = true;
      thanksScreen.hidden = false;
    } else {
      formScreen.hidden = false;
      thanksScreen.hidden = true;
      setSubmitBusy(status === 'submitting');
    }

    modal.classList.add('is-visible');
    document.documentElement.classList.add('is-booking-open');   // hides the mobile action bar
    modal.setAttribute('aria-hidden', 'false');
    track('booking_form_open', bookingParams(state));
  }

  function closeBookingModal() {
    modal.classList.remove('is-visible');
    document.documentElement.classList.remove('is-booking-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  modal.addEventListener('click', e => {
    if (e.target.closest('[data-modal-close]')) closeBookingModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal.classList.contains('is-visible')) closeBookingModal();
  });

  function val(id) { return (document.getElementById(id)?.value || '').trim(); }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // Phone: 7+ digits, and only phone characters (digits, spaces, brackets, dashes, dots, +).
  function isPhoneContact(v) { return /^[\d\s()+.\-]+$/.test(v) && v.replace(/\D/g, '').length >= 7; }
  function isEmailContact(v) { return v.includes('@') && EMAIL_RE.test(v); }

  /* Validation is deliberately forgiving - real visitors (often tourists on a
     phone with autofill) must never be blocked by formatting:
     - name: anything non-empty (accents, hyphens, apostrophes, any script,
       one word or the full name in one field - last name is optional);
     - phone: any format or country; only needs 7+ digits once spaces,
       brackets, dashes, dots and "+" are ignored;
     - email: optional; trailing spaces from autofill are trimmed.
     Every problem gets a plain-English message right under the field. */
  const FIELD_RULES = [
    { id: 'bm-first-name', check: v => v ? '' : 'Please enter your name.' },
    // The phone field now accepts a phone/WhatsApp number OR an email address.
    { id: 'bm-phone', check: v => isEmailContact(v) || isPhoneContact(v) ? ''
        : !v ? 'Please enter a phone, WhatsApp number or email so we can confirm your booking.'
        : v.includes('@') ? 'This email doesn\'t look complete. Please check it, or enter a phone / WhatsApp number.'
        : 'Please enter a full phone / WhatsApp number (any format, e.g. (305) 555-1234 or +44 7700 900123) or an email address.' },
    { id: 'bm-email', check: v => !v || EMAIL_RE.test(v) ? '' : 'This email doesn\'t look complete. Fix it or leave it empty - email is optional.' },
  ];

  function setFieldError(input, msg) {
    const field = input.closest('.bm-field');
    if (!field) return;
    field.classList.toggle('bm-field--invalid', !!msg);
    let note = field.querySelector('.bm-field__error');
    if (msg) {
      if (!note) {
        note = document.createElement('p');
        note.className = 'bm-field__error';
        note.id = input.id + '-error';
        note.setAttribute('role', 'alert');
        field.appendChild(note);
      }
      note.textContent = msg;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', note.id);
    } else {
      note?.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  function clearFieldError(input) { setFieldError(input, ''); }

  function validateModalForm() {
    let firstInvalid = null;
    FIELD_RULES.forEach(rule => {
      const input = document.getElementById(rule.id);
      if (!input) return;
      input.value = input.value.trim();          // autofill often adds a trailing space
      const msg = rule.check(input.value);
      setFieldError(input, msg);
      if (msg && !firstInvalid) firstInvalid = input;
    });
    return firstInvalid;
  }

  // Bring the first problem into view (inside the scrollable modal on phones)
  function revealInvalid(input) {
    try { input.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (err) { input.scrollIntoView(); }
    input.focus({ preventScroll: true });
  }

  FIELD_RULES.forEach(rule => {
    const input = document.getElementById(rule.id);
    input?.addEventListener('input', () => { clearFieldError(input); hideFormError(); });
  });

  function onFirstInteraction() {
    if (formStarted || !currentBooking) return;
    formStarted = true;
    track('booking_form_start', bookingParams(currentBooking));
  }
  form.addEventListener('input', onFirstInteraction);
  form.addEventListener('change', onFirstInteraction);

  // Field names only (e.g. "phone,email") - never what was typed.
  function invalidFieldNames() {
    return [...form.querySelectorAll('.bm-field--invalid input')].map(el => el.name || el.id).join(',');
  }
  function trackValidationError(action) {
    track('booking_form_error', bookingParams(currentBooking, {
      error_type: 'validation', error_fields: invalidFieldNames(), form_action: action,
    }));
  }

  function buildMessageLines(booking, contact) {
    return [
      `NEW BOOKING REQUEST`,
      `Car: ${booking.carName}`,
      `Dates: ${fmtShort(booking.rangeStart)} - ${fmtShort(booking.rangeEnd)} (${booking.days} days)`,
      `Estimated Total: ${fmtMoney(booking.total)}`,
      contact.privateDriver ? `Private Driver: Yes` : null,
      `Name: ${[contact.firstName, contact.lastName].filter(Boolean).join(' ')}`,
      `Phone: ${contact.phone}`,
      `Email: ${contact.email || 'not provided'}`,
      `18+: ${contact.age18 ? 'Yes' : 'No'}`,
      `From: AGMotorsMiami Website`,
      ...leadSourceLines(),
    ].filter(v => v !== null).join('\n');
  }

  // UTM tags / ad click ids remembered by attribution.js.
  function leadSourceLines() {
    try { return window.AGAttribution ? window.AGAttribution.emailLines() : []; } catch (err) { return []; }
  }
  function leadSource() {
    try { return window.AGAttribution ? window.AGAttribution.get().channel : undefined; } catch (err) { return undefined; }
  }

  const WEB3FORMS_ACCESS_KEY = '8aeb3671-54be-4636-bfac-c7ed5ee15fe0';
  const WEB3FORMS_ENDPOINT   = 'https://api.web3forms.com/submit';

  function showThanks() {
    formScreen.hidden = true;
    thanksScreen.hidden = false;
  }

  /* ── Submit-in-progress UI (button state) ───────────────────────── */
  const submitBtn = form.querySelector('.bm-book-btn');
  const submitBtnDefaultText = submitBtn ? submitBtn.textContent : 'Check Availability';

  function setSubmitBusy(isBusy) {
    if (!submitBtn) return;
    submitBtn.disabled = isBusy;
    submitBtn.textContent = isBusy ? 'Sending...' : submitBtnDefaultText;
  }

  /* ── Inline error banner (created once, no HTML edits needed across
     the 12 car pages) ─────────────────────────────────────────────── */
  const formError = document.createElement('p');
  formError.className = 'bm-form-error';
  formError.setAttribute('role', 'alert');
  formError.setAttribute('aria-live', 'assertive');
  formError.hidden = true;
  if (submitBtn) submitBtn.insertAdjacentElement('beforebegin', formError);

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = false;
  }
  function hideFormError() {
    formError.hidden = true;
    formError.textContent = '';
  }

  /* ── Web3Forms call - strict success check ───────────────────────
     Success requires response.ok === true AND a parsed JSON body with
     success === true. Anything else is a failure - never assumed to have
     gone through. Returns 'ok' or the failure reason ('timeout' |
     'network' | 'http' | 'parse' | 'rejected').

     The request is aborted after SUBMIT_TIMEOUT_MS: on a stalled mobile
     connection fetch can stay pending forever, which used to leave the
     button stuck on "Sending..." with no way to retry. ──────────────── */
  const SUBMIT_TIMEOUT_MS = 20000;

  async function submitBookingEmail(formData) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
    try {
      let response;
      try {
        response = await fetch(WEB3FORMS_ENDPOINT, { method: 'POST', headers: { Accept: 'application/json' }, body: formData, signal: controller.signal });
      } catch (err) {
        return controller.signal.aborted ? 'timeout' : 'network';
      }
      if (!response || response.ok !== true) return 'http';

      let result;
      try {
        result = await response.json();
      } catch (err) {
        return controller.signal.aborted ? 'timeout' : 'parse';
      }
      return result && result.success === true ? 'ok' : 'rejected';
    } finally {
      clearTimeout(timer);
    }
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!currentBooking) return;

    // Snapshot which booking this specific submit belongs to. Everything after
    // this point uses `bookingId` (not `currentBooking`, which can be reassigned
    // by a later openBookingModal() call while this request is still in flight)
    // to decide whether it's still safe to touch the visible UI.
    const bookingId = currentBooking.id;
    const status = bookingStatus.get(bookingId);
    if (status === 'submitting' || status === 'succeeded') return; // duplicate submit / resubmit-after-success

    const firstInvalid = validateModalForm();
    if (firstInvalid) {
      trackValidationError('submit');
      showFormError('Please check the highlighted field above.');
      revealInvalid(firstInvalid);
      return;
    }

    // Capture the exact data this request represents *before* the await -
    // later interface changes (closing the modal, picking new dates, editing
    // fields for a different attempt) must not alter what was already sent.
    const bookingSnapshot = { ...currentBooking };
    const contactSnapshot = {
      firstName: val('bm-first-name'),
      lastName: val('bm-last-name'),
      phone: isEmailContact(val('bm-phone')) ? '\u2014' : val('bm-phone'),
      email: isEmailContact(val('bm-phone')) ? val('bm-phone') : val('bm-email'),
      age18: !!document.getElementById('bm-age-18')?.checked,
      privateDriver: !!document.getElementById('bm-private-driver')?.checked,
    };

    const lines   = buildMessageLines(bookingSnapshot, contactSnapshot);
    const subject = `Booking Request - ${bookingSnapshot.carName}`;

    const formData = new FormData();
    formData.append('access_key', WEB3FORMS_ACCESS_KEY);
    formData.append('subject', subject);
    formData.append('from_name', 'AG Motors Miami Website');
    formData.append('name', `${contactSnapshot.firstName} ${contactSnapshot.lastName}`.trim());
    if (contactSnapshot.email && EMAIL_RE.test(contactSnapshot.email)) formData.append('email', contactSnapshot.email);
    formData.append('message', lines);
    formData.append('botcheck', '');

    bookingStatus.set(bookingId, 'submitting');
    hideFormError();
    setSubmitBusy(true);
    const eventParams = bookingParams(bookingSnapshot, { lead_source: leadSource() });
    track('booking_submit_attempt', eventParams);

    const outcome = await submitBookingEmail(formData);
    const succeeded = outcome === 'ok';
    const isStillCurrent = currentBooking && currentBooking.id === bookingId;

    if (succeeded) {
      // The lead really was captured server-side - record that and fire the
      // conversion event once, regardless of what's on screen right now.
      if (bookingStatus.get(bookingId) !== 'succeeded') {
        bookingStatus.set(bookingId, 'succeeded');
        track('ag_booking_success', eventParams);
        if (typeof fbq !== 'undefined') {
          fbq('track', 'Lead');
        }
      }
      // Only touch the visible UI if the visitor hasn't since moved on to a
      // different booking (new dates, new id) - a stale success must not
      // flip a different in-progress request over to "thanks".
      if (isStillCurrent) {
        setSubmitBusy(false);
        showThanks();
      }
    } else {
      bookingStatus.set(bookingId, 'idle'); // explicit: retry is allowed
      // Failure reason only (no personal data) so GTM/GA4 can show how often
      // and why submissions fail in the field.
      track('booking_form_error', Object.assign({}, eventParams, { error_type: 'submit', reason: outcome }));
      track('ag_booking_error', Object.assign({}, eventParams, { reason: outcome }));  // kept for existing GTM setups
      if (isStillCurrent) {
        setSubmitBusy(false);
        showFormError("We couldn't confirm your request. Please try again or contact us on WhatsApp.");
      }
    }
  });

  whatsappBtn.addEventListener('click', () => {
    if (!currentBooking) return;

    // No validation here: WhatsApp itself gives us the visitor's contact.
    // Whatever was typed is only used as an optional prefill.
    track('booking_whatsapp_click', bookingParams(currentBooking, { lead_source: leadSource() }));

    const privateDriver = document.getElementById('bm-private-driver')?.checked;
    const siteMarker = (window.AGWhatsApp && window.AGWhatsApp.base) || 'Hi, I found you on the website.';
    const text = [
      siteMarker,
      `Hi! I'd like to reserve the ${currentBooking.carName}.`,
      `Dates: ${fmtShort(currentBooking.rangeStart)} - ${fmtShort(currentBooking.rangeEnd)} (${currentBooking.days} days)`,
      `Estimated Total: ${fmtMoney(currentBooking.total)}`,
      privateDriver ? `Private Driver requested` : null,
      [val('bm-first-name'), val('bm-last-name')].filter(Boolean).join(' ') ? `Name: ${[val('bm-first-name'), val('bm-last-name')].filter(Boolean).join(' ')}` : null,
      val('bm-phone') && !isEmailContact(val('bm-phone')) ? `Phone: ${val('bm-phone')}` : null,
      isEmailContact(val('bm-phone')) ? `Email: ${val('bm-phone')}` : (val('bm-email') ? `Email: ${val('bm-email')}` : null),
      `18+: ${document.getElementById('bm-age-18')?.checked ? 'Yes' : 'No'}`,
    ].filter(Boolean).join('\n');

    // Opening WhatsApp only hands the visitor a pre-filled chat - it does not
    // confirm the message was actually sent, so no success screen and no
    // conversion event here (that event means "we captured a lead").
    window.open(`https://wa.me/19543108470?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
})();
