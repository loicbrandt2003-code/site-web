// Liquid glass tab bar (dark), vanilla port of a React component.
// A single glass "lens" sits under the active tab. Pressing a tab lifts the
// lens, it follows the finger/mouse while dragging (with a rubber band at the
// ends), then springs onto the nearest tab and navigates to its link.
// Hovering with a mouse glides the lens without lifting it.
// The icons under the lens are clipped out of the base layer and redrawn
// inside the lens in the accent colour, slightly magnified.

(function () {
  function rubberBand(val, min, max, over) {
    if (val < min) return min - over * (1 - Math.exp(-(min - val) / 42));
    if (val > max) return max + over * (1 - Math.exp(-(val - max) / 42));
    return val;
  }

  function init(root) {
    var bar = root.querySelector("[data-glass-bar]");
    var base = root.querySelector("[data-glass-base]");
    var lens = root.querySelector("[data-glass-lens]");
    var rest = root.querySelector("[data-glass-rest]");
    var shell = root.querySelector("[data-glass-shell]");
    var accent = root.querySelector("[data-glass-accent]");
    var tabs = Array.prototype.slice.call(base.querySelectorAll("[data-glass-tab]"));
    var mega = root.querySelector("[data-mega]");
    if (!bar || !lens || !tabs.length) return;

    var n = tabs.length;
    var activeIndex = Math.max(0, tabs.findIndex(function (t) { return t.hasAttribute("aria-current"); }));
    var homeIndex = activeIndex;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var PAD = 4;

    var p = {
      x: 0, vx: 0, targetX: 0,
      lift: 0, vLift: 0, targetLift: 0,
      dragging: false, W: 0, H: 56, slot: 0, ready: false,
    };
    var g = { downX: 0, downTime: 0, didDrag: false, startX: 0, id: null };
    var raf = null, last = null, settleTimer = null, suppressClick = false;

    function center(i) { return PAD + (i + 0.5) * p.slot; }
    function nearest(x) {
      var i = Math.round((x - PAD) / Math.max(1, p.slot) - 0.5);
      return Math.max(0, Math.min(n - 1, i));
    }

    function measure() {
      var r = bar.getBoundingClientRect();
      p.W = r.width;
      p.H = r.height || 56;
      p.slot = Math.max(0, p.W - PAD * 2) / n;
    }

    function apply(cx, vx, lift) {
      if (!p.slot) return;
      var W = p.W, H = p.H;
      var cl = Math.max(0, Math.min(1.18, lift));
      var vl = Math.max(0, Math.min(1, lift));
      var restW = p.slot, restH = H - 8;
      var liftW = p.slot + 18, liftH = H + 14;
      var velN = reduced ? 0 : Math.min(1, Math.abs(vx) / 1150);
      var sx = 1 + velN * 0.28 * vl, sy = 1 - velN * 0.14 * vl;
      var w = (restW + (liftW - restW) * cl) * sx;
      var h = Math.max(restH, (restH + (liftH - restH) * cl) * sy);
      var bx = cx - w / 2, by = H / 2 - h / 2;

      lens.style.opacity = "1";
      lens.style.width = w.toFixed(2) + "px";
      lens.style.height = h.toFixed(2) + "px";
      lens.style.transform = "translate3d(" + bx.toFixed(2) + "px," + by.toFixed(2) + "px,0)";
      rest.style.opacity = Math.max(0, 1 - vl * 1.9).toFixed(3);
      shell.style.opacity = Math.min(1, vl * 1.25).toFixed(3);

      var mag = reduced ? 1 : 1 + 0.14 * vl;
      accent.style.width = W.toFixed(2) + "px";
      accent.style.height = H.toFixed(2) + "px";
      accent.style.transform = "translate3d(" + (w / 2 - cx * mag).toFixed(2) + "px," +
        (h / 2 - (H / 2) * mag).toFixed(2) + "px,0) scale(" + mag.toFixed(4) + ")";

      var r = Math.max(0, Math.min(w, h) / 2 - 0.05);
      var x1 = bx + r, x2 = Math.max(x1, bx + w - r), y1 = by, y2 = by + h;
      base.style.clipPath = 'path(evenodd, "M -120 -120 H ' + (W + 120).toFixed(1) + " V " + (H + 120).toFixed(1) +
        " H -120 Z M " + x1.toFixed(2) + " " + y1.toFixed(2) + " H " + x2.toFixed(2) +
        " A " + r.toFixed(2) + " " + r.toFixed(2) + " 0 0 1 " + x2.toFixed(2) + " " + y2.toFixed(2) +
        " H " + x1.toFixed(2) + " A " + r.toFixed(2) + " " + r.toFixed(2) + " 0 0 1 " + x1.toFixed(2) + " " + y1.toFixed(2) + ' Z")';
    }

    function loop() {
      if (raf !== null) return;
      last = performance.now();
      var step = function (now) {
        var dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
        last = now;
        var ks = p.dragging ? 540 : 280, kd = p.dragging ? 31 : 20.5;
        p.vx += ((p.targetX - p.x) * ks - p.vx * kd) * dt;
        p.x += p.vx * dt;
        var up = p.targetLift > p.lift;
        p.vLift += ((p.targetLift - p.lift) * (up ? 420 : 280) - p.vLift * (up ? 23 : 22)) * dt;
        p.lift = Math.max(0, p.lift + p.vLift * dt);
        apply(p.x, p.vx, p.lift);

        if (!p.dragging && Math.abs(p.targetX - p.x) < 0.06 && Math.abs(p.vx) < 0.35 &&
            Math.abs(p.targetLift - p.lift) < 0.002 && Math.abs(p.vLift) < 0.015) {
          p.x = p.targetX; p.vx = 0; p.lift = p.targetLift; p.vLift = 0;
          apply(p.x, 0, p.lift);
          raf = null;
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    function sync() {
      measure();
      if (!p.slot) return;
      var cx = center(activeIndex);
      if (!p.ready) {
        p.x = p.targetX = cx;
        p.ready = true;
        apply(cx, 0, 0);
      } else if (!p.dragging) {
        p.targetX = cx;
        loop();
      }
    }

    function setMega(open) {
      if (!mega) return;
      mega.classList.toggle("is-open", open);
    }

    function go(index, flight) {
      var tab = tabs[index];
      if (!tab) return;
      activeIndex = index;
      p.targetX = center(index);
      if (flight) {
        p.targetLift = 1;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(function () {
          if (!p.dragging) { p.targetLift = 0; loop(); }
        }, 210);
      }
      loop();
      var href = tab.getAttribute("href");
      var target = href && href.indexOf("#") !== -1 ? document.querySelector(href.slice(href.indexOf("#"))) : null;
      var samePage = target && (href.indexOf("#") === 0 || href.split("#")[0] === location.pathname.split("/").pop() ||
        (href.split("#")[0] === "index.html" && /(^|\/)(index\.html)?$/.test(location.pathname)));
      setTimeout(function () {
        if (samePage) {
          target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
          activeIndex = homeIndex;
          sync();
        } else {
          window.location.href = href;
        }
      }, reduced ? 0 : 260);
    }

    bar.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      bar.setPointerCapture(e.pointerId);
      clearTimeout(settleTimer);
      measure();
      var x = e.clientX - bar.getBoundingClientRect().left;
      var c = center(nearest(x));
      p.dragging = true;
      p.targetLift = 1;
      p.targetX = c;
      g = { downX: e.clientX, downTime: performance.now(), didDrag: false, startX: c, id: e.pointerId };
      setMega(false);
      loop();
    });

    bar.addEventListener("pointermove", function (e) {
      if (!p.dragging) {
        if (e.pointerType === "mouse" && p.slot) {
          var hx = e.clientX - bar.getBoundingClientRect().left;
          var hi = nearest(hx);
          p.targetX = center(hi);
          setMega(tabs[hi].hasAttribute("data-mega-tab"));
          loop();
        }
        return;
      }
      var dx = e.clientX - g.downX;
      if (!g.didDrag) {
        if (Math.abs(dx) <= 3) return;
        g.didDrag = true;
      }
      p.targetX = rubberBand(g.startX + dx, center(0), center(n - 1), 14);
      loop();
    });

    function end(cancelled) {
      if (!p.dragging) return;
      p.dragging = false;
      if (cancelled) {
        p.targetLift = 0;
        p.targetX = center(activeIndex);
        loop();
        return;
      }
      var quick = !g.didDrag && performance.now() - g.downTime < 240;
      var proj = g.didDrag ? p.targetX + p.vx * 0.03 : p.targetX;
      var idx = nearest(proj);
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 400);
      if (!quick) p.targetLift = 0;
      go(idx, quick);
    }

    bar.addEventListener("pointerup", function () { end(false); });
    bar.addEventListener("pointercancel", function () { end(true); });
    bar.addEventListener("pointerleave", function (e) {
      if (!p.dragging && e.pointerType === "mouse") {
        p.targetX = center(activeIndex);
        loop();
      }
    });
    root.addEventListener("mouseleave", function () { setMega(false); });
    bar.addEventListener("contextmenu", function (e) { if (p.dragging) e.preventDefault(); });

    // Links stay real links for keyboard, screen readers and modified clicks.
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function (e) {
        if (suppressClick) e.preventDefault();
      });
      tab.addEventListener("focus", function () {
        p.targetX = center(i);
        loop();
      });
      tab.addEventListener("blur", function () {
        p.targetX = center(activeIndex);
        loop();
      });
    });

    sync();
    if (window.ResizeObserver) new ResizeObserver(sync).observe(bar);
    else window.addEventListener("resize", sync);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-glass-tabs]").forEach(init);
  });
})();
