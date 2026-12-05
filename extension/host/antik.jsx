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

  /* ---------- 4-key mode: one curve across several keyframes (3 to 8 in a row) ----------
   * The panel sends per key [inInfluence, inSlope, outInfluence, outSlope]: influence as a share
   * of the segment's time (0..1), slope in graph units, where the graph is the keys' own layout:
   * x = time 0..1 from the first to the last key, y = value 0..1 between the lowest and highest key
   * (projected onto the main direction of movement). In AE terms, for segment i and dimension d:
   *   speed = slope * S[i][d] / T,  S = real value change per unit of graph y,  T = total time.
   */

  function runOf(p) {
    var k = p.selectedKeys;
    if (k.length < 3 || k.length > 8) return null;
    for (var i = 1; i < k.length; i++) if (k[i] !== k[i - 1] + 1) return null;
    return k;
  }

  function multiProps(comp) {
    var out = [];
    var sel = comp.selectedProperties;
    for (var i = 0; i < sel.length; i++) {
      var p = sel[i];
      if (p.propertyType === PropertyType.PROPERTY && p.numKeys > 2 && canEase(p) && runOf(p)) out.push(p);
    }
    return out;
  }

  function valueArray(p, key) {
    var v = p.keyValue(key);
    return v instanceof Array ? v : [v];
  }

  /* Where the keys sit in the normalized graph, or null if they all have the same value. */
  function layoutOf(p, keys) {
    var n = keys.length;
    var i, d;
    var t0 = p.keyTime(keys[0]);
    var T = p.keyTime(keys[n - 1]) - t0;
    if (T <= 0) return null;
    var xs = [];
    var proj = [];
    for (i = 0; i < n; i++) xs.push((p.keyTime(keys[i]) - t0) / T);
    if (isShape(p.propertyValueType)) {
      for (i = 0; i < n; i++) proj.push(i);
    } else {
      var vals = [];
      for (i = 0; i < n; i++) vals.push(valueArray(p, keys[i]));
      /* Main direction: from the first key towards the key farthest away from it */
      var far = 0;
      var best = 0;
      for (i = 1; i < n; i++) {
        var dist = 0;
        for (d = 0; d < vals[0].length; d++) dist += (vals[i][d] - vals[0][d]) * (vals[i][d] - vals[0][d]);
        if (dist > best) { best = dist; far = i; }
      }
      if (best <= 0) return null;
      var len = Math.sqrt(best);
      for (i = 0; i < n; i++) {
        var s = 0;
        for (d = 0; d < vals[0].length; d++) s += (vals[i][d] - vals[0][d]) * (vals[far][d] - vals[0][d]) / len;
        proj.push(s);
      }
    }
    var lo = proj[0];
    var hi = proj[0];
    for (i = 1; i < n; i++) { if (proj[i] < lo) lo = proj[i]; if (proj[i] > hi) hi = proj[i]; }
    if (hi - lo <= 1e-9) return null;
    var ys = [];
    for (i = 0; i < n; i++) ys.push((proj[i] - lo) / (hi - lo));
    return { n: n, x: xs, y: ys, T: T };
  }

  /* Real value change per unit of graph y, per segment and ease dimension.
     A flat segment (a hold between two equal keys) borrows the scale of the segment that moves most. */
  function scalesOf(p, keys, L, dims) {
    var i, d;
    var dv = [];
    var big = 0;
    for (i = 0; i < L.n - 1; i++) {
      dv.push(deltas(p, keys[i], keys[i + 1], dims));
      if (Math.abs(L.y[i + 1] - L.y[i]) > Math.abs(L.y[big + 1] - L.y[big])) big = i;
    }
    var S = [];
    for (i = 0; i < L.n - 1; i++) {
      var src = Math.abs(L.y[i + 1] - L.y[i]) > 1e-3 ? i : big;
      var dy = L.y[src + 1] - L.y[src];
      var row = [];
      for (d = 0; d < dims; d++) row.push(dv[src][d] / dy);
      S.push(row);
    }
    return S;
  }

  function cubicRange(a, b, c, d) {
    var lo = Math.min(a, d);
    var hi = Math.max(a, d);
    for (var i = 1; i < 64; i++) {
      var s = i / 64;
      var m = 1 - s;
      var v = a * m * m * m + 3 * b * s * m * m + 3 * c * s * s * m + d * s * s * s;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return { lo: lo, hi: hi };
  }

  /* Eases for every key of one property. clamp: keep bounded properties inside their limits. */
  function plan4(p, keys, h, clamp) {
    var L = layoutOf(p, keys);
    if (!L) return { error: "flat4" };
    var n = L.n;
    var dims = p.keyOutTemporalEase(keys[0]).length;
    var S = scalesOf(p, keys, L, dims);
    var spatial = isSpatial(p.propertyValueType);
    var bounded = isNumeric(p.propertyValueType) && !spatial && p.propertyValueType !== PropertyValueType.COLOR &&
      (p.hasMin || p.hasMax);
    var inS = [];
    var outS = [];
    var inI = [];
    var outI = [];
    var k, d;
    var leaves = false;
    var negative = false;
    for (k = 0; k < n; k++) {
      inI.push(clampInfluence(h[4 * k] * 100));
      outI.push(clampInfluence(h[4 * k + 2] * 100));
      var si = [];
      var so = [];
      for (d = 0; d < dims; d++) {
        si.push(k > 0 ? h[4 * k + 1] * S[k - 1][d] / L.T : 0);
        so.push(k < n - 1 ? h[4 * k + 3] * S[k][d] / L.T : 0);
      }
      inS.push(si);
      outS.push(so);
    }
    if (bounded) {
      for (k = 0; k < n - 1; k++) {
        var dt = p.keyTime(keys[k + 1]) - p.keyTime(keys[k]);
        var va = valueArray(p, keys[k]);
        var vb = valueArray(p, keys[k + 1]);
        for (d = 0; d < dims && d < va.length; d++) {
          var fo = outI[k] / 100 * dt;
          var fi = inI[k + 1] / 100 * dt;
          var c1 = va[d] + outS[k][d] * fo;
          var c2 = vb[d] - inS[k + 1][d] * fi;
          var r = cubicRange(va[d], c1, c2, vb[d]);
          var out = (p.hasMin && r.lo < p.minValue - 1e-6) || (p.hasMax && r.hi > p.maxValue + 1e-6);
          if (!out) continue;
          leaves = true;
          if (clamp) {
            var lo = p.hasMin ? p.minValue : -1e12;
            var hi = p.hasMax ? p.maxValue : 1e12;
            outS[k][d] = (Math.max(lo, Math.min(hi, c1)) - va[d]) / fo;
            inS[k + 1][d] = (vb[d] - Math.max(lo, Math.min(hi, c2))) / fi;
          }
        }
      }
    }
    var inE = [];
    var outE = [];
    for (k = 0; k < n; k++) {
      var ei = [];
      var eo = [];
      for (d = 0; d < dims; d++) {
        var a = inS[k][d];
        var b = outS[k][d];
        if (spatial && (a < 0 || b < 0)) negative = true;
        if (spatial) { a = Math.max(0, a); b = Math.max(0, b); }
        ei.push(new KeyframeEase(a, inI[k]));
        eo.push(new KeyframeEase(b, outI[k]));
      }
      inE.push(ei);
      outE.push(eo);
    }
    return { n: n, inE: inE, outE: outE, leaves: leaves, negative: negative };
  }

  function needFour(comp) {
    return fail(keyedProps(comp).length ? "need4" : "noKeys");
  }

  /* antik.layout4(): the layout of the first property with 3..8 selected keys in a row. */
  function layout4() {
    var comp = activeComp();
    if (!comp) return fail("noComp");
    var props = multiProps(comp);
    if (!props.length) return needFour(comp);
    var p = props[0];
    var L = layoutOf(p, runOf(p));
    if (!L) return fail("flat4");
    return '{"ok":true,"n":' + L.n + ',"x":[' + L.x.join(",") + '],"y":[' + L.y.join(",") + '],"prop":' + str(p.name) + "}";
  }

  /* antik.apply4(handles, policy): handles = [inI, inS, outI, outS] per key, policy "ask" | "clamp" | "skip". */
  function apply4(h, policy) {
    var comp = activeComp();
    if (!comp) return fail("noComp");
    var props = multiProps(comp);
    if (!props.length) return needFour(comp);
    var n = h.length / 4;
    var i, p, plan;

    if (policy === "ask") {
      var names = [];
      for (i = 0; i < props.length; i++) {
        p = props[i];
        if (runOf(p).length !== n) continue;
        plan = plan4(p, runOf(p), h, false);
        if (plan.leaves) names.push(str(p.name));
      }
      if (names.length) return '{"ok":false,"error":"bounded","props":[' + names.join(",") + "]}";
    }

    /* Plan everything first, then write in one undo group */
    var skipped = keyedProps(comp).length - props.length;
    var flat = 0;
    var spatialOvershoot = false;
    var jobs = [];
    for (i = 0; i < props.length; i++) {
      p = props[i];
      var run = runOf(p);
      if (run.length !== n) {
        skipped++;
      } else {
        plan = plan4(p, run, h, policy === "clamp");
        if (plan.error) flat++;
        else if (plan.leaves && policy === "skip") skipped++;
        else {
          if (plan.negative) spatialOvershoot = true;
          jobs.push({ p: p, keys: run, plan: plan });
        }
      }
    }
    /* if/else on purpose: ExtendScript picked the wrong branch of a nested ?: here (tested in AE 2026) */
    if (!jobs.length) {
      if (flat > 0) return fail("flat4");
      if (skipped > 0) return fail("skippedAll");
      return fail("need4");
    }

    var done = 0;
    app.beginUndoGroup("Antik: Apply 4-key curve");
    try {
      for (i = 0; i < jobs.length; i++) {
        p = jobs[i].p;
        var keys = jobs[i].keys;
        plan = jobs[i].plan;
        for (var k = 0; k < n; k++) {
          var key = keys[k];
          try { p.setTemporalContinuousAtKey(key, false); p.setTemporalAutoBezierAtKey(key, false); } catch (e1) { /* not supported */ }
          var tin = k > 0 ? KeyframeInterpolationType.BEZIER : p.keyInInterpolationType(key);
          var tout = k < n - 1 ? KeyframeInterpolationType.BEZIER : p.keyOutInterpolationType(key);
          p.setInterpolationTypeAtKey(key, tin, tout);
          p.setTemporalEaseAtKey(key, k > 0 ? plan.inE[k] : p.keyInTemporalEase(key), k < n - 1 ? plan.outE[k] : p.keyOutTemporalEase(key));
        }
        done += n - 1;
      }
    } catch (err) {
      app.endUndoGroup();
      return fail("ae: " + err.toString());
    }
    app.endUndoGroup();

    return '{"ok":true,"segments":' + done + ',"skipped":' + skipped +
      ',"spatialOvershoot":' + (spatialOvershoot ? "true" : "false") + "}";
  }

  /* antik.read4(): layout and handles of the first property with 3..8 selected keys in a row. */
  function read4() {
    var comp = activeComp();
    if (!comp) return fail("noComp");
    var props = multiProps(comp);
    if (!props.length) return needFour(comp);
    var p = props[0];
    var keys = runOf(p);
    var L = layoutOf(p, keys);
    if (!L) return fail("flat4");
    var n = L.n;
    var dims = p.keyOutTemporalEase(keys[0]).length;
    var S = scalesOf(p, keys, L, dims);
    /* Use the dimension that moves the most */
    var dd = 0;
    var d, k;
    for (d = 1; d < dims; d++) {
      var a = 0, b = 0;
      for (k = 0; k < n - 1; k++) { a += Math.abs(S[k][d]); b += Math.abs(S[k][dd]); }
      if (a > b) dd = d;
    }
    var h = [];
    for (k = 0; k < n; k++) {
      if (k < n - 1 && p.keyOutInterpolationType(keys[k]) === KeyframeInterpolationType.HOLD) return fail("hold");
      var side = [[k > 0, k - 1, p.keyInInterpolationType(keys[k]), p.keyInTemporalEase(keys[k])],
        [k < n - 1, k, p.keyOutInterpolationType(keys[k]), p.keyOutTemporalEase(keys[k])]];
      for (var j = 0; j < 2; j++) {
        if (!side[j][0]) { h.push(1 / 3, 0); continue; }
        var seg = side[j][1];
        var m = (L.y[seg + 1] - L.y[seg]) / (L.x[seg + 1] - L.x[seg]);
        if (side[j][2] === KeyframeInterpolationType.LINEAR) { h.push(1 / 3, m); continue; }
        var e = side[j][3][dd];
        var sc = S[seg][dd];
        h.push(e.influence / 100, Math.abs(sc) > 1e-12 ? e.speed * L.T / sc : 0);
      }
    }
    return '{"ok":true,"n":' + n + ',"x":[' + L.x.join(",") + '],"y":[' + L.y.join(",") + '],"h":[' + h.join(",") +
      '],"prop":' + str(p.name) + "}";
  }

  return { apply: apply, read: read, layout4: layout4, apply4: apply4, read4: read4, version: "0.3.0" };
})();
