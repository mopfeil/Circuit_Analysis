
// ============================================================= helpers for this page
const VFS = 4;                                             // full scale 0 … 4 V as in the lecture
const quant = (v, N) => { const L = VFS / 2 ** N; let c = Math.floor(v / L); c = Math.max(0, Math.min(2 ** N - 1, c)); return (c + 0.5) * L; };
const codeOf = (v, N) => { const L = VFS / 2 ** N; return Math.max(0, Math.min(2 ** N - 1, Math.floor(v / L))); };
const sig2 = v => { if (v === 0) return 0; const m = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1); return Math.round(v / m) * m; };
const fHz = f => f >= 1e6 ? fm(f / 1e6, 2) + " MHz" : f >= 1000 ? fm(f / 1000, f >= 1e4 ? 1 : 2) + " kHz" : fm(f, f < 10 ? 2 : (f < 100 ? 1 : 0)) + " Hz";
const fT = t => t === 0 ? "0" : t >= 1e-3 ? fm(t * 1e3, 2) + " ms" : t >= 1e-6 ? fm(t * 1e6, 2) + " µs" : t >= 1e-9 ? fm(t * 1e9, 2) + " ns" : fm(t * 1e12, 1) + " ps";
const fV = v => Math.abs(v) >= 1 ? fm(v, 3) + " V" : Math.abs(v) >= 1e-3 ? fm(v * 1e3, Math.abs(v) >= 0.1 ? 1 : 2) + " mV" : fm(v * 1e6, 1) + " µV";
const dB = (p) => 10 * Math.log10(Math.max(p, 1e-300));
const enob = s => (s - 1.76) / 6.02;
const gauss = seed => { const r = rng(seed); let spare = null; return () => { if (spare !== null) { const s = spare; spare = null; return s; } const u = Math.max(r(), 1e-12), v = r(), m = Math.sqrt(-2 * Math.log(u)); spare = m * Math.sin(2 * PI * v); return m * Math.cos(2 * PI * v); }; };
const cplx = (re, im) => ({ re, im, abs: Math.hypot(re, im), arg: Math.atan2(im, re) });
const Hfilt = (f, kind, fc = 2.34) => { const u = f / fc; if (kind === 1) { const d = 1 + u * u; return cplx(1 / d, -u / d); }
  if (kind === 2) { const a = 1 - u * u, b = Math.SQRT2 * u, d = a * a + b * b; return cplx(a / d, -b / d); } return cplx(1, 0); };
function hline(P, ctx, y, col, dash = true) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(dash ? [3, 3] : []); ctx.beginPath(); ctx.moveTo(P.L, P.Y(y)); ctx.lineTo(P.L + P.W, P.Y(y)); ctx.stroke(); ctx.restore(); }
function stairs(P, xs, ys, dt, col, o = {}) { const hx = [], hy = []; xs.forEach((x, i) => { hx.push(x, x + dt); hy.push(ys[i], ys[i]); }); P.line(hx, hy, col, o); }
function ring(P, ctx, x, y, col, r = 4) { if (x < P.x0 || x > P.x1) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.X(x), P.Y(y), r, 0, 2 * PI); ctx.stroke(); ctx.restore(); }
function shadeX(P, ctx, xa, xb, col, alpha = 0.15) { ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = alpha; const a = P.X(Math.max(xa, P.x0)), b = P.X(Math.min(xb, P.x1)); if (b > a) ctx.fillRect(a, P.T, b - a, P.H); ctx.restore(); }
// spectrum as peak-per-pixel polyline; xs must be ascending
function specLine(P, ctx, xs, ys, col) {
  const px = [], py = []; let cur = -1, best = -Infinity, bx = 0;
  for (let i = 0; i < xs.length; i++) { if (xs[i] < P.x0 || xs[i] > P.x1) continue; const p = Math.floor(P.X(xs[i]));
    if (p !== cur) { if (cur >= 0) { px.push(bx); py.push(best); } cur = p; best = ys[i]; bx = xs[i]; } else if (ys[i] > best) { best = ys[i]; bx = xs[i]; } }
  if (cur >= 0) { px.push(bx); py.push(best); }
  P.line(px, py, col, { lw: 1.2 });
}

