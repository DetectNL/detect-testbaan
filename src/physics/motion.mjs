// Detect XP Simulator – motion detector signal chain (time domain).
// Pure functions, no DOM: usable in a browser, Node, or ported to a game engine.
//
// A VLF motion detector does not see the static vector of an object: it sees how that vector CHANGES while
// the coil moves. After demodulation each channel (X and R, per frequency) passes a band-pass filter:
//   * a high-pass ("motion") filter whose time constant is set by Reactivity / recovery speed. Low reactivity =
//     long time constant = more of a slow, deep signal survives, but the detector needs longer to recover, so
//     a nail next to a coin smears into it. High reactivity = short time constant = fast recovery, better
//     separation, a little less depth.
//   * a low-pass filter that removes electronic noise (audio filter / smoothing).
// Holding the coil still makes the signal die away (except in Pinpoint, which is non-motion).
// Ground signal that varies along the field also passes the filter: that is why mineralised soil
// "chatters" when you sweep and goes quiet when you stop.
//
// Because the filters are linear, filtering X and R separately and computing ground balance and target ID
// afterwards is exactly equivalent to filtering the vector. Noise added before the filter makes weak targets
// give unstable IDs, as on a real detector.

export const MOTION_VERSION = '1.0.0';
export const NOISE_STD = 0.33;

// Reactivity (0..1 of the detector's range) -> high-pass time constant in seconds.
// Assumption, tuned by ear and by the published behaviour (react 0 ≈ slow/deep, max ≈ very fast recovery).
export function hpTau(reactNorm) { return 0.13 * Math.exp(-1.5 * reactNorm); }
// Low-pass time constant in seconds (base smoothing plus optional audio filter 0..4).
export function lpTau(filter = 1) { return 0.006 + 0.006 * filter; }

// Gaussian noise (Box–Muller) with a small seeded generator, so tests are repeatable.
export function makeRng(seed = 1) {
  let x = seed >>> 0 || 1;
  const u = () => ((x = (x * 1664525 + 1013904223) >>> 0) + 0.5) / 4294967296;
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
}

// Filter state per frequency: one band-pass for the target path (with electronic noise) and one for the
// ground path, so that ground balance can be applied to the filtered ground signal (linear, so equivalent
// to filtering the sum).
const bp = () => ({ inp: 0, hp: 0, lp: 0, init: false });
function bpStep(f, x, aH, aL) {
  if (!f.init) { f.inp = x; f.init = true; }
  f.hp = aH * (f.hp + x - f.inp);
  f.inp = x;
  f.lp += aL * (f.hp - f.lp);
  return f.lp;
}
export function createMotion(nFreq, opts = {}) {
  const st = Array.from({ length: nFreq }, () => ({ X: bp(), R: bp(), gX: bp(), gR: bp() }));
  return { st, rng: opts.rng || makeRng(opts.seed || 7), norm: 1 };
}

// Advance the filters by dt seconds with the raw per-frequency vectors from evaluateRaw().
// cfg = { reactNorm, filter, pinpoint }
export function stepMotion(m, raw, dt, cfg) {
  const tH = cfg.pinpoint ? 4 : hpTau(cfg.reactNorm);
  const tL = lpTau(cfg.filter ?? 1);
  const aH = tH / (tH + dt);
  const aL = dt / (tL + dt);
  // Noise per sample, scaled so that after the low-pass (and normalisation) its standard deviation is
  // NOISE_STD x the model's noise level, whatever dt is. Peaks of ~3 sigma then reach the noise margin that
  // the static model (evaluate/maxDepth) uses.
  const nStd = ((raw.electronicNoise || 0) * NOISE_STD * Math.sqrt(2 * tL / Math.max(dt, 1e-4))) / m.norm;
  if (m.st.length !== raw.perFreq.length) m.st = raw.perFreq.map(() => ({ X: bp(), R: bp(), gX: bp(), gR: bp() }));
  return raw.perFreq.map((p, i) => {
    const s = m.st[i];
    const X = bpStep(s.X, p.X + nStd * m.rng(), aH, aL) * m.norm;
    const R = bpStep(s.R, p.R + nStd * m.rng(), aH, aL) * m.norm;
    const gX = bpStep(s.gX, p.gX || 0, aH, aL) * m.norm;
    const gR = bpStep(s.gR, p.gR || 0, aH, aL) * m.norm;
    return { fk: p.fk, X, R, gX, gR, rawX: p.X, rawR: p.R };
  });
}

