// Three 3D cakes, built entirely from code (no model files).
window.CakeScene = function (canvas, name) {
  const T = window.THREE;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(28, 1, .1, 100);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---- soft studio reflections ---- */
  (function () {
    const s = new T.Scene();
    s.background = new T.Color(0x4c5254);
    const panel = (x, y, z, w, h, c, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel(-6, 5, 4, 5, 6, 0xffe6c8, 7);
    panel(7, 3, 2, 3, 7, 0xe6f3f5, 4);
    panel(0, 8, 0, 8, 8, 0xfff2e0, 3);
    panel(0, 1, -8, 10, 3, 0xffb26b, .6);
    const p = new T.PMREMGenerator(renderer);
    scene.environment = p.fromScene(s, .04).texture;
    p.dispose();
  })();

  const key = new T.DirectionalLight(0xffe9d2, 0);
  key.position.set(-4, 7, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 4.5, bottom: -3, near: 1, far: 20 });
  key.target.position.y = 1.2;
  const rim = new T.DirectionalLight(0xbfe6ee, .5); rim.position.set(4, 4, -6);
  const glow = new T.PointLight(0xffa04a, 0, 14, 1.4);
  scene.add(key, key.target, rim, glow);

  const floor = new T.Mesh(new T.PlaneGeometry(7.4, 7.4), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.01; scene.add(floor);

  /* ---- helpers ---- */
  const std = (color, rough = .55, extra) => new T.MeshPhysicalMaterial(Object.assign({ color, roughness: rough }, extra));
  const goldMat = std(0xe0a540, .27, { metalness: 1 });
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const inst = (g, geo, mat, list) => {
    const m = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const M = (px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    new T.Matrix4().compose(new T.Vector3(px, py, pz), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(sx, sy, sz));
  const ring = (n, r, y, fn) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return fn(Math.sin(a) * r, y, Math.cos(a) * r, a, i); });

  // spatula-smoothed buttercream: faint horizontal strokes and grain
  const creamBump = (function () {
    const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d");
    x.fillStyle = "#808080"; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const v = rnd() > .5 ? 255 : 0, w = 60 + rnd() * 260, h = 1 + rnd() * 7, px = rnd() * 512, py = rnd() * 512;
      x.fillStyle = `rgba(${v},${v},${v},${.03 + rnd() * .06})`;
      for (const o of [0, -512]) { x.beginPath(); x.ellipse(px + o, py, w / 2, h, (rnd() - .5) * .05, 0, 7); x.fill(); }
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${.08 + rnd() * .16})`; x.beginPath(); x.arc(rnd() * 512, rnd() * 512, .6 + rnd() * 1.5, 0, 7); x.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const frosting = (color, extra) => std(color, .58, Object.assign({ bumpMap: creamBump, bumpScale: .035, sheen: .35, sheenRoughness: .6, sheenColor: new T.Color(0xffffff) }, extra));

  function tier(g, r, h, y, mat) {
    const p = [new T.Vector2(0, 0), new T.Vector2(r, 0)], c = .1;
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push(new T.Vector2(r - c + Math.cos(a) * c, h - c + Math.sin(a) * c)); }
    p.push(new T.Vector2(r * .5, h + .008), new T.Vector2(0, h));
    const geo = new T.LatheGeometry(p, 96), pos = geo.attributes.position, uv = geo.attributes.uv, rep = Math.max(2, Math.round(r * 3));
    for (let i = 0; i < pos.count; i++) uv.setXY(i, uv.getX(i) * rep, (pos.getY(i) + r - Math.hypot(pos.getX(i), pos.getZ(i))) / 2);
    return add(g, geo, mat, 0, y, 0);
  }
  const pearls = (g, n, r, y, s, mat) => inst(g, new T.SphereGeometry(s, 14, 10), mat, ring(n, r, y, (x, yy, z) => M(x, yy, z)));

  // star-nozzle shell: ridged teardrop, each one overlapping the next
  const shellGeo = (function () {
    const s = new T.SphereGeometry(1, 36, 14), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (1 + .17 * Math.cos(Math.atan2(z, x) * 7)) * (1 - .38 * (y + 1) / 2);
      p.setXYZ(i, x * k, y * 1.35, z * k);
    }
    s.rotateZ(-Math.PI / 2); s.computeVertexNormals(); return s;
  })();
  const shells = (g, n, r, y, s, mat) => inst(g, shellGeo, mat, ring(n, r, y, (x, yy, z, a) => M(x, yy, z, 0, a, .3, s * (.96 + rnd() * .1))));

  // one thin curved petal, cupped with a rolled-back lip
  const petalGeo = (function () {
    const U = 10, V = 9, pos = [], idx = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const v = j / V, u = i / U * 2 - 1, w = .62 * Math.pow(Math.sin(Math.PI * (.12 + v * .72)), .75);
      pos.push(u * w, v * (1 - .1 * u * u) + .02 * Math.sin(u * 6), .3 * Math.sin(v * 1.9) - .34 * u * u * (1 - v * .45) + (v > .68 ? (v - .68) * (v - .68) * 2.6 : 0));
      if (i < U && j < V) { const a = j * (U + 1) + i; idx.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  function roses(g, spots, mats) {
    const by = mats.map(() => []);
    spots.forEach(([x, y, z, s, tiltX = 0, ry = 0], n) => {
      const base = M(x, y, z, tiltX, ry + n * 1.3, 0, s), out = by[n % mats.length], N = 21;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), a = i * 2.39996, w = .42 + t * .5;
        out.push(base.clone().multiply(M(Math.sin(a) * (.02 + t * .3), .34 * (1 - t), Math.cos(a) * (.02 + t * .3), -.12 + t * t * 1.12 + rnd() * .1, a, (rnd() - .5) * .14, w, .62 + t * .2, w)));
      }
    });
    mats.forEach((m, i) => { m.side = T.DoubleSide; if (by[i].length) { m.emissive = m.color.clone().multiplyScalar(.16); inst(g, petalGeo, m, by[i]).receiveShadow = false; } });
  }
  const leafGeo = (function () {
    const U = 6, V = 12, pos = [], idx = [];
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const v = j / V, u = i / U * 2 - 1, w = .3 * Math.pow(Math.sin(Math.PI * Math.pow(v, .75)), .9);
      pos.push(u * w, .1 * Math.abs(u) + .16 * Math.sin(v * 2.6) + .012 * Math.sin(v * 38) * Math.abs(u), v);
      if (i < U && j < V) { const a = j * (U + 1) + i; idx.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  function leaves(g, spots, mat) { mat.side = T.DoubleSide; inst(g, leafGeo, mat, spots.map(([x, y, z, a, s]) => M(x, y, z, .12, a, 0, s * 1.5))).receiveShadow = false; }

  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  // name piped straight onto the side of the cake, following its curve
  function piped(g, r, y, main, dark, lite) {
    const h = .72, arc = 1.9, W = 1024, H = Math.round(W * h / arc);
    const map = canvasTex(W, H, c => {
      c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = c.lineCap = "round";
      const line = (t, size, ty, lw) => {
        c.font = size + "px Kalam, cursive";
        const put = (col, dx, dy, blur, l) => { c.save(); c.filter = blur ? `blur(${blur}px)` : "none"; c.strokeStyle = c.fillStyle = col; c.lineWidth = l; c.strokeText(t, W / 2 + dx, ty + dy, W * .94); c.restore(); };
        put("rgba(40,20,10,.45)", 5, 8, 5, lw + 3); put(dark, 2, 3, 0, lw + 2); put(main, 0, 0, 0, lw); put(lite, -2, -3, 1.5, lw * .28);
      };
      line("Happy Birthday", 104, H * .27, 6); line(name, 215, H * .7, 12);
    });
    const phi = arc / r, m = new T.Mesh(new T.CylinderGeometry(r + .012, r + .012, h, 48, 1, true, -phi / 2, phi), std(0xffffff, .38, { map, transparent: true, clearcoat: .3 }));
    m.position.y = y; m.receiveShadow = true; g.add(m);
  }

  const radial = (stops, n = 128) => canvasTex(n, n, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  const glowTex = radial([[0, "rgba(255,170,90,.6)"], [.18, "rgba(255,120,50,.28)"], [.5, "rgba(255,90,40,.08)"], [1, "rgba(255,120,40,0)"]]);
  const smokeTex = radial([[0, "rgba(245,245,245,.45)"], [1, "rgba(245,245,245,0)"]], 64);
  // painted like a photographed flame: blue root, dim wick zone, white-hot body, amber tip
  const flameTex = canvasTex(96, 240, (c, W, H) => {
    const im = c.createImageData(W, H), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = 1 - (y + .5) / H, u = (t - .04) / .9, i = (y * W + x) * 4; if (u <= 0 || u >= 1) continue;
      const w = .74 * Math.pow(Math.sin(Math.PI * Math.pow(u, .52)), .85) * (1 - .35 * u), d = Math.abs((x + .5) / W * 2 - 1) / Math.max(.01, w);
      const body = 1 - ss(.55, 1.12, d), core = (1 - ss(.2, .85, d)) * ss(.1, .3, u) * (1 - ss(.6, .95, u)), blue = 1 - ss(.03, .2, u), wick = (1 - ss(0, .45, d)) * (1 - ss(.1, .3, u));
      const col = [255, 176 + 70 * core - 30 * u, 72 + 160 * core], b = [70, 120, 255];
      for (let k = 0; k < 3; k++) im.data[i + k] = (col[k] * (1 - blue * .8) + b[k] * blue * .8) * (1 - wick * .3);
      im.data[i + 3] = 255 * body * (1 - blue * .55) * (1 - wick * .3) * (1 - ss(.8, 1, u) * .6);
    }
    c.putImageData(im, 0, 0);
  });

  floor.material.map = radial([[0, "rgba(6,30,36,.75)"], [.24, "rgba(6,30,36,.6)"], [.45, "rgba(6,30,36,.2)"], [1, "rgba(6,30,36,0)"]]);

  function candles(g, y, r, colors) {
    const wax = colors.map(c => std(c, .42, { sheen: .5, sheenColor: new T.Color(0xffffff), emissive: new T.Color(0xff8a3a), emissiveIntensity: 0 }));
    g.userData.wax = wax;
    g.userData.candles = ring(5, r, y, (x, yy, z, a, i) => {
      const h = .5 + (i % 3) * .035, R = .034, mat = wax[i % wax.length];
      // softly twisted taper with a melted rim
      const geo = new T.CylinderGeometry(R, R, h, 30, 26), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const px = p.getX(k), pz = p.getZ(k), t = Math.atan2(pz, px), q = 1 + .11 * Math.cos(t * 5 + p.getY(k) * 26); p.setX(k, px * q); p.setZ(k, pz * q); }
      geo.computeVertexNormals(); add(g, geo, mat, x, yy + h / 2, z);
      const rim = add(g, new T.TorusGeometry(R * .8, .011, 8, 20), mat, x, yy + h, z); rim.rotation.x = Math.PI / 2;
      inst(g, new T.SphereGeometry(1, 10, 8), mat, [[.3, .05, .035], [2.6, .09, .05], [4.4, .03, .03]].map(([q, d, l]) => M(x + Math.sin(q + i) * R, yy + h - d, z + Math.cos(q + i) * R, 0, 0, 0, .011, l, .011)));
      add(g, new T.CylinderGeometry(.005, .006, .07, 6), std(0x1d1410, .95), x, yy + h + .03, z);
      const f = new T.Sprite(new T.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, toneMapped: false }));
      f.center.set(.5, .06); f.position.set(x, yy + h + .025, z); f.scale.setScalar(.001); f.renderOrder = 2; g.add(f);
      const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      s.position.set(x, yy + h + .15, z); s.scale.setScalar(1.3); g.add(s);
      return { f, s, lit: 0, want: 0, tip: [x, yy + h + .1, z], ph: i * 2.3 };
    });
    g.userData.glowY = y + .8;
  }

  // glazed ceramic cake stand
  const china = std(0xfbf8f2, .16, { clearcoat: 1, clearcoatRoughness: .06 });
  function stand(g) {
    const p = [[0, 0], [.92, 0], [.96, .03], [.9, .07], [.5, .12], [.26, .2], [.2, .29], [.26, .38], [.6, .435], [1.5, .47], [1.88, .5], [1.93, .53], [1.91, .56], [1.84, .55], [0, .55]].map(v => new T.Vector2(v[0], v[1]));
    add(g, new T.LatheGeometry(p, 128), china);
    const t = add(g, new T.TorusGeometry(1.92, .014, 8, 140), goldMat, 0, .553, 0); t.rotation.x = Math.PI / 2;
    return .55;
  }

  /* ---- 1. Ivory: gold lace and fresh roses ---- */
  function lace(h) {
    return canvasTex(1024, 256, (c, W, H) => {
      c.strokeStyle = c.fillStyle = "#fff"; const n = 8, w = W / n;
      for (let i = 0; i < n; i++) {
        const x = i * w + w / 2, y = H * .66;
        c.lineWidth = 5; c.beginPath(); c.arc(x, y, 43, 0, 7); c.stroke();
        c.lineWidth = 3; c.beginPath(); c.arc(x, y, 34, 0, 7); c.stroke();
        for (let k = 0; k < 8; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 4); c.beginPath(); c.ellipse(0, -17, 5.5, 11, 0, 0, 7); c.fill(); c.restore(); }
        c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
        // vine between medallions
        c.save(); c.translate(i * w, 0); c.lineWidth = 4; c.beginPath(); c.moveTo(0, H * .8); c.lineTo(0, H * .34); c.stroke();
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 11, H * (.76 - k * .12), 11, 5, -s * .7, 0, 7); c.fill(); }
        c.beginPath(); c.arc(0, H * .27, 9, 0, 7); c.fill(); c.restore();
        c.lineWidth = 5; c.beginPath(); c.arc(x, H * .06, w * .5, .12, Math.PI - .12); c.stroke();
        for (let k = 0; k < 9; k++) { const a = .2 + k * (Math.PI - .4) / 8; c.beginPath(); c.arc(x + Math.cos(a) * w * .38, H * .06 + Math.sin(a) * w * .38, 4, 0, 7); c.fill(); }
      }
      c.fillRect(0, H - 9, W, 5);
    });
  }
  function velvet() {
    const g = new T.Group(), body = frosting(0xfff3e0);
    let y = stand(g); const tex = lace();
    [[1.5, .86, 2], [1.1, .78, 1.5], [.72, .66, 1]].forEach(([r, h, rep], i) => {
      tier(g, r, h, y, body);
      if (i) {
      const t = tex.clone(); t.wrapS = T.RepeatWrapping; t.repeat.x = rep; t.needsUpdate = true;
      const m = new T.Mesh(new T.CylinderGeometry(r + .008, r + .008, h - .16, 96, 1, true), new T.MeshPhysicalMaterial({ color: 0xd9a03c, metalness: .5, roughness: .36, alphaMap: null, map: t, transparent: true }));
      m.position.y = y + h / 2 - .02; g.add(m);
      }
      pearls(g, Math.round(r * 46), r + .03, y + .05, .055, goldMat);
      y += h;
    });
    const pink = std(0xf4b3a2, .62), red = std(0xe8806a, .62), cream = std(0xfff0dc, .62), sp = [], lf = [];
    // cascade winding down the tiers
    const seat = [[.72, .55 + .86 + .78], [1.1, .55 + .86], [1.5, .55]];
    [[1.1, 1, .27], [.72, 1, .23], [1.45, 1, .22], [1.0, 1.02, .16]].forEach(([a, , s]) => sp.push([Math.sin(a) * .93, seat[0][1] + .03, Math.cos(a) * .93, s]));
    [[.92, .27], [.55, .2], [1.3, .24]].forEach(([a, s]) => sp.push([Math.sin(a) * 1.31, seat[1][1] + .03, Math.cos(a) * 1.31, s]));
    [[-1.0, .25], [-.68, .19], [-1.32, .2]].forEach(([a, s]) => sp.push([Math.sin(a) * 1.31, seat[1][1] + .03, Math.cos(a) * 1.31, s]));
    ring(9, .56, y + .01, (x, yy, z, a, i) => sp.push([x, yy, z, i % 2 ? .13 : .17]));
    sp.forEach(([x, yy, z, s], i) => { const a = Math.atan2(x, z); lf.push([x * 1.02 + Math.sin(a + 1.2) * s, yy + .03, z * 1.02 + Math.cos(a + 1.2) * s, a + 1.2, s * .8]); });
    roses(g, sp, [pink, red, cream]); leaves(g, lf, std(0x5c7a3f, .6));
    piped(g, 1.5, .55 + .45, "#c98f2b", "#8a5c14", "#fff0c0");
    candles(g, y, .27, [0xfff4e0, 0xf6cdbd]);
    return g;
  }

  /* ---- 2. Sitara: peach tiers scattered with stars, like the gown ---- */
  function sitara() {
    const g = new T.Group(), peach = frosting(0xf5ab98), pale = std(0xffe3d8, .5), silver = std(0xf3eef2, .2, { metalness: .85 });
    let y = stand(g);
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .5 : 1; sh[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); }
    sh.closePath();
    const starGeo = new T.ExtrudeGeometry(sh, { depth: .12, bevelSize: .2, bevelThickness: .16, bevelSegments: 5 });
    const st = [], dots = [];
    [[1.5, 1.1], [1.02, 1.05]].forEach(([r, h], ti) => {
      tier(g, r, h, y, peach);
      shells(g, Math.round(r * 30), r + .04, y + .07, .1, pale);
      shells(g, Math.round(r * 30), r - .06, y + h + .02, .075, pale);
      const cols = Math.round(r * 9);
      for (let c = 0; c < cols; c++) for (let k = 0; k < 3; k++) {
        const a = (c + (k % 2) * .5 + (rnd() - .5) * .35) / cols * Math.PI * 2, yy = y + h * (.3 + k * .23) + (rnd() - .5) * .08;
        if (!ti && Math.cos(a) > .72) continue;
        (rnd() > .38 ? st.push(M(Math.sin(a) * r, yy, Math.cos(a) * r, 0, a, rnd() * 2, .06 + rnd() * .045)) : dots.push(M(Math.sin(a) * (r + .01), yy, Math.cos(a) * (r + .01), 0, 0, 0, .03 + rnd() * .015)));
      }
      y += h;
    });
    inst(g, starGeo, pale, st); inst(g, new T.SphereGeometry(1, 12, 10), silver, dots);
    // tiara around the top
    const band = add(g, new T.TorusGeometry(.62, .022, 10, 80), silver, 0, y + .1, 0); band.rotation.x = Math.PI / 2;
    const n = 15, spikes = [], gems = [];
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - .5) * 2, a = u * 1.5, h = .14 + .34 * Math.pow(1 - Math.abs(u), .9) * (i % 2 ? .72 : 1), x = Math.sin(a) * .62, z = Math.cos(a) * .62;
      spikes.push(M(x, y + .1 + h / 2, z, 0, a, 0, 1, h, 1)); gems.push(M(x, y + .12 + h, z, 0, a, 0, .034, .05, .034));
    }
    inst(g, new T.CylinderGeometry(.01, .05, 1, 4), silver, spikes);
    inst(g, new T.OctahedronGeometry(1, 0), std(0xffffff, .05, { metalness: .4, clearcoat: 1 }), gems);
    const sp = []; [[-1.05, .24], [-.68, .19], [-1.42, .2], [1.1, .22], [1.45, .17]].forEach(([a, s]) => sp.push([Math.sin(a) * 1.25, .55 + 1.13, Math.cos(a) * 1.25, s]));
    roses(g, sp, [std(0xe8705f, .62), std(0xffe9df, .62)]);
    piped(g, 1.5, .55 + .56, "#fffaf2", "#d9b3a4", "#ffffff");
    candles(g, y, .3, [0xfff6ec, 0xbfe0e4]);
    return g;
  }

  /* ---- 3. Chocolate: ganache drip and strawberries ---- */
  function chocolate() {
    const g = new T.Group(), sponge = frosting(0x6b3b22, { sheen: 0 }), gan = std(0x2c120a, .34, { clearcoat: .6, clearcoatRoughness: .18 }), cream = std(0xfff1dc, .55);
    let y = stand(g); const R = 1.52, H = 1.5;
    tier(g, R, H, y, sponge);
    // combed ridges
    for (let i = 0; i < 9; i++) { const t = add(g, new T.TorusGeometry(R + .002, .022, 8, 96), sponge, 0, y + .2 + i * .125, 0); t.rotation.x = Math.PI / 2; }
    tier(g, R + .05, .16, y + H - .1, gan);
    const caps = [], tips = [], n = 26;
    ring(n, R + .025, 0, (x, _, z, a, i) => {
      const l = .22 + rnd() * .55, w = .075 + rnd() * .03;
      if (Math.cos(a) > .72) return caps.push(M(x, y + H - .08, z, 0, a, 0, w, .2, w * .7)), tips.push(M(x, y + H - .18, z, 0, a, 0, w, w, w * .75));
      caps.push(M(x, y + H - .02 - l / 2, z, 0, a, 0, w, l, w * .7)); tips.push(M(x, y + H - .02 - l, z, 0, a, 0, w * 1.12, w * 1.3, w * .85));
    });
    inst(g, new T.CylinderGeometry(1, 1, 1, 18), gan, caps); inst(g, new T.SphereGeometry(1, 18, 14), gan, tips);
    shells(g, 46, R + .05, y + .08, .115, cream);
    y += H + .06;
    // cream swirls and strawberries alternating round the edge
    const sw = [], bp = [], berry = [], seeds = [], lv = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; bp.push(new T.Vector2(Math.max(.0001, .17 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .7)), t * .42)); }
    const dollop = new T.CylinderGeometry(1, 1, 1, 48, 22), dp = dollop.attributes.position;
    for (let i = 0; i < dp.count; i++) { const px = dp.getX(i), pz = dp.getZ(i), t = dp.getY(i) + .5, l = Math.hypot(px, pz), q = Math.atan2(pz, px), R2 = l * .2 * Math.pow(1 - t, .62) * (1 + .1 * Math.sin(t * 19)) * (1 + .14 * Math.cos(q * 7 + t * 9)) + .002; dp.setXYZ(i, Math.cos(q) * R2, t * .36, Math.sin(q) * R2); }
    dollop.computeVertexNormals();
    const N = 9;
    ring(N * 2, 1.18, y, (x, yy, z, a, i) => {
      if (i % 2) { sw.push(M(x, yy, z, 0, a, 0, 1)); return; }
      const s = .9 + rnd() * .25, tx = -.12 + rnd() * .24, base = M(x, yy, z, tx, a, 0, s); berry.push(base);
      for (let k = 0; k < 34; k++) {
        const t = .2 + .68 * (k + .5) / 34, q = k * 2.4, r = .17 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .7);
        seeds.push(base.clone().multiply(M(Math.sin(q) * r, t * .42, Math.cos(q) * r, 0, q, 0, .009, .017, .006)));
      }
          });
    inst(g, dollop, cream, sw);
    // berries sit tip-up, so leaves go underneath as a collar
    inst(g, new T.LatheGeometry(bp, 28), std(0xd0142c, .22, { clearcoat: .8, side: T.DoubleSide }), berry);
    inst(g, new T.SphereGeometry(1, 6, 5), std(0xf7cf73, .5), seeds);
    ring(N * 2, 1.18, y, (x, yy, z, a, i) => { if (i % 2) return; for (let k = 0; k < 6; k++) { const q = k / 6 * Math.PI * 2 + .3; lv.push(M(x + Math.sin(q) * .15, yy + .03, z + Math.cos(q) * .15, -.2, q, 0, .045, .014, .1)); } });
    inst(g, new T.SphereGeometry(1, 10, 8), std(0x4f8a35, .55), lv);
    const curls = []; for (let i = 0; i < 60; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * .8; curls.push(M(Math.sin(a) * r, y + .02, Math.cos(a) * r, Math.PI / 2, rnd() * 6, 0, .014, .1 + rnd() * .09, .014)); }
    inst(g, new T.CylinderGeometry(1, 1, 1, 7), std(0x8a5230, .5), curls);
    piped(g, R + .03, .55 + .62, "#fff3df", "#cdb08c", "#ffffff");
    candles(g, y - .02, .42, [0xfff4e0, 0xf3c7c0]);
    return g;
  }

  const makers = [velvet, sitara, chocolate], cakes = [];
  const holder = new T.Group(); scene.add(holder);
  let cur = 0, party = false, swap = null, spin = -.25, vel = 0, drag = null, idle = 0, puffs = [];
  const get = i => cakes[i] || (cakes[i] = makers[i]());
  holder.add(get(0));

  const lights = { env: .1, key: .12, glow: 0 };
  const timers = [];
  function light() { timers.splice(0).forEach(clearTimeout); get(cur).userData.candles.forEach((c, i) => timers.push(setTimeout(() => c.want = 1, 180 + i * 260))); }
  function blow() {
    timers.splice(0).forEach(clearTimeout);
    get(cur).userData.candles.forEach((c, i) => timers.push(setTimeout(() => {
      c.want = 0;
      if (!calm) for (let k = 0; k < 5; k++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
        s.position.set(...c.tip); s.userData = { t: -k * .16, x: c.tip[0], ph: k + i }; cakes[cur].add(s); puffs.push(s);
      }
    }, i * 110)));
  }

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    const asp = w / h, land = asp >= 1, tan = Math.tan(14 * Math.PI / 180);
    let H = land ? 5.1 : 7.6; H = Math.max(H, 4.2 / ((land ? .5 : .96) * asp));
    let bottom = .11;
    if (!land) { // sit exactly between the title and the buttons, whatever the phone size
      const top = canvas.parentElement.querySelector(".title"), ctl = canvas.parentElement.querySelector(".controls");
      const a = top.offsetTop + top.offsetHeight, b = ctl.offsetTop - 8;
      H = Math.max(H, 4.35 * h / Math.max(120, b - a)); bottom = (h - b) / h + .5 / H;
    }
    const d = H / 2 / tan, mid = H * (.5 - bottom);
    camera.aspect = asp; camera.position.set(0, mid + d * .2, d * .98); camera.lookAt(0, mid, 0);
    if (land) camera.setViewOffset(w, h, -w * .21, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    canvas.parentElement.style.setProperty("--cx", land ? "71%" : "50%");
  }
  new ResizeObserver(layout).observe(canvas); layout();

  canvas.addEventListener("pointerdown", e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => { if (drag === null) return; vel = (e.clientX - drag) * .009; spin += vel; drag = e.clientX; idle = 0; });
  ["pointerup", "pointercancel"].forEach(n => canvas.addEventListener(n, () => drag = null));

  let slow = 16, seen = 0, level = 0, visible = true, last = performance.now(), T0 = 0;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(canvas);

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last, dt = Math.min(.1, raw / 1000); last = now; if (!visible) return; T0 += dt;
    // slow phone: drop resolution, then shadows
    if (raw < 400) { slow = slow * .95 + raw * .05; if (++seen > 60 && slow > 38 && level < 2) { level++; seen = 0; slow = 16; if (level === 1) { renderer.setPixelRatio(1); layout(); } else renderer.shadowMap.autoUpdate = false; } }
    if (drag === null) { spin += vel; vel *= .94; idle += dt; }
    holder.rotation.y = spin + (calm ? 0 : Math.sin(T0 * .45) * .38);

    if (swap) {
      swap.t += dt / .45;
      if (swap.t >= 1 && !swap.done) { holder.remove(get(cur)); cur = swap.to; holder.add(get(cur)); swap.done = true; if (swap.lit) light(); }
      const k = swap.t < 1 ? 1 - swap.t : Math.min(1, swap.t - 1), e = k * k * (3 - 2 * k);
      holder.scale.setScalar(Math.max(.001, e)); holder.position.y = (1 - e) * .5;
      if (swap.t >= 2) swap = null;
    }
    const cs = get(cur).userData.candles; let sum = 0;
    cs.forEach(c => {
      c.lit += (c.want - c.lit) * Math.min(1, dt * 9); sum += c.lit;
      const fl = calm ? 1 : 1 + Math.sin(T0 * 11 + c.ph) * .07 + Math.sin(T0 * 23 + c.ph * 2) * .05;
      c.f.visible = c.lit > .02; c.f.scale.set(.13 * c.lit, .325 * c.lit * fl, 1); c.f.material.rotation = calm ? 0 : Math.sin(T0 * 5 + c.ph) * .08;
      c.s.material.opacity = c.lit * (party ? .4 : .8) * fl;
    });
    const L = sum / cs.length, ease = Math.min(1, dt * 2.2);
    lights.env += ((party ? .72 : .1 + L * .6) - lights.env) * ease;
    lights.key += ((party ? 2.3 : .12 + L * 1.8) - lights.key) * ease;
    lights.glow += (L * (party ? 3 : 15) - lights.glow) * Math.min(1, dt * 6);
    get(cur).userData.wax.forEach(m => m.emissiveIntensity = L * .22);
    scene.environmentIntensity = lights.env; key.intensity = lights.key; rim.intensity = party ? 1.6 : .7;
    glow.intensity = lights.glow * (calm ? 1 : 1 + Math.sin(T0 * 13) * .05 + Math.sin(T0 * 7.3) * .05); glow.position.set(0, get(cur).userData.glowY + .25, .5);

    puffs = puffs.filter(s => {
      const u = s.userData; u.t += dt / 1.8; if (u.t < 0) return true;
      if (u.t >= 1) { s.removeFromParent(); s.material.dispose(); return false; }
      s.position.y += dt * .55; s.position.x = u.x + Math.sin(u.t * 6 + u.ph) * .07 * u.t; s.scale.setScalar(.1 + u.t * .35); s.material.opacity = .6 * (1 - u.t); return true;
    });
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    light, blow,
    party(v) { party = v; },
    show(i, lit) { if (i === (swap ? swap.to : cur)) { if (lit) light(); return; } timers.splice(0).forEach(clearTimeout); get(i).userData.candles.forEach(c => { c.lit = c.want = 0; }); if (swap && swap.done) swap = null; swap = { t: 0, to: i, lit }; }
  };
};