// ============================================================= hero
reg(() => {
  const c = canvasCtx($("cv-hero"), 0.55, 0.7);
  const P = Panel(c, { x: [0, 2.2], y: [0, 4.1], lm: 30, bot: 22 });
  const N = 3, fs = 5, f = 0.5, x = t => 2 + 1.6 * Math.sin(2 * PI * f * t + 0.3);
  for (let k = 1; k < 8; k++) hline(P, c.ctx, k * 0.5, COL.ghost, false);
  const t = lin(0, 2.2, 400); P.line(t, t.map(x), COL.teal, { lw: 2.2 });
  const tk = [], yq = []; for (let k = 0; k * (1 / fs) <= 2.2; k++) { tk.push(k / fs); yq.push(quant(x(k / fs), N)); }
  stairs(P, tk, yq, 1 / fs, COL.acc, { lw: 2.6 });
  tk.forEach(tt => P.dot(tt, x(tt), COL.ink, 4));
  P.axes("", COL.ink, [0, 1, 2, 3, 4], v => v + " V");
  P.xticks(0, 2.2, 0.2, "t / s", v => fm(v, 1));
  P.text(0.05, 3.95, "analog x(t)", COL.teal); P.text(2.15, 3.95, "samples · 3-bit codes", COL.acc, "right");
});

// ============================================================= 1 · two discretizations
const S1 = { f: 0.5, fs: 5, bits: 3, a: 1.5 };
const drawS1 = reg(() => {
  const { f, fs, bits, a } = S1, Ts = 1 / fs, LSB = VFS / 2 ** bits;
  const x = t => 2 + a * Math.sin(2 * PI * f * t);
  const W = Math.min(Math.max(2 / f, 8 * Ts), 40 * Ts);
  const c = canvasCtx($("cv-d"), 0.72, 1.05);
  let P = Panel(c, { frac: [0, 0.68], x: [0, W], y: [0, 4.15] });
  if (bits <= 6) for (let k = 1; k < 2 ** bits; k++) hline(P, c.ctx, k * LSB, COL.ghost, false);
  P.axes("x(t) teal · S&H output violet · quantized (bin centre) orange", COL.ink, [0, 1, 2, 3, 4], v => v + " V");
  const tt = lin(0, W, 800); P.line(tt, tt.map(x), COL.teal, { lw: 2 });
  const tk = [], hv = [], qv = []; for (let k = 0; k * Ts <= W + 1e-9; k++) { tk.push(k * Ts); hv.push(x(k * Ts)); qv.push(quant(x(k * Ts), bits)); }
  stairs(P, tk, hv, Ts, COL.violet, { lw: 1.6, dash: true });
  stairs(P, tk, qv, Ts, COL.acc, { lw: 2.4 });
  tk.forEach((t, i) => P.dot(t, hv[i], COL.ink, 3.5));
  if (bits <= 4 && tk.length <= 26) tk.forEach((t, i) => { const cd = codeOf(hv[i], bits); P.text(t + Ts / 2, Math.min(4.05, qv[i] + 0.22), cd.toString(2).padStart(bits, "0"), COL.acc, "center"); });
  P.xticks(0, W, nice([0, W])[1] - nice([0, W])[0] || W / 5, "t / s", v => fm(v, 2));
  const e = tk.map((t, i) => qv[i] - hv[i]);
  P = Panel(c, { frac: [0.68, 1], x: [0, W], y: [-0.75 * LSB, 0.75 * LSB] });
  P.axes("quantization error e = q − x at the samples (dotted: ±½ LSB)", COL.ink, [-LSB / 2, 0, LSB / 2], v => fV(v));
  hline(P, c.ctx, LSB / 2, COL.muted); hline(P, c.ctx, -LSB / 2, COL.muted);
  tk.forEach((t, i) => P.stem(t, e[i], COL.red, { r: 3, lw: 1.4 }));
  // statistics over many samples
  let s2e = 0, n = 3000; for (let k = 0; k < n; k++) { const v = 2 + a * Math.sin(2 * PI * f * k * Ts + 0.123); s2e += (quant(v, bits) - v) ** 2; }
  const erms = Math.sqrt(s2e / n), ps = a * a / 2;
  const clip = 2 + a > VFS || 2 - a < 0;
  const fa = aliasOf(f, fs);
  $("ro-d").textContent =
    `T_s = ${fm(Ts * 1000, 1)} ms, ${fm(fs / f, 1)} samples per signal period; f_s/2 = ${fHz(fs / 2)}\n` +
    (f < fs / 2 ? `f = ${fHz(f)} < f_s/2: the samples describe the signal completely\n` : `f = ${fHz(f)} ≥ f_s/2: ALIASING – the samples look like ${fHz(fa)} (section 2)\n`) +
    `N = ${bits} bit: ${2 ** bits} codes, LSB = ${fV(LSB)}, error within ±${fV(LSB / 2)}\n` +
    `error rms over ${n} samples: ${fV(erms)}  (noise model LSB/√12 = ${fV(LSB / Math.sqrt(12))})\n` +
    `SNR measured ${fm(dB(ps / (s2e / n)), 1)} dB, model ${fm(dB(ps / (LSB * LSB / 12)), 1)} dB  (full-scale sine: 6.02·${bits}+1.76 = ${fm(6.02 * bits + 1.76, 1)} dB)` +
    (clip ? "\nthe sine leaves 0 … 4 V: clipping!" : "") +
    (fs / f < 30 && Math.abs(fs / f - Math.round(fs / f)) < 1e-9 ? `\nf_s/f is an integer: only ${Math.round(fs / f)} different sample phases – the error repeats and is not really noise-like` : "");
});
bindRange("d-f", () => { S1.f = +$("d-f").value; drawS1(); }, v => fHz(v));
bindRange("d-fs", () => { S1.fs = +$("d-fs").value; drawS1(); }, v => fHz(v));
bindRange("d-bits", () => { S1.bits = +$("d-bits").value; drawS1(); }, v => v + " bit");
bindRange("d-a", () => { S1.a = +$("d-a").value; drawS1(); }, v => fm(v, 2) + " V");

