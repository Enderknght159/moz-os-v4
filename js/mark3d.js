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
     only these three angles, plus how far the pointer may turn them.
     `bevel` / `bevelSegments` / `bevelEnabled` are opt-in: they exist so a
     caller can sharpen or remove the extruded edge, and their defaults
     reproduce the original bevel exactly.
     `surface: 'legacy'` (default) is the original grain shader, byte for
     byte; `surface: 'fine'` swaps in the high-detail graphite shader. */
  const USER = window.MOZ_MARK_ROT || {};
  const DEFAULTS = {
    x: -0.08, y: -0.26, z: 0.015, gain: 1, frame: 1, ox: 0, oy: 0,
    bevel: 0.35, bevelSegments: 2, bevelEnabled: true, surface: 'legacy',
    // crease: crease-aware normal weld, degrees. Only used by the opt-in
    // surfaces, so the legacy render is untouched. 0 disables it.
    // segments: arc tessellation multiplier (1 = the original 72/96 steps).
    crease: 40, segments: 1,
    // turnShrink: how much of the fitted scale the mark gives up at full
    // pointer deflection (0.14 = 14% smaller), so the turned silhouette
    // stays inside the frame. 0 = off.
    turnShrink: 0
  };
  /* One mount's effective configuration: the defaults, then the page's
     MOZ_MARK_ROT, then whatever `mount(cfg)` was handed. Explicit values
     always win, so a caller can mount a completely different mark on the
     same page — the invite screen keeps its legacy look untouched. */
  function resolveConfig(cfg) {
    const passed = Object.assign({}, USER, (cfg && typeof cfg === 'object') ? cfg : null);
    const rot = Object.assign({}, DEFAULTS, passed);
    /* metal wants a rounded edge to roll the highlight across; only give it
       that chamfer when neither source set one. */
    if (rot.surface === 'metal') {
      if (passed.bevel === undefined) rot.bevel = 0.07;
      if (passed.bevelSegments === undefined) rot.bevelSegments = 4;
    }
    return rot;
  }
  function configKey(rot) {
    return JSON.stringify(rot, Object.keys(rot).sort());
  }
  let ROT = resolveConfig(null);

  const R_OUT = 27.4;      // ring outer radius
  const R_IN = 22.8;       // ring inner radius
  const TIP_A = { x: -31.8, y: -42.3 };
  const TIP_B = { x: 38.2, y: 42.3 };
  const SLASH_W = 5.6;     // half-width at the centre of the diagonal
  const TAU = Math.PI * 2;
  const KERF = (0.02 * Math.PI) / 180;  // hairline, against coincident faces
  let SEG = 1;             // arc tessellation
  let CREASE = 0;          // crease-aware normal weld, degrees
  let POINTER_MAX = 0.21;  // pointer-space reach of full deflection, radians
  let TURN_SHRINK = 0;
  let baseScale = 1;       // what fit() asked for; the loop only multiplies it

  /* everything derived from ROT that the geometry build and the loop read;
     recomputed before each build so a mount-time config is honoured */
  function applyConfig() {
    SEG = Math.max(1, Math.round(ROT.segments || 1));
    /* the weld only runs for the opt-in surfaces, so `legacy` keeps the exact
       flat-shaded normals it has always had */
    CREASE = ROT.surface === 'legacy' ? 0 : Math.max(0, ROT.crease || 0);
    /* (clientX/w - .5) * 0.42 and (clientY/h - .5) * 0.26, times gain */
    POINTER_MAX = Math.hypot(0.21, 0.13) * (ROT.gain || 1);
    TURN_SHRINK = Math.min(0.75, Math.max(0, ROT.turnShrink || 0));
    METAL = resolveMetal();
    DOF = resolveDof();
  }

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
    const pts = [], NA = 72 * SEG, NF = 8;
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
    const N = 96 * SEG;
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
      // `bevelEnabled: false` gives a true hard edge — ExtrudeGeometry skips
      // the chamfer entirely, so the silhouette is the outline itself.
      bevelEnabled: ROT.bevelEnabled !== false,
      bevelThickness: ROT.bevel, // a hairline, to catch the key light
      bevelSize: ROT.bevel,
      bevelSegments: ROT.bevelSegments,
      curveSegments: 1,
      steps: 1
    };
  }

  let slashMinRadial = null;

  /* ---- crease-aware normal weld ----------------------------------------
     ExtrudeGeometry is non-indexed, and BufferGeometry.computeVertexNormals()
     on a non-indexed geometry writes *one flat face normal per triangle*.
     Every wall quad therefore shades as its own mirror strip — which is
     exactly the stair-banding the metal surface exposes.

     This walks the corners once at build time: group them by position, then
     for each corner average the face normals of the faces that meet at that
     position *and* sit inside the crease angle of its own face. So a curved
     wall becomes a smooth cylinder and the chamfer rolls, while a real corner
     (the flat face against a hard wall) keeps its two distinct normals.
     Normals only — positions, topology and silhouette are untouched.

     `areaWeight` uses each face's area instead of counting it once; area
     weighting keeps a big flat cap from being dragged over by a hairline
     chamfer, at the price of a slightly flatter roll. */
  function weldNormals(geo, creaseDeg, areaWeight) {
    const pos = geo.attributes.position, nrm = geo.attributes.normal;
    if (!nrm || pos.count < 3) return geo;
    const count = pos.count;
    const cosT = Math.cos((creaseDeg * Math.PI) / 180);

    // face normal + weight per corner (three corners per triangle)
    const fn = new Float32Array(count * 3);
    const fw = new Float32Array(count);
    for (let i = 0; i + 2 < count; i += 3) {
      const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
      const ux = pos.getX(i + 1) - ax, uy = pos.getY(i + 1) - ay, uz = pos.getZ(i + 1) - az;
      const vx = pos.getX(i + 2) - ax, vy = pos.getY(i + 2) - ay, vz = pos.getZ(i + 2) - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (len < 1e-12) { nx = 0; ny = 0; nz = 1; }
      else { nx /= len; ny /= len; nz /= len; }
      const w = areaWeight ? len * 0.5 : 1;
      for (let k = 0; k < 3; k++) {
        const j = i + k;
        fn[j * 3] = nx; fn[j * 3 + 1] = ny; fn[j * 3 + 2] = nz;
        fw[j] = w;
      }
    }

    // coincident corners, epsilon-quantised (the model is ~2 units across)
    const EPS = 1e5;
    const groups = new Map();
    for (let i = 0; i < count; i++) {
      const kx = Math.round(pos.getX(i) * EPS);
      const ky = Math.round(pos.getY(i) * EPS);
      const kz = Math.round(pos.getZ(i) * EPS);
      const key = ((kx + 1e7) * 2e7 + (ky + 1e7)) * 2e7 + (kz + 1e7);
      let g = groups.get(key);
      if (!g) { g = []; groups.set(key, g); }
      g.push(i);
    }

    const out = new Float32Array(count * 3);
    groups.forEach(g => {
      const m = g.length;
      for (let a = 0; a < m; a++) {
        const i = g[a];
        const nx = fn[i * 3], ny = fn[i * 3 + 1], nz = fn[i * 3 + 2];
        let sx = 0, sy = 0, sz = 0;
        for (let b = 0; b < m; b++) {
          const j = g[b];
          const dx = fn[j * 3], dy = fn[j * 3 + 1], dz = fn[j * 3 + 2];
          if (dx * nx + dy * ny + dz * nz < cosT) continue;
          const w = fw[j];
          sx += dx * w; sy += dy * w; sz += dz * w;
        }
        const l = Math.sqrt(sx * sx + sy * sy + sz * sz);
        if (l > 1e-12) { out[i * 3] = sx / l; out[i * 3 + 1] = sy / l; out[i * 3 + 2] = sz / l; }
        else { out[i * 3] = nx; out[i * 3 + 1] = ny; out[i * 3 + 2] = nz; }
      }
    });

    for (let i = 0; i < count; i++) {
      nrm.setXYZ(i, out[i * 3], out[i * 3 + 1], out[i * 3 + 2]);
    }
    nrm.needsUpdate = true;
    return geo;
  }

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
    // smooth the curved walls and the chamfer, once, at build time
    if (CREASE > 0) {
      const areaWeight = ROT.creaseWeight !== 'count';
      weldNormals(ring, CREASE, areaWeight);
      weldNormals(slash, CREASE, areaWeight);
    }
    return { ring, slash };
  }

  /* ---- surfaces -------------------------------------------------------
     Three opt-in surfaces on one MeshPhysicalMaterial, one palette and one
     light rig: `legacy` (the original, untouched), `fine` (graphite) and
     `metal` (brushed blackened steel). Only the material and its injected
     detail change — never the geometry, the camera or the lights.
     ------------------------------------------------------------------- */

  /* unchanged original grain: legacy only, kept verbatim */
  function legacySurface(m) {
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
  }

  /* --- detail surface ---------------------------------------------------
     One shared, shader-only surface detail, used by both the graphite
     (`fine`) and the metal surface. It is object-space, texture-free and
     screen-space anti-aliased.

     Anti-aliasing: every octave is band-limited by its *own* screen-space
     footprint. `foot` is how many noise cells one pixel spans (fwidth of
     the noise coordinate), so as soon as an octave approaches one cell per
     pixel it fades to its mean instead of turning into a moiré grid. That
     is what makes the surface resolution-independent: at 1:1 the last
     octaves are already below the pixel and simply vanish; zoom to 200%
     and they come back as finer detail. Nothing ever shimmers, because
     nothing is ever sampled below ~1.3 px per cell.

     `mozNoise` is value noise: the 8 lattice hashes of a cell are blended
     with a quintic (C2) curve, so there is no cell-shaped step anywhere —
     the only thing the lattice does is shape a smooth bump. Each octave is
     rotated by an irrational matrix so the lattices never line up.
     ------------------------------------------------------------------- */
  const FINE_PARS = `
    varying vec3 vSurfPos;

    float mozHash(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float mozNoise(vec3 p) {
      vec3 i = floor(p), f = p - i;
      vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);   // quintic
      float n0 = mozHash(i);
      float n1 = mozHash(i + vec3(1.0, 0.0, 0.0));
      float n2 = mozHash(i + vec3(0.0, 1.0, 0.0));
      float n3 = mozHash(i + vec3(1.0, 1.0, 0.0));
      float n4 = mozHash(i + vec3(0.0, 0.0, 1.0));
      float n5 = mozHash(i + vec3(1.0, 0.0, 1.0));
      float n6 = mozHash(i + vec3(0.0, 1.0, 1.0));
      float n7 = mozHash(i + vec3(1.0, 1.0, 1.0));
      return mix(mix(mix(n0, n1, u.x), mix(n2, n3, u.x), u.y),
                 mix(mix(n4, n5, u.x), mix(n6, n7, u.x), u.y), u.z);
    }
    /* octave weight: 1 while the cell is comfortably bigger than a pixel,
       0 once it is smaller — the band-limited fade that kills moiré */
    float mozBand(float foot) { return 1.0 - smoothstep(0.40, 0.95, foot); }
    /* worst-axis cell count per pixel for one noise coordinate */
    float mozFoot(vec3 q) {
      return max(max(fwidth(q.x), fwidth(q.y)), fwidth(q.z));
    }
  `;

  /* the detail field itself: isotropic grain + an anisotropic brush whose
     filaments run along the diagonal's own axis, so the finish belongs to
     the form rather than sitting on top of it */
  function detailColor(t) {
    return `
    vec3 pF = vSurfPos;
    float fUnit = mozFoot(pF);                // object units per pixel

    // isotropic grain — 4 band-limited octaves, each lattice re-rotated
    const mat3 MOZ_TURN = mat3(0.36, 0.48, -0.80,
                              -0.80, 0.60, 0.00,
                              0.48, 0.64, 0.60);
    vec3 pG = pF;
    float mozDev = 0.0, mozAmp = 1.0, mozFreq = 165.0;
    for (int i = 0; i < 4; i++) {
      mozDev += mozAmp * mozBand(mozFreq * fUnit) * (mozNoise(pG * mozFreq) - 0.5);
      mozAmp *= 0.58;
      mozFreq *= 2.03;
      pG = MOZ_TURN * pG;
    }
    // one slow layer under it: the sheet is never perfectly even
    mozDev += ${t.slow} * mozBand(22.0 * fUnit) * (mozNoise(pG * 22.0) - 0.5);
    float mozGrain = 0.5 + mozDev;

    // anisotropic brush — filaments run along the diagonal's own axis
    vec2 aU = vec2(0.6375, 0.7704);
    vec2 aV = vec2(-0.7704, 0.6375);
    float su = dot(pF.xy, aU), sv = dot(pF.xy, aV);
    vec3 pA = vec3(su * 18.0, sv * 185.0, pF.z * 120.0);
    vec3 pB = vec3(su * 46.0, sv * 400.0, pF.z * 250.0);
    float bA = (mozNoise(pA) - 0.5) * mozBand(mozFoot(pA));
    float bB = (mozNoise(pB) - 0.5) * mozBand(mozFoot(pB));
    float mozBrush = 0.5 + bA * 0.74 + bB * 0.26;

    float mozDetail = (mozGrain - 0.5) * ${t.gw} + (mozBrush - 0.5) * ${t.bw};
    float mozFlake = smoothstep(0.66, 0.99, mozGrain) * (0.55 + 0.45 * mozBrush);

    diffuseColor.rgb *= 1.0 + mozDetail * ${t.albedo};
    diffuseColor.rgb += vec3(${t.flake}) * mozFlake;
  `;
  }

  /* per-surface tuning. `fine` is graphite on a dielectric body; `metal`
     leans on the brush (directional gloss) rather than the isotropic grain,
     because on a mirror the roughness field *is* the pattern: too much of
     it reads as stipple, so metal gets a wider brush weight and a gentler
     roughness swing. */
  const TUNE = {
    fine: { albedo: '0.46', flake: '0.0060', gw: '0.70', bw: '0.40', slow: '0.30', rough: '0.30', floor: '0.20' },
    metal: { albedo: '0.05', flake: '0.0000', gw: '0.30', bw: '0.72', slow: '0.10', rough: '0.17', floor: '0.06' }
  };

  function detailSurface(m, tune) {
    m.extensions = { derivatives: true };   // WebGL1 fallback for fwidth
    m.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vSurfPos;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vSurfPos = position;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>${FINE_PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${detailColor(tune)}`)
        // roughness moves, the chamfer normal does not: the bevel highlight
        // stays a crisp line while the broad faces break up
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + mozDetail * ${tune.rough}, ${tune.floor}, 1.0);`);
    };
  }

  /* ---- procedural studio environment (metal only) ----------------------
     A 512×256 equirectangular canvas: a near-black room, a soft ceiling
     bounce, a low horizon sheet and four vertical light strips — white
     key, cool fill, a narrow kicker and the scene's own violet rim. Drawn
     at build time, turned into a prefiltered radiance map by PMREM, and
     attached to scene.environment only when surface === 'metal'. No files,
     no network, nothing to load.
     ------------------------------------------------------------------- */
  let envRT = null;

  function studioEnv(r) {
    const W = 512, H = 256;
    const room = document.createElement('canvas');
    room.width = W; room.height = H;
    const g = room.getContext('2d');
    if (!g) return null;

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.00, '#17171d');
    bg.addColorStop(0.26, '#0e0e13');
    bg.addColorStop(0.52, '#0b0b10');
    bg.addColorStop(1.00, '#09090d');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // ceiling bounce + a low sheet of light for the broad faces
    const ceil = g.createLinearGradient(0, 0, 0, H * 0.34);
    ceil.addColorStop(0, 'rgba(150,158,178,0.50)');
    ceil.addColorStop(1, 'rgba(150,158,178,0)');
    g.fillStyle = ceil;
    g.fillRect(0, 0, W, H * 0.34);

    const sheet = g.createLinearGradient(0, H * 0.34, 0, H * 0.60);
    sheet.addColorStop(0, 'rgba(70,78,96,0)');
    sheet.addColorStop(0.45, 'rgba(92,100,120,0.34)');
    sheet.addColorStop(1, 'rgba(70,78,96,0)');
    g.fillStyle = sheet;
    g.fillRect(0, H * 0.34, W, H * 0.26);

    // floor bounce: a studio has a floor, and the rim of a coin reflects it
    const floor = g.createLinearGradient(0, H * 0.55, 0, H);
    floor.addColorStop(0, 'rgba(78,84,102,0)');
    floor.addColorStop(0.62, 'rgba(78,84,102,0.22)');
    floor.addColorStop(1, 'rgba(60,64,78,0.10)');
    g.fillStyle = floor;
    g.fillRect(0, H * 0.55, W, H * 0.45);

    // strips on their own layer, added over the room so adding light never
    // erases it
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const l = layer.getContext('2d');
    if (!l) return null;

    function strip(u, halfW, y0, y1, rgb, peak) {
      const x0 = u * W - halfW * W, x1 = u * W + halfW * W;
      const ya = y0 * H, yb = y1 * H;
      const gx = l.createLinearGradient(x0, 0, x1, 0);
      gx.addColorStop(0.00, `rgba(${rgb},0)`);
      gx.addColorStop(0.38, `rgba(${rgb},1)`);
      gx.addColorStop(0.62, `rgba(${rgb},1)`);
      gx.addColorStop(1.00, `rgba(${rgb},0)`);
      l.globalCompositeOperation = 'source-over';
      l.globalAlpha = peak;
      l.fillStyle = gx;
      l.fillRect(x0, ya, x1 - x0, yb - ya);
      const gy = l.createLinearGradient(0, ya, 0, yb);
      gy.addColorStop(0.00, 'rgba(0,0,0,1)');
      gy.addColorStop(0.12, 'rgba(0,0,0,0)');
      gy.addColorStop(0.88, 'rgba(0,0,0,0)');
      gy.addColorStop(1.00, 'rgba(0,0,0,1)');
      l.globalCompositeOperation = 'destination-out';
      l.globalAlpha = 1;
      l.fillStyle = gy;
      l.fillRect(x0, ya, x1 - x0, yb - ya);
      l.globalCompositeOperation = 'source-over';
    }

    strip(0.17, 0.062, 0.04, 0.78, '255,255,255', 1.00);   // key
    strip(0.44, 0.030, 0.10, 0.70, '214,228,255', 0.72);   // cool fill
    strip(0.70, 0.038, 0.16, 0.84, '143,123,255', 0.52);   // violet rim
    strip(0.90, 0.014, 0.03, 0.60, '255,255,255', 0.85);   // kicker

    g.globalCompositeOperation = 'lighter';
    g.drawImage(layer, 0, 0);
    g.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(room);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;

    const pm = new THREE.PMREMGenerator(r);
    pm.compileEquirectangularShader();
    const rt = pm.fromEquirectangular(tex);
    pm.dispose();
    tex.dispose();
    return rt;
  }

  /* metal tuning. A metal's albedo *is* its reflectance, so the body colour
     is the one thing that cannot stay at the graphite value: at 0x171717 the
     surface would reflect 0.9% of the studio and read as a hole. This is the
     same neutral, hue-less black-steel family, lifted to a reflectance that
     a blackened metal actually has. Everything else — lights, palette,
     silhouette — is unchanged. Override any of it with `metal: { ... }`. */
  let METAL = null;

  function resolveMetal() {
    const m = Object.assign({
      color: 0x4a4a50, roughness: 0.13, metalness: 1.0,
      clearcoat: 0.32, clearcoatRoughness: 0.09, envMapIntensity: 1.8
    }, (ROT.metal && typeof ROT.metal === 'object') ? ROT.metal : null);
    if (typeof ROT.envIntensity === 'number') m.envMapIntensity = ROT.envIntensity;
    return m;
  }

  function material() {
    const metal = ROT.surface === 'metal';
    const m = new THREE.MeshPhysicalMaterial(metal ? {
      color: METAL.color,
      roughness: METAL.roughness, metalness: METAL.metalness,
      clearcoat: METAL.clearcoat, clearcoatRoughness: METAL.clearcoatRoughness,
      envMapIntensity: METAL.envMapIntensity
    } : {
      color: 0x171717, roughness: 0.6, metalness: 0.03,
      clearcoat: 0.14, clearcoatRoughness: 0.75, sheen: 0.1
    });
    if (metal) detailSurface(m, TUNE.metal);
    else if (ROT.surface === 'fine') detailSurface(m, TUNE.fine);
    else legacySurface(m);
    return m;
  }

  /* ---- macro-lens depth of field (opt-in, off by default) --------------
     One extra render target and one fullscreen pass — no composer, no
     example addons. The scene is drawn into an RGBA target that carries a
     DepthTexture; the quad reconstructs linear view distance from that
     depth, turns |distance − focal plane| into a circle of confusion and
     blurs with a fixed 12-tap golden-angle disc whose radius *is* the CoC.
     In-focus pixels take a single tap, so the focal band stays as crisp as
     the non-DOF frame.

     Colour handling: the target is linear (its texture is LinearEncoding),
     so the quad finishes with the same <tonemapping_fragment> and
     <encodings_fragment> the scene materials would have used on the canvas.
     Alpha: the target is cleared to (0,0,0,0) and every tap is averaged
     premultiplied, so the transparent background cannot leave a dark halo
     around the silhouette.
     ------------------------------------------------------------------- */
  let DOF = null;

  function resolveDof() {
    return Object.assign({
      on: false, focus: 0.5, range: 0.5, strength: 0.6, maxBlur: 7
    }, (ROT.dof && typeof ROT.dof === 'object') ? ROT.dof : null);
  }

  let dofRT = null, dofDepth = null, dofScene = null, dofCam = null, dofQuad = null;
  let dofFocus = 0, dofSpan = 1, dofMaxPx = 7;

  const DOF_FRAG = `
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 uTexel;
    uniform float uNear, uFar, uFocus, uSpan, uRange, uStrength, uMaxBlur;
    varying vec2 vUv;

    /* non-linear depth → view-space distance in front of the camera */
    float viewDist(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
    }

    void main() {
      vec4 center = texture2D(tColor, vUv);
      float dist = viewDist(texture2D(tDepth, vUv).x);
      float coc = abs(dist - uFocus) / max(uSpan * uRange, 1e-5) * uStrength * uMaxBlur;
      coc = min(coc, uMaxBlur);

      vec4 col = center;
      if (coc > 0.6) {
        vec4 acc = vec4(0.0);
        for (int i = 0; i < 12; i++) {
          float fi = float(i) + 0.5;
          float rad = sqrt(fi / 12.0) * coc;
          float ang = fi * 2.39996323;          // golden angle
          acc += texture2D(tColor, vUv + vec2(cos(ang), sin(ang)) * rad * uTexel);
        }
        col = acc * (1.0 / 12.0);
      }

      gl_FragColor = col;
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }
  `;

  function buildDof(w, h) {
    const pr = renderer.getPixelRatio();
    const tw = Math.max(1, Math.round(w * pr)), th = Math.max(1, Math.round(h * pr));
    dofMaxPx = Math.max(0, DOF.maxBlur) * pr;
    dofDepth = new THREE.DepthTexture(tw, th, THREE.UnsignedShortType);
    dofDepth.format = THREE.DepthFormat;
    dofRT = new THREE.WebGLRenderTarget(tw, th, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthTexture: dofDepth,
      samples: 4,                 // MSAA on the colour, so edges stay clean
      generateMipmaps: false
    });

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: dofRT.texture },
        tDepth: { value: dofDepth },
        uTexel: { value: new THREE.Vector2(1 / tw, 1 / th) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uFocus: { value: dofFocus },
        uSpan: { value: dofSpan },
        uRange: { value: Math.max(0.01, DOF.range) },
        uStrength: { value: Math.max(0, DOF.strength) },
        uMaxBlur: { value: dofMaxPx }
      },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      // three already puts the tone-mapping and output-encoding helpers in
      // the program prefix, so only the two apply-chunks are needed here
      fragmentShader: DOF_FRAG,
      depthTest: false,
      depthWrite: false
    });

    dofQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    dofQuad.frustumCulled = false;
    dofScene = new THREE.Scene();
    dofScene.add(dofQuad);
    dofCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  function disposeDof() {
    if (dofQuad) {
      dofQuad.geometry.dispose();
      dofQuad.material.dispose();
      dofQuad = null;
    }
    if (dofRT) { dofRT.dispose(); dofRT = null; }
    if (dofDepth) { dofDepth.dispose(); dofDepth = null; }
    dofScene = null;
    dofCam = null;
  }

  /* the focal plane comes from where the camera actually is relative to the
     fitted model: project the world box into view space and take its near
     and far faces, then slide the plane between them by `dof.focus` */
  function computeFocus() {
    if (!group || !camera) return;
    group.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;
    const v = new THREE.Vector3();
    let near = Infinity, far = -Infinity;
    for (let i = 0; i < 8; i++) {
      v.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z
      ).applyMatrix4(camera.matrixWorldInverse);
      const d = -v.z;
      if (d < near) near = d;
      if (d > far) far = d;
    }
    if (!isFinite(near) || !isFinite(far) || far - near < 1e-4) return;
    dofSpan = far - near;
    dofFocus = near + dofSpan * Math.min(1, Math.max(0, DOF.focus));
  }

  /* the turned mark is wider/taller than the resting one, so give back a
     little of the fitted scale in proportion to how far the pointer has
     actually turned it. One hypot per frame, no allocation; a no-op unless
     `turnShrink` is set, so the default render is untouched. */
  function applyTurnScale() {
    if (!group || TURN_SHRINK <= 0) return;
    const mag = Math.hypot(pointer.x, pointer.y) / POINTER_MAX;
    group.scale.setScalar(baseScale * (1 - TURN_SHRINK * (mag > 1 ? 1 : mag)));
  }

  function renderFrame() {
    if (!renderer) return;
    applyTurnScale();
    if (!DOF.on || !dofRT) { renderer.render(scene, camera); return; }
    const u = dofQuad.material.uniforms;
    u.uFocus.value = dofFocus;
    u.uSpan.value = dofSpan;
    u.uMaxBlur.value = dofMaxPx;
    renderer.setRenderTarget(dofRT);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(dofScene, dofCam);
  }

  function init() {
    const canvas = host();
    if (!canvas || !window.THREE) return false;
    applyConfig();
    /* geometry caches belong to one configuration */
    delete junctions.A;
    delete junctions.B;
    cutCache = null;
    slashMinRadial = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 0.05, 6.2);
    camera.lookAt(0, 0, 0);

    // metal reads as metal only through what it reflects: build the studio
    // environment for that mode alone, so every other surface is untouched
    if (ROT.surface === 'metal') {
      if (envRT) { envRT.dispose(); envRT = null; }
      envRT = studioEnv(renderer);
      if (envRT) scene.environment = envRT.texture;
    }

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
    const s = Math.min(visH / size.y, visW / size.x) * 0.64 * ROT.frame;
    group.scale.setScalar(s);
    baseScale = s;
    group.position.set(ROT.ox, ROT.oy, 0);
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
    computeFocus();
    if (DOF.on) {
      // the target tracks the drawing buffer, so it is rebuilt on every
      // resize (rare) rather than patched
      disposeDof();
      buildDof(w, h);
    }
    renderOnce();
  }

  function renderOnce() { renderFrame(); }

  function loop() {
    clock = clock || new THREE.Clock();
    const t = clock.getElapsedTime();
    pointer.x += (target.x - pointer.x) * 0.045;
    pointer.y += (target.y - pointer.y) * 0.045;
    group.rotation.y = ROT.y + pointer.x + Math.sin(t * 0.24) * 0.08;
    group.rotation.x = ROT.x + pointer.y + Math.sin(t * 0.19 + 1.1) * 0.03;
    group.position.y = ROT.oy + Math.sin(t * 0.5) * 0.045;
    renderFrame();
    raf = requestAnimationFrame(loop);
  }

  let activeKey = '';

  /* full teardown: GPU resources, listeners, scene graph and the derived
     configuration, so the next mount() starts from a clean slate */
  function teardown() {
    alive = false;
    activeKey = '';
    cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('resize', resize);
    disposeDof();
    if (group) {
      group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    if (envRT) { envRT.dispose(); envRT = null; }
    if (renderer) { renderer.dispose(); renderer = null; }
    scene = null;
    camera = null;
    group = null;
    clock = null;
    pointer.x = pointer.y = target.x = target.y = 0;
  }

  window.Mark3D = {
    /* cfg (optional) merges over window.MOZ_MARK_ROT and the defaults. A
       different effective configuration re-initialises; no cfg keeps the
       page's own configuration, and when that is unchanged the call is just
       a resize, exactly as before. */
    mount(cfg) {
      const next = resolveConfig(cfg);
      const key = configKey(next);
      if (alive && key === activeKey) { resize(); return; }
      if (alive) teardown();
      ROT = next;
      const ok = init();
      if (ok) {
        activeKey = key;
      } else {
        activeKey = '';
        const fb = document.querySelector('.auth__stagefallback');
        const c = host();
        if (c) c.style.display = 'none';
        if (fb) fb.style.display = 'block';
      }
    },
    dispose() {
      teardown();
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
