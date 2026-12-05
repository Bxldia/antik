/*
 * Antik curve maths. No After Effects and no DOM in here, so it can be tested on its own.
 * A curve is [x1, y1, x2, y2] like CSS cubic-bezier(): x is time (0..1), y is progress
 * (0..1, or beyond it for overshoot). The curve always runs from (0, 0) to (1, 1).
 */
(function (root) {
  "use strict";

  var ESSENTIALS = [
    { id: "linear", name: "Linear", bezier: [0.25, 0.25, 0.75, 0.75] },
    { id: "easy-ease", name: "Easy Ease", bezier: [0.33, 0, 0.67, 1] },
    { id: "ease-in", name: "Ease In", bezier: [0.32, 0, 0.67, 0] },
    { id: "ease-out", name: "Ease Out", bezier: [0.33, 1, 0.68, 1] },
    { id: "ease-in-out", name: "Ease In-Out", bezier: [0.65, 0, 0.35, 1] },
    { id: "expo-out", name: "Expo Out", bezier: [0.16, 1, 0.3, 1] },
    { id: "velocity", name: "Velocity", bezier: [0.85, 0, 0.15, 1] },
    { id: "back-out", name: "Back Out", bezier: [0.34, 1.56, 0.64, 1] }
  ];

  /* One coordinate of a cubic Bezier from 0 to 1 with control values a and b, at parameter s. */
  function bez(a, b, s) {
    var m = 1 - s;
    return 3 * a * s * m * m + 3 * b * s * s * m + s * s * s;
  }

  /* Parameter s where the curve reaches time t (x is monotonic because x1, x2 are in 0..1). */
  function paramAt(c, t) {
    var lo = 0, hi = 1, s = t;
    for (var i = 0; i < 30; i++) {
      s = (lo + hi) / 2;
      if (bez(c[0], c[2], s) < t) lo = s; else hi = s;
    }
    return s;
  }

  /* Progress y at time t. */
  function yAt(c, t) {
    return bez(c[1], c[3], paramAt(c, t));
  }

  /* Point on the curve at parameter s. */
  function point(c, s) {
    return { x: bez(c[0], c[2], s), y: bez(c[1], c[3], s) };
  }

  /* Lowest and highest progress value the curve really reaches. */
  function range(c) {
    var lo = 0, hi = 1;
    for (var i = 1; i < 64; i++) {
      var y = bez(c[1], c[3], i / 64);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return { lo: lo, hi: hi };
  }

  function overshoots(c) {
    var r = range(c);
    return r.lo < -0.0005 || r.hi > 1.0005;
  }

  function round(v) {
    return Math.round(v * 100) / 100;
  }

  function normalize(c) {
    return [
      Math.max(0, Math.min(1, round(c[0]))), round(c[1]),
      Math.max(0, Math.min(1, round(c[2]))), round(c[3])
    ];
  }

  /* Stable text key, used to compare curves (two decimals). */
  function key(c) {
    return c.map(function (v) { return v.toFixed(2); }).join(",");
  }

  function same(a, b) {
    return key(a) === key(b);
  }

  /* Mirror in time: ease in becomes ease out. */
  function reverse(c) {
    return [1 - c[2], 1 - c[3], 1 - c[0], 1 - c[1]];
  }

  /* Keep progress inside 0..1 (used for properties with fixed bounds, e.g. opacity). */
  function clamp(c) {
    return [c[0], Math.max(0, Math.min(1, c[1])), c[2], Math.max(0, Math.min(1, c[3]))];
  }

  function toBezierText(c) {
    return c.map(function (v) { return v.toFixed(2); }).join(", ");
  }

  function toCSS(c) {
    return "cubic-bezier(" + toBezierText(c) + ")";
  }

  /*
   * Reads "0.42, 0, 0.58, 1", "cubic-bezier(.42,0,.58,1)" or "[0.42, 0, 0.58, 1]".
   * Returns null if the text holds no valid curve (x values must be between 0 and 1).
   */
  function parse(text) {
    if (typeof text !== "string") return null;
    var nums = text.match(/-?\d*\.?\d+(?:e-?\d+)?/gi);
    if (!nums || nums.length !== 4) return null;
    var c = nums.map(Number);
    if (c.some(function (v) { return !isFinite(v); })) return null;
    if (c[0] < 0 || c[0] > 1 || c[2] < 0 || c[2] > 1) return null;
    if (Math.abs(c[1]) > 10 || Math.abs(c[3]) > 10) return null;
    return c;
  }

  var api = {
    ESSENTIALS: ESSENTIALS,
    bez: bez,
    paramAt: paramAt,
    yAt: yAt,
    point: point,
    range: range,
    overshoots: overshoots,
    normalize: normalize,
    key: key,
    same: same,
    reverse: reverse,
    clamp: clamp,
    toBezierText: toBezierText,
    toCSS: toCSS,
    parse: parse
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AntikCurve = api;
})(this);
