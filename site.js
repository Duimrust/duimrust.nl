/* Duimrust – het beetje JavaScript dat de site gebruikt.
   Zonder JavaScript werkt alles ook, alleen zonder teller en animaties. */
(function () {
  var html = document.documentElement;
  var rustig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Kop krijgt een lijntje zodra je scrolt.
  var kop = document.querySelector('.kop');
  function scrol() { if (kop) kop.classList.toggle('gescrold', window.scrollY > 8); }
  window.addEventListener('scroll', scrol, { passive: true });
  scrol();

  // Nooit twee wachtlijstknoppen (of bestelknoppen) tegelijk: die in de kop verdwijnt zolang er op de pagina
  // zelf een te zien is, en komt terug zodra die uit beeld is.
  var kopKnop = document.querySelector('.kop .knop');
  var paginaKnoppen = [].slice.call(document.querySelectorAll('main .knop, main .lijst-formulier'));
  if (kopKnop && 'IntersectionObserver' in window) {
    var inBeeld = new Set();
    var knopKijker = new IntersectionObserver(function (items) {
      items.forEach(function (i) { inBeeld[i.isIntersecting ? 'add' : 'delete'](i.target); });
      kopKnop.classList.toggle('weg', inBeeld.size > 0);
    }, { rootMargin: '-' + kop.offsetHeight + 'px 0px 300px 0px' }); // achter de kop telt als uit beeld
    paginaKnoppen.forEach(function (el) { knopKijker.observe(el); });
    if (!paginaKnoppen.length) kopKnop.classList.remove('weg');
  }

  // Logo: op andere pagina's gewoon naar de homepagina. Op de homepagina zelf niet herladen,
  // maar soepel terug naar boven (net als tikken op de statusbalk van je telefoon).
  var logo = document.querySelector('.kop .logo');
  if (logo && document.querySelector('.held')) {
    logo.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // nieuw tabblad blijft werken
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: rustig ? 'auto' : 'smooth' });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  }

  // Wat zichzelf tekent (de weg en de ring in de stappen, de bon, de puck bij 12 m) hoeft niet helemaal uit beeld:
  // zodra je zo ver terugscrolt dat de bovenkant in het onderste stukje (12%) van je scherm zakt, gaat het terug
  // naar het begin. Zo werkt het op een groot scherm net zo als op een telefoon.
  var lijnKijker = 'IntersectionObserver' in window && new IntersectionObserver(function (items) {
    items.forEach(function (i) { if (!i.isIntersecting && i.boundingClientRect.top > 0) i.target._terug(); });
  }, { rootMargin: '100000px 0px -12% 0px' });
  function terugBijLijn(el, fn) {
    if (!lijnKijker || !el) return;
    el._terug = fn;
    lijnKijker.observe(el);
  }

  // Trillen (alleen Android/Chrome). Pas na een eerste tik op de pagina; anders weigert de browser het toch.
  // Hooguit één keer per 3 seconden, zodat snel op en neer scrollen geen trilfeest wordt.
  var laatsteTril = 0;
  function tril(patroon) {
    if (rustig || !navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    var nu = Date.now();
    if (nu - laatsteTril < 1500) return;
    laatsteTril = nu;
    try { navigator.vibrate(patroon); } catch (e) {}
  }

  // De foto van de puck omdraaien: bovenkant en onderkant liggen precies op elkaar.
  document.querySelectorAll('.js-draai').forEach(function (f) {
    var knop = f.querySelector('.draai-knop'), fotos = f.querySelectorAll('img');
    function zet(om) {
      f.classList.toggle('om', om);
      fotos[0].setAttribute('aria-hidden', String(om)); fotos[1].setAttribute('aria-hidden', String(!om));
      knop.textContent = om ? 'Draai terug' : 'Draai hem om';
    }
    zet(false); knop.hidden = false;
    // De onderkant laadt pas als de pagina klaar is, zodat de eerste foto er sneller staat.
    function laad() { fotos[1].hidden = false; }
    if (document.readyState === 'complete') laad(); else window.addEventListener('load', laad);
    knop.addEventListener('click', function () { laad(); zet(!f.classList.contains('om')); });
  });

  // Bon en tekeningen (uit bij "minder beweging").
  if ('IntersectionObserver' in window && !rustig) {
    html.classList.add('js');
    // De bon print opnieuw volgens dezelfde regel. We kijken naar het blok eromheen,
    // want de bon zelf staat tijdens het printen nog "in de sleuf".
    document.querySelectorAll('.bon').forEach(function (bon) {
      new IntersectionObserver(function (items) {
        items.forEach(function (i) { if (i.intersectionRatio >= 0.1) bon.classList.add('print'); });
      }, { rootMargin: '0px 0px -20% 0px', threshold: [0, 0.1, 0.3] }).observe(bon.parentElement);
      terugBijLijn(bon.parentElement, function () { bon.classList.remove('print'); });
    });
  }

  // De wandeling: de lijn kleurt mee, de meters lichten op. Alleen op de homepagina.
  var lijnen = [].slice.call(document.querySelectorAll('.route .binnen'));
  var meters = [].slice.call(document.querySelectorAll('.route .meter'));
  if (lijnen.length && meters.length) {
    html.classList.add('loopt');
    var kopMeter = document.querySelector('.js-kop-meter');
    var huidig = 0, gepland = false;
    // Aankomst bij je puck (de afbeelding in de bestelkaart): golven, opwippen en een zachte golf in
    // je hand. Speelt als de puck voor de helft in beeld komt, en opnieuw na terugscrollen (terugBijLijn).
    var drop = document.querySelector('.drop');
    var dropBeeld = drop && drop.querySelector('.drop-beeld');
    if (dropBeeld && 'IntersectionObserver' in window) {
      var klaar = true;
      new IntersectionObserver(function (items) {
        items.forEach(function (i) {
          if (klaar && i.intersectionRatio >= 0.5) {
            klaar = false;
            drop.classList.add('aangekomen');
            tril([6, 50, 10, 50, 16, 50, 10, 50, 6]);
          }
        });
      }, { threshold: [0, 0.5] }).observe(dropBeeld);
      terugBijLijn(dropBeeld, function () { klaar = true; drop.classList.remove('aangekomen'); });
    }
    // Het getal zelf blijft staan: optellen liet het even terugspringen (7 → 5 → 6 → 7).
    meters.forEach(function (m) {
      m.dataset.m = parseInt(m.dataset.m, 10) || 0;
    });

    // Vaste schermhoogte: op een telefoon schuift de adresbalk in en uit, en dan verandert
    // innerHeight steeds een beetje. Daardoor sprong de lijn soms terug. Alleen bij een echte
    // verandering (draaien, ander venster) rekenen we de hoogte opnieuw uit.
    var hoogte = window.innerHeight, breedte = window.innerWidth;
    var TERUG = 80; // zo ver (px) moet je terugscrollen voordat een meter weer "uit" gaat

    function teken() {
      gepland = false;
      var jij = hoogte * 0.6; // hier "loop" jij op het scherm
      var onderweg = false;
      lijnen.forEach(function (l) {
        var r = l.getBoundingClientRect();
        var doel = Math.max(0, Math.min(r.height, jij - r.top));
        var vol = l._vol === undefined || rustig ? doel : l._vol + (doel - l._vol) * 0.14;
        if (Math.abs(doel - vol) < 0.5) vol = doel; else onderweg = true;
        if (vol !== l._vol) l.style.setProperty('--vol', vol.toFixed(1) + 'px');
        l._vol = vol;
      });
      if (onderweg) plan();
      var nu = 0;
      meters.forEach(function (m) {
        var top = m.getBoundingClientRect().top;
        var waarde = +m.dataset.m;
        if (top > hoogte) m.classList.remove('bereikt'); // helemaal onder het scherm: mag weer oplichten
        // Vooruit: zodra de meter de lijn passeert. Terug: pas als hij duidelijk weer onder de lijn staat.
        var voorbij = waarde <= huidig ? top < jij + TERUG : top + 8 < jij;
        if (voorbij) {
          nu = waarde;
          if (!m.classList.contains('bereikt')) m.classList.add('bereikt');
        }
      });
      if (nu !== huidig) {
        var richting = nu > huidig ? 'vooruit' : 'achteruit';
        huidig = nu;
        if (kopMeter) {
          kopMeter.textContent = nu ? nu + ' m' : '';
          kopMeter.classList.remove('vooruit', 'achteruit');
          void kopMeter.offsetWidth; // animatie opnieuw starten
          kopMeter.classList.add(richting);
        }
      }
    }
    function plan() { if (!gepland) { gepland = true; requestAnimationFrame(teken); } }
    window.addEventListener('scroll', plan, { passive: true });
    window.addEventListener('resize', function () {
      // Alleen opnieuw meten als de breedte verandert of de hoogte flink (draaien), niet bij de adresbalk.
      if (window.innerWidth !== breedte || Math.abs(window.innerHeight - hoogte) > 150) {
        breedte = window.innerWidth; hoogte = window.innerHeight;
      }
      plan();
    });
    teken();
  }

  // Teller van de drop. Leest drop.json: alleen verkocht/totaal, geen bezoekersdata.
  // Pas zichtbaar vanaf 20% verkocht: een bijna lege teller werkt tegen je.
  if (document.querySelector('.js-teller, .js-bestel')) {
    fetch('drop.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var deel = d.verkocht / d.totaal;
        var op = d.verkocht >= d.totaal || d.open === false;
        if (deel >= 0.2 || op) {
          document.querySelectorAll('.js-teller').forEach(function (t) { t.hidden = false; });
          document.querySelectorAll('.js-verkocht').forEach(function (e) { e.textContent = String(d.verkocht); });
          document.querySelectorAll('.js-totaal').forEach(function (e) { e.textContent = String(d.totaal); });
          requestAnimationFrame(function () {
            document.querySelectorAll('.js-balk').forEach(function (e) { e.style.width = Math.min(100, deel * 100) + '%'; });
          });
        }
        if (op) {
          var nr = parseInt(d.drop, 10) || 1;
          document.querySelectorAll('.js-drop').forEach(function (e) { e.textContent = String(nr); });
          document.querySelectorAll('.js-volgende').forEach(function (e) { e.textContent = String(nr + 1); });
          document.querySelectorAll('.js-bestel').forEach(function (e) { e.hidden = true; });
          document.querySelectorAll('.js-uitverkocht').forEach(function (e) { e.hidden = false; });
        }
      })
      .catch(function () {});
  }

  // Maillinks: niet elke computer heeft een mailprogramma ingesteld. Daarom kopiëren we het adres
  // ook, met een korte melding. De link opent daarnaast gewoon het mailprogramma, als dat er is.
  var kopieKlok = null, laatstGekopieerd = null;
  function toonKopie(adres) {
    var m = document.querySelector('.kopie-melding');
    if (!m) {
      m = document.createElement('div');
      m.className = 'kopie-melding';
      m.setAttribute('role', 'status');
      document.body.appendChild(m);
    }
    // Tweede klik: zeg dat het al gekopieerd is, en laat de melding opnieuw opspringen.
    m.textContent = (adres === laatstGekopieerd ? 'Al gekopieerd: ' : 'E-mailadres gekopieerd: ') + adres;
    laatstGekopieerd = adres;
    m.classList.remove('zichtbaar');
    void m.offsetWidth;
    requestAnimationFrame(function () { m.classList.add('zichtbaar'); });
    clearTimeout(kopieKlok);
    kopieKlok = setTimeout(function () { m.classList.remove('zichtbaar'); }, 3500);
  }
  // Oude manier, voor als de moderne niet mag (geen https, oudere browser).
  function kopieerOud(tekst) {
    var veld = document.createElement('textarea');
    veld.value = tekst;
    veld.setAttribute('readonly', '');
    veld.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    document.body.appendChild(veld);
    veld.select();
    var gelukt = false;
    try { gelukt = document.execCommand('copy'); } catch (x) {}
    document.body.removeChild(veld);
    return gelukt;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a) return;
    var adres = decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(adres).then(function () { toonKopie(adres); }, function () {
        if (kopieerOud(adres)) toonKopie(adres);
      });
    } else if (kopieerOud(adres)) {
      toonKopie(adres);
    }
  });
})();

