(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  // Version 3 (« prestige ») : ?v=3. Les versions 1 et 2 restent inchangées.
  const LUX = document.documentElement.classList.contains('lux');
  const CART_KEY = LUX ? 'mambo-cart-v3' : 'mambo-cart';
  const eur = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: LUX && Number.isInteger(n) ? 0 : 2 });
  if (LUX) {
    $$('[data-lux]').forEach(e => { e.textContent = e.dataset.lux; });
    // vraies images à la place des dessins : chargées seulement quand on s'en approche
    $$('[data-lux-video]').forEach(v => {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (!v.src) { v.preload = 'auto'; v.src = v.dataset.luxVideo; } if (!reduce && !v.dataset.userPaused) v.play().catch(() => {}); }
        else v.pause();
      }, { rootMargin: '400px' }).observe(v);
    });
  }

  /* ---------------- Café (hero) + tasse ---------------- */
  // Hero : vidéo réelle de café ; si elle ne charge pas, le café en WebGL prend le relais.
  // ?v=2 dans l'adresse permet de comparer une autre prise.
  const VIDEOS = { 1: 'assets/video/41865-720.mp4', 2: 'assets/video/236-720.mp4' };
  let liquid = null;
  const startLiquid = () => { if (!liquid && window.MamboCoffee) liquid = MamboCoffee.init($('[data-coffee]')); };
  const vid = $('[data-hero-video]'), heroBox = $('.hero');
  if (vid) {
    const pick = new URLSearchParams(location.search).get('v');
    heroBox.classList.add('has-video');
    vid.addEventListener('loadeddata', () => { vid.classList.add('on'); if (!reduce) vid.play().catch(() => {}); });
    vid.addEventListener('error', () => { vid.remove(); heroBox.classList.remove('has-video'); startLiquid(); });
    vid.src = VIDEOS[pick] || VIDEOS[1];
    new IntersectionObserver(([e]) => { if (reduce) return; (e.isIntersecting && !vid.dataset.userPaused) ? vid.play().catch(() => {}) : vid.pause(); }).observe(vid);
  } else startLiquid();
  const pour = window.MamboPour ? MamboPour.init($('[data-pour]')) : null;
  const beansFall = (window.MamboBeans && !LUX) ? MamboBeans.init($('[data-beansfall]')) : null;

  /* ---------------- Défilement fluide ---------------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on('scroll', e => beansFall && beansFall.vel(e.velocity));
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const r = t => { lenis.raf(t); requestAnimationFrame(r); };
      requestAnimationFrame(r);
    }
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = $(id);
    if (!el) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(el, { offset: id === '#top' ? 0 : -60 }) : el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* ---------------- Titre découpé en mots ---------------- */
  const title = $('[data-split]');
  title.innerHTML = title.textContent.trim().split(/\s+/).map(w => `<span class="w"><span>${w}</span></span>`).join(' ');

  const manifesto = $('[data-words]');
  manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/).map(w => `<span class="wd">${w}</span>`).join(' ');

  /* ---------------- Paysage du Combeima (SVG procédural) ---------------- */
  (function buildRidges() {
    const svg = $('[data-ridges]');
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const vals = n => Array.from({ length: n }, rnd);
    function ridge(base, amp, freq, oct) {
      const layers = Array.from({ length: oct }, (_, i) => vals(Math.ceil(1600 * freq * 2 ** i / 100) + 3));
      let d = `M0 900 L0 ${base}`;
      for (let x = 0; x <= 1600; x += 16) {
        let y = 0, a = amp;
        layers.forEach((v, i) => {
          const p = x / 100 * freq * 2 ** i, k = Math.floor(p), f = p - k, s = f * f * (3 - 2 * f);
          y += (v[k] + (v[k + 1] - v[k]) * s - .5) * a; a *= .45;
        });
        d += ` L${x} ${(base + y).toFixed(1)}`;
      }
      return d + ' L1600 900 Z';
    }
    const ns = 'http://www.w3.org/2000/svg';
    const layer = (d, fill, depth) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('fill', fill); p.dataset.depth = depth; svg.appendChild(p); return p; };
    layer(ridge(470, 160, .35, 4), '#7d8d8a', .9);
    layer(ridge(540, 140, .45, 4), '#5d6e6c', .7);
    // la M : crête du Combeima à gauche, Nevado del Tolima à droite
    const g = document.createElementNS(ns, 'g'); g.dataset.depth = .5; svg.appendChild(g);
    const m = document.createElementNS(ns, 'path');
    m.setAttribute('d', 'M-20 900 L-20 720 C 160 640, 330 470, 520 300 C 545 280, 560 285, 580 300 C 680 380, 740 470, 800 560 C 850 470, 930 330, 1040 205 C 1060 185, 1080 185, 1100 205 C 1250 360, 1420 560, 1620 700 L1620 900 Z');
    const defs = document.createElementNS(ns, 'defs');
    defs.innerHTML = '<linearGradient id="mface" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55686a"/><stop offset=".55" stop-color="#3a4a4a"/><stop offset="1" stop-color="#26302f"/></linearGradient>';
    svg.appendChild(defs);
    m.setAttribute('fill', 'url(#mface)'); g.appendChild(m);
    const snow = document.createElementNS(ns, 'path');
    snow.setAttribute('d', 'M985 268 C 1010 236, 1030 210, 1040 205 C 1060 185, 1080 185, 1100 205 C 1125 230, 1150 258, 1172 290 L1150 282 L1132 300 L1110 276 L1090 298 L1070 272 L1048 296 L1028 274 L1006 290 Z');
    snow.setAttribute('fill', '#EEF1EC'); g.appendChild(snow);
    layer(ridge(700, 110, .6, 4), '#2c393a', .3);
    layer(ridge(800, 70, .9, 3), '#1B2224', .1);
  })();

  /* ---------------- Animations GSAP ---------------- */
  function startAnimations() {
    document.documentElement.classList.add('is-loaded');
    if (!hasGSAP) { fallback(); return; }
    gsap.registerPlugin(ScrollTrigger);

    // Ouverture : la M se dessine, puis le titre monte mot à mot
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: .05 });
    tl.to('.hero__mark .draw', { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut', stagger: .3 })
      .to('.hero__mark .snow', { opacity: 1, duration: 1 }, '-=.9')
      .to('.hero__title .w > span', { y: 0, duration: 1.3, stagger: .05 }, '-=1.4')
      .to('.hero__lead, .hero__cta', { opacity: 1, duration: 1.2 }, '-=.9');
    tl.timeScale(2.6);   // une seule entrée, brève
    if (reduce) tl.progress(1);

    // Hero : légère sortie au défilement
    // Hero : le texte s'efface et la caméra se relève au-dessus du café
    gsap.to('.hero__inner', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 35%', scrub: true } });
    if (!reduce) ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: st => liquid && liquid.set(st.progress) });

    // Titres : révélés par un masque quand ils entrent
    (LUX ? [] : gsap.utils.toArray('.mark-story__copy h2, .claire__head h2, .shop__head h2, .rituals h2, .faq h2, .close h2, .gift h3')).forEach(h => {
      gsap.fromTo(h, { clipPath: 'inset(0% 0% 100% 0%)', y: 46 }, { clipPath: 'inset(0% 0% -10% 0%)', y: 0, duration: 1.5, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 90%' } });
    });

    // Manifeste : les mots s'allument à la lecture
    const words = $$('.wd');
    if (!LUX) ScrollTrigger.create({
      trigger: '.manifesto', start: 'top 75%', end: 'bottom 55%', scrub: true,
      onUpdate: s => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.style.opacity = i < n ? 1 : .14); }
    });

    // Le M : les deux sommets se dessinent, la légende suit
    const mtl = gsap.timeline({ scrollTrigger: { trigger: '.mark-story', start: 'top 70%', end: 'center 45%', scrub: 1 } });
    mtl.to('.ms-left', { strokeDashoffset: 0, duration: 1 })
      .to('.lg--left', { opacity: 1, y: 0, duration: .4 }, '<.4')
      .to('.ms-right', { strokeDashoffset: 0, duration: 1 })
      .to('.ms-snow', { opacity: 1, duration: .4 })
      .to('.lg--right', { opacity: 1, y: 0, duration: .4 }, '<')
      .to('.ms-river', { strokeDashoffset: 0, duration: .6 })
      .to('.lg--river', { opacity: 1, y: 0, duration: .4 }, '<');

    // Voyage de Claire : la route se trace
    const route = $('.journey__route path');
    if (!LUX) gsap.fromTo('.journey__step', { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: .18, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.journey', start: 'top 80%' } });
    if (!LUX) gsap.fromTo(route, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ease: 'none', scrollTrigger: { trigger: '.journey', start: 'top 80%', end: 'bottom 50%', scrub: true } });

    // Terroir : on monte vers la finca
    const alt = $('[data-alt]');
    const ttl = gsap.timeline(LUX ? { paused: true } : { scrollTrigger: { trigger: '[data-terroir]', start: 'top top', end: '+=130%', pin: true, scrub: 1 } });
    $$('[data-ridges] > [data-depth]').forEach(el => {
      const d = +el.dataset.depth;
      ttl.fromTo(el, { y: 260 * (1 - d) + 40 }, { y: -40 * d, ease: 'none', duration: 1 }, 0);
    });
    ttl.fromTo('.mist', { y: 140 }, { y: -80, ease: 'none', duration: 1 }, 0)
       .fromTo('.sky', { filter: 'brightness(.7)' }, { filter: 'brightness(1.05)', ease: 'none', duration: 1 }, 0)
       .to({ v: 900 }, { v: 1800, ease: 'none', duration: 1, onUpdate() { alt.textContent = Math.round(this.targets()[0].v).toLocaleString('fr-FR'); } }, 0)
       .fromTo('.terroir__intro', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .3 }, .55);
    if (LUX) ttl.progress(1);

    (LUX ? [] : gsap.utils.toArray('.fact')).forEach(f => gsap.from(f, { opacity: 0, y: 50, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 85%' } }));

    // Dégustation : la tasse se remplit, les notes apparaissent
    const notes = $$('[data-note]');
    if (!LUX) ScrollTrigger.create({
      trigger: '[data-tasting]', start: 'top top', end: '+=160%', pin: '.tasting__pin', scrub: true,
      onUpdate: s => {
        const p = s.progress;
        pour && pour.set(p);
        notes.forEach((n, i) => n.classList.toggle('on', p > .18 + i * .16));
      }
    });

    // Boutique
    if (!LUX) gsap.from('.product__form > *', { opacity: 0, y: 24, stagger: .06, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.product', start: 'top 75%' } });

    // Nav : solide après le hero, se cache en descendant
    const nav = $('[data-nav]');
    let lastY = 0;
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: s => {
        const y = s.scroll();
        nav.classList.toggle('is-solid', y > innerHeight * .6);
        nav.classList.toggle('is-hidden', y > lastY && y > innerHeight && !document.querySelector('.cart.open'));
        lastY = y;
        $('[data-buybar]').classList.toggle('show', $('#histoire').getBoundingClientRect().top < innerHeight * .4 && !isInView($('#boutique')));
      }
    });
  }

  function isInView(el) { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }

  function fallback() {
    $$('.hero__lead, .hero__cta, .lg, .ms-snow, .hero__mark .snow').forEach(e => { e.style.opacity = 1; e.style.transform = 'none'; });
    $$('.hero__title .w > span').forEach(e => e.style.transform = 'none');
    $$('.hero__mark .draw, .mark-story__svg path').forEach(e => e.style.strokeDashoffset = 0);
    $$('.wd').forEach(e => e.style.opacity = 1);
    $$('[data-note]').forEach(e => e.classList.add('on'));
    $('[data-alt]').textContent = '1 800';
    pour && pour.set(1);
  }

  let started = false;
  const ready = () => { if (started) return; started = true; startAnimations(); };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ready);
  setTimeout(ready, 2500); // jamais bloqué derrière le préchargement

  /* ---------------- Grains autour du sachet ---------------- */
  (function beans() {
    const box = $('[data-beans]');
    const spots = [[12, 70, -20], [20, 84, 35], [78, 78, 110], [86, 64, -60], [70, 88, 15], [28, 20, 80], [82, 22, -30], [8, 40, 140]];
    spots.forEach(([x, y, r], i) => {
      const b = document.createElement('i');
      b.className = 'bean';
      b.style.left = x + '%'; b.style.top = y + '%';
      b.style.transform = `rotate(${r}deg) scale(${.8 + (i % 3) * .15})`;
      box.appendChild(b);
      if (hasGSAP && !reduce) gsap.to(b, { y: -10 - (i % 4) * 4, rotation: r + 12, duration: 3 + i * .4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    });
  })();

  /* ---------------- Produit ---------------- */
  // Prix provisoires. En version 3 : prix ronds, et l'abonnement n'est pas une remise.
  const PRICES = LUX ? { 250: 18, 500: 32, 1000: 58 } : { 250: 16.90, 500: 29.90, 1000: 54.00 };
  const SUB_DISCOUNT = LUX ? 0 : .15;
  const GIFT = { id: 'coffret', name: 'Coffret famille', opts: '2 × 500 g, carte et guide', price: LUX ? 60 : 56.00 };
  if (LUX) { $('[data-add-gift]').textContent = `Ajouter le coffret, ${eur(GIFT.price)}`; $('[data-from]').textContent = `dès ${eur(PRICES[250])}`; }
  const FREE_SHIP = 45;

  const form = $('[data-form]');
  let qty = 1;
  function current() {
    const size = form.size.value, grind = form.grind.value, plan = form.plan.value;
    const base = PRICES[size];
    const price = plan === 'sub' ? Math.round(base * (1 - SUB_DISCOUNT) * 100) / 100 : base;
    return { size, grind, plan, base, price };
  }
  function renderPrice() {
    const c = current();
    $('[data-price]').textContent = eur(c.price);
    const old = $('[data-price-old]');
    old.hidden = c.plan !== 'sub' || c.price === c.base;
    old.textContent = eur(c.base);
    $('[data-bag-weight]').textContent = c.size === '1000' ? '1 kg' : c.size + ' g';
    $('[data-qty-val]').textContent = qty;
  }
  form.addEventListener('change', renderPrice);
  $$('[data-qty]').forEach(b => b.addEventListener('click', () => { qty = Math.max(1, Math.min(20, qty + +b.dataset.qty)); renderPrice(); }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const c = current();
    const label = c.size === '1000' ? '1 kg' : c.size + ' g';
    addToCart({
      id: `alto-${c.size}-${c.grind}-${c.plan}`,
      name: 'Alto Bonito, Combeima',
      opts: `${label}, ${c.grind.toLowerCase()}${c.plan === 'sub' ? ', abonnement' : ''}`,
      price: c.price
    }, qty);
    qty = 1; renderPrice();
  });
  $('[data-add-gift]').addEventListener('click', () => addToCart(GIFT, 1));
  renderPrice();

  /* ---------------- Panier ---------------- */
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } },
    set(v) { try { localStorage.setItem(CART_KEY, JSON.stringify(v)); } catch {} }
  };
  let cart = store.get();
  const cartEl = $('[data-cart]');
  const markSVG = '<svg viewBox="0 0 120 80" fill="none"><path d="M6 74 L31 12 L58 50 L88 6 L114 74" stroke="currentColor" stroke-width="8"/></svg>';

  function addToCart(item, n) {
    const found = cart.find(i => i.id === item.id);
    found ? found.qty += n : cart.push({ ...item, qty: n });
    saveCart();
    const c = $('[data-cart-count]'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    setTimeout(openCart, 350);
  }
  function saveCart() { store.set(cart); renderCart(); }
  function renderCart() {
    const list = $('[data-cart-items]');
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const count = cart.reduce((s, i) => s + i.qty, 0);
    $('[data-cart-count]').textContent = count;
    $('[data-cart-total]').textContent = eur(total);
    const left = FREE_SHIP - total;
    $('[data-ship-msg]').textContent = left > 0 ? `Plus que ${eur(left)} pour la livraison offerte` : 'La livraison est offerte';
    $('[data-ship-bar]').style.transform = `scaleX(${Math.min(1, total / FREE_SHIP)})`;
    $('[data-checkout]').disabled = !cart.length;
    if (!cart.length) { list.innerHTML = '<li class="cart__empty">Votre panier est vide. Le café vous attend dans la boutique.</li>'; return; }
    list.innerHTML = cart.map((i, k) => `
      <li class="ci">
        <span class="ci__thumb">${markSVG}</span>
        <div>
          <p class="ci__name">${i.name}</p>
          <p class="ci__opts">${i.opts}</p>
          <div class="ci__q"><button data-d="${k}" data-v="-1" aria-label="Retirer un">−</button><span>${i.qty}</span><button data-d="${k}" data-v="1" aria-label="Ajouter un">+</button></div>
        </div>
        <div><p class="ci__price">${eur(i.price * i.qty)}</p><button class="ci__rm" data-rm="${k}">Retirer</button></div>
      </li>`).join('');
  }
  $('[data-cart-items]').addEventListener('click', e => {
    const d = e.target.closest('[data-d]'), rm = e.target.closest('[data-rm]');
    if (d) { const it = cart[+d.dataset.d]; it.qty += +d.dataset.v; if (it.qty < 1) cart.splice(+d.dataset.d, 1); saveCart(); }
    if (rm) { cart.splice(+rm.dataset.rm, 1); saveCart(); }
  });
  let lastFocus = null;
  function openCart() {
    lastFocus = document.activeElement;
    cartEl.classList.add('open'); cartEl.setAttribute('aria-hidden', 'false');
    lenis && lenis.stop();
    setTimeout(() => $('.cart__x').focus(), 100);
  }
  function closeCart() {
    cartEl.classList.remove('open'); cartEl.setAttribute('aria-hidden', 'true');
    lenis && lenis.start();
    lastFocus && lastFocus.focus();
  }
  $$('[data-cart-open]').forEach(b => b.addEventListener('click', openCart));
  $$('[data-cart-close]').forEach(b => b.addEventListener('click', closeCart));
  addEventListener('keydown', e => { if (e.key === 'Escape' && cartEl.classList.contains('open')) closeCart(); });
  // La commande part sur WhatsApp, panier déjà rédigé.
  const WHATSAPP = '33695430084';
  function orderMessage() {
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const lines = cart.map(i => `• ${i.qty} × ${i.name} (${i.opts}) : ${eur(i.price * i.qty)}`);
    return ['Bonjour Café Mambo, je souhaite commander :', '', ...lines, '', `Total : ${eur(total)}`,
      total >= FREE_SHIP ? 'Livraison offerte.' : 'Livraison à confirmer.', '', 'Mon nom et mon adresse de livraison :'].join('\n');
  }
  window.mamboOrderUrl = () => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(orderMessage())}`;
  $('[data-checkout]').addEventListener('click', () => { if (cart.length) window.open(window.mamboOrderUrl(), '_blank', 'noopener'); });
  renderCart();

  /* ---------------- Rituels (onglets accessibles) ---------------- */
  const tabs = $$('[role="tab"]');
  function selectTab(t) {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
    t.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') selectTab(tabs[(i + 1) % tabs.length]);
      if (e.key === 'ArrowLeft') selectTab(tabs[(i - 1 + tabs.length) % tabs.length]);
    });
  });

  /* ---------------- Pause des vidéos ---------------- */
  $$(LUX ? 'video' : '[data-hero-video]').forEach(v => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vid-toggle'; b.textContent = 'Pause';
    b.addEventListener('click', () => {
      if (v.paused) { delete v.dataset.userPaused; v.play().catch(() => {}); b.textContent = 'Pause'; }
      else { v.dataset.userPaused = '1'; v.pause(); b.textContent = 'Lecture'; }
    });
    v.after(b);
  });

  /* ---------------- Toast ---------------- */
  let tt;
  function toast(msg) { const t = $('[data-toast]'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }
})();
