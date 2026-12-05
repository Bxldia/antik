/*
 * Antik themes: turns a few choices (accent, background, text, curve, font, size, corners)
 * into all the colour and size variables the panel uses, plus the Appearance settings UI.
 * Spec in the vault note "Design System" (section "Make it yours").
 */
(function (root) {
  "use strict";

  var DEFAULTS = { accent: "#B6A6F0", bgc: "#18181B", txt: "", crv: "", font: "", fontName: "", size: 100, round: 100, grid: true, dot: true, wordmark: true };
  var KEYS = ["accent", "bgc", "txt", "crv", "font", "size", "round", "grid", "dot", "wordmark"];
  var BASE_FONT = 'Inter, "Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  var FILE_FONT = "AntikUserFont";

  var PRESETS = [
    { name: "Antik", accent: "#B6A6F0", bgc: "#18181B" },
    { name: "Midnight", accent: "#7AA2F7", bgc: "#10131C" },
    { name: "Mint", accent: "#5EE3B0", bgc: "#111614" },
    { name: "Rose", accent: "#F49AB8", bgc: "#1A1417" },
    { name: "Amber", accent: "#F2BE5C", bgc: "#17140E" },
    { name: "Ember", accent: "#FF7A59", bgc: "#161210" },
    { name: "Mono", accent: "#E8E8E8", bgc: "#141414" },
    { name: "AE Blue", accent: "#3A8EF0", bgc: "#232323" },
    { name: "Paper", accent: "#6A55D8", bgc: "#F2F0EB" },
    { name: "Sky", accent: "#2F7FD8", bgc: "#EEF3F8" }
  ];

  var PALETTES = {
    accent: ["#B6A6F0", "#7AA2F7", "#22D3EE", "#5EE3B0", "#A3E635", "#F2BE5C", "#FF7A59", "#F43F5E", "#F49AB8", "#E8E8E8", "#3A8EF0", "#6A55D8"],
    bgc: ["#18181B", "#0B0B0C", "#141414", "#232323", "#10131C", "#1E1B2E", "#111614", "#1A1417", "#17140E", "#F2F0EB", "#EEF3F8", "#FFFFFF"],
    txt: ["#ECE8E1", "#FFFFFF", "#D4D4D8", "#C9C2B6", "#E6E1FF", "#1D1C1A", "#000000", "#3F3A52"],
    crv: ["#ECE8E1", "#FFFFFF", "#B6A6F0", "#7AA2F7", "#5EE3B0", "#F2BE5C", "#FF7A59", "#F49AB8", "#1D1C1A"]
  };

  /* Fonts that are offered when they are installed. Anything else can be typed or loaded from a file. */
  var FONTS = ["Inter", "Segoe UI", "Segoe UI Variable Text", "Bahnschrift", "Arial", "Helvetica Neue", "Helvetica", "Verdana", "Tahoma",
    "Trebuchet MS", "Calibri", "Candara", "Corbel", "Gill Sans", "Avenir Next", "Futura", "Montserrat", "Poppins", "Roboto", "Open Sans",
    "Lato", "Nunito", "Manrope", "Outfit", "DM Sans", "Space Grotesk", "Rubik", "Work Sans", "Oswald", "Bebas Neue", "Georgia", "Cambria",
    "Palatino Linotype", "Times New Roman", "Didot", "Garamond", "Consolas", "Cascadia Code", "JetBrains Mono", "Menlo", "SF Mono", "Courier New"];

  /* ---------- Colour maths ---------- */
  var HEX = /^#[0-9a-f]{6}$/i;
  function valid(h) { return typeof h === "string" && HEX.test(h) ? h.toUpperCase() : null; }
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function hex(c) { return "#" + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }).join("").toUpperCase(); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function rgba(h, a) { var c = rgb(h); return "rgba(" + c[0] + ", " + c[1] + ", " + c[2] + ", " + a + ")"; }
  function lum(h) {
    var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function toHsv(h) {
    var c = rgb(h).map(function (v) { return v / 255; });
    var mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), d = mx - mn, H = 0;
    if (d) H = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
    return { h: (H * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
  }
  function fromHsv(H, S, V) {
    var f = function (n) { var k = (n + H / 60) % 6; return V - V * S * Math.max(0, Math.min(k, 4 - k, 1)); };
    return hex([f(5) * 255, f(3) * 255, f(1) * 255]);
  }

  /* ---------- Resolve a settings object into a full theme ---------- */
  function resolve(s) {
    var bg = valid(s.bgc) || DEFAULTS.bgc;
    var acc = valid(s.accent) || DEFAULTS.accent;
    var light = lum(bg) > 0.4;
    var ink = light ? "#000000" : "#FFFFFF";
    var text = valid(s.txt) || (light ? "#1D1C1A" : "#ECE8E1");
    var crv = valid(s.crv) || text;
    return { bg: bg, acc: acc, light: light, ink: ink, text: text, crv: crv };
  }

  function fontStack(s) {
    if (s.font === "@file") return '"' + FILE_FONT + '", ' + BASE_FONT;
    if (s.font) return '"' + String(s.font).replace(/["\\;{}]/g, "") + '", ' + BASE_FONT;
    return BASE_FONT;
  }

  function vars(s) {
    var t = resolve(s);
    var bg = t.bg, ink = t.ink, acc = t.acc, text = t.text;
    var b = t.light ? 1.6 : 1;                       /* lines need a bit more weight on light backgrounds */
    var surface = mix(bg, ink, t.light ? 0.035 : 0.033);
    var raised = mix(bg, ink, t.light ? 0.08 : 0.078);
    var warn = t.light ? "#C2412D" : "#E06A5A";
    var k = Math.max(0.85, Math.min(1.3, (+s.size || 100) / 100));
    var r = Math.max(0, Math.min(2, (+s.round >= 0 ? +s.round : 100) / 100));
    return {
      "--bg": bg, "--surface": surface, "--raised": raised,
      "--card-a": rgba(mix(bg, ink, 0.062), 0.86), "--card-b": rgba(surface, 0.82),
      "--tile": rgba(raised, 0.75), "--btn": rgba(raised, 0.8), "--menu-bg": rgba(surface, 0.98), "--toast-bg": rgba(raised, 0.97),
      "--hair": rgba(ink, 0.07 * b), "--b06": rgba(ink, 0.06 * b), "--b08": rgba(ink, 0.08 * b), "--b09": rgba(ink, 0.09 * b), "--b10": rgba(ink, 0.1 * b),
      "--gridc": rgba(ink, 0.05 * b),
      "--text": text, "--soft": mix(text, bg, 0.34), "--muted": mix(text, bg, 0.45), "--off": mix(text, bg, 0.65),
      "--lav": acc, "--lav-hover": mix(acc, t.light ? "#000000" : "#FFFFFF", t.light ? 0.18 : 0.32),
      "--on-lav": lum(acc) > 0.36 ? mix(acc, "#000000", 0.84) : "#FFFFFF",
      "--lav-glow": rgba(acc, 0.35), "--a08": rgba(acc, 0.08), "--a12": rgba(acc, 0.12), "--a16": rgba(acc, 0.16), "--a18": rgba(acc, 0.18),
      "--a35": rgba(acc, 0.35), "--a50": rgba(acc, 0.5), "--a60": rgba(acc, 0.6), "--a00": rgba(acc, 0),
      "--crv": t.crv, "--prev": rgba(t.crv, 0.22),
      "--scrim": rgba(bg, 0.5), "--backdrop": rgba(mix(bg, "#000000", 0.33), 0.6),
      "--shadow": t.light ? "rgba(0, 0, 0, 0.12)" : "rgba(0, 0, 0, 0.3)", "--shadow2": t.light ? "rgba(0, 0, 0, 0.18)" : "rgba(0, 0, 0, 0.45)",
      "--warn": warn, "--warn-text": mix(warn, text, 0.45),
      "--font": fontStack(s), "--k": String(k), "--r": String(r)
    };
  }

  function apply(s, ak) {
    var v = vars(s);
    var st = document.documentElement.style;
    for (var name in v) st.setProperty(name, v[name]);
    if (ak) {
      ak.classList.toggle("light", resolve(s).light);
      ak.classList.toggle("nogrid", s.grid === false);
      ak.classList.toggle("nodot", s.dot === false);
      ak.classList.toggle("nowm", s.wordmark === false);
    }
  }

  /* ---------- Fonts ---------- */
  var probe = null;
  function hasFont(name) {
    if (!probe) probe = document.createElement("canvas").getContext("2d");
    var sample = "mmmmmmmmmlli1WQ@#&gy";
    return ["monospace", "serif", "sans-serif"].some(function (base) {
      probe.font = "40px " + base;
      var w = probe.measureText(sample).width;
      probe.font = '40px "' + name + '", ' + base;
      return probe.measureText(sample).width !== w;
    });
  }

  function loadFontFile(dataUrl) {
    if (!root.FontFace || !document.fonts) return Promise.reject(new Error("no FontFace"));
    var face = new root.FontFace(FILE_FONT, "url(" + dataUrl + ")");
    return face.load().then(function (f) {
      document.fonts.forEach(function (x) { if (x.family === FILE_FONT || x.family === '"' + FILE_FONT + '"') document.fonts.delete(x); });
      document.fonts.add(f);
      return f;
    });
  }

  /* ---------- Theme codes: share a look as one line of text ---------- */
  function encode(s) {
    var o = {};
    KEYS.forEach(function (k) { if (k !== "font" || s.font !== "@file") o[k] = s[k]; });
    return "antik-theme:" + JSON.stringify(o);
  }

  function decode(text) {
    var m = /antik-theme:\s*(\{[\s\S]*\})/.exec(String(text || ""));
    if (!m) return null;
    try {
      var o = JSON.parse(m[1]), out = {};
      if (valid(o.accent)) out.accent = valid(o.accent);
      if (valid(o.bgc)) out.bgc = valid(o.bgc);
      out.txt = valid(o.txt) || "";
      out.crv = valid(o.crv) || "";
      if (typeof o.font === "string" && o.font !== "@file") out.font = o.font.slice(0, 60);
      if (typeof o.size === "number") out.size = Math.max(85, Math.min(130, Math.round(o.size)));
      if (typeof o.round === "number") out.round = Math.max(0, Math.min(200, Math.round(o.round)));
      ["grid", "dot", "wordmark"].forEach(function (k) { if (typeof o[k] === "boolean") out[k] = o[k]; });
      return out.accent || out.bgc ? out : null;
    } catch (e) {
      return null;
    }
  }

  /* ---------- Appearance UI ---------- */
  var LABELS = {
    accent: ["Accent", "Buttons, handles, highlights"],
    bgc: ["Background", "Used when there is no photo"],
    txt: ["Text", "Auto follows the background"],
    crv: ["Curve", "Auto uses the text colour"]
  };

  function mount(api) {
    var s = api.settings, $ = function (id) { return document.getElementById(id); };
    var openKey = null, saveTimer = null;

    function changed(relayout) {
      apply(s, api.ak);
      paint();
      if (relayout) api.layout();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(api.save, 250);
    }

    /* Theme presets */
    var themes = $("themes");
    PRESETS.forEach(function (p) {
      var b = document.createElement("button");
      b.className = "theme";
      b.title = p.name;
      b.innerHTML = '<span class="tp" style="background:' + p.bgc + '"><i style="background:' + p.accent + '"></i></span><span class="tn">' + p.name + "</span>";
      b.addEventListener("click", function () {
        s.accent = p.accent; s.bgc = p.bgc; s.txt = ""; s.crv = "";
        closeEditor();
        changed();
      });
      themes.appendChild(b);
    });

    /* Colour rows */
    var rows = $("colors");
    Object.keys(LABELS).forEach(function (key) {
      var row = document.createElement("div");
      row.className = "crow";
      row.dataset.key = key;
      row.innerHTML = '<span class="ctext">' + LABELS[key][0] + "<small>" + LABELS[key][1] + '</small></span><button class="swatch" aria-label="' + LABELS[key][0] + ' colour"><i></i><b></b></button>';
      row.querySelector(".swatch").addEventListener("click", function () { openKey === key ? closeEditor() : openEditor(key); });
      rows.appendChild(row);
    });

    /* The colour editor: swatches, saturation/brightness field, hue bar, hex field */
    var ed = document.createElement("div");
    ed.className = "cedit";
    ed.innerHTML = '<div class="chips"></div><div class="sv"><i></i></div><div class="hue"><i></i></div>' +
      '<div class="hexrow"><span class="hexdot"></span><input class="hexin" maxlength="7" spellcheck="false" aria-label="Hex colour"><button class="ghost auto">Auto</button></div><div class="cwarn"></div>';
    var hsv = { h: 0, s: 0, v: 0 };

    function current(key) { return valid(s[key]) || null; }
    function shown(key) {
      var t = resolve(s);
      return { accent: t.acc, bgc: t.bg, txt: t.text, crv: t.crv }[key];
    }

    function openEditor(key) {
      openKey = key;
      var row = rows.querySelector('[data-key="' + key + '"]');
      row.parentNode.insertBefore(ed, row.nextSibling);
      var chips = ed.querySelector(".chips");
      chips.innerHTML = "";
      PALETTES[key].forEach(function (c) {
        var b = document.createElement("button");
        b.className = "chip";
        b.style.background = c;
        b.title = c;
        b.addEventListener("click", function () { set(key, c, true); });
        chips.appendChild(b);
      });
      ed.querySelector(".auto").style.display = key === "txt" || key === "crv" ? "" : "none";
      hsv = toHsv(shown(key));
      ed.classList.add("on");
      paint();
    }

    function closeEditor() {
      openKey = null;
      ed.classList.remove("on");
      if (ed.parentNode) ed.parentNode.removeChild(ed);
      paint();
    }

    function set(key, value, fromChip) {
      s[key] = value;
      if (fromChip && value) hsv = toHsv(value);
      changed();
    }

    function drag(el, onMove) {
      var on = false;
      var go = function (e) {
        var r = el.getBoundingClientRect();
        onMove(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)));
      };
      el.addEventListener("pointerdown", function (e) { on = true; el.setPointerCapture(e.pointerId); go(e); });
      el.addEventListener("pointermove", function (e) { if (on) go(e); });
      el.addEventListener("pointerup", function () { on = false; });
    }
    drag(ed.querySelector(".sv"), function (x, y) { hsv.s = x; hsv.v = 1 - y; set(openKey, fromHsv(hsv.h, hsv.s, hsv.v)); });
    drag(ed.querySelector(".hue"), function (x) { hsv.h = Math.min(359.9, x * 360); set(openKey, fromHsv(hsv.h, hsv.s, hsv.v)); });

    var hexin = ed.querySelector(".hexin");
    hexin.addEventListener("input", function () {
      var v = hexin.value.trim();
      if (v[0] !== "#") v = "#" + v;
      if (valid(v)) { hsv = toHsv(v); set(openKey, valid(v)); }
    });
    hexin.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === "Escape") hexin.blur(); e.stopPropagation(); });
    ed.querySelector(".auto").addEventListener("click", function () { set(openKey, ""); hsv = toHsv(shown(openKey)); paint(); });

    function paint() {
      var t = resolve(s);
      Object.keys(LABELS).forEach(function (key) {
        var row = rows.querySelector('[data-key="' + key + '"]');
        var sw = row.querySelector(".swatch");
        sw.querySelector("i").style.background = shown(key);
        sw.querySelector("b").textContent = current(key) ? current(key) : (key === "txt" || key === "crv" ? "Auto" : shown(key));
        sw.classList.toggle("on", openKey === key);
      });
      themes.querySelectorAll(".theme").forEach(function (b, i) {
        var p = PRESETS[i];
        b.classList.toggle("on", p.accent === (valid(s.accent) || DEFAULTS.accent) && p.bgc === (valid(s.bgc) || DEFAULTS.bgc) && !s.txt && !s.crv);
      });
      if (!openKey) return;
      var col = shown(openKey);
      ed.querySelector(".sv").style.backgroundColor = fromHsv(hsv.h, 1, 1);
      var knob = ed.querySelector(".sv i");
      knob.style.left = (hsv.s * 100) + "%";
      knob.style.top = ((1 - hsv.v) * 100) + "%";
      knob.style.background = col;
      ed.querySelector(".hue i").style.left = (hsv.h / 360 * 100) + "%";
      ed.querySelector(".hexdot").style.background = col;
      if (document.activeElement !== hexin) hexin.value = col;
      ed.querySelector(".auto").classList.toggle("primary", !current(openKey));
      var warn = "";
      if (openKey === "accent" && contrast(t.acc, t.bg) < 1.6) warn = "Hard to see on this background.";
      if ((openKey === "txt" || openKey === "bgc") && contrast(t.text, t.bg) < 3) warn = "Text is hard to read on this background.";
      if (openKey === "crv" && contrast(t.crv, t.bg) < 1.8) warn = "The curve is hard to see on this background.";
      ed.querySelector(".cwarn").textContent = warn;
    }

    /* Font picker */
    var fbtn = $("fontbtn"), flist = $("fontlist");
    function fontLabel() {
      if (s.font === "@file") return s.fontName || "Font file";
      return s.font || "Default";
    }
    function paintFont() {
      fbtn.querySelector("span").textContent = fontLabel();
      fbtn.style.fontFamily = fontStack(s);
    }
    function pickFont(name, label) {
      s.font = name;
      if (label !== undefined) s.fontName = label;
      paintFont();
      flist.classList.remove("on");
      apply(s, api.ak);
      /* Fonts can load a moment later: lay out again once they are there */
      api.layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(api.layout);
      setTimeout(api.layout, 300);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(api.save, 250);
    }
    function buildFonts() {
      flist.innerHTML = "";
      var add = function (label, family, run, cls) {
        var b = document.createElement("button");
        b.className = "fopt" + (cls ? " " + cls : "");
        b.textContent = label;
        if (family) b.style.fontFamily = family;
        b.addEventListener("click", run);
        flist.appendChild(b);
        return b;
      };
      add("Default", BASE_FONT, function () { pickFont(""); }, !s.font ? "on" : "");
      FONTS.filter(hasFont).forEach(function (f) {
        add(f, '"' + f + '", ' + BASE_FONT, function () { pickFont(f); }, s.font === f ? "on" : "");
      });
      var typed = document.createElement("div");
      typed.className = "ftype";
      typed.innerHTML = '<input class="fin" placeholder="Any installed font, e.g. Helvetica" spellcheck="false" aria-label="Font name"><button class="ghost">Use</button>';
      var fin = typed.querySelector("input");
      var useTyped = function () {
        var n = fin.value.trim().replace(/["\\;{}]/g, "");
        if (!n) return;
        if (!hasFont(n)) { api.toast("“" + n + "” isn't installed on this computer.", { warn: true }); return; }
        pickFont(n);
      };
      fin.addEventListener("keydown", function (e) { if (e.key === "Enter") useTyped(); e.stopPropagation(); });
      typed.querySelector("button").addEventListener("click", useTyped);
      flist.appendChild(typed);
      add("Load a font file (.ttf, .otf, .woff)…", null, chooseFontFile, "ffile");
    }
    function useFontData(dataUrl, name) {
      loadFontFile(dataUrl).then(function () {
        if (!api.B.saveText("font.txt", dataUrl)) api.toast("Couldn't save the font.", { warn: true });
        pickFont("@file", name);
      }, function () { api.toast("That font file couldn't be loaded.", { warn: true }); });
    }
    function chooseFontFile() {
      var B = api.B;
      var mime = { ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2" };
      if (B.isCEP) {
        var path = B.chooseFile("Choose a font file", ["ttf", "otf", "woff", "woff2"]);
        if (!path) return;
        var b64 = B.readFile(path, true);
        if (!b64) { api.toast("That font file couldn't be read.", { warn: true }); return; }
        var ext = (path.split(".").pop() || "").toLowerCase();
        var name = path.split("/").pop().replace(/\.[^.]+$/, "");
        useFontData("data:" + (mime[ext] || "font/ttf") + ";base64," + String(b64).replace(/\s+/g, ""), name);
        return;
      }
      var input = document.createElement("input");
      input.type = "file";
      input.accept = ".ttf,.otf,.woff,.woff2";
      input.addEventListener("change", function () {
        var f = input.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { useFontData(String(rd.result), f.name.replace(/\.[^.]+$/, "")); };
        rd.readAsDataURL(f);
      });
      input.click();
    }
    fbtn.addEventListener("click", function () {
      if (flist.classList.contains("on")) { flist.classList.remove("on"); return; }
      buildFonts();
      flist.classList.add("on");
    });

    /* Share, paste, reset */
    $("tcopy").addEventListener("click", function () { api.copy(encode(s), "Theme copied. Paste it into any Antik."); });
    function usePasted(text) {
      var t = decode(text);
      if (!t) { api.toast("No Antik theme found. A theme starts with antik-theme:", { warn: true }); return false; }
      for (var k in t) s[k] = t[k];
      closeEditor();
      apply(s, api.ak);
      paintAll();
      api.syncControls();
      api.layout();
      api.save();
      api.toast("Theme applied.");
      return true;
    }
    $("tpaste").addEventListener("click", function () {
      var row = $("tpasterow");
      var manual = function () { row.classList.add("on"); $("tpastein").value = ""; $("tpastein").focus(); };
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (t) { if (!decode(t)) manual(); else usePasted(t); }, manual);
      } else manual();
    });
    $("tpastein").addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Escape") $("tpasterow").classList.remove("on");
      if (e.key === "Enter" && usePasted($("tpastein").value)) $("tpasterow").classList.remove("on");
    });
    $("tpastein").addEventListener("paste", function (e) {
      e.stopPropagation();
      var t = e.clipboardData ? e.clipboardData.getData("text") : "";
      if (t && usePasted(t)) { e.preventDefault(); $("tpasterow").classList.remove("on"); }
    });
    $("treset").addEventListener("click", function () {
      var before = {};
      KEYS.concat(["fontName"]).forEach(function (k) { before[k] = s[k]; s[k] = DEFAULTS[k]; });
      closeEditor();
      apply(s, api.ak);
      paintAll();
      api.syncControls();
      api.layout();
      api.save();
      api.toast("Appearance reset.", {
        action: "Undo",
        run: function () {
          for (var k in before) s[k] = before[k];
          apply(s, api.ak);
          paintAll();
          api.syncControls();
          api.layout();
          api.save();
        }
      });
    });

    function paintAll() { paint(); paintFont(); }
    paintAll();
    return { pasted: usePasted, close: function () { closeEditor(); flist.classList.remove("on"); } };
  }

  /* Load a stored font file at start (CEP data folder or browser storage) */
  function restoreFont(s, B) {
    if (s.font !== "@file") return Promise.resolve();
    var data = B.loadText("font.txt");
    if (!data) { s.font = ""; return Promise.resolve(); }
    return loadFontFile(data).catch(function () { s.font = ""; });
  }

  root.AntikTheme = {
    DEFAULTS: DEFAULTS,
    KEYS: KEYS,
    apply: apply,
    mount: mount,
    restoreFont: restoreFont,
    decode: decode,
    valid: valid
  };
})(this);
