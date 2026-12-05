/*
 * Antik formula test for After Effects.
 * Run it from AE (File > Scripts > Run Script File...) or with  AfterFX.exe -r ae-test.jsx
 * It adds a temporary comp, applies curves with host/antik.jsx, compares AE's real values
 * with the expected curve, stores a report in AE's settings and removes the comp again.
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

  var comp = null, solid = null;
  try {
    $.evalFile(File(here.parent.fsName + "/extension/host/antik.jsx"));
    log("Antik host " + antik.version + " in After Effects " + app.version);

    comp = app.project.items.addComp("Antik test", 1000, 1000, 1, 2, 100);
    var layer = comp.layers.addSolid([0.5, 0.5, 0.5], "Antik test solid", 1000, 1000, 1);
    solid = layer.source;
    comp.openInViewer();

    var tr = layer.property("ADBE Transform Group");
    var cases = [
      { name: "Easy Ease", c: [0.33, 0, 0.67, 1], prop: "ADBE Opacity", a: 0, b: 100 },
      { name: "Ease In-Out", c: [0.65, 0, 0.35, 1], prop: "ADBE Opacity", a: 0, b: 100 },
      { name: "Expo Out", c: [0.16, 1, 0.3, 1], prop: "ADBE Rotate Z", a: 0, b: 360 },
      { name: "Velocity", c: [0.85, 0, 0.15, 1], prop: "ADBE Rotate Z", a: 0, b: 360 },
      { name: "Forum test", c: [0.25, 0.1, 0.25, 1], prop: "ADBE Opacity", a: 0, b: 100 },
      { name: "Back Out", c: [0.34, 1.56, 0.64, 1], prop: "ADBE Rotate Z", a: 0, b: 90 },
      { name: "Ease In", c: [0.32, 0, 0.67, 0], prop: "ADBE Rotate Z", a: 10, b: -50 },
      { name: "Position Ease In-Out", c: [0.65, 0, 0.35, 1], prop: "ADBE Position", a: [100, 100], b: [900, 700] }
    ];

    var worst = 0;
    for (var i = 0; i < cases.length; i++) {
      var k = cases[i];
      var p = tr.property(k.prop);
      while (p.numKeys) p.removeKey(1);
      p.setValueAtTime(0, k.a);
      p.setValueAtTime(1, k.b);
      for (var s = 1; s <= p.numKeys; s++) p.setSelectedAtKey(s, true);

      /* Select only this property */
      var sel = comp.selectedProperties;
      for (var j = sel.length - 1; j >= 0; j--) sel[j].selected = false;
      layer.selected = true;
      p.selected = true;
      for (s = 1; s <= p.numKeys; s++) p.setSelectedAtKey(s, true);

      var over = false;
      for (var q = 1; q < 64; q++) { var yy = bez(k.c[1], k.c[3], q / 64); if (yy < 0 || yy > 1) over = true; }
      var res = antik.apply(k.c[0], k.c[1], k.c[2], k.c[3], "both", over, "ask");
      var maxErr = 0;
      var samples = [];
      for (var t = 0.1; t < 0.95; t += 0.1) {
        var v = p.valueAtTime(t, false);
        var got;
        if (v instanceof Array) {
          var dx = v[0] - k.a[0], dy = v[1] - k.a[1];
          var tx = k.b[0] - k.a[0], ty = k.b[1] - k.a[1];
          got = (dx * tx + dy * ty) / (tx * tx + ty * ty);
        } else {
          got = (v - k.a) / (k.b - k.a);
        }
        var want = yAt(k.c, t);
        maxErr = Math.max(maxErr, Math.abs(got - want));
        samples.push(r3(want) + "/" + r3(got));
      }
      worst = Math.max(worst, maxErr);
      var back = antik.read();
      log("");
      log(k.name + " on " + p.name + "  [" + k.c.join(", ") + "]");
      log("  apply: " + res);
      log("  expected/AE at t=0.1..0.9: " + samples.join("  "));
      log("  max error: " + r3(maxErr) + " (" + r3(maxErr * 100) + " % of the move)");
      log("  read back: " + back);
    }

    /* Direction test: only the arrival (ease in) */
    var op = tr.property("ADBE Opacity");
    while (op.numKeys) op.removeKey(1);
    op.setValueAtTime(0, 0);
    op.setValueAtTime(1, 100);
    var sel2 = comp.selectedProperties;
    for (var j2 = sel2.length - 1; j2 >= 0; j2--) sel2[j2].selected = false;
    op.selected = true;
    op.setSelectedAtKey(1, true);
    op.setSelectedAtKey(2, true);
    var outBefore = op.keyOutTemporalEase(1)[0];
    antik.apply(0.33, 0, 0.67, 1, "in", false, "ask");
    var outAfter = op.keyOutTemporalEase(1)[0];
    var inAfter = op.keyInTemporalEase(2)[0];
    log("");
    log("Direction 'in' only: key 1 out unchanged = " + (outBefore.speed === outAfter.speed && outBefore.influence === outAfter.influence) +
      ", key 2 in influence = " + r3(inAfter.influence));

    /* Bounded property with an overshoot curve: must ask */
    log("Overshoot on opacity (ask): " + antik.apply(0.34, 1.56, 0.64, 1, "both", true, "ask"));
    log("Overshoot on opacity (clamp): " + antik.apply(0.34, 1.56, 0.64, 1, "both", true, "clamp"));
    log("Max value of clamped opacity: " + (function () { var m = 0; for (var t2 = 0; t2 <= 1; t2 += 0.02) m = Math.max(m, op.valueAtTime(t2, false)); return r3(m); })());

    log("");
    log("WORST ERROR OVER ALL CURVES: " + r3(worst) + " (" + r3(worst * 100) + " % of the move)");
  } catch (e) {
    log("ERROR: " + e.toString() + " (line " + e.line + ")");
  }

  try { if (comp) comp.remove(); if (solid) solid.remove(); } catch (e2) { log("cleanup: " + e2.toString()); }

  /*
   * Save the report. Writing files needs "Allow Scripts to Write Files" in AE's preferences,
   * so the report goes into AE's own settings (section "Antik") instead, which always works.
   * Read it in "Adobe After Effects <version> Prefs.txt" or with app.settings.getSetting.
   */
  app.settings.saveSetting("Antik", "testReport", report.join(" || "));
  app.preferences.saveToDisk();
})();