// Wachtlijst: het formulier op de pagina zelf. Verstuurt naar Brevo zonder de pagina te verlaten.
// Zonder JavaScript werkt het ook: dan opent de bevestiging van Brevo.
(function () {
  var f = document.getElementById('wachtlijst');
  if (!f || !f.matches('.lijst-formulier') || !window.fetch || !window.FormData) return;
  var knop = f.querySelector('button'), fout = f.querySelector('.fout'), tekst = knop.textContent, bezig = false;
  var en = document.documentElement.lang === 'en';
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (bezig) return;
    bezig = true;
    fout.hidden = true;
    knop.textContent = en ? 'One moment' : 'Even geduld';
    var data = new FormData(f);
    data.set('EMAIL', f.EMAIL.value.trim());
    data.set('email_address_check', ''); // tegen robots; een browser die hem zelf invult mag geen aanmelding kosten
    data.delete('html_type');
    var stop = window.AbortController && new AbortController();
    var wekker = setTimeout(function () { if (stop) stop.abort(); }, 15000);
    fetch(f.getAttribute('action') + '?isAjax=1', { method: 'POST', body: data, credentials: 'omit', signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r || r.success !== true) throw new Error('niet gelukt');
        f.hidden = true;
        var g = f.parentNode.querySelector('.gelukt');
        g.hidden = false;
        g.focus({ preventScroll: true });
        g.scrollIntoView({ block: 'center' });
        // Je staat er al op: de andere wachtlijstknoppen zijn klaar
        [].forEach.call(document.querySelectorAll('a.knop[href$="#wachtlijst"]'), function (a) { a.remove(); });
      })
      .catch(function () { fout.hidden = false; })
      .then(function () { clearTimeout(wekker); bezig = false; knop.textContent = tekst; });
  });
})();

