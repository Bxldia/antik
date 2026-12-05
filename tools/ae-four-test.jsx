/*
 * Antik 4-key mode test for After Effects.
 * Run it from AE: File > Scripts > Run Script File...
 * It builds a temporary comp, applies multi-key curves with host/antik.jsx (apply4), compares
 * AE's real values with the curve the panel shows, reads the curves back (read4), stores a report
 * in AE's settings (section "Antik", key "fourReport") and removes the comp again.
 */
(function () {
  var here = File($.fileName).parent;
  var report = [];
  function log(s) { report.push(s); }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function json(s) { return eval("(" + s + ")"); }

  /* The curve as the panel draws it: layout L (x, y) and handles h = [inI, inS, outI, outS] per key */
  function cub(a, b, c, d, t) { var m = 1 - t; return a * m * m * m + 3 * b * t * m * m + 3 * c * t * t * m + d * t * t * t; }
  function yAt(L, h, x) {
    var i = 0;
    while (i < L.n - 2 && x > L.x[i + 1]) i++;
    var w = L.x[i + 1] - L.x[i];
    var ox = L.x[i] + h[4 * i + 2] * w, oy = L.y[i] + h[4 * i + 3] * h[4 * i + 2] * w;
    var k = i + 1;
    var ix = L.x[k] - h[4 * k] * w, iy = L.y[k] - h[4 * k + 1] * h[4 * k] * w;
    var lo = 0, hi = 1, t = 0.5;
    for (var j = 0; j < 40; j++) { t = (lo + hi) / 2; if (cub(L.x[i], ox, ix, L.x[k], t) < x) lo = t; else hi = t; }
    return cub(L.y[i], oy, iy, L.y[k], t);
  }

  var comp = null, solid = null;
  function only(p, keys) {
    var sel = comp.selectedProperties;
    for (var j = sel.length - 1; j >= 0; j--) sel[j].selected = false;
    for (var L = 1; L <= comp.numLayers; L++) comp.layer(L).selected = false;
    p.propertyGroup(p.propertyDepth).selected = true;
    p.selected = true;
    for (var s = 1; s <= p.numKeys; s++) p.setSelectedAtKey(s, false);
    for (var k = 0; k < keys.length; k++) p.setSelectedAtKey(keys[k], true);
  }
  function reset(p, times, values) {
    while (p.numKeys) p.removeKey(1);
    for (var i = 0; i < times.length; i++) p.setValueAtTime(times[i], values[i]);
  }
  /* progress of value v from a (graph y = 0) to b (graph y = 1), projected for arrays */
  function prog(v, a, b) {
    if (!(v instanceof Array)) return (v - a) / (b - a);
    var num = 0, den = 0;
    for (var d = 0; d < a.length; d++) { num += (v[d] - a[d]) * (b[d] - a[d]); den += (b[d] - a[d]) * (b[d] - a[d]); }
    return num / den;
  }
  function check(label, p, L, h, t0, t1, a, b, getter) {
    var maxErr = 0, worst = "";
    for (var q = 1; q < 100; q++) {
      var x = q / 100;
      var t = t0 + x * (t1 - t0);
      var v = getter ? getter(t) : p.valueAtTime(t, false);
      var got = prog(v, a, b), want = yAt(L, h, x);
      var e = Math.abs(got - want);
      if (e > maxErr) { maxErr = e; worst = "x " + x + ": want " + r3(want) + " got " + r3(got); }
    }
    log(label + ": max error " + r3(maxErr * 100) + " %" + (maxErr > 0.002 ? "  <-- FAIL" : "  ok") + "  (" + worst + ")");
    return maxErr;
  }
  function roundTrip(label, h) {
    var r = json(antik.read4());
    if (!r.ok) { log(label + " read4: " + r.error + "  <-- FAIL"); return; }
    var maxD = 0;
    for (var i = 0; i < h.length; i++) {
      /* the outer sides of the first and last key don't exist */
      if (i < 2 || i >= h.length - 2) continue;
      maxD = Math.max(maxD, Math.abs(r.h[i] - h[i]));
    }
    log(label + " read4: max difference " + r3(maxD) + (maxD > 0.002 ? "  <-- FAIL" : "  ok") + "  (" + r.prop + ", " + r.n + " keys)");
  }

  /* Handle sets: [inI, inS, outI, outS] per key */
  var HOLD = [0.33, 0, 0.45, 0, 0.33, 0.8, 0.33, 0.8, 0.33, -0.5, 0.33, -0.5, 0.6, 0, 0.33, 0];
  var RAMP = [0.33, 0, 0.5, 0, 0.4, 0.5, 0.3, 0.5, 0.25, 0.7, 0.45, 0.7, 0.5, 0, 0.33, 0];
  var BROKEN = [0.33, 0, 0.2, 2.5, 0.6, 0.1, 0.5, 1.2, 0.3, 0, 0.7, 0.4, 0.9, 1.5, 0.33, 0];

  try {
    $.evalFile(File(here.parent.fsName + "/extension/host/antik.jsx"));
    log("Antik host " + antik.version + " in After Effects " + app.version);
    comp = app.project.items.addComp("Antik 4-key test", 1000, 1000, 1, 4, 100);
    var layer = comp.layers.addSolid([0.5, 0.5, 0.5], "Antik 4-key solid", 1000, 1000, 1);
    solid = layer.source;
    comp.openInViewer();
    var tr = layer.property("ADBE Transform Group");
    var L, r;

    /* 1. Rotation, ramp with uneven timing */
    var rot = tr.property("ADBE Rotate Z");
    reset(rot, [0, 0.4, 1.4, 2], [0, 90, 180, 360]);
    only(rot, [1, 2, 3, 4]);
    L = json(antik.layout4());
    log("1 rotation layout: x " + L.x.join(",") + "  y " + L.y.join(","));
    log("1 rotation apply: " + antik.apply4(RAMP, "ask"));
    check("1 rotation ramp", rot, L, RAMP, 0, 2, 0, 360);
    roundTrip("1 rotation", RAMP);

    /* 2. Same keys, broken (unlinked) handles */
    log("2 rotation broken apply: " + antik.apply4(BROKEN, "ask"));
    check("2 rotation broken", rot, L, BROKEN, 0, 2, 0, 360);
    roundTrip("2 rotation broken", BROKEN);

    /* 3. Scale: zoom in, hold, zoom out (flat middle segment, overshoot into the hold) */
    var sc = tr.property("ADBE Scale");
    reset(sc, [0, 0.5, 1.5, 2], [[100, 100, 100], [150, 150, 100], [150, 150, 100], [100, 100, 100]]);
    only(sc, [1, 2, 3, 4]);
    L = json(antik.layout4());
    log("3 scale layout: x " + L.x.join(",") + "  y " + L.y.join(","));
    log("3 scale apply: " + antik.apply4(HOLD, "ask"));
    check("3 scale in-hold-out", sc, L, HOLD, 0, 2, [100, 100, 100], [150, 150, 100]);
    roundTrip("3 scale", HOLD);

    /* 4. Position (spatial) on a straight line, straight path */
    var pos = tr.property("ADBE Position");
    reset(pos, [0, 1, 1.5, 3], [[100, 100, 0], [300, 200, 0], [500, 300, 0], [900, 500, 0]]);
    for (var s = 1; s <= 4; s++) pos.setSpatialTangentsAtKey(s, [0, 0, 0], [0, 0, 0]);
    only(pos, [1, 2, 3, 4]);
    L = json(antik.layout4());
    log("4 position apply: " + antik.apply4(RAMP, "ask"));
    check("4 position ramp", pos, L, RAMP, 0, 3, [100, 100, 0], [900, 500, 0]);
    roundTrip("4 position", RAMP);

    /* 5. Opacity in-hold-out with overshoot: must ask, then clamp keeps it inside 0..100 */
    var op = tr.property("ADBE Opacity");
    reset(op, [0, 0.5, 1.5, 2], [0, 100, 100, 0]);
    only(op, [1, 2, 3, 4]);
    var ask = antik.apply4(HOLD, "ask");
    log("5 opacity ask: " + ask + (ask.indexOf("bounded") > 0 ? "  ok" : "  <-- FAIL"));
    log("5 opacity clamp: " + antik.apply4(HOLD, "clamp"));
    var top = -1;
    for (var q = 0; q <= 200; q++) top = Math.max(top, op.valueAtTime(q / 100, false));
    log("5 opacity highest value " + r3(top) + (top <= 100.0001 ? "  ok" : "  <-- FAIL"));
    log("5 opacity skip: " + antik.apply4(HOLD, "skip"));

    /* 6. Five keys (n = 5) */
    reset(rot, [0, 0.5, 1, 1.5, 2], [0, 100, 50, 200, 360]);
    only(rot, [1, 2, 3, 4, 5]);
    L = json(antik.layout4());
    var H5 = [0.33, 0, 0.4, 0, 0.33, 0, 0.33, 0, 0.3, -0.4, 0.3, -0.4, 0.3, 0.9, 0.3, 0.9, 0.5, 0, 0.33, 0];
    log("6 five keys apply: " + antik.apply4(H5, "ask"));
    var lo = 0, hi = 360;
    check("6 five keys", rot, L, H5, 0, 2, lo, hi);
    roundTrip("6 five keys", H5);

    /* 7. Wrong selections */
    only(rot, [1, 2]);
    log("7 two keys: " + antik.apply4(RAMP, "ask"));
    only(rot, [1, 2, 4, 5]);
    log("7 gap in the run: " + antik.apply4(RAMP, "ask"));
    reset(sc, [0, 1, 2, 3], [[100, 100, 100], [100, 100, 100], [100, 100, 100], [100, 100, 100]]);
    only(sc, [1, 2, 3, 4]);
    var same = antik.apply4(RAMP, "ask");
    log("7 all same value: " + same + (same.indexOf("flat4") > 0 ? "  ok" : "  <-- FAIL"));

    /* 8. Mask path (shape): 4 keys */
    var mask = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
    var mp = mask.property("ADBE Mask Shape");
    var shp = function (x) { var s = new Shape(); s.vertices = [[x, 100], [x + 100, 100], [x + 100, 200]]; s.closed = true; return s; };
    reset(mp, [0, 1, 2, 3], [shp(100), shp(400), shp(500), shp(900)]);
    only(mp, [1, 2, 3, 4]);
    L = json(antik.layout4());
    log("8 mask path apply: " + antik.apply4(RAMP, "ask"));
    /* paths move "one step per segment": graph y = key index / 3 */
    check("8 mask path (vertex x)", mp, L, RAMP, 0, 3, 100, 900, function (t) {
      var x = mp.valueAtTime(t, false).vertices[0][0];
      /* map the real vertex x back to "steps": linear inside each segment */
      var ks = [100, 400, 500, 900];
      for (var i = 0; i < 3; i++) if (x <= ks[i + 1] || i === 2) return 100 + 800 * (i + (x - ks[i]) / (ks[i + 1] - ks[i])) / 3;
    });
    roundTrip("8 mask path", RAMP);

    /* 9. One AE undo removes the whole apply */
    reset(rot, [0, 0.4, 1.4, 2], [0, 90, 180, 360]);
    only(rot, [1, 2, 3, 4]);
    var before = rot.keyOutTemporalEase(2)[0].influence;
    antik.apply4(BROKEN, "ask");
    app.executeCommand(16);
    var after = rot.keyOutTemporalEase(2)[0].influence;
    log("9 undo: influence before " + r3(before) + " after undo " + r3(after) + (Math.abs(before - after) < 1e-6 ? "  ok" : "  <-- FAIL"));
  } catch (e) {
    log("ERROR: " + e.toString() + " (line " + e.line + ")");
  }
  try {
    if (comp) comp.remove();
    if (solid) { var folder = solid.parentFolder; solid.remove(); if (folder && folder !== app.project.rootFolder && folder.numItems === 0) folder.remove(); }
  } catch (e2) { log("cleanup: " + e2.toString()); }
  app.settings.saveSetting("Antik", "fourReport", report.join(" || "));
  app.preferences.saveToDisk();
  alert("Antik 4-key test done (" + report.length + " lines).");
})();
