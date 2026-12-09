// Run: node test/motion.test.mjs
import * as P from '../src/physics/model.mjs';
import * as Mo from '../src/physics/motion.mjs';

const det = (o = {}) => ({ freqs: [14, 40], fmf: true, coilRadius: 14, height: 2, sensNorm: 0.95, reactNorm: 0.4, balance: 88, tracking: false, emi: 1, scanned: false, ...o });

// Sweep the coil from x0 to x1 at v cm/s; returns peak readout and the ID at the peak and the detection count.
function sweep(objs, { d = det(), soil = 'clean', v = 100, x0 = 20, x1 = 100, dt = 0.004, filter = 1, seed = 5, pin = false } = {}) {
  const m = Mo.normalise(Mo.createMotion(d.freqs.length, { seed }));
  let peak = 0, idAtPeak = null, blips = 0, above = false, ids = [];
  const T = Math.abs(x1 - x0) / v, sign = Math.sign(x1 - x0);
  // settle the filters at the start position
  for (let t = 0; t < 1; t += dt) Mo.stepMotion(m, P.evaluateRaw(d, P.SOILS[soil], objs, x0), dt, { reactNorm: d.reactNorm, filter, pinpoint: pin });
  for (let t = 0; t <= T; t += dt) {
    const x = x0 + sign * v * t;
    // a real swing lifts the coil a little towards the ends
    const dh = { ...d, height: d.height + 1.5 * ((x - 60) / 40) ** 2 };
    const raw = P.evaluateRaw(dh, P.SOILS[soil], objs, x);
    const f = Mo.stepMotion(m, raw, dt, { reactNorm: d.reactNorm, filter, pinpoint: pin });
    const r = Mo.readout(P, m, f, raw, dt, { reactNorm: d.reactNorm, pinpoint: pin });
    const on = r.signal > r.threshold;
    if (on && !above) blips++;
    if (on && r.id !== null) ids.push(Math.round(r.id));
    above = on;
    if (r.signal > peak) { peak = r.signal; idAtPeak = r.id; }
  }
  return { peak: peak / P.REF.threshold, id: idAtPeak && Math.round(idAtPeak), blips, ids };
}
function still(objs, x, secs = 2, o = {}) {
  const d = o.d || det(), dt = 0.004;
  const m = Mo.normalise(Mo.createMotion(d.freqs.length, { seed: 9 }));
  let last = 0;
  // start 40 cm to the side (pinpoint is pressed there), move onto the target in 0.4 s, then hold still
  const x0 = x - 40;
  for (let t = 0; t < 0.5; t += dt) { const raw = P.evaluateRaw(d, P.SOILS.clean, objs, x0); Mo.stepMotion(m, raw, dt, { reactNorm: d.reactNorm, filter: 1, pinpoint: !!o.pin }); }
  if (o.pin) Mo.retune(m);
  for (let t = 0; t < secs; t += dt) { const xx = t < 0.4 ? x0 + (x - x0) * t / 0.4 : x; const raw = P.evaluateRaw(d, P.SOILS.clean, objs, xx); last = Mo.readout(P, m, Mo.stepMotion(m, raw, dt, { reactNorm: d.reactNorm, filter: 1, pinpoint: !!o.pin }), raw, dt, { reactNorm: d.reactNorm, pinpoint: !!o.pin }).signal; }
  return last / P.REF.threshold;
}

let fail = 0;
const check = (name, ok, info) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fail++; };
const coin = (depth, x = 60) => [{ type: 'silver-coin', x, depth }];

