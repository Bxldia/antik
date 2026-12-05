/*
 * Antik 4-key mode: one curve across several keyframes (usually 4, 3 to 8 work).
 * The points are the real keyframes (x = time, y = value, both normalized to 0..1, see the host's
 * layout4). Only the handles are edited. Every key has an incoming and an outgoing handle:
 *   influence = share of its segment's time (0..1), slope = steepness in graph units.
 * Middle keys are "linked" (smooth: one slope on both sides) unless Alt breaks them.
 * State: { L: { n, x[], y[], src }, H: [inI, inS, outI, outS] per key, links: [bool] per key }.
 */
(function (root) {
  "use strict";

  /* Shown until real keys are read: in, hold, out (a zoom in and back out) */
  var EXAMPLE = { n: 4, x: [0, 0.3, 0.7, 1], y: [0, 1, 1, 0], src: "" };

  var PRESETS = [
    { id: "smooth", name: "Smooth" },
    { id: "easy", name: "Easy Ease" },
    { id: "ramp", name: "Speed Ramp" },
    { id: "soft", name: "Soft Ends" },
    { id: "linear", name: "Linear" }
  ];

  /* ---------- Maths (no DOM) ---------- */
  function width(L, i) { return L.x[i + 1] - L.x[i]; }

  function segSlopes(L) {
    var m = [];
    for (var i = 0; i < L.n - 1; i++) m.push((L.y[i + 1] - L.y[i]) / width(L, i));
    return m;
  }

  /* Slope through a middle key that never makes the curve overshoot its neighbours (monotone, like AE's auto bezier). */
  function through(L, m, k, f) {
    var a = m[k - 1];
    var b = m[k];
    if (a * b <= 0) return 0;
    var c = f * (L.y[k + 1] - L.y[k - 1]) / (L.x[k + 1] - L.x[k - 1]);
    var lim = 3 * Math.min(Math.abs(a), Math.abs(b));
    return Math.max(-lim, Math.min(lim, c));
  }

  function generate(id, L) {
    var m = segSlopes(L);
    var H = [];
    var links = [];
    for (var k = 0; k < L.n; k++) {
      var end = k === 0 || k === L.n - 1;
      var mi = k > 0 ? m[k - 1] : 0;
      var mo = k < L.n - 1 ? m[k] : 0;
      var inf, si, so;
      if (id === "easy") { inf = 1 / 3; si = so = 0; }
      else if (id === "linear") { inf = 1 / 3; si = mi; so = mo; }
      else if (id === "ramp") {
        if (end) { inf = 0.3; si = 1.6 * mi; so = 1.6 * mo; } else { inf = 0.55; si = so = through(L, m, k, 0.15); }
      } else if (id === "soft") {
        if (end) { inf = 0.7; si = so = 0; } else { inf = 0.25; si = so = through(L, m, k, 1.3); }
      } else {
        if (end) { inf = 0.45; si = so = 0; } else { inf = 1 / 3; si = so = through(L, m, k, 1); }
      }
      H.push(inf, si, inf, so);
      links.push(!end && Math.abs(si - so) < 1e-9);
    }
    return { H: H, links: links };
  }

  function copyL(L) { return { n: L.n, x: L.x.slice(), y: L.y.slice(), src: L.src || "" }; }
  function copy(s) { return { L: copyL(s.L), H: s.H.slice(), links: s.links.slice() }; }

  function make(id, L) {
    var g = generate(id, L);
    return { L: copyL(L), H: g.H, links: g.links };
  }

  function keyOf(s) {
    return s.L.n + "|" + s.H.map(function (v) { return v.toFixed(3); }).join(",") + "|" + s.links.join(",");
  }

  function sameLayout(a, b) {
    if (a.n !== b.n) return false;
    for (var i = 0; i < a.n; i++) if (Math.abs(a.x[i] - b.x[i]) > 1e-4 || Math.abs(a.y[i] - b.y[i]) > 1e-4) return false;
    return true;
  }

  /* Same curve within a small tolerance (values read back from AE are never exactly equal) */
  function near(a, b) {
    if (a.L.n !== b.L.n) return false;
    /* skip the sides that don't exist: in of the first key, out of the last */
    for (var i = 2; i < a.H.length - 2; i++) if (Math.abs(a.H[i] - b.H[i]) > 2e-3) return false;
    for (var k = 0; k < a.links.length; k++) if (a.links[k] !== b.links[k]) return false;
    return true;
  }

  function presetOf(s) {
    for (var i = 0; i < PRESETS.length; i++) if (near(make(PRESETS[i].id, s.L), s)) return PRESETS[i];
    return null;
  }

  function handleIn(s, k) {
    var w = width(s.L, k - 1) * s.H[4 * k];
    return { x: s.L.x[k] - w, y: s.L.y[k] - s.H[4 * k + 1] * w };
  }

  function handleOut(s, k) {
    var w = width(s.L, k) * s.H[4 * k + 2];
    return { x: s.L.x[k] + w, y: s.L.y[k] + s.H[4 * k + 3] * w };
  }

  function bez(a, b, c, d, t) {
    var m = 1 - t;
    return a * m * m * m + 3 * b * t * m * m + 3 * c * t * t * m + d * t * t * t;
  }

  /* The cubic of segment i as four points. */
  function segment(s, i) {
    return [{ x: s.L.x[i], y: s.L.y[i] }, handleOut(s, i), handleIn(s, i + 1), { x: s.L.x[i + 1], y: s.L.y[i + 1] }];
  }

  /* Point on the curve at time x (0..1). */
  function pointAt(s, x) {
    var i = 0;
    while (i < s.L.n - 2 && x > s.L.x[i + 1]) i++;
    var p = segment(s, i);
    var lo = 0, hi = 1, t = 0.5;
    for (var j = 0; j < 30; j++) {
      t = (lo + hi) / 2;
      if (bez(p[0].x, p[1].x, p[2].x, p[3].x, t) < x) lo = t; else hi = t;
    }
    return { x: x, y: bez(p[0].y, p[1].y, p[2].y, p[3].y, t) };
  }

  /* Lowest and highest y of points, handles and curve (for fitting the view). */
  function extent(s) {
    var lo = 0, hi = 1;
    for (var i = 0; i < s.L.n - 1; i++) {
      var p = segment(s, i);
      for (var j = 0; j < 4; j++) { lo = Math.min(lo, p[j].y); hi = Math.max(hi, p[j].y); }
    }
    return { lo: lo, hi: hi };
  }

  /*
   * Fit the curve onto another layout (the real keys in AE). A preset is rebuilt for the new layout;
   * a custom curve keeps its influences and scales each slope by how much steeper its segment became.
   */
  function adapt(s, L) {
    var p = presetOf(s);
    if (p || s.L.n !== L.n) return make(p ? p.id : "smooth", L);
    var m0 = segSlopes(s.L);
    var m1 = segSlopes(L);
    var f = function (i) { return Math.abs(m0[i]) > 1e-3 && Math.abs(m1[i]) > 1e-3 ? m1[i] / m0[i] : 1; };
    var out = { L: copyL(L), H: s.H.slice(), links: s.links.slice() };
    for (var k = 0; k < L.n; k++) {
      var fi = k > 0 ? f(k - 1) : 1;
      var fo = k < L.n - 1 ? f(k) : 1;
      if (s.links[k]) fi = fo = (fi + fo) / 2;
      out.H[4 * k + 1] *= fi;
      out.H[4 * k + 3] *= fo;
    }
    return out;
  }

  function validLayout(r) {
    if (!r || typeof r.n !== "number" || r.n < 3 || r.n > 8 || !(r.x instanceof Array) || !(r.y instanceof Array)) return false;
    if (r.x.length !== r.n || r.y.length !== r.n) return false;
    for (var i = 0; i < r.n; i++) {
      if (!isFinite(r.x[i]) || !isFinite(r.y[i])) return false;
      if (i > 0 && r.x[i] - r.x[i - 1] < 1e-6) return false;
    }
    return true;
  }

  /* ---------- Panel part ---------- */
  function create(ctx) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = ctx.svg;
    var cur = make("smooth", EXAMPLE);
    var goal = null;
    var ghost = null;
    var hist = [];
    var fut = [];
    var drag = null;
    var morphId = 0;
    var els = null;

    function el(tag, cls, parent) {
      var e = document.createElementNS(NS, tag);
      if (cls) e.setAttribute("class", cls);
      parent.appendChild(e);
      return e;
    }

    var group = el("g", "four", svg);

    /* Build the SVG elements for n keys */
    function build(n) {
      group.innerHTML = "";
      els = { guides: [], sticks: [], points: [], handles: [] };
      for (var k = 1; k < n - 1; k++) els.guides.push(el("line", "guide", group));
      els.ghost = el("path", "ghost-curve on", group);
      for (k = 0; k < 2 * n - 2; k++) els.sticks.push(el("line", "stick", group));
      els.curve = el("path", "curve", group);
      els.dot = el("circle", "dot", group);
      for (k = 0; k < n; k++) {
        var pt = el("circle", "end" + (k > 0 && k < n - 1 ? " mid" : ""), group);
        pt.dataset.k = k;
        els.points.push(pt);
      }
      els.halo = el("circle", "halo", group);
      for (k = 0; k < n; k++) {
        ["in", "out"].forEach(function (side) {
          if ((side === "in" && k === 0) || (side === "out" && k === n - 1)) return;
          var h = el("circle", "handle", group);
          h.dataset.k = k;
          h.dataset.side = side;
          els.handles.push(h);
        });
      }
      els.n = n;
    }

    function pathOf(s) {
      var X = ctx.px, Y = ctx.py;
      var d = "M" + X(s.L.x[0]) + " " + Y(s.L.y[0]);
      for (var i = 0; i < s.L.n - 1; i++) {
        var p = segment(s, i);
        d += " C" + X(p[1].x) + " " + Y(p[1].y) + " " + X(p[2].x) + " " + Y(p[2].y) + " " + X(p[3].x) + " " + Y(p[3].y);
      }
      return d;
    }

    function draw(now, scale) {
      var s = cur;
      if (!els || els.n !== s.L.n) build(s.L.n);
      var X = ctx.px, Y = ctx.py;
      var attrs = function (e, o) { for (var k in o) e.setAttribute(k, o[k]); };
      els.guides.forEach(function (g, i) {
        attrs(g, { x1: X(s.L.x[i + 1]), x2: X(s.L.x[i + 1]), y1: Y(1), y2: Y(0) });
      });
      els.ghost.setAttribute("d", ghost ? pathOf(ghost) : "");
      els.curve.setAttribute("d", pathOf(s));
      var j = 0;
      for (var k = 0; k < s.L.n; k++) {
        attrs(els.points[k], { cx: X(s.L.x[k]), cy: Y(s.L.y[k]), r: (k > 0 && k < s.L.n - 1 ? 3.6 : 3) * scale });
        if (k > 0) {
          var hi = handleIn(s, k);
          attrs(els.sticks[j++], { x1: X(s.L.x[k]), y1: Y(s.L.y[k]), x2: X(hi.x), y2: Y(hi.y) });
        }
        if (k < s.L.n - 1) {
          var ho = handleOut(s, k);
          attrs(els.sticks[j++], { x1: X(s.L.x[k]), y1: Y(s.L.y[k]), x2: X(ho.x), y2: Y(ho.y) });
        }
      }
      els.handles.forEach(function (h) {
        var k = Number(h.dataset.k);
        var p = h.dataset.side === "in" ? handleIn(s, k) : handleOut(s, k);
        attrs(h, { cx: X(p.x), cy: Y(p.y), r: 5.5 * scale });
        if (drag && drag.el === h) attrs(els.halo, { cx: X(p.x), cy: Y(p.y), r: 10.5 * scale });
      });
      if (!drag && els.hover) {
        attrs(els.halo, { cx: els.hover.getAttribute("cx"), cy: els.hover.getAttribute("cy"), r: 10.5 * scale });
      }
      els.halo.classList.toggle("on", !!(drag || els.hover));
      /* Preview dot at the curve's pace, then a short rest */
      var p = pointAt(s, Math.min((now % 2400) / 1900, 1));
      attrs(els.dot, { cx: X(p.x), cy: Y(p.y), r: 3.5 * scale });
    }

    /* ---------- State changes ---------- */
    function snapshot() { return copy(goal || cur); }

    function record(before) {
      hist.push(before);
      if (hist.length > 50) hist.shift();
      fut = [];
    }

    function morph(to) {
      var from = copy(cur);
      var id = ++morphId;
      if (ctx.settings.reduce || from.L.n !== to.L.n) {
        goal = null;
        cur = copy(to);
        ctx.changed();
        return;
      }
      goal = copy(to);
      var start = performance.now();
      var mix = function (a, b, e) { return a.map(function (v, i) { return v + (b[i] - v) * e; }); };
      (function step(now) {
        if (id !== morphId) return;
        var t = Math.min((now - start) / 420, 1);
        var e = 1 - Math.pow(1 - t, 4);
        cur = { L: { n: to.L.n, x: mix(from.L.x, to.L.x, e), y: mix(from.L.y, to.L.y, e), src: to.L.src }, H: mix(from.H, to.H, e), links: to.links.slice() };
        ctx.changed();
        if (t < 1) requestAnimationFrame(step);
        else { cur = copy(to); goal = null; ctx.changed(); }
      })(start);
    }

    function set(to, opts) {
      opts = opts || {};
      if (keyOf(to) === keyOf(snapshot()) && sameLayout(to.L, snapshot().L) && to.L.src === snapshot().L.src) return;
      if (opts.record !== false) record(snapshot());
      ghost = snapshot();
      morph(to);
      if (opts.auto !== false) ctx.auto();
    }

    function setPreset(id) { set(make(id, snapshot().L)); }

    function step(dir) {
      var p = presetOf(snapshot());
      var i = p ? PRESETS.indexOf(p) : (dir > 0 ? -1 : 0);
      setPreset(PRESETS[(i + dir + PRESETS.length) % PRESETS.length].id);
    }

    function undo() {
      if (!hist.length) return;
      fut.push(snapshot());
      ghost = snapshot();
      morph(hist.pop());
      ctx.auto();
    }

    function redo() {
      if (!fut.length) return;
      hist.push(snapshot());
      ghost = snapshot();
      morph(fut.pop());
      ctx.auto();
    }

    /* Take over the real layout of the keys in AE. Returns true if the graph changed. */
    function adopt(r, opts) {
      var L = { n: r.n, x: r.x.slice(), y: r.y.slice(), src: r.prop || "" };
      var s = snapshot();
      if (sameLayout(L, s.L) && L.src === s.L.src) return false;
      set(adapt(s, L), { auto: false, record: opts && opts.record });
      ctx.layoutChanged();
      return true;
    }

    /* ---------- Dragging handles ---------- */
    group.addEventListener("pointerover", function (e) {
      if (e.target.classList.contains("handle")) els.hover = e.target;
    });
    group.addEventListener("pointerout", function (e) {
      if (e.target === els.hover) els.hover = null;
    });

    group.addEventListener("pointerdown", function (e) {
      var h = e.target;
      if (e.button !== 0 || !h.classList.contains("handle")) return;
      e.preventDefault();
      e.stopPropagation();
      var before = snapshot();
      morphId++;
      if (goal) { cur = goal; goal = null; }
      ghost = copy(cur);
      drag = { el: h, k: Number(h.dataset.k), side: h.dataset.side, before: before };
      svg.setPointerCapture(e.pointerId);
    });

    svg.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var p = ctx.toGraph(e);
      var s = cur;
      var k = drag.k;
      var out = drag.side === "out";
      var w = width(s.L, out ? k : k - 1);
      var dx = out ? p.x - s.L.x[k] : s.L.x[k] - p.x;
      dx = Math.max(0.001 * w, Math.min(w, dx));
      var dy = out ? p.y - s.L.y[k] : s.L.y[k] - p.y;
      /* Edge snap: a handle level with its key locks flat (speed 0); Alt = free */
      var free = e.altKey || !ctx.settings.snap;
      var slope = !free && Math.abs(dy) < 0.03 ? 0 : dy / dx;
      ctx.flash(!free && slope === 0 ? s.L.y[k] : null);
      s.H[4 * k + (out ? 2 : 0)] = dx / w;
      s.H[4 * k + (out ? 3 : 1)] = slope;
      if (s.links[k]) {
        if (e.altKey) s.links[k] = false;
        else s.H[4 * k + (out ? 1 : 3)] = slope;
      }
      ctx.changed();
    });

    function endDrag() {
      if (!drag) return;
      ctx.flash(null);
      var before = drag.before;
      drag = null;
      if (keyOf(cur) !== keyOf(before)) {
        record(before);
        ctx.auto();
      }
      ctx.changed();
    }
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);

    /* Double-click a middle key: make it smooth again. Elsewhere: back to Smooth. */
    function dblclick(e) {
      var t = e.target;
      if (t.classList.contains("handle")) return;
      if (t.classList.contains("mid")) {
        var s = snapshot();
        var k = Number(t.dataset.k);
        var avg = (s.H[4 * k + 1] + s.H[4 * k + 3]) / 2;
        s.H[4 * k + 1] = s.H[4 * k + 3] = avg;
        s.links[k] = true;
        set(s);
        return;
      }
      setPreset("smooth");
    }

    /* ---------- Talking to AE ---------- */
    function handles() {
      return snapshot().H.map(function (v) { return (+v).toFixed(5); }).join(",");
    }

    function parse(raw) {
      try { return JSON.parse(raw); } catch (e) { return { ok: false, error: "noAnswer" }; }
    }

    /* Match the graph to the selected keys first, then apply. Resolves with the host's answer. */
    function apply(policy) {
      return ctx.bridge.evalScript("antik.layout4()").then(function (raw) {
        var r = parse(raw);
        if (r.ok && validLayout(r)) adopt(r, { record: false });
        else if (!r.ok && r.error !== "demo") return r;
        return ctx.bridge.evalScript("antik.apply4([" + handles() + '],"' + (policy || "ask") + '")').then(parse);
      });
    }

    /* Layout and easing of the selected keys. Resolves with the host's answer. */
    function read() {
      return ctx.bridge.evalScript("antik.read4()").then(function (raw) {
        var r = parse(raw);
        if (!r.ok) return r;
        if (!validLayout(r) || !(r.h instanceof Array) || r.h.length !== 4 * r.n || !r.h.every(isFinite)) {
          return { ok: false, error: "badRead" };
        }
        var s = { L: { n: r.n, x: r.x, y: r.y, src: r.prop || "" }, H: r.h.slice(), links: [] };
        for (var k = 0; k < r.n; k++) {
          s.links.push(k > 0 && k < r.n - 1 && Math.abs(s.H[4 * k + 1] - s.H[4 * k + 3]) < 1e-3 * Math.max(1, Math.abs(s.H[4 * k + 3])));
        }
        set(s, { auto: false });
        ctx.layoutChanged();
        return r;
      });
    }

    /* Quietly show the selected keys' layout (when switching to 4-key mode). */
    function sync() {
      return ctx.bridge.evalScript("antik.layout4()").then(function (raw) {
        var r = parse(raw);
        if (r.ok && validLayout(r)) adopt(r, { record: true });
      });
    }

    /* Small preview path of a preset on the current layout, for the library tiles (60 x 44 box). */
    function miniPath(id) {
      var s = make(id, snapshot().L);
      var e = extent(s);
      var X = function (x) { return 6 + x * 48; };
      var Y = function (y) { return 38 - (y - e.lo) / (e.hi - e.lo) * 32; };
      var d = "M" + X(s.L.x[0]) + " " + Y(s.L.y[0]);
      for (var i = 0; i < s.L.n - 1; i++) {
        var p = segment(s, i);
        d += " C" + X(p[1].x) + " " + Y(p[1].y) + " " + X(p[2].x) + " " + Y(p[2].y) + " " + X(p[3].x) + " " + Y(p[3].y);
      }
      return d;
    }

    return {
      PRESETS: PRESETS,
      draw: draw,
      range: function () {
        var e = extent(cur);
        if (ghost) { var g = extent(ghost); e.lo = Math.min(e.lo, g.lo); e.hi = Math.max(e.hi, g.hi); }
        return e;
      },
      name: function () { var p = presetOf(snapshot()); return p ? p.name : "Custom curve"; },
      presetId: function () { var p = presetOf(snapshot()); return p ? p.id : ""; },
      n: function () { return snapshot().L.n; },
      source: function () { return snapshot().L.src; },
      setPreset: setPreset,
      step: step,
      undo: undo,
      redo: redo,
      canUndo: function () { return hist.length > 0; },
      canRedo: function () { return fut.length > 0; },
      dblclick: dblclick,
      apply: apply,
      read: read,
      sync: sync,
      miniPath: miniPath,
      dragging: function () { return !!drag; }
    };
  }

  var api = { create: create, generate: generate, adapt: adapt, presetOf: presetOf, pointAt: pointAt, extent: extent, make: make, EXAMPLE: EXAMPLE, PRESETS: PRESETS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AntikFour = api;
})(this);
