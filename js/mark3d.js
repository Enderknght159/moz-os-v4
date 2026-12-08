/* ============================================================
   mark3d — the MOZ O, built as the logo draws it:
   · a flat extruded body (coin, not a torus): flat faces, straight walls
   · the diagonal lives only outside the rim: two tapered spikes, each
     based on the outer circle arc and pointed at its tip — the ring and
     its counter stay clean
   · the ring is interrupted along the band's own two long edges: each end
     follows those edges from the rim down to the bore, so the diagonal reads
     as sliding behind the ring rather than punching a notch in it
   Units are the logo's own; y is up.
   ============================================================ */
(function () {
  const host = () => document.getElementById('markCanvas');
  let raf = 0, renderer, scene, camera, group, clock, alive = false;
  let pointer = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* initial facing, in radians. Geometry, depth and material never change —
     only these three angles, plus how far the pointer may turn them. */
  const ROT = Object.assign({ x: -0.08, y: -0.26, z: 0.015, gain: 1 }, window.MOZ_MARK_ROT || {});

  const R_OUT = 27.4;      // ring outer radius
  const R_IN = 22.8;       // ring inner radius
  const TIP_A = { x: -31.8, y: -42.3 };
  const TIP_B = { x: 38.2, y: 42.3 };
  const SLASH_W = 5.6;     // half-width at the centre of the diagonal
  const TAU = Math.PI * 2;
  const KERF = (0.02 * Math.PI) / 180;  // hairline, against coincident faces

  /* rotate a point about the logo centre, in place */
  function turnPoint(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    const x = p.x * c - p.y * s;
    p.y = p.x * s + p.y * c;
    p.x = x;
    return p;
  }

  /* one C-shaped half of the ring. Its ends are cut along the band's own long
     edges, from the outer circle down to the inner one — so the diagonal reads
     as sliding behind the ring, not as a notch punched through it. */
  function ringHalf(start, end) {
    const pts = [], NA = 72, NF = 8;
    const a0 = start.aOut + KERF, a1 = end.aOut - KERF;
    for (let i = 0; i <= NA; i++) {
      const a = a0 + ((a1 - a0) * i) / NA;
      pts.push(new THREE.Vector2(Math.cos(a) * R_OUT, Math.sin(a) * R_OUT));
    }
    /* end face: the band edge itself, R_OUT → R_IN */
    for (let i = 1; i <= NF; i++) {
      const u = end.uOut + ((end.uIn - end.uOut) * i) / NF;
      pts.push(turnPoint(edgePoint(u, end.side), -KERF));
    }
    const b0 = end.aIn - KERF, b1 = start.aIn + KERF;
    for (let i = 1; i <= NA; i++) {
      const a = b0 + ((b1 - b0) * i) / NA;
      pts.push(new THREE.Vector2(Math.cos(a) * R_IN, Math.sin(a) * R_IN));
    }
    /* start face: the band edge back out, R_IN → R_OUT */
    for (let i = 1; i < NF; i++) {
      const u = start.uIn + ((start.uOut - start.uIn) * i) / NF;
      pts.push(turnPoint(edgePoint(u, start.side), KERF));
    }
    return new THREE.Shape(signedArea(pts) < 0 ? pts.slice().reverse() : pts);
  }

  /* the diagonal's own axis: A → B, with the width law it always had */
  const AX = (() => {
    const A = new THREE.Vector2(TIP_A.x, TIP_A.y);
    const B = new THREE.Vector2(TIP_B.x, TIP_B.y);
    const dir = B.clone().sub(A);
    const len = dir.length();
    dir.normalize();
    return { A, dir, len, nrm: new THREE.Vector2(-dir.y, dir.x) };
  })();

  function axisPoint(t) {
    return AX.A.clone().addScaledVector(AX.dir, AX.len * t);
  }
  function axisWidth(t) {
    return SLASH_W * Math.pow(Math.sin(Math.PI * t), 0.55);
  }
  function edgePoint(t, side) {
    return axisPoint(t).addScaledVector(AX.nrm, side * axisWidth(t));
  }
  function radialOf(p) { return Math.sqrt(p.x * p.x + p.y * p.y); }

  /* walk from a tip inwards and return the t where this edge meets radius R */
  function bandCrossing(tipT, side, R) {
    const STEPS = 720, inT = 0.5;
    if (radialOf(edgePoint(tipT, side)) <= R) return null;
    let prev = tipT;
    for (let i = 1; i <= STEPS; i++) {
      const t = tipT + (inT - tipT) * (i / STEPS);
      if (radialOf(edgePoint(t, side)) <= R) {
        let lo = prev, hi = t;
        for (let k = 0; k < 48; k++) {
          const mid = (lo + hi) * 0.5;
          if (radialOf(edgePoint(mid, side)) > R) lo = mid; else hi = mid;
        }
        return hi;
      }
      prev = t;
    }
    return null;
  }

  /* where the band meets the rim, and where its edges cross the bore: these
     four numbers per junction are the only source of truth for the cut. */
  function edgeEnd(tipT, side) {
    const uOut = bandCrossing(tipT, side, R_OUT);
    if (uOut == null) return null;
    const pOut = edgePoint(uOut, side).setLength(R_OUT);
    const uIn = bandCrossing(uOut, side, R_IN);
    if (uIn == null) return null;
    const pIn = edgePoint(uIn, side).setLength(R_IN);
    return {
      side, uOut, uIn, pOut, pIn,
      aOut: Math.atan2(pOut.y, pOut.x),
      aIn: Math.atan2(pIn.y, pIn.x)
    };
  }

  const junctions = {};
  function junction(tipT) {
    const key = tipT > 0.5 ? 'B' : 'A';
    if (junctions[key]) return junctions[key];
    const up = edgeEnd(tipT, +1);
    const dn = edgeEnd(tipT, -1);
    if (!up || !dn) return null;
    junctions[key] = {
      up, dn,
      tUp: up.uOut, tDn: dn.uOut, pUp: up.pOut, pDn: dn.pOut
    };
    return junctions[key];
  }

  function signedArea(pts) {
    let a = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      a += p.x * q.y - q.x * p.y;
    }
    return a * 0.5;
  }

  /* one spike: the part of the diagonal outside the rim, based on the rim arc */
  function spike(tipT) {
    const j = junction(tipT);
    if (!j) return null;
    const { tUp, tDn } = j;
    const pts = [j.pUp.clone()];
    const N = 96;
    for (let i = 1; i <= N; i++) {
      pts.push(edgePoint(tUp + (tipT - tUp) * (i / N), +1));
    }
    for (let i = N - 1; i >= 1; i--) {
      pts.push(edgePoint(tDn + (tipT - tDn) * (i / N), -1));
    }
    pts.push(j.pDn.clone());
    // base edge: the rim arc between the two meeting points, nothing wider
    const aUp = j.up.aOut, aDn = j.dn.aOut;
    let d = aUp - aDn;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    for (let i = 1; i < 8; i++) {
      const a = aDn + d * (i / 8);
      pts.push(new THREE.Vector2(Math.cos(a) * R_OUT, Math.sin(a) * R_OUT));
    }
    return new THREE.Shape(signedArea(pts) < 0 ? pts.slice().reverse() : pts);
  }

  /* the two C-shaped halves. Each end follows the band edge of its junction,
     so the removed annulus is exactly the band's footprint, nothing wider. */
  let cutCache = null;
  function ringCut() {
    if (cutCache) return cutCache;
    const jb = junction(1), ja = junction(0);
    if (!jb || !ja) return null;

    const turn = (e, k) => ({
      side: e.side, uOut: e.uOut, uIn: e.uIn,
      aOut: e.aOut + k * TAU, aIn: e.aIn + k * TAU
    });
    const start1 = turn(jb.up, 0);
    const end1 = turn(ja.up, ja.up.aOut < jb.up.aOut ? 1 : 0);
    const start2 = turn(ja.dn, 0);
    const end2 = turn(jb.dn, jb.dn.aOut < ja.dn.aOut ? 1 : 0);

    const halves = [
      { shape: ringHalf(start1, end1), start: start1, end: end1, sSpike: jb.up, eSpike: ja.up },
      { shape: ringHalf(start2, end2), start: start2, end: end2, sSpike: ja.dn, eSpike: jb.dn }
    ];

    // each ring corner against the spike base endpoint it must close on
    const corner = a => new THREE.Vector2(Math.cos(a) * R_OUT, Math.sin(a) * R_OUT);
    let jointGap = 0, junctionGapDeg = 0;
    halves.forEach(h => {
      [[corner(h.start.aOut + KERF), h.sSpike.pOut],
       [corner(h.end.aOut - KERF), h.eSpike.pOut]].forEach(([c, s]) => {
        jointGap = Math.max(jointGap, Math.hypot(c.x - s.x, c.y - s.y));
        const dot = (c.x * s.x + c.y * s.y) / (c.length() * s.length());
        junctionGapDeg = Math.max(junctionGapDeg,
          (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI);
      });
    });

    cutCache = { halves: halves.map(h => h.shape), jointGap, junctionGapDeg };
    return cutCache;
  }

  /* the rim is the floor: press back anything the bevel nudged inside it */
  function seatOnRim(geo) {
    const pos = geo.attributes.position;
    let minR = Infinity, moved = false;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const r = Math.sqrt(x * x + y * y);
      if (r < R_OUT) {
        const s = R_OUT / (r || 1);
        pos.setXY(i, x * s, y * s);
        moved = true;
      }
    }
    for (let i = 0; i < pos.count; i++) {
      const r = Math.sqrt(pos.getX(i) ** 2 + pos.getY(i) ** 2);
      if (r < minR) minR = r;
    }
    if (moved) { pos.needsUpdate = true; geo.computeVertexNormals(); }
    return minR;
  }

  function extrudeOpts() {
    return {
      depth: 6.0,           // ≈ 11% of the diameter: a coin
      bevelEnabled: true,
      bevelThickness: 0.35, // a hairline, to catch the key light
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 1,
      steps: 1
    };
  }

  let slashMinRadial = null;

  /* ring and diagonal as separate bodies sharing one normalisation */
  function buildBodies() {
    const cut = ringCut();
    const ring = new THREE.ExtrudeGeometry(cut.halves, extrudeOpts());

    const slash = new THREE.ExtrudeGeometry([spike(1), spike(0)], extrudeOpts());
    slashMinRadial = seatOnRim(slash);

    // normalise to 2 units across, centre the body
    const box = new THREE.Box3().setFromBufferAttribute(ring.attributes.position);
    box.union(new THREE.Box3().setFromBufferAttribute(slash.attributes.position));
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const k = 2 / Math.max(size.x, size.y);
    [ring, slash].forEach(geo => {
      geo.translate(-c.x, -c.y, -c.z);
      geo.scale(k, k, k);
      geo.computeVertexNormals();
    });
    return { ring, slash };
  }

  function material() {
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x171717, roughness: 0.6, metalness: 0.03,
      clearcoat: 0.14, clearcoatRoughness: 0.75, sheen: 0.1
    });
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vGrainPos;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vGrainPos = position * 130.0;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vGrainPos;
          float hash31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float g = hash31(floor(vGrainPos));
          diffuseColor.rgb *= 0.84 + g * 0.38;`);
    };
    return m;
  }

  function init() {
    const canvas = host();
    if (!canvas || !window.THREE) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 0.05, 6.2);
    camera.lookAt(0, 0, 0);

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(3.0, 4.2, 5.8);
    const rim = new THREE.DirectionalLight(0x8f7bff, 1.0);
    rim.position.set(-4.5, -1.4, 1.8);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-1, -3, 3);
    const amb = new THREE.HemisphereLight(0xffffff, 0x1a1a1a, 0.5);
    scene.add(key, rim, fill, amb);

    group = new THREE.Group();
    const bodies = buildBodies();
    const mat = material();
    group.add(new THREE.Mesh(bodies.ring, mat), new THREE.Mesh(bodies.slash, mat));
    group.rotation.set(ROT.x, ROT.y, ROT.z);
    scene.add(group);

    resize();
    alive = true;
    renderOnce();
    if (!reduce) loop();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    return true;
  }

  function onMove(e) {
    const w = window.innerWidth || 1, h = window.innerHeight || 1;
    target.x = (e.clientX / w - 0.5) * 0.42 * ROT.gain;
    target.y = (e.clientY / h - 0.5) * 0.26 * ROT.gain;
  }

  function fit() {
    if (!group || !camera) return;
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const vFov = (camera.fov * Math.PI) / 180;
    const visH = 2 * Math.tan(vFov / 2) * camera.position.z;
    const visW = visH * camera.aspect;
    const s = Math.min(visH / size.y, visW / size.x) * 0.64;
    group.scale.setScalar(s);
    group.position.set(0, 0, 0);
  }

  function resize() {
    const canvas = host();
    if (!canvas || !renderer) return;
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fit();
    renderOnce();
  }

  function renderOnce() { if (renderer) renderer.render(scene, camera); }

  function loop() {
    clock = clock || new THREE.Clock();
    const t = clock.getElapsedTime();
    pointer.x += (target.x - pointer.x) * 0.045;
    pointer.y += (target.y - pointer.y) * 0.045;
    group.rotation.y = ROT.y + pointer.x + Math.sin(t * 0.24) * 0.08;
    group.rotation.x = ROT.x + pointer.y + Math.sin(t * 0.19 + 1.1) * 0.03;
    group.position.y = Math.sin(t * 0.5) * 0.045;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  window.Mark3D = {
    mount() {
      if (alive) { resize(); return; }
      const ok = init();
      if (!ok) {
        const fb = document.querySelector('.auth__stagefallback');
        const c = host();
        if (c) c.style.display = 'none';
        if (fb) fb.style.display = 'block';
      }
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', resize);
      if (renderer) { renderer.dispose(); renderer = null; }
    },
    /* one clean frame as a PNG, for motion-trail copies: render first, read
       in the same task, so no preserveDrawingBuffer is needed */
    snapshot() {
      if (!renderer || !alive) return '';
      renderer.render(scene, camera);
      try { return host().toDataURL('image/png'); } catch (e) { return ''; }
    },
    /* read-only QA probe: how close the diagonal gets to the logo centre,
       and how tightly each ring end closes on its spike base */
    probe() {
      let minRadial = slashMinRadial;
      if (minRadial == null && window.THREE) {
        const geo = new THREE.ExtrudeGeometry([spike(1), spike(0)], extrudeOpts());
        minRadial = slashMinRadial = seatOnRim(geo);
        geo.dispose();
      }
      const cut = ringCut();
      return {
        rOut: R_OUT,
        minRadial,
        tips: 2,
        junctionGapDeg: cut ? cut.junctionGapDeg : null,
        jointGapMm: cut ? cut.jointGap : null
      };
    }
  };
})();
