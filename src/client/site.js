// Shared page behaviour: mobile menu, share dialog, analytics choice, slider fill.
(() => {
  const $ = (s, r = document) => r.querySelector(s);

  // Mobile menu
  const toggle = $('.menu-toggle');
  const nav = $('#main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Share dialog
  const dialog = $('#share-dialog');
  if (dialog) {
    const urlInput = $('#share-url', dialog);
    const manual = $('.share-manual', dialog);
    const status = $('#share-status', dialog);
    const pageUrl = () => location.href.split('#')[0];
    document.querySelectorAll('[data-share-open]').forEach((btn) => btn.addEventListener('click', () => {
      status.textContent = '';
      manual.hidden = true;
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    }));
    const close = () => (typeof dialog.close === 'function' ? dialog.close() : dialog.removeAttribute('open'));
    $('[data-share-close]', dialog).addEventListener('click', close);
    // Click on the backdrop closes the dialog.
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) close();
    });
    $('#share-copy', dialog).addEventListener('click', async () => {
      const url = pageUrl();
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = dialog.dataset.copied;
      } catch {
        urlInput.value = url;
        manual.hidden = false;
        urlInput.select();
      }
    });
    const nativeBtn = $('#share-native', dialog);
    if (navigator.share && nativeBtn) {
      nativeBtn.hidden = false;
      nativeBtn.addEventListener('click', () => {
        navigator.share({ title: document.title, url: pageUrl() }).catch(() => {});
      });
    }
  }

  // Analytics choice (stored only; no tracking script is loaded in this version).
  const KEY = 'detect-xp:analytics-consent';
  const panel = $('#analytics-consent');
  const opener = $('[data-analytics-open]');
  const show = (visible) => {
    if (!panel) return;
    panel.hidden = !visible;
    if (opener) opener.setAttribute('aria-expanded', String(visible));
  };
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch {}
  if (!stored) show(true);
  if (opener) opener.addEventListener('click', () => { show(true); const b = $('button', panel); if (b) b.focus(); });
  if (panel) panel.querySelectorAll('[data-analytics-choice]').forEach((btn) => btn.addEventListener('click', () => {
    try { localStorage.setItem(KEY, btn.dataset.analyticsChoice); } catch {}
    show(false);
  }));

  // Range sliders: paint the filled part of the track.
  const paint = (r) => {
    const min = Number(r.min || 0), max = Number(r.max || 100);
    r.style.setProperty('--p', ((Number(r.value) - min) / (max - min)) * 100 + '%');
  };
  window.paintRange = paint;
  document.addEventListener('input', (e) => { if (e.target.matches && e.target.matches('input[type=range]')) paint(e.target); });
  document.querySelectorAll('input[type=range]').forEach(paint);
})();

// ---------- embed mode (Detect website) ----------
// ?embed=1 (or loaded inside an iframe) hides header/footer, keeps embed=1 on internal links and reports the
// page height to the parent page so the iframe can grow with it (see EMBED.md).
(() => {
  const q = new URLSearchParams(location.search);
  let framed = false;
  try { framed = window.self !== window.top; } catch { framed = true; }
  if (q.get('embed') !== '1' && !framed) return;
  document.documentElement.classList.add('embed');
  document.querySelectorAll('a[href^="/"]').forEach((a) => {
    const u = new URL(a.getAttribute('href'), location.origin);
    u.searchParams.set('embed', '1');
    a.setAttribute('href', u.pathname + u.search + u.hash);
  });
  const send = () => window.parent && window.parent.postMessage({ type: 'detect-testbaan:height', height: document.documentElement.scrollHeight }, '*');
  new ResizeObserver(send).observe(document.body);
  window.addEventListener('load', send);
})();
