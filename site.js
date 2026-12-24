/* Duimrust – het beetje JavaScript dat de site gebruikt.
   Zonder JavaScript werkt alles ook, alleen zonder teller en zonder infaden. */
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
  var paginaKnoppen = [].slice.call(document.querySelectorAll('main a.knop'));
  function kopKnopBij() {
    var onder = window.innerHeight, boven = kop.offsetHeight; // achter de kop telt als uit beeld
    kopKnop.classList.toggle('weg', paginaKnoppen.some(function (el) {
      var r = el.getBoundingClientRect();
      return r.height > 0 && r.bottom > boven && r.top < onder;
    }));
  }
  if (kopKnop) {
    window.addEventListener('scroll', kopKnopBij, { passive: true });
    window.addEventListener('resize', kopKnopBij);
    window.addEventListener('load', kopKnopBij);
    kopKnopBij();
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

  // EÉN REGEL VOOR ALLES WAT BEWEEGT (infaden, lijstjes, bon, meters, aankomst bij 12 m):
  // een animatie speelt opnieuw zodra dat ene onderdeel (een stap, een regel, een tekening) onder je scherm
  // is weggescrold. Wat nog in beeld staat, verspringt dus nooit.
  // Wat boven je scherm verdwijnt, blijft gewoon staan.
  var resetKijker = 'IntersectionObserver' in window && new IntersectionObserver(function (items) {
    items.forEach(function (i) {
      if (!i.isIntersecting && i.boundingClientRect.top > 0 && i.target._opnieuw) {
        i.target._opnieuw.forEach(function (fn) { fn(); });
      }
    });
  }, { rootMargin: '100000px 0px 0px 0px' }); // alles boven het scherm telt als "in beeld": zo mist snel terugscrollen niets
  function opnieuw(el, fn) {
    if (!resetKijker || !el) return;
    (el._opnieuw = el._opnieuw || []).push(fn);
    resetKijker.observe(el);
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

  // Zelf proberen: tik op de puck bovenaan. Precies zoals de app:
  // - Tik 1 (blokscherm open): het blokscherm sluit, je bent terug in Instagram, met de melding "15 minuten pauze" (2,5 s).
  // - Tik 2 (tijdens de pauze): melding "Duimrust staat weer aan" (2,5 s) en het blokscherm komt meteen terug.
  var beeld = document.querySelector('.held-beeld');
  var held = beeld && beeld.querySelector('svg');
  if (held && held.querySelector('.scherm-a')) {
    var hint = beeld.querySelector('.js-probeer');
    var toastKlok = null, igKlok = null, igKlok2 = null;
    if (hint) hint.hidden = false;
    held.classList.add('speelbaar');
    held.setAttribute('role', 'button');
    held.setAttribute('tabindex', '0');
    held.setAttribute('aria-pressed', 'false');
    held.setAttribute('aria-label', 'Probeer het: tik op de puck voor een pauze. Nog een keer tikken blokkeert alles weer.');
    var laatsteTik = 0;
    function tik() {
      // Net als in de app (TikRem): een nieuwe tik telt pas na 1,5 seconde.
      var nuTik = Date.now();
      if (nuTik - laatsteTik < 1500) return;
      laatsteTik = nuTik;
      // De demo staat stil op het blokscherm; pas een tik op de puck zet hem in gang.
      var pauze = !beeld.classList.contains('pauze');
      beeld.classList.add('zelf');
      beeld.classList.toggle('pauze', pauze);
      // Pauze: het blokscherm krimpt weg naar het startscherm, daarna open je Instagram.
      // Weer blokkeren: Instagram krimpt weg en het blokscherm staat er meteen weer.
      clearTimeout(igKlok); clearTimeout(igKlok2);
      beeld.classList.remove('ig-tik');
      if (pauze) {
        igKlok = setTimeout(function () { beeld.classList.add('ig-tik'); }, 900);
        igKlok2 = setTimeout(function () { beeld.classList.remove('ig-tik'); beeld.classList.add('ig-open'); }, 1050);
      } else {
        beeld.classList.remove('ig-open');
      }
      beeld.classList.remove('tikt'); void beeld.offsetWidth; beeld.classList.add('tikt');
      held.setAttribute('aria-pressed', String(pauze));
      clearTimeout(toastKlok);
      var soort = pauze ? 'toont-pauze' : 'toont-toast';
      beeld.classList.remove('toont-pauze', 'toont-toast');
      beeld.classList.add(soort);
      toastKlok = setTimeout(function () { beeld.classList.remove(soort); }, 2500);
      tril(pauze ? [70] : [60, 110, 60]); // dezelfde trillingen als de app (Geluid.kt: OPEN en DICHT)
    }
    held.addEventListener('click', tik);
    // Het licht op de puck volgt je muis een beetje. Alleen met een echte muis.
    var glans = held.querySelector('.glans');
    if (glans && !rustig && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      document.querySelector('.held').addEventListener('pointermove', function (e) {
        var r = held.getBoundingClientRect();
        var x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 600));
        var y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * .86) / 500));
        glans.style.setProperty('--lx', (68 + x * 95).toFixed(0));
        glans.style.setProperty('--ly', (y * 16).toFixed(0));
      }, { passive: true });
    }
    // Focusrand alleen voor toetsenbord: niet bij klikken of tikken.
    var metTab = false;
    document.addEventListener('keydown', function (e) { if (e.key === 'Tab') metTab = true; });
    document.addEventListener('pointerdown', function () { metTab = false; });
    held.addEventListener('focus', function () { held.classList.toggle('toets', metTab); });
    held.addEventListener('blur', function () { held.classList.remove('toets'); });
    held.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tik(); }
    });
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
    knop.addEventListener('click', function () { zet(!f.classList.contains('om')); });
  });

  // Rustig infaden van blokken (één beweging, uit bij "minder beweging").
  var blokken = document.querySelectorAll('.op');
  if ('IntersectionObserver' in window && !rustig && blokken.length) {
    html.classList.add('js');
    // Lijstjes (stappen, tijdlijn, vragen, wel/niet) komen één voor één binnen.
    document.querySelectorAll('.stappen.op, .tijdlijn.op, .vragen.op, .wel-niet.op').forEach(function (rij) {
      rij.classList.add('rij');
    });
    var tekenaar = new IntersectionObserver(function (items) {
      items.forEach(function (i) { if (i.isIntersecting) i.target.classList.add('getekend'); });
    }, { rootMargin: '100000px 0px -20% 0px', threshold: 0.9 });
    document.querySelectorAll('.stap-beeld').forEach(function (s) {
      tekenaar.observe(s);
      terugBijLijn(s, function () { s.classList.remove('getekend'); });
    });
    var kijker = new IntersectionObserver(function (items) {
      var n = 0; // wat tegelijk in beeld komt, volgt elkaar kort op
      items.forEach(function (i) {
        if (!i.isIntersecting || i.target.classList.contains('zien')) return;
        i.target.style.setProperty('--i', n++);
        i.target.classList.add('zien');
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    blokken.forEach(function (b) {
      (b.classList.contains('rij') ? [].slice.call(b.children) : [b]).forEach(function (deel) {
        kijker.observe(deel);
        opnieuw(deel, function () { deel.classList.remove('zien'); });
      });
    });

    // De bon print opnieuw volgens dezelfde regel. We kijken naar het blok eromheen,
    // want de bon zelf staat tijdens het printen nog "in de sleuf".
    document.querySelectorAll('.bon').forEach(function (bon) {
      new IntersectionObserver(function (items) {
        items.forEach(function (i) { if (i.intersectionRatio >= 0.1) bon.classList.add('print'); });
      }, { rootMargin: '0px 0px -20% 0px', threshold: [0, 0.1, 0.3] }).observe(bon.parentElement);
      terugBijLijn(bon.parentElement, function () { bon.classList.remove('print'); });
    });
  }

  // De wandeling: de lijn kleurt mee, de meters lichten op,
  // en de achtergrond wordt per meter iets warmer. Alleen op de homepagina.
  var lijnen = [].slice.call(document.querySelectorAll('.route .binnen'));
  var meters = [].slice.call(document.querySelectorAll('.route .meter'));
  if (lijnen.length && meters.length) {
    html.classList.add('loopt');
    var kopMeter = document.querySelector('.js-kop-meter');
    var themaKleur = document.querySelector('meta[name="theme-color"]');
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
      m.dataset.m = parseInt(m.querySelector('b').textContent, 10) || 0;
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
        html.setAttribute('data-m', String(nu));
        if (kopMeter) {
          kopMeter.textContent = nu ? nu + ' m' : '';
          kopMeter.classList.remove('vooruit', 'achteruit');
          void kopMeter.offsetWidth; // animatie opnieuw starten
          kopMeter.classList.add(richting);
        }
        if (themaKleur) setTimeout(function () { themaKleur.content = getComputedStyle(html).getPropertyValue('--bg').trim(); }, 0);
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
