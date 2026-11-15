/* Café noir filmé de près : une surface liquide sombre et brillante.
   Ce qui fait « vrai », ce sont les reflets : une fenêtre et des lumières chaudes
   se déforment sur les ondes. Gouttes et curseur créent des cercles qui se propagent. */
(function () {
  const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

  const FRAG = `
  precision highp float;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uScroll;
  uniform vec4 uDrops[8];   // x, z, instant, force

  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+7.1; a*=.5; } return v; }

  // hauteur de la surface
  float height(vec2 p){
    float t = uTime;
    float h = 0.;
    // houle très lente : la tasse n'est jamais parfaitement immobile
    h += .0060*sin(p.x*1.3 + t*.50 + sin(p.y*.7 + t*.23));
    h += .0045*sin(p.y*1.9 - t*.42 + 1.3);
    h += .0022*sin(dot(p, vec2(2.9, 2.1)) + t*.80);
    h += .0016*sin(dot(p, vec2(-3.7, 4.3)) - t*.95);
    h += .0050*(noise(p*1.6 + t*.10) - .5);
    // cercles : paquet d'ondes qui s'élargit et s'amortit
    for(int i=0;i<8;i++){
      float age = t - uDrops[i].z;
      if(age > 0. && age < 6.){
        float d = length(p - uDrops[i].xy);
        float front = age*.42;
        float w = .10 + age*.075;
        float env = exp(-pow((d - front*.86)/w, 2.));
        float amp = uDrops[i].w * exp(-age*.75) / (1. + d*1.6);
        h += amp * .024 * sin(38.*(d - front)) * env;
        // la goutte qui rebondit au centre
        h += amp * .030 * exp(-d*d*90.) * cos(age*9.) * exp(-age*2.2);
      }
    }
    return h;
  }

  float box(vec2 p, vec2 c, vec2 s, float soft){
    vec2 d = abs(p - c) - s;
    return (1. - smoothstep(-soft, soft, d.x)) * (1. - smoothstep(-soft, soft, d.y));
  }

  // la pièce reflétée : une grande fenêtre à croisillons, une lampe, la pénombre
  vec3 room(vec3 r, float soft){
    vec3 col = mix(vec3(.050,.040,.034), vec3(.016,.012,.010), smoothstep(0., .8, r.y));
    col += vec3(.16,.10,.06) * pow(1. - clamp(r.y, 0., 1.), 9.);          // lueur chaude à l'horizon
    if(r.y > .02){
      vec2 c = r.xz * (5. / r.y);                                          // plafond à 5 m
      // fenêtre : 2 x 3 carreaux
      vec2 wc = vec2(-5.6, -12.5), ws = vec2(3.4, 4.6);
      float win = box(c, wc, ws, soft);
      vec2 q = (c - wc) / ws;
      float bars = smoothstep(.0, .05 + soft*.06, abs(q.x)) * smoothstep(.0, .04 + soft*.05, abs(abs(q.y) - .34));
      col += vec3(1., .95, .88) * 7.5 * win * mix(1., bars, .85);
      // bandeau de lumière chaude, plus près
      col += vec3(1., .72, .42) * 3.2 * box(c, vec2(5.2, -3.6), vec2(2.4, .5), soft*.7);
      // deux points lumineux flous au loin
      col += vec3(1., .62, .30) * 2.4 * (1. - smoothstep(.5, 1.3 + soft, length(c - vec2(6.5, -15.))));
      col += vec3(1., .80, .55) * 1.6 * (1. - smoothstep(.3, .9 + soft, length(c - vec2(1.5, -19.))));
    }
    return col;
  }

  void main(){
    vec2 uv = (gl_FragCoord.xy - .5*uRes) / uRes.y;
    float t = uTime;

    // caméra macro, penchée sur la tasse
    vec3 ro = vec3(0., 1.7 + uScroll*.9, 2.2 + uScroll*.5);
    vec3 fw = normalize(vec3(0., 0., -.2) - ro);
    vec3 rt = normalize(cross(fw, vec3(0.,1.,0.)));
    vec3 up = cross(rt, fw);
    vec3 rd = normalize(fw + uv.x*.728*rt + uv.y*.728*up);

    float dist = -ro.y / rd.y;
    vec3 pos = ro + rd*dist;
    vec2 p = pos.xz;

    float e = .012;
    float h0 = height(p);
    vec3 n = normalize(vec3(h0 - height(p + vec2(e, 0.)), e, h0 - height(p + vec2(0., e))));

    // mise au point : net au centre, flou vers le fond et le premier plan
    float blur = smoothstep(.2, 2.8, abs(dist - 3.0));
    float soft = mix(.22, 2.2, blur);
    n = normalize(mix(n, vec3(0.,1.,0.), blur*.55));

    vec3 r = reflect(rd, n);
    float cosT = clamp(dot(n, -rd), 0., 1.);
    float F = .028 + .972*pow(1. - cosT, 5.);

    // le café : presque noir, ambré là où la lumière le traverse
    vec3 body = vec3(.016, .006, .003);
    vec3 Ld = normalize(vec3(-.55, .5, -.65));
    float thin = pow(clamp(1. - cosT, 0., 1.), 2.) * clamp(dot(n, Ld)*.5 + .5, 0., 1.);
    body += vec3(.30, .10, .02) * thin * .16;
    body += vec3(.10, .035, .010) * clamp(h0*38., -1., 1.) * .22;       // les crêtes captent un peu de lumière

    vec3 col = body*(1. - F) + room(r, soft)*F;

    // éclat net de la lampe sur les crêtes
    float sp = pow(clamp(dot(r, Ld), 0., 1.), 420.);
    col += vec3(1., .93, .82) * sp * 2.2 * (1. - blur);

    // voile du fond (profondeur) et vignette
    col = mix(col, vec3(.018,.012,.010), smoothstep(3.8, 7.5, dist)*.45);
    col *= 1. - .55*dot(uv*vec2(.75, 1.), uv*vec2(.75, 1.));

    // vapeur qui passe devant l'objectif
    vec2 sv = vec2(uv.x*1.6, uv.y*1.1 - t*.07);
    float st = fbm(sv + vec2(fbm(sv*1.3 + t*.03)*1.4, 0.));
    col += vec3(.80,.74,.68) * smoothstep(.55, .95, st) * .035 * smoothstep(-.5, .4, uv.y);

    // rendu filmique
    col = col*(2.51*col + .03) / (col*(2.43*col + .59) + .14);
    col = pow(clamp(col, 0., 1.), vec3(1./2.2));
    col += (hash(gl_FragCoord.xy + fract(t)*91.) - .5) * .014;
    gl_FragColor = vec4(col, 1.);
  }`;

  function init(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { canvas.style.background = 'radial-gradient(ellipse at 30% 20%, #3a2a20, #120a06 60%, #060302)'; return null; }

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uRes', 'uTime', 'uScroll', 'uDrops'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio || 1, 1.5) * (w < 700 ? .8 : .85);
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    resize(); addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

    // gouttes
    const drops = new Float32Array(32); for (let i = 0; i < 8; i++) drops[i * 4 + 2] = -99;
    let di = 0, tNow = 0, scroll = 0;
    function drop(x, z, force) { drops.set([x, z, tNow, force], di * 4); di = (di + 1) % 8; }

    // même caméra que le shader, pour savoir où le curseur touche le café
    function locate(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const ux = (cx - r.left - r.width / 2) / r.height, uy = -(cy - r.top - r.height / 2) / r.height;
      const ro = [0, 1.7 + scroll * .9, 2.2 + scroll * .5];
      let fw = [0 - ro[0], 0 - ro[1], -.2 - ro[2]]; const fl = Math.hypot(...fw); fw = fw.map(v => v / fl);
      let rt = [-fw[2], 0, fw[0]]; const rl = Math.hypot(...rt); rt = rt.map(v => v / rl);       // fw × (0,1,0)
      const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
      const rd = [0, 1, 2].map(i => fw[i] + ux * .728 * rt[i] + uy * .728 * up[i]);
      if (rd[1] >= -.01) return null;
      const d = -ro[1] / rd[1];
      return [ro[0] + rd[0] * d, ro[2] + rd[2] * d];
    }
    const host = canvas.closest('.hero') || canvas;
    let lastT = 0, lx = 0, ly = 0;
    host.addEventListener('pointermove', e => {
      const now = performance.now();
      if (reduce || now - lastT < 110 || Math.hypot(e.clientX - lx, e.clientY - ly) < 36) return;
      lastT = now; lx = e.clientX; ly = e.clientY;
      const p = locate(e.clientX, e.clientY); if (p) drop(p[0], p[1], .38);
    });
    host.addEventListener('pointerdown', e => { const p = locate(e.clientX, e.clientY); if (p) drop(p[0], p[1], 1.1); });

    let visible = true, start = performance.now(), raf, nextDrop = 1.2;
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }).observe(canvas);
    function frame(now) {
      tNow = reduce ? 20 : (now - start) / 1000;
      // une goutte tombe de temps en temps : la surface vit toute seule
      if (!reduce && tNow > nextDrop) { nextDrop = tNow + 2.4 + Math.random() * 2.6; drop((Math.random() - .5) * 2.2, -.9 + Math.random() * 1.5, .75 + Math.random() * .4); }
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, tNow);
      gl.uniform1f(U.uScroll, scroll);
      gl.uniform4fv(U.uDrops, drops);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function loop() {
      cancelAnimationFrame(raf);
      const tick = now => { if (!visible) return; frame(now); if (!reduce) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    }
    loop();
    return { set(p) { scroll = p; } };
  }

  window.MamboCoffee = { init };
})();
