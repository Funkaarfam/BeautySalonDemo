/* ============================================================
   THE BEAUTY LAB — Main JavaScript
   Security: input sanitization, rate limiting, validation
   ============================================================ */

(function () {
  'use strict';

  /* ── SECURITY UTILITIES ── */
  const Security = {
    // Strip HTML to prevent XSS
    sanitize(str) {
      if (typeof str !== 'string') return '';
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;')
        .trim();
    },

    // Validate phone (Pakistan-friendly)
    isValidPhone(v) {
      return /^[\+]?[0-9\s\-\(\)]{7,20}$/.test(v.trim());
    },

    // Validate name (letters, spaces, diacritics)
    isValidName(v) {
      return /^[\p{L}\s'\-\.]{2,80}$/u.test(v.trim());
    },

    // Whitelist of allowed service values
    allowedServices: new Set([
      'haircut','hair-colour','balayage','keratin','protein','blowdry','rebonding',
      'manicure','pedicure','moroccan-mani-pedi','acrylic-nails','gel-nails',
      'facial','hydrafacial','whitening','skin-treatment',
      'lash-extensions','brow-shaping','brow-tint',
      'waxing','threading','moroccan-bath','spa','body-scrub','makeup'
    ]),

    // Client-side rate limit (server MUST enforce too)
    RATE_LIMIT: { key: 'bl_submissions', max: 5, window: 3600000 },
    checkRateLimit() {
      try {
        const raw = sessionStorage.getItem(this.RATE_LIMIT.key);
        let data = raw ? JSON.parse(raw) : { count: 0, start: Date.now() };
        if (Date.now() - data.start > this.RATE_LIMIT.window) {
          data = { count: 0, start: Date.now() };
        }
        if (data.count >= this.RATE_LIMIT.max) return false;
        data.count++;
        sessionStorage.setItem(this.RATE_LIMIT.key, JSON.stringify(data));
        return true;
      } catch { return true; }
    },

    // Validate date is in allowed range
    isValidDate(dateStr) {
      const date = new Date(dateStr);
      const min = new Date(); min.setDate(min.getDate() + 1);
      const max = new Date(); max.setDate(max.getDate() + 90);
      return date >= min && date <= max;
    }
  };

  /* ── NAV ── */
  const nav = document.getElementById('nav');
  const hamburger = document.getElementById('hamburger');
  const mobileNav = document.getElementById('mobileNav');
  const closeBtn = document.getElementById('closeNav');

  // Scroll behaviour
  window.addEventListener('scroll', () => {
    nav?.classList.toggle('scrolled', window.scrollY > 60);
    document.getElementById('backTop')?.classList.toggle('show', window.scrollY > 400);
  }, { passive: true });

  // Hamburger toggle
  hamburger?.addEventListener('click', () => {
    mobileNav?.classList.add('open');
    hamburger.classList.add('open');
    document.body.style.overflow = 'hidden';
  });
  closeBtn?.addEventListener('click', closeMobileNav);
  mobileNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMobileNav));

  function closeMobileNav() {
    mobileNav?.classList.remove('open');
    hamburger?.classList.remove('open');
    document.body.style.overflow = '';
  }

  // Close on escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMobileNav();
  });

  /* ── REVIEW TABS ── */
  document.querySelectorAll('.rtab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.reviews-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = document.getElementById('panel-' + btn.dataset.tab);
      panel?.classList.add('active');
    });
  });

  /* ── BOOKING FORM ── */
  const form = document.getElementById('bookingForm');
  const formError = document.getElementById('formError');
  const formSuccess = document.getElementById('formSuccess');

  // Set min/max date
  const dateInput = document.getElementById('apptDate');
  if (dateInput) {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const maxDate  = new Date(); maxDate.setDate(maxDate.getDate() + 90);
    const fmt = d => d.toISOString().split('T')[0];
    dateInput.min = fmt(tomorrow);
    dateInput.max = fmt(maxDate);
  }

  function showError(msg) {
    if (!formError) return;
    formError.textContent = Security.sanitize(msg);
    formError.style.display = 'block';
    formError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function clearError() {
    if (formError) { formError.style.display = 'none'; formError.textContent = ''; }
  }

  form?.addEventListener('submit', e => {
    e.preventDefault();
    clearError();

    // Rate limit
    if (!Security.checkRateLimit()) {
      showError('Too many requests. Please wait an hour or WhatsApp us directly.');
      return;
    }

    const name    = document.getElementById('clientName')?.value ?? '';
    const phone   = document.getElementById('clientPhone')?.value ?? '';
    const service = document.getElementById('service')?.value ?? '';
    const date    = document.getElementById('apptDate')?.value ?? '';
    const time    = document.getElementById('apptTime')?.value ?? '';

    // Validate
    if (!Security.isValidName(name)) {
      showError('Please enter a valid full name (letters only, 2–80 characters).');
      document.getElementById('clientName')?.focus(); return;
    }
    if (!Security.isValidPhone(phone)) {
      showError('Please enter a valid phone number.');
      document.getElementById('clientPhone')?.focus(); return;
    }
    if (!Security.allowedServices.has(service)) {
      showError('Please select a valid service from the list.');
      document.getElementById('service')?.focus(); return;
    }
    if (!date || !Security.isValidDate(date)) {
      showError('Please select a date between tomorrow and 90 days from now.');
      document.getElementById('apptDate')?.focus(); return;
    }
    const allowedTimes = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00'];
    if (!allowedTimes.includes(time)) {
      showError('Please select a valid time slot.');
      document.getElementById('apptTime')?.focus(); return;
    }

    // Disable to prevent double-submit
    const submitBtn = form.querySelector('.btn-submit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }

    // Get service label
    const sel = document.getElementById('service');
    const serviceLabel = sel?.options[sel.selectedIndex]?.text ?? service;

    // Build WhatsApp message
    const msg = [
      'Hello! I\'d like to book an appointment at The Beauty Lab.',
      `Name: ${Security.sanitize(name)}`,
      `Phone: ${Security.sanitize(phone)}`,
      `Service: ${Security.sanitize(serviceLabel)}`,
      `Date: ${date}`,
      `Time: ${time}`
    ].join('\n');

    setTimeout(() => {
      form.style.display = 'none';
      if (formSuccess) formSuccess.style.display = 'block';
      window.open(
        `https://wa.me/923001234567?text=${encodeURIComponent(msg)}`,
        '_blank', 'noopener,noreferrer'
      );
    }, 700);
  });

  /* ── SCROLL REVEAL ── */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  }

  /* ── BACK TO TOP ── */
  document.getElementById('backTop')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ── ACTIVE NAV HIGHLIGHT ── */
  const sections = document.querySelectorAll('section[id]');
  const navAs = document.querySelectorAll('.nav-links a');
  const io2 = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const id = e.target.id;
        navAs.forEach(a => {
          a.style.color = a.getAttribute('href') === `#${id}` ? 'var(--gold)' : '';
        });
      }
    });
  }, { threshold: 0.4 });
  sections.forEach(s => io2.observe(s));

  /* ── GALLERY LIGHTBOX (simple) ── */
  const gItems = document.querySelectorAll('.g-item');
  gItems.forEach(item => {
    item.addEventListener('click', () => {
      const img = item.querySelector('img');
      if (!img) return;
      const lb = document.createElement('div');
      lb.id = 'lightbox';
      lb.style.cssText = `
        position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.92);
        display:flex;align-items:center;justify-content:center;cursor:zoom-out;
        backdrop-filter:blur(8px);
      `;
      const lbImg = document.createElement('img');
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      lbImg.style.cssText = `max-width:90vw;max-height:90vh;object-fit:contain;border:1px solid rgba(200,169,110,0.2);`;
      lb.appendChild(lbImg);
      document.body.appendChild(lb);
      document.body.style.overflow = 'hidden';
      lb.addEventListener('click', () => { lb.remove(); document.body.style.overflow = ''; });
      document.addEventListener('keydown', function esc(ev) {
        if (ev.key === 'Escape') { lb.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc); }
      });
    });
  });

})();
