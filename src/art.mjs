// Artwork. Logo and mark: official Detect brand files (src/brand, from DET_230_Logo_zwart_staand_zonderpayoff.png).

export const mark = '<img class="brand-mark" src="/assets/brand/detect-mark.png" width="40" height="48" alt="">';

export const logo = (sub) => `<span class="logo-mark" aria-hidden="true">${mark}</span><span class="logo-text"><img class="logo-word-img" src="/assets/brand/detect-word.png" width="134" height="30" alt="detect"><span class="logo-sub">${sub}</span></span>`;

export const icons = {
  share: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" stroke="currentColor" stroke-width="2"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="8" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 21c1.2-4.2 4.2-6.3 8-6.3s6.8 2.1 8 6.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="#a9c47f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

// A simple LCD-style control box per model.
export function deviceArt(kind) {
  const wrap = (body, w = 200, h = 150) => `<svg class="device-art" viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true">${body}</svg>`;
  const keys = (y, n, x0, gap, color = '#3a3d40') => Array.from({ length: n }, (_, i) => `<circle cx="${x0 + i * gap}" cy="${y}" r="7" fill="${color}" stroke="#55595e" stroke-width="1.5"/>`).join('');
  const lcd = (x, y, w, h, num, tint = '#b9c9ef') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${tint}"/><rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="6" rx="2" fill="#7d93cf" opacity=".6"/><text x="${x + w / 2}" y="${y + h - 9}" text-anchor="middle" font-family="Poppins,Arial,sans-serif" font-weight="700" font-size="${h * 0.52}" fill="#2a3b78">${num}</text>`;
  switch (kind) {
    case 'icon':
    case 'iconx': {
      const red = kind === 'icon' ? '#d22630' : '#2a2c2f';
      return wrap(`<rect x="22" y="22" width="156" height="108" rx="16" fill="#222427"/><rect x="14" y="58" width="14" height="30" rx="4" fill="#1a1b1d"/><path d="M22 38q0-16 16-16h40l-8 10H22z" fill="${red}"/>${lcd(50, 32, 102, 58, '67')}${keys(110, 5, 60, 20)}<circle cx="164" cy="50" r="6" fill="#3a3d40"/><circle cx="164" cy="70" r="6" fill="#3a3d40"/>`);
    }
    case 'orx':
      return wrap(`<rect x="66" y="8" width="68" height="134" rx="12" fill="#1f2022"/><path d="M66 20q0-12 12-12h44q12 0 12 12v14H66z" fill="#c9a24b"/>${lcd(74, 40, 52, 34, '87', '#c8d0b8')}${keys(92, 3, 82, 18)}${keys(112, 3, 82, 18)}<circle cx="100" cy="130" r="6" fill="#d22630"/>`);
    case 'deus':
      return wrap(`<rect x="68" y="8" width="64" height="134" rx="12" fill="#26282b"/><rect x="68" y="8" width="64" height="20" rx="10" fill="#33363a"/>${lcd(75, 32, 50, 40, '75', '#a6b59a')}${keys(90, 3, 84, 16)}${keys(108, 3, 84, 16)}<circle cx="100" cy="128" r="6" fill="#d22630"/>`);
    case 'deus2':
      return wrap(`<rect x="68" y="8" width="64" height="134" rx="12" fill="#2b2d30"/><rect x="74" y="16" width="52" height="8" rx="3" fill="#44484d"/>${lcd(75, 30, 50, 40, 'II', '#a9b2a4')}<rect x="76" y="82" width="48" height="10" rx="3" fill="#3a3d40"/><rect x="76" y="98" width="48" height="10" rx="3" fill="#3a3d40"/><rect x="76" y="114" width="48" height="10" rx="3" fill="#3a3d40"/><circle cx="100" cy="134" r="4" fill="#d22630"/>`);
    case 'hunter':
      return wrap(`<rect x="68" y="8" width="64" height="134" rx="12" fill="#2b2d30"/><rect x="74" y="16" width="52" height="8" rx="3" fill="#44484d"/><rect x="75" y="30" width="50" height="40" rx="4" fill="#c9d8c4"/><path d="M78 64q6 0 9-18t9 0 9 0 8-14 9 18" fill="none" stroke="#2e6b3a" stroke-width="3"/><rect x="76" y="82" width="48" height="10" rx="3" fill="#3a3d40"/><rect x="76" y="98" width="48" height="10" rx="3" fill="#3a3d40"/><rect x="76" y="114" width="48" height="10" rx="3" fill="#3a3d40"/><circle cx="100" cy="134" r="4" fill="#d22630"/>`);
    default:
      return wrap('');
  }
}

// Hero illustration: a soil cross-section with a coil and detection cone.
export const heroArt = `<svg class="hero-art" viewBox="0 0 640 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="hsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe3f2"/><stop offset="1" stop-color="#eef5e4"/></linearGradient>
<linearGradient id="hsoil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4a2f"/><stop offset=".5" stop-color="#8a5f3a"/><stop offset="1" stop-color="#a7764a"/></linearGradient>
<linearGradient id="hzone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe9ff" stop-opacity=".45"/><stop offset="1" stop-color="#cfe9ff" stop-opacity=".05"/></linearGradient>
</defs>
<rect width="640" height="440" fill="url(#hsky)"/>
<rect y="118" width="640" height="322" fill="url(#hsoil)"/>
<path d="M0 118q40-14 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0V138H0z" fill="#7aa14a"/>
<g stroke="#5f8a37" stroke-width="3" stroke-linecap="round">${Array.from({ length: 46 }, (_, i) => { const x = 6 + i * 14; const h = 14 + ((i * 37) % 17); return `<path d="M${x} 126q${(i % 3) - 1} -${h / 2} ${(i % 2 ? 4 : -4)} -${h}"/>`; }).join('')}</g>
<g fill="#5c3e26" opacity=".55">${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 97) % 640}" cy="${160 + ((i * 53) % 270)}" r="${1.5 + (i % 4)}"/>`).join('')}</g>
<path d="M380 112L290 334Q380 380 470 334z" fill="url(#hzone)" stroke="#bfe6ff" stroke-width="3" stroke-dasharray="9 7"/>
<ellipse cx="380" cy="108" rx="96" ry="10" fill="#26282b"/>
<path d="M380 104L455 22" stroke="#26282b" stroke-width="10" stroke-linecap="round"/>
<g transform="translate(372 290)"><ellipse rx="18" ry="6" fill="#c9cdd2" stroke="#8b9096" stroke-width="2"/></g>
<g transform="translate(520 220) rotate(-20)"><rect x="-26" y="-3" width="52" height="6" rx="3" fill="#6e4b36"/></g>
</svg>`;

// Target icons for the palette (also drawn on the canvas from the same shapes).
export const targetIcons = {
  'silver-coin': '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="20" rx="14" ry="14" fill="#d6dade" stroke="#8b9096" stroke-width="2.5"/><circle cx="20" cy="20" r="8" fill="none" stroke="#a8adb3" stroke-width="1.5"/></svg>',
  'copper-coin': '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="#c8794a" stroke="#8d4f2c" stroke-width="2.5"/><circle cx="20" cy="20" r="7" fill="none" stroke="#a65e36" stroke-width="1.5"/></svg>',
  'gold-ring': '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="21" rx="12" ry="11" fill="none" stroke="#e2b23c" stroke-width="5"/><circle cx="20" cy="9" r="3.5" fill="#bfe3ff" stroke="#e2b23c" stroke-width="1.5"/></svg>',
  'bronze-buckle': '<svg viewBox="0 0 40 40"><rect x="7" y="10" width="26" height="20" rx="4" fill="none" stroke="#9c7a3c" stroke-width="5"/><path d="M20 10v20" stroke="#9c7a3c" stroke-width="3"/></svg>',
  'lead-ball': '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="10" fill="#7d8389"/><circle cx="16" cy="16" r="3" fill="#a3a9ae"/></svg>',
  nugget: '<svg viewBox="0 0 40 40"><path d="M10 24l5-10 9-3 7 6-2 10-10 4z" fill="#e3b23c" stroke="#b5871f" stroke-width="2"/></svg>',
  foil: '<svg viewBox="0 0 40 40"><path d="M8 26l6-14 8 4 9-6 1 16-12 6z" fill="#d9dde2" stroke="#9aa0a6" stroke-width="2"/></svg>',
  cap: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="#b6483a" stroke="#7d2f25" stroke-width="2"/><circle cx="20" cy="20" r="12" fill="none" stroke="#e9e1d6" stroke-width="2" stroke-dasharray="3 3"/></svg>',
  nail: '<svg viewBox="0 0 40 40"><path d="M8 30L30 12" stroke="#6b5a4c" stroke-width="4" stroke-linecap="round"/><path d="M27 8l7 7" stroke="#5a4a3e" stroke-width="5" stroke-linecap="round"/></svg>',
  horseshoe: '<svg viewBox="0 0 40 40"><path d="M10 32V18a10 10 0 0 1 20 0v14" fill="none" stroke="#6b4f3a" stroke-width="6" stroke-linecap="round"/></svg>',
};
