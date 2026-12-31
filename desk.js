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
    view.classList.toggle('band', extra > 0.5);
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
    texFor(f, set);
  }
  // WebGL can't use a picture the page read from disk (opened as a file, not
  // from a server), only one from a data: URL. So from disk the figure comes
  // as one, from a small script beside it (made from figure.webp: remake it
  // when that changes). Visitors on the site never load it.
  function texFor(f, set) {
    if (location.protocol !== 'file:') { set.figure.addEventListener('load', function () { set.tex = set.figure; }); return; }
    var sc = document.createElement('script');
    sc.src = f.dir + 'figure-data.js';
    sc.onload = function () {
      var d = window.MEMOJI_FIGURE && window.MEMOJI_FIGURE[f.name];
      if (!d) return;
      var im = new Image();
      im.onload = function () { set.tex = im; };
      im.src = d;
    };
    document.head.appendChild(sc);
  }
  function onFigChange() { // a tablet turned, or a window resized past the line
    fig = phoneMq.matches ? FIGS.phone : FIGS.laptop;
    parts = null;
    me.classList.remove('gl'); // the picture shows until the new figure draws
    if (shown) loadParts();
  }
  if (phoneMq.addEventListener) phoneMq.addEventListener('change', onFigChange); else if (phoneMq.addListener) phoneMq.addListener(onFigChange);

  /* ---------- Where he looks ----------
     At the cursor; when it comes near his face, the other way. On a phone
     he looks at the last tap; with no pointer yet, straight ahead. */
  var px = 0, py = 0, hasPointer = false, lastMove = 0;
  function pointer(e) { px = e.clientX; py = e.clientY; hasPointer = true; lastMove = performance.now(); glance = null; nextGlance = 0; }
  // Left alone for a bit, he glances elsewhere now and then (sometimes with a blink), then back.
  var glance = null, nextGlance = 0;
  function idleGlance(now, fx, fy, r) {
    if (now - lastMove < 2500) return;
    if (!nextGlance) nextGlance = now + 1200 + Math.random() * 2500;
    if (now < nextGlance) return;
    if (glance) { glance = null; nextGlance = now + 2200 + Math.random() * 4500; return; }
    var a = Math.random() * Math.PI * 2;
    glance = [fx + Math.cos(a) * r.width * (1 + Math.random() * 2), fy + Math.sin(a) * r.height * (0.15 + Math.random() * 0.35)];
    nextGlance = now + 600 + Math.random() * 1400;
    if (blinkStart < 0 && Math.random() < 0.35) blinkStart = now; // a blink often goes with a glance
  }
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
    idleGlance(now, fx, fy, r);
    if (glance) { tx = glance[0]; ty = glance[1]; }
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

  /* ---------- Arms and legs ----------
     The figure is one still, so it moves by bending it: drawn with WebGL as
     a fine mesh whose points shift a pixel or two. His feet stay planted while
     his weight shifts (the CSS sway moves the whole figure; the legs take it
     back by the ankles), his knees give a little, his elbows ease out as he
     breathes, and on the phone figure his free arm swings from the shoulder.
     The hands, and the laptop or phone in them, never move: the live site is
     laid over that screen. In figure px (384x1192). */
  var LIMBS = {
    laptop: {
      waist: 612, hips: 670, ankles: 1075, knee: 885, legsSplit: 190,
      rigid: [[62, 372, 322, 552], [36, 530, 348, 612]], // the laptop; the hands and cuffs
      elbows: [[16, 495, 58, -1], [369, 500, 58, 1]] // x, y, reach, outward
    },
    phone: {
      waist: 628, hips: 660, ankles: 1055, knee: 880, legsSplit: 186,
      rigid: [[84, 322, 310, 628]], // the phone and the hand on it
      elbows: [[42, 495, 56, -1]],
      swing: { pivot: [316, 330], x0: 283, x1: 296, y0: 400, y1: 640 } // the arm hanging free
    }
  };
  var GRID = 8, gl = null, glBody = null, glFig = null;
  function ss(a, b, v) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
  function meshFor(f) { // the mesh and, per point, how much each movement moves it
    var L = LIMBS[f.name], cols = FIG_W / GRID + 1, rows = Math.ceil(FIG_H / GRID) + 1, n = cols * rows;
    var m = { n: n, base: new Float32Array(n * 2), pos: new Float32Array(n * 2), uv: new Float32Array(n * 2),
      F: new Float32Array(n), H: new Float32Array(n), KL: new Float32Array(n), KR: new Float32Array(n), E: L.elbows.map(function () { return new Float32Array(n); }), AX: new Float32Array(n), AY: new Float32Array(n) };
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var i = r * cols + c, x = Math.min(c * GRID, FIG_W), y = Math.min(r * GRID, FIG_H);
      m.base[2 * i] = x; m.base[2 * i + 1] = y; m.uv[2 * i] = x / FIG_W; m.uv[2 * i + 1] = y / FIG_H;
      var still = 1; // 0 on what must not move, easing to 1 within 14px of it
      L.rigid.forEach(function (q) { var dx = Math.max(q[0] - x, 0, x - q[2]), dy = Math.max(q[1] - y, 0, y - q[3]); still = Math.min(still, ss(0, 14, Math.sqrt(dx * dx + dy * dy))); });
      m.F[i] = ss(L.hips, L.ankles, y);
      m.H[i] = ss(L.waist, L.waist + 80, y) * (1 - ss(L.waist + 80, L.ankles, y)); // the hips, carrying the legs down to the planted feet
      var knee = Math.exp(-Math.pow((y - L.knee) / 120, 2)), right = ss(L.legsSplit - 8, L.legsSplit + 8, x);
      m.KL[i] = knee * (1 - right); m.KR[i] = knee * right;
      L.elbows.forEach(function (e, j) { m.E[j][i] = (1 - ss(0, e[2], Math.hypot(x - e[0], y - e[1]))) * still; });
      if (L.swing) {
        var S = L.swing, w = ss(S.x0, S.x1, x) * ss(S.y0, S.y1, y) * still;
        m.AX[i] = (y - S.pivot[1]) * w; m.AY[i] = -(x - S.pivot[0]) * w;
      }
    }
    var idx = [];
    for (r = 0; r < rows - 1; r++) for (c = 0; c < cols - 1; c++) { var a = r * cols + c; idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols); }
    m.idx = new Uint16Array(idx);
    return m;
  }
  function glInit() {
    if (gl || gl === false) return !!gl;
    glBody = document.createElement('canvas');
    glBody.className = 'body'; glBody.setAttribute('aria-hidden', 'true');
    gl = glBody.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }) || false;
    if (!gl) { glBody = null; return false; }
    function sh(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;attribute vec2 u;varying vec2 v;void main(){v=u;gl_Position=vec4(p.x/' + FIG_W + '.0*2.0-1.0,1.0-p.y/' + FIG_H + '.0*2.0,0.0,1.0);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}'));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = false; glBody = null; return false; }
    gl.useProgram(pr);
    gl.posBuf = gl.createBuffer(); gl.uvBuf = gl.createBuffer(); gl.idxBuf = gl.createBuffer();
    gl.aP = gl.getAttribLocation(pr, 'p'); gl.aU = gl.getAttribLocation(pr, 'u');
    gl.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gl.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    glBody.addEventListener('webglcontextlost', function (e) { e.preventDefault(); glOff(); });
    me.insertBefore(glBody, canvas); // under the eyes
    return true;
  }
  function glOff() { me.classList.remove('gl'); if (glBody) glBody.remove(); gl = false; glBody = null; }
  function useFig(f) { // the figure's picture and mesh, on the GPU
    if (!f.mesh) f.mesh = meshFor(f);
    var m = f.mesh;
    gl.bindTexture(gl.TEXTURE_2D, gl.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, parts.tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.uvBuf); gl.bufferData(gl.ARRAY_BUFFER, m.uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.aU); gl.vertexAttribPointer(gl.aU, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.posBuf); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(gl.aP); gl.vertexAttribPointer(gl.aP, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    glFig = f;
  }
  var amp = 1, ampAt = 0, restDrawn = false;
  function drawBody(now) {
    if (!glInit()) return;
    // Zooming: he stands still (the zoom is smoother with nothing redrawn), and
    // after it the movement eases back in instead of jumping.
    var still = desk.classList.contains('opening') || desk.classList.contains('zooming');
    if (still) { if (restDrawn && glFig === fig) return; amp = 0; ampAt = now; }
    else amp = Math.min(1, (now - ampAt) / 1500);
    restDrawn = still;
    if (glFig !== fig) useFig(fig);
    var cw = Math.round(me.clientWidth * Math.min(devicePixelRatio || 1, 2)), ch = Math.round(cw * FIG_H / FIG_W);
    if (glBody.width !== cw || glBody.height !== ch) { glBody.width = cw; glBody.height = ch; gl.viewport(0, 0, cw, ch); }
    var m = fig.mesh, t = now / 1000, P = Math.PI * 2, k = me.clientWidth / FIG_W || 1, a = amp * amp * (3 - 2 * amp);
    // where the CSS has his body now: the sway (feet take it back) and the breath
    var cs = getComputedStyle(me), tr = (cs.translate || '').split(/\s+/).map(parseFloat), sc = (cs.scale || '').split(/\s+/).map(parseFloat);
    var swx = (tr[0] || 0) / k, swy = (tr[1] || 0) / k;
    var breath = sc.length > 1 && isFinite(sc[1]) ? Math.min(1, Math.max(0, (sc[1] - 1) / 0.0065)) : 0;
    if (still) swx = swy = breath = 0;
    // his weight goes from foot to foot: the hips shift, the knee on the other side gives
    var hip = a * 5 * Math.sin(P * t / 9);
    var kl = a * (2.4 * Math.sin(P * t / 9 + 0.9) + 0.6 * Math.sin(P * t / 3.7)), kr = a * (1.8 * Math.sin(P * t / 9 + 0.9) + 0.6 * Math.sin(P * t / 4.3 + 1));
    var el = LIMBS[fig.name].elbows.map(function (e, j) { var o = breath * 2.6 + a * 1.3 * Math.sin(P * t / 7.7 + j * 1.9); return [e[3] * o, -breath * 1.4]; });
    var th = a * (0.011 * Math.sin(P * t / 5.4) + 0.003 * Math.sin(P * t / 2.3)); // the free arm, a slow uneven swing
    var b = m.base, p = m.pos, E = m.E;
    for (var i = 0; i < m.n; i++) {
      var dx = -swx * m.F[i] + hip * m.H[i] + kl * m.KL[i] + kr * m.KR[i] + th * m.AX[i], dy = -swy * m.F[i] + th * m.AY[i];
      for (var j = 0; j < E.length; j++) { dx += el[j][0] * E[j][i]; dy += el[j][1] * E[j][i]; }
      p[2 * i] = b[2 * i] + dx; p[2 * i + 1] = b[2 * i + 1] + dy;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, p);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0);
    if (!me.classList.contains('gl')) me.classList.add('gl'); // drawn: it takes over from the picture
  }

  var looping = false;
  function loop(now) {
    if (!shown) { looping = false; return; }
    requestAnimationFrame(loop);
    if (parts && parts.ready) {
      // the arms and legs are extra: if they can't be drawn, the picture stays, and the eyes go on
      if (gl !== false && parts.tex) { try { drawBody(now); } catch (e) { glOff(); } }
      draw(now);
    }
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

  // He stops breathing to zoom. So nothing jumps, the pose he was in moves
  // onto the stage (the same picture), and the zoom starts from it: one
  // transform, from his pose to the zoomed screen, as cheap as a plain zoom.
  // The zoom itself is measured with him standing still, where he ends up.
  function settle(sc, tr) {
    var t = zoomed(); // .opening is on, so the breathing has stopped
    var s2 = (sc && sc !== 'none' ? sc : '1').split(/\s+/).map(parseFloat);
    var t2 = (tr && tr !== 'none' ? tr : '0').split(/\s+/).map(parseFloat);
    var sx = s2[0] || 1, sy = s2[1] || sx, dx = t2[0] || 0, dy = t2[1] || 0;
    if (sx === 1 && sy === 1 && !dx && !dy) return t;
    var ox = stage.offsetWidth * 0.5, oy = stage.offsetHeight * 0.99; // .fig's transform-origin
    // translate, then scale about the origin: as the individual properties compose
    stage.style.transform = 'matrix(' + sx + ',0,0,' + sy + ',' + (dx + ox * (1 - sx)) + ',' + (dy + oy * (1 - sy)) + ')';
    return t;
  }

  function hide(fast, fromHistory) {
    if (!shown || busy) return;
    busy = true;
    // going in is a step in the history, so Back comes out to the desk again
    if (!fromHistory) try { history.pushState({ portfolio: 1 }, ''); } catch (e) {}
    var cs = getComputedStyle(me), sc = cs.scale, tr = cs.translate; // his pose, before the breathing stops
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
    var t = settle(sc, tr);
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
    if (!shown) { // inside the portfolio, Escape goes back out to the desk
      if (e.key === 'Escape' && !e.defaultPrevented && !e.repeat &&
          !(e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) backToDesk();
      return;
    }
    // Enter or Space opens it from anywhere; on the laptop its own click handles it.
    // (Escape does nothing here: it only ever takes you back to the desk.)
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') && !e.repeat &&
             !(e.target && e.target.closest && e.target.closest('button, a, input, textarea, select'))) {
      e.preventDefault(); // no page scroll under the desk
      hide(false);
    }
  });

  function backToDesk() {
    if (shown || busy) return;
    // Straight back from going in: the same as the Back button (popstate shows the desk).
    if (history.state && history.state.portfolio) { history.back(); return; }
    // Else (after following links to sections) the desk is a new step.
    try { history.pushState({ desk: 1 }, '', location.pathname + location.search); } catch (e) {}
    show();
  }

  /* ---------- Back and Forward ----------
     The desk's history entry is marked { desk }, going in pushes { portfolio }.
     Back to a desk entry shows the desk; leaving one (Forward, or Back past
     one the logo added) goes in. Links to sections (#work) are entries of
     their own with no state, and stay plain scrolling. */
  if (shown) try { history.replaceState({ desk: 1 }, ''); } catch (e) {}
  // The browser would put each entry back at its own scroll, and the desk's is
  // the top: Back would scroll the page away under it, and the way in would
  // then start at the top. So scrolling is ours: the page stays where it is
  // between the desk and the page, and each page entry keeps its own spot
  // (in its state) for Back and Forward between sections.
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  // Reloaded inside the page: back to the spot it was at (again once
  // everything has loaded, in case the page grew under it).
  var startY = !shown && history.state && typeof history.state.y === 'number' ? history.state.y : null;
  if (startY !== null) {
    var toStart = function () { if (Math.abs(scrollY - startY) > 2) window.scrollTo({ top: startY, left: 0, behavior: 'instant' }); };
    toStart();
    if (document.readyState !== 'complete') addEventListener('load', function () { if (Math.abs(scrollY - startY) < 400 || !scrollY) toStart(); });
  }
  var saveTimer = 0;
  function saveScroll() {
    clearTimeout(saveTimer);
    if (shown) return; // the page under the desk doesn't move
    var st = history.state || {};
    if (st.desk || st.y === Math.round(scrollY)) return;
    var n = {}; for (var k in st) n[k] = st[k];
    n.y = Math.round(scrollY);
    try { history.replaceState(n, ''); } catch (e) {}
  }
  addEventListener('scroll', function () { clearTimeout(saveTimer); saveTimer = setTimeout(saveScroll, 120); }, { passive: true });
  addEventListener('pagehide', saveScroll);
  addEventListener('click', function (e) { // the spot a link to a section leaves from
    var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
    if (a && !shown) saveScroll();
  }, true);
  addEventListener('popstate', function (e) {
    var desk = !!(e.state && e.state.desk);
    if (desk) {
      if (!shown && !busy) show();
      return;
    }
    var y = e.state && typeof e.state.y === 'number' ? e.state.y : null;
    if (shown) {
      if (busy) return;
      if (y !== null && Math.abs(y - scrollY) > 2) { // (normally it's already there)
        window.scrollTo({ top: y, left: 0, behavior: 'instant' });
        syncTheme(y);
      }
      hide(false, true);
    } else if (y !== null) window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    else if (location.hash) { // a section entry not yet scrolled in: to the section
      var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t) t.scrollIntoView({ behavior: 'instant' });
    }
  });

  // The logo takes you back to the desk.
  var logo = document.querySelector('.nav .logo');
  if (logo) logo.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    backToDesk();
  });

  /* ---------- Zooming out of the page takes you back to the desk ----------
     A pinch out on a trackpad arrives as a wheel event with ctrlKey held
     (Safari on a Mac sends gesture events instead); on a touch screen it's
     two fingers coming together. Small amounts add up over one gesture. */
  var pinchOut = 0, pinchTimer = 0, zoomedAt = 0, landedAt = 0;
  // how far zooming out has gone without the zoom changing (it changes the
  // window's size in page pixels, so a resize clears it)
  var stuckPx = 0;
  addEventListener('resize', function () { stuckPx = 0; });
  function pinched(amount) {
    pinchOut = Math.max(0, pinchOut + amount);
    clearTimeout(pinchTimer);
    pinchTimer = setTimeout(function () { pinchOut = 0; }, 250);
    if (pinchOut > 1) { pinchOut = 0; landedAt = performance.now(); backToDesk(); }
  }
  // The browser's own zoom: devicePixelRatio over its value at 100%. 100% is
  // when the window is as wide outside as in (give or take its frame).
  var pinchIn = 0, pinchInTimer = 0;
  function overLaptop(x, y) {
    var el = document.elementFromPoint(x, y);
    return !!(el && el.closest && el.closest('#laptop'));
  }
  var baseDpr = 0;
  function browserZoom() {
    var r = outerWidth && innerWidth ? outerWidth / innerWidth : 1;
    if (r > 0.97 && r < 1.04) baseDpr = devicePixelRatio;
    return baseDpr ? devicePixelRatio / baseDpr : r;
  }
  browserZoom();
  addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    var now = performance.now();
    // the rest of the pinch that brought the desk back doesn't zoom the desk
    if (busy || (shown && now - landedAt < 700)) { e.preventDefault(); return; }
    if (shown) {
      // On the desk, zooming in over the laptop opens it; anywhere else it's the browser's zoom.
      if (e.deltaY < 0 && overLaptop(e.clientX, e.clientY)) {
        e.preventDefault();
        var inPx = -e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
        pinchIn += inPx / 60;
        clearTimeout(pinchInTimer);
        pinchInTimer = setTimeout(function () { pinchIn = 0; }, 250);
        if (pinchIn > 1) { pinchIn = 0; hide(false); }
      }
      return;
    }
    if (e.deltaY <= 0) { pinchOut = 0; stuckPx = 0; return; } // zooming in is the browser's
    // The browser zooms out as usual, as far as it goes. Only from there does
    // zooming out again go back to the desk, and only after a pause, so one
    // long zoom out stops there rather than running on through.
    //  - A trackpad pinch (small steps) magnifies the page, and can't make it
    //    smaller than it is: it goes as far as when it's not magnified.
    //  - Ctrl + the mouse wheel (big steps) is the browser's zoom, down to its
    //    smallest: 25% in Chrome and Edge, 30% in Firefox, or wherever zooming
    //    out stops changing anything.
    var px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    var vv = window.visualViewport;
    var pinch = e.deltaMode === 0 && (Math.abs(e.deltaY) < 50 || e.deltaY % 1 !== 0);
    if (vv && vv.scale > 1.01) { zoomedAt = now; pinchOut = 0; return; } // magnified: the browser's
    if (!pinch && browserZoom() > 0.31 && stuckPx < 600) { stuckPx += px; zoomedAt = now; pinchOut = 0; return; }
    e.preventDefault();
    if (now - zoomedAt < 400) { zoomedAt = now; return; }
    pinched(px / 60); // about 60px of pinch out
  }, { passive: false });
  // Safari on a Mac: only take over the pinch where it means something (over
  // the laptop on the desk; the page at 100%), else it's Safari's own zoom.
  var gScale = 1, gOurs = false;
  addEventListener('gesturestart', function (e) {
    gScale = 1;
    gOurs = !busy && (shown ? overLaptop(e.clientX, e.clientY) : browserZoom() <= 1.04); // (Safari's pinch can't zoom out past 100%)
    if (busy) e.preventDefault();
  });
  addEventListener('gesturechange', function (e) {
    if (busy) { e.preventDefault(); return; }
    // ours only in our direction: in, on the laptop; out, from the page at 100%
    if (!gOurs || (shown ? e.scale < 1 : e.scale > 1)) return;
    e.preventDefault();
    if (shown) { if (e.scale > 1.25 && gScale <= 1.25) hide(false); }
    else if (e.scale < 0.8 && gScale >= 0.8) backToDesk();
    gScale = e.scale;
  });
  var touchGap = 0;
  function gap(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
  var spreadGap = 0;
  addEventListener('touchstart', function (e) {
    spreadGap = 0;
    if (shown && !busy && e.touches.length === 2) {
      var t = e.touches, mx = (t[0].clientX + t[1].clientX) / 2, my = (t[0].clientY + t[1].clientY) / 2;
      if (overLaptop(mx, my)) spreadGap = gap(t);
    }
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    // spreading two fingers on the laptop (or phone) on the desk opens it
    if (!spreadGap || e.touches.length !== 2) return;
    if (gap(e.touches) > spreadGap * 1.35) { spreadGap = 0; hide(false); }
  }, { passive: true });
  addEventListener('touchstart', function (e) {
    // only from the page at its normal size: pinching back out of a zoom-in is just that
    var vv = window.visualViewport;
    touchGap = e.touches.length === 2 && !shown && !busy && (!vv || vv.scale < 1.02) ? gap(e.touches) : 0;
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (!touchGap || e.touches.length !== 2) return;
    if (gap(e.touches) < touchGap * 0.7) { touchGap = 0; backToDesk(); }
  }, { passive: true });
  addEventListener('touchend', function (e) { if (e.touches.length < 2) touchGap = 0; }, { passive: true });

  if (shown) {
    setInert(true);
    loadFrame(); loadParts(); sizeFrame(); startLoop();
  }
})();