// ============================================================= 2 · aliasing
const S2 = { f: 4, fs: 5, ph: 30, filt: 0 };
const drawS2 = reg(() => {
  const { f, fs, filt } = S2, ph = S2.ph * PI / 180, Ts = 1 / fs, W = 12 * Ts;
  const H = Hfilt(f, filt), amp = H.abs, phi = ph + H.arg;
  const r = ((f % fs) + fs) % fs, fa = r <= fs / 2 ? r : fs - r, sg = r <= fs / 2 ? 1 : -1;
  let c = canvasCtx($("cv-a-time"), 0.42, 0.62);
  let P = Panel(c, { x: [0, W], y: [-1.25, 1.25] });
  P.axes(filt ? "signal after the filter (teal), samples, alias through the samples (orange, dashed)" : "signal (teal), samples, alias through the samples (orange, dashed)", COL.ink, [-1, 0, 1], v => fm(v, 0) + " V");
  const np = Math.min(24000, Math.max(800, Math.ceil(W * f * 40))), tt = lin(0, W, np);
  P.line(tt, tt.map(t => amp * Math.cos(2 * PI * f * t + phi)), COL.teal, { lw: 1.4, alpha: 0.85 });
  const ta = lin(0, W, 600); P.line(ta, ta.map(t => amp * Math.cos(2 * PI * fa * t + sg * phi)), COL.acc, { lw: 2.6, dash: true });
  for (let k = 0; k <= 12; k++) P.stem(k * Ts, amp * Math.cos(2 * PI * f * k * Ts + phi), COL.ink, { r: 4.5, lw: 1.4 });
  P.xticks(0, W, W / 12 * (W > 3 ? 2 : 1), "t / s", v => fm(v, 2));
  // folding diagram
  c = canvasCtx($("cv-a-fold"), 0.3, 0.5);
  const xmax = Math.max(3 * fs, Math.ceil((f + fs / 2) / (fs / 2)) * fs / 2);
  P = Panel(c, { x: [0, xmax], y: [0, fs / 2 * 1.18] });
  shadeX(P, c.ctx, 0, fs / 2, COL.teal, 0.12);
  P.axes("folding: apparent frequency vs. input frequency (shaded: 0 … f_s/2)", COL.ink, [0, fs / 2], v => fHz(v));
  const zx = [], zy = []; for (let k = 0; k * fs / 2 <= xmax + 1e-9; k++) { zx.push(k * fs / 2); zy.push(k % 2 ? fs / 2 : 0); }
  P.line(zx, zy, COL.violet, { lw: 2 });
  for (let k = 1; k * fs <= xmax + 1e-9; k++) P.vline(k * fs, COL.muted);
  P.dot(f, fa, COL.acc, 6); P.vline(f, COL.acc);
  P.xticks(0, xmax, nice([0, xmax])[1] - nice([0, xmax])[0], "f / Hz", v => fm(v, 1));
  const lsb3 = VFS / 8, lsb12 = VFS / 4096;
  $("ro-a").textContent =
    `f = ${fHz(f)}, f_s = ${fHz(fs)}, Nyquist frequency f_s/2 = ${fHz(fs / 2)}\n` +
    (f < fs / 2 ? `f < f_s/2: no aliasing, the dashed sine is the signal itself\n` : `alias: |${fm(f, 2)} − ${Math.round((f - sg * fa) / fs)}·${fm(fs, 2)}| Hz = ${fHz(fa)}${fa < 1e-9 ? "  → a constant offset on every sample" : ""}\n`) +
    `filter: ${["none", "RC, f_c = 2.34 Hz", "2nd-order Butterworth, f_c = 2.34 Hz"][filt]} → |H(f)| = ${fm(20 * Math.log10(amp), 1)} dB, amplitude ${fV(amp)} of 1 V\n` +
    (f >= fs / 2 ? `alias amplitude ${fV(amp)}: ${amp < lsb3 / 2 ? "below" : "above"} ½ LSB of 3 bit (${fV(lsb3 / 2)}), ${amp < lsb12 / 2 ? "below" : "above"} ½ LSB of 12 bit (${fV(lsb12 / 2)})` : `wanted signal passes with ${fm(100 * amp, 1)} % amplitude`);
});
const segA = bindSeg("a-filt", () => { S2.filt = segA(); drawS2(); }); S2.filt = segA();
const setA = (id, key, fmtOut) => bindRange(id, () => { S2[key] = +$(id).value; drawS2(); }, fmtOut);
setA("a-f", "f", fHz); setA("a-fs", "fs", fHz); setA("a-ph", "ph", v => v + "°");
const PRE_A = [
  { f: 4, fs: 5, ph: 30, note: "A 4 Hz cosine sampled at 5 Hz gives the same samples as a 1 Hz cosine. Nothing after the sampler can tell them apart." },
  { f: 50, fs: 5, ph: 30, note: "Capstone: 50 Hz = 10·f_s. Every sample hits the hum at the same phase: a constant offset that nobody notices. Change the phase – the offset changes. Then switch on the RC filter: −26.6 dB." },
  { f: 49, fs: 5, ph: 30, note: "|49 − 10·5| = 1 Hz: the hum shows up as a slow 1 Hz wobble of the readings – at least it is visible." },
  { f: 2, fs: 5, ph: 30, note: "2 Hz < f_s/2 = 2.5 Hz: the sine through the samples is the signal itself. Only 2.5 samples per period, but enough." },
];
const applyA = i => { const p = PRE_A[i]; Object.assign(S2, { f: p.f, fs: p.fs, ph: p.ph });
  [["a-f", p.f, fHz], ["a-fs", p.fs, fHz], ["a-ph", p.ph, v => v + "°"]].forEach(([id, v, ff]) => { $(id).value = v; $(id + "-o").textContent = ff(v); });
  $("a-pre-note").textContent = p.note; drawS2(); };
