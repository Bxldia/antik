/*
 * Antik bridge: everything that talks to After Effects or the disk.
 * Inside After Effects (CEP) it uses window.__adobe_cep__ and window.cep.fs.
 * In a normal browser (the live demo) it falls back to localStorage and a demo AE.
 */
(function (root) {
  "use strict";

  var cepHost = root.__adobe_cep__;
  var cepFs = root.cep && root.cep.fs;
  var isCEP = !!(cepHost && cepFs);
  var isMac = /Mac/i.test(root.navigator.platform || "");

  /* Same path handling as Adobe's CSInterface.getSystemPath. */
  function systemPath(type) {
    var p = decodeURI(cepHost.getSystemPath(type));
    p = p.replace(/^file:\/\/\//, isMac ? "/" : "").replace(/^file:\/\//, "");
    return p.replace(/\\/g, "/");
  }

  var dataDir = null;
  if (isCEP) {
    try {
      dataDir = systemPath("userData") + "/Antik";
      cepFs.makedir(dataDir);
    } catch (e) {
      dataDir = null;
    }
  }

  function filePath(name) {
    return dataDir + "/" + name;
  }

  function evalScript(script) {
    return new Promise(function (resolve) {
      if (!isCEP) {
        resolve(demoHost(script));
        return;
      }
      cepHost.evalScript(script, function (result) {
        resolve(result);
      });
    });
  }

  /* A tiny stand-in for After Effects, so the demo page can show what happens. */
  function demoHost(script) {
    if (script.indexOf("antik.apply4") === 0) {
      return JSON.stringify({ ok: true, demo: true, segments: 3 });
    }
    if (script.indexOf("antik.apply") === 0) {
      return JSON.stringify({ ok: true, demo: true, segments: 1 });
    }
    if (script.indexOf("antik.read") === 0) {
      return JSON.stringify({ ok: false, error: "demo" });
    }
    return JSON.stringify({ ok: false, error: "demo" });
  }

  /* Text files in the Antik data folder (CEP) or localStorage (browser). */
  function loadText(name) {
    if (isCEP && dataDir) {
      var r = cepFs.readFile(filePath(name));
      return r.err === 0 ? r.data : null;
    }
    try {
      return root.localStorage.getItem("antik:" + name);
    } catch (e) {
      return null;
    }
  }

  function saveText(name, text) {
    if (isCEP && dataDir) {
      return cepFs.writeFile(filePath(name), text).err === 0;
    }
    try {
      root.localStorage.setItem("antik:" + name, text);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* The background photo, stored as a JPEG file (CEP) or a data URL (browser). */
  function saveImage(dataUrl) {
    if (isCEP && dataDir) {
      var b64 = dataUrl.split(",")[1] || "";
      return cepFs.writeFile(filePath("background.jpg"), b64, root.cep.encoding.Base64).err === 0;
    }
    return saveText("background", dataUrl);
  }

  function loadImage() {
    if (isCEP && dataDir) {
      var r = cepFs.readFile(filePath("background.jpg"), root.cep.encoding.Base64);
      /* CEP's base64 can contain line breaks, which break a CSS url(): strip all whitespace */
      return r.err === 0 && r.data ? "data:image/jpeg;base64," + String(r.data).replace(/\s+/g, "") : null;
    }
    return loadText("background");
  }

  function removeImage() {
    if (isCEP && dataDir) {
      try { cepFs.deleteFile(filePath("background.jpg")); } catch (e) { /* nothing to remove */ }
      return;
    }
    try { root.localStorage.removeItem("antik:background"); } catch (e) { /* ignore */ }
  }

  /* Native file dialogs in AE; returns a path or null. Browser uses <input type=file>. */
  function chooseFile(title, types) {
    if (!isCEP) return null;
    var r = cepFs.showOpenDialogEx(false, false, title, "", types);
    return r.err === 0 && r.data && r.data.length ? String(r.data[0]).replace(/\\/g, "/") : null;
  }

  function chooseSavePath(title, defaultName) {
    if (!isCEP) return null;
    var r = cepFs.showSaveDialogEx(title, "", ["json"], defaultName);
    return r.err === 0 && r.data ? String(r.data).replace(/\\/g, "/") : null;
  }

  function readFile(path, base64) {
    var r = base64 ? cepFs.readFile(path, root.cep.encoding.Base64) : cepFs.readFile(path);
    return r.err === 0 ? r.data : null;
  }

  function writeFile(path, text) {
    return cepFs.writeFile(path, text).err === 0;
  }

  /*
   * Ask AE to pass these shortcuts to the panel while it has focus
   * (otherwise AE may take Ctrl/Cmd+S, Z, V for itself).
   * Key codes: Windows virtual keys / macOS virtual keys.
   */
  function registerKeys() {
    if (!isCEP || !cepHost.registerKeyEventsInterest) return;
    var keys = isMac
      ? [1, 6, 9, 16].map(function (k) { return { keyCode: k, metaKey: true }; })
        .concat([{ keyCode: 6, metaKey: true, shiftKey: true }])
      : [83, 90, 86, 89].map(function (k) { return { keyCode: k, ctrlKey: true }; })
        .concat([{ keyCode: 90, ctrlKey: true, shiftKey: true }]);
    try { cepHost.registerKeyEventsInterest(JSON.stringify(keys)); } catch (e) { /* older CEP */ }
  }

  root.AntikBridge = {
    isCEP: isCEP,
    isMac: isMac,
    dataDir: dataDir,
    evalScript: evalScript,
    loadText: loadText,
    saveText: saveText,
    saveImage: saveImage,
    loadImage: loadImage,
    removeImage: removeImage,
    chooseFile: chooseFile,
    chooseSavePath: chooseSavePath,
    readFile: readFile,
    writeFile: writeFile,
    registerKeys: registerKeys
  };
})(this);
