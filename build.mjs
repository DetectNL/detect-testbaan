// Builds the static site into dist/.
import { mkdirSync, writeFileSync, copyFileSync, rmSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { models } from './src/models.mjs';
import { t, paths, modelText, explain, glossary, glossaryCats } from './src/i18n.mjs';
import { logo, mark, icons, deviceArt, heroArt, targetIcons } from './src/art.mjs';
// Product photos (supplied by Detect) + where the live target ID is drawn over the photo's display
// (fractions of the photo; bg/fg sampled from the photo's LCD).
const photos = {
  'xp-icon': { file: 'xp-icon.webp', w: 360, h: 250, lcd: [0.345, 0.245, 0.36, 0.39], bg: '#b0bde0', fg: '#4357ac' },
  'xp-icon-x': { file: 'xp-icon-x.webp', w: 360, h: 250, lcd: [0.35, 0.25, 0.37, 0.38], bg: '#a8b9d6', fg: '#4559b0' },
  'xp-deus-ii': { file: 'xp-deus-ii.webp', w: 178, h: 300, lcd: [0.13, 0.245, 0.74, 0.29], bg: '#a6bcb8', fg: '#1f2a28' },
  'xp-deus': { file: 'xp-deus.png', w: 184, h: 330, lcd: [0.30, 0.30, 0.36, 0.235], bg: '#7f9180', fg: '#1e181a' },
  'xp-orx': { file: 'xp-orx.png', w: 183, h: 330, lcd: [0.12, 0.30, 0.76, 0.22], bg: '#24221f', fg: '#c8dcc4' },
};
const photoImg = (slug, alt, cls = '') => photos[slug] ? `<img class="${cls}" src="/assets/devices/${photos[slug].file}" width="${photos[slug].w}" height="${photos[slug].h}" alt="${alt}" loading="lazy">` : '';
import * as Physics from './src/physics/model.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const UPDATED = '2026-12-09';
// SITE_URL: public address (canonical links). BASE: sub-path when hosted inside another site, e.g.
// BASE=/testbaan node build.mjs  ->  all links become /testbaan/... (see EMBED.md).
const SITE = (process.env.SITE_URL || 'https://testbaan.detect.nl').replace(/\/$/, '');
const BASE = (process.env.BASE || '').replace(/\/$/, '');
const withBase = (html) => BASE ? html.replace(/(href|src|action|content)="\/(?!\/)/g, `$1="${BASE}/`) : html;

rmSync(dist, { recursive: true, force: true });
const write = (p, s) => { const f = join(dist, p.replace(/^\//, ''), p.endsWith('/') ? 'index.html' : ''); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, withBase(s)); };

// assets
mkdirSync(join(dist, 'assets/fonts'), { recursive: true });
for (const w of [400, 500, 600, 700]) copyFileSync(join(root, `node_modules/@fontsource/poppins/files/poppins-latin-${w}-normal.woff2`), join(dist, `assets/fonts/poppins-${w}.woff2`));
copyFileSync(join(root, 'src/styles.css'), join(dist, 'assets/styles.css'));
for (const f of ['site.js', 'sim.js', 'hunter.js', 'glossary.js', 'account.js', 'xp-audio.js']) copyFileSync(join(root, 'src/client', f), join(dist, 'assets', f));
copyFileSync(join(root, 'src/physics/motion.mjs'), join(dist, 'assets/motion.js'));
mkdirSync(join(dist, 'assets/devices'), { recursive: true });
mkdirSync(join(dist, 'assets/brand'), { recursive: true });
for (const f of ['detect-mark.png', 'detect-word.png', 'detect-logo.png', 'favicon.png']) copyFileSync(join(root, 'src/brand', f), join(dist, 'assets/brand', f));
for (const p of Object.values(photos)) copyFileSync(join(root, 'src/devices', p.file), join(dist, 'assets/devices', p.file));
copyFileSync(join(root, 'src/physics/model.mjs'), join(dist, 'assets/physics.js'));

// Downloads for game engines: the physics model as one self-contained spec, plus the code and data separately.
mkdirSync(join(dist, 'downloads'), { recursive: true });
const physicsCode = readFileSync(join(root, 'src/physics/model.mjs'), 'utf8');
const round = (v, n = 4) => Math.round(v * 10 ** n) / 10 ** n;
const physicsData = {
  version: Physics.VERSION,
  units: { distance: 'cm', frequency: 'kHz', tau: 'microseconds', angle: 'radians' },
  reference: Physics.REF,
  targets: Object.fromEntries(Object.entries(Physics.TARGETS).map(([k, v]) => [k, { tau: v.tau, ferro: round(v.ferro), refDepth: v.refDepth, k: round(v.k, 5), nl: v.nl, en: v.en }])),
  soils: Physics.SOILS,
  detectors: models.filter((m) => m.family !== 'hunter').map((m) => ({
    slug: m.slug, name: m.name, sensitivity: [0, m.sensMax], reactivity: [m.reactMin ?? 0, m.reactMax], ironVolume: [0, m.ironMax || 5],
    coils: m.coils.map((c) => ({ id: c.id, name: c.en, lengthCm: c.l, widthCm: c.w, radiusCm: (c.l + c.w) / 4 })),
    frequencies: m.frequencies || (m.fmf ? { fmfMaxKHz: m.fmf, fmfMaxHF2KHz: m.fmfHF2, monoKHz: m.mono, monoHF2KHz: m.monoHF2 } : m.monoFreq),
    programs: m.programs.map(({ nl, ...p }) => p),
  })),
  fmfRule: 'FMF uses two frequencies: [max(4, round(max/3.5)), max] kHz; ICON/ICON X "FMF" uses [4, 14, 28] kHz. FMF signal x1.08.',
};
const testDet = { freqs: [14], fmf: false, coilRadius: 14, height: 2, sensNorm: 1, reactNorm: 0.4, balance: 88, tracking: false, groundPro: false, saltReject: false, emi: 0, scanned: false };
const testRows = ['| Voorwerp | ID 4 kHz | ID 14 kHz | ID 40 kHz | Diepte 4 kHz | Diepte 14 kHz | Diepte 40 kHz |', '|---|---|---|---|---|---|---|'];
for (const k of Object.keys(Physics.TARGETS)) {
  const cells = [4, 14, 40].map((f) => Physics.evaluate({ ...testDet, freqs: [f] }, Physics.SOILS.clean, [{ type: k, x: 60, depth: 5 }], 60).id);
  const depths = [4, 14, 40].map((f) => Physics.maxDepth({ ...testDet, freqs: [f] }, Physics.SOILS.clean, k).toFixed(1));
  testRows.push(`| ${k} | ${cells.join(' | ')} | ${depths.join(' | ')} |`);
}
const mix = Physics.evaluate(testDet, Physics.SOILS.clean, [{ type: 'silver-coin', x: 60, depth: 12 }, { type: 'nail', x: 66, depth: 8 }], 60);
const coinOnly = Physics.evaluate(testDet, Physics.SOILS.clean, [{ type: 'silver-coin', x: 60, depth: 12 }], 60);
testRows.push('', `Maskering (14 kHz): zilveren munt op 12 cm alleen → ID ${coinOnly.id}; met spijker op 8 cm, 6 cm ernaast → ID ${mix.id}.`);
testRows.push(`Bodemwaarde na balanceren: schone grond ${Physics.groundValue(Physics.SOILS.clean, testDet)}, gemineraliseerd ${Physics.groundValue(Physics.SOILS.mineral, testDet)}, nat zoutstrand ${Physics.groundValue(Physics.SOILS.salt, testDet)}.`);
testRows.push(`Zilveren munt, gemineraliseerde grond: balans 88 → ${Physics.maxDepth(testDet, Physics.SOILS.mineral, 'silver-coin').toFixed(1)} cm, balans 80 → ${Physics.maxDepth({ ...testDet, balance: 80 }, Physics.SOILS.mineral, 'silver-coin').toFixed(1)} cm.`);
const spec = readFileSync(join(root, 'src/physics/spec-template.md'), 'utf8')
  .replace('{{VERSION}}', Physics.VERSION).replace('{{DATE}}', UPDATED)
  .replace('{{DATA}}', JSON.stringify(physicsData, null, 2))
  .replace('{{CODE}}', physicsCode.trim())
  .replace('{{TESTS}}', testRows.join('\n'));
writeFileSync(join(dist, 'downloads/xp-detector-fysica-model.md'), spec);
writeFileSync(join(dist, 'downloads/xp-detector-physics.mjs'), physicsCode);
writeFileSync(join(dist, 'downloads/xp-detector-data.json'), JSON.stringify(physicsData, null, 2));
copyFileSync(join(root, 'src/physics/motion.mjs'), join(dist, 'downloads/xp-detector-motion.mjs'));
writeFileSync(join(dist, 'assets/hero.svg'), heroArt.replace('<svg class="hero-art"', '<svg xmlns="http://www.w3.org/2000/svg"'));
writeFileSync(join(dist, 'assets/favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10" fill="#222223"/><path d="M12 10h10a14 14 0 0 1 0 28H12z" fill="none" stroke="#a9c47f" stroke-width="4"/><path d="M17 17h5a7 7 0 0 1 0 14h-5z" fill="none" stroke="#a9c47f" stroke-width="4"/></svg>');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrJson = (o) => esc(JSON.stringify(o));
const link = (key, lang) => (key.startsWith('sim:') ? paths.sim(key.slice(4))[lang] : paths[key][lang]);

function layout({ lang, title, desc, path, alt, current, body, scripts = [] }) {
  const L = t[lang];
  const other = lang === 'nl' ? 'en' : 'nl';
  const navItems = [
    ['home', L.navHome], ['devices', L.navDevices], ['knowledge', L.navKnowledge], ['account', L.navAccount],
  ];
  const shareUrl = SITE + path;
  const enc = encodeURIComponent;
  const shareLinks = [
    ['WhatsApp', '☎', `https://wa.me/?text=${enc(L.shareLine + '\n' + shareUrl)}`],
    ['Telegram', '➤', `https://t.me/share/url?url=${enc(shareUrl)}&text=${enc(L.shareLine)}`],
    ['Facebook', 'f', `https://www.facebook.com/sharer/sharer.php?u=${enc(shareUrl)}`],
    ['X (Twitter)', '𝕏', `https://twitter.com/intent/tweet?url=${enc(shareUrl)}&text=${enc(L.shareLine)}`],
    ['LinkedIn', 'in', `https://www.linkedin.com/sharing/share-offsite/?url=${enc(shareUrl)}`],
    ['Reddit', '↗', `https://www.reddit.com/submit?url=${enc(shareUrl)}&title=${enc(L.shareLine)}`],
    [L.email, '✉', `mailto:?subject=${enc(L.shareLine)}&body=${enc(L.shareLine + '\n' + shareUrl)}`],
  ];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" href="/assets/brand/favicon.png" type="image/png">
<link rel="alternate" hreflang="nl" href="${SITE}${lang === 'nl' ? path : alt}">
<link rel="alternate" hreflang="en" href="${SITE}${lang === 'en' ? path : alt}">
<link rel="preload" href="/assets/fonts/poppins-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/poppins-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/styles.css">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
</head>
<body>
<div class="topbar"><div class="wrap topbar-in"><span class="t1">${icons.check}${esc(L.usp1)}</span><span class="t2">${icons.check}${esc(L.usp2)}</span><span class="t3">${icons.check}${esc(L.usp3)}</span></div></div>
<header class="site-header">
<div class="wrap header-in">
<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav">${icons.menu}<span>${esc(L.menu)}</span></button>
<a class="logo" href="${paths.home[lang]}" aria-label="Detect ${esc(L.tagline)}">${logo(esc(L.tagline))}</a>
<div class="header-actions">
<a class="lang-switch" href="${alt}" hreflang="${other}" lang="${other}" aria-label="${esc(L.switchLang)}">${icons.globe}<span class="ls-short">${L.switchShort}</span></a>
<a class="icon-link" href="${paths.account[lang]}" aria-label="${esc(L.navAccount)}">${icons.user}<span>${esc(L.navAccount)}</span></a>
<button class="btn-share" type="button" data-share-open>${icons.share}<span>${esc(L.share)}</span></button>
</div>
</div>
<nav id="main-nav" class="main-nav" aria-label="Menu"><div class="wrap"><ul>
${navItems.map(([k, label]) => `<li><a href="${paths[k][lang]}"${current === k ? ' aria-current="page"' : ''}>${esc(label)}</a></li>`).join('\n')}
</ul></div></nav>
</header>
${body}
<footer class="site-footer"><div class="wrap">
<div class="footer-main">
<a class="logo" href="${paths.home[lang]}">${logo(esc(L.tagline))}</a>
<nav class="footer-nav" aria-label="Footer">
<a href="${paths.privacy[lang]}">${esc(L.footerLegal)}</a>
<a href="${paths.contact[lang]}">${esc(L.footerContact)}</a>
<button type="button" data-analytics-open aria-expanded="false" aria-controls="analytics-consent">${esc(L.footerCookies)}</button>
<button class="btn-share" type="button" data-share-open>${icons.share}<span>${esc(L.share)}</span></button>
</nav>
</div>
<p class="footer-text">${esc(L.footerText)}</p>
<div class="footer-bottom"><span>${esc(L.footerCopy)} · <a href="https://www.detect.nl/">detect.nl</a></span><span>${esc(L.version)} <span class="tag">Beta</span> · ${esc(L.updated)} <time datetime="${UPDATED}">${UPDATED}</time></span></div>
</div></footer>
<aside id="analytics-consent" class="consent" aria-labelledby="consent-title" hidden>
<span class="consent-logo">${mark}</span>
<h2 id="consent-title">${esc(L.consentTitle)}</h2>
<p>${esc(L.consentText)} <a href="${paths.privacy[lang]}">${esc(L.consentPrivacy)}</a></p>
<div class="consent-actions"><button type="button" class="consent-decline" data-analytics-choice="denied">${esc(L.decline)}</button><button type="button" class="consent-accept" data-analytics-choice="granted">${esc(L.accept)}</button></div>
</aside>
<dialog id="share-dialog" class="share-dialog" aria-labelledby="share-title" data-copied="${esc(L.copied)}">
<div class="share-head"><span class="logo-mark">${mark}</span><h2 id="share-title">${esc(L.shareTitle)}</h2><button type="button" class="share-close" data-share-close aria-label="${esc(L.close)}">${icons.close}</button></div>
<p>${esc(L.shareText)}</p>
<p class="share-what">${esc(L.sharing)} <b>${esc(L.shareLine)}</b></p>
<button type="button" id="share-native" class="btn btn-dark btn-plain share-native" hidden>${esc(L.shareNative)}</button>
<div class="share-grid">
${shareLinks.map(([n, i, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener"><i>${i}</i>${esc(n)}</a>`).join('\n')}
<button type="button" id="share-copy"><i>⧉</i>${esc(L.copyLink)}</button>
</div>
<div class="share-manual" hidden><label for="share-url">${esc(L.copyManual)}</label><input id="share-url" readonly value=""></div>
<p class="share-status" id="share-status" role="status"></p>
</dialog>
<script src="/assets/site.js" type="module"></script>
${scripts.map((s) => `<script src="/assets/${s}" type="module"></script>`).join('\n')}
</body>
</html>`;
}

// ---------- home ----------
function home(lang) {
  const L = t[lang];
  const card = (m) => {
    const meta = m.family === 'hunter' ? L.liveTrace : `${L.modes(m.modes)} – ${L.coils(m.coilCount)}`;
    return `<a class="device-card" href="${paths.sim(m.slug)[lang]}" data-device="${m.slug}">
<div class="device-info"><p class="device-badge">${esc(m.badge)}</p><h3>${esc(m.name)}</h3><p class="device-meta">${esc(meta)}</p><span class="btn btn-orange btn-sm">${esc(L.simulator)} <span class="btn-ic">${icons.arrow}</span></span></div>
<div class="device-media">${photos[m.slug] ? photoImg(m.slug, esc(m.name), 'device-photo') : deviceArt(m.art)}</div></a>`;
  };
  const groups = L.groups.map(([title, intro, slugs], gi) => `<section class="brand-block" aria-labelledby="group-${gi}">
<div class="brand-head"><h2 class="section-title" id="group-${gi}"><span class="xp-badge">XP</span>${esc(title)}</h2><p>${esc(intro)}</p></div>
<div class="device-grid">
${slugs.map((s) => card(models.find((m) => m.slug === s))).join('\n')}
</div>
</section>`).join('\n');
  const body = `<main class="wrap page" id="main">
<section class="hero" aria-labelledby="hero-title">
<div class="hero-text"><p class="eyebrow">${esc(L.heroEyebrow)}</p><h1 id="hero-title">${esc(L.heroTitle)}</h1><p class="hero-lead">${esc(L.heroText)}</p><a class="btn btn-orange" href="#devices">${esc(L.heroCta)} <span class="btn-ic">${icons.arrow}</span></a></div>
</section>
<div id="devices" class="devices">
${groups}
</div>
<section class="why" aria-labelledby="why-title"><h2 id="why-title">${esc(L.whyTitle)}</h2><p>${esc(L.why1)}</p><p>${esc(L.why2)}</p><p class="sign">— ${esc(L.whySign)}</p></section>
<section class="panel faq" aria-labelledby="faq-title"><h2 id="faq-title">${esc(L.faqTitle)}</h2>
${L.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>
<p class="note">${esc(L.note)}</p>
<section class="panel quick" aria-labelledby="quick-title"><div class="quick-head"><h2 id="quick-title">${esc(L.quickTitle)}</h2><a href="${paths.contact[lang]}">${esc(L.quickLink)}</a></div>
<div class="quick-grid">${L.quick.map(([h, p, k]) => `<a class="quick-tile" href="${link(k, lang)}"><strong>${esc(h)}</strong><span>${esc(p)}</span></a>`).join('')}</div>
</section>
</main>`;
  const path = paths.home[lang];
  return layout({ lang, title: L.homeTitle, desc: L.homeDesc, path, alt: paths.home[lang === 'nl' ? 'en' : 'nl'], current: 'home', body });
}

// ---------- simulator ----------
function simLabels(L) {
  const keys = ['toneMode', 'groundMode', 'groundStandard', 'tracking', 'notchRanges', 'notchHint', 'program', 'coil', 'sensitivity', 'disc', 'discOff', 'ironVol', 'reactivity', 'frequency', 'tones', 'audioResponse', 'audioType', 'volume', 'groundBalance', 'notch', 'notchNone', 'xyZoom', 'toneNames', 'coilNote', 'pinpoint', 'allMetal', 'factory', 'saveLocal', 'loadLocal', 'print', 'savedLocal', 'loadedLocal', 'noLocal', 'scenarios', 'zone', 'depthLabels', 'targetId', 'startSweep', 'stopSweep', 'soundOn', 'soundOff', 'soils', 'levels', 'statusIdle', 'statusSignal', 'statusWeak', 'statusNone', 'statusBalanced', 'statusFiltered', 'statusNoisy', 'statusScale', 'targets', 'saveName', 'savedProgram', 'xyTitle', 'threshold', 'handStart', 'handStop', 'pitchTone', 'silencer'];
  const o = Object.fromEntries(keys.map((k) => [k, L[k]]));
  o.statusGround = L.statusGround('{v}');
  o.statusScanned = L.statusScanned('{c}');
  return o;
}

function sim(lang, m) {
  const L = t[lang];
  const path = paths.sim(m.slug)[lang];
  const alt = paths.sim(m.slug)[lang === 'nl' ? 'en' : 'nl'];
  const intro = modelText[m.slug][lang].intro;
  const head = `<div class="sim-head"><nav class="crumbs" aria-label="Breadcrumb"><a href="${paths.home[lang]}">Home</a> / ${esc(L.crumbSim)}</nav>
<div class="basis"><small>${esc(L.basisLabel)}</small><b>${esc(m.basis[lang])}</b></div>
<h1>${esc(L.simTitle(m.name))}</h1><p class="lead">${esc(intro)}</p></div>`;
  if (m.family === 'hunter') return hunter(lang, m, head, path, alt);
  const ex = explain[m.family];
  const levels = m.levels ? `<div class="levels" role="group" aria-label="Level"><button type="button" class="chip" data-level="1" aria-pressed="true">${esc(L.levelBeginner)}</button><button type="button" class="chip" data-level="2" aria-pressed="false">${esc(L.levelAdvanced)}</button><button type="button" class="chip" data-level="3" aria-pressed="false">${esc(L.levelExpert)}</button></div><p class="level-hint">${esc(L.levelHint)}</p>` : '';
  const palette = Object.keys(targetIcons).map((k) => `<button type="button" data-target="${k}" aria-pressed="false" aria-label="${esc(L.targets[k])}" title="${esc(L.targets[k])}">${targetIcons[k]}</button>`).join('');
  const body = `<main class="wrap page" id="main">
${head}
${levels}
<div id="lab" class="lab" data-lang="${lang}" data-model="${attrJson(m)}" data-labels="${attrJson(simLabels(L))}" data-icons="${attrJson(targetIcons)}">
<section class="panel settings" aria-labelledby="settings-title">${photos[m.slug] ? (() => { const p = photos[m.slug]; const [x, y, w, h] = p.lcd; return `<div class="dev-photo">${photoImg(m.slug, esc(m.name))}<div class="dev-lcd" aria-hidden="true" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%;--bg:${p.bg};--fg:${p.fg}"><b id="dev-id">--</b></div></div>`; })() : ''}<h2 id="settings-title">${esc(L.settingsTitle)}</h2>
<div id="settings"></div>
<div class="set-buttons"><button type="button" class="chip" id="btn-factory">${esc(L.factory)}</button><button type="button" class="chip" id="btn-save-local">${esc(L.saveLocal)}</button><button type="button" class="chip" id="btn-load-local">${esc(L.loadLocal)}</button><button type="button" class="chip" id="btn-print">${esc(L.print)}</button></div>
<p class="set-msg" id="set-msg" role="status"></p>
</section>
<section class="panel field-panel" aria-labelledby="field-title">
<div class="field-head"><h2 id="field-title">${esc(L.fieldTitle)}</h2><label class="sr-only" for="scenario">Scenario</label><select id="scenario">${Object.entries(L.scenarios).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
<div class="field-wrap" id="field-wrap"><canvas id="field" width="940" height="460" tabindex="0" aria-label="${esc(L.fieldTitle)}"></canvas><div class="lcd" aria-live="polite"><b id="lcd-id">--</b><small>${esc(L.targetId)}</small><i id="lcd-bars" class="lcd-bars"></i></div><div class="speed-live"><small>${esc(L.speedLive)}</small> <b id="speed-live">0,0 m/s</b></div>${m.xy ? `<canvas id="xy" class="xy" width="264" height="264" aria-label="${esc(L.xyTitle)}"></canvas><span class="xy-label">XY</span>` : ''}</div>
<div class="field-actions"><button type="button" class="chip primary" id="btn-hand" aria-pressed="false">${esc(L.handStart)}</button><button type="button" class="chip" id="btn-sweep" aria-pressed="false">${esc(L.startSweep)}</button><button type="button" class="chip" id="btn-ground">${esc(L.groundBtn)}</button><button type="button" class="chip" id="btn-noise">${esc(L.noiseBtn)}</button><button type="button" class="chip" id="btn-sound" aria-pressed="true">${esc(L.soundOn)}</button><button type="button" class="chip" id="btn-remove" disabled>${esc(L.removeBtn)}</button><button type="button" class="chip" id="btn-clear">${esc(L.clearBtn)}</button></div>
<p class="hint"><b>${esc(L.handHint)}</b></p>
<p class="hint">${esc(L.paletteHint)}</p>
<div class="palette" id="palette">${palette}</div>
<p class="hint">${esc(L.keyboardHint)}</p>
<div class="field-controls">
<div class="set"><label for="soil">${esc(L.soil)}</label><select id="soil">${Object.entries(L.soils).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
<div class="set"><label for="height">${esc(L.coilHeight)} <output id="height-out">2</output></label><input type="range" id="height" min="0" max="15" step="1" value="2"></div>
<div class="set"><label for="speed">${esc(L.sweepSpeed)} <output id="speed-out">3</output></label><input type="range" id="speed" min="1" max="10" step="1" value="3"></div>
<div class="set"><label for="emi">${esc(L.emi)} <output id="emi-out">1</output></label><input type="range" id="emi" min="0" max="10" step="1" value="1"></div>
</div>
<p class="status" id="status">${esc(L.statusIdle)}</p>
<div class="meters">${L.meters.map((name, i) => `<div class="meter" id="meter-${i}"><span>${esc(name)}</span><b>–</b><i></i></div>`).join('')}</div>
</section>
</div>
<div class="save-row"><button type="button" class="btn btn-dark btn-plain" id="btn-save-program">${esc(L.saveProgram)}</button><p id="save-msg" role="status"></p></div>
<section class="panel explain" aria-labelledby="explain-title"><h2 id="explain-title">${esc(L.explainTitle)}</h2>
<div class="explain-grid">${ex[lang].map(([h, p]) => `<article><h3>${esc(h)}</h3><p>${esc(p)}</p></article>`).join('')}</div>
<h2>${esc(L.exercisesTitle)}</h2><ol>${ex.ex[lang].map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
<h2>${esc(L.physicsTitle)}</h2><p>${esc(L.physicsText)}</p>
<p class="src">${esc(m.name)} · ${esc(m.basis[lang])}</p><p class="src">${esc(L.simplified)} <a href="${paths.knowledge[lang]}#developers">${esc(L.physicsDownload)}</a></p>
</section>
<div class="sim-notes"><aside class="warn"><h2>${esc(L.disclaimerTitle)}</h2><p>${esc(L.disclaimerText)}</p></aside><aside class="gl-link"><a href="${paths.knowledge[lang]}">${esc(L.glossaryLink)} →</a></aside></div>
</main>`;
  return layout({ lang, title: L.simPageTitle(m.name), desc: intro, path, alt, current: 'devices', body, scripts: ['sim.js'] });
}

function hunter(lang, m, head, path, alt) {
  const L = t[lang];
  const sl = (id, label, min, max, val) => `<div class="set"><label for="h-${id}">${esc(label)} <output id="h-${id}-out">${val}</output></label><input type="range" id="h-${id}" data-h="${id}" min="${min}" max="${max}" step="1" value="${val}"></div>`;
  const labels = { examples: L.hunterExamples, depths: L.hunterDepths, pass: L.hunterPass, start: L.startSweep, stop: L.stopSweep, soundOn: L.soundOn, soundOff: L.soundOff, signal: L.statusSignal, weak: L.statusWeak, none: L.statusNone, scale: L.statusScale };
  const body = `<main class="wrap page" id="main">
${head}
<div class="hunter" id="hunter" data-lang="${lang}" data-labels="${attrJson(labels)}">
<section class="panel settings" aria-labelledby="hs-title"><h2 id="hs-title">${esc(L.hunterSettings)}</h2>
${sl('sens', L.hunterSens, 0, 99, 85)}${sl('react', L.hunterReact, 1, 3, 1)}${sl('iar', L.hunterIar, 0, 5, 0)}${sl('ground', L.hunterGround, 59, 95, 87)}${sl('audio', L.hunterAudio, 1, 4, 2)}${sl('threshold', L.hunterThreshold, 0, 20, 0)}${sl('channel', L.hunterChannel, 1, 14, 1)}
<div class="set"><label for="h-mineral">${esc(L.hunterMineral)}</label><select id="h-mineral"><option value="low">${esc(L.hunterMinLow)}</option><option value="high">${esc(L.hunterMinHigh)}</option></select></div>
${sl('emi', L.emi, 0, 5, 0)}
</section>
<section class="panel field-panel" aria-labelledby="ht-title">
<div class="field-head"><h2 id="ht-title">${esc(L.hunterTrace)}</h2><label class="sr-only" for="h-example">${esc(L.hunterExample)}</label><select id="h-example">${Object.entries(L.hunterExamples).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
<div class="trace-wrap"><canvas id="trace" width="940" height="420" aria-label="${esc(L.hunterTrace)}"></canvas></div>
<div class="field-actions"><button type="button" class="chip primary" id="h-sweep">${esc(L.startSweep)}</button><button type="button" class="chip" id="h-sound" aria-pressed="true">${esc(L.soundOn)}</button></div>
<p class="status" id="h-status">${esc(L.hunterIdle)}</p>
</section>
</div>
<div class="sim-notes"><aside class="warn"><h2>${esc(L.disclaimerTitle)}</h2><p>${esc(L.disclaimerText)}</p></aside><aside class="gl-link"><a href="${paths.knowledge[lang]}">${esc(L.glossaryLink)} →</a></aside></div>
</main>`;
  return layout({ lang, title: L.simPageTitle(m.name), desc: L.hunterIntro, path, alt, current: 'devices', body, scripts: ['hunter.js'] });
}

// ---------- knowledge ----------
function knowledge(lang) {
  const L = t[lang];
  const cats = Object.keys(glossaryCats);
  const sections = cats.map((c) => {
    const terms = glossary.filter((g) => g[0] === c);
    return `<section class="gl-section" id="cat-${c}" aria-labelledby="h-${c}"><h2 id="h-${c}">${esc(glossaryCats[c][lang])}</h2><div class="gl-grid">${terms.map((g) => {
      const [term, text, altTerm] = lang === 'nl' ? [g[1], g[2], g[3]] : [g[3], g[4], g[1]];
      return `<article class="panel term" data-search="${esc((term + ' ' + altTerm + ' ' + g[5] + ' ' + text).toLowerCase())}"><h3>${esc(term)}</h3><p class="alt">${esc(altTerm)}</p><p>${esc(text)}</p><p class="aka"><b>${esc(L.alsoKnown)}</b> ${esc(g[5])}</p></article>`;
    }).join('')}</div></section>`;
  }).join('\n');
  const body = `<main class="wrap page" id="main">
<section class="gl-head" aria-labelledby="gl-title"><h1 id="gl-title">${esc(L.knowledgeTitle)}</h1><p>${esc(L.knowledgeIntro)}</p></section>
<section class="panel search" aria-label="${esc(L.searchLabel)}"><label for="gl-search">${esc(L.searchLabel)}</label><input id="gl-search" type="search" placeholder="${esc(L.searchPlaceholder)}" autocomplete="off"><p class="count" id="gl-count" data-tpl="${esc(L.termsCount('{n}'))}" data-none="${esc(L.noResults)}">${esc(L.termsCount(glossary.length))}</p>
<nav class="cat-chips" aria-label="Categories">${cats.map((c) => `<a class="chip" href="#cat-${c}">${esc(glossaryCats[c][lang])}</a>`).join('')}</nav></section>
${sections}
<section class="gl-section panel" id="developers" aria-labelledby="dev-title"><h2 id="dev-title">${esc(L.devTitle)}</h2><p>${esc(L.devText)}</p><ul class="downloads"><li><a href="/downloads/xp-detector-fysica-model.md" download>${esc(L.devSpec)}</a></li><li><a href="/downloads/xp-detector-physics.mjs" download>${esc(L.devCode)}</a></li><li><a href="/downloads/xp-detector-data.json" download>${esc(L.devData)}</a></li><li><a href="/downloads/xp-detector-motion.mjs" download>${lang === 'nl' ? 'Bewegingsfilter (signaal in de tijd, reactiviteit, overshoot) – JavaScript' : 'Motion filter (time-domain signal, reactivity, overshoot) – JavaScript'}</a></li></ul></section>
<section class="gl-section"><h2>${esc(L.sourcesTitle)}</h2><ul class="sources">${models.map((m) => `<li><a href="${paths.sim(m.slug)[lang]}">${esc(m.name)}</a></li>`).join('')}</ul></section>
</main>`;
  return layout({ lang, title: L.knowledgePageTitle, desc: L.knowledgeIntro, path: paths.knowledge[lang], alt: paths.knowledge[lang === 'nl' ? 'en' : 'nl'], current: 'knowledge', body, scripts: ['glossary.js'] });
}

// ---------- account ----------
function account(lang) {
  const L = t[lang];
  const body = `<main class="wrap page account" id="main">
<section class="panel account-panel"><h1>${esc(L.accountTitle)}</h1><p style="font-size:15.4px">${esc(L.accountIntro)}</p>
<div class="account-grid">
<form class="panel form tinted" data-soon novalidate><h2>${esc(L.register)}</h2>
<label for="r-name">${esc(L.displayName)}</label><input id="r-name" name="name" autocomplete="nickname">
<label for="r-email">${esc(L.emailLabel)}</label><input id="r-email" name="email" type="email" autocomplete="email">
<label for="r-pass">${esc(L.password)}</label><input id="r-pass" name="password" type="password" minlength="10" autocomplete="new-password">
<p><a href="${paths.privacy[lang]}">${esc(L.privacy)}</a></p>
<button class="btn btn-dark btn-plain" type="submit">${esc(L.register)}</button><p class="form-msg" role="status"></p></form>
<form class="panel form" data-soon novalidate><h2>${esc(L.signIn)}</h2>
<label for="s-email">${esc(L.emailLabel)}</label><input id="s-email" name="email" type="email" autocomplete="email">
<label for="s-pass">${esc(L.passwordShort)}</label><input id="s-pass" name="password" type="password" autocomplete="current-password">
<button class="btn btn-dark btn-plain" type="submit">${esc(L.signIn)}</button><p class="form-msg" role="status"></p></form>
</div>
<section class="programs" id="programs" data-lang="${lang}" data-soon="${esc(L.accountSoon)}" data-empty="${esc(L.noPrograms)}" data-open="${esc(L.open)}" data-remove="${esc(L.remove)}" data-prefix="${lang === 'en' ? '/en' : ''}"><h2>${esc(L.myPrograms)}</h2><ul class="program-list" id="program-list"></ul></section>
</section>
</main>`;
  return layout({ lang, title: L.accountPageTitle, desc: L.accountIntro, path: paths.account[lang], alt: paths.account[lang === 'nl' ? 'en' : 'nl'], current: 'account', body, scripts: ['account.js'] });
}

function contact(lang) {
  const L = t[lang];
  const body = `<main class="wrap page simple" id="main"><h1>${esc(L.contactTitle)}</h1>
<div class="account-grid"><div class="panel form tinted"><h2>${esc(L.contactTitle)}</h2><p>${esc(L.contactIntro)}</p><a class="btn btn-orange" href="https://www.detect.nl/nl/service/">${esc(L.contactService)} <span class="btn-ic">${icons.arrow}</span></a></div>
<div class="panel"><p>${esc(L.contactShop)}</p><a class="btn btn-green" href="https://www.detect.nl/">${esc(L.contactShopLink)} <span class="btn-ic">${icons.arrow}</span></a></div></div>
</main>`;
  return layout({ lang, title: L.contactPageTitle, desc: L.contactIntro, path: paths.contact[lang], alt: paths.contact[lang === 'nl' ? 'en' : 'nl'], current: '', body });
}

function privacy(lang) {
  const L = t[lang];
  const body = `<main class="wrap page simple" id="main"><h1>${esc(L.privacyTitle)}</h1><div class="panel">${L.privacyText.map((p) => `<p>${esc(p)}</p>`).join('')}</div></main>`;
  return layout({ lang, title: L.privacyPageTitle, desc: L.privacyText[0], path: paths.privacy[lang], alt: paths.privacy[lang === 'nl' ? 'en' : 'nl'], current: '', body });
}

function redirect(to, lang) {
  const L = t[lang];
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(L.redirectNote)}</title><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"><script>location.replace(${JSON.stringify(to)})</script></head><body><p>${esc(L.redirectNote)} <a href="${to}">${esc(L.backHome)}</a></p></body></html>`;
}

// ---------- write everything ----------
for (const lang of ['nl', 'en']) {
  write(paths.home[lang], home(lang));
  for (const m of models) write(paths.sim(m.slug)[lang], sim(lang, m));
  write(paths.knowledge[lang], knowledge(lang));
  write(paths.account[lang], account(lang));
  write(paths.contact[lang], contact(lang));
  write(paths.privacy[lang], privacy(lang));
}
// Old addresses from the original site: German goes to the Dutch home page, non-XP simulators to the XP list.
write('/de/', redirect('/', 'nl'));
write('/nl/', redirect('/', 'nl'));
write('/en/simulator/garrett-ace-apex/', redirect('/en/#devices', 'en'));
write('/simulator/', redirect('/#devices', 'nl'));
write('/en/simulator/', redirect('/en/#devices', 'en'));
writeFileSync(join(dist, '404.html'), readFileSync(join(dist, 'index.html')));
console.log('Built', dist);