document.querySelectorAll("#a-pre button").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("#a-pre button").forEach(o => o.setAttribute("aria-pressed", o === b)); applyA(+b.dataset.v); }));
$("a-pre-note").textContent = PRE_A[0].note;

// ============================================================= 3 · quantization and jitter
const S3 = { bits: 12, fv: 200, fsv: 368, jv: 400, a: 2, nz: 0 };
const logF = v => sig2(10 ** (1 + v / 100));
const jitOf = v => v === 0 ? 0 : sig2(10 ** (-10 + v / 100));
const NF = 4096;
const drawS3 = reg(() => {
  const N = S3.bits, fs = logF(S3.fsv), A = S3.a, sj = jitOf(S3.jv), sn = S3.nz * 1e-6, LSB = VFS / 2 ** N;
  let f = logF(S3.fv), note = "";
  if (f >= fs / 2) { note = `\nf ≥ f_s/2 would alias (section 2): simulated at the highest allowed bin instead`; f = fs / 2 * 0.98; }
  let k = Math.round(f / fs * NF); if (k % 2 === 0) k += (k < f / fs * NF) ? 1 : -1; k = Math.max(1, Math.min(NF / 2 - 1, k));
  const fe = k * fs / NF, w = 2 * PI * fe;
  const gj = gauss(11), gn = gauss(23);
  const y = new Float64Array(NF), xi = new Float64Array(NF), ej = new Float64Array(NF), eq = new Float64Array(NF);
  let pe = 0, pj = 0, pq = 0, clipped = false;
  for (let n = 0; n < NF; n++) {
    const t = n / fs, d = sj * gj(), nzv = sn * gn();
    xi[n] = 2 + A * Math.sin(w * t);
    const xs = 2 + A * Math.sin(w * (t + d));
    const vin = xs + nzv; if (vin < 0 || vin > VFS) clipped = true;
    y[n] = quant(vin, N); ej[n] = xs - xi[n]; eq[n] = y[n] - vin;
    pe += (y[n] - xi[n]) ** 2; pj += ej[n] ** 2; pq += eq[n] ** 2;
  }
  pe /= NF; pj /= NF; pq /= NF;
  const ps = A * A / 2, Pq = LSB * LSB / 12, Pj = (A * w * sj) ** 2 / 2, Pn = sn * sn;
  // time view
  const M = Math.min(40, Math.max(12, Math.ceil(2.5 * fs / fe)));
  let c = canvasCtx($("cv-n-time"), 0.6, 0.95);
  let P = Panel(c, { frac: [0, 0.5], x: [0, M / fs], y: [2 - A * 1.15 - 0.05, 2 + A * 1.15 + 0.05] });
  P.axes("ADC output y[n] (dots) on the ideal signal", COL.ink, nice([2 - A, 2 + A]), v => fm(v, 2) + " V");
  const tt = lin(0, M / fs, 600); P.line(tt, tt.map(t => 2 + A * Math.sin(w * t)), COL.ghost, { lw: 1.6 });
  for (let n = 0; n <= M; n++) P.dot(n / fs, y[n], COL.acc, 3.5);
  P.xticks(0, M / fs, nice([0, M / fs])[1] - nice([0, M / fs])[0], "t", v => fT(v));
  const e = Array.from({ length: M + 1 }, (_, n) => y[n] - xi[n]);
  const em = Math.max(LSB * 0.8, ...e.map(Math.abs)) * 1.15;
  P = Panel(c, { frac: [0.5, 1], x: [0, M / fs], y: [-em, em] });
  P.axes("error y[n] − x(t_n): red total, teal jitter part (dotted: ±½ LSB)", COL.ink, nice([-em, em]), v => fV(v));
  hline(P, c.ctx, LSB / 2, COL.muted); hline(P, c.ctx, -LSB / 2, COL.muted);
  for (let n = 0; n <= M; n++) { P.stem(n / fs, e[n], COL.red, { r: 3, lw: 1.6 }); ring(P, c.ctx, n / fs, ej[n], COL.teal, 3); }
  // spectrum
  const re = Float64Array.from(y), im = new Float64Array(NF); fft(re, im, false);
  const xs = [], ys = []; for (let i = 1; i < NF / 2; i++) { xs.push(i * fs / NF); ys.push(20 * Math.log10(Math.max(Math.hypot(re[i], im[i]) / NF, 1e-12))); }
  c = canvasCtx($("cv-n-spec"), 0.36, 0.6);
  P = Panel(c, { x: [0, fs / 2], y: [-170, 5] });
  P.axes("spectrum of y in dBFS (FFT 4096) · dashed: noise floor per bin from the model", COL.ink, [-160, -120, -80, -40, 0]);
  specLine(P, c.ctx, xs, ys, COL.acc);
  const floor = dB((Pq + Pj + Pn) / NF); hline(P, c.ctx, floor, COL.teal);
  P.xticks(0, fs / 2, nice([0, fs / 2])[1] - nice([0, fs / 2])[0], "f", v => fHz(v));
  const sq = dB(ps / Pq), sjd = sj > 0 ? dB(ps / Pj) : Infinity, snd = sn > 0 ? dB(ps / Pn) : Infinity, tot = dB(ps / (Pq + Pj + Pn)), meas = dB(ps / pe);
  $("ro-n").textContent =
    `f = ${fHz(fe)} (snapped to an FFT bin), f_s = ${fHz(fs)}, A = ${fm(A, 2)} V (full scale: 2 V), LSB = ${fV(LSB)}\n` +
    `quantization: SNR_q = ${fm(sq, 1)} dB  (6.02·${N}+1.76 = ${fm(6.02 * N + 1.76, 1)} dB for a full-scale sine)\n` +
    (sj > 0 ? `jitter σ_j = ${fT(sj)}: ωσ_j = ${(w * sj).toExponential(2)} rad (sin x ≈ x error ${fm(100 * (1 - Math.sin(w * sj) / (w * sj || 1)), 4)} %),  SNR_j = −20log(2π f σ_j) = ${fm(sjd, 1)} dB\n` : `jitter σ_j = 0: no jitter noise\n`) +
    (sn > 0 ? `analog noise ${fV(sn)} rms: ${fm(snd, 1)} dB\n` : "") +
    `total: model ${fm(tot, 1)} dB → ENOB ${fm(enob(tot), 2)} bit;  measured ${fm(meas, 1)} dB → ENOB ${fm(enob(meas), 2)} bit\n` +
    `largest share: ${[["quantization", Pq], ["jitter", Pj], ["analog noise", Pn]].sort((p, q) => q[1] - p[1])[0][0]}` +
    (clipped ? "\nclipping at 0 V or 4 V: reduce the amplitude" : "") + note;
});
const setN = (id, key, fmtOut) => bindRange(id, () => { S3[key] = +$(id).value; drawS3(); }, fmtOut);
setN("n-bits", "bits", v => v + " bit"); setN("n-f", "fv", v => fHz(logF(v))); setN("n-fs", "fsv", v => fHz(logF(v)));
setN("n-jit", "jv", v => fT(jitOf(v))); setN("n-a", "a", v => fm(v, 2) + " V"); setN("n-nz", "nz", v => fV(v * 1e-6));
const TRIG = [200, 400, 530];
const segT = bindSeg("n-trig", () => { S3.jv = TRIG[segT()]; $("n-jit").value = S3.jv; $("n-jit-o").textContent = fT(jitOf(S3.jv)); drawS3(); });
$("n-jit").addEventListener("input", () => document.querySelectorAll("#n-trig button").forEach(b => b.setAttribute("aria-pressed", TRIG[+b.dataset.v] === +$("n-jit").value)));

