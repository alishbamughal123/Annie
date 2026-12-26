(function () {
  const B = window.BIRTHDAY, $ = id => document.getElementById(id), body = document.body;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  $("name").textContent = B.name;
  document.title = "Happy Birthday " + B.name;

  /* ---- confetti: paper bits and rose petals ---- */
  const cv = $("confetti"), cx = cv.getContext("2d"), COL = ["#f2c867", "#ffffff", "#f7cbbf", "#1f6c7a", "#e8806a", "#8fc3cf"];
  let bits = [], running = false, lastT = 0;
  function burst(x, y, n, power) {
    if (calm) n = Math.min(n, 12);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = power * (.35 + Math.random() * .75);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * 9, c: COL[i % COL.length], petal: Math.random() < .4, t: 0 });
    }
    if (!running) {
      const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
      running = true; lastT = performance.now(); requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    const dt = Math.min(.04, (now - lastT) / 1000); lastT = now;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(b => b.y < innerHeight + 30 && b.t < 9);
    bits.forEach(b => {
      b.t += dt; b.vy += 620 * dt; b.vx *= 1 - 1.3 * dt; b.vy *= 1 - (b.vy > 0 ? 3.4 : 1.2) * dt;
      b.x += (b.vx + Math.sin(b.t * 3 + b.r) * 28) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.scale(1, Math.cos(b.t * 6 + b.s)); cx.fillStyle = b.c;
      if (b.petal) { cx.beginPath(); cx.ellipse(0, 0, b.s, b.s * .65, 0, 0, 7); cx.fill(); } else cx.fillRect(-b.s / 2, -b.s * .8, b.s, b.s * 1.6);
      cx.restore();
    });
    if (bits.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---- music ---- */
  const mb = $("music");
  let muted = false; // music is on unless she turns it off
  function music(v) { Music.set(v); mb.setAttribute("aria-pressed", String(Music.on)); }
  mb.onclick = () => { muted = Music.on; music(!Music.on); };
  // browsers block sound until a tap, so the opening tap starts the song
  const open = $("open"), openBtn = open.querySelector("button");
  open.querySelector("p").textContent = "For " + B.name;
  $("music").hidden = true; document.querySelector("main").inert = true; openBtn.focus();
  open.onclick = () => { open.onclick = null; document.querySelector("main").inert = false; mb.hidden = false; music(true); open.classList.add("gone"); setTimeout(() => open.remove(), 900); };

  /* ---- candles ---- */
  let cake = null, stage = "lit", pick = 0;
  const act = $("action"), hint = $("hint");
  function set(s, h, b) { stage = s; body.dataset.stage = s; hint.textContent = h; act.textContent = b; if (cake) cake.party(s === "party"); }
  const LIT = "Make a wish first";
  function lightUp() { if (!muted) music(true); if (cake) cake.light(); set("lit", LIT, "Blow the candles"); }
  function blowOut() {
    Music.blow(); if (cake) cake.blow(); act.disabled = true;
    setTimeout(() => {
      act.disabled = false;
      set("party", "Yayy! Now scroll down", "See your photos");
      const w = innerWidth, h = innerHeight, p = Math.min(1100, h * 1.25);
      burst(w * .15, h, 70, p); burst(w * .85, h, 70, p);
      setTimeout(() => burst(w * .5, h * .9, 80, p), 450);
    }, 750);
  }
  act.onclick = () => stage === "dark" ? lightUp() : stage === "lit" ? blowOut() : $("wall").scrollIntoView();
  $("again").onclick = () => { $("hero").scrollIntoView(); lightUp(); };

  const picks = [...document.querySelectorAll("[data-cake]")];
  picks.forEach(b => b.onclick = () => {
    const i = +b.dataset.cake; if (i === pick || act.disabled) return; pick = i;
    picks.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    const lit = stage !== "dark";
    if (cake) cake.show(i, lit);
    if (lit) set("lit", LIT, "Blow the candles"); // a new cake means a new wish
  });

  // wait for the display font so the icing is lettered correctly
  const start = () => { try { cake = CakeScene($("cake"), B.name); cake.party(stage === "party"); if (stage === "lit") cake.light(); if (pick) cake.show(pick, stage === "lit"); } catch (e) { console.error(e); body.classList.add("no3d"); } };
  Promise.race([document.fonts.load("150px Kalam", B.name), new Promise(r => setTimeout(r, 2500))]).then(start, start);

  /* ---- framed photos ---- */
  const img = $("vimg"), dlg = $("viewer"), vf = dlg.querySelector(".frame");
  let at = 0;
  // phones reorder the wall with CSS, so step through photos in the order seen
  const seq = () => { const n = B.photos.map((_, i) => i); return matchMedia("(min-width:860px)").matches ? n : n.sort((a, b) => B.photos[a].order - B.photos[b].order); };
  function view(i) { at = i; const p = B.photos[i]; img.src = p.src; img.alt = p.caption || B.name; $("vcap").textContent = p.caption || ""; vf.className = "frame f-" + p.frame; if (!dlg.open) dlg.showModal(); }
  const step = d => { const s = seq(); view(s[(s.indexOf(at) + d + s.length) % s.length]); };
  B.photos.forEach((p, i) => {
    const b = el("button", "pic f-" + p.frame + (p.big ? " big" : "")); b.type = "button";
    b.style.setProperty("--w", p.w); b.style.setProperty("--o", p.order);
    const f = el("div", "frame"), m = el("div", "mat"), im = el("img");
    im.src = p.src; im.alt = p.caption || B.name; im.loading = "lazy"; im.style.aspectRatio = p.ratio; im.style.objectPosition = p.focus;
    m.append(im); f.append(m); b.append(f); if (p.caption) b.append(el("span", "plate", p.caption)); b.onclick = () => view(i); $("frames").append(b);
  });
  $("prev").onclick = () => step(-1); $("next").onclick = () => step(1); $("close").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", e => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });
  let sx = null;
  dlg.addEventListener("touchstart", e => sx = e.touches[0].clientX, { passive: true });
  dlg.addEventListener("touchend", e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); });

  /* ---- balloons ---- */
  const BC = ["#1f6c7a", "#e5a83a", "#e8806a", "#7fb8c6", "#fff1dc", "#cf6a78"];
  B.wishes.forEach((w, i) => {
    const b = el("button", "balloon"); b.type = "button"; b.style.setProperty("--i", i); b.setAttribute("aria-label", "Pop balloon " + (i + 1) + "");
    b.innerHTML = '<svg viewBox="0 0 120 215" aria-hidden="true"><path d="M60 136c-9 26 9 42 0 76" fill="none" stroke="#0f3a45" stroke-width="1.6"/><path d="M60 4c31 0 50 25 50 57 0 36-30 69-50 69S10 97 10 61C10 29 29 4 60 4z" fill="' + BC[i % 6] + '"/><path d="M60 128l-8 11h16z" fill="' + BC[i % 6] + '"/><path d="M27 57c1-18 10-31 23-36" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round"/></svg>';
    b.append(el("span", "", w));
    b.onclick = () => {
      if (b.classList.contains("popped")) return;
      b.classList.add("popped"); b.setAttribute("aria-label", w); Music.pop();
      const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 70, 22, 420);
    };
    $("balloons").append(b);
  });

  /* ---- letter ---- */
  B.letter.forEach(t => $("letter").append(el("p", "", t)));
  $("letter").append(el("p", "sign", B.from));
})();
