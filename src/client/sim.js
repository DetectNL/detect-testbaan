// Detect XP Simulator – test field, audio and XY display on top of the shared physical model (physics.js).
import * as P from './physics.js';
import * as Mo from './motion.js';
(() => {
  const root = document.getElementById('lab');
  if (!root) return;
  const M = JSON.parse(root.dataset.model);
  const L = JSON.parse(root.dataset.labels);
  const ICONS = JSON.parse(root.dataset.icons);
  const lang = root.dataset.lang;
  const fam = M.family;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (v) => (Math.round(v * 10) / 10).toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-GB');

  // ---------- targets (simulated values) ----------
  const TARGETS = {
    'silver-coin': { px: 22 }, 'copper-coin': { px: 22 }, 'gold-ring': { px: 22 }, 'bronze-buckle': { px: 24 },
    'lead-ball': { px: 18 }, nugget: { px: 16 }, foil: { px: 20 }, cap: { px: 20 }, nail: { px: 26 }, horseshoe: { px: 30 },
  };
  const SCENARIO_SOIL = { meadow: 'clean', field: 'variable', forest: 'clean', beach: 'salt', gold: 'mineral' };
  const TONE_OPTS = {
    icon: ['2', '3', '4', '5', 'pitch'],
    orx: ['2', '3', 'pitch'],
    deus: ['2', '3', '4', '5', 'full', 'pitch'],
    deus2: ['2', '3', '4', '5', 'full', 'pitch', 'pitch2'],
  }[fam];
  const BANDS = {
    '2': { breaks: [], hz: [202, 717] },
    '3': { breaks: [76], hz: [202, 518, 644] },
    '4': { breaks: [76, 84], hz: [161, 518, 644, 725] },
    '5': { breaks: [35, 60, 84], hz: [161, 350, 518, 644, 725] },
  };
  const SPAN_CM = 120; // field width
  const DEPTH_CM = 45; // visible depth

  // ---------- state ----------
  const program = (id) => M.programs.find((p) => p.id === id) || M.programs[0];
  const coilOf = (id) => M.coils.find((c) => c.id === id) || M.coils[0];
  let s = {};
  const env = { scenario: 'meadow', soil: 'clean', height: 2, speed: 3, emi: 1, scanned: false, channel: 1, level: 1, sound: true };
  let targets = [];
  let selected = -1;

  function factoryFreq(p, coil) {
    if (fam === 'icon') return 'fmf';
    if (fam === 'deus2') {
      if (p.max === null) return coil.kind === 'hf2' ? '13' : '16.5';
      return 'fmf-' + p.max;
    }
    return String(p.freq[coil.kind] ?? p.freq.x35 ?? M.monoFreq[coil.kind][0]);
  }
  function freqOptions() {
    const coil = coilOf(s.coil), p = program(s.program);
    if (fam === 'icon') return M.frequencies.map((f) => [String(f), f === 'fmf' ? 'FMF' : f + ' kHz']);
    if (fam === 'deus2') {
      if (p.max === null) return (coil.kind === 'hf2' ? M.monoHF2 : M.mono).map((f) => [String(f), fmt(f) + ' kHz']);
      return M.fmf.map((f, i) => ['fmf-' + f, 'FMF · ' + (coil.kind === 'hf2' ? M.fmfHF2[i] : f) + ' kHz']);
    }
    const list = [...new Set([...(M.monoFreq[coil.kind] || M.monoFreq.x35), Number(factoryFreq(p, coil))])].sort((a, b) => a - b);
    return list.map((f) => [String(f), fmt(f) + ' kHz']);
  }
  function preset(pid, coilId) {
    const p = program(pid);
    const coil = coilOf(coilId || (s.coil ?? M.coils[0].id));
    const base = {
      program: p.id, coil: coil.id, sens: p.sens, disc: p.disc ?? 0, all: p.disc === null, iron: p.iron ?? 3,
      react: p.react, tone: p.tone, audio: p.audio, type: p.type || 'square', ground: 'standard', tracking: false,
      balance: p.balance ?? 88, notch: (p.notch || []).map((r) => [...r]), zoom: 6, pin: false, freq: factoryFreq(p, coil),
      tones: p.tones && p.tones.length ? [...p.tones] : null,
      thr: p.thr ?? 0, volume: s.volume ?? 7,
    };
    if (fam === 'deus') { base.sil = p.sil ?? 0; base.pitchHz = p.pitchHz ?? 362; }
    if (fam === 'deus2') { base.iron = p.iron ?? 7; base.sil = p.sil ?? 0; base.bcaps = p.bcaps ?? 0; base.pitchHz = p.pitchHz ?? 362; }
    return base;
  }

  // ---------- settings panel ----------
  const settingsEl = $('#settings');
  const ironMax = M.ironMax || 5;
  const notchText = () => s.notch.map(([a, b]) => (a === b ? String(a) : a + '-' + b)).join(', ');
  function iconControls() {
    const p = program(s.program);
    const freqs = p.beach ? ['fmf'] : M.frequencies;
    return [
      { k: 'program', type: 'select', label: L.program, opts: M.programs.map((x) => [x.id, x[lang]]), lvl: 1 },
      { k: 'coil', type: 'select', label: L.coil, opts: M.coils.map((x) => [x.id, lang === 'nl' ? x.name : x.en]), lvl: 1, note: L.coilNote },
      { k: 'sens', type: 'range', label: L.sensitivity, min: 0, max: M.sensMax, step: 1, lvl: 1 },
      { k: 'react', type: 'range', label: L.reactivity, min: M.reactMin, max: M.reactMax, step: M.reactStep || 1, lvl: 1 },
      { k: 'disc', type: 'range', label: L.disc, min: p.beach ? 0 : M.discMin, max: 99, step: M.discStep, lvl: 1 },
      { k: 'iron', type: 'range', label: L.ironVol, min: 0, max: ironMax, step: 1, lvl: 1 },
      { k: 'freq', type: 'select', label: L.frequency, opts: freqs.map((x) => [String(x), x === 'fmf' ? 'FMF' : x + ' kHz']), lvl: 1 },
      { k: 'tone', type: 'select', label: L.toneMode, opts: ['2', '3', '5', 'pitch', 'full'].map((x) => [x, x === 'pitch' ? 'Pitch' : x === 'full' ? L.toneNames.full : x]), lvl: 1 },
      { k: 'audio', type: 'select', label: L.audioType, opts: Array.from({ length: M.audioMax }, (_, i) => [String(i + 1), String(i + 1)]), lvl: 1 },
      { k: 'ground', type: 'select', label: L.groundMode, opts: [['standard', L.groundStandard], ['pro', 'Pro']], lvl: 1 },
      { k: 'notch', type: 'notchText', label: L.notchRanges, lvl: 1 },
      { k: 'tracking', type: 'check', label: L.tracking, lvl: 1 },
      { k: 'all', type: 'check', label: L.allMetal, lvl: 1 },
      { k: 'volume', type: 'range', label: L.volume, min: 0, max: 10, step: 1, lvl: 1 },
      { k: 'pin', type: 'check', label: L.pinpoint, lvl: 1 },
    ];
  }
  function controls() {
    if (fam === 'icon') return iconControls();
    const c = [];
    const lv = (n) => (M.levels ? n : 1);
    c.push({ k: 'program', type: 'select', label: L.program, opts: M.programs.map((p) => [p.id, p[lang]]), lvl: 1 });
    c.push({ k: 'coil', type: 'select', label: L.coil, opts: M.coils.map((x) => [x.id, lang === 'nl' ? x.name : x.en]), lvl: 1, note: L.coilNote });
    c.push({ k: 'sens', type: 'range', label: L.sensitivity, min: 0, max: M.sensMax, step: 1, lvl: 1 });
    if (fam !== 'icon' || M.frequencies.length > 1) c.push({ k: 'freq', type: 'select', label: L.frequency, opts: freqOptions(), lvl: lv(2) });
    c.push({ k: 'disc', type: 'range', label: L.disc, min: M.discMin, max: fam === 'icon' ? 40 : 99, step: M.discStep, lvl: lv(2) });
    c.push({ k: 'all', type: 'check', label: L.allMetal, lvl: lv(2) });
    c.push({ k: 'iron', type: 'range', label: L.ironVol, min: 0, max: ironMax, step: 1, lvl: lv(2) });
    c.push({ k: 'react', type: 'range', label: L.reactivity, min: M.reactMin ?? 0, max: M.reactMax, step: 0.5, lvl: lv(2) });
    c.push({ k: 'tone', type: 'select', label: L.tones, opts: TONE_OPTS.map((x) => [x, L.toneNames[x]]), lvl: lv(2) });
    c.push({ k: 'audio', type: 'range', label: L.audioResponse, min: 0, max: M.audioMax, step: 1, lvl: lv(3) });
    if (fam === 'deus2') c.push({ k: 'type', type: 'select', label: L.audioType, opts: [['pwm', 'PWM'], ['square', 'Square'], ['lowsquare', 'Low Square']], lvl: 3 });
    if (fam !== 'icon') c.push({ k: 'thr', type: 'range', label: L.threshold, min: 0, max: 20, step: 1, lvl: lv(3) });
    if (fam === 'deus') {
      c.push({ k: 'pitchHz', type: 'range', label: L.pitchTone, min: 150, max: 603, step: 1, lvl: 1 });
      c.push({ k: 'sil', type: 'range', label: L.silencer, min: -1, max: 4, step: 1, lvl: 1 });
    }
    if (fam === 'deus2') {
      c.push({ k: 'pitchHz', type: 'range', label: L.pitchTone, min: 150, max: 603, step: 1, lvl: 3 });
      c.push({ k: 'sil', type: 'range', label: L.silencer, min: -3, max: 7, step: 1, lvl: lv(3) });
      c.push({ k: 'bcaps', type: 'range', label: 'B.Caps', min: 0, max: 5, step: 1, lvl: lv(3) });
    }
    if (fam !== 'icon') c.push({ k: 'balance', type: 'range', label: L.groundBalance, min: 0, max: 99, step: 1, lvl: lv(3) });
    if (fam === 'deus2') c.push({ k: 'notch', type: 'notchText', label: L.notchRanges, lvl: lv(3) });
    if (M.xy) c.push({ k: 'zoom', type: 'range', label: L.xyZoom, min: 1, max: 10, step: 1, lvl: lv(2) });
    c.push({ k: 'volume', type: 'range', label: L.volume, min: 0, max: 10, step: 1, lvl: 1 });
    c.push({ k: 'pin', type: 'check', label: L.pinpoint, lvl: 1 });
    return c;
  }
  const valText = (k, v) => (k === 'disc' && s.all ? L.discOff : k === 'react' ? fmt(v) : String(fmt(v)));
  function renderSettings() {
    const html = controls().map((c) => {
      const id = 'set-' + c.k;
      const hide = c.lvl > env.level ? ' hidden' : '';
      if (c.type === 'select') {
        return `<div class="set" data-lvl="${c.lvl}"${hide}><label for="${id}">${c.label}</label><select id="${id}" data-k="${c.k}">${c.opts.map(([v, t]) => `<option value="${v}"${String(s[c.k]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>${c.note ? `<p class="small">${c.note}</p>` : ''}</div>`;
      }
      if (c.type === 'range') {
        return `<div class="set" data-lvl="${c.lvl}"${hide}><label for="${id}">${c.label} <output id="${id}-out">${valText(c.k, s[c.k])}</output></label><input type="range" id="${id}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${s[c.k]}"${c.k === 'disc' && s.all ? ' disabled' : ''}></div>`;
      }
      if (c.type === 'check') {
        return `<label class="check" data-lvl="${c.lvl}"${hide}><input type="checkbox" id="${id}" data-k="${c.k}"${s[c.k] ? ' checked' : ''}> ${c.label}</label>`;
      }
      return `<div class="set" data-lvl="${c.lvl}"${hide}><label for="set-notch">${c.label}</label><input type="text" class="notch-text" id="set-notch" inputmode="numeric" autocomplete="off" value="${notchText()}"><p class="small">${L.notchHint}</p></div>`;
    }).join('');
    settingsEl.innerHTML = html;
    settingsEl.querySelectorAll('input[type=range]').forEach((r) => window.paintRange && window.paintRange(r));
  }
  settingsEl.addEventListener('input', (e) => {
    const el = e.target;
    const k = el.dataset.k;
    if (!k) {
      if (el.id === 'set-notch') {
        s.notch = el.value.split(/[,;s]+/).map((part) => {
          const m = part.match(/^(d{1,2})(?:s*[-–]s*(d{1,2}))?$/);
          if (!m) return null;
          const a = Number(m[1]), b = m[2] === undefined ? a : Number(m[2]);
          return [Math.min(a, b), Math.max(a, b)];
        }).filter(Boolean);
        update();
      }
      return;
    }
    if (el.type === 'checkbox') s[k] = el.checked;
    else if (el.type === 'range') s[k] = Number(el.value);
    else s[k] = k === 'audio' ? Number(el.value) : el.value;
    if (k === 'program') { s = preset(s.program, s.coil); renderSettings(); }
    else if (k === 'coil') { s.freq = factoryFreq(program(s.program), coilOf(s.coil)); renderSettings(); }
    else if (k === 'all') renderSettings();
    else if (el.type === 'range') { const o = $('#' + el.id + '-out'); if (o) o.textContent = valText(k, s[k]); }
    if (k === 'tone' && fam !== 'deus' && s.tone !== program(s.program).tone) s.tones = null;
    if (k === 'program' || k === 'coil' || k === 'freq') motion = null;
    update();
  });

  // Levels (DEUS II)
  document.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => {
    env.level = Number(b.dataset.level);
    document.querySelectorAll('[data-level]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    settingsEl.querySelectorAll('[data-lvl]').forEach((row) => { row.hidden = Number(row.dataset.lvl) > env.level; });
  }));

  // ---------- physics (shared model) ----------
  function freqList() {
    const coil = coilOf(s.coil);
    const f = String(s.freq);
    if (f === 'fmf') return { freqs: [4, 14, 28], fmf: true };
    if (f.startsWith('fmf-')) {
      const nominal = Number(f.slice(4));
      const i = M.fmf.indexOf(nominal);
      const max = coil.kind === 'hf2' && i >= 0 ? M.fmfHF2[i] : nominal;
      return { freqs: [Math.max(4, Math.round(max / 3.5)), max], fmf: true };
    }
    return { freqs: [Number(f)], fmf: false };
  }
  function det() {
    const coil = coilOf(s.coil);
    const rMin = M.reactMin ?? 0;
    return {
      ...freqList(), coilRadius: (coil.l + coil.w) / 4, height: env.height,
      sensNorm: s.sens / M.sensMax, reactNorm: (s.react - rMin) / Math.max(1, M.reactMax - rMin),
      balance: s.balance, tracking: !!s.tracking, groundPro: s.ground === 'pro',
      saltReject: !!program(s.program).salt, emi: env.emi, scanned: env.scanned,
    };
  }
  const soilObj = () => P.SOILS[env.soil];
  const reachOf = (type) => P.maxDepth(det(), soilObj(), type);
  const zoneWidth = (type, d) => P.halfWidth(det(), soilObj(), type, d);
  const noiseRatio = (x = 60) => { const r = P.evaluate(det(), soilObj(), [], x); return r.noise / r.threshold; };
  function filtered(id) {
    if (s.pin) return false;
    if (s.notch.some(([a, b]) => id >= a && id <= b)) return 'notch';
    if (!s.all && id < s.disc) return 'iron';
    return false;
  }

  // ---------- audio ----------
  // Procedural detector audio in an AudioWorklet (xp-audio.js); falls back to a plain oscillator.
  let ac = null, node = null, fbOsc = null, fbGain = null;
  async function audioInit() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    try {
      await ac.audioWorklet.addModule(new URL('./xp-audio.js', import.meta.url));
      node = new AudioWorkletNode(ac, 'xp-audio', { numberOfInputs: 0, outputChannelCount: [2] });
      node.connect(ac.destination);
    } catch (e) {
      fbGain = ac.createGain(); fbGain.gain.value = 0; fbGain.connect(ac.destination);
      fbOsc = ac.createOscillator(); fbOsc.type = 'square'; fbOsc.connect(fbGain); fbOsc.start();
    }
  }
  function sendAudio(a) {
    if (!ac) return;
    const on = env.sound;
    const prof = audioProfile();
    const msg = { ...a, amp: on ? a.amp : 0, thrAmp: on ? a.thrAmp : 0, volume: (s.volume ?? 7) / 10, type: prof.wave, morph: prof.morph };
    if (node) node.port.postMessage(msg);
    else if (fbOsc) {
      const now = ac.currentTime;
      fbOsc.frequency.setTargetAtTime(msg.freq, now, 0.005);
      fbGain.gain.setTargetAtTime(msg.amp * msg.volume * 0.2, now, 0.006);
    }
  }
  const silence = () => sendAudio({ freq: 300, amp: 0, strength: 0, thrAmp: 0, thrFreq: 220, blank: 0 });
  // Tone mapping. Sources: ICON/ICON X manual (Full Tones: TID 30 = 350 Hz, TID 95 = 900 Hz; in Pitch the
  // iron tone goes LOWER as the target gets closer), ORX manual (coin: iron 120–200 Hz pitched, 2nd tone
  // 500 Hz, 3rd tone 725 Hz; gold/pitch: 120 Hz iron up to 1000 Hz). DEUS/DEUS II use the same family rules
  // where their own manual gives no numbers (assumption).
  function ironPitch(strength) { return 200 - 80 * clamp(strength, 0, 1); }
  function toneFor(id, strength, isIron) {
    const mode = s.tone;
    if (mode === 'full') return isIron ? ironPitch(strength) : 96 + 8.46 * id;
    if (mode === 'pitch' || mode === 'pitch2') {
      if (isIron) return ironPitch(strength);
      // DEUS II: pitch starts at the threshold tone (150–603 Hz, factory 362/391) and the tone range ends at 993 Hz
      const base = fam === 'deus2' || fam === 'deus' ? (s.pitchHz || 362) : 200, top = fam === 'deus2' || fam === 'deus' ? 993 : 1000;
      return base + Math.pow(strength, mode === 'pitch2' ? 0.6 : 0.8) * (top - base);
    }
    if (fam === 'deus' && BANDS[mode]) {
      // DEUS V6 factory table: tones 202/518/644/725/800 Hz, tone breaks 76/84/92 (tone break 1 = Discri)
      const n = Number(mode), all = s.tones && s.tones.length >= n ? s.tones : [202, 518, 644, 725, 800];
      if (isIron) return all[0];
      let idx = 1;
      for (const br of [76, 84, 92].slice(0, n - 2)) if (id >= br) idx++;
      return all[Math.min(idx, n - 1)];
    }
    if (fam === 'orx' && mode === '3') { if (isIron) return ironPitch(strength); return id >= 76 ? 725 : 500; }
    const b = BANDS[mode] || BANDS['3'];
    const hz = s.tones && s.tones.length === b.hz.length ? s.tones : b.hz;
    if (isIron) return hz[0];
    let idx = 1;
    for (const br of b.breaks) if (id >= br) idx++;
    return hz[Math.min(idx, hz.length - 1)];
  }
  // ICON / ICON X "Audio Type" 1..6 (manual table): sound, audio response, stereo morphing.
  const ICON_AUDIO = { 1: ['pwm', 0, 0], 2: ['square', 0, 0], 3: ['pwm', 0, 1], 4: ['pwm', 1, 0], 5: ['square', 1, 0], 6: ['pwm', 1, 1] };
  function audioProfile() {
    if (fam === 'icon') { const [wave, enh, morph] = ICON_AUDIO[Number(s.audio)] || ICON_AUDIO[1]; return { wave, resp: enh ? 0.75 : 0.2, morph }; }
    return { wave: s.type === 'pwm' || s.type === 'lowsquare' ? s.type : (fam === 'deus2' ? 'square' : 'pwm'), resp: clamp((Number(s.audio) || 0) / (M.audioMax || 5), 0, 1), morph: 0 };
  }

  // ---------- canvas ----------
  const wrap = $('#field-wrap');
  const cv = $('#field');
  const ctx = cv.getContext('2d');
  const xy = $('#xy');
  const xctx = xy ? xy.getContext('2d') : null;
  let W = 0, H = 0, dpr = 1, groundY = 0, pxCm = 1, pyCm = 1, bg = null;
  const imgs = {};
  for (const [k, svg] of Object.entries(ICONS)) {
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" '));
    im.onload = draw;
    imgs[k] = im;
  }
  function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  const SCN = {
    meadow: { sky: ['#bfdff4', '#eef6e6'], top: '#6f9e3e', blade: '#5f8a37', soil: ['#5a3e28', '#7d5534', '#a06e42'], speck: '#4a311f', flowers: true },
    field: { sky: ['#c9def0', '#f1efe2'], top: '#7a6a3a', blade: '#c9b25e', soil: ['#4d3524', '#6a4a30', '#8c6440'], speck: '#3b281a', furrows: true },
    forest: { sky: ['#a9c7b0', '#dfe9d9'], top: '#7d5a2e', blade: '#4f6f2e', soil: ['#3f2c1e', '#5c4029', '#7a5636'], speck: '#2f2016', leaves: true },
    beach: { sky: ['#b9dcf3', '#f3f1e4'], top: '#e0cc9d', blade: null, soil: ['#d2bd8f', '#b7a47c', '#9c8c6c'], speck: '#8a7a5c', water: true },
    gold: { sky: ['#d6e4ee', '#f6eadb'], top: '#a8693c', blade: '#9b8a4c', soil: ['#934f2c', '#a9603a', '#bd7a4c'], speck: '#6e3a1f', rocks: true },
  };
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = wrap.clientWidth;
    const cssH = Math.max(260, Math.round(cssW * 0.49));
    cv.style.height = cssH + 'px';
    W = cv.width = Math.round(cssW * dpr);
    H = cv.height = Math.round(cssH * dpr);
    groundY = Math.round(H * 0.22);
    pxCm = W / SPAN_CM;
    pyCm = (H - groundY) / DEPTH_CM;
    buildBg();
    draw();
  }
  function buildBg() {
    const sc = SCN[env.scenario];
    bg = document.createElement('canvas');
    bg.width = W; bg.height = H;
    const g = bg.getContext('2d');
    const r = rng(7 + env.scenario.length * 13);
    let gr = g.createLinearGradient(0, 0, 0, groundY);
    gr.addColorStop(0, sc.sky[0]); gr.addColorStop(1, sc.sky[1]);
    g.fillStyle = gr; g.fillRect(0, 0, W, groundY + 2);
    gr = g.createLinearGradient(0, groundY, 0, H);
    gr.addColorStop(0, sc.soil[0]); gr.addColorStop(0.5, sc.soil[1]); gr.addColorStop(1, sc.soil[2]);
    g.fillStyle = gr; g.fillRect(0, groundY, W, H - groundY);
    // texture
    g.fillStyle = sc.speck;
    for (let i = 0; i < W * H / (900 * dpr * dpr); i++) {
      g.globalAlpha = 0.15 + r() * 0.35;
      const x = r() * W, y = groundY + r() * (H - groundY);
      g.beginPath(); g.ellipse(x, y, (1 + r() * 3) * dpr, (1 + r() * 2.2) * dpr, r() * 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    // stones
    for (let i = 0; i < 18; i++) {
      const x = r() * W, y = groundY + 20 * dpr + r() * (H - groundY - 30 * dpr);
      g.fillStyle = sc.rocks ? 'rgba(240,236,228,.75)' : 'rgba(150,140,128,.55)';
      g.beginPath(); g.ellipse(x, y, (3 + r() * 6) * dpr, (2 + r() * 4) * dpr, r() * 3, 0, 7); g.fill();
    }
    // roots
    if (sc.blade && !sc.water) {
      g.strokeStyle = 'rgba(40,26,14,.35)'; g.lineWidth = 1.2 * dpr;
      for (let i = 0; i < 26; i++) {
        let x = r() * W, y = groundY;
        g.beginPath(); g.moveTo(x, y);
        for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 18 * dpr; y += (6 + r() * 12) * dpr; g.lineTo(x, y); }
        g.stroke();
      }
    }
    // top layer
    g.fillStyle = sc.top;
    g.beginPath(); g.moveTo(0, groundY + 8 * dpr);
    for (let x = 0; x <= W; x += 20 * dpr) g.lineTo(x, groundY - 2 * dpr + Math.sin(x / (37 * dpr)) * 2 * dpr);
    g.lineTo(W, groundY + 10 * dpr); g.lineTo(0, groundY + 12 * dpr); g.closePath(); g.fill();
    if (sc.water) {
      g.fillStyle = 'rgba(120,170,200,.55)'; g.fillRect(W * 0.72, groundY - 4 * dpr, W * 0.28, 6 * dpr);
      g.fillStyle = 'rgba(80,90,90,.12)'; g.fillRect(0, groundY + 10 * dpr, W, (H - groundY) * 0.25);
    }
    if (sc.blade) {
      g.strokeStyle = sc.blade; g.lineCap = 'round';
      for (let x = 0; x < W; x += (3 + r() * 5) * dpr) {
        const h = (6 + r() * (sc.furrows ? 8 : 18)) * dpr;
        g.lineWidth = (1 + r() * 1.6) * dpr;
        g.beginPath(); g.moveTo(x, groundY + 3 * dpr); g.quadraticCurveTo(x + (r() - 0.5) * 6 * dpr, groundY - h / 2, x + (r() - 0.5) * 10 * dpr, groundY - h); g.stroke();
      }
    }
    if (sc.flowers) {
      for (let i = 0; i < 7; i++) {
        const x = r() * W, y = groundY - (8 + r() * 10) * dpr;
        g.fillStyle = '#fff';
        for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k) * 4 * dpr, y + Math.sin(k) * 4 * dpr, 3 * dpr, 2 * dpr, k, 0, 7); g.fill(); }
        g.fillStyle = '#f0c93a'; g.beginPath(); g.arc(x, y, 2.4 * dpr, 0, 7); g.fill();
      }
    }
    if (sc.leaves) {
      for (let i = 0; i < 60; i++) { g.fillStyle = ['#b5662c', '#8c5a26', '#c98b3a'][i % 3]; g.beginPath(); g.ellipse(r() * W, groundY + r() * 8 * dpr, 4 * dpr, 2 * dpr, r() * 3, 0, 7); g.fill(); }
    }
    // depth scale
    g.font = `${11 * dpr}px Poppins, sans-serif`;
    g.textAlign = 'right';
    const marks = [[1, 0], [9, 1], [20, 2], [33, 3]];
    marks.forEach(([cm, li]) => {
      const y = groundY + cm * pyCm;
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillText(L.depthLabels[li], W - 10 * dpr, y + (li ? 4 : 14) * dpr);
    });
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = dpr; g.textAlign = 'left';
    for (let cm = 10; cm < DEPTH_CM; cm += 10) {
      const y = groundY + cm * pyCm;
      g.beginPath(); g.moveTo(0, y); g.lineTo(14 * dpr, y); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(cm + ' cm', 18 * dpr, y + 4 * dpr);
    }
  }

  // ---------- sweep & loop ----------
  let coilX = 14, pump = 0, last = null, peak = 0, lastId = null, xyTrace = [], xyFade = 0, prevStrength = 0;
  const yOf = (cm) => groundY + cm * pyCm;
  function draw() {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0);
    const Z = reachOf('copper-coin');
    const halfWidth = (d) => zoneWidth('copper-coin', d);
    const cx = coilX * pxCm;
    const coilY = groundY - ((mode === 'off' ? env.height : curHeight) * pyCm + 10 * dpr) - pump * 14 * dpr;
    // detection zone
    ctx.save();
    ctx.beginPath();
    const steps = 30;
    for (let i = 0; i <= steps; i++) { const d = (Z * i) / steps; const x = cx - halfWidth(d) * pxCm; const y = yOf(d); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    for (let i = steps; i >= 0; i--) { const d = (Z * i) / steps; const x = cx + halfWidth(d) * pxCm; ctx.lineTo(x, yOf(d)); }
    ctx.closePath();
    ctx.fillStyle = 'rgba(200,232,255,.22)'; ctx.fill();
    ctx.setLineDash([7 * dpr, 6 * dpr]); ctx.lineWidth = 2.2 * dpr; ctx.strokeStyle = 'rgba(190,230,255,.95)'; ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.2 * dpr; ctx.strokeStyle = 'rgba(190,230,255,.45)';
    for (const type of ['gold-ring', 'nugget']) {
      const Zi = reachOf(type);
      if (Zi <= 0.5) continue;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) { const d = (Zi * i) / steps; const x = cx - zoneWidth(type, d) * pxCm; i ? ctx.lineTo(x, yOf(d)) : ctx.moveTo(x, yOf(d)); }
      for (let i = steps; i >= 0; i--) { const d = (Zi * i) / steps; ctx.lineTo(cx + zoneWidth(type, d) * pxCm, yOf(d)); }
      ctx.stroke();
    }
    ctx.restore();
    // zone caption
    ctx.font = `${(W / dpr < 500 ? 11 : 13) * dpr}px Poppins, sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(40,41,34,.8)';
    ctx.fillText(L.zone, 12 * dpr, 20 * dpr);
    // targets
    targets.forEach((tg, i) => {
      const t = TARGETS[tg.type], im = imgs[tg.type];
      const size = t.px * dpr * (W / dpr < 500 ? 1.05 : 1.45);
      const x = tg.x * pxCm, y = yOf(tg.depth);
      ctx.fillStyle = 'rgba(255,248,230,.55)'; ctx.beginPath(); ctx.arc(x, y, size * 0.62, 0, 7); ctx.fill();
      if (im && im.complete) ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
      if (i === selected) { ctx.strokeStyle = '#ff9300'; ctx.lineWidth = 2 * dpr; ctx.setLineDash([4 * dpr, 3 * dpr]); ctx.strokeRect(x - size / 2 - 3 * dpr, y - size / 2 - 3 * dpr, size + 6 * dpr, size + 6 * dpr); ctx.setLineDash([]); }
      if (tg.hit) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(x, y, size * 0.75, 0, 7); ctx.stroke(); }
    });
    // coil + shaft
    const half = (coilOf(s.coil).l / 2) * pxCm;
    ctx.strokeStyle = '#26282b'; ctx.lineWidth = 9 * dpr; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, coilY - 4 * dpr); ctx.lineTo(cx + 70 * dpr, coilY - 64 * dpr); ctx.stroke();
    ctx.fillStyle = '#1f2123'; ctx.beginPath(); ctx.ellipse(cx, coilY, half, 6 * dpr, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a4e53'; ctx.lineWidth = 2 * dpr; ctx.stroke();
    if (drag && drag.ghost) {
      const im = imgs[drag.type]; const size = TARGETS[drag.type].px * dpr * 1.15;
      ctx.globalAlpha = 0.7; if (im) ctx.drawImage(im, drag.gx - size / 2, drag.gy - size / 2, size, size); ctx.globalAlpha = 1;
    }
  }
  function drawXY() {
    if (!xctx) return;
    const w = xy.width, h = xy.height, cx = w / 2, cy = h * 0.62;
    xctx.fillStyle = '#1c2a1f'; xctx.fillRect(0, 0, w, h);
    xctx.strokeStyle = 'rgba(200,220,190,.25)'; xctx.lineWidth = 2;
    xctx.beginPath(); xctx.moveTo(0, cy); xctx.lineTo(w, cy); xctx.moveTo(cx, 0); xctx.lineTo(cx, h); xctx.stroke();
    xctx.fillStyle = 'rgba(200,220,190,.7)'; xctx.font = '18px Poppins, sans-serif'; xctx.fillText('XY', 10, 24);
    if (!xyTrace.length) return;
    xctx.globalAlpha = Math.max(0.15, 1 - xyFade);
    xctx.strokeStyle = '#9ef07c'; xctx.lineWidth = 4; xctx.lineJoin = 'round';
    xctx.beginPath(); xctx.moveTo(cx, cy);
    for (const p of xyTrace) xctx.lineTo(cx + p[0] * w * 0.46, cy - p[1] * h * 0.55);
    xctx.stroke();
    xctx.globalAlpha = 1;
  }
  function xyPoint(fromLine, strength, side) {
    const d1 = Math.abs(fromLine) * 180 / Math.PI;
    const thetaDeg = d1 <= 90 ? 15 + d1 * 0.75 : 180 - (15 + (180 - d1) * 0.75);
    const theta = thetaDeg * Math.PI / 180;
    const r = Math.min(1.1, strength * (s.zoom / 6));
    const px = r * Math.cos(theta), py = r * Math.sin(theta);
    const wob = side * strength * 0.12 * (s.zoom / 6);
    return [px - Math.sin(theta) * wob, py + Math.cos(theta) * wob];
  }

  function meter(i, v) {
    const el = $('#meter-' + i);
    if (!el) return;
    const lvl = v < 0.4 ? 0 : v < 0.7 ? 1 : 2;
    el.querySelector('b').textContent = L.levels[lvl];
    el.querySelector('i').style.setProperty('--v', Math.round(clamp(v, 0.04, 1) * 100) + '%');
  }
  let statusKey = null;
  function setStatus(key) {
    statusKey = key || statusKey;
    const first = statusKey ? (typeof statusKey === 'string' ? (L[statusKey] || statusKey) : statusKey) : L.statusIdle;
    const gv = s.tracking ? P.groundValue(soilObj(), det(), coilX) : s.balance;
    $('#status').textContent = `${first} · ${L.statusGround.replace('{v}', gv)} · ${L.statusScale}`;
  }
  function update() {
    const n = noiseRatio(coilX);
    meter(0, reachOf('silver-coin') / 30);
    const coilSmall = coilOf(s.coil).w < 20 ? 0.18 : 0;
    meter(1, (s.react - (M.reactMin ?? 0)) / (M.reactMax - (M.reactMin ?? 0)) * 0.8 + coilSmall + 0.1);
    meter(2, 1 - n * 0.6);
    meter(3, peak);
    if (mode === 'off') setStatus(n > 0.8 ? 'statusNoisy' : statusKey);
    draw();
  }

  // ---------- time-domain detector loop ----------
  // mode: 'off' | 'auto' (realistic swing) | 'hand' (you move the coil with mouse, finger or arrow keys)
  let mode = 'off', motion = null, loopOn = false, lastTs = 0, autoT = 0, handX = 60, keyDir = 0, curHeight = 2;
  let silT = 0, pulseSum = 0, pulseW = 0, speedCms = 0, holdId = null, holdT = 0, pulseMax = 0, pulseId = null, liveId = null, blankT = 0, wasPin = false;
  const SUB = 0.004; // 4 ms physics/filter step
  const DEBUG = new URLSearchParams(location.search).get('debug') === '1' ? (window.__xpLog = []) : null;
  function cfg() { const d = det(); return { reactNorm: d.reactNorm, filter: 1, pinpoint: !!s.pin }; }
  function startLoop() { if (loopOn) return; loopOn = true; lastTs = 0; requestAnimationFrame(frame); }
  function resetMotion() { motion = Mo.normalise(Mo.createMotion(det().freqs.length, { seed: (Date.now() & 0xffff) + 1 })); }
  function frame(ts) {
    if (mode === 'off') { loopOn = false; silence(); return; }
    const dtF = lastTs ? Math.max(0.001, Math.min(0.05, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    if (!motion) resetMotion();
    if (s.pin && !wasPin) Mo.retune(motion);
    wasPin = !!s.pin;
    const d0 = det(), soil = soilObj(), c = cfg();
    const x0 = coilX;
    let x1 = coilX;
    if (mode === 'auto') {
      const A = 46, vPeak = env.speed * 20; // slider 1..10 = 0.2..2.0 m/s peak swing speed
      autoT += dtF * (vPeak / A);
      x1 = 60 + A * Math.sin(autoT);
    } else {
      if (keyDir) handX = clamp(handX + keyDir * 90 * dtF, 4, SPAN_CM - 4);
      x1 = handX;
    }
    const n = Math.max(1, Math.round(dtF / SUB));
    let best = null, bestSig = -1, last = null;
    const T = P.REF.threshold;
    for (let i = 1; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      // a real swing lifts the coil slightly at the ends
      const lift = mode === 'auto' ? 1.5 * Math.pow((x - 60) / 46, 2) : 0;
      curHeight = env.height + lift;
      const d = lift ? { ...d0, height: curHeight } : d0;
      const raw = P.evaluateRaw(d, soil, targets, x);
      const f = Mo.stepMotion(motion, raw, dtF / n, c);
      const r = Mo.readout(P, motion, f, raw, dtF / n, c);
      if (r.signal > bestSig) { bestSig = r.signal; best = r; }
      last = r;
      if (M.xy && r.signal > T * 0.6 && !r.reversed) {
        const st = clamp(Math.log10(r.signal / T) / 1.6, 0, 1);
        if (xyFade >= 1 || prevStrength === 0) xyTrace = [];
        if (xyTrace.length < 400) xyTrace.push(xyPoint(r.fromLine, st, Math.sign(x1 - x0) || 1));
        xyFade = 0; prevStrength = st;
      }
    }
    speedCms = speedCms * 0.8 + 0.2 * (Math.abs(x1 - x0) / dtF);
    coilX = x1;
    const r = best || last;
    const sig = r.signal;
    let amp = 0, freq = 300, strength = 0, blank = 0;
    if (sig > T && r.id !== null) {
      const snr = sig / T;
      // detector audio is roughly logarithmic in signal; Audio Response lifts weak signals
      const str = clamp(Math.log10(snr) / Math.log10(60), 0, 1);
      const ar = audioProfile().resp;
      strength = Math.pow(str, 1 - 0.7 * ar);
      const lvl = 0.12 + 0.88 * strength;
      const id = clamp(Math.round(r.id), 0, 99);
      let f = filtered(id);
      // B.Caps (DEUS II, multi-frequency): objects whose ID differs strongly between the frequencies
      // (rusty caps, ferrous rings) are reported as ferrous. Higher levels also catch noisy deep targets.
      const multi = det().freqs.length > 1;
      if (!f && !s.all && fam === 'deus2' && multi && s.bcaps > 0 && r.idSpread >= 14 - 2 * s.bcaps) f = 'iron';
      // Silencer: right after a ferrous signal, good tones are suppressed for a moment (filters iron spikes,
      // but can mask a good target next to iron).
      if (!f && !s.all && (fam === 'deus2' || fam === 'deus') && silT > 0) f = 'iron';
      if (f === 'iron' && (fam === 'deus2' || fam === 'deus') && r.ferrous) silT = 0.025 * ((s.sil ?? 0) + 3);
      if (f === 'notch') { blank = 1; }
      else if (f === 'iron') { amp = (s.iron / ironMax) * lvl; freq = toneFor(id, strength, true); blank = 1; }
      else { amp = lvl; freq = toneFor(id, strength, false); }
      // the display averages the ID over the pulse, weighted towards the strongest part
      if (f !== 'notch') { const w = snr * snr; pulseSum += r.id * w; pulseW += w; liveId = Math.round(pulseSum / pulseW); }
      if (f !== 'notch' && sig > pulseMax) { pulseMax = sig; pulseId = id; }
      peak = Math.max(peak, str);
      statusKey = f ? 'statusFiltered' : snr < 3 ? 'statusWeak' : 'statusSignal';
    } else if (pulseMax > 0) {
      // end of a pulse: the display holds the ID measured at the strongest point
      holdId = pulseW ? Math.round(pulseSum / pulseW) : pulseId; holdT = 4; pulseMax = 0; liveId = null; pulseSum = 0; pulseW = 0;
    }
    if (blank) blankT = 0.18; else blankT = Math.max(0, blankT - dtF);
    if (!(sig > T && r.ferrous)) silT = Math.max(0, silT - dtF);
    holdT = Math.max(0, holdT - dtF);
    if (!(sig > T)) { prevStrength = 0; xyFade = Math.min(1, xyFade + dtF * 0.8); }
    const glide = s.tone === 'pitch' || s.tone === 'pitch2' ? 0.02 : 0;
    sendAudio({ freq, amp, strength, thrAmp: ((s.thr || 0) / 20) * 0.22, thrFreq: fam === 'deus2' || fam === 'deus' ? (s.pitchHz || 362) : 220, blank: blankT > 0 ? 1 : 0, glide });
    const shown = liveId ?? (holdT > 0 ? holdId : null);
    if (DEBUG) DEBUG.push([Math.round(coilX), +(sig / T).toFixed(2), r.id === null ? null : Math.round(r.id), shown, r.reversed ? 1 : 0, Math.round(freq), +amp.toFixed(2)]);
    $('#lcd-id').textContent = shown === null ? '--' : String(shown).padStart(2, '0');
    const devId = document.getElementById('dev-id');
    if (devId) devId.textContent = $('#lcd-id').textContent;
    const bars = document.getElementById('lcd-bars');
    if (bars) bars.style.setProperty('--v', Math.round(clamp(Math.log10(Math.max(1, sig / T)) / 1.6, 0, 1) * 100) + '%');
    const sp = document.getElementById('speed-live');
    if (sp) sp.textContent = (speedCms / 100).toFixed(1).replace('.', lang === 'nl' ? ',' : '.') + ' m/s';
    const hitR = P.evaluate(det(), soil, targets, coilX);
    targets.forEach((tg, i) => (tg.hit = hitR.parts[i] > T));
    if (Math.floor(ts / 250) !== Math.floor((ts - dtF * 1000) / 250)) { meter(3, peak); setStatus(); peak *= 0.85; }
    draw();
    drawXY();
    requestAnimationFrame(frame);
  }
  const sweepBtn = $('#btn-sweep');
  const handBtn = $('#btn-hand');
  function setMode(m) {
    mode = m;
    sweepBtn.textContent = m === 'auto' ? L.stopSweep : L.startSweep;
    sweepBtn.setAttribute('aria-pressed', String(m === 'auto'));
    if (handBtn) { handBtn.setAttribute('aria-pressed', String(m === 'hand')); handBtn.textContent = m === 'hand' ? L.handStop : L.handStart; }
    wrap.classList.toggle('hand', m === 'hand');
    if (m !== 'off') {
      audioInit().then(() => { if (ac && ac.state === 'suspended') ac.resume(); });
      if (m === 'hand') { handX = coilX; cv.focus({ preventScroll: true }); }
      if (m === 'auto') autoT = Math.asin(clamp((coilX - 60) / 46, -1, 1));
      statusKey = 'statusNone';
      resetMotion();
      startLoop();
    } else { silence(); targets.forEach((tg) => (tg.hit = false)); draw(); }
  }
  const setSweep = (on) => setMode(on ? 'auto' : 'off');
  sweepBtn.addEventListener('click', () => setMode(mode === 'auto' ? 'off' : 'auto'));
  if (handBtn) handBtn.addEventListener('click', () => setMode(mode === 'hand' ? 'off' : 'hand'));
  $('#btn-sound').addEventListener('click', (e) => {
    env.sound = !env.sound;
    e.currentTarget.setAttribute('aria-pressed', String(env.sound));
    e.currentTarget.textContent = env.sound ? L.soundOn : L.soundOff;
    if (!env.sound) silence();
  });
  $('#btn-ground').addEventListener('click', () => {
    const start = performance.now();
    const anim = (ts) => {
      const k = (ts - start) / 1100;
      pump = Math.abs(Math.sin(k * Math.PI * 3)) * (1 - k);
      draw();
      if (k < 1) requestAnimationFrame(anim);
      else {
        pump = 0;
        s.balance = P.groundValue(soilObj(), det(), coilX);
        const r = document.getElementById('set-balance');
        if (r) { r.value = s.balance; $('#set-balance-out').textContent = s.balance; window.paintRange && window.paintRange(r); }
        statusKey = 'statusBalanced';
        update(); setStatus('statusBalanced');
      }
    };
    requestAnimationFrame(anim);
  });
  $('#btn-noise').addEventListener('click', () => {
    env.scanned = true;
    env.channel = 1 + Math.floor(Math.random() * 12);
    statusKey = L.statusScanned.replace('{c}', env.channel);
    update(); setStatus();
  });

  // ---------- placing and moving targets ----------
  const palette = $('#palette');
  let chosen = null, drag = null;
  const removeBtn = $('#btn-remove');
  function select(i) { selected = i; removeBtn.disabled = i < 0; draw(); }
  function toField(ev) {
    const r = cv.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * W, y = ((ev.clientY - r.top) / r.height) * H;
    return { x, y, inside: ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom, cm: clamp(x / pxCm, 3, SPAN_CM - 3), depth: (y - groundY) / pyCm };
  }
  function place(type, cm, depth) {
    targets.push({ type, x: Math.round(cm), depth: clamp(Math.round(depth), 1, DEPTH_CM - 3) });
    select(targets.length - 1);
    update();
  }
  function hitTest(p) {
    for (let i = targets.length - 1; i >= 0; i--) {
      const tg = targets[i], size = TARGETS[tg.type].px * dpr;
      if (Math.abs(tg.x * pxCm - p.x) < size && Math.abs(yOf(tg.depth) - p.y) < size) return i;
    }
    return -1;
  }
  palette.querySelectorAll('button').forEach((b) => {
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      drag = { type: b.dataset.target, fromPalette: true, startX: ev.clientX, startY: ev.clientY, moved: false, ghost: false };
      b.setPointerCapture && b.setPointerCapture(ev.pointerId);
    });
    b.addEventListener('pointermove', (ev) => {
      if (!drag || !drag.fromPalette) return;
      if (Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) > 6) drag.moved = true;
      const p = toField(ev);
      drag.ghost = p.inside; drag.gx = p.x; drag.gy = p.y;
      draw();
    });
    b.addEventListener('pointerup', (ev) => {
      if (!drag) return;
      const p = toField(ev);
      if (drag.moved && p.inside && p.depth > 0.5) place(drag.type, p.cm, p.depth);
      else if (!drag.moved) {
        chosen = chosen === b.dataset.target ? null : b.dataset.target;
        palette.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.target === chosen)));
      }
      drag = null; draw();
    });
    b.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); place(b.dataset.target, 60 + (Math.random() - 0.5) * 30, 10); }
    });
  });
  cv.addEventListener('pointerdown', (ev) => {
    const p = toField(ev);
    if (mode === 'hand') { handX = clamp(p.cm, 4, SPAN_CM - 4); cv.setPointerCapture(ev.pointerId); return; }
    const i = hitTest(p);
    if (i >= 0) { select(i); drag = { index: i, moved: false }; cv.setPointerCapture(ev.pointerId); return; }
    if (chosen && p.depth > 0.5) { place(chosen, p.cm, p.depth); return; }
    select(-1);
  });
  cv.addEventListener('pointermove', (ev) => {
    if (mode === 'hand') { if (ev.pointerType === 'mouse' || ev.buttons) handX = clamp(toField(ev).cm, 4, SPAN_CM - 4); return; }
    if (!drag || drag.index === undefined) return;
    const p = toField(ev);
    const tg = targets[drag.index];
    tg.x = Math.round(p.cm); tg.depth = clamp(Math.round(p.depth), -6, DEPTH_CM - 3);
    drag.moved = true; draw();
  });
  cv.addEventListener('pointerup', () => {
    if (drag && drag.index !== undefined) {
      const tg = targets[drag.index];
      if (tg.depth < 0) { targets.splice(drag.index, 1); select(-1); } else tg.depth = Math.max(1, tg.depth);
      update();
    }
    drag = null;
  });
  cv.addEventListener('keyup', (ev) => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') keyDir = 0; });
  cv.addEventListener('keydown', (ev) => {
    if (mode === 'hand') {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); keyDir = ev.key === 'ArrowLeft' ? -1 : 1; }
      return;
    }
    if (ev.key === 'Enter') { ev.preventDefault(); place(chosen || 'silver-coin', 60, 10); return; }
    if (selected < 0) return;
    const tg = targets[selected];
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (moves[ev.key]) { ev.preventDefault(); tg.x = clamp(tg.x + moves[ev.key][0], 3, SPAN_CM - 3); tg.depth = clamp(tg.depth + moves[ev.key][1], 1, DEPTH_CM - 3); update(); }
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); targets.splice(selected, 1); select(-1); update(); }
  });
  removeBtn.addEventListener('click', () => { if (selected >= 0) { targets.splice(selected, 1); select(-1); update(); } });
  $('#btn-clear').addEventListener('click', () => { targets = []; select(-1); update(); });

  // ---------- field controls ----------
  const scenarioSel = $('#scenario'), soilSel = $('#soil');
  scenarioSel.addEventListener('change', () => {
    env.scenario = scenarioSel.value;
    env.soil = SCENARIO_SOIL[env.scenario];
    soilSel.value = env.soil;
    buildBg(); update();
  });
  soilSel.addEventListener('change', () => { env.soil = soilSel.value; update(); });
  for (const k of ['height', 'speed', 'emi']) {
    const r = $('#' + k);
    r.addEventListener('input', () => { env[k] = Number(r.value); $('#' + k + '-out').textContent = k === 'speed' ? fmt(r.value * 0.2) + ' m/s' : r.value; if (k === 'emi') env.scanned = false; update(); });
  }

  // ---------- saving ----------
  const msg = $('#set-msg');
  const LKEY = 'detect-xp:settings:' + M.slug;
  $('#btn-factory').addEventListener('click', () => { s = preset(s.program, s.coil); renderSettings(); update(); msg.textContent = ''; });
  $('#btn-save-local').addEventListener('click', () => { try { localStorage.setItem(LKEY, JSON.stringify({ s, env: { scenario: env.scenario, soil: env.soil }, targets })); msg.textContent = L.savedLocal; } catch {} });
  $('#btn-load-local').addEventListener('click', () => {
    let d = null; try { d = JSON.parse(localStorage.getItem(LKEY)); } catch {}
    if (!d) { msg.textContent = L.noLocal; return; }
    applySaved(d); msg.textContent = L.loadedLocal;
  });
  $('#btn-print').addEventListener('click', () => window.print());
  function applySaved(d) {
    s = Object.assign(preset(d.s.program, d.s.coil), d.s);
    if (d.env) { env.scenario = d.env.scenario || env.scenario; env.soil = d.env.soil || env.soil; scenarioSel.value = env.scenario; soilSel.value = env.soil; buildBg(); }
    if (Array.isArray(d.targets)) targets = d.targets.filter((x) => TARGETS[x.type]);
    renderSettings(); update();
  }
  $('#btn-save-program').addEventListener('click', () => {
    const name = window.prompt(L.saveName, `${M.name} · ${program(s.program)[lang]}`);
    if (name === null) return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem('detect-xp:programs')) || []; } catch {}
    list.unshift({ id: Date.now().toString(36), slug: M.slug, model: M.name, name: name || M.name, date: new Date().toISOString().slice(0, 10), s, env: { scenario: env.scenario, soil: env.soil }, targets });
    try { localStorage.setItem('detect-xp:programs', JSON.stringify(list.slice(0, 50))); } catch {}
    $('#save-msg').textContent = L.savedProgram;
  });

  // ---------- start ----------
  // ?program=<id> opens a factory program directly (e.g. ?program=park).
  const startProgram = new URLSearchParams(location.search).get('program');
  s = preset(M.programs.some((p) => p.id === startProgram) ? startProgram : M.programs[0].id, M.coils[0].id);
  targets = [{ type: 'silver-coin', x: 44, depth: 12 }, { type: 'nail', x: 82, depth: 8 }];
  const wanted = new URLSearchParams(location.search).get('p');
  if (wanted) {
    try { const d = (JSON.parse(localStorage.getItem('detect-xp:programs')) || []).find((x) => x.id === wanted && x.slug === M.slug); if (d) { s = Object.assign(preset(d.s.program, d.s.coil), d.s); if (d.targets) targets = d.targets; if (d.env) { env.scenario = d.env.scenario; env.soil = d.env.soil; scenarioSel.value = env.scenario; soilSel.value = env.soil; } } } catch {}
  }
  if (program(s.program).salt) { env.scenario = 'beach'; env.soil = 'salt'; scenarioSel.value = 'beach'; soilSel.value = 'salt'; }
  renderSettings();
  $('#speed-out').textContent = fmt(env.speed * 0.2) + ' m/s';
  resize();
  update();
  drawXY();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  // ?sweep=1 starts sweeping straight away (sound starts after the first click on the page).
  if (new URLSearchParams(location.search).get('sweep') === '1') setSweep(true);
})();
