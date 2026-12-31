/** JavaScript incluso nel sito: menu mobile, galleria, modulo, animazioni, cookie/GA4, editor. */

function siteRuntime(cfg) {
  var doc = document;

  function init() {
    var animated = doc.querySelectorAll('.wb-anim');
    if (!('IntersectionObserver' in window) || cfg.interactive) {
      animated.forEach(function (el) { el.classList.add('wb-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('wb-in'); io.unobserve(e.target); }
        });
      }, { threshold: 0.08 });
      animated.forEach(function (el) { io.observe(el); });
    }
    if (cfg.interactive) {
      doc.querySelectorAll('[data-edit]').forEach(function (el) {
        el.setAttribute('contenteditable', 'plaintext-only');
        el.setAttribute('spellcheck', 'true');
      });
    }
  }
  window.wbInit = init;

  doc.addEventListener('click', function (e) {
    var t = e.target;
    var burger = t.closest('.wb-burger');
    if (burger) {
      var nav = burger.parentNode.querySelector('.wb-nav');
      burger.setAttribute('aria-expanded', nav.classList.toggle('wb-open'));
    }
    if (cfg.interactive) {
      var section = t.closest('[data-section-id]');
      if (t.closest('a,button[type=submit],summary') && !t.closest('[data-edit]')) e.preventDefault();
      if (t.closest('a')) e.preventDefault();
      if (section) parent.postMessage({ type: 'wb:select', id: section.getAttribute('data-section-id') }, '*');
      return;
    }
    var shot = t.closest('.wb-gallery button');
    if (shot) {
      var box = doc.createElement('div');
      box.className = 'wb-lightbox';
      var img = doc.createElement('img');
      img.src = shot.querySelector('img').src;
      img.alt = shot.querySelector('img').alt;
      box.appendChild(img);
      box.addEventListener('click', function () { box.remove(); });
      doc.body.appendChild(box);
    }
    if (t.closest('.wb-nav a')) t.closest('.wb-nav').classList.remove('wb-open');
  }, true);

  doc.addEventListener('keydown', function (e) {
    var box = doc.querySelector('.wb-lightbox');
    if (e.key === 'Escape' && box) box.remove();
    if (cfg.interactive && (e.ctrlKey || e.metaKey) && /^[zys]$/i.test(e.key) && !e.target.closest('[data-edit]')) {
      e.preventDefault();
      parent.postMessage({ type: 'wb:key', key: e.key.toLowerCase(), shift: e.shiftKey }, '*');
    }
  });

  doc.addEventListener('focusout', function (e) {
    if (!cfg.interactive) return;
    var el = e.target.closest && e.target.closest('[data-edit]');
    if (!el) return;
    var section = el.closest('[data-section-id]');
    parent.postMessage({
      type: 'wb:edit',
      id: section.getAttribute('data-section-id'),
      path: el.getAttribute('data-edit'),
      raw: el.hasAttribute('data-raw'),
      value: el.innerText.replace(/\n+$/, '')
    }, '*');
  });

  doc.addEventListener('submit', function (e) {
    var form = e.target.closest('.wb-form');
    if (!form) return;
    e.preventDefault();
    var msg = form.querySelector('.wb-form-msg');
    if (cfg.interactive) { msg.textContent = 'Il modulo funziona sul sito pubblicato.'; return; }
    var button = form.querySelector('button');
    button.disabled = true;
    fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'Invio non riuscito');
        form.reset();
        msg.textContent = 'Messaggio inviato. Grazie!';
      });
    }).catch(function (err) {
      msg.textContent = err.message;
    }).then(function () { button.disabled = false; });
  });

  function loadAnalytics() {
    var s = doc.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + cfg.ga;
    doc.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', cfg.ga, { anonymize_ip: true });
  }

  if (cfg.ga && !cfg.interactive) {
    var choice = null;
    try { choice = localStorage.getItem('wb-consent'); } catch (_) {}
    var banner = doc.querySelector('.wb-cookie');
    if (choice === 'yes') loadAnalytics();
    else if (!choice && banner) banner.hidden = false;
    if (banner) banner.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-consent]');
      if (!btn) return;
      try { localStorage.setItem('wb-consent', btn.getAttribute('data-consent')); } catch (_) {}
      banner.hidden = true;
      if (btn.getAttribute('data-consent') === 'yes') loadAnalytics();
    });
  }

  init();
}

function runtimeScript(cfg) {
  return `<script>(${siteRuntime.toString()})(${JSON.stringify(cfg).replace(/</g, '\\u003c')});</script>`;
}

module.exports = { runtimeScript };