// Reserve, alleen als de knoppen naar Tally wijzen. Wachtlijst: het formulier van Tally opent in een venster op deze pagina. Tally laadt pas als je een wachtlijstknop aanraakt of aanwijst.
(function () {
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  var en = document.documentElement.lang === 'en', venster, kader;
  function maak(link) {
    if (!venster) {
      venster = document.createElement('dialog');
      venster.className = 'formulier';
      venster.setAttribute('aria-label', en ? 'Waitlist' : 'Wachtlijst');
      venster.innerHTML = '<div class="formulier-kop"><p>' + (en ? 'Waitlist' : 'Wachtlijst') + '</p><button type="button">' + (en ? 'Close' : 'Sluiten') + '</button></div>' +
        '<div class="formulier-vak"><p class="formulier-laadt">' + (en ? 'Loading the form.' : 'Het formulier laadt.') + ' <a target="_blank" rel="noopener">' +
        (en ? 'Not working? Open it here' : 'Lukt het niet? Open het hier') + '</a></p>' +
        '<div class="formulier-vorm" aria-hidden="true"><i></i><b></b><i></i><b></b><b></b><em></em></div></div>';
      venster.querySelector('a').href = link.href;
      venster.querySelector('button').addEventListener('click', function () { venster.close(); });
      venster.addEventListener('click', function (e) { if (e.target === venster) venster.close(); }); // tik naast het venster
      kader = document.createElement('iframe');
      kader.title = en ? 'Waitlist form (Dutch)' : 'Formulier voor de wachtlijst';
      kader.src = link.href.replace('/r/', '/embed/') + '?hideTitle=1&alignLeft=1&transparentBackground=1';
      venster.querySelector('.formulier-vak').appendChild(kader);
      document.body.appendChild(venster);
    }
  }
  function knop(e) { return e.target.closest && e.target.closest('a[href^="https://tally.so/r/"]'); }
  // Alvast beginnen met laden: bij het aanraken op een telefoon, bij het aanwijzen met een muis
  document.addEventListener('pointerdown', function (e) { var a = knop(e); if (a && !a.closest('dialog')) maak(a); });
  document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var a = knop(e); if (a && !a.closest('dialog')) maak(a); });
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://tally.so' || !kader || e.source !== kader.contentWindow) return;
    if (String(e.data).indexOf('Tally.FormLoaded') > -1) venster.classList.add('geladen');
  });
  document.addEventListener('click', function (e) {
    var a = knop(e);
    if (!a || a.closest('dialog') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    maak(a);
    venster.showModal();
  });
})();
