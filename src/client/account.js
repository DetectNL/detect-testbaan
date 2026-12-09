// Account page (programs kept in this browser) and the contact form.
(() => {
  // Forms that are not connected to a server yet.
  const programs = document.getElementById('programs');
  document.querySelectorAll('form[data-soon]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    f.querySelector('.form-msg').textContent = programs ? programs.dataset.soon : '';
  }));

  if (programs) {
    const list = document.getElementById('program-list');
    const read = () => { try { return JSON.parse(localStorage.getItem('detect-xp:programs')) || []; } catch { return []; } };
    const render = () => {
      const items = read();
      list.innerHTML = '';
      if (!items.length) { const li = document.createElement('li'); li.textContent = programs.dataset.empty; list.append(li); return; }
      items.forEach((p) => {
        const li = document.createElement('li');
        const info = document.createElement('div');
        const b = document.createElement('strong'); b.textContent = p.name;
        const sm = document.createElement('span'); sm.textContent = `${p.model} · ${p.date}`;
        info.append(b, sm);
        const acts = document.createElement('div'); acts.className = 'acts';
        const open = document.createElement('a'); open.className = 'chip'; open.textContent = programs.dataset.open;
        open.href = `${programs.dataset.prefix}/simulator/${p.slug}/?p=${encodeURIComponent(p.id)}`;
        const del = document.createElement('button'); del.type = 'button'; del.className = 'chip'; del.textContent = programs.dataset.remove;
        del.addEventListener('click', () => { localStorage.setItem('detect-xp:programs', JSON.stringify(read().filter((x) => x.id !== p.id))); render(); });
        acts.append(open, del);
        li.append(info, acts);
        list.append(li);
      });
    };
    render();
  }

  const contact = document.getElementById('contact-form');
  if (contact) contact.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = contact.querySelector('[name=name]').value;
    const msg = contact.querySelector('[name=message]').value;
    location.href = `mailto:${contact.dataset.mail}?subject=${encodeURIComponent('XP Simulator – ' + (name || 'feedback'))}&body=${encodeURIComponent(msg)}`;
    contact.querySelector('.form-msg').textContent = contact.dataset.note;
  });
})();
