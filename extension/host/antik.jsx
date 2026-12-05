/*
 * Antik host script (ExtendScript, runs inside After Effects).
 * Converts a normalized curve [x1, y1, x2, y2] into keyframe speed/influence and back.
 * ExtendScript is ES3: no JSON object, no Array.indexOf, so results are built by hand.
 */
var antik = (function () {
  "use strict";

  function str(s) {
    return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  }

  function fail(code) {
    return '{"ok":false,"error":' + str(code) + "}";
  }

  function isNumeric(t) {
    return t === PropertyValueType.OneD || t === PropertyValueType.TwoD ||
      t === PropertyValueType.ThreeD || t === PropertyValueType.TwoD_SPATIAL ||
      t === PropertyValueType.ThreeD_SPATIAL || t === PropertyValueType.COLOR;
  }

  function isSpatial(t) {
    return t === PropertyValueType.TwoD_SPATIAL || t === PropertyValueType.ThreeD_SPATIAL;
  }

  /* Mask paths and shape layer paths take a temporal ease too; their speed is measured in "moves per second". */
  function isShape(t) {
    return t === PropertyValueType.SHAPE;
  }

  /* Properties Antik can put a curve on. */
  function canEase(p) {
    return isNumeric(p.propertyValueType) || isShape(p.propertyValueType);
  }

  /* Lowest and highest progress the curve reaches (0..1 unless it overshoots). */
  function curveRange(y1, y2) {
    var lo = 0, hi = 1;
    for (var i = 1; i < 64; i++) {
      var s = i / 64, m = 1 - s;
      var y = 3 * y1 * s * m * m + 3 * y2 * s * s * m + s * s * s;
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return { lo: lo, hi: hi };
  }

  /* True if the curve would push a bounded property (opacity, a slider ...) past its limits on any selected segment. */
  function leavesBounds(p, r) {
    if (!isNumeric(p.propertyValueType) || !(p.hasMin || p.hasMax)) return false;
    var starts = segmentStarts(p);
    var eps = 1e-6;
    for (var s = 0; s < starts.length; s++) {
      var va = p.keyValue(starts[s]);
      var vb = p.keyValue(starts[s] + 1);
      if (!(va instanceof Array)) { va = [va]; vb = [vb]; }
      for (var d = 0; d < va.length; d++) {
        var lo = va[d] + Math.min(r.lo * (vb[d] - va[d]), r.hi * (vb[d] - va[d]));
        var hi = va[d] + Math.max(r.lo * (vb[d] - va[d]), r.hi * (vb[d] - va[d]));
        if (p.hasMin && lo < p.minValue - eps) return true;
        if (p.hasMax && hi > p.maxValue + eps) return true;
      }
    }
    return false;
  }

  function activeComp() {
    var item = app.project ? app.project.activeItem : null;
    return item instanceof CompItem ? item : null;
  }

  /* Properties with at least two selected keyframes. */
  function keyedProps(comp) {
    var out = [];
    var sel = comp.selectedProperties;
    for (var i = 0; i < sel.length; i++) {
      var p = sel[i];
      if (p.propertyType === PropertyType.PROPERTY && p.numKeys > 1 && p.selectedKeys.length > 1) {
        out.push(p);
      }
    }
    return out;
  }

  /* First key of every segment whose two keys are both selected and next to each other. */
  function segmentStarts(p) {
    var k = p.selectedKeys;
    var out = [];
    for (var i = 0; i < k.length - 1; i++) {
      if (k[i + 1] === k[i] + 1) out.push(k[i]);
    }
    return out;
  }

  /* Value change per ease dimension between key a and key b. */
  function deltas(p, a, b, n) {
    var out = [];
    var d;
    if (isShape(p.propertyValueType)) {
      out.push(1);
      return out;
    }
    var va = p.keyValue(a);
    var vb = p.keyValue(b);
    if (p.propertyValueType === PropertyValueType.COLOR) {
      /* AE measures colour speed as the RGBA distance in 0..255 steps (tested in AE 2026) */
      var c2 = 0;
      for (d = 0; d < va.length; d++) c2 += (vb[d] - va[d]) * (vb[d] - va[d]);
      out.push(Math.sqrt(c2) * 255);
      return out;
    }
    if (isSpatial(p.propertyValueType)) {
      var sum = 0;
      for (d = 0; d < va.length; d++) sum += (vb[d] - va[d]) * (vb[d] - va[d]);
      out.push(Math.sqrt(sum));
      return out;
    }
    for (d = 0; d < n; d++) {
      out.push(va instanceof Array ? vb[d] - va[d] : vb - va);
    }
    return out;
  }

  function clampInfluence(v) {
    return Math.max(0.1, Math.min(100, v));
  }

  /*
   * antik.apply(x1, y1, x2, y2, direction, overshoots, policy)
   * direction: "both" | "in" (only the arrival, incoming ease of the later key) | "out" (only the start)
   * overshoots: true if the curve leaves 0..1 (computed in the panel)
   * policy: "ask" | "clamp" | "skip" for properties with fixed bounds such as opacity
   */
  function apply(x1, y1, x2, y2, direction, overshoots, policy) {
    var comp = activeComp();
    if (!comp) return fail("noComp");
    var props = keyedProps(comp);
    if (!props.length) return fail("noKeys");

    var i, p;
    var range = curveRange(y1, y2);
    if (overshoots && policy === "ask") {
      var bounded = [];
      for (i = 0; i < props.length; i++) {
        p = props[i];
        if (leavesBounds(p, range)) bounded.push(str(p.name));
      }
      if (bounded.length) {
        return '{"ok":false,"error":"bounded","props":[' + bounded.join(",") + "]}";
      }
    }

    var segments = 0;
    var skipped = 0;
    var spatialOvershoot = false;

    app.beginUndoGroup("Antik: Apply curve");
    try {
      for (i = 0; i < props.length; i++) {
        p = props[i];
        if (!canEase(p)) {
          skipped++;
          continue;
        }
        var cy1 = y1;
        var cy2 = y2;
        if (overshoots && leavesBounds(p, range)) {
          if (policy === "skip") {
            skipped++;
            continue;
          }
          if (policy === "clamp") {
            cy1 = Math.max(0, Math.min(1, y1));
            cy2 = Math.max(0, Math.min(1, y2));
          }
        }
        var spatial = isSpatial(p.propertyValueType);
        if (spatial && overshoots) spatialOvershoot = true;

        var starts = segmentStarts(p);
        for (var s = 0; s < starts.length; s++) {
          var a = starts[s];
          var b = a + 1;
          var dt = p.keyTime(b) - p.keyTime(a);
          if (dt <= 0) continue;
          var n = p.keyOutTemporalEase(a).length;
          var dv = deltas(p, a, b, n);

          var outX = Math.max(0.001, x1);
          var inX = Math.max(0.001, 1 - x2);
          var outEase = [];
          var inEase = [];
          for (var d = 0; d < n; d++) {
            var avg = dv[d] / dt;
            var outSpeed = (cy1 / outX) * avg;
            var inSpeed = ((1 - cy2) / inX) * avg;
            if (spatial) {
              outSpeed = Math.max(0, outSpeed);
              inSpeed = Math.max(0, inSpeed);
            }
            outEase.push(new KeyframeEase(outSpeed, clampInfluence(outX * 100)));
            inEase.push(new KeyframeEase(inSpeed, clampInfluence(inX * 100)));
          }

          if (direction !== "in") {
            try { p.setTemporalContinuousAtKey(a, false); p.setTemporalAutoBezierAtKey(a, false); } catch (e1) { /* not supported */ }
            p.setInterpolationTypeAtKey(a, p.keyInInterpolationType(a), KeyframeInterpolationType.BEZIER);
            p.setTemporalEaseAtKey(a, p.keyInTemporalEase(a), outEase);
          }
          if (direction !== "out") {
            try { p.setTemporalContinuousAtKey(b, false); p.setTemporalAutoBezierAtKey(b, false); } catch (e2) { /* not supported */ }
            p.setInterpolationTypeAtKey(b, KeyframeInterpolationType.BEZIER, p.keyOutInterpolationType(b));
            p.setTemporalEaseAtKey(b, inEase, p.keyOutTemporalEase(b));
          }
          segments++;
        }
      }
    } catch (err) {
      app.endUndoGroup();
      return fail("ae: " + err.toString());
    }
    app.endUndoGroup();

    if (!segments) return fail(skipped ? "skippedAll" : "noPairs");
    return '{"ok":true,"segments":' + segments + ',"skipped":' + skipped +
      ',"spatialOvershoot":' + (spatialOvershoot ? "true" : "false") + "}";
  }

  /* antik.read(): curve of the first selected segment, as [x1, y1, x2, y2]. */
  function read() {
    var comp = activeComp();
    if (!comp) return fail("noComp");
    var props = keyedProps(comp);
    for (var i = 0; i < props.length; i++) {
      var p = props[i];
      if (!canEase(p)) continue;
      var starts = segmentStarts(p);
      if (!starts.length) continue;
      var a = starts[0];
      var b = a + 1;
      if (p.keyOutInterpolationType(a) === KeyframeInterpolationType.HOLD) return fail("hold");
      var dt = p.keyTime(b) - p.keyTime(a);
      var outE = p.keyOutTemporalEase(a);
      var inE = p.keyInTemporalEase(b);
      var dv = deltas(p, a, b, outE.length);

      /* Use the dimension that moves the most. */
      var d = 0;
      for (var j = 1; j < dv.length; j++) if (Math.abs(dv[j]) > Math.abs(dv[d])) d = j;
      var avg = dv[d] / dt;
      if (Math.abs(avg) < 1e-9) return fail("flat");

      var linearOut = p.keyOutInterpolationType(a) === KeyframeInterpolationType.LINEAR;
      var linearIn = p.keyInInterpolationType(b) === KeyframeInterpolationType.LINEAR;
      var x1 = outE[d].influence / 100;
      var y1 = linearOut ? x1 : outE[d].speed * x1 / avg;
      var x2 = 1 - inE[d].influence / 100;
      var y2 = linearIn ? x2 : 1 - inE[d].speed * (1 - x2) / avg;
      if (linearOut && linearIn) {
        x1 = 0.25; y1 = 0.25; x2 = 0.75; y2 = 0.75;
      }
      return '{"ok":true,"bezier":[' + [x1, y1, x2, y2].join(",") + '],"prop":' + str(p.name) + "}";
    }
    return fail(props.length ? "noPairs" : "noKeys");
  }

  return { apply: apply, read: read, version: "0.5.0" };
})();
