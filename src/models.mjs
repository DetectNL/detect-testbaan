// XP model data used by the pages and the simulator.
// Factory values follow the published XP factory programs; the behaviour is our own simplified model.

const x35Coils = [
  { id: 'x35-22', name: 'X35 · 22,5 cm', en: 'X35 · 22.5 cm', l: 22.5, w: 22.5, kind: 'x35' },
  { id: 'x35-28', name: 'X35 · 28 cm', en: 'X35 · 28 cm', l: 28, w: 28, kind: 'x35' },
  { id: 'x35-34', name: 'X35 · 34 × 28 cm', en: 'X35 · 34 × 28 cm', l: 34, w: 28, kind: 'x35' },
  { id: 'hf-round', name: 'HF rond · 22,5 cm', en: 'HF round · 22.5 cm', l: 22.5, w: 22.5, kind: 'hf-round' },
  { id: 'hf-ell', name: 'HF elliptisch · 24 × 13 cm', en: 'HF elliptical · 24 × 13 cm', l: 24, w: 13, kind: 'hf-ell' },
];
const fmfCoils = [
  { id: 'fmf-28', name: 'FMF · 28 cm', en: 'FMF · 28 cm', l: 28, w: 28, kind: 'fmf' },
  { id: 'fmf-22', name: 'FMF · 22,5 cm', en: 'FMF · 22.5 cm', l: 22.5, w: 22.5, kind: 'fmf' },
  { id: 'fmf-34', name: 'FMF · 34 × 28 cm', en: 'FMF · 34 × 28 cm', l: 34, w: 28, kind: 'fmf' },
  { id: 'hf2', name: 'HF2 · 24 × 13 cm', en: 'HF2 · 24 × 13 cm', l: 24, w: 13, kind: 'hf2' },
];
const iconCoils = [
  { id: 'icon-fmf', name: 'ICON FMF · 28 cm', en: 'ICON FMF · 28 cm', l: 28, w: 28, kind: 'fmf' },
  ...fmfCoils,
];

const monoFreq = {
  x35: [4, 7.7, 8, 12, 17.3, 18, 25.4, 28],
  'hf-round': [14.4, 31.3, 54],
  'hf-ell': [14.4, 31.3, 74, 80],
};

// ICON factory program: sensitivity, reactivity, discrimination, notch ranges, iron volume, tone mode, audio type.
function iconProgram(id, nl, en, sens, react, disc, notch, iron, tone, audio, beach = false) {
  return { id, nl, en, sens, react, disc, notch, iron, tone, audio, beach, salt: beach, freq: 'fmf' };
}

