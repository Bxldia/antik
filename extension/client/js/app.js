/*
 * Antik panel UI: graph, library, settings, menus.
 * Specs live in the vault notes "Graph Editor", "Curve Library" and "Design System".
 */
(function () {
  "use strict";

  var C = window.AntikCurve;
  var B = window.AntikBridge;
  var $ = function (id) { return document.getElementById(id); };
  var attrs = function (el, o) { for (var k in o) el.setAttribute(k, o[k]); };
  var ak = $("ak");
  var svg = $("g");

  /* ---------- State ---------- */
  var c = C.ESSENTIALS[4].bezier.slice();       /* current curve */
  var ghost = null;                              /* previous curve */
  var hist = [];                                 /* undo stack */
  var fut = [];                                  /* redo stack */
  var clip = null;                               /* last curve copied inside Antik */
  var drag = null;                               /* { i, before } while dragging a handle */
  var G = 200;                                   /* graph size in px */
  var mode = "";                                 /* internal layout mode */
  var setOpen = false;
  var V = { lo: -0.1, hi: 1.1 };                 /* visible y range (animated) */
  var T = { lo: -0.1, hi: 1.1 };                 /* target y range */
  var drawIn = null;                             /* opening animation start time */
  var saveMode = null;                           /* { kind: "save" } or { kind: "rename", id } */
  var promptDir = "both";
  var goal = null;                               /* curve a running morph is heading to */
  var autoPolicy = null;                         /* clamp/skip answer reused by Auto-apply this session */
  var gridKey = "";                              /* last drawn y range of the grid */
  var keys4 = false;                             /* 4-key mode: one curve across several keyframes (four.js) */
  var F = null;                                  /* the 4-key mode part, created at start */

  var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var settings = { snap: true, auto: false, reduce: prefersReduced, bg: false, op: 60, bl: 12, keys4: false };
  var collection = [];

  /* ---------- Storage ---------- */
  function loadSettings() {
    var t = B.loadText("settings.json");
    if (!t) return;
    try {
      var s = JSON.parse(t);
      for (var k in settings) if (typeof s[k] === typeof settings[k]) settings[k] = s[k];
    } catch (e) { /* keep defaults */ }
  }

  function saveSettings() {
    B.saveText("settings.json", JSON.stringify(settings, null, 2));
  }

  function validCurve(b) {
    return b instanceof Array && b.length === 4 && b.every(function (v) { return typeof v === "number" && isFinite(v); }) &&
      b[0] >= 0 && b[0] <= 1 && b[2] >= 0 && b[2] <= 1;
  }

  function loadCollection() {
    var t = B.loadText("collection.json");
    if (!t) return;
    try {
      var data = JSON.parse(t);
      collection = (data.curves || []).filter(function (x) { return x && typeof x.name === "string" && validCurve(x.bezier); });
    } catch (e) {
      B.saveText("collection.broken.json", t);
      collection = [];
      toast("Your Collection file was damaged. A copy was kept as collection.broken.json.", { warn: true });
    }
  }

  function saveCollection() {
    var old = B.loadText("collection.json");
    if (old) B.saveText("collection.backup.json", old);
    var ok = B.saveText("collection.json", JSON.stringify({ version: 1, curves: collection }, null, 2));
    if (!ok) toast("Couldn't save your Collection.", { warn: true });
  }

  /* ---------- Helpers ---------- */
  function all() {
    return C.ESSENTIALS.concat(collection);
  }

  function find(curve, list) {
    var k = C.key(curve);
    var l = list || all();
    for (var i = 0; i < l.length; i++) if (C.key(l[i].bezier) === k) return l[i];
    return null;
  }

  function nameFor(curve) {
    var f = find(curve);
    return f ? f.name : "Custom curve";
  }

  function uniqueName(name, exceptId) {
    var taken = function (n) { return collection.some(function (x) { return x.name.toLowerCase() === n.toLowerCase() && x.id !== exceptId; }); };
    if (!taken(name)) return name;
    var i = 2;
    while (taken(name + " " + i)) i++;
    return name + " " + i;
  }

  function nextDefaultName() {
    var i = 1;
    while (collection.some(function (x) { return x.name === "Curve " + i; })) i++;
    return "Curve " + i;
  }

  function today() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function isMod(e) {
    return B.isMac ? e.metaKey : e.ctrlKey;
  }

  /* ---------- Graph drawing ---------- */
  var px = function (x) { return 40 + x * 160; };
  var py = function (y) { return 200 - (y - V.lo) / (V.hi - V.lo) * 160; };
  var yv = function (Y) { return V.lo + (200 - Y) / 160 * (V.hi - V.lo); };

  function fit() {
    if (keys4) {
      var e = F.range();
      T.lo = Math.min(-0.1, e.lo - 0.12);
      T.hi = Math.max(1.1, e.hi + 0.12);
      return;
    }
    var r = C.range(c);
    var lo = Math.min(-0.1, r.lo - 0.12, c[1] - 0.12, c[3] - 0.12);
    var hi = Math.max(1.1, r.hi + 0.12, c[1] + 0.12, c[3] + 0.12);
    if (ghost) {
      lo = Math.min(lo, ghost[1] - 0.12, ghost[3] - 0.12);
      hi = Math.max(hi, ghost[1] + 0.12, ghost[3] + 0.12);
    }
    T.lo = lo;
    T.hi = hi;
  }

  function pathOf(k) {
    return "M" + px(0) + " " + py(0) + " C" + px(k[0]) + " " + py(k[1]) + " " + px(k[2]) + " " + py(k[3]) + " " + px(1) + " " + py(1);
  }

  function frame(now) {
    if (settings.reduce) {
      V.lo = T.lo;
      V.hi = T.hi;
    } else {
      V.lo += (T.lo - V.lo) * 0.16;
      V.hi += (T.hi - V.hi) * 0.16;
    }
    var k = 240 / G;
    /* The grid only changes when the visible range or the graph size changes: no DOM work while idle */
    var gk = V.lo.toFixed(4) + "/" + V.hi.toFixed(4) + "/" + G;
    if (gk !== gridKey) {
      gridKey = gk;
      var g = "";
      for (var i = 0; i <= 4; i++) {
        var Y = py(i / 4);
        var X = px(i / 4);
        g += '<line x1="40" x2="200" y1="' + Y + '" y2="' + Y + '"/><line x1="' + X + '" x2="' + X + '" y1="' + py(1) + '" y2="' + py(0) + '"/>';
      }
      $("grid").innerHTML = g;
      attrs($("e1"), { y1: py(1), y2: py(1) });
      attrs($("e0"), { y1: py(0), y2: py(0) });
      attrs($("p0"), { cx: px(0), cy: py(0), r: 3 * k });
      attrs($("p1"), { cx: px(1), cy: py(1), r: 3 * k });
    }

    if (keys4) {
      F.draw(now, k);
      requestAnimationFrame(frame);
      return;
    }

    var cv = $("cv");
    cv.setAttribute("d", pathOf(c));
    if (drawIn !== null) {
      var t = Math.min((now - drawIn) / 600, 1);
      var e = 1 - Math.pow(1 - t, 3);
      cv.style.strokeDasharray = "1";
      cv.style.strokeDashoffset = String(1 - e);
      if (t >= 1) {
        drawIn = null;
        cv.style.strokeDasharray = "";
        cv.style.strokeDashoffset = "";
      }
    }
    $("ghost").setAttribute("d", ghost ? pathOf(ghost) : "");

    [["h1", "r1", "l1", 0, 0], ["h2", "r2", "l2", 2, 1]].forEach(function (h) {
      var X2 = px(c[h[3]]);
      var Y2 = py(c[h[3] + 1]);
      attrs($(h[0]), { cx: X2, cy: Y2, r: 6 * k });
      attrs($(h[1]), { cx: X2, cy: Y2, r: 11 * k });
      attrs($(h[2]), { x1: px(h[4]), y1: py(h[4]), x2: X2, y2: Y2 });
    });

    /* Preview dot: runs along the curve at the curve's pace, then rests */
    var s = C.paramAt(c, Math.min((now % 1800) / 1300, 1));
    var p = C.point(c, s);
    attrs($("dot"), { cx: px(p.x), cy: py(p.y), r: 3.5 * k });

    requestAnimationFrame(frame);
  }

  /* ---------- Curve changes ---------- */
  /* The curve as the user chose it: while a morph runs, that is where it is heading, not the frame in between */
  function snapshot() {
    return (goal || c).slice();
  }

  function record(before) {
    hist.push(before);
    if (hist.length > 50) hist.shift();
    fut = [];
  }

  function showGhost(k) {
    ghost = k.slice();
    var el = $("ghost");
    el.style.transition = "none";
    el.style.opacity = "0";
    el.getBoundingClientRect();
    el.style.transition = "";
    el.style.opacity = "1";
  }

  var morphId = 0;
  function morphTo(to) {
    var from = c.slice();
    var id = ++morphId;
    if (settings.reduce) {
      goal = null;
      c = to.slice();
      fit();
      ui();
      return;
    }
    goal = to.slice();
    var start = performance.now();
    (function step(now) {
      if (id !== morphId) return;
      var t = Math.min((now - start) / 420, 1);
      var e = 1 - Math.pow(1 - t, 4);
      c = from.map(function (v, i) { return v + (to[i] - v) * e; });
      fit();
      ui();
      if (t < 1) requestAnimationFrame(step);
      else { c = to.slice(); goal = null; fit(); ui(); }
    })(start);
  }

  /* The one way to change the curve from outside a drag. */
  function setCurve(to, opts) {
    opts = opts || {};
    to = C.normalize(to);
    if (C.same(to, snapshot())) return;
    if (opts.record !== false) record(snapshot());
    showGhost(snapshot());
    morphTo(to);
    if (opts.auto !== false) autoApply();
  }

  function undo() {
    if (!hist.length) return;
    fut.push(snapshot());
    var to = hist.pop();
    showGhost(snapshot());
    morphTo(to);
    autoApply();
  }

  function redo() {
    if (!fut.length) return;
    hist.push(snapshot());
    var to = fut.pop();
    showGhost(snapshot());
    morphTo(to);
    autoApply();
  }

  var autoTimer = null;
  function autoApply() {
    if (!settings.auto) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () { apply("both", autoPolicy || "ask", true); }, 220);
  }

  /* ---------- UI refresh ---------- */
  function ui() {
    if (keys4) {
      var src = F.source();
      $("nums").innerHTML = '<span class="src">' + (src ? esc(src) + " &middot; " + F.n() + " keys" : "Example keys") + "</span>";
      $("nums").title = src ? "The graph shows your keyframes. Select others and press Read or Apply." : "Select 4 keyframes in a row in AE, then press Read.";
      $("nm").textContent = setOpen ? "Settings" : F.name();
      $("k4").textContent = F.n();
      var id = "4:" + F.presetId();
      var ts = document.querySelectorAll(".tile");
      for (var j = 0; j < ts.length; j++) ts[j].classList.toggle("on", ts[j].dataset.k === id);
      return;
    }
    $("nums").title = "Click to type values";
    $("k4").textContent = "4";
    $("nums").innerHTML = c.map(function (v, i) {
      var over = i % 2 === 1 && (v > 1.001 || v < -0.001);
      return '<span class="' + (over ? "over" : "") + '">' + v.toFixed(2) + "</span>";
    }).join("");
    $("nm").textContent = setOpen ? "Settings" : nameFor(snapshot());
    var saved = find(snapshot(), collection);
    $("star").innerHTML = saved ? "&#9733;" : "&#9734;";
    $("star").title = saved ? "In your Collection as " + saved.name : "Save to Collection (" + (B.isMac ? "Cmd" : "Ctrl") + "+S)";
    var k = C.key(snapshot());
    var tiles = document.querySelectorAll(".tile");
    for (var i = 0; i < tiles.length; i++) tiles[i].classList.toggle("on", tiles[i].dataset.k === k);
  }

  function miniPath(k) {
    var r = C.range(k);
    var lo = Math.min(0, r.lo, k[1], k[3]);
    var hi = Math.max(1, r.hi, k[1], k[3]);
    var m = function (x, y) { return (6 + x * 48) + " " + (38 - (y - lo) / (hi - lo) * 32); };
    return "M" + m(0, 0) + " C" + m(k[0], k[1]) + " " + m(k[2], k[3]) + " " + m(1, 1);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; });
  }

  function tile(item, own, isNew) {
    var d = document.createElement("div");
    d.className = "tile" + (isNew ? " new" : "");
    d.dataset.k = item.four ? "4:" + item.id : C.key(item.bezier);
    d.title = item.four ? item.name : item.name + "  " + C.toBezierText(item.bezier);
    d.innerHTML = '<svg viewBox="0 0 60 44"><path pathLength="1" d="' + (item.four ? F.miniPath(item.id) : miniPath(item.bezier)) +
      '"/></svg><div class="nm">' + esc(item.name) + "</div>";
    var p = d.querySelector("path");
    d.addEventListener("mouseenter", function () {
      /* Compact tiles have no label: show the name in the header while hovering */
      if (mode === "compact" && !setOpen) {
        $("nm").textContent = item.name;
        $("nm").classList.add("peek");
      }
      if (settings.reduce) return;
      p.style.transition = "none";
      p.style.strokeDashoffset = "1";
      p.getBoundingClientRect();
      p.style.transition = "stroke-dashoffset .45s cubic-bezier(.22,1,.36,1)";
      p.style.strokeDashoffset = "0";
    });
    d.addEventListener("mouseleave", function () {
      $("nm").classList.remove("peek");
      ui();
    });
    d.addEventListener("click", function () {
      if (item.four) F.setPreset(item.id);
      else setCurve(item.bezier);
    });
    if (own) {
      d.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openMenu(e, [
          { label: "Rename", run: function () { openSave({ kind: "rename", id: item.id }); } },
          { label: "Overwrite with current curve", run: function () { overwrite(item.id); } },
          "-",
          { label: "Delete", danger: true, run: function () { remove(item.id); } }
        ]);
      });
    }
    return d;
  }

  function lib(newId) {
    var ess = $("ess");
    var col = $("col");
    ess.innerHTML = "";
    col.innerHTML = "";
    $("esslbl").textContent = keys4 ? "4-key shapes" : "Essentials";
    if (keys4) {
      F.PRESETS.forEach(function (x) { ess.appendChild(tile({ four: true, id: x.id, name: x.name }, false)); });
      ui();
      return;
    }
    C.ESSENTIALS.forEach(function (x) { ess.appendChild(tile(x, false)); });
    collection.forEach(function (x) { col.appendChild(tile(x, true, x.id === newId)); });
    $("empty").style.display = collection.length ? "none" : "block";
    ui();
  }

  /* ---------- Handles: drag with edge snap ---------- */
  var SNAP = 0.03;
  var BREAK = 0.1;

  function flash(which) {
    $("e0").classList.toggle("hot", which === 0);
    $("e1").classList.toggle("hot", which === 1);
  }

  function snapY(raw, free) {
    if (free || !settings.snap) { flash(null); return raw; }
    var lines = [0, 1];
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      var d = raw - L;
      var outside = L === 1 ? d > 0 : d < 0;
      if (Math.abs(d) < SNAP || (outside && Math.abs(d) < BREAK)) { flash(L); return L; }
    }
    flash(null);
    return raw;
  }

  function graphPoint(e) {
    var r = svg.getBoundingClientRect();
    return { X: (e.clientX - r.left) / r.width * 240, Y: (e.clientY - r.top) / r.height * 240 };
  }

  ["h1", "h2"].forEach(function (id) {
    var h = $(id);
    var halo = $(id === "h1" ? "r1" : "r2");
    h.addEventListener("pointerenter", function () { halo.classList.add("on"); });
    h.addEventListener("pointerleave", function () { if (!drag) halo.classList.remove("on"); });
    h.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      var before = snapshot();
      morphId++;
      if (goal) { c = goal; goal = null; }
      drag = { i: Number(h.dataset.i), before: before, halo: halo };
      showGhost(c);
      svg.setPointerCapture(e.pointerId);
    });
  });

  svg.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var p = graphPoint(e);
    var span = V.hi - V.lo;
    c[drag.i] = Math.max(0, Math.min(1, (p.X - 40) / 160));
    var y = snapY(yv(p.Y), e.altKey);
    c[drag.i + 1] = Math.max(V.lo - span * 0.22, Math.min(V.hi + span * 0.22, y));
    ui();
  });

  function endDrag() {
    if (!drag) return;
    drag.halo.classList.remove("on");
    flash(null);
    c = C.normalize(c);
    if (!C.same(c, drag.before)) {
      record(drag.before);
      autoApply();
    }
    drag = null;
    fit();
    ui();
  }
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  svg.addEventListener("dblclick", function (e) {
    if (keys4) { F.dblclick(e); return; }
    if (e.target.classList.contains("handle")) return;
    setCurve(C.ESSENTIALS[1].bezier);
  });

  /* ---------- Number row: click to type ---------- */
  $("nums").addEventListener("click", function () {
    if (keys4) return;
    var row = $("nums").parentNode;
    row.classList.add("typing");
    var input = $("numin");
    input.value = C.toBezierText(snapshot());
    input.focus();
    input.select();
  });

  function closeNumbers(commit) {
    var row = $("nums").parentNode;
    if (!row.classList.contains("typing")) return;
    if (commit) {
      var parsed = C.parse($("numin").value);
      if (!parsed) {
        toast("Use four numbers like 0.42, 0, 0.58, 1 (x between 0 and 1).", { warn: true });
        return;
      }
      setCurve(parsed);
    }
    row.classList.remove("typing");
  }

  $("numin").addEventListener("keydown", function (e) {
    if (e.key === "Enter") closeNumbers(true);
    if (e.key === "Escape") closeNumbers(false);
    e.stopPropagation();
  });
  $("numin").addEventListener("blur", function () { closeNumbers(false); });

  /* ---------- Apply and Read ---------- */
  var MESSAGES = {
    noComp: "Open a composition first.",
    noKeys: "Select at least two keyframes.",
    noPairs: "Select two keyframes next to each other.",
    skippedAll: "These properties can't take a curve.",
    hold: "Hold keyframes have no curve to read.",
    flat: "Both keyframes have the same value, so there's no curve to read.",
    noAnswer: "After Effects didn't answer. Close and reopen the panel.",
    need4: "Select 4 keyframes in a row on one property (3 to 8 work).",
    flat4: "These keyframes all have the same value, so there's no curve.",
    badRead: "These keyframes can't be shown in Antik.",
    demo: "This is the demo. In After Effects this reads the curve of your selected keyframes."
  };

  function message(code) {
    if (MESSAGES[code]) return MESSAGES[code];
    if (/^ae: /.test(code)) return "After Effects: " + code.slice(4);
    return "Something went wrong (" + code + ").";
  }

  function parseResult(raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return { ok: false, error: "noAnswer" };
    }
  }

  function applied() {
    var ap = $("ap");
    var label = $("apl");
    ap.classList.remove("go", "done");
    void ap.offsetWidth;
    ap.classList.add("go", "done");
    label.textContent = "✓ Applied";
    clearTimeout(applied.t);
    applied.t = setTimeout(function () {
      label.textContent = "Apply";
      ap.classList.remove("go", "done");
    }, 1200);
  }

  function apply(direction, policy, quiet) {
    if (keys4) {
      return F.apply(policy || "ask").then(function (r) { answer(r, direction, quiet); });
    }
    var k = snapshot();
    var over = C.overshoots(k);
    var nums = k.map(function (v) { return (+v).toFixed(4); }).join(",");
    var script = "antik.apply(" + nums + ',"' + direction + '",' + over + ',"' + (policy || "ask") + '")';
    return B.evalScript(script).then(function (raw) { answer(parseResult(raw), direction, quiet); });
  }

  /* What AE answered to Apply (both modes) */
  function answer(r, direction, quiet) {
    if (r.ok) {
      applied();
      if (r.demo && !quiet) toast("This is the demo. In After Effects the curve is now on your keyframes.");
      else if (r.spatialOvershoot) toast("Position can't overshoot along a path. Separate dimensions for an exact overshoot.");
      else if (r.skipped) toast(r.skipped === 1 ? "1 property was skipped." : r.skipped + " properties were skipped.");
      return;
    }
    if (r.error === "bounded") {
      showPrompt(r.props || [], direction);
      return;
    }
    if (r.error === "noAnswer") {
      toast("After Effects didn't answer. Close and reopen the panel.", { warn: true });
      return;
    }
    if (!(quiet && (r.error === "noKeys" || r.error === "need4"))) toast(message(r.error), { warn: true });
  }

  function read() {
    if (keys4) {
      F.read().then(function (r) {
        if (r.ok) toast("Read " + r.n + " keyframes from " + (r.prop || "After Effects") + ".");
        else toast(message(r.error || "noAnswer"), { warn: r.error !== "demo" });
      });
      return;
    }
    B.evalScript("antik.read()").then(function (raw) {
      var r = parseResult(raw);
      if (r.ok && validCurve(r.bezier)) {
        setCurve(r.bezier, { auto: false });
        toast("Read from " + (r.prop || "keyframes") + ".");
      } else if (r.ok) {
        toast("This curve can't be shown in Antik.", { warn: true });
      } else {
        toast(message(r.error || "noAnswer"), { warn: r.error !== "demo" });
      }
    });
  }

  $("ap").addEventListener("click", function (e) {
    var dir = e.shiftKey ? "in" : e.altKey ? "out" : "both";
    apply(dir, "ask");
  });
  $("read").addEventListener("click", read);

  /* Overshoot prompt for properties with fixed bounds (opacity etc.) */
  function showPrompt(props, direction) {
    promptDir = direction;
    var names = props.length ? props.join(", ") : "Some properties";
    $("ptext").textContent = names + (props.length === 1 ? " has" : " have") +
      " fixed limits. Clamp keeps the curve inside them, Skip leaves " + (props.length === 1 ? "it" : "them") + " out.";
    $("prompt").classList.add("on");
    $("pclamp").focus();
  }

  function closePrompt() {
    $("prompt").classList.remove("on");
  }

  /* The answer is also reused by Auto-apply, so it doesn't ask again on every small change */
  $("pclamp").addEventListener("click", function () { closePrompt(); autoPolicy = "clamp"; apply(promptDir, "clamp"); });
  $("pskip").addEventListener("click", function () { closePrompt(); autoPolicy = "skip"; apply(promptDir, "skip"); });
  $("pcancel").addEventListener("click", closePrompt);

  /* ---------- Collection: save, rename, overwrite, delete ---------- */
  function openSave(m) {
    if (setOpen) return;
    if (m.kind === "save") {
      var existing = find(snapshot());
      if (existing) {
        var own = find(snapshot(), collection);
        toast(own ? "Already in your Collection as “" + existing.name + "”." : "This is the essential “" + existing.name + "”.");
        return;
      }
    }
    saveMode = m;
    var input = $("nin");
    var item = m.kind === "rename" ? collection.filter(function (x) { return x.id === m.id; })[0] : null;
    input.value = item ? item.name : "";
    input.placeholder = item ? item.name : nextDefaultName();
    $("nok").textContent = item ? "Rename" : "Save";
    $("nerr").textContent = "";
    $("saverow").classList.add("on");
    layout();
    input.focus();
    input.select();
  }

  function closeSave() {
    saveMode = null;
    $("saverow").classList.remove("on");
    layout();
  }

  function confirmSave() {
    if (!saveMode) return;
    var raw = $("nin").value.trim() || $("nin").placeholder;
    if (saveMode.kind === "rename") {
      var id = saveMode.id;
      collection.forEach(function (x) { if (x.id === id) x.name = uniqueName(raw, id); });
      saveCollection();
      closeSave();
      lib();
      return;
    }
    var item = {
      id: "c" + Date.now().toString(36),
      name: uniqueName(raw),
      bezier: C.normalize(snapshot()),
      created: today()
    };
    collection.push(item);
    saveCollection();
    closeSave();
    lib(item.id);
  }

  function overwrite(id) {
    var dup = find(snapshot());
    if (dup && dup.id !== id) {
      toast("This curve is already saved as “" + dup.name + "”.");
      return;
    }
    collection.forEach(function (x) { if (x.id === id) x.bezier = C.normalize(snapshot()); });
    saveCollection();
    lib(id);
  }

  function remove(id) {
    var index = -1;
    collection.forEach(function (x, i) { if (x.id === id) index = i; });
    if (index < 0) return;
    var item = collection.splice(index, 1)[0];
    saveCollection();
    lib();
    toast("Deleted “" + item.name + "”.", {
      action: "Undo",
      run: function () {
        collection.splice(Math.min(index, collection.length), 0, item);
        saveCollection();
        lib(item.id);
      }
    });
  }

  $("star").addEventListener("click", function () { openSave({ kind: "save" }); });
  $("nok").addEventListener("click", confirmSave);
  $("nin").addEventListener("input", function () { $("nerr").textContent = ""; });
  $("nin").addEventListener("keydown", function (e) {
    if (e.key === "Enter") confirmSave();
    if (e.key === "Escape") closeSave();
    e.stopPropagation();
  });

  /* ---------- Export / import ---------- */
  function exportCollection() {
    if (!collection.length) {
      toast("Your Collection is empty.");
      return;
    }
    var text = JSON.stringify({ version: 1, curves: collection }, null, 2);
    if (B.isCEP) {
      var path = B.chooseSavePath("Export Collection", "antik-collection.json");
      if (!path) return;
      if (!/\.json$/i.test(path)) path += ".json";
      toast(B.writeFile(path, text) ? "Collection exported." : "Couldn't write the file.", { warn: false });
      return;
    }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = "antik-collection.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("Collection exported.");
  }

  function importText(text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      toast("That file isn't an Antik Collection.", { warn: true });
      return;
    }
    var list = data && data.curves instanceof Array ? data.curves : data instanceof Array ? data : null;
    if (!list) {
      toast("That file isn't an Antik Collection.", { warn: true });
      return;
    }
    var added = 0;
    list.forEach(function (x) {
      if (!x || !validCurve(x.bezier) || find(x.bezier)) return;
      collection.push({
        id: "c" + Date.now().toString(36) + added,
        name: uniqueName(String(x.name || nextDefaultName()).slice(0, 40)),
        bezier: C.normalize(x.bezier),
        created: typeof x.created === "string" ? x.created : today()
      });
      added++;
    });
    if (added) {
      saveCollection();
      lib();
    }
    toast(added ? "Imported " + added + (added === 1 ? " curve." : " curves.") : "No new curves in that file.");
  }

  $("exp").addEventListener("click", exportCollection);
  $("imp").addEventListener("click", function () {
    if (B.isCEP) {
      var path = B.chooseFile("Import Collection", ["json"]);
      if (path) importText(B.readFile(path) || "");
      return;
    }
    $("impfile").click();
  });
  $("impfile").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { importText(String(rd.result)); };
    rd.readAsText(f);
    e.target.value = "";
  });

  /* ---------- Copy / paste ---------- */
  function copyText(text) {
    clip = snapshot();
    var done = function () { toast("Copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); done(); });
    } else {
      legacyCopy(text);
      done();
    }
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function pasteFromMenu() {
    var fallback = function () {
      if (clip) setCurve(clip);
      else toast("No curve on the clipboard. Try " + (B.isMac ? "Cmd" : "Ctrl") + "+V.");
    };
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function (t) {
        var parsed = C.parse(t);
        if (parsed) setCurve(parsed);
        else fallback();
      }, fallback);
    } else {
      fallback();
    }
  }

  document.addEventListener("paste", function (e) {
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    var t = e.clipboardData ? e.clipboardData.getData("text") : "";
    var parsed = C.parse(t);
    if (parsed) {
      e.preventDefault();
      setCurve(parsed);
    } else if (t) {
      toast("No curve on the clipboard.", { warn: true });
    }
  });

  /* ---------- Right-click menu ---------- */
  var menu = $("menu");

  function openMenu(e, items) {
    menu.innerHTML = "";
    items.forEach(function (it) {
      if (it === "-") {
        menu.appendChild(document.createElement("hr"));
        return;
      }
      var b = document.createElement("button");
      b.setAttribute("role", "menuitem");
      b.disabled = !!it.disabled;
      if (it.danger) b.className = "danger";
      b.innerHTML = "<span>" + esc(it.label) + "</span>" + (it.kbd ? "<kbd>" + esc(it.kbd) + "</kbd>" : "");
      b.addEventListener("click", function () {
        closeMenu();
        it.run();
      });
      menu.appendChild(b);
    });
    menu.classList.add("on");
    var r = ak.getBoundingClientRect();
    var w = menu.offsetWidth;
    var h = menu.offsetHeight;
    var x = Math.min(e.clientX - r.left, r.width - w - 6);
    var y = Math.min(e.clientY - r.top, r.height - h - 6);
    menu.style.left = Math.max(6, x) + "px";
    menu.style.top = Math.max(6, y) + "px";
  }

  function closeMenu() {
    menu.classList.remove("on");
  }

  var mod = B.isMac ? "Cmd" : "Ctrl";
  var alt = B.isMac ? "Option" : "Alt";

  $("left").addEventListener("contextmenu", function (e) {
    e.preventDefault();
    e.stopPropagation();
    if (keys4) {
      openMenu(e, [
        { label: "Undo", kbd: mod + "+Z", disabled: !F.canUndo(), run: F.undo },
        { label: "Redo", kbd: mod + "+Shift+Z", disabled: !F.canRedo(), run: F.redo },
        "-",
        { label: "Read keyframes", run: read },
        { label: "Back to Smooth", kbd: "Double-click", run: function () { F.setPreset("smooth"); } }
      ]);
      return;
    }
    openMenu(e, [
      { label: "Undo", kbd: mod + "+Z", disabled: !hist.length, run: undo },
      { label: "Redo", kbd: mod + "+Shift+Z", disabled: !fut.length, run: redo },
      "-",
      { label: "Reverse curve", run: function () { setCurve(C.reverse(snapshot())); } },
      "-",
      { label: "Copy as Bezier", run: function () { copyText(C.toBezierText(snapshot())); } },
      { label: "Copy as CSS", run: function () { copyText(C.toCSS(snapshot())); } },
      { label: "Paste curve", kbd: mod + "+V", run: pasteFromMenu },
      "-",
      { label: "Apply ease in only", kbd: "Shift+click", run: function () { apply("in", "ask"); } },
      { label: "Apply ease out only", kbd: alt + "+click", run: function () { apply("out", "ask"); } }
    ]);
  });

  document.addEventListener("contextmenu", function (e) {
    if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault();
  });
  document.addEventListener("pointerdown", function (e) {
    if (!menu.contains(e.target)) closeMenu();
  });
  window.addEventListener("blur", closeMenu);

  /* ---------- Toast ---------- */
  var toastTimer = null;
  var toastAction = null;

  function toast(text, opts) {
    opts = opts || {};
    var el = $("toast");
    $("ttext").textContent = text;
    el.classList.toggle("warn", !!opts.warn);
    el.classList.toggle("act", !!opts.action);
    $("tact").textContent = opts.action || "";
    toastAction = opts.run || null;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("on"); toastAction = null; }, opts.action ? 5000 : text === "Copied" ? 1000 : 2600);
  }

  $("tact").addEventListener("click", function () {
    var run = toastAction;
    $("toast").classList.remove("on");
    toastAction = null;
    if (run) run();
  });

  /* ---------- Settings view ---------- */
  function setSwitch(id, on) {
    var el = $(id);
    el.classList.toggle("on", on);
    el.setAttribute("aria-checked", on ? "true" : "false");
  }

  function applyReduce() {
    ak.classList.toggle("reduce", settings.reduce);
  }

  function toggleSettings() {
    setOpen = !setOpen;
    closeMenu();
    closeSave();
    $("gear").classList.toggle("on", setOpen);
    ak.classList.toggle("setopen", setOpen);
    var show = setOpen ? $("set") : $("body");
    var hide = setOpen ? $("body") : $("set");
    var swap = function () {
      hide.style.display = "none";
      show.style.display = "flex";
      show.style.opacity = "0";
      show.style.transform = "translateY(6px)";
      requestAnimationFrame(function () {
        show.style.opacity = "1";
        show.style.transform = "none";
        layout();
      });
    };
    if (settings.reduce) {
      hide.style.display = "none";
      show.style.display = "flex";
      show.style.opacity = "1";
      show.style.transform = "none";
      layout();
    } else {
      hide.style.opacity = "0";
      hide.style.transform = "translateY(6px)";
      setTimeout(swap, 180);
    }
    ui();
  }

  $("gear").addEventListener("click", toggleSettings);

  [["snap", "snap"], ["auto", "auto"], ["reduce", "reduce"]].forEach(function (pair) {
    $(pair[0]).addEventListener("click", function () {
      settings[pair[1]] = !settings[pair[1]];
      setSwitch(pair[0], settings[pair[1]]);
      if (pair[1] === "reduce") applyReduce();
      saveSettings();
    });
  });

  /* Background photo */
  var hasImg = false;

  function bgApply() {
    $("bg").style.opacity = hasImg ? String(settings.op / 100) : "0";
    $("bg").style.filter = "blur(" + settings.bl + "px)";
    $("scrim").style.opacity = hasImg ? "1" : "0";
  }

  function setImage(url, persist) {
    $("bg").style.backgroundImage = 'url("' + url.replace(/\s+/g, "") + '")';
    hasImg = true;
    settings.bg = true;
    if (persist) {
      if (!B.saveImage(url)) toast("Couldn't save the photo.", { warn: true });
      saveSettings();
    }
    bgApply();
  }

  function downscale(dataUrl) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1600 / Math.max(im.width, im.height));
        var cv = document.createElement("canvas");
        cv.width = Math.round(im.width * k);
        cv.height = Math.round(im.height * k);
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL("image/jpeg", 0.9));
      };
      im.onerror = reject;
      im.src = dataUrl;
    });
  }

  function useImageData(dataUrl) {
    downscale(dataUrl).then(function (small) { setImage(small, true); }, function () {
      toast("That image couldn't be loaded.", { warn: true });
    });
  }

  $("pick").addEventListener("click", function () {
    if (B.isCEP) {
      var path = B.chooseFile("Choose a photo", ["jpg", "jpeg", "png", "webp"]);
      if (!path) return;
      var b64 = B.readFile(path, true);
      if (!b64) { toast("That image couldn't be loaded.", { warn: true }); return; }
      var ext = (path.split(".").pop() || "").toLowerCase();
      var mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
      useImageData("data:" + mime + ";base64," + b64);
      return;
    }
    $("file").click();
  });

  $("file").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { useImageData(String(rd.result)); };
    rd.readAsDataURL(f);
    e.target.value = "";
  });

  $("rm").addEventListener("click", function () {
    hasImg = false;
    settings.bg = false;
    B.removeImage();
    saveSettings();
    bgApply();
  });

  /* Big sliders: drag, arrow keys (Shift = 10), double-click = default */
  var SLIDERS = { op: { min: 0, max: 100, unit: " %", def: 60 }, bl: { min: 0, max: 40, unit: " px", def: 12 } };

  function paintSlider(id) {
    var s = SLIDERS[id];
    var p = (settings[id] - s.min) / (s.max - s.min) * 100;
    var el = $(id);
    /* The knob (22 px) travels inside the track, so it never sticks out at 0 or 100 %. */
    el.querySelector(".fi").style.width = "calc(" + p + "% + " + (11 - p * 0.22) + "px)";
    el.querySelector(".th").style.left = "calc(" + p + "% - " + (p * 0.22) + "px)";
    el.setAttribute("aria-valuenow", settings[id]);
    $(id + "v").textContent = settings[id] + s.unit;
    bgApply();
  }

  Object.keys(SLIDERS).forEach(function (id) {
    var el = $(id);
    var s = SLIDERS[id];
    var active = false;
    var setFrom = function (e) {
      var r = el.getBoundingClientRect();
      var t = Math.max(0, Math.min(1, (e.clientX - r.left - 11) / (r.width - 22)));
      settings[id] = Math.round(s.min + t * (s.max - s.min));
      paintSlider(id);
    };
    el.addEventListener("pointerdown", function (e) { active = true; el.setPointerCapture(e.pointerId); setFrom(e); });
    el.addEventListener("pointermove", function (e) { if (active) setFrom(e); });
    el.addEventListener("pointerup", function () { active = false; saveSettings(); });
    el.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") settings[id] = Math.min(s.max, settings[id] + step);
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") settings[id] = Math.max(s.min, settings[id] - step);
      else return;
      e.preventDefault();
      paintSlider(id);
      saveSettings();
    });
    el.addEventListener("dblclick", function () { settings[id] = s.def; paintSlider(id); saveSettings(); });
  });

  /* ---------- Mini mode arrows ---------- */
  function step(dir) {
    if (keys4) { F.step(dir); return; }
    var list = all();
    var k = C.key(snapshot());
    var i = -1;
    list.forEach(function (x, j) { if (C.key(x.bezier) === k) i = j; });
    if (i < 0) i = dir > 0 ? -1 : 0;
    var n = (i + dir + list.length) % list.length;
    setCurve(list[n].bezier);
  }
  $("prev").addEventListener("click", function () { step(-1); });
  $("next").addEventListener("click", function () { step(1); });

  /* ---------- Keyboard ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeMenu();
      closePrompt();
      closeSave();
      return;
    }
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    if (!isMod(e)) return;
    var key = e.key.toLowerCase();
    var un = keys4 ? F.undo : undo;
    var re = keys4 ? F.redo : redo;
    if (key === "s") {
      e.preventDefault();
      if (keys4) toast("4-key curves can't be saved yet.");
      else openSave({ kind: "save" });
    }
    else if (key === "z" && e.shiftKey) { e.preventDefault(); re(); }
    else if (key === "z") { e.preventDefault(); un(); }
    else if (key === "y" && !B.isMac) { e.preventDefault(); re(); }
  });

  /* ---------- Resizing: a response to the panel size in AE, no UI ---------- */
  function layout() {
    var w = ak.clientWidth - 28;
    var h = ak.clientHeight - 28;
    var head = 40;
    var tiny = w < 190;
    ak.classList.toggle("tiny", tiny);
    var ctrl = 28 + 8 + 40 + 16 + ($("saverow").classList.contains("on") ? 40 : 0) + (tiny ? 30 : 0);
    /* Narrow but tall keeps the library (compact); mini is for panels that are short or extremely narrow */
    var m = (w < 150 || h < 340) ? "mini" : w < 300 ? "compact" : (w >= 460 && w / h >= 1.1) ? "wide" : "stack";
    if (m !== mode) {
      mode = m;
      ["mini", "compact", "wide", "stack"].forEach(function (x) { ak.classList.toggle(x, x === m); });
    }
    if (m === "wide") G = Math.min(h - head - ctrl, w * 0.5);
    else if (m === "mini") G = Math.min(w, h - head - ctrl);
    else G = Math.min(w, h - head - ctrl - 12 - (m === "compact" ? 70 : 110));
    G = Math.max(90, Math.floor(G));
    attrs(svg, { width: G, height: G });
    $("left").style.width = m === "wide" ? (G + 2) + "px" : "100%";
  }

  /* ---------- 4-key mode switch ---------- */
  F = window.AntikFour.create({
    svg: svg,
    bridge: B,
    settings: settings,
    px: function (x) { return px(x); },
    py: function (y) { return py(y); },
    toGraph: function (e) { var p = graphPoint(e); return { x: (p.X - 40) / 160, y: yv(p.Y) }; },
    flash: function (y) { flash(y === 0 ? 0 : y === 1 ? 1 : null); },
    changed: function () { fit(); ui(); },
    layoutChanged: function () { lib(); },
    auto: function () { autoApply(); }
  });

  function setKeys4(on, start) {
    keys4 = on;
    if (!start) {
      settings.keys4 = on;
      saveSettings();
      closeNumbers(false);
    }
    ak.classList.toggle("k4", on);
    $("k2").classList.toggle("on", !on);
    $("k4").classList.toggle("on", on);
    $("k2").setAttribute("aria-pressed", String(!on));
    $("k4").setAttribute("aria-pressed", String(on));
    gridKey = "";
    fit();
    lib();
    /* Show the selected keyframes right away (quietly: no keys selected is fine).
       At start the host script may still be loading, so try once more a moment later. */
    if (on) {
      F.sync();
      if (start) setTimeout(F.sync, 900);
    }
  }
  $("k2").addEventListener("click", function () { if (keys4) setKeys4(false); });
  $("k4").addEventListener("click", function () { if (!keys4) setKeys4(true); });

  /* The user picks keys in AE's timeline, then comes back to the panel:
     follow that selection (a new layout only; the same keys change nothing). */
  var syncing = false;
  document.documentElement.addEventListener("mouseenter", function () {
    if (!keys4 || syncing || F.dragging()) return;
    syncing = true;
    F.sync().then(function () { syncing = false; }, function () { syncing = false; });
  });

  /* ---------- Start ---------- */
  loadSettings();
  loadCollection();
  B.registerKeys();
  setSwitch("snap", settings.snap);
  setSwitch("auto", settings.auto);
  setSwitch("reduce", settings.reduce);
  applyReduce();
  Object.keys(SLIDERS).forEach(paintSlider);
  if (settings.bg) {
    var img = B.loadImage();
    if (img) setImage(img, false);
    else { settings.bg = false; saveSettings(); }
  }
  bgApply();
  setKeys4(settings.keys4, true);
  V.lo = T.lo;
  V.hi = T.hi;
  if (window.ResizeObserver) new ResizeObserver(layout).observe(ak);
  else window.addEventListener("resize", layout);
  layout();
  if (!settings.reduce) drawIn = performance.now();
  requestAnimationFrame(frame);
})();
