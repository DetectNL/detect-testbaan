// Detect XP Simulator – physical metal detector model (VLF / multi-frequency induction balance).
// Pure functions, no DOM, no dependencies: usable in a browser, Node, or ported to any game engine.
//
// Units: distances in cm, frequencies in kHz, time constants (tau) in microseconds, angles in radians.
//
// Idea in one paragraph:
//  * A metal object behaves like a small conducting loop with time constant tau. At angular frequency w its
//    eddy-current response is H = (jwt)/(1+jwt): a reactive part X = (wt)^2/(1+(wt)^2) and a resistive part
//    R = wt/(1+(wt)^2). Ferrous objects add a magnetic (permeability) part that pushes X negative.
//  * The phase atan2(X, R) is what the detector turns into a target ID. Several objects under the coil add up
//    as vectors, so iron next to a coin shifts the ID (masking) without any special rule.
//  * The soil also answers: magnetic minerals (ferrite, almost purely reactive) and salt water (a weak conductor
//    with a tiny tau). Ground balance cancels everything along one phase line; what is left is ground noise,
//    and targets close to that line lose signal (iron is close to it, which is realistic).
//  * Coupling between coil and object falls off as (a^2/(a^2+r^2))^p with a = coil radius, r = distance and
//    p ~ 3 (transmit field ~1/r^3 times receive ~1/r^3). Higher reactivity sharpens p a little: better
//    separation, slightly less depth.
//  * Each object's strength k is calibrated from one measured number: the maximum depth with a reference
//    setup. That is the hook for real measurements: measure, fill in refDepth (and tau from the measured ID).

export const VERSION = '1.0.0';

// Reference setup used to calibrate refDepth (what a tester measured).
export const REF = {
  freqKHz: 14,        // single frequency used for calibration
  coilRadius: 14,     // cm (28 cm round coil)
  height: 2,          // cm coil above the ground
  reactNorm: 0.4,     // reactivity as 0..1 of the detector's range
  gbValue: 88,        // ground balance value on clean soil
  threshold: 0.01,    // detection threshold in model units
  idRefFreqKHz: 14,   // frequency the ID scale is normalised to
};

// Targets. tau in microseconds; ferro = magnetic part relative to the eddy part (0 = non-ferrous);
// refDepth = maximum detection depth in cm below the surface with the REF setup at full sensitivity.
export const TARGETS = {
  'silver-coin': { tau: 250, ferro: 0, refDepth: 28, nl: 'Zilveren munt', en: 'Silver coin' },
  'copper-coin': { tau: 150, ferro: 0, refDepth: 27, nl: 'Koperen munt', en: 'Copper coin' },
  'gold-ring': { tau: 40, ferro: 0, refDepth: 22, nl: 'Gouden ring', en: 'Gold ring' },
  'bronze-buckle': { tau: 60, ferro: 0, refDepth: 24, nl: 'Bronzen gesp', en: 'Bronze buckle' },
  'lead-ball': { tau: 80, ferro: 0, refDepth: 22, nl: 'Loden kogel', en: 'Lead ball' },
  nugget: { tau: 8, ferro: 0, refDepth: 10, nl: 'Goudklompje', en: 'Gold nugget' },
  foil: { tau: 5, ferro: 0, refDepth: 15, nl: 'Aluminiumfolie', en: 'Aluminium foil' },
  cap: { tau: 25, ferro: 0.6, refDepth: 18, nl: 'Kroonkurk', en: 'Bottle cap' },
  nail: { tau: 15, ferro: 0.2 / 0.15, refDepth: 16, nl: 'IJzeren spijker', en: 'Iron nail' },
  horseshoe: { tau: 200, ferro: 1.0, refDepth: 38, nl: 'Hoefijzer', en: 'Horseshoe' },
};

