/* Jane's Spa — progressive enhancement. The site is fully usable with JS off. */
(function () {
  'use strict';

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- sticky header state ---------- */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- mobile nav ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  /* ---------- current page in nav ---------- */
  var here = location.pathname.replace(/index\.html$/, '');
  document.querySelectorAll('.site-nav a').forEach(function (a) {
    var path = a.pathname.replace(/index\.html$/, '');
    if (path === here) a.setAttribute('aria-current', 'page');
  });

  /* ---------- scroll reveals (exhale, not tech demo) ---------- */
  var revealables = document.querySelectorAll('.reveal, [data-stagger]');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealables.forEach(function (el) {
      el.classList.add('is-visible');
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    revealables.forEach(function (el) {
      io.observe(el);
    });
  }

  /* ---------- services filter chips ---------- */
  var chips = document.querySelectorAll('.chip[data-filter]');
  if (chips.length) {
    var cards = document.querySelectorAll('[data-category]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) {
          c.setAttribute('aria-pressed', String(c === chip));
        });
        var want = chip.getAttribute('data-filter');
        cards.forEach(function (card) {
          var show = want === 'all' || card.getAttribute('data-category') === want;
          card.hidden = !show;
        });
      });
    });
  }

  /* ---------- accessible email de-obfuscation ----------
     The old site rendered the address as corrupted text ("s6a2b13").
     Here the address is assembled on first paint; <noscript> carries a
     human-readable fallback. */
  document.querySelectorAll('a[data-email-user]').forEach(function (a) {
    var addr = a.getAttribute('data-email-user') + '@' + a.getAttribute('data-email-domain');
    a.href = 'mailto:' + addr;
    if (a.getAttribute('data-email-show') === 'true') a.textContent = addr;
  });

  /* ---------- request forms (static site: compose an email) ----------
     Forms marked data-mailto-form open the user's mail app with a pre-filled
     message to the front desk. No data leaves the page otherwise. */
  document.querySelectorAll('form[data-mailto-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var to = 'contact' + '@' + 'janesspa.com';
      var lines = [];
      form.querySelectorAll('input, select, textarea').forEach(function (el) {
        if (el.name && el.value) lines.push(el.name + ': ' + el.value);
      });
      lines.push('', 'Sent from ' + location.href.replace(/[?&]review=1/, ''));
      var subject = (form.getAttribute('data-subject') || 'Website enquiry') + " — Jane's Spa website";
      location.href =
        'mailto:' + to +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(lines.join('\n'));
    });
  });

  /* ---------- review mode (?review=1) ----------
     Adds a floating Feedback button that opens a pre-filled email, and keeps
     the flag alive across internal navigation so Jenny can browse freely. */
  var params = new URLSearchParams(location.search);
  if (params.get('review') === '1') sessionStorage.setItem('janes-review', '1');
  if (sessionStorage.getItem('janes-review') === '1') {
    var meta = document.querySelector('meta[name="review-feedback"]');
    var parts = (meta ? meta.content : '').split('|');
    var to = parts[0] || '';
    var cc = parts[1] || '';
    if (to) {
      var fab = document.createElement('button');
      fab.className = 'review-fab';
      fab.type = 'button';
      fab.textContent = 'Feedback on this page';
      fab.addEventListener('click', function () {
        var subject = "Jane's Spa preview feedback — " + document.title;
        var body =
          'Page: ' + location.href.replace(/[?&]review=1/, '') + '\n\nWhat I noticed:\n\n';
        location.href =
          'mailto:' + to +
          '?cc=' + encodeURIComponent(cc) +
          '&subject=' + encodeURIComponent(subject) +
          '&body=' + encodeURIComponent(body);
      });
      document.body.appendChild(fab);

      // keep review mode in the URL when following internal links
      document.querySelectorAll('a[href]').forEach(function (a) {
        if (a.origin === location.origin && !a.hash && !a.href.includes('mailto:')) {
          var u = new URL(a.href);
          u.searchParams.set('review', '1');
          a.href = u.toString();
        }
      });
    }
  }
})();