export const models = [
  {
    slug: 'xp-icon', name: 'XP ICON', badge: 'XP / FMF', family: 'icon', art: 'icon',
    modes: 3, coilCount: 5, sensMax: 25, reactMin: 1, reactMax: 5, reactStep: 1, audioMax: 3, discMin: -6, discStep: 1, ironMax: 10,
    frequencies: ['fmf', 4, 14], coils: iconCoils, xy: false,
    programs: [
      iconProgram('field', 'Veld', 'Field', 24, 2, 8, [], 8, '3', 3),
      iconProgram('park', 'Park', 'Park', 24, 3, 8, [[10, 35]], 8, '3', 1),
      iconProgram('dive', 'Strand & duiken', 'Beach & diving', 24, 2, 7, [[10, 10]], 8, 'pitch', 2, true),
    ],
    basis: { nl: 'Firmware 1.04', en: 'Firmware 1.04' },
  },
  {
    slug: 'xp-icon-x', name: 'XP ICON X', badge: 'XP / FMF', family: 'icon', art: 'iconx',
    modes: 6, coilCount: 5, sensMax: 25, reactMin: 0, reactMax: 6, reactStep: 1, audioMax: 6, discMin: -6, discStep: 0.5, ironMax: 10,
    frequencies: ['fmf', 4, 14, 28], coils: iconCoils, xy: false,
    programs: [
      iconProgram('field', 'Veld', 'Field', 24, 2, 8, [], 8, '3', 3),
      iconProgram('trash', 'Schrootakker', 'Trash field', 24, 3, 7, [[25, 25]], 8, '3', 1),
      iconProgram('forest', 'Bos', 'Forest', 24, 2, 7, [], 8, '2', 3),
      iconProgram('park', 'Park', 'Park', 24, 3, 8, [[10, 35]], 8, '3', 1),
      iconProgram('beach', 'Strand', 'Beach', 24, 1, 7, [[10, 10]], 8, 'pitch', 5, true),
      iconProgram('dive', 'Strand & duiken', 'Beach & diving', 24, 2, 7, [[10, 10]], 8, 'pitch', 2, true),
    ],
    basis: { nl: 'Firmware 1.04', en: 'Firmware 1.04' },
  },
  {
    slug: 'xp-orx', name: 'XP ORX', badge: 'XP / Mono', family: 'orx', art: 'orx',
    modes: 4, coilCount: 5, sensMax: 99, reactMax: 3, reactMin: 1, audioMax: 5, discMin: 0, discStep: 0.5, ironMax: 1, // ORX: iron tone on/off (manual)
    monoFreq, coils: x35Coils, xy: false,
    programs: [
      { id: 'gold', nl: '1 · Gold', en: '1 · Gold', sens: 95, react: 2, disc: null, balance: 87, iron: 1, tone: 'pitch', audio: 4, freq: { x35: 17.3, 'hf-round': 31.3, 'hf-ell': 31.3 } },
      { id: 'fine-gold', nl: '2 · Fine Gold', en: '2 · Fine Gold', sens: 90, react: 2.5, disc: null, balance: 87, iron: 1, tone: 'pitch', audio: 4, freq: { x35: 25.4, 'hf-round': 54, 'hf-ell': 74 } },
      { id: 'coin-fast', nl: '3 · Coin Fast', en: '3 · Coin Fast', sens: 90, react: 3, disc: 7, balance: 88, iron: 1, tone: '3', audio: 4, freq: { x35: 17.3, 'hf-round': 14.4, 'hf-ell': 14.4 } },
      { id: 'coin-deep', nl: '4 · Coin Deep', en: '4 · Coin Deep', sens: 90, react: 2, disc: 7, balance: 88, iron: 1, tone: '3', audio: 4, freq: { x35: 7.7, 'hf-round': 14.4, 'hf-ell': 14.4 } },
    ],
    basis: { nl: 'Handleiding 21-10-2020', en: 'Manual 21.10.2020' },
  },
  {
    slug: 'xp-deus', name: 'XP DEUS', badge: 'XP / Mono', family: 'deus', art: 'deus',
    modes: 10, coilCount: 5, sensMax: 99, reactMax: 5, reactMin: 0, audioMax: 7, ironMax: 5, discMin: -6.4, discStep: 0.1,
    monoFreq, coils: x35Coils, xy: true,
    programs: [
      { id: 'basic', nl: '1 · Basic', en: '1 · Basic', sens: 90, react: 2, disc: 10, balance: 90, iron: 0, tone: '3', audio: 4, freq: { x35: 12 }, sil: 2, pitchHz: 362 },
      { id: 'gm-power', nl: '2 · GM Power', en: '2 · GM Power', sens: 90, react: 2, disc: 6.1, balance: 90, iron: 3, tone: '3', audio: 4, freq: { x35: 18 }, sil: 2, pitchHz: 362 },
      { id: 'deus-fast', nl: '3 · Deus Fast', en: '3 · Deus Fast', sens: 90, react: 3, disc: 6.1, balance: 90, iron: 3, tone: '3', audio: 4, freq: { x35: 18 }, sil: -1, pitchHz: 362 },
      { id: 'pitch', nl: '4 · Pitch', en: '4 · Pitch', sens: 90, react: 2.5, disc: 6.1, balance: 90, iron: 3, tone: 'pitch', audio: 4, freq: { x35: 12 }, sil: -1, pitchHz: 362 },
      { id: 'g-maxx', nl: '5 · G-MAXX', en: '5 · G-MAXX', sens: 90, react: 1, disc: 6.1, balance: 90, iron: 0, tone: '3', audio: 4, freq: { x35: 8 }, sil: 2, pitchHz: 362 },
      { id: 'deep', nl: '6 · Deep', en: '6 · Deep', sens: 90, react: 2, disc: 5.5, balance: 88, iron: 3, tone: '3', audio: 4, freq: { x35: 8 }, sil: -1, pitchHz: 362, tones: [202, 710, 644, 725, 800] },
      { id: 'wet-beach', nl: '7 · Wet Beach', en: '7 · Wet Beach', sens: 85, react: 3, disc: 10, balance: 27, iron: 0, tone: '3', audio: 1, freq: { x35: 18, sil: -1, pitchHz: 362 }, salt: true },
      { id: 'dry-beach', nl: '8 · Dry Beach', en: '8 · Dry Beach', sens: 90, react: 2, disc: 10, balance: 90, iron: 0, tone: '3', audio: 4, freq: { x35: 18 }, sil: 4, pitchHz: 362 },
      { id: 'hot', nl: '9 · Hot', en: '9 · Hot', sens: 90, react: 3, disc: -6.4, balance: 90, iron: 0, tone: 'full', audio: 3, freq: { x35: 18 }, sil: -1, pitchHz: 362 },
      { id: 'gold-field', nl: '10 · Gold Field', en: '10 · Gold Field', sens: 95, react: 2, disc: null, balance: 90, iron: 0, tone: 'pitch', audio: 2, freq: { x35: 18 }, sil: 0, pitchHz: 362 },
    ],
    basis: { nl: 'Software V6 · handleiding fabriekstabel', en: 'Software V6 · manual factory table' },
  },
  {
    slug: 'xp-deus-ii', name: 'XP DEUS II', badge: 'XP / FMF', family: 'deus2', art: 'deus2',
    modes: 12, coilCount: 4, sensMax: 99, reactMax: 5, reactMin: 0, audioMax: 7, discMin: -6.4, discStep: 0.1,
    coils: fmfCoils, xy: true, levels: true, ironMax: 10,
    fmf: [14, 24, 40], fmfHF2: [29, 53, 89], mono: [4, 7, 11, 16.5, 23, 30, 40], monoHF2: [9, 13, 30, 60, 90, 120],
    programs: [
      { id: 'general', nl: '1 · General', en: '1 · General', sens: 95, react: 2, disc: 10, tone: '2', audio: 4, max: 40, notch: [], type: 'pwm', tones: [202, 717], iron: 7, thr: 0, sil: 2, bcaps: 0 },
      { id: 'sensitive', nl: '2 · Sensitive', en: '2 · Sensitive', sens: 90, react: 2.5, disc: 6.8, tone: '3', audio: 4, max: 40, notch: [[23, 24]], type: 'pwm', tones: [202, 518, 644], iron: 7, thr: 0, sil: 1, bcaps: 0 },
      { id: 'sensi-ft', nl: '3 · Sensi FT', en: '3 · Sensi FT', sens: 90, react: 3, disc: 6.8, tone: 'full', audio: 4, max: 40, notch: [[23, 24]], type: 'pwm', tones: [], iron: 7, thr: 0, sil: 3, bcaps: 0 },
      { id: 'fast', nl: '4 · Fast', en: '4 · Fast', sens: 90, react: 3, disc: 6.8, tone: 'pitch', audio: 4, max: 40, notch: [[23, 24]], type: 'square', tones: [], iron: 7, thr: 0, sil: 2, bcaps: 0, pitchHz: 362 },
      { id: 'park', nl: '5 · Park', en: '5 · Park', sens: 90, react: 2.5, disc: 9, tone: '3', audio: 4, max: 24, notch: [[23, 35]], type: 'square', tones: [100, 518, 644], iron: 7, thr: 0, sil: 3, bcaps: 2 },
      { id: 'deep-hc', nl: '6 · Deep HC', en: '6 · Deep HC', sens: 93, react: 2, disc: 9, tone: '2', audio: 4, max: 14, notch: [], type: 'pwm', tones: [202, 717], iron: 7, thr: 0, sil: 1, bcaps: 0 },
      { id: 'mono', nl: '7 · Deus Mono', en: '7 · Deus Mono', sens: 90, react: 2.5, disc: 6.1, tone: '3', audio: 4, max: null, notch: [], type: 'pwm', tones: [202, 518, 644], iron: 7, thr: 0, sil: 2 },
      { id: 'gold-field', nl: '8 · Gold Field', en: '8 · Gold Field', sens: 95, react: 2, disc: null, tone: 'pitch2', audio: 7, max: 40, notch: [], type: 'square', tones: [], iron: 7, thr: 0, pitchHz: 391, filter: 3 },
      { id: 'relic', nl: '9 · Relic', en: '9 · Relic', sens: 95, react: 1, disc: null, tone: 'pitch', audio: 5, max: 24, notch: [], type: 'square', tones: [], iron: 7, thr: 0, pitchHz: 362 },
      { id: 'diving', nl: '10 · Diving', en: '10 · Diving', sens: 93, react: 1, disc: 8, tone: '2', audio: 5, max: 14, notch: [], type: 'square', tones: [150, 440], salt: true, iron: 7, thr: 0, sil: 2, bcaps: 0 },
      { id: 'beach', nl: '11 · Beach', en: '11 · Beach', sens: 95, react: 0, disc: 8, tone: '3', audio: 5, max: 24, notch: [], type: 'pwm', tones: [202, 518, 644], salt: true, iron: 7, thr: 0, sil: 2, bcaps: 0 },
      { id: 'beach-sens', nl: '12 · Beach Sens', en: '12 · Beach Sens', sens: 95, react: 0, disc: 8, tone: '3', audio: 5, max: 40, notch: [], type: 'pwm', tones: [202, 518, 644], salt: true, iron: 7, thr: 0, sil: 2, bcaps: 0 },
    ],
    basis: { nl: 'Firmware 4.2 · handleiding fabriekstabel', en: 'Firmware 4.2 · manual factory table' },
  },
  {
    slug: 'xp-xtrem-hunter', name: 'XP XTREM HUNTER', badge: 'XP / Deep Search', family: 'hunter', art: 'hunter',
    modes: 0, coilCount: 0, coils: [], programs: [],
    basis: { nl: 'Handleiding', en: 'Manual' },
  },
];

export const bySlug = Object.fromEntries(models.map((m) => [m.slug, m]));
