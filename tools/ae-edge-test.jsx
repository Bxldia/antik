/*
 * Antik edge-case test for After Effects (bug hunt).
 * Run it from AE: File > Scripts > Run Script File...
 * It builds a temporary comp, applies curves with host/antik.jsx to unusual properties,
 * compares AE's real values with the expected curve, stores a report in AE's settings
 * (section "Antik", key "edgeReport") and removes the comp again.
 */
(function () {
  var here = File($.fileName).parent;
  var report = [];
  function log(s) { report.push(s); }
  function bez(a, b, s) { var m = 1 - s; return 3 * a * s * m * m + 3 * b * s * s * m + s * s * s; }
  function yAt(c, t) {
    var lo = 0, hi = 1, s = t;
    for (var i = 0; i < 40; i++) { s = (lo + hi) / 2; if (bez(c[0], c[2], s) < t) lo = s; else hi = s; }
    return bez(c[1], c[3], s);
  }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function overshoots(c) { for (var q = 1; q < 64; q++) { var y = bez(c[1], c[3], q / 64); if (y < -0.0005 || y > 1.0005) return true; } return false; }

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
  /* progress of value v between a and b, projected for arrays */
  function prog(v, a, b) {
    if (!(v instanceof Array)) return (v - a) / (b - a);
    var num = 0, den = 0;
    for (var d = 0; d < v.length; d++) { num += (v[d] - a[d]) * (b[d] - a[d]); den += (b[d] - a[d]) * (b[d] - a[d]); }
    return num / den;
  }
  function check(label, p, c, t0, t1, a, b, getter) {
    var maxErr = 0, out = [];
    for (var t = 0.1; t < 0.95; t += 0.1) {
      var v = getter ? getter(t0 + t * (t1 - t0)) : p.valueAtTime(t0 + t * (t1 - t0), false);
      var got = prog(v, a, b), want = yAt(c, t);
      maxErr = Math.max(maxErr, Math.abs(got - want));
      out.push(r3(want) + "/" + r3(got));
    }
    log(label + ": max error " + r3(maxErr * 100) + " %" + (maxErr > 0.01 ? "  <-- FAIL" : "  ok") + "   " + out.join(" "));
    return maxErr;
  }

  try {
    $.evalFile(File(here.parent.fsName + "/extension/host/antik.jsx"));
    log("Antik host " + antik.version + " in After Effects " + app.version);
    comp = app.project.items.addComp("Antik edge test", 1000, 1000, 1, 4, 100);
    var layer = comp.layers.addSolid([0.5, 0.5, 0.5], "Antik edge solid", 1000, 1000, 1);
    solid = layer.source;
    comp.openInViewer();
    var tr = layer.property("ADBE Transform Group");
    var EIO = [0.65, 0, 0.35, 1], EXPO = [0.16, 1, 0.3, 1], BACK = [0.34, 1.56, 0.64, 1];

    /* 1. Scale: one dimension changes, the others stay */
    var sc = tr.property("ADBE Scale");
    reset(sc, [0, 1], [[100, 100, 100], [200, 100, 100]]);
    only(sc, [1, 2]);
    log("1 scale apply: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask"));
    check("1 scale Expo Out", sc, EXPO, 0, 1, [100, 100, 100], [200, 100, 100]);

    /* 2. Color (Fill effect): red stays 0, green goes 0 -> 1 */
    var fill = layer.property("ADBE Effect Parade").addProperty("ADBE Fill");
    var col = fill.property("ADBE Fill-0002");
    reset(col, [0, 1], [[0, 0, 1, 1], [0, 1, 0, 1]]);
    only(col, [1, 2]);
    log("2 color apply: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask") +
      "  ease dims " + col.keyOutTemporalEase(1).length);
    check("2 color Expo Out (red flat)", col, EXPO, 0, 1, [0, 0, 1, 1], [0, 1, 0, 1]);
    log("2 color read: " + antik.read());

    /* 3. Slider control: Back Out overshoot. Does it ask although the slider can go far beyond? */
    var sl = layer.property("ADBE Effect Parade").addProperty("ADBE Slider Control").property("ADBE Slider Control-0001");
    log("3 slider hasMin " + sl.hasMin + " hasMax " + sl.hasMax + (sl.hasMin ? " min " + sl.minValue + " max " + sl.maxValue : ""));
    reset(sl, [0, 1], [0, 100]);
    only(sl, [1, 2]);
    log("3 slider Back Out (ask): " + antik.apply(BACK[0], BACK[1], BACK[2], BACK[3], "both", true, "ask"));

    /* 4. Opacity 20 -> 60 with Back Out: overshoot stays inside 0..100, still asks? */
    var op = tr.property("ADBE Opacity");
    reset(op, [0, 1], [20, 60]);
    only(op, [1, 2]);
    log("4 opacity 20->60 Back Out (ask): " + antik.apply(BACK[0], BACK[1], BACK[2], BACK[3], "both", true, "ask"));
    reset(op, [0, 1], [0, 100]);
    only(op, [1, 2]);
    log("4b opacity 0->100 Back Out (ask, must ask): " + antik.apply(BACK[0], BACK[1], BACK[2], BACK[3], "both", true, "ask"));

    /* 5. Three keys selected = two segments, second one going down */
    var rot = tr.property("ADBE Rotate Z");
    reset(rot, [0, 1, 2], [0, 90, -30]);
    only(rot, [1, 2, 3]);
    log("5 two segments: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask"));
    check("5 segment 1", rot, EIO, 0, 1, 0, 90);
    check("5 segment 2", rot, EIO, 1, 2, 90, -30);

    /* 6. Keys 1 and 3 selected (not next to each other) */
    only(rot, [1, 3]);
    log("6 non-adjacent keys: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask"));

    /* 7. Hold keyframe in the middle */
    reset(rot, [0, 1, 2], [0, 90, 180]);
    rot.setInterpolationTypeAtKey(2, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
    only(rot, [2, 3]);
    log("7 read hold: " + antik.read());
    log("7 apply after hold: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask"));
    check("7 hold segment now eased", rot, EIO, 1, 2, 90, 180);

    /* 8. Same value on both keys */
    reset(rot, [0, 1], [45, 45]);
    only(rot, [1, 2]);
    log("8 flat apply: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask") + "  read: " + antik.read());

    /* 9. 3D position */
    layer.threeDLayer = true;
    var pos = tr.property("ADBE Position");
    reset(pos, [0, 1], [[0, 0, 0], [300, 400, 1200]]);
    only(pos, [1, 2]);
    log("9 3D position: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask"));
    check("9 3D position Expo Out", pos, EXPO, 0, 1, [0, 0, 0], [300, 400, 1200]);
    log("9 read: " + antik.read());

    /* 10. Position with three keys, middle one roving */
    reset(pos, [0, 1, 2], [[0, 0, 0], [500, 0, 0], [500, 500, 0]]);
    try { pos.setRovingAtKey(2, true); } catch (er) { log("10 roving not set: " + er); }
    only(pos, [1, 2, 3]);
    log("10 roving apply: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask"));
    layer.threeDLayer = false;

    /* 11. Separate dimensions: X position */
    pos = tr.property("ADBE Position");
    pos.dimensionsSeparated = true;
    var px = tr.property("ADBE Position_0");
    reset(px, [0, 1], [100, 900]);
    only(px, [1, 2]);
    log("11 X position Back Out: " + antik.apply(BACK[0], BACK[1], BACK[2], BACK[3], "both", true, "ask"));
    check("11 X position Back Out", px, BACK, 0, 1, 100, 900);
    pos.dimensionsSeparated = false;

    /* 12. Mask path: skipped? And would AE accept a curve on it? */
    var mask = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
    var mp = mask.property("ADBE Mask Shape");
    var s1 = new Shape(); s1.vertices = [[0, 0], [100, 0], [100, 100], [0, 100]]; s1.closed = true;
    var s2 = new Shape(); s2.vertices = [[0, 0], [900, 0], [900, 100], [0, 100]]; s2.closed = true;
    reset(mp, [0, 1], [s1, s2]);
    only(mp, [1, 2]);
    log("12 mask path apply: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask") +
      "  ease dims " + mp.keyOutTemporalEase(1).length);
    var vx = function (t) { return mp.valueAtTime(t, false).vertices[1][0]; };
    check("12 mask path via Antik (Ease In-Out)", mp, EIO, 0, 1, 100, 900, vx);
    log("12 mask path read: " + antik.read());
    log("12 mask path Expo Out: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask"));
    check("12 mask path Expo Out", mp, EXPO, 0, 1, 100, 900, vx);

    /* 13. Undo: one Ctrl+Z removes the whole apply */
    reset(rot, [0, 1], [0, 90]);
    only(rot, [1, 2]);
    var before = rot.keyOutTemporalEase(1)[0].influence;
    antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask");
    var after = rot.keyOutTemporalEase(1)[0].influence;
    app.executeCommand(16); /* Edit > Undo */
    var undone = rot.keyOutTemporalEase(1)[0].influence;
    log("13 undo: influence before " + r3(before) + ", after apply " + r3(after) + ", after one undo " + r3(undone));

    /* 14. Two layers at once */
    var l2 = comp.layers.addSolid([0.2, 0.2, 0.2], "Antik edge solid 2", 1000, 1000, 1);
    var r2 = l2.property("ADBE Transform Group").property("ADBE Rotate Z");
    reset(rot, [0, 1], [0, 90]);
    reset(r2, [0, 1], [0, 180]);
    var selx = comp.selectedProperties;
    for (var z = selx.length - 1; z >= 0; z--) selx[z].selected = false;
    layer.selected = true; l2.selected = true;
    rot.selected = true; r2.selected = true;
    rot.setSelectedAtKey(1, true); rot.setSelectedAtKey(2, true);
    r2.setSelectedAtKey(1, true); r2.setSelectedAtKey(2, true);
    log("14 two layers: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask"));
    check("14 layer 1", rot, EXPO, 0, 1, 0, 90);
    check("14 layer 2", r2, EXPO, 0, 1, 0, 180);
    l2.remove();

    /* 15. Curve with x1 = 0 and y1 > 0 (vertical start) */
    var V0 = [0, 0.5, 0.5, 1];
    reset(rot, [0, 1], [0, 90]);
    only(rot, [1, 2]);
    log("15 x1=0 apply: " + antik.apply(V0[0], V0[1], V0[2], V0[3], "both", false, "ask"));
    check("15 x1=0", rot, V0, 0, 1, 0, 90);
    log("15 read: " + antik.read());

    /* 16. Short segment: keys one frame apart */
    reset(rot, [0, 0.01], [0, 90]);
    only(rot, [1, 2]);
    log("16 one frame apart: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask") + "  read: " + antik.read());

    /* 18. Shape layer path */
    var shl = comp.layers.addShape();
    var grp = shl.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
    var sp = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape");
    reset(sp, [0, 1], [s1, s2]);
    only(sp, [1, 2]);
    log("18 shape path apply: " + antik.apply(EXPO[0], EXPO[1], EXPO[2], EXPO[3], "both", false, "ask"));
    check("18 shape path Expo Out", sp, EXPO, 0, 1, 100, 900, function (t) { return sp.valueAtTime(t, false).vertices[1][0]; });
    log("18 shape path read: " + antik.read());
    shl.remove();

    /* 17. Text: source text keys are not numeric */
    var tl = comp.layers.addText("Antik");
    var st = tl.property("ADBE Text Properties").property("ADBE Text Document");
    reset(st, [0, 1], ["A", "B"]);
    only(st, [1, 2]);
    log("17 source text: " + antik.apply(EIO[0], EIO[1], EIO[2], EIO[3], "both", false, "ask"));
    tl.remove();
  } catch (e) {
    log("ERROR: " + e.toString() + " (line " + e.line + ")");
  }
  try {
    if (comp) comp.remove();
    if (solid) { var folder = solid.parentFolder; solid.remove(); if (folder && folder !== app.project.rootFolder && folder.numItems === 0) folder.remove(); }
  } catch (e2) { log("cleanup: " + e2.toString()); }
  app.settings.saveSetting("Antik", "edgeReport", report.join(" || "));
  app.preferences.saveToDisk();
  alert("Antik edge test done (" + report.length + " lines).");
})();