const s10 = sweep(coin(10));
check('silver coin at 10 cm is loud and reads ~89', s10.peak > 5 && Math.abs(s10.id - 89) <= 3, JSON.stringify({ peak: s10.peak.toFixed(1), id: s10.id }));
const sDeep = sweep(coin(40));
check('silver coin at 40 cm is not detected', sDeep.blips === 0, 'peak ' + sDeep.peak.toFixed(2));
// depth at normal sweep stays close to the static calibration (refDepth 28 cm)
let reach = 0; for (let z = 10; z < 45; z++) { if (sweep(coin(z), { seed: z }).peak > 1.0) reach = z; }
check('dynamic reach of silver coin near calibrated 28 cm', reach >= 23 && reach <= 32, reach + ' cm');
check('holding the coil still over a coin goes silent', still(coin(10), 60) < 0.5, still(coin(10), 60).toFixed(3));
check('pinpoint (non-motion) keeps the signal while still', still(coin(10), 60, 2, { pin: true }) > 3, still(coin(10), 60, 2, { pin: true }).toFixed(2));
const slow = sweep(coin(18), { v: 25 }), normal = sweep(coin(18), { v: 100 });
check('very slow sweep gives a weaker signal than a normal sweep', slow.peak < normal.peak, `${slow.peak.toFixed(2)} < ${normal.peak.toFixed(2)}`);
const lowR = sweep(coin(24), { d: det({ reactNorm: 0 }) }), hiR = sweep(coin(24), { d: det({ reactNorm: 1 }) });
check('low reactivity reaches deeper than high reactivity', lowR.peak > hiR.peak, `${lowR.peak.toFixed(2)} > ${hiR.peak.toFixed(2)}`);
// separation: nail 9 cm beside a coin. Pulse IDs are signal-weighted like the display.
function pulses(objs, d, v = 120) {
  const m = Mo.normalise(Mo.createMotion(d.freqs.length, { seed: 3 })), dt = 0.004, out = [];
  for (let t = 0; t < 0.5; t += dt) Mo.stepMotion(m, P.evaluateRaw(d, P.SOILS.clean, objs, 10), dt, { reactNorm: d.reactNorm });
  let sum = 0, w = 0;
  for (let t = 0; t < 110 / v; t += dt) {
    const raw = P.evaluateRaw(d, P.SOILS.clean, objs, 10 + v * t);
    const r = Mo.readout(P, m, Mo.stepMotion(m, raw, dt, { reactNorm: d.reactNorm }), raw, dt, { reactNorm: d.reactNorm });
    if (r.signal > r.threshold && r.id !== null) { const q = (r.signal / r.threshold) ** 2; sum += r.id * q; w += q; } else if (w) { out.push(Math.round(sum / w)); sum = 0; w = 0; }
  }
  return out;
}
const pair = [{ type: 'silver-coin', x: 60, depth: 8 }, { type: 'nail', x: 69, depth: 6 }];
const pLo = pulses(pair, det({ reactNorm: 0 })), pHi = pulses(pair, det({ reactNorm: 1 }));
check('high reactivity separates coin and nail (coin ID closer to 89, nail heard apart)', Math.abs(pHi[0] - 89) < Math.abs(pLo[0] - 89) && pHi.length > pLo.length, `react 0: ${pLo} · react max: ${pHi}`);
const nail = sweep([{ type: 'nail', x: 60, depth: 6 }]);
check('nail reads ferrous (ID < 10)', nail.id !== null && nail.id < 10, 'id ' + nail.id);
const quiet = sweep([], { soil: 'clean' }), mineralOff = sweep([], { soil: 'mineral', d: det({ balance: 40 }) }), mineralOn = sweep([], { soil: 'mineral', d: det({ balance: 80, sensNorm: 0.8 }) });
check('empty clean soil is quiet', quiet.blips === 0, 'peak ' + quiet.peak.toFixed(2));
check('mineral soil without ground balance chatters', mineralOff.blips > 0, 'blips ' + mineralOff.blips + ' peak ' + mineralOff.peak.toFixed(2));
check('mineral soil balanced at sensitivity 80 is (nearly) quiet', mineralOn.blips <= 1, 'blips ' + mineralOn.blips + ' peak ' + mineralOn.peak.toFixed(2));
const weak = sweep(coin(25), { seed: 2 }), weakIds = weak.ids;
const spread = weakIds.length ? Math.max(...weakIds) - Math.min(...weakIds) : 0;
check('deep coin gives a less stable ID than a shallow one', spread > (Math.max(...s10.ids) - Math.min(...s10.ids)), `spread deep ${spread} vs shallow ${Math.max(...s10.ids) - Math.min(...s10.ids)}`);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
