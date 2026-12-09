// Glossary search filter.
(() => {
  const input = document.getElementById('gl-search');
  const count = document.getElementById('gl-count');
  if (!input) return;
  const terms = [...document.querySelectorAll('.term')];
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    terms.forEach((el) => { const hit = !q || el.dataset.search.includes(q); el.hidden = !hit; if (hit) n++; });
    document.querySelectorAll('.gl-section[id]').forEach((sec) => { sec.hidden = !sec.querySelector('.term:not([hidden])'); });
    count.textContent = n ? count.dataset.tpl.replace('{n}', n) : count.dataset.none;
  });
})();