// Soils. mineral = strength of magnetic minerals (0..1); salt = strength of conductive salt water (0..1);
// gb = ground balance value of its minerals; variability = how much the soil changes along the field (0..1); viscosity = part of the mineral signal that
// cannot be balanced away.
export const SOILS = {
  clean: { mineral: 0.15, gb: 88, salt: 0, variability: 0.05, viscosity: 0.03, nl: 'Schone grond', en: 'Clean soil' },
  mineral: { mineral: 0.7, gb: 80, salt: 0, variability: 0.15, viscosity: 0.15, nl: 'Gemineraliseerde grond', en: 'Mineralised soil' },
  variable: { mineral: 0.45, gb: 84, salt: 0, variability: 0.6, viscosity: 0.1, nl: 'Wisselende grond', en: 'Variable soil' },
  salt: { mineral: 0.12, gb: 88, salt: 1, variability: 0.2, viscosity: 0.03, nl: 'Nat zoutstrand', en: 'Wet salt beach' },
};

const SALT_TAU = 2.5;           // microseconds, salt water behaves like a tiny, poor conductor
const GROUND_SCALE = 0.2;       // ground signal relative to target units
const SALT_SCALE = 0.3;
const NOISE_FLOOR = 0.002;      // electronics
const EMI_SCALE = 0.008;
const LATERAL = 1.8;            // sideways falloff is steeper than straight down: zone width ≈ coil width near the surface

const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const omega = (fk) => 2 * Math.PI * fk * 1000;

// ---------- ground balance scale (XP-like 0..99) ----------
// value 88 ≈ typical magnetic soil, ~20–30 ≈ wet salt beach.
export function gbPhase(value) { return deg(-90 + (99 - value) * 1.25); }
export function gbValueFromPhase(phi) { return clamp(99 - ((phi * 180) / Math.PI + 90) / 1.25, 0, 99); }

// ---------- responses ----------
export function eddy(tauUs, fk) {
  const x = omega(fk) * tauUs * 1e-6;
  const d = 1 + x * x;
  return { X: (x * x) / d, R: x / d };
}
// Response vector of one object (k = calibrated strength).
export function targetVector(t, fk) {
  const e = eddy(t.tau, fk);
  return { X: t.k * (e.X - t.ferro), R: t.k * e.R };
}

// Coupling between coil and object: a = coil radius, x = sideways offset, z = vertical distance (cm).
export function coupling(a, x, z, reactNorm) {
  const p = 3 * (1 + 0.15 * reactNorm);
  const xs = x * LATERAL;
  return Math.pow((a * a) / (a * a + xs * xs + z * z), p);
}

// Useful (ground-balanced) part of a vector: its distance from the balance line.
export function useful(v, balancePhase) {
  const mag = Math.hypot(v.X, v.R);
  if (!mag) return 0;
  return mag * Math.abs(Math.sin(Math.atan2(v.X, v.R) - balancePhase));
}

// Calibrate every target's strength k from its refDepth. Call once (done automatically below).
export function calibrate(targets = TARGETS) {
  const bal = gbPhase(REF.gbValue);
  for (const t of Object.values(targets)) {
    const unit = useful(targetVector({ ...t, k: 1 }, REF.freqKHz), bal);
    const c = coupling(REF.coilRadius, 0, t.refDepth + REF.height, REF.reactNorm);
    t.k = REF.threshold / Math.max(1e-9, unit * c);
  }
  return targets;
}
calibrate();

// ---------- target ID ----------
// Ferrous side (X < 0): 0..9. Non-ferrous: 10..99 on a log scale of the normalised phase (frequency-independent
// for a single clean object; mixtures, iron and noise move it).
export function idFromVector(v, fk) {
  if (!v || (!v.X && !v.R)) return null;
  const phi = Math.atan2(v.X, v.R);
  if (v.X <= 0) return clamp(Math.round((9 * (phi + Math.PI / 2)) / (Math.PI / 2)), 0, 9);
  const x = Math.max(1e-6, (v.X / Math.max(1e-9, v.R)) * (REF.idRefFreqKHz / fk));
  return clamp(Math.round(10 + 89 * clamp((Math.log10(x) + 0.699) / 2.301, 0, 1)), 10, 99);
}

