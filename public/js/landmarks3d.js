/* Go Ahead – landmarks as real low-poly 3D objects in the map (Figma FINAL → "Landmarks": LANDMARK 3D + GLOW spec).
   A MapLibre custom layer drawn with three.js, anchored to the real footprints (scenarios.js → LANDMARKS), so the
   models rotate, tilt and scale with the camera like every other building. Flat-shaded faces in 3 yellow tones, no
   windows, no outlines. Glow: the silhouette enlarged ×1.12 is drawn off-screen, blurred (≈38 px on a 1180 px wide
   screen) and laid BEHIND the model at 15% in the glow colour. No ground light, no animation.

   GoAheadLandmarks.layer(map, { id, theme }) → custom layer with .show(ids) (fades 700 ms) and .setTheme('dark'|'light'). */
(() => {
  'use strict';
  const T = window.THREE;
  const COLORS = {
    dark: { top: 0xBB9741, lit: 0x947937, shade: 0x6A592B, dome: 0xCBA446, awning: 0xD9AF49, sign: 0xA6873C, glow: 0xF5C451 },
    light: { top: 0xDABC7F, lit: 0xD2AD64, shade: 0xC99D46, dome: 0xDDC28B, awning: 0xD0AA5F, sign: 0xD6B471, glow: 0xC7993E },
  };
  const GLOW = { scale: 1.12, opacity: 0.15, blurPx: 38, refWidth: 1180 };
  const LIGHT_DIR = new T.Vector3(-0.55, 0, -0.85).normalize(); // sides facing north-west are the lit ones

  // metres around an origin: x = east, y = up, z = south (three.js Y-up; matches the MapLibre transform below)
  const local = (o) => {
    const kx = 111320 * Math.cos((o[1] * Math.PI) / 180), ky = 110540;
    return ([lng, lat]) => [(lng - o[0]) * kx, -(lat - o[1]) * ky];
  };
  const centroid = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  const open = (ring) => (ring.length > 2 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring);
  // polygon shrunk towards its centroid by d metres (good enough for the convex-ish footprints used here)
  const shrink = (pts, d) => { const c = centroid(pts); return pts.map(([x, z]) => { const dx = x - c[0], dz = z - c[1], l = Math.hypot(dx, dz) || 1; const k = Math.max(0, l - d) / l; return [c[0] + dx * k, c[1] + dz * k]; }); };

  // prism over a footprint (x/z metres), from y0 to y1
  function prism(pts, y0, y1) {
    const shape = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
    const g = new T.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); // shape plane x/y → ground x/z (shape y = north = −z), extrusion along +y
    g.translate(0, y0, 0);
    return g;
  }
  const octagon = (r, y0, y1, r1 = r) => { const g = new T.CylinderGeometry(r1, r, y1 - y0, 8, 1, false); g.rotateY(Math.PI / 8); g.translate(0, (y0 + y1) / 2, 0); return g; };
  const placed = (g, x, z) => { g.translate(x, 0, z); return g; };

  // flat shading in 3 tones: top / lit side / shaded side, chosen per face from its normal. The light comes from the
  // camera's left and from behind it, so from any map rotation the face on the left is lit and the one on the right is
  // shaded, as in the Figma images (repainted when the map turns).
  function tone(g, role) {
    g = g.index ? g.toNonIndexed() : g;
    g.computeVertexNormals();
    const n = g.attributes.normal, col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i += 3) {
      const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3;
      const t = role !== 'body' ? 3 + ['dome', 'awning', 'sign'].indexOf(role) : ny > 0.6 ? 0 : -1; // -1 = a side
      for (let k = 0; k < 3; k++) col[(i + k) * 3] = t; // the tone index; real colours are filled in by paint()
    }
    g.setAttribute('tone', new T.BufferAttribute(col, 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n.count * 3), 3));
    return g;
  }
  const lightFor = (bearing) => { // camera forward on the ground (x east, z south) → light from its left-behind
    const b = (bearing * Math.PI) / 180, fx = Math.sin(b), fz = -Math.cos(b), lx = -Math.cos(b), lz = -Math.sin(b);
    return new T.Vector3(lx * 0.8 - fx * 0.6, 0, lz * 0.8 - fz * 0.6).normalize();
  };
  function paint(g, pal, light = LIGHT_DIR) {
    const tones = [pal.top, pal.lit, pal.shade, pal.dome, pal.awning, pal.sign].map((h) => new T.Color(h));
    const t = g.attributes.tone, c = g.attributes.color, n = g.attributes.normal;
    for (let i = 0; i < t.count; i += 3) {
      let k = t.getX(i);
      if (k < 0) k = (n.getX(i) + n.getX(i + 1) + n.getX(i + 2)) * light.x + (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) * light.z > -0.15 ? 1 : 2;
      const col = tones[k];
      for (let v = 0; v < 3; v++) c.setXYZ(i + v, col.r, col.g, col.b);
    }
    c.needsUpdate = true;
  }

  // ── the models
  // Gemelli (2 identical towers, one each side of Via Washington): body 0–27 · setback 27–31 · octagonal turret
  // 31–35.5 · dome 35.5–39.5 · lantern 39.5–42. The turret sits on the corner facing Piazza Piemonte.
  function gemelli(fps, toLocal, square) {
    const parts = [];
    const sq = toLocal(square);
    for (const fp of fps) {
      const pts = open(fp).map(toLocal), c = centroid(pts);
      parts.push(tone(prism(pts, 0, 27), 'body'));
      const set = shrink(pts, 1.6);
      parts.push(tone(prism(set, 27, 31), 'body'));
      // turret centre: the setback corner closest to the square, pulled 3.6 m inwards
      const near = set.reduce((b, p) => (Math.hypot(p[0] - sq[0], p[1] - sq[1]) < Math.hypot(b[0] - sq[0], b[1] - sq[1]) ? p : b));
      const dx = c[0] - near[0], dz = c[1] - near[1], l = Math.hypot(dx, dz) || 1;
      const tx = near[0] + (dx / l) * 3.6, tz = near[1] + (dz / l) * 3.6;
      parts.push(tone(placed(octagon(3, 31, 35.5), tx, tz), 'body'));
      parts.push(tone(placed(octagon(3, 35.5, 39.5, 0.9), tx, tz), 'dome'));
      parts.push(tone(placed(octagon(0.7, 39.5, 42), tx, tz), 'dome'));
    }
    return parts;
  }
  // Flower kiosk: body 0–2.6 · thin roof slab 2.6–2.8 (small overhang) · front awning sloping from 2.6 down to 1.9,
  // sticking out 1.4 m · sign band under the awning. The front is the long side facing the road (roadPt).
  // (k = scale: the heights grow with the footprint, which app.js has already enlarged)
  function kiosk(fps, toLocal, roadPt, k = 1) {
    const pts = open(fps[0]).map(toLocal), c = centroid(pts), rp = toLocal(roadPt);
    const parts = [tone(prism(pts, 0, 2.6 * k), 'body'), tone(prism(shrink(pts, -0.15 * k), 2.6 * k, 2.8 * k), 'body')];
    // front edge = the edge whose midpoint is closest to the road
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const d = Math.hypot(m[0] - rp[0], m[1] - rp[1]);
      if (!best || d < best.d) best = { a, b, m, d };
    }
    const ex = best.b[0] - best.a[0], ez = best.b[1] - best.a[1], len = Math.hypot(ex, ez);
    let ox = -ez / len, oz = ex / len; // outward normal of the front edge
    if ((best.m[0] - c[0]) * ox + (best.m[1] - c[1]) * oz < 0) { ox = -ox; oz = -oz; }
    const ang = Math.atan2(-ez, ex);
    // awning: a thin slab tilted down by atan(0.7 / 1.4)
    const aw = new T.BoxGeometry(len + 0.2 * k, 0.08 * k, Math.hypot(1.4, 0.7) * k);
    aw.translate(0, 0, (Math.hypot(1.4, 0.7) * k) / 2);
    aw.rotateX(Math.atan2(0.7, 1.4));
    aw.rotateY(ang);
    // rotateY(ang) maps local +z to the outward normal only up to sign: fix by checking
    const probe = new T.Vector3(0, 0, 1).applyAxisAngle(new T.Vector3(0, 1, 0), ang);
    if (probe.x * ox + probe.z * oz < 0) aw.rotateY(Math.PI);
    aw.translate(best.m[0], 2.6 * k, best.m[1]);
    parts.push(tone(aw, 'awning'));
    const sign = new T.BoxGeometry(len * 0.96, 0.4 * k, 0.06 * k);
    sign.rotateY(ang);
    sign.translate(best.m[0] + ox * 0.04 * k, 2.15 * k, best.m[1] + oz * 0.04 * k);
    parts.push(tone(sign, 'sign'));
    return parts;
  }

  // ── blur + composite shaders (fullscreen quads)
  const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const BLUR_FS = `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
    void main(){ float w[7]; w[0]=0.1964825501511404; w[1]=0.2969069646728344; w[2]=0.09447039785044732; w[3]=0.010381362401148057;
      float s = texture2D(src, vUv).r * w[0];
      for (int i = 1; i < 4; i++) { float o = float(i) * 2.0 - 0.5; s += texture2D(src, vUv + dir * o).r * w[i]; s += texture2D(src, vUv - dir * o).r * w[i]; }
      gl_FragColor = vec4(s, s, s, 1.0); }`;
  const COMP_FS = 'uniform sampler2D src; uniform vec3 color; uniform float opacity; varying vec2 vUv; void main(){ float a = texture2D(src, vUv).r * opacity; gl_FragColor = vec4(color, a); }';

  function layer(map, { id = 'landmarks-3d', theme = 'dark', landmarks = window.LANDMARKS || {}, extras = {} } = {}) {
    const groups = {}; // id → { meshes, halo, vis, target, centre }
    let renderer, scene, maskScene, camera, rtA, rtB, quad, blurMat, compMat, quadScene, pal = COLORS[theme] || COLORS.dark, raf = 0, lastBearing = null;
    const repaint = () => { const light = lightFor(lastBearing || 0); for (const g of Object.values(groups)) for (const m of g.meshes) paint(m.geometry, pal, light); };
    const origin = (() => { const all = Object.values(landmarks).filter((l) => l.footprints).map((l) => l.c); return all[0] || [0, 0]; })();
    const toLocal = local(origin);

    function build() {
      scene = new T.Scene(); maskScene = new T.Scene();
      for (const [lid, lm] of Object.entries(landmarks)) {
        if (!lm.footprints || !lm.model) continue;
        const parts = lm.model === 'gemelli' ? gemelli(lm.footprints, toLocal, lm.square || lm.c) : lm.model === 'kiosk' ? kiosk(lm.footprints, toLocal, lm.front || lm.c, lm.scale || 1) : null;
        if (!parts) continue;
        const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: true });
        const meshes = parts.map((g) => { paint(g, pal); const m = new T.Mesh(g, mat); scene.add(m); return m; });
        // halo silhouettes: every part scaled ×1.12 around the centre of the whole landmark (per tower for the Gemelli)
        const haloMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
        const halo = [];
        const centres = lm.footprints.map((fp) => centroid(open(fp).map(toLocal)));
        for (const g of parts) {
          g.computeBoundingBox();
          const bc = g.boundingBox.getCenter(new T.Vector3());
          const c = centres.reduce((b, p) => (Math.hypot(p[0] - bc.x, p[1] - bc.z) < Math.hypot(b[0] - bc.x, b[1] - bc.z) ? p : b));
          const top = lm.model === 'gemelli' ? 42 : 2.8 * (lm.scale || 1);
          const h = new T.Mesh(g, haloMat);
          h.position.set(c[0] * (1 - GLOW.scale), (top / 2) * (1 - GLOW.scale), c[1] * (1 - GLOW.scale));
          h.scale.setScalar(GLOW.scale);
          maskScene.add(h); halo.push(h);
        }
        groups[lid] = { mat, haloMat, meshes, halo, vis: 0, target: 0 };
      }
    }

    const api = {
      id, type: 'custom', renderingMode: '3d',
      onAdd(m, gl) {
        camera = new T.Camera();
        build();
        renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
        renderer.autoClear = false;
        const opts = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
        rtA = new T.WebGLRenderTarget(4, 4, opts); rtB = new T.WebGLRenderTarget(4, 4, opts);
        blurMat = new T.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: BLUR_FS, uniforms: { src: { value: null }, dir: { value: new T.Vector2() } }, depthTest: false, depthWrite: false });
        compMat = new T.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: COMP_FS, uniforms: { src: { value: null }, color: { value: new T.Color(pal.glow) }, opacity: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false });
        quad = new T.Mesh(new T.PlaneGeometry(2, 2), blurMat); quad.frustumCulled = false;
        quadScene = new T.Scene(); quadScene.add(quad);
      },
      render(gl, args) {
        const live = Object.values(groups).filter((g) => g.vis > 0.001);
        if (!live.length) return;
        const bearing = map.getBearing();
        if (lastBearing == null || Math.abs(((bearing - lastBearing + 540) % 360) - 180) > 4) { lastBearing = bearing; repaint(); }
        const M = args.defaultProjectionData ? args.defaultProjectionData.mainMatrix : args;
        const mc = maplibregl.MercatorCoordinate.fromLngLat(origin, 0), s = mc.meterInMercatorCoordinateUnits();
        const l = new T.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new T.Vector3(s, -s, s)).multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
        camera.projectionMatrix = new T.Matrix4().fromArray(M).multiply(l);
        const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
        renderer.resetState();
        // 1) silhouettes ×1.12, off-screen at half resolution
        const w = Math.max(4, W >> 1), h = Math.max(4, H >> 1);
        if (rtA.width !== w || rtA.height !== h) { rtA.setSize(w, h); rtB.setSize(w, h); }
        renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 1); renderer.clear(true, false, false);
        renderer.render(maskScene, camera);
        // 2) blur: ≈38 px on a 1180 px wide screen, scaled with the screen (not the map zoom); 2 passes per axis
        const cssW = map.getCanvas().clientWidth || W, px = (GLOW.blurPx * (cssW / GLOW.refWidth)) * (W / cssW) / 2; // in half-res pixels
        const step = px / 6;
        quad.material = blurMat;
        for (let k = 0; k < 2; k++) {
          blurMat.uniforms.src.value = rtA.texture; blurMat.uniforms.dir.value.set(step / w, 0); renderer.setRenderTarget(rtB); renderer.render(quadScene, camera);
          blurMat.uniforms.src.value = rtB.texture; blurMat.uniforms.dir.value.set(0, step / h); renderer.setRenderTarget(rtA); renderer.render(quadScene, camera);
        }
        // 3) glow behind, then the models (depth-tested against the map, so buildings in front hide them)
        renderer.setRenderTarget(null);
        renderer.setViewport(0, 0, W, H);
        const vis = Math.max(...live.map((g) => g.vis));
        quad.material = compMat; compMat.uniforms.src.value = rtA.texture; compMat.uniforms.opacity.value = GLOW.opacity * vis;
        renderer.render(quadScene, camera);
        renderer.render(scene, camera);
      },
      // fade the given landmarks in (700 ms), all others out
      show(ids) {
        for (const [lid, g] of Object.entries(groups)) g.target = ids.includes(lid) ? 1 : 0;
        cancelAnimationFrame(raf);
        let last = performance.now();
        const tick = (now) => {
          const dt = Math.min(0.1, (now - last) / 1000); last = now;
          let moving = false;
          for (const g of Object.values(groups)) {
            if (g.vis !== g.target) { g.vis = g.target > g.vis ? Math.min(g.target, g.vis + dt / 0.7) : Math.max(g.target, g.vis - dt / 0.7); moving = true; }
            g.mat.opacity = g.vis; g.mat.transparent = g.vis < 1; g.haloMat.opacity = g.vis > 0 ? 1 : 0;
          }
          map.triggerRepaint();
          if (moving) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      // rise from the ground with the 3D buildings (k: 0 = flat, 1 = full height)
      setRise(k) {
        const y = Math.max(0.001, k);
        if (scene) scene.scale.y = y;
        if (maskScene) maskScene.scale.y = y;
        map.triggerRepaint();
      },
      setTheme(t) {
        pal = COLORS[t] || COLORS.dark;
        repaint();
        if (compMat) compMat.uniforms.color.value.set(pal.glow);
        map.triggerRepaint();
      },
      groups, // for debugging
      ...extras,
    };
    return api;
  }

  window.GoAheadLandmarks = { layer, COLORS };
})();
