/* Une tasse en verre double paroi qui se remplit d'espresso au rythme du défilement.
   Jet avec ondulation, éclaboussures, crème qui monte, vapeur à la fin. */
(function () {
  function init(canvas) {
    const ctx = canvas.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1;
    let target = reduce ? 1 : 0, prog = target;
    const drops = [], steam = [], clouds = [];
    let visible = false, raf, t0 = performance.now();

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    }

    const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const lerp = (a, b, k) => a + (b - a) * k;

    // géométrie de la tasse en fonction de W/H
    function cup() {
      const cx = W * 0.5;
      return {
        cx,
        top: H * 0.40, bottom: H * 0.86,
        rt: W * 0.29, rb: W * 0.22,      // rayons haut / bas (extérieur)
        wall: W * 0.028,                  // épaisseur double paroi
        ell: W * 0.045                    // demi-hauteur de l'ellipse du bord
      };
    }
    function cupPath(c, inset) {
      const rt = c.rt - inset, rb = c.rb - inset;
      const top = c.top + inset * 0.2, bot = c.bottom - inset * 1.6;
      ctx.beginPath();
      ctx.moveTo(c.cx - rt, top);
      ctx.bezierCurveTo(c.cx - rt, top + (bot - top) * 0.55, c.cx - rb, bot - W * 0.02, c.cx - rb * 0.8, bot);
      ctx.quadraticCurveTo(c.cx, bot + W * 0.025, c.cx + rb * 0.8, bot);
      ctx.bezierCurveTo(c.cx + rb, bot - W * 0.02, c.cx + rt, top + (bot - top) * 0.55, c.cx + rt, top);
      ctx.closePath();
    }
    function halfWidthAt(c, y, inset) {
      const k = (y - c.top) / (c.bottom - c.top);
      return lerp(c.rt, c.rb, Math.pow(Math.max(0, Math.min(1, k)), 1.6)) - inset;
    }

    function draw(now) {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      const c = cup();
      const fill = ease((prog - 0.06) / 0.72);
      const innerBot = c.bottom - c.wall * 1.6;
      const innerTop = c.top + c.ell * 1.3;
      const level = lerp(innerBot, innerTop, fill * 0.94);
      const pouring = prog > 0.04 && prog < 0.8;
      const streamW = W * 0.016 * (pouring ? Math.min(1, (prog - 0.04) * 12, (0.8 - prog) * 10) : 0);

      // --- soucoupe
      ctx.save();
      const sy = c.bottom + W * 0.015;
      const sg = ctx.createRadialGradient(c.cx, sy, W * 0.05, c.cx, sy, W * 0.42);
      sg.addColorStop(0, '#3a2a22'); sg.addColorStop(0.7, '#2a1a12'); sg.addColorStop(1, 'rgba(42,23,16,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(c.cx, sy, W * 0.42, W * 0.075, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(238,241,236,.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(c.cx, sy - 2, W * 0.36, W * 0.055, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
      ctx.restore();

      // --- ombre de la tasse
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.filter = 'blur(10px)';
      ctx.beginPath(); ctx.ellipse(c.cx, c.bottom + 4, c.rb * 1.05, W * 0.03, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // --- intérieur du verre (léger voile)
      ctx.save();
      cupPath(c, 0);
      const glass = ctx.createLinearGradient(c.cx - c.rt, 0, c.cx + c.rt, 0);
      glass.addColorStop(0, 'rgba(238,241,236,.10)'); glass.addColorStop(0.5, 'rgba(238,241,236,.03)'); glass.addColorStop(1, 'rgba(238,241,236,.08)');
      ctx.fillStyle = glass; ctx.fill();
      ctx.restore();

      // --- liquide
      if (fill > 0.001) {
        ctx.save();
        cupPath(c, c.wall);
        ctx.clip();
        const impactX = c.cx + Math.sin(t * 7) * W * 0.003;
        const amp = W * 0.006 * (pouring ? 1 : 0.25);
        const surf = x => level + Math.sin(x * 0.05 + t * 3.1) * amp * 0.5 + Math.sin(x * 0.11 - t * 4.7) * amp * 0.3
          - (pouring ? Math.exp(-Math.pow((x - impactX) / (W * 0.05), 2)) * W * 0.008 : 0);

        const liq = ctx.createLinearGradient(0, level, 0, innerBot);
        liq.addColorStop(0, '#5a2d14'); liq.addColorStop(0.18, '#2c130a'); liq.addColorStop(1, '#120703');
        ctx.fillStyle = liq;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 4) ctx.lineTo(x, surf(x));
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

        // volutes : le café clair plonge puis remonte dans le café sombre
        if (pouring && !reduce && Math.random() < 0.55) {
          clouds.push({ x: impactX + (Math.random() - 0.5) * W * 0.03, y: level + W * 0.02, vx: (Math.random() - 0.5) * 1.6, vy: 1 + Math.random() * 0.9, r: W * 0.018, life: 1 });
        }
        for (let i = clouds.length - 1; i >= 0; i--) {
          const q = clouds[i];
          q.x += q.vx; q.y += q.vy; q.vy -= 0.04; q.vx *= 0.985; q.r += 0.4; q.life -= 0.012;
          if (q.life <= 0 || q.y < level) { clouds.splice(i, 1); continue; }
          const qg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
          qg.addColorStop(0, `rgba(178,112,58,${q.life * 0.2})`); qg.addColorStop(1, 'rgba(178,112,58,0)');
          ctx.fillStyle = qg;
          ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
        }

        // crème
        const cremaH = W * 0.05 * ease(fill * 1.6);
        const cg = ctx.createLinearGradient(0, level - 4, 0, level + cremaH);
        cg.addColorStop(0, '#d8a874'); cg.addColorStop(0.35, '#b9763f'); cg.addColorStop(1, 'rgba(90,45,20,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 4) ctx.lineTo(x, surf(x));
        for (let x = W; x >= 0; x -= 4) ctx.lineTo(x, surf(x) + cremaH + Math.sin(x * 0.07 + t) * 2);
        ctx.closePath(); ctx.fill();

        // tigrure dans la crème
        ctx.globalAlpha = 0.25;
        ctx.strokeStyle = '#6b3818'; ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 6) ctx.lineTo(x, surf(x) + cremaH * (0.2 + i * 0.13) + Math.sin(x * 0.04 + i * 2 + t * 0.6) * 3);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // bulles accrochées au verre
        if (fill > 0.25) {
          const hw = halfWidthAt(c, level, c.wall);
          ctx.strokeStyle = 'rgba(255,232,205,.5)'; ctx.lineWidth = 0.8;
          for (let i = 0; i < 9; i++) {
            const side = i % 2 ? 1 : -1;
            const bx = c.cx + side * hw * (0.7 + ((i * 37) % 23) / 100);
            const br = 1.2 + (i * 13 % 5) * 0.45;
            ctx.beginPath(); ctx.arc(bx, surf(bx) + br + 1 + Math.sin(t * 1.5 + i) * 0.6, br, 0, Math.PI * 2); ctx.stroke();
          }
        }

        // reflet de la surface
        const hlx = c.cx - halfWidthAt(c, level, c.wall) * 0.4;
        const hl = ctx.createRadialGradient(hlx, level + 2, 0, hlx, level + 2, W * 0.12);
        hl.addColorStop(0, 'rgba(255,240,220,.35)'); hl.addColorStop(1, 'rgba(255,240,220,0)');
        ctx.fillStyle = hl;
        ctx.beginPath(); ctx.ellipse(hlx, level + 2, W * 0.12, W * 0.012, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // --- jet de café
      if (streamW > 0.2) {
        const sx = c.cx;
        const g = ctx.createLinearGradient(sx - streamW, 0, sx + streamW, 0);
        g.addColorStop(0, '#2a1208'); g.addColorStop(0.35, '#7a4220'); g.addColorStop(0.55, '#3d1c0c'); g.addColorStop(1, '#1a0904');
        ctx.fillStyle = g;
        ctx.beginPath();
        const steps = 40, endY = level;
        for (let i = 0; i <= steps; i++) {
          const y = (endY) * i / steps;
          const wob = Math.sin(y * 0.06 - t * 18) * streamW * 0.18 * (y / endY);
          const w = streamW * (0.55 + 0.45 * (y / endY)) * (1 + 0.12 * Math.sin(y * 0.15 - t * 25));
          ctx.lineTo(sx - w / 2 + wob, y);
        }
        for (let i = steps; i >= 0; i--) {
          const y = (endY) * i / steps;
          const wob = Math.sin(y * 0.06 - t * 18) * streamW * 0.18 * (y / endY);
          const w = streamW * (0.55 + 0.45 * (y / endY)) * (1 + 0.12 * Math.sin(y * 0.15 - t * 25));
          ctx.lineTo(sx + w / 2 + wob, y);
        }
        ctx.closePath(); ctx.fill();
        // liseré de lumière sur le jet
        ctx.strokeStyle = 'rgba(255,220,180,.28)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sx - streamW * 0.15, 0); ctx.lineTo(sx - streamW * 0.12, endY); ctx.stroke();

        // éclaboussures
        if (!reduce && Math.random() < 0.6) {
          drops.push({ x: sx + (Math.random() - 0.5) * streamW, y: level - 2, vx: (Math.random() - 0.5) * 1.6, vy: -Math.random() * 2.2 - 0.6, r: Math.random() * 1.6 + 0.6, life: 1 });
        }
      }
      // les dernières gouttes
      if (!reduce && prog > 0.8 && prog < 0.9 && Math.random() < 0.05) drops.push({ x: c.cx, y: 0, vx: 0, vy: 7, r: 2.4, life: 1.6 });
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.x += d.vx; d.y += d.vy; d.vy += 0.18; d.life -= 0.03;
        if (d.life <= 0 || d.y > level + 4) { drops.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(110,60,30,${Math.min(1, d.life)})`;
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      }

      // --- reflets du verre (par-dessus le liquide)
      ctx.save();
      cupPath(c, 0);
      ctx.strokeStyle = 'rgba(238,241,236,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.clip();
      const streak = (x, w, a) => {
        const gg = ctx.createLinearGradient(x - w, 0, x + w, 0);
        gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, `rgba(255,255,255,${a})`); gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg; ctx.fillRect(x - w, c.top, w * 2, c.bottom - c.top);
      };
      streak(c.cx - c.rt * 0.72, W * 0.025, 0.28);
      streak(c.cx - c.rt * 0.55, W * 0.006, 0.35);
      streak(c.cx + c.rt * 0.78, W * 0.018, 0.12);
      // paroi intérieure (double paroi)
      cupPath(c, c.wall);
      ctx.strokeStyle = 'rgba(238,241,236,.14)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();

      // --- bord de la tasse
      ctx.save();
      ctx.strokeStyle = 'rgba(238,241,236,.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(c.cx, c.top, c.rt, c.ell, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(238,241,236,.18)';
      ctx.beginPath(); ctx.ellipse(c.cx, c.top + 1, c.rt - c.wall, c.ell * 0.8, 0, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // --- vapeur
      const steamOn = ease((prog - 0.72) / 0.2);
      if (steamOn > 0 && !reduce && Math.random() < 0.35) {
        steam.push({ x: c.cx + (Math.random() - 0.5) * c.rt, y: c.top - 4, r: W * (0.03 + Math.random() * 0.03), life: 0, seed: Math.random() * 10 });
      }
      for (let i = steam.length - 1; i >= 0; i--) {
        const s = steam[i];
        s.life += 0.006; s.y -= 0.55; s.r += 0.12;
        s.x += Math.sin(s.y * 0.03 + s.seed) * 0.35;
        if (s.life >= 1) { steam.splice(i, 1); continue; }
        const a = Math.sin(s.life * Math.PI) * 0.09 * steamOn;
        const sg2 = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
        sg2.addColorStop(0, `rgba(238,241,236,${a})`); sg2.addColorStop(1, 'rgba(238,241,236,0)');
        ctx.fillStyle = sg2;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    function loop() {
      cancelAnimationFrame(raf);
      const tick = now => {
        prog += (target - prog) * 0.12;
        draw(now);
        if (visible && !reduce) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(canvas);
    addEventListener('resize', resize);
    resize();

    return {
      set(p) { target = reduce ? 1 : p; if (reduce) { prog = 1; draw(performance.now()); } }
    };
  }
  window.MamboPour = { init };
})();