// ---------- soil ----------
// Smooth, repeatable variation along the field (no random numbers, so it is the same every sweep).
export function soilWave(xCm) {
  return 0.5 * Math.sin(xCm / 7) + 0.3 * Math.sin(xCm / 3.1 + 1) + 0.2 * Math.sin(xCm / 1.7 + 2);
}
export function groundVector(soil, fk, xCm, det) {
  const w = soilWave(xCm) * soil.variability;
  // ground signal drops steeply when the coil is lifted (half-space under a loop); 1.5x keeps the level at 2 cm
  const heightF = 1.5 * Math.pow(det.coilRadius / (det.coilRadius + 2 * (det.height + 1)), 2.5);
  const m = GROUND_SCALE * soil.mineral * (1 + 0.4 * w) * heightF;
  const ph = gbPhase(soil.gb ?? 88) + deg(4 * w);
  const s = eddy(SALT_TAU, fk);
  const saltK = SALT_SCALE * soil.salt * heightF * (det.saltReject ? 0.25 : 1) * (1 + 0.3 * w);
  return { X: m * Math.sin(ph) + saltK * s.X, R: m * Math.cos(ph) + saltK * s.R, mineralMag: m };
}
// The value the detector shows after a ground balance at this spot.
export function groundValue(soil, det, xCm = 60) {
  const fk = det.freqs[det.freqs.length - 1];
  const g = groundVector(soil, fk, xCm, det);
  return Math.round(gbValueFromPhase(Math.atan2(g.X, g.R)));
}

// ---------- detector ----------
// det = { freqs:[kHz], fmf:bool, coilRadius, height, sensNorm 0..1, reactNorm 0..1, balance 0..99,
//         tracking:bool, groundPro:bool, saltReject:bool, emi 0..10, scanned:bool }
export function gain(det) { return Math.pow(10, 1.3 * (det.sensNorm - 1)); }

function noiseAt(det, soil, xCm) {
  const bal = gbPhase(det.tracking ? groundValue(soil, det, xCm) : det.balance);
  let residual = 0;
  for (const fk of det.freqs) {
    const g = groundVector(soil, fk, xCm, det);
    residual += useful(g, bal) + g.mineralMag * soil.viscosity;
  }
  residual /= det.freqs.length;
  if (det.groundPro) residual *= 0.6;
  const emi = (det.emi / 10) * EMI_SCALE * (det.scanned ? 0.3 : 1);
  return { noise: gain(det) * (NOISE_FLOOR + emi + residual), balancePhase: bal };
}

// Evaluate the detector with the coil centre at coilX (cm). objects = [{ type, x, depth }].
export function evaluate(det, soil, objects, coilX, targets = TARGETS) {
  const { noise, balancePhase } = noiseAt(det, soil, coilX);
  const G = gain(det);
  const perFreq = det.freqs.map((fk) => {
    let X = 0, R = 0;
    const parts = objects.map((o) => {
      const t = targets[o.type];
      const c = coupling(det.coilRadius, o.x - coilX, o.depth + det.height, det.reactNorm);
      const v = targetVector(t, fk);
      X += v.X * c; R += v.R * c;
      return G * useful({ X: v.X * c, R: v.R * c }, balancePhase);
    });
    const sum = { X, R };
    return { fk, sum, signal: G * useful(sum, balancePhase), id: idFromVector(sum, fk), parts };
  });
  const fmfBoost = det.fmf ? 1.08 : 1;
  const signal = (perFreq.reduce((a, p) => a + p.signal, 0) / perFreq.length) * fmfBoost;
  const wsum = perFreq.reduce((a, p) => a + p.signal, 0) || 1;
  const ids = perFreq.filter((p) => p.id !== null);
  const id = ids.length ? Math.round(ids.reduce((a, p) => a + p.id * (p.signal || 1e-9), 0) / ids.reduce((a, p) => a + (p.signal || 1e-9), 0)) : null;
  const ref = perFreq[perFreq.length - 1];
  const parts = objects.map((_, i) => perFreq.reduce((a, p) => a + p.parts[i], 0) / perFreq.length * fmfBoost);
  // Vector for an XY display: angle from the balance line (positive = conductive side).
  const phi = Math.atan2(ref.sum.X, ref.sum.R);
  let fromLine = phi - (balancePhase + Math.PI);
  while (fromLine > Math.PI) fromLine -= 2 * Math.PI;
  while (fromLine < -Math.PI) fromLine += 2 * Math.PI;
  return { signal, noise, id, threshold: REF.threshold, parts, fromLine, ferrous: ref.sum.X <= 0, wsum };
}

