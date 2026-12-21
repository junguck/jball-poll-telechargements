// Jball-poll, version web : la page autour du jeu compilé (canevas, toucher, dialogues, sons, stockage, réseau).
(function () {
  'use strict';
  var canvas, ctx, frameCb, touchCb, sizeCb;
  var view = { portrait: false, s: 1, dpr: 1, vw: 0, vh: 0 };
  var last = 0, pointer = null, audio = null, sounds = [], backCb = null, dialogs = 0;
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var APP = /JballPollApp/.test(navigator.userAgent); // application iOS (WebView)

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function insets() {
    var cs = getComputedStyle(document.getElementById('safe'));
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0,
             b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }

  // Le jeu est en paysage : en portrait, il est tourné d'un quart de tour (pas de verrouillage d'orientation sur iPhone).
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var portrait = vh > vw * 1.05;
    var lw = portrait ? vh : vw, lh = portrait ? vw : vh;
    var s = Math.min(lw / 1280, lh / 720);
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    view = { portrait: portrait, s: s, dpr: dpr, vw: vw, vh: vh };
    canvas.style.width = vw + 'px';
    canvas.style.height = vh + 'px';
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    var i = insets();
    var il = portrait ? i.t : i.l, ir = portrait ? i.b : i.r;
    if (sizeCb) sizeCb(lw / s, lh / s, il / s, ir / s);
  }

  function toLogical(cx, cy) {
    var v = view;
    return v.portrait ? [cy / v.s, (v.vw - cx) / v.s] : [cx / v.s, cy / v.s];
  }

  function loop(t) {
    requestAnimationFrame(loop);
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    var v = view, k = v.dpr * v.s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05090f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (v.portrait) ctx.setTransform(0, k, -k, 0, v.vw * v.dpr, 0);
    else ctx.setTransform(k, 0, 0, k, 0, 0);
    try { frameCb(dt); } catch (e) { console.error(e); }
  }

  function unlockAudio() {
    try {
      if (!audio) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = new AC();
        sounds.forEach(function (s, i) { if (s && !s.buf) build(i); });
      }
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { /* pas de son */ }
  }

  function build(i) {
    var s = sounds[i];
    if (!audio || !s) return;
    var b = audio.createBuffer(1, s.data.length, s.rate);
    b.getChannelData(0).set(s.data);
    s.buf = b;
  }

  function touch(kind, e) {
    var p = toLogical(e.clientX, e.clientY);
    try { touchCb(kind, p[0], p[1]); } catch (err) { console.error(err); }
  }

  var toastTimer = 0;

  var JB = {
    defis: '[]',

    boot: function (version) {
      JB.version = version;
      if ('serviceWorker' in navigator && location.protocol === 'https:') {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      }
      var msg = document.getElementById('splash-msg');
      var script = document.createElement('script');
      script.src = 'jball-poll.js?v=' + version;
      script.onerror = function () { msg.textContent = 'Impossible de charger le jeu. Vérifiez la connexion puis rechargez la page.'; };
      script.onload = function () {
        fetch('defis.json?v=' + version).then(function (r) { return r.ok ? r.text() : '[]'; })
          .catch(function () { return '[]'; })
          .then(function (txt) {
            JB.defis = txt;
            try {
              main([]);
              var sp = document.getElementById('splash');
              sp.classList.add('done');
              setTimeout(function () { sp.remove(); }, 400);
              JB.installHint();
            } catch (e) {
              console.error(e);
              msg.textContent = 'Le jeu n’a pas pu démarrer sur ce navigateur.';
            }
          });
      };
      document.body.appendChild(script);
    },

    start: function (frame, touchFn, size) {
      canvas = document.getElementById('game');
      ctx = canvas.getContext('2d', { alpha: false });
      frameCb = frame; touchCb = touchFn; sizeCb = size;
      layout();
      window.addEventListener('resize', layout);
      window.addEventListener('orientationchange', function () { setTimeout(layout, 120); });
      canvas.addEventListener('pointerdown', function (e) {
        unlockAudio();
        if (pointer !== null) return;
        pointer = e.pointerId;
        try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
        e.preventDefault();
        touch(0, e);
      });
      canvas.addEventListener('pointermove', function (e) {
        if (e.pointerId !== pointer) return;
        e.preventDefault();
        touch(1, e);
      });
      canvas.addEventListener('pointerup', function (e) {
        if (e.pointerId !== pointer) return;
        pointer = null;
        touch(2, e);
      });
      canvas.addEventListener('pointercancel', function (e) {
        if (e.pointerId !== pointer) return;
        pointer = null;
        touch(3, e);
      });
      document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
      document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      requestAnimationFrame(loop);
    },

    ctx: function () { return ctx; },

    // bouton « retour » du navigateur ou d'Android, touche Échap
    onBack: function (f) {
      backCb = f;
      history.replaceState({ jb: 0 }, '');
      history.pushState({ jb: 1 }, '');
      window.addEventListener('popstate', function () {
        if (dialogs > 0) { closeTopDialog(); history.pushState({ jb: 1 }, ''); return; }
        try { f(); } catch (e) { console.error(e); }
        history.pushState({ jb: 1 }, '');
      });
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && dialogs === 0) { e.preventDefault(); f(); }
      });
    },

    onVisibility: function (hide, show) {
      document.addEventListener('visibilitychange', function () {
        try { if (document.hidden) hide(); else { last = 0; show(); } } catch (e) { console.error(e); }
      });
      window.addEventListener('pagehide', function () { try { hide(); } catch (e) { } });
    },

    toast: function (s) {
      var t = document.getElementById('jb-toast');
      if (!t) { t = el('div'); t.id = 'jb-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = s;
      t.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.classList.remove('on'); }, 3500);
    },

    open: function (url) {
      if (!/^https?:\/\//i.test(url)) return;
      var w = window.open(url, '_blank', 'noopener');
      if (!w && !APP) location.assign(url);
    },

    dialog: function (title, message, ok, cancel, onOk) {
      var d = openDialog(title, message);
      var row = el('div', 'jb-row');
      if (cancel) {
        var no = el('button', 'no', cancel);
        no.type = 'button';
        no.onclick = function () { d.close(); };
        row.appendChild(no);
      }
      var yes = el('button', 'ok', ok);
      yes.type = 'button';
      yes.onclick = function () { d.close(); try { onOk(); } catch (e) { console.error(e); } };
      row.appendChild(yes);
      d.box.appendChild(row);
      yes.focus();
    },

    form: function (title, message, ok, check, fields, onOk) {
      var d = openDialog(title, message);
      var f = el('form');
      f.noValidate = true;
      var inputs = fields.split('\u0002').map(function (spec) {
        var p = spec.split('\u0001'), type = p[0], hint = p[1], value = p[2] || '';
        var i = el('input');
        i.type = type === 'number' ? 'text' : type;
        if (type === 'number') { i.inputMode = 'numeric'; i.pattern = '[0-9]*'; }
        if (type === 'tel') i.inputMode = 'tel';
        if (type === 'email') { i.autocomplete = 'username'; i.inputMode = 'email'; }
        if (type === 'password') i.autocomplete = 'current-password';
        i.autocapitalize = 'off';
        i.spellcheck = false;
        i.placeholder = hint;
        i.setAttribute('aria-label', hint);
        i.value = value;
        f.appendChild(i);
        return i;
      });
      var box = null;
      if (check) {
        var lab = el('label', 'check');
        box = el('input');
        box.type = 'checkbox';
        lab.appendChild(box);
        lab.appendChild(el('span', null, check));
        f.appendChild(lab);
      }
      var row = el('div', 'jb-row');
      var no = el('button', 'no', 'Annuler');
      no.type = 'button';
      no.onclick = function () { d.close(); };
      var yes = el('button', 'ok', ok);
      yes.type = 'submit';
      row.appendChild(no);
      row.appendChild(yes);
      f.appendChild(row);
      f.onsubmit = function (e) {
        e.preventDefault();
        if (box && !box.checked) { JB.toast('Cochez la case pour continuer.'); return; }
        var vals = inputs.map(function (i) { return i.value; }).join('\u0002');
        d.close();
        try { onOk(vals); } catch (err) { console.error(err); }
      };
      d.box.appendChild(f);
      setTimeout(function () { if (inputs[0]) inputs[0].focus(); }, 50);
    },

    sound: function (i, samples, rate) {
      var src = samples && samples.data !== undefined ? samples.data : samples;
      sounds[i] = { data: Float32Array.from(src), rate: rate, buf: null };
      if (audio) build(i);
    },

    play: function (i, v) {
      if (!audio || audio.state !== 'running') return;
      var s = sounds[i];
      if (!s) return;
      if (!s.buf) build(i);
      var n = audio.createBufferSource(), g = audio.createGain();
      n.buffer = s.buf;
      g.gain.value = v;
      n.connect(g);
      g.connect(audio.destination);
      n.start();
    },

    vibrate: function (ms) {
      try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
    },

    ws: function (url, open, msg, close) {
      var w;
      try { w = new WebSocket(url); } catch (e) { setTimeout(function () { close(1006); }, 0); return null; }
      w.onopen = function () { open(); };
      w.onmessage = function (e) { if (typeof e.data === 'string') msg(e.data); };
      w.onclose = function (e) { close(e.code || 1006); };
      return w;
    },

    http: function (method, url, headers, body, timeout, reply) {
      var x = new XMLHttpRequest(), done = false;
      function end(status, text) { if (done) return; done = true; reply(status, text); }
      try {
        x.open(method, url, true);
        x.timeout = timeout;
        headers.split('\n').forEach(function (h) {
          var k = h.indexOf(':');
          if (k > 0) x.setRequestHeader(h.slice(0, k).trim(), h.slice(k + 1).trim());
        });
        x.onload = function () { end(x.status, x.responseText || ''); };
        x.onerror = x.ontimeout = x.onabort = function () { end(0, ''); };
        x.send(body == null ? null : body);
      } catch (e) {
        setTimeout(function () { end(0, ''); }, 0);
      }
    },

    // iPhone dans Safari : rappeler comment installer le jeu sur l'écran d'accueil (une seule fois)
    installHint: function () {
      var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches
        || matchMedia('(display-mode: fullscreen)').matches;
      if (!IOS || APP || standalone) return;
      try { if (localStorage.getItem('jball.installHint')) return; localStorage.setItem('jball.installHint', '1'); } catch (e) { return; }
      var b = el('div');
      b.id = 'jb-install';
      b.appendChild(el('span', null, 'Plein écran : touchez Partager ↑ puis « Sur l’écran d’accueil ».'));
      var x = el('button', null, '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'Fermer');
      x.onclick = function () { b.remove(); };
      b.appendChild(x);
      document.body.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.remove(); }, 12000);
    }
  };

  var stack = [];
  function openDialog(title, message) {
    var veil = el('div', 'jb-veil');
    var box = el('div', 'jb-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.appendChild(el('h2', null, title));
    if (message) box.appendChild(el('p', null, message));
    veil.appendChild(box);
    document.body.appendChild(veil);
    dialogs++;
    var d = {
      box: box,
      close: function () {
        if (!veil.parentNode) return;
        veil.remove();
        dialogs--;
        stack.splice(stack.indexOf(d), 1);
      }
    };
    stack.push(d);
    veil.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); d.close(); } });
    return d;
  }
  function closeTopDialog() { if (stack.length) stack[stack.length - 1].close(); }

  window.JB = JB;
})();
