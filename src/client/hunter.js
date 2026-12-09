// XTREM HUNTER: live signal trace of one object passed at three depths (own simplified model).
(() => {
  const root = document.getElementById('hunter');
  if (!root) return;
  const L = JSON.parse(root.dataset.labels);
  const $ = (s) => document.querySelector(s);
  const cv = $('#trace'), ctx = cv.getContext('2d');
  const OBJ = {
    pot: { size: 3.2, fe: false, depths: [40, 80, 120] },
    plate: { size: 4, fe: true, depths: [40, 80, 120] },
    coin: { size: 0.35, fe: false, depths: [10, 25, 40] },
    nail: { size: 0.3, fe: true, depths: [10, 25, 40] },
  };
  const st = { sens: 85, react: 1, iar: 0, ground: 87, audio: 2, threshold: 0, channel: 1, emi: 0, mineral: 'low', example: 'pot' };
  const N = 900;
  let trace = [], sweeping = false, cursor = 0, last = 0, sound = true;
  let rand = 1;
  const rnd = () => ((rand = (rand * 16807) % 2147483647) / 2147483647);

  function compute() {
    rand = 11;
    const o = OBJ[st.example];
    const idealGround = st.mineral === 'high' ? 72 : 87;
    const gbErr = Math.abs(st.ground - idealGround) / 10;
    const mineral = st.mineral === 'high' ? 1 : 0.3;
    const chanNoise = 0.3 + 0.7 * Math.abs(Math.sin(st.channel * 1.3 + st.emi));
    const noiseAmp = 0.02 + st.emi * 0.05 * chanNoise + gbErr * mineral * 0.05 * (st.sens / 99);
    const gain = 0.35 + (st.sens / 99) * 0.75;
    trace = new Array(N);
    const peaks = [];
    for (let k = 0; k < 3; k++) {
      const d = o.depths[k];
      const d0 = 32 * Math.pow(o.size, 0.55) * (1 - (st.react - 1) * 0.07) * (1 - mineral * 0.12);
      let amp = gain / (1 + Math.pow(d / d0, 3));
      if (o.fe) amp *= 1 - st.iar * 0.15;
      amp *= Math.pow(1, 1) * (1 + (st.audio - 2) * 0.12);
      const width = (0.045 + d / 3000) * (1 - (st.react - 1) * 0.18);
      peaks.push({ center: (k + 0.5) / 3, amp, width, d });
    }
    for (let i = 0; i < N; i++) {
      const x = i / N;
      let v = 0;
      for (const p of peaks) v += p.amp * Math.exp(-(((x - p.center) / p.width) ** 2));
      const drift = gbErr * mineral * 0.08 * Math.sin(x * 40 + st.ground);
      const noise = (rnd() - 0.5) * noiseAmp;
      trace[i] = Math.max(-0.2, v + drift + noise);
    }
    return peaks;
  }
  let peaks = compute();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.parentElement.clientWidth;
    const h = Math.max(240, Math.round(w * 0.44));
    cv.style.height = h + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    draw();
  }
  function draw() {
    const W = cv.width, H = cv.height, dpr = W / cv.clientWidth || 1;
    const base = H * 0.82, scale = H * 0.68;
    ctx.fillStyle = '#1c2a1f'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(200,220,190,.12)'; ctx.lineWidth = dpr;
    for (let i = 1; i < 10; i++) { ctx.beginPath(); ctx.moveTo((W * i) / 10, 0); ctx.lineTo((W * i) / 10, H); ctx.stroke(); }
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, (H * i) / 6); ctx.lineTo(W, (H * i) / 6); ctx.stroke(); }
    // threshold line
    const thrY = base - (st.threshold / 20) * scale * 0.25;
    ctx.strokeStyle = 'rgba(255,147,0,.6)'; ctx.setLineDash([6 * dpr, 6 * dpr]);
    ctx.beginPath(); ctx.moveTo(0, thrY); ctx.lineTo(W, thrY); ctx.stroke(); ctx.setLineDash([]);
    // trace
    const upto = sweeping ? cursor : N;
    ctx.strokeStyle = '#9ef07c'; ctx.lineWidth = 3 * dpr; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < upto; i++) { const x = (i / N) * W, y = base - trace[i] * scale; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    if (sweeping) { ctx.fillStyle = '#ff9300'; ctx.beginPath(); ctx.arc((cursor / N) * W, base - trace[Math.min(cursor, N - 1)] * scale, 6 * dpr, 0, 7); ctx.fill(); }
    // labels
    ctx.fillStyle = 'rgba(220,235,210,.85)'; ctx.font = `${13 * dpr}px Poppins, sans-serif`; ctx.textAlign = 'center';
    peaks.forEach((p, k) => {
      const d = p.d >= 100 ? (p.d / 100).toLocaleString() + ' m' : p.d + ' cm';
      ctx.fillText(`${L.pass} ${k + 1} · ${d}`, p.center * W, H - 12 * dpr);
    });
    ctx.textAlign = 'left'; ctx.fillText(L.examples[st.example], 12 * dpr, 22 * dpr);
  }

  // audio
  let ac = null, osc = null, gain = null;
  function audioInit() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination);
    osc = ac.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 300; osc.connect(gain); osc.start();
  }
  function play(v) {
    if (!ac) return;
    const n = ac.currentTime;
    const thr = st.threshold / 20 * 0.06;
    const level = sound ? Math.min(0.3, thr + Math.max(0, v) * 0.35) : 0;
    osc.frequency.setTargetAtTime(260 + Math.max(0, v) * 700, n, 0.02);
    gain.gain.setTargetAtTime(level, n, 0.02);
  }
  function loop(ts) {
    if (!sweeping) return;
    if (!last) last = ts;
    cursor += Math.max(1, Math.round((ts - last) / 8));
    last = ts;
    if (cursor >= N) cursor = 0;
    const v = trace[cursor];
    play(v);
    const best = Math.max(...peaks.map((p) => p.amp));
    $('#h-status').textContent = `${v > 0.15 ? L.signal : best < 0.1 ? L.none : L.weak} · ${L.scale}`;
    draw();
    requestAnimationFrame(loop);
  }
  const btn = $('#h-sweep');
  btn.addEventListener('click', () => {
    sweeping = !sweeping;
    btn.textContent = sweeping ? L.stop : L.start;
    if (sweeping) { audioInit(); if (ac && ac.state === 'suspended') ac.resume(); cursor = 0; last = 0; requestAnimationFrame(loop); }
    else { play(0); if (gain) gain.gain.value = 0; draw(); }
  });
  $('#h-sound').addEventListener('click', (e) => {
    sound = !sound; e.currentTarget.setAttribute('aria-pressed', String(sound));
    e.currentTarget.textContent = sound ? L.soundOn : L.soundOff;
  });
  root.addEventListener('input', (e) => {
    const k = e.target.dataset.h;
    if (k) { st[k] = Number(e.target.value); const o = document.getElementById(e.target.id + '-out'); if (o) o.textContent = e.target.value; }
    if (e.target.id === 'h-mineral') st.mineral = e.target.value;
    peaks = compute(); draw();
  });
  root.addEventListener('change', (e) => { if (e.target.id === 'h-mineral') { st.mineral = e.target.value; peaks = compute(); draw(); } });
  $('#h-example').addEventListener('change', (e) => { st.example = e.target.value; peaks = compute(); draw(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  resize();
})();