// Deepest point (cm below the surface) where one object directly under the coil is still detected.
export function maxDepth(det, soil, type, targets = TARGETS, xCm = 60) {
  const t = targets[type];
  const { noise, balancePhase } = noiseAt(det, soil, xCm);
  const G = gain(det);
  let unit = 0;
  for (const fk of det.freqs) unit += useful(targetVector(t, fk), balancePhase);
  unit = (unit / det.freqs.length) * (det.fmf ? 1.08 : 1) * G;
  const need = (REF.threshold + noise) / Math.max(1e-12, unit);
  if (need >= 1) return 0;
  const p = 3 * (1 + 0.15 * det.reactNorm);
  const a = det.coilRadius;
  const z = Math.sqrt(Math.max(0, (a * a) / Math.pow(need, 1 / p) - a * a));
  return Math.max(0, z - det.height);
}

// Half width (cm) of the detection zone of one object at a given depth.
export function halfWidth(det, soil, type, depth, targets = TARGETS) {
  const zMax = maxDepth(det, soil, type, targets);
  if (depth >= zMax) return 0;
  const zc = zMax + det.height, z = depth + det.height;
  // same threshold coupling as at zMax: a²+(x·LATERAL)²+z² = a²+zc²
  return Math.sqrt(Math.max(0, zc * zc - z * z)) / LATERAL;
}

// ---------- raw (unfiltered) coil vectors, for a time-domain detector ----------
// Same physics as evaluate(), but returns the summed vector per frequency (targets + ground) before any
// motion filtering, plus the electronics/EMI noise level. A motion detector (see motion.mjs) filters these
// vectors over time; ground balance and target ID are then applied to the filtered vectors.
export function evaluateRaw(det, soil, objects, coilX, targets = TARGETS) {
  const bal = gbPhase(det.tracking ? groundValue(soil, det, coilX) : det.balance);
  const G = gain(det);
  const perFreq = det.freqs.map((fk) => {
    let X = 0, R = 0;
    for (const o of objects) {
      const t = targets[o.type];
      if (!t) continue;
      const c = coupling(det.coilRadius, o.x - coilX, o.depth + det.height, det.reactNorm);
      const v = targetVector(t, fk);
      X += v.X * c; R += v.R * c;
    }
    const g = groundVector(soil, fk, coilX, det);
    // viscosity: part of the mineral signal that does not lie on the balance line
    const visc = 0.5 * g.mineralMag * soil.viscosity * soilWave(coilX * 0.6 + 11);
    return { fk, X: G * X, R: G * R, gX: G * (g.X + visc * Math.cos(bal)), gR: G * (g.R - visc * Math.sin(bal)) };
  });
  const emi = (det.emi / 10) * EMI_SCALE * (det.scanned ? 0.3 : 1);
  return { perFreq, balancePhase: bal, electronicNoise: G * (NOISE_FLOOR + emi), threshold: REF.threshold, fmf: !!det.fmf };
}