// ============================================================= 4 · oversampling
const S4 = { bits: 6, osrv: 4, dith: 0, a: 1.8, inp: 0 };
const B = 1000, FS0 = 2 * B, NOUT = 512, K0 = 13, VDC = 1.3;
const drawS4 = reg(() => {
  const N = S4.bits, OSR = 2 ** S4.osrv, fs = OSR * FS0, NR = NOUT * OSR, LSB = VFS / 2 ** N, A = S4.a, sd = S4.dith * LSB, dc = S4.inp === 1;
  const f0 = K0 * FS0 / NOUT, w = 2 * PI * f0, g = gauss(5);
  const y = new Float64Array(NR), x = new Float64Array(NR);
  for (let n = 0; n < NR; n++) { x[n] = dc ? VDC : 2 + A * Math.sin(w * n / fs); y[n] = quant(x[n] + sd * g(), N); }
  // averaging + decimation
  const ya = new Float64Array(NOUT), xa = new Float64Array(NOUT);
  for (let m = 0; m < NOUT; m++) { let sy = 0, sx = 0; for (let i = 0; i < OSR; i++) { sy += y[m * OSR + i]; sx += x[m * OSR + i]; } ya[m] = sy / OSR; xa[m] = sx / OSR; }
  let pa = 0, pr = 0; for (let m = 0; m < NOUT; m++) pa += (ya[m] - xa[m]) ** 2; pa /= NOUT;
  for (let n = 0; n < NR; n++) pr += (y[n] - x[n]) ** 2; pr /= NR;
  // ideal digital low-pass: error spectrum in 0 … B
  const re = new Float64Array(NR), im = new Float64Array(NR); for (let n = 0; n < NR; n++) re[n] = y[n] - x[n];
  fft(re, im, false); const kB = Math.round(B / fs * NR); let pin = (re[0] ** 2 + im[0] ** 2); for (let k = 1; k <= kB; k++) pin += 2 * (re[k] ** 2 + im[k] ** 2); pin /= NR * NR;
  // time view: one signal period
  const W = 1 / f0, ps = A * A / 2;
  let c = canvasCtx($("cv-o-time"), 0.62, 0.95);
  const yr = dc ? [VDC - 3 * LSB, VDC + 3 * LSB] : [Math.max(0, 2 - A) - 0.1, Math.min(4, 2 + A) + 0.1];
  let P = Panel(c, { frac: [0, 0.52], x: [0, W * 1000], y: yr });
  if (dc || N <= 5) for (let k = 1; k < 2 ** N; k++) { const v = k * LSB; if (v > yr[0] && v < yr[1]) hline(P, c.ctx, v, COL.ghost, false); }
  P.axes(`ADC samples at ${fHz(fs)} (orange) · averaged over ${OSR} and decimated to ${fHz(FS0)} (teal)`, COL.ink, nice(yr), v => fm(v, dc ? 3 : 1) + " V");
  const step = Math.max(1, Math.floor(Math.round(W * fs) / 1500));
  c.ctx.save(); c.ctx.fillStyle = COL.acc; c.ctx.globalAlpha = 0.6;
  for (let n = 0; n < W * fs; n += step) c.ctx.fillRect(P.X(n / fs * 1000) - 1.2, P.Y(y[n]) - 1.2, 2.4, 2.4);
  c.ctx.restore();
  const tt = lin(0, W, 400); P.line(tt.map(t => t * 1000), tt.map(t => dc ? VDC : 2 + A * Math.sin(w * t)), COL.ink, { lw: 1.2, dash: true });
  const mt = [], mv = []; for (let m = 0; m * OSR / fs < W; m++) { mt.push(m * OSR / fs * 1000); mv.push(ya[m]); }
  stairs(P, mt, mv, OSR / fs * 1000, COL.teal, { lw: 2.4 });
  P.xticks(0, W * 1000, 2, "t / ms", v => fm(v, 0));
  const er = [], ea = []; for (let n = 0; n < W * fs; n += step) er.push([n / fs * 1000, y[n] - x[n]]);
  for (let m = 0; m < mt.length; m++) ea.push(ya[m] - xa[m]);
  const em = Math.max(LSB * (0.6 + 2.2 * S4.dith), LSB * 0.6);
  P = Panel(c, { frac: [0.52, 1], x: [0, W * 1000], y: [-em, em] });
  P.axes("error: raw samples (orange) and after averaging (teal); dotted ±½ LSB", COL.ink, [-LSB / 2, 0, LSB / 2], v => fm(v / LSB, 1) + " LSB");
  hline(P, c.ctx, LSB / 2, COL.muted); hline(P, c.ctx, -LSB / 2, COL.muted);
  c.ctx.save(); c.ctx.fillStyle = COL.acc; c.ctx.globalAlpha = 0.5; er.forEach(([t, v]) => c.ctx.fillRect(P.X(t) - 1.2, P.Y(v) - 1.2, 2.4, 2.4)); c.ctx.restore();
  stairs(P, mt, ea, OSR / fs * 1000, COL.teal, { lw: 2.4 });
  // spectrum of y (log f)
  const re2 = Float64Array.from(y), im2 = new Float64Array(NR); fft(re2, im2, false);
  const xs = [], ys = []; for (let k = 1; k < NR / 2; k++) { xs.push(Math.log10(k * fs / NR)); ys.push(20 * Math.log10(Math.max(Math.hypot(re2[k], im2[k]) / NR, 1e-12))); }
  c = canvasCtx($("cv-o-spec"), 0.36, 0.6);
  const lx0 = Math.log10(fs / NR), lx1 = Math.log10(fs / 2);
  P = Panel(c, { x: [lx0, Math.max(lx1, lx0 + 2.6)], y: [-150, 5] });
  shadeX(P, c.ctx, lx0, Math.log10(B), COL.teal, 0.14);
  P.axes("spectrum of the raw ADC output (dBFS) · shaded: band B · violet: averaging filter · dashed: noise floor", COL.ink, [-140, -100, -60, -20, 0]);
  specLine(P, c.ctx, xs, ys, COL.acc);
  hline(P, c.ctx, dB((LSB * LSB / 12 + sd * sd) / NR), COL.teal);
  const hx = [], hy = []; for (let i = 0; i <= 500; i++) { const lf = lx0 + (lx1 - lx0) * i / 500, ff = 10 ** lf, u = PI * ff / fs;
    const h = OSR === 1 ? 1 : Math.abs(Math.sin(u * OSR) / (OSR * Math.sin(u))); hx.push(lf); hy.push(20 * Math.log10(Math.max(h, 1e-8))); }
  P.line(hx, hy, COL.violet, { lw: 1.6 });
  P.xticks(Math.ceil(lx0), Math.floor(P.x1), 1, "f", v => fHz(10 ** v));
  const th = 6.02 * N + 1.76 + 10 * Math.log10(OSR) - 20 * Math.log10(2 / A), thd = dB(ps / ((LSB * LSB / 12 + sd * sd) / OSR));
  $("o-in-note").textContent = dc
    ? "A constant 1.30 V. Without dither every sample gives the same code and averaging changes nothing. Add about 0.5 LSB of dither: the codes start to toggle and the average converges to 1.30 V."
    : "A 51 Hz sine with 13 periods in the record. The sine itself keeps the quantization error busy, so oversampling works without dither.";
  $("ro-o").textContent =
    `N = ${N} bit (LSB = ${fV(LSB)}), OSR = ${OSR}: f_s = ${fHz(fs)}, band B = 1 kHz, output rate ${fHz(FS0)}\n` +
    (dc
      ? `raw samples: mean ${fm(y.reduce((s, v) => s + v, 0) / NR, 4)} V, rms error ${fV(Math.sqrt(pr))}\n` +
        `after averaging ${OSR}: mean ${fm(ya.reduce((s, v) => s + v, 0) / NOUT, 4)} V (true 1.3000 V), error ${fV(ya.reduce((s, v) => s + v, 0) / NOUT - VDC)}, scatter ${fV(Math.sqrt(ya.reduce((s, v) => s + (v - ya.reduce((q, z) => q + z, 0) / NOUT) ** 2, 0) / NOUT))} rms\n` +
        (sd === 0 ? `no dither: the error is a constant offset, averaging cannot remove it` : `with dither the code toggles; averaging recovers the value between two codes`)
      : `raw: SNR ${fm(dB(ps / pr), 1)} dB (ENOB ${fm(enob(dB(ps / pr)), 2)})\n` +
        `ideal digital low-pass to B: SNR ${fm(dB(ps / pin), 1)} dB  (model ${fm(thd, 1)} dB${sd === 0 ? `; 6.02N+1.76+10log OSR = ${fm(6.02 * N + 1.76 + 10 * Math.log10(OSR), 1)} dB at full scale` : ", dither power included"})\n` +
        `average ${OSR} + decimate: SNR ${fm(dB(ps / pa), 1)} dB → ENOB ${fm(enob(dB(ps / pa)), 2)} bit  (gain over raw: ${fm(dB(pr / pa), 1)} dB)`);
});
const setO = (id, key, fmtOut) => bindRange(id, () => { S4[key] = +$(id).value; drawS4(); }, fmtOut);
setO("o-bits", "bits", v => v + " bit"); setO("o-osr", "osrv", v => String(2 ** v)); setO("o-dith", "dith", v => fm(v, 2) + " LSB"); setO("o-a", "a", v => fm(v, 2) + " V");
const segI = bindSeg("o-in", () => { S4.inp = segI(); drawS4(); }); S4.inp = segI();

