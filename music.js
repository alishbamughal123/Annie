// Happy Birthday, music-box style. Browser khud bajata hai, koi mp3 file nahi chahiye.
window.Music = (function () {
  let ctx, out, on = false, timer = null, nextAt = 0, pass = 0;
  const BEAT = 0.5;
  // [midi, beats]
  const TUNE = [
    [60,.75],[60,.25],[62,1],[60,1],[65,1],[64,2],
    [60,.75],[60,.25],[62,1],[60,1],[67,1],[65,2],
    [60,.75],[60,.25],[72,1],[69,1],[65,1],[64,1],[62,1],
    [70,.75],[70,.25],[69,1],[65,1],[67,1],[65,3]
  ];
  const F = [41,57,60], C = [36,58,64], Bb = [46,58,62];
  // starting after the one-beat pickup, one chord per bar (bar 7 changes on beat 3)
  const BARS = [F, C, C, F, F, Bb, F, F];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = .55;
    const comp = ctx.createDynamicsCompressor();
    const wet = ctx.createGain(); wet.gain.value = .3;
    const rev = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    rev.buffer = buf;
    out.connect(comp); out.connect(rev); rev.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
  }

  function tone(freq, t, vol, dur, type) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
  }
  function chime(m, t, vol) {
    tone(hz(m), t, vol, 1.7); tone(hz(m) * 2, t, vol * .3, 1); tone(hz(m) * 4.02, t, vol * .16, .35);
  }

  function schedule() {
    if (!on) return;
    if (nextAt < ctx.currentTime + 1.5) {
      let t = Math.max(nextAt, ctx.currentTime + .12);
      const up = pass % 2 ? 24 : 12;
      let p = t;
      TUNE.forEach(([m, b]) => {
        chime(m + up, p, .3);
        if (pass % 2) chime(m + 12, p, .12);
        p += b * BEAT;
      });
      BARS.forEach((ch, i) => {
        const b = t + (1 + i * 3) * BEAT;
        tone(hz(ch[0]), b, .3, 1.3, "triangle");
        [1, 2].forEach(k => {
          const c = i === 6 && k === 2 ? C : ch;
          tone(hz(c[1]), b + k * BEAT, .09, .6, "triangle");
          tone(hz(c[2]), b + k * BEAT, .09, .6, "triangle");
        });
      });
      nextAt = t + 26 * BEAT; pass++;
    }
    timer = setTimeout(schedule, 400);
  }

  function noise(dur, from, to, vol) {
    if (!on) return;
    const n = ctx.sampleRate * dur, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = b; f.type = "bandpass"; f.Q.value = .7;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t);
  }

  function set(v) {
    try {
      if (!ctx) { if (!v) return; init(); }
      on = v; clearTimeout(timer);
      if (v) { ctx.resume(); schedule(); } else ctx.suspend();
    } catch (e) { on = false; }
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !on) return;
    document.hidden ? ctx.suspend() : ctx.resume();
  });
  return {
    set, get on() { return on; },
    blow: () => noise(.9, 900, 250, .9),
    pop: () => noise(.13, 2400, 300, 1.4)
  };
})();
