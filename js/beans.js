/* Grains torréfiés en vraie 3D : volume bombé, face plate fendue, vernis huileux,
   reflets de studio. Ils tombent en profondeur et réagissent au défilement. */
(function () {
  // Éclairage de studio généré : donne de vrais reflets aux grains
  window.MamboEnv = function (THREE, renderer) {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 16, 8), new THREE.MeshBasicMaterial({ color: 0x0b0e0f, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, i, c) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c || 0xffffff).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel(10, 10, -9, 10, 5, 7);
    panel(4, 12, 12, 5, -4, 3, 0xffe0bd);
    panel(14, 3, 0, 6, -12, 2.5);
    panel(8, 8, 3, 14, 2, 1.2);
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return tex;
  };

  function beanGeometry(THREE) {
    const g = new THREE.SphereGeometry(1, 72, 48);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // proportions d'un grain : long 1, large 0.74, épais 0.5
      const taper = 1 - 0.12 * x * x;
      const X = x * 0.5, Z = z * 0.37 * taper;
      let Y = y > 0 ? y * 0.30 : y * 0.20;          // dos bombé, ventre plus plat
      if (y < 0) {
        // la fente en S du ventre, avec ses deux lèvres
        const c = 0.035 * Math.sin(X * 6.0);
        const dz = Z - c;
        const along = 1 - Math.pow(Math.abs(X) / 0.5, 3);
        const groove = Math.exp(-Math.pow(dz / 0.05, 2));
        const lips = Math.exp(-Math.pow((Math.abs(dz) - 0.085) / 0.05, 2));
        Y += (groove * 0.14 - lips * 0.022) * along * Math.min(1, -y * 3);
      }
      // irrégularités naturelles
      const n = Math.sin(X * 23 + Z * 17) * Math.cos(Z * 29 - Y * 31) * 0.006 + Math.sin(X * 61 + Y * 47 + Z * 53) * 0.0025;
      p.setXYZ(i, X + n, Y + n, Z + n);
    }
    g.computeVertexNormals();
    return g;
  }
  window.MamboBeanGeometry = beanGeometry;

  function init(canvas, opts) {
    const THREE = window.THREE;
    if (!THREE || !window.MamboEnv) return null;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return null; }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x1b2224, 5.5, 15);
    scene.environment = window.MamboEnv(THREE, renderer);
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
    cam.position.z = 6;
    const key = new THREE.DirectionalLight(0xfff3e6, 2.0); key.position.set(-3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xbfd4dc, 1.2); rim.position.set(4, 1, -3); scene.add(rim);

    const mat = new THREE.MeshPhysicalMaterial({ color: 0x3a2216, roughness: 0.58, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.45, envMapIntensity: 0.75 });
    const small = innerWidth < 700;
    const N = (opts && opts.count) || (small ? 26 : 54);
    const slow = (opts && opts.slow) || 1;
    const mesh = new THREE.InstancedMesh(beanGeometry(THREE), mat, N);
    scene.add(mesh);

    const TH = Math.tan(THREE.MathUtils.degToRad(20));
    const beans = [], o = new THREE.Object3D(), col = new THREE.Color(), q = new THREE.Quaternion();
    let aspect = 1;
    const halfH = z => (6 - z) * TH + 0.9;
    for (let i = 0; i < N; i++) {
      const z = -7 + Math.pow(i / (N - 1), 1.3) * 8.6;
      const b = {
        z, x: 0, y: 0, s: 0.5 + Math.random() * 0.2,
        vy: (0.004 + Math.random() * 0.006 + (z + 7) * 0.0006) * slow,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        spin: (0.004 + Math.random() * 0.012) * slow,
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3)),
        sway: Math.random() * 6.3, u: Math.random()
      };
      beans.push(b);
      const tone = 0.8 + Math.random() * 0.45;
      mesh.setColorAt(i, col.setRGB(tone, tone * (0.96 + Math.random() * 0.08), tone * 0.98));
    }
    mesh.instanceColor.needsUpdate = true;

    function spread() {
      for (const b of beans) {
        const hw = halfH(b.z) * aspect;
        // sur grand écran, les grains proches restent côté droit : le texte reste lisible
        b.x = (aspect > 1.2 && b.z > -1) ? hw * (0.05 + b.u * 0.95) : (b.u * 2 - 1) * hw;
        b.y = (Math.random() * 2 - 1) * halfH(b.z);
      }
    }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      aspect = cam.aspect = w / h; cam.updateProjectionMatrix();
      spread(); draw();
    }
    let vel = 0, visible = false, raf;
    function draw() {
      for (let i = 0; i < N; i++) {
        const b = beans[i];
        o.position.set(b.x + Math.sin(b.sway) * 0.12, b.y, b.z);
        o.quaternion.copy(b.q); o.scale.setScalar(b.s);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      renderer.render(scene, cam);
    }
    function tick() {
      vel *= 0.92;
      const boost = 1 + Math.abs(vel) * 0.12;
      for (const b of beans) {
        b.y -= b.vy - vel * 0.0025 * (b.z + 8) * 0.25;
        b.sway += 0.008;
        b.q.premultiply(q.setFromAxisAngle(b.axis, b.spin * boost));
        const hh = halfH(b.z);
        if (b.y < -hh) b.y = hh; else if (b.y > hh) b.y = -hh;
      }
      draw();
      if (visible) raf = requestAnimationFrame(tick);
    }
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !reduce;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    }).observe(canvas);
    let lw = 0, lh = 0;
    if (window.ResizeObserver) new ResizeObserver(() => { if (canvas.clientWidth !== lw || canvas.clientHeight !== lh) { lw = canvas.clientWidth; lh = canvas.clientHeight; resize(); } }).observe(canvas);
    else addEventListener('resize', resize);
    resize();
    return { vel(v) { vel = Math.max(-40, Math.min(40, v)); } };
  }
  window.MamboBeans = { init };
})();
