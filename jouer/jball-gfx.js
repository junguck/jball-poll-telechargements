// Jball-poll (version web) : primitives de dessin appelées par la couche android.graphics compilée par TeaVM.
(function () {
  'use strict';
  var CAPS = ['butt', 'round', 'square'], JOINS = ['miter', 'round', 'bevel'], ALIGN = ['left', 'center', 'right'];
  var measureCtx = null, widthCache = new Map();

  function css(c, mul) {
    var a = ((c >>> 24) & 255) / 255 * (mul === undefined ? 1 : mul);
    return 'rgba(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ',' + a.toFixed(4) + ')';
  }
  function arr(a) { return a == null ? null : (a.data !== undefined ? a.data : a); }

  function stops(g, colors, st) {
    colors = arr(colors); st = arr(st);
    var n = colors.length;
    for (var i = 0; i < n; i++) {
      var o = st ? st[i] : (n === 1 ? 0 : i / (n - 1));
      g.addColorStop(Math.max(0, Math.min(1, o)), css(colors[i]));
    }
    return g;
  }

  var JG = {
    offscreen: function (w, h) {
      var c = document.createElement('canvas');
      c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
      return c;
    },
    paint: function (x, color, lw, cap, join, dash, phase, grad, alpha) {
      var s = grad ? grad : css(color);
      x.fillStyle = s; x.strokeStyle = s;
      // avec un dégradé, Android garde l'opacité de la couleur du pinceau
      x.globalAlpha = grad ? ((color >>> 24) & 255) / 255 * alpha : alpha;
      x.lineWidth = lw; x.lineCap = CAPS[cap]; x.lineJoin = JOINS[join];
      var d = arr(dash);
      x.setLineDash(d ? Array.prototype.slice.call(d) : []);
      x.lineDashOffset = d ? -phase : 0;
    },
    lin: function (x, x0, y0, x1, y1, colors, st) {
      if (x0 === x1 && y0 === y1) x1 += 0.001;
      return stops(x.createLinearGradient(x0, y0, x1, y1), colors, st);
    },
    rad: function (x, cx, cy, r, colors, st) {
      return stops(x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(0.001, r)), colors, st);
    },
    draw: function (x, p, style, evenodd) {
      if (style !== 1) x.fill(p, evenodd ? 'evenodd' : 'nonzero');
      if (style !== 0) x.stroke(p);
    },
    rect: function (x, l, t, w, h, style) {
      if (style !== 1) x.fillRect(l, t, w, h);
      if (style !== 0) x.strokeRect(l, t, w, h);
    },
    text: function (x, s, px, py, font, align, style) {
      x.font = font; x.textAlign = ALIGN[align]; x.textBaseline = 'alphabetic';
      if (style !== 1) x.fillText(s, px, py);
      if (style !== 0) x.strokeText(s, px, py);
    },
    measure: function (s, font) {
      var k = font + '\u0001' + s, w = widthCache.get(k);
      if (w !== undefined) return w;
      if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
      measureCtx.font = font;
      w = measureCtx.measureText(s).width;
      if (widthCache.size > 4000) widthCache.clear();
      widthCache.set(k, w);
      return w;
    },
    image: function (x, img, dx, dy, dw, dh, alpha, smooth) {
      var a = x.globalAlpha;
      x.globalAlpha = alpha; x.imageSmoothingEnabled = smooth; x.imageSmoothingQuality = 'high';
      x.drawImage(img, dx, dy, dw, dh);
      x.globalAlpha = a;
    },
    pixels: function (x, px, w, h) {
      px = arr(px);
      var img = x.createImageData(w, h), d = img.data, n = w * h;
      for (var i = 0, j = 0; i < n; i++, j += 4) {
        var p = px[i];
        d[j] = (p >> 16) & 255; d[j + 1] = (p >> 8) & 255; d[j + 2] = p & 255; d[j + 3] = (p >>> 24) & 255;
      }
      x.putImageData(img, 0, 0);
    },
    erase: function (x, w, h, color) {
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
      if ((color >>> 24) !== 0) { x.fillStyle = css(color); x.fillRect(0, 0, w, h); }
      x.restore();
    },
    rrect: function (p, l, t, r, b, rx, ry) {
      var w = r - l, h = b - t;
      rx = Math.max(0, Math.min(rx, w / 2)); ry = Math.max(0, Math.min(ry, h / 2));
      if (rx === 0 || ry === 0) { p.rect(l, t, w, h); return; }
      p.moveTo(l + rx, t);
      p.lineTo(r - rx, t);
      p.ellipse(r - rx, t + ry, rx, ry, 0, -Math.PI / 2, 0);
      p.lineTo(r, b - ry);
      p.ellipse(r - rx, b - ry, rx, ry, 0, 0, Math.PI / 2);
      p.lineTo(l + rx, b);
      p.ellipse(l + rx, b - ry, rx, ry, 0, Math.PI / 2, Math.PI);
      p.lineTo(l, t + ry);
      p.ellipse(l + rx, t + ry, rx, ry, 0, Math.PI, Math.PI * 1.5);
      p.closePath();
    }
  };
  window.JG = JG;
})();