// ============================================================= 5 · sigma-delta
const S5 = { x: 0.25, m: 64 };
const drawS5 = reg(() => {
  const { x, m } = S5, K = Math.max(m, 128), SHOW = 64;
  const u = [], b = []; let uu = 0, bb = 0;
  for (let k = 0; k < K; k++) { uu = uu + x - bb; bb = uu >= 0.5 ? 1 : 0; u.push(uu); b.push(bb); }
  const c = canvasCtx($("cv-s"), 0.62, 0.95);
  let P = Panel(c, { frac: [0, 0.34], x: [0, SHOW], y: [-0.8, 1.3] });
  P.axes("integrator u_k (threshold ½ dotted)", COL.ink, [-0.5, 0, 0.5, 1]);
  hline(P, c.ctx, 0.5, COL.muted);
  stairs(P, u.slice(0, SHOW).map((_, k) => k), u.slice(0, SHOW), 1, COL.violet, { lw: 2 });
  P = Panel(c, { frac: [0.34, 0.62], x: [0, SHOW], y: [0, 1.1] });
  P.axes("bit stream b_k (first 64 bits)", COL.ink, [0, 1]);
  c.ctx.save(); c.ctx.fillStyle = COL.acc; for (let k = 0; k < SHOW; k++) if (b[k]) c.ctx.fillRect(P.X(k) + 1, P.Y(1), Math.max(1, P.X(k + 1) - P.X(k) - 2), P.Y(0) - P.Y(1)); c.ctx.restore();
  P.xticks(0, SHOW, 8, "k", v => fm(v, 0));
  P = Panel(c, { frac: [0.64, 1], x: [0, K], y: [Math.max(0, x - 0.3), Math.min(1, x + 0.3)] });
  P.axes(`running average over the last M = ${m} bits (teal), input x (dashed)`, COL.ink, nice([Math.max(0, x - 0.3), Math.min(1, x + 0.3)]), v => fm(v, 2));
  const ax = [], ay = []; let s = 0; for (let k = 0; k < K; k++) { s += b[k]; if (k >= m) s -= b[k - m]; if (k >= m - 1) { ax.push(k); ay.push(s / m); } }
  P.line(ax, ay, COL.teal, { lw: 2.2 }); hline(P, c.ctx, x, COL.ink);
  P.xticks(0, K, K / 8, "k", v => fm(v, 0));
  const ones = b.slice(0, m).reduce((p, q) => p + q, 0);
  $("ro-s").textContent =
    `x = ${fm(x, 3)} → ${fV(x * VFS)} at V_ref = 4 V\n` +
    `first ${m} bits: ${ones} ones → average ${fm(ones / m, 4)}, error ${fm((ones / m - x) * 1000, 1)}·10⁻³  (resolution 1/M = ${fm(1 / m, 4)} = ${fV(VFS / m)})\n` +
    `first bits: ${b.slice(0, 32).join("")}`;
});
bindRange("s-x", () => { S5.x = +$("s-x").value; drawS5(); }, v => fm(v, 3));
bindRange("s-m", () => { S5.m = +$("s-m").value; drawS5(); }, v => fm(v, 0));

// ============================================================= boot
const drawAll = () => { readColors(); renderers.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); };
let rt = null; const later = () => { clearTimeout(rt); rt = setTimeout(drawAll, 80); };
window.addEventListener("resize", later);
new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
drawAll();
})();
</script>
</body>
</html>
