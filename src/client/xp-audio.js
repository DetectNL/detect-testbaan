// Detect XP Simulator – detector audio synthesis (AudioWorklet).
// Procedural, no samples. One target voice + one threshold voice.
//  * Target voice: band-limited (PolyBLEP) pulse/square oscillator.
//      - PWM: the pulse width follows the signal strength (weak = thin, buzzy pulse; strong = full square),
//        loudness follows it too. This is how XP describes its PWM audio.
//      - SQUARE: 50 % square, loudness follows the signal.
//      - LOW SQUARE (DEUS II V4.1): square through a 2-pole low-pass (~1.3 kHz): rounder, calmer.
//  * Morphing (ICON X audio types 3 and 6, DEUS II V4): a second sound is overlaid only for strong (surface)
//    targets, with a slight stereo chorus. Interval of the second voice (a fifth) is an assumption.
//  * Threshold voice: soft continuous hum at the threshold level; it ducks when a target sounds and is
//    blanked briefly when a rejected (iron) target passes, so the "hole" in the hum gives the iron away.
// Parameters arrive by port messages ~60x per second; everything is smoothed per sample to avoid clicks.

const TWO_PI = Math.PI * 2;

function polyBlep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

class Biquad {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.z1 = 0; this.z2 = 0; }
  lowpass(fc, q, fs) {
    const w = TWO_PI * fc / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    this.b0 = (1 - c) / 2 / a0; this.b1 = (1 - c) / a0; this.b2 = this.b0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

class XPAudio extends AudioWorkletProcessor {
  constructor() {
    super();
    this.p = { freq: 400, amp: 0, strength: 0, type: 'square', thrAmp: 0, thrFreq: 200, blank: 0, volume: 0.7, glide: 0 };
    this.cur = { freq: 400, amp: 0, strength: 0, thrAmp: 0, volume: 0.7 };
    this.ph = 0; this.thPh = 0; this.mphL = 0; this.mphR = 0; this.cur.morph = 0;
    this.lpLow = [new Biquad().lowpass(1300, 0.707, sampleRate), new Biquad().lowpass(1300, 0.707, sampleRate)];
    this.lpThr = new Biquad().lowpass(700, 0.707, sampleRate);
    this.dc = 0;
    this.port.onmessage = (e) => Object.assign(this.p, e.data);
  }
  process(_in, outputs) {
    const out = outputs[0];
    const L = out[0], R = out[1] || out[0];
    const fs = sampleRate;
    const p = this.p, c = this.cur;
    const kAmp = 1 - Math.exp(-1 / (0.004 * fs));        // 4 ms
    const kThr = 1 - Math.exp(-1 / (0.03 * fs));         // 30 ms
    const kVol = 1 - Math.exp(-1 / (0.05 * fs));
    const kF = p.glide ? 1 - Math.exp(-1 / (p.glide * fs)) : 1;
    for (let i = 0; i < L.length; i++) {
      c.amp += kAmp * (p.amp - c.amp);
      c.strength += kAmp * (p.strength - c.strength);
      c.freq += kF * (p.freq - c.freq);
      c.volume += kVol * (p.volume - c.volume);
      // threshold ducks under a target tone and is blanked by iron
      const thrTarget = p.blank ? 0 : p.thrAmp * Math.max(0, 1 - c.amp * 4);
      c.thrAmp += kThr * (thrTarget - c.thrAmp);

      // ----- target voice -----
      const dt = c.freq / fs;
      let s = 0;
      if (c.amp > 1e-5) {
        const D = p.type === 'pwm' ? 0.08 + 0.42 * Math.min(1, Math.max(0, c.strength)) : 0.5;
        const t = this.ph;
        let y = t < D ? 1 : -1;
        y += polyBlep(t, dt);
        let t2 = t - D; if (t2 < 0) t2 += 1;
        y -= polyBlep(t2, dt);
        y -= 2 * D - 1;                                      // remove DC of the pulse
        if (p.type === 'pwm') y *= 1 / Math.sqrt(Math.max(0.15, 4 * D * (1 - D))); // equal loudness across widths
        if (p.type === 'lowsquare') y = this.lpLow[1].run(this.lpLow[0].run(y)) * 1.25;
        s = y * c.amp;
      }
      this.ph += dt; if (this.ph >= 1) this.ph -= 1;

      // ----- threshold voice -----
      let th = 0;
      if (c.thrAmp > 1e-5) {
        const tdt = p.thrFreq / fs;
        let y = this.thPh < 0.5 ? 1 : -1;
        y += polyBlep(this.thPh, tdt);
        let t2 = this.thPh - 0.5; if (t2 < 0) t2 += 1;
        y -= polyBlep(t2, tdt);
        th = this.lpThr.run(y) * c.thrAmp;
        this.thPh += tdt; if (this.thPh >= 1) this.thPh -= 1;
      }
      // ----- morph voice (surface targets only) -----
      let mL = 0, mR = 0;
      const mTarget = p.morph ? Math.max(0, (c.strength - 0.55) / 0.45) * c.amp * 0.55 : 0;
      c.morph += kAmp * (mTarget - c.morph);
      if (c.morph > 1e-4) {
        const fL = c.freq * 1.5 / fs, fR = c.freq * 1.5 * 1.006 / fs;
        mL = (this.mphL < 0.5 ? 1 : -1) + polyBlep(this.mphL, fL) - polyBlep((this.mphL + 0.5) % 1, fL);
        mR = (this.mphR < 0.5 ? 1 : -1) + polyBlep(this.mphR, fR) - polyBlep((this.mphR + 0.5) % 1, fR);
        mL *= c.morph; mR *= c.morph;
        this.mphL += fL; if (this.mphL >= 1) this.mphL -= 1;
        this.mphR += fR; if (this.mphR >= 1) this.mphR -= 1;
      }
      let v = (s + th) * c.volume * 0.32;
      // gentle DC blocker + soft clip, like a small headphone amplifier
      this.dc += 0.0005 * (v - this.dc);
      v -= this.dc;
      const vl = Math.tanh((v + mL * c.volume * 0.32) * 1.4) / 1.4;
      const vr = Math.tanh((v + mR * c.volume * 0.32) * 1.4) / 1.4;
      L[i] = vl; if (R !== L) R[i] = vr;
    }
    return true;
  }
}

registerProcessor('xp-audio', XPAudio);
