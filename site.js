/* Duimrust: het beetje JavaScript van de site. Zonder JavaScript werkt alles ook, op de teller na. */
(function () {
  const html = document.documentElement;
  const en = html.lang === 'en';
  const een = s => document.querySelector(s);
  const alle = s => [...document.querySelectorAll(s)];
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kop = een('.kop');

  /* ---------- Kop ---------- */
  const scrol = () => kop.classList.toggle('gescrold', scrollY > 8); // lijntje zodra je scrolt
  addEventListener('scroll', scrol, { passive: true });
  scrol();

  // Nooit twee wachtlijst- of bestelknoppen tegelijk: die in de kop verdwijnt zolang er op de pagina een te zien is.
  const kopKnop = een('.kop .knop');
  if (kopKnop) {
    const inBeeld = new Set(), knoppen = alle('main .knop, main .lijst-formulier');
    const kijker = new IntersectionObserver(items => {
      items.forEach(i => inBeeld[i.isIntersecting ? 'add' : 'delete'](i.target));
      kopKnop.classList.toggle('weg', inBeeld.size > 0);
    }, { rootMargin: `-${kop.offsetHeight}px 0px 300px 0px` }); // achter de kop telt als uit beeld
    knoppen.forEach(k => kijker.observe(k));
    if (!knoppen.length) kopKnop.classList.remove('weg');
  }

  // Logo op de homepagina: niet herladen, maar soepel naar boven.
  if (een('.held')) {
    een('.kop .logo').addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // nieuw tabblad blijft werken
      e.preventDefault();
      scrollTo({ top: 0, behavior: rustig ? 'auto' : 'smooth' });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  }

  /* ---------- De puck omdraaien ---------- */
  alle('.js-draai').forEach(f => {
    const knop = f.querySelector('.draai-knop'), [boven, onder] = f.querySelectorAll('img');
    const zet = om => {
      f.classList.toggle('om', om);
      boven.setAttribute('aria-hidden', om);
      onder.setAttribute('aria-hidden', !om);
      knop.textContent = om ? 'Draai terug' : 'Draai hem om';
    };
    const laad = () => { onder.hidden = false; }; // pas als de pagina klaar is, dan staat de eerste foto er sneller
    zet(false);
    knop.hidden = false;
    if (document.readyState === 'complete') laad(); else addEventListener('load', laad);
    knop.addEventListener('click', () => { laad(); zet(!f.classList.contains('om')); });
  });

  /* ---------- De wandeling (homepagina) ---------- */
  // Speelt iets af zodra el genoeg in beeld is, en opnieuw nadat je er weer boven bent gescrold.
  function speel(el, deel, marge, aan, uit) {
    if (!el) return;
    new IntersectionObserver(items => items.forEach(i => { if (i.intersectionRatio >= deel) aan(); }),
      { rootMargin: `0px 0px ${marge} 0px`, threshold: [0, deel] }).observe(el);
    new IntersectionObserver(items => items.forEach(i => { if (!i.isIntersecting && i.boundingClientRect.top > 0) uit(); }),
      { rootMargin: '100000px 0px -12% 0px' }).observe(el);
  }

  const bon = een('.bon'), drop = een('.drop');
  if (bon && !rustig) {
    html.classList.add('js');
    speel(bon.parentElement, .1, '-20%', () => bon.classList.add('print'), () => bon.classList.remove('print'));
  }
  let laatsteTril = 0;
  speel(drop && drop.querySelector('.drop-beeld'), .5, '0px', () => {
    if (drop.classList.contains('aangekomen')) return;
    drop.classList.add('aangekomen');
    // Zachte golf in je hand. Mag pas na een eerste tik op de pagina, en niet te vaak achter elkaar.
    if (rustig || !navigator.vibrate || !navigator.userActivation?.hasBeenActive || Date.now() - laatsteTril < 1500) return;
    laatsteTril = Date.now();
    navigator.vibrate([6, 50, 10, 50, 16, 50, 10, 50, 6]);
  }, () => drop.classList.remove('aangekomen'));

  // De route-lijn loopt met je mee en de punten lichten op.
  const lijnen = alle('.route .binnen'), punten = alle('.route .meter');
  if (lijnen.length) {
    html.classList.add('loopt');
    // Vaste schermhoogte: de adresbalk van een telefoon schuift in en uit, en dan zou de lijn verspringen.
    let hoogte = innerHeight, breedte = innerWidth, gepland = false;
    const plan = () => { if (!gepland) { gepland = true; requestAnimationFrame(teken); } };
    function teken() {
      gepland = false;
      const jij = hoogte * .6; // hier "loop" jij op het scherm
      lijnen.forEach(l => {
        const r = l.getBoundingClientRect(), doel = Math.max(0, Math.min(r.height, jij - r.top));
        let vol = l._vol === undefined || rustig ? doel : l._vol + (doel - l._vol) * .14;
        if (Math.abs(doel - vol) < .5) vol = doel; else plan();
        if (vol !== l._vol) l.style.setProperty('--vol', vol.toFixed(1) + 'px');
        l._vol = vol;
      });
      punten.forEach(p => {
        const top = p.getBoundingClientRect().top;
        if (top + 8 < jij) p.classList.add('bereikt');
        else if (top > hoogte) p.classList.remove('bereikt'); // onder het scherm: mag straks weer oplichten
      });
    }
    addEventListener('scroll', plan, { passive: true });
    addEventListener('resize', () => {
      if (innerWidth !== breedte || Math.abs(innerHeight - hoogte) > 150) { breedte = innerWidth; hoogte = innerHeight; }
      plan();
    });
    teken();
  }

  /* ---------- Teller van de drop ---------- */
  // Leest alleen verkocht en totaal uit drop.json. Pas te zien vanaf 20%: een bijna lege teller werkt tegen je.
  if (een('.js-bestel')) {
    fetch('/drop.json', { cache: 'no-store' }).then(r => r.json()).then(d => {
      const zet = (s, tekst) => alle(s).forEach(e => { e.textContent = tekst; });
      const deel = d.verkocht / d.totaal, op = deel >= 1 || d.open === false;
      if (deel >= .2 || op) {
        zet('.js-verkocht', d.verkocht);
        zet('.js-totaal', d.totaal);
        alle('.js-teller').forEach(t => { t.hidden = false; });
        requestAnimationFrame(() => alle('.js-balk').forEach(b => { b.style.width = Math.min(100, deel * 100) + '%'; }));
      }
      if (op) {
        zet('.js-drop', d.drop);
        zet('.js-volgende', d.drop + 1);
        alle('.js-bestel').forEach(e => { e.hidden = true; });
        alle('.js-uitverkocht').forEach(e => { e.hidden = false; });
      }
    }).catch(() => {});
  }

  /* ---------- Wachtlijst ---------- */
  // Verstuurt naar Brevo zonder de pagina te verlaten. Zonder JavaScript opent de bevestiging van Brevo.
  const f = een('.lijst-formulier');
  if (f) {
    const knop = f.querySelector('button'), fout = f.querySelector('.fout'), tekst = knop.textContent;
    let bezig = false;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (bezig) return;
      bezig = true;
      fout.hidden = true;
      knop.textContent = en ? 'One moment' : 'Even geduld';
      const data = new FormData(f), stop = new AbortController(), wekker = setTimeout(() => stop.abort(), 15000);
      data.set('EMAIL', f.EMAIL.value.trim());
      data.set('email_address_check', ''); // valstrik voor robots; een browser die hem zelf invult mag geen aanmelding kosten
      data.delete('html_type');
      try {
        const r = await fetch(f.getAttribute('action') + '?isAjax=1', { method: 'POST', body: data, credentials: 'omit', signal: stop.signal });
        if ((await r.json()).success !== true) throw new Error('niet gelukt');
        const gelukt = f.parentNode.querySelector('.gelukt');
        f.hidden = true;
        gelukt.hidden = false;
        gelukt.focus({ preventScroll: true });
        gelukt.scrollIntoView({ block: 'center' });
        alle('a.knop[href$="#wachtlijst"]').forEach(a => a.remove()); // je staat er al op
      } catch {
        fout.hidden = false;
        fout.scrollIntoView({ block: 'nearest' });
      }
      clearTimeout(wekker);
      bezig = false;
      knop.textContent = tekst;
    });
  }

  /* ---------- duimrust.nl/tik: alleen tonen wat bij je telefoon past ---------- */
  const android = een('.js-android'), iphone = een('.js-iphone');
  if (android) {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) iphone.hidden = true;
    else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) android.hidden = true;
    else {
      const [a, b] = [android, iphone].map(e => e.querySelector('.knop'));
      b.hidden = a.href === b.href; // allebei in beeld: één knop naar dezelfde lijst is genoeg
    }
  }

  /* ---------- Maillinks ---------- */
  // Niet elke computer heeft een mailprogramma. Daarom kopieert een klik het adres ook, met een korte melding.
  let klok, melding, laatste;
  document.addEventListener('click', async e => {
    const a = e.target.closest?.('a[href^="mailto:"]');
    if (!a || !navigator.clipboard) return;
    const adres = decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]);
    try { await navigator.clipboard.writeText(adres); } catch { return; }
    if (!melding) {
      melding = document.createElement('div');
      melding.className = 'kopie-melding';
      melding.setAttribute('role', 'status');
      document.body.append(melding);
    }
    const begin = en ? ['Email address copied: ', 'Already copied: '] : ['E-mailadres gekopieerd: ', 'Al gekopieerd: '];
    melding.textContent = begin[+(adres === laatste)] + adres;
    laatste = adres;
    melding.classList.remove('zichtbaar');
    void melding.offsetWidth; // laat hem opnieuw opspringen
    melding.classList.add('zichtbaar');
    clearTimeout(klok);
    klok = setTimeout(() => melding.classList.remove('zichtbaar'), 3500);
  });
})();
