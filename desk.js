/* Desk intro: my memoji stands holding a laptop (a phone, on a phone), his eyes following the
   cursor (and looking away when it comes close); clicking the laptop zooms its screen up to fill the window and the
   real site takes over. The logo in the nav brings the desk
   back (zooming out of the screen). The inline script in <head> decides
   whether the desk shows on load (html.desk-on). */
(function () {
  'use strict';
  var root = document.documentElement;
  var desk = document.getElementById('desk');
  if (!desk) return;
  if (root.classList.contains('is-preview')) { // the copy inside the laptop
    desk.remove();
    // The page around it sends its theme when it changes (a message works even
    // where the browser keeps the two pages apart, as when opened from disk).
    addEventListener('message', function (e) {
      if (e.source !== window.parent || !e.data || typeof e.data.deskTheme !== 'string') return;
      var t = e.data.deskTheme, vh = e.data.deskVh;
      if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
      else if (t === '') root.removeAttribute('data-theme');
      // the real window's height, so the hero is laid out as it is on the real page
      if (typeof vh === 'number' && vh > 0 && vh < 10000) root.style.setProperty('--desk-vh', vh + 'px');
      else root.style.removeProperty('--desk-vh');
      // the copy is a little taller than the window: room at the end lets it scroll as far as the real page
      var ex = e.data.deskExtra;
      root.style.setProperty('--desk-extra', (typeof ex === 'number' && ex > 0 && ex < 5000 ? ex : 0) + 'px');
      // the real page's scroll position, so the zoom out starts from exactly what was on screen
      var y = e.data.deskScroll;
      if (typeof y === 'number' && isFinite(y) && y >= 0) {
        Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (el) { el.classList.add('in'); });
        window.scrollTo({ top: y, left: 0, behavior: 'instant' });
      }
    });
    return;
  }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stage = document.getElementById('desk-stage');
  var me = document.getElementById('me');
  var canvas = me.querySelector('canvas');
  var laptop = document.getElementById('laptop');
  var screen = laptop.querySelector('.screen');
  var frame = screen.querySelector('iframe');
  var behind = [].slice.call(document.querySelectorAll('body > header, body > main, body > footer'));
  var shown = root.classList.contains('desk-on'), busy = false;
  var EASE = 'transform 1s cubic-bezier(0.65, 0, 0.25, 1)';

  function setInert(on) {
    behind.forEach(function (el) {
      el.inert = on;
      if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');
    });
  }

  /* ---------- The site inside the laptop ----------
     A live copy of this page (?preview skips the desk), laid out at the
     window's own width when that is a desktop width, so that once the screen
     has zoomed up to fill the window it lines up with the real page. */
  var frameW = 0, frameReady = false;
  frame.addEventListener('load', function () { frameReady = true; syncTheme(shown ? scrollY : undefined); });
  function loadFrame() { if (!frame.getAttribute('src')) frame.src = frame.getAttribute('data-src'); }
  var sbw = -1;
  function scrollbarWidth() { // the real page has a scrollbar; the copy on the screen hides its own
    if (sbw < 0) {
      var t = document.createElement('div');
      t.style.cssText = 'position:absolute;top:-200px;width:100px;height:100px;overflow:scroll;visibility:hidden';
      document.body.appendChild(t); sbw = t.offsetWidth - t.clientWidth; t.remove();
    }
    return sbw;
  }
  var view = screen.querySelector('.screen-view');
  function sizeFrame() {
    var w = screen.clientWidth, h = screen.clientHeight;
    if (!w) return;
    // The copy is the window's own width (less the page's scrollbar) and at
    // least its height, so it lays out exactly as the real page does: the hero,
    // centred in the window's height, sits where it will, and nothing jumps
    // when the zoom hands over. On a wide window it is a little taller than the
    // window to fill the laptop's screen. On a tall one (a phone) it is taller
    // than the screen, and the screen shows a band of it: the middle on a
    // phone, where the hero's headline is, the top elsewhere.
    frameW = innerWidth - scrollbarWidth();
    var frameH = Math.max(innerHeight, Math.ceil(frameW * h / w)), k = w / frameW;
    frame.style.width = frameW + 'px';
    frame.style.height = frameH + 'px';
    frame.style.transform = 'scale(' + k + ')';
    var vh = frameH * k, extra = Math.max(0, vh - h), above = 0;
    if (extra > 0 && fig.name === 'phone') above = extra / 2; // the phone's screen is nearly the window's shape: centre it
    else if (extra > 0 && innerWidth < 900) { // a narrow laptop view: the band starts just above the headline, if it's in view
      var h1 = document.querySelector('.hero h1'), t = h1 ? h1.getBoundingClientRect().top : -1;
      above = t >= 0 && t < innerHeight ? Math.min(extra, Math.max(0, (t - 20) * k)) : extra / 2;
    }
    view.style.setProperty('--view-top', -above + 'px');
    view.style.setProperty('--view-h', vh + 'px');
    view.style.setProperty('--view-clip', 'inset(' + above + 'px 0px ' + (extra - above) + 'px 0px round ' + (getComputedStyle(screen).borderRadius || '0px') + ')');
    syncTheme();
  }
  var svhProbe = null;
  function svh() { // the height the hero is laid out in (100svh: a phone's height with its address bar showing)
    if (!svhProbe) {
      svhProbe = document.createElement('div');
      svhProbe.style.cssText = 'position:fixed;top:0;left:-10px;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
      document.body.appendChild(svhProbe);
    }
    return svhProbe.getBoundingClientRect().height || innerHeight;
  }
  function syncTheme(scroll) { // the visitor may have switched theme on the real page since
    var typed = document.getElementById('typed'), m = { deskTheme: root.getAttribute('data-theme') || '', deskVh: svh(), deskExtra: Math.max(0, parseFloat(frame.style.height) - innerHeight) || 0 };
    if (typed) m.deskTyped = typed.textContent;
    if (typeof scroll === 'number') m.deskScroll = scroll;
    try { if (frame.contentWindow) frame.contentWindow.postMessage(m, '*'); } catch (e) {}
  }
  if (window.ResizeObserver) new ResizeObserver(sizeFrame).observe(screen);
  else addEventListener('resize', sizeFrame);

  /* ---------- The memoji ----------
     Two cut-out stills of my memoji, both 384x1192: holding a laptop, and on
     a phone-shaped screen holding a phone. Once a figure's parts load, its
     picture switches to a copy with the irises taken out, and a small canvas
     over the eyes draws each iris inside its eye opening, shifted toward the
     cursor, plus the eyelids from a real blink. Coordinates are in the
     figure's pixels; the canvas covers EYEBOX. Which figure shows follows
     the same media query as the CSS and the <picture> in the page. */
  var FIG_W = 384, FIG_H = 1192;
  var FIGS = {
    laptop: {
      dir: 'assets/memoji/', half: 'blink38', shut: 'blink40', face: [187, 146],
      EYEBOX: [130, 126, 120, 40], // x, y, w, h
      EYES: [
        { open: [[143, 148], [146, 144], [150, 141.5], [155, 140.5], [160, 140.5], [165, 141.5], [169, 143.5], [172, 146.5], [173.5, 148.5], [171, 150.8], [167, 153], [162, 154.6], [156, 155], [150, 154], [146, 152]],
          sprite: [146, 137], centre: [156.5, 147] },
        { open: [[203.5, 147], [206, 143], [210, 140], [215, 138.5], [221, 138.3], [227, 139.5], [232, 141.5], [236, 144.5], [238, 147], [235, 149.7], [230, 151.6], [224, 152.7], [218, 153], [212, 152.5], [207, 150.5]],
          sprite: [208, 135], centre: [217.6, 145.3] }
      ],
      BLINK_AT: [[138, 134], [198, 132]]
    },
    phone: {
      dir: 'assets/memoji/phone/', half: 'blink59', shut: 'blink61', face: [179, 166],
      EYEBOX: [121, 146, 120, 40],
      EYES: [
        { open: [[131, 166.5], [132.5, 163.5], [135, 161.8], [139, 160.6], [144, 160.2], [149, 160.3], [154, 161], [158, 162.3], [161, 164.5], [162.5, 167], [161, 169.5], [158, 172], [153, 174.3], [147, 175], [141, 174.3], [136, 172.5], [132.5, 169.5]],
          sprite: [136, 155], centre: [147, 166.5] },
        { open: [[198.7, 166], [200, 162.5], [203, 159.8], [207, 158.3], [212, 157.8], [217, 157.8], [222, 158.6], [226, 160.2], [229, 163], [230.2, 166], [229, 169], [226, 171.3], [221, 172.6], [215, 173.4], [209, 173.2], [204, 171.8], [200.5, 169.2]],
          sprite: [202, 155], centre: [211.5, 165] }
      ],
      BLINK_AT: [[126, 154], [193, 151]]
    }
  };
  Object.keys(FIGS).forEach(function (n) {
    FIGS[n].name = n;
    FIGS[n].EYES.forEach(function (e) {
      var xs = e.open.map(function (p) { return p[0]; }), ys = e.open.map(function (p) { return p[1]; });
      e.box = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
    });
  });
  var phoneMq = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
  var fig = phoneMq.matches ? FIGS.phone : FIGS.laptop;
  var figImg = me.querySelector('img'), phoneSource = me.querySelector('source');
  var ctx = canvas.getContext('2d');
  var parts = null, partsFor = {};
  function loadParts() {
    if (!ctx || reduce) return; // reduced motion: the still, eyes as rendered
    var f = fig;
    if (partsFor[f.name]) { parts = partsFor[f.name]; return; }
    parts = partsFor[f.name] = {};
    var names = { figure: 'figure.webp', iris0: 'iris0.png', iris1: 'iris1.png', half0: f.half + '_0.png', half1: f.half + '_1.png', shut0: f.shut + '_0.png', shut1: f.shut + '_1.png' };
    var keys = Object.keys(names), left = keys.length, set = parts;
    keys.forEach(function (k) {
      var im = new Image();
      im.onload = function () {
        if (--left) return;
        set.ready = true;
        // already loaded, so no flash; the canvas draws the irises from now on
        if (f.name === 'phone') { if (phoneSource) phoneSource.srcset = set.figure.src; }
        else figImg.src = set.figure.src;
      };
      im.src = f.dir + names[k];
      set[k] = im;
    });
  }
  function onFigChange() { // a tablet turned, or a window resized past the line
    fig = phoneMq.matches ? FIGS.phone : FIGS.laptop;
    parts = null;
    if (shown) loadParts();
  }
  if (phoneMq.addEventListener) phoneMq.addEventListener('change', onFigChange); else if (phoneMq.addListener) phoneMq.addListener(onFigChange);

  /* ---------- Where he looks ----------
     At the cursor; when it comes near his face, the other way. On a phone
     he looks at the last tap; with no pointer yet, straight ahead. */
  var px = 0, py = 0, hasPointer = false;
  function pointer(e) { px = e.clientX; py = e.clientY; hasPointer = true; }
  addEventListener('pointermove', pointer, { passive: true });
  addEventListener('pointerdown', pointer, { passive: true });

  var gaze = [[0, 0], [0, 0]];
  var blinkStart = -1, nextBlink = 0;
  var MAXX = 5.2, MAXY = 2.4; // how far an iris can travel, in figure px

  function blinkStep(now) {
    if (!nextBlink) nextBlink = now + 1800 + Math.random() * 2500;
    if (blinkStart < 0 && now >= nextBlink) blinkStart = now;
    if (blinkStart < 0) return 0;
    var t = now - blinkStart;
    if (t < 50) return 1;   // half shut
    if (t < 140) return 2;  // shut
    if (t < 200) return 1;
    blinkStart = -1;
    nextBlink = now + (Math.random() < 0.18 ? 260 : 2500 + Math.random() * 3800); // now and then a double blink
    return 0;
  }

  function draw(now) {
    var EYES = fig.EYES;
    var r = me.getBoundingClientRect(), k = r.width / FIG_W;
    var fx = r.left + fig.face[0] * k, fy = r.top + fig.face[1] * k; // between the eyes
    var tx = fx, ty = fy;
    if (hasPointer) {
      tx = px; ty = py;
      if (Math.hypot(px - fx, py - fy) < Math.max(210, r.height * 0.33)) { tx = 2 * fx - px; ty = 2 * fy - py; } // too close: look away
    }
    EYES.forEach(function (e, i) {
      var dx = tx - (r.left + e.centre[0] * k), dy = ty - (r.top + e.centre[1] * k);
      var d = Math.sqrt(dx * dx + dy * dy + 70 * 70);
      var g = gaze[i];
      g[0] += (MAXX * dx / d - g[0]) * 0.25;
      g[1] += (MAXY * dy / d - g[1]) * 0.25;
    });

    var EYEBOX = fig.EYEBOX, BLINK_AT = fig.BLINK_AT;
    var s = canvas.width / EYEBOX[2];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(s, 0, 0, s, -EYEBOX[0] * s, -EYEBOX[1] * s); // draw in figure coordinates
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    EYES.forEach(function (e, i) {
      ctx.save();
      ctx.beginPath();
      e.open.forEach(function (p, j) { if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(parts['iris' + i], e.sprite[0] + gaze[i][0], e.sprite[1] + gaze[i][1]);
      // the upper lid's shadow falls over the eye, iris included
      var grad = ctx.createLinearGradient(0, e.box[1], 0, e.box[3]);
      grad.addColorStop(0, 'rgba(60, 26, 14, 0.45)');
      grad.addColorStop(0.45, 'rgba(60, 26, 14, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(e.box[0] - 1, e.box[1] - 1, e.box[2] - e.box[0] + 2, e.box[3] - e.box[1] + 2);
      ctx.restore();
    });
    var b = blinkStep(now);
    if (b) EYES.forEach(function (e, i) { ctx.drawImage(parts[(b === 1 ? 'half' : 'shut') + i], BLINK_AT[i][0], BLINK_AT[i][1]); });
  }

  var looping = false;
  function loop(now) {
    if (!shown) { looping = false; return; }
    requestAnimationFrame(loop);
    if (parts && parts.ready) draw(now);
  }
  function startLoop() { if (!looping) { looping = true; requestAnimationFrame(loop); } }

  /* ---------- Zooming between the desk and the page ---------- */
  // The stage transform (origin top-left) that puts the copy of the site exactly
  // over the real page: its top-left corner at the window's, at its own size.
  function zoomed() {
    stage.style.transition = 'none';
    stage.style.transform = '';
    sizeFrame();
    var st = stage.getBoundingClientRect(), vr = view.getBoundingClientRect();
    var s = frameW / vr.width;
    var tx = -st.left - s * (vr.left - st.left);
    var ty = -st.top - s * (vr.top - st.top);
    return 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
  }
  // Open the screen's window out to the whole copy (on), or back to the screen.
  var VIEW_EASE = 'clip-path 1s cubic-bezier(0.65, 0, 0.25, 1)';
  function inside(on, animate) {
    view.style.transition = animate ? VIEW_EASE : 'none';
    desk.classList.toggle('inside', on);
  }

  function hide(fast) {
    if (!shown || busy) return;
    busy = true;
    desk.classList.add('opening');
    function done() {
      shown = false; busy = false;
      root.classList.remove('desk-on');
      setInert(false);
      desk.classList.remove('fade', 'opening');
      stage.style.transition = 'none';
      stage.style.transform = '';
      inside(false, false);
    }
    if (reduce || fast) { desk.classList.add('fade'); setTimeout(done, 380); return; }
    var t = zoomed();
    void stage.offsetWidth;
    stage.style.transition = EASE;
    stage.style.transform = t;
    inside(true, true);
    setTimeout(function () { desk.classList.add('fade'); }, 880);
    setTimeout(done, 1260);
  }

  function show() {
    if (shown || busy) return;
    loadFrame(); loadParts();
    shown = true;
    root.classList.add('desk-on');
    sizeFrame();
    // the copy in the laptop moves to where the page is, so the zoom out
    // starts from exactly what was on screen
    syncTheme(scrollY);
    setInert(true);
    startLoop();
    if (reduce || !frameReady) { // just fade in
      desk.classList.add('instant', 'fade');
      void desk.offsetWidth;
      desk.classList.remove('instant', 'fade');
      return;
    }
    // Start zoomed into the screen (so it matches the page), fade in, then pull back.
    busy = true;
    desk.classList.add('instant', 'fade', 'opening', 'zooming');
    stage.style.transform = zoomed();
    inside(true, false);
    void desk.offsetWidth;
    desk.classList.remove('instant', 'fade');
    setTimeout(function () {
      desk.classList.remove('opening');
      stage.style.transition = EASE;
      stage.style.transform = '';
      inside(false, true);
      setTimeout(function () { busy = false; desk.classList.remove('zooming'); }, 1000);
    }, 280);
  }

  laptop.addEventListener('click', function () { hide(false); });
  addEventListener('keydown', function (e) {
    if (!shown) return;
    if (e.key === 'Escape') hide(true);
    // Enter opens it from anywhere; on the laptop its own click handles it.
    else if (e.key === 'Enter' && !(e.target && e.target.closest && e.target.closest('button, a'))) hide(false);
  });

  // The logo takes you back to the desk.
  var logo = document.querySelector('.nav .logo');
  if (logo) logo.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    show();
  });

  if (shown) {
    setInert(true);
    loadFrame(); loadParts(); sizeFrame(); startLoop();
  }
})();