// Peak gain of the filter chain for a target pulse of half-width w (cm) passed at speed v (cm/s).
// Used once to normalise the chain so that the static calibration (refDepth) holds at a normal sweep.
export function pulseGain(reactNorm, filter, wCm, vCms, dt = 0.002) {
  const m = createMotion(1, { seed: 3 });
  let peak = 0;
  const T = (6 * wCm) / vCms;
  for (let t = -T / 2; t < T; t += dt) {
    const x = t * vCms;
    const amp = Math.exp(-(x * x) / (2 * wCm * wCm));
    const out = stepMotion(m, { perFreq: [{ fk: 1, X: amp, R: 0, gX: 0, gR: 0 }], electronicNoise: 0 }, dt, { reactNorm, filter });
    peak = Math.max(peak, out[0].X);
  }
  return peak;
}

// Reference: a pulse of ~9 cm half-width (coin at medium depth under a 28 cm coil) at 100 cm/s, mid reactivity.
export const MOTION_REF = { w: 9, v: 100, reactNorm: 0.4, filter: 1 };
export function normalise(m, ref = MOTION_REF) {
  m.norm = 1 / pulseGain(ref.reactNorm, ref.filter, ref.w, ref.v);
  return m;
}

// Read the filtered vectors as a detector would: ground-balanced signal strength, target ID and phase.
// P = the physics model module (needs useful() and idFromVector()).
// Readout: ground balance, lobe check, signal strength, target ID.
// Lobe check: after the high-pass, every target gives a leading lobe and a reversed trailing lobe
// (overshoot). Where the filtered vector points against the objects actually under the coil, it is overshoot:
// it is suppressed and gives no ID. Overshoot of one object that overlaps the next one is NOT removed: that
// is the recovery/masking effect that Reactivity controls.
export function readout(P, m, filt, raw, dt = 0.004, cfg = {}) {
  const bal = raw.balancePhase;
  const cb = Math.cos(bal), sb = Math.sin(bal);
  const vs = filt.map((f) => {
    const along = f.gR * cb + f.gX * sb;
    const gpR = f.gR - along * cb, gpX = f.gX - along * sb;
    const v = { X: f.X + gpX, R: f.R + gpR };
    return { v, fk: f.fk, u: Math.hypot(v.X, v.R) * Math.abs(Math.sin(Math.atan2(v.X, v.R) - bal)), g: Math.hypot(gpX, gpR) };
  });
  let sig = vs.reduce((a, x) => a + x.u, 0) / vs.length * (raw.fmf ? 1.08 : 1);
  const lead = vs[vs.length - 1].v;
  const lf = filt[filt.length - 1];
  // Overshoot if it points against the objects under the coil, or if its resistive part is clearly negative:
  // no real conductor has R < 0, only the reversed lobe of a previous (e.g. iron) target does.
  const reversed = lf.X * lf.rawX + lf.R * lf.rawR < 0 || lf.R < -0.25 * Math.hypot(lf.X, lf.R);
  if (reversed) sig *= 0.12;
  let idW = 0, idSum = 0, ferro = 0, idMin = 99, idMax = 0;
  if (!reversed) {
    for (const x of vs) {
      const id = P.idFromVector(x.v, x.fk);
      if (id === null) continue;
      idMin = Math.min(idMin, id); idMax = Math.max(idMax, id);
      idSum += id * (x.u + 1e-12); idW += x.u + 1e-12;
      if (x.v.X < 0) ferro += x.u;
    }
  }
  const phi = Math.atan2(lead.X, lead.R);
  let fromLine = phi - (bal + Math.PI);
  while (fromLine > Math.PI) fromLine -= 2 * Math.PI;
  while (fromLine < -Math.PI) fromLine += 2 * Math.PI;
  return {
    // ferroShare: part of the signal that reads ferrous on some frequencies (bottle caps: ~half; iron: ~all)
    signal: sig, id: idW > 0 ? idSum / idW : null, ferrous: idW > 0 && ferro > idW * 0.5, ferroShare: idW > 0 ? ferro / idW : 0, idSpread: idW > 0 ? idMax - idMin : 0, reversed,
    fromLine, threshold: raw.threshold, ground: vs.reduce((a, x) => a + x.g, 0) / vs.length,
  };
}

// Pinpoint is non-motion: pressing it retunes the channel at the current coil position.
export function retune(m) { for (const s of m.st) for (const k of ['X', 'R', 'gX', 'gR']) { s[k].init = false; s[k].hp = 0; s[k].lp = 0; } m.lobe = null; }
