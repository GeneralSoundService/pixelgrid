// pixl-grid — LED Wall Composer
(() => {
  const $ = (id) => document.getElementById(id);
  const canvas = $("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  // ---------- State ----------
  function makeLayer(i) {
    return {
      id: crypto.randomUUID?.() || String(Date.now() + "-" + Math.random()),
      name: `Layer ${i + 1}`,
      visible: true,
      ledX: 0,
      ledY: 0,
      tileW: 200,
      tileH: 200,
      cols: 6,
      rows: 4,
      opacity: 0.9,
    };
  }

  const state = {
    w: 1920,
    h: 1080,
    clipToBase: false,

    layers: [makeLayer(0)],
    activeLayer: 0,

    thick: 1,
    majorEvery: 1,
    majorThick: 1,
    majorColor: "#00ffaa",
    bgColor: "#000000",
    labels: true,

    cursor: true,
    cursorDir: "xy",
    speed: 160,
    cursorThick: 2,
    cursorColor: "#ffffff",

    zoom: 1,
    panX: 0,
    panY: 0,
    snapOrigin: true,
    snapBaseEdges: false,
  };

  const active = () => state.layers[state.activeLayer];

  // ---------- UI Sync ----------
  function writeUI() {
    const sel = $("activeLayer");
    if (sel) {
      sel.innerHTML = "";
      state.layers.forEach((L, i) => {
        const o = document.createElement("option");
        o.value = i;
        o.textContent = `${i + 1}. ${L.name}`;
        sel.appendChild(o);
      });
      sel.value = String(state.activeLayer);
    }
    const L = active();
    const set = (id, v) => {
      const el = $(id);
      if (el != null) el.value = v;
    };
    const setCk = (id, v) => {
      const el = $(id);
      if (el != null) el.checked = !!v;
    };

    set("w", state.w);
    set("h", state.h);
    setCk("clipToBase", state.clipToBase);

    set("layerName", L.name);
    set("cols", L.cols);
    set("rows", L.rows);
    set("tileW", L.tileW);
    set("tileH", L.tileH);
    set("ledX", L.ledX);
    set("ledY", L.ledY);
    setCk("layerVisible", L.visible);

    setCk("snapOrigin", state.snapOrigin);
    setCk("snapBaseEdges", state.snapBaseEdges);

    setCk("labels", state.labels);
    set("majorEvery", state.majorEvery);
    set("thick", state.thick);
    set("majorThick", state.majorThick);
    set("majorColor", state.majorColor);
    set("bgColor", state.bgColor);

    setCk("cursor", state.cursor);
    set("cursorDir", state.cursorDir);
    set("speed", state.speed);
    set("cursorThick", state.cursorThick);
    set("cursorColor", state.cursorColor);
  }

  function readUI() {
    const getNum = (id, fallback) => {
      const el = $(id);
      const v = el ? +el.value : NaN;
      return Number.isFinite(v) ? v : fallback;
    };
    const getStr = (id, fallback) => {
      const el = $(id);
      return el && typeof el.value === "string" ? el.value : fallback;
    };

    state.w = getNum("w", state.w);
    state.h = getNum("h", state.h);
    state.clipToBase = !!$("clipToBase")?.checked;

    const L = active();
    L.name = getStr("layerName", L.name);
    L.cols = Math.max(1, getNum("cols", L.cols));
    L.rows = Math.max(1, getNum("rows", L.rows));
    L.tileW = Math.max(1, getNum("tileW", L.tileW));
    L.tileH = Math.max(1, getNum("tileH", L.tileH));

    let nx = getNum("ledX", L.ledX);
    let ny = getNum("ledY", L.ledY);
    if (state.snapOrigin) {
      nx = Math.round(nx / L.tileW) * L.tileW;
      ny = Math.round(ny / L.tileH) * L.tileH;
    }
    if (state.snapBaseEdges) {
      const tol = 10,
        ledW = L.cols * L.tileW,
        ledH = L.rows * L.tileH;
      if (Math.abs(nx - 0) <= tol) nx = 0;
      if (Math.abs(ny - 0) <= tol) ny = 0;
      if (Math.abs(nx + ledW - state.w) <= tol) nx = state.w - ledW;
      if (Math.abs(ny + ledH - state.h) <= tol) ny = state.h - ledH;
      const cx = nx + ledW / 2,
        cy = ny + ledH / 2;
      if (Math.abs(cx - state.w / 2) <= tol) nx = state.w / 2 - ledW / 2;
      if (Math.abs(cy - state.h / 2) <= tol) ny = state.h / 2 - ledH / 2;
    }
    L.ledX = nx;
    L.ledY = ny;
    if ($("ledX")) $("ledX").value = L.ledX;
    if ($("ledY")) $("ledY").value = L.ledY;

    state.snapOrigin = !!$("snapOrigin")?.checked;
    state.snapBaseEdges = !!$("snapBaseEdges")?.checked;
    state.labels = !!$("labels")?.checked;
    state.majorEvery = getNum("majorEvery", state.majorEvery);
    state.thick = getNum("thick", state.thick);
    state.majorThick = getNum("majorThick", state.majorThick);
    state.majorColor = getStr("majorColor", state.majorColor);
    state.bgColor = getStr("bgColor", state.bgColor);

    state.cursor = !!$("cursor")?.checked;
    state.cursorDir = getStr("cursorDir", state.cursorDir);
    state.speed = getNum("speed", state.speed);
    state.cursorThick = getNum("cursorThick", state.cursorThick);
    state.cursorColor = getStr("cursorColor", state.cursorColor);
  }

  // ---------- Canvas Sizing ----------
  function resize() {
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || 800;
    const ch = canvas.clientHeight || 600;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  window.addEventListener("resize", resize);

  // ---------- Drawing ----------
  function drawBase() {
    const size = 40;
    const cols = Math.ceil(state.w / size);
    const rows = Math.ceil(state.h / size);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 ? "#111417" : "#0b0b0b";
        const x = c * size,
          y = r * size;
        ctx.fillRect(
          x,
          y,
          Math.min(size, state.w - x),
          Math.min(size, state.h - y)
        );
      }
    }
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, state.w, state.h);
    ctx.fillStyle = "#9fb3c7";
    ctx.font = "12px ui-sans-serif,system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`${state.w}×${state.h}`, 8, state.h - 8);
  }

  function drawLayer(L) {
    const cellW = L.tileW,
      cellH = L.tileH,
      ledW = L.cols * cellW,
      ledH = L.rows * cellH;
    ctx.save();
    ctx.translate(L.ledX, L.ledY);
    for (let r = 0; r < L.rows; r++) {
      for (let c = 0; c < L.cols; c++) {
        const x = c * cellW,
          y = r * cellH;
        const even = (r + c) % 2 === 0;
        ctx.globalAlpha = L.opacity;
        ctx.fillStyle = even ? "#EAF2FF" : "#FFF5E6";
        ctx.fillRect(x, y, cellW, cellH);
        ctx.globalAlpha = 1;
        ctx.lineWidth = state.thick;
        ctx.strokeStyle = "#1b2a38";
        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
        if (state.labels) {
          ctx.fillStyle = "#607a92";
          ctx.font = `${Math.max(
            12,
            Math.min(32, Math.floor(Math.min(cellW, cellH) * 0.28))
          )}px ui-sans-serif,system-ui`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${r + 1}.${c + 1}`, x + cellW / 2, y + cellH / 2);
        }
      }
    }
    if (state.majorEvery > 0) {
      for (let c = 0; c <= L.cols; c++) {
        if (c % state.majorEvery === 0) {
          const x = Math.round(c * cellW) + 0.5;
          ctx.lineWidth = state.majorThick;
          ctx.strokeStyle = state.majorColor;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, ledH);
          ctx.stroke();
        }
      }
      for (let r = 0; r <= L.rows; r++) {
        if (r % state.majorEvery === 0) {
          const y = Math.round(r * cellH) + 0.5;
          ctx.lineWidth = state.majorThick;
          ctx.strokeStyle = state.majorColor;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(ledW, y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function draw(ts) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = state.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale =
      Math.min((canvas.clientWidth || 1) / state.w, (canvas.clientHeight || 1) / state.h) *
      state.zoom;
    const ox = (canvas.clientWidth - state.w * scale) / 2 + state.panX;
    const oy = (canvas.clientHeight - state.h * scale) / 2 + state.panY;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // base
    drawBase();

    // clip layer drawing to base if requested
    if (state.clipToBase) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, state.w, state.h);
      ctx.clip();
    }
    state.layers.forEach((L) => L.visible && drawLayer(L));
    if (state.clipToBase) ctx.restore();

    // animated cursor
    if (state.cursor) {
      const L = active();
      const t = (ts || 0) / 1000;
      const dx = (state.speed * t) % (L.cols * L.tileW);
      const dy = (state.speed * t) % (L.rows * L.tileH);
      ctx.strokeStyle = state.cursorColor;
      ctx.lineWidth = state.cursorThick;
      if (state.cursorDir.includes("x")) {
        ctx.beginPath();
        ctx.moveTo(L.ledX + dx, L.ledY);
        ctx.lineTo(L.ledX + dx, L.ledY + L.rows * L.tileH);
        ctx.stroke();
      }
      if (state.cursorDir.includes("y")) {
        ctx.beginPath();
        ctx.moveTo(L.ledX, L.ledY + dy);
        ctx.lineTo(L.ledX + L.cols * L.tileW, L.ledY + dy);
        ctx.stroke();
      }
    }

    ctx.restore();
    $("status").textContent = `BASE ${state.w}x${state.h} • Layer ${state.activeLayer + 1}/${state.layers.length} — ${active().name}`;
    requestAnimationFrame(draw);
  }

  // ---------- Interactions (pan/zoom/drag origin) ----------
  (function setupInteractions() {
    let panning = false,
      last = { x: 0, y: 0 };
    let dragging = false,
      dragStart = { x: 0, y: 0 },
      originStart = { x: 0, y: 0 };

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    const toScene = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;
      const scale = Math.min(viewW / state.w, viewH / state.h) * state.zoom;
      const offX = (viewW - state.w * scale) / 2 + state.panX;
      const offY = (viewH - state.h * scale) / 2 + state.panY;
      const mx = (clientX - rect.left - offX) / scale;
      const my = (clientY - rect.top - offY) / scale;
      return { mx, my };
    };

    canvas.addEventListener("mousedown", (e) => {
      const { mx, my } = toScene(e.clientX, e.clientY);
      if (e.button === 2) {
        panning = true;
        last = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 0) {
        dragging = true;
        dragStart = { x: mx, y: my };
        const L = active();
        originStart = { x: L.ledX, y: L.ledY };
      }
    });
    window.addEventListener("mouseup", () => {
      panning = dragging = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (panning) {
        state.panX += e.clientX - last.x;
        state.panY += e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        return;
      }
      if (!dragging) return;
      const { mx, my } = toScene(e.clientX, e.clientY);
      const dx = mx - dragStart.x,
        dy = my - dragStart.y;
      const L = active();
      let nx = originStart.x + dx,
        ny = originStart.y + dy;
      if (state.snapOrigin) {
        nx = Math.round(nx / L.tileW) * L.tileW;
        ny = Math.round(ny / L.tileH) * L.tileH;
      }
      if (state.snapBaseEdges) {
        const tol = 10,
          ledW = L.cols * L.tileW,
          ledH = L.rows * L.tileH;
        if (Math.abs(nx - 0) <= tol) nx = 0;
        if (Math.abs(ny - 0) <= tol) ny = 0;
        if (Math.abs(nx + ledW - state.w) <= tol) nx = state.w - ledW;
        if (Math.abs(ny + ledH - state.h) <= tol) ny = state.h - ledH;
        const cx = nx + ledW / 2,
          cy = ny + ledH / 2;
        if (Math.abs(cx - state.w / 2) <= tol) nx = state.w / 2 - ledW / 2;
        if (Math.abs(cy - state.h / 2) <= tol) ny = state.h / 2 - ledH / 2;
      }
      L.ledX = nx;
      L.ledY = ny;
      if ($("ledX")) $("ledX").value = L.ledX;
      if ($("ledY")) $("ledY").value = L.ledY;
    });
    window.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const d = e.deltaY > 0 ? 0.9 : 1.1;
          state.zoom = Math.min(20, Math.max(0.1, state.zoom * d));
        }
      },
      { passive: false }
    );
  })();

  // ---------- Export ----------
  function buildResolumeJSON() {
    const out = {
      version: 1,
      composition: { width: state.w, height: state.h },
      layers: [],
    };
    state.layers.forEach((L) => {
      if (!L.visible) return;
      const layer = {
        name: L.name,
        origin: { x: L.ledX, y: L.ledY },
        grid: { cols: L.cols, rows: L.rows, tileW: L.tileW, tileH: L.tileH },
        slices: [],
      };
      for (let r = 0; r < L.rows; r++) {
        for (let c = 0; c < L.cols; c++) {
          const x = L.ledX + c * L.tileW,
            y = L.ledY + r * L.tileH;
          layer.slices.push({
            name: `${L.name} ${r + 1}.${c + 1}`,
            row: r + 1,
            col: c + 1,
            x: Math.round(x),
            y: Math.round(y),
            width: L.tileW,
            height: L.tileH,
          });
        }
      }
      out.layers.push(layer);
    });
    return out;
  }

  function saveBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportResolume() {
    const data = JSON.stringify(buildResolumeJSON(), null, 2);
    saveBlob("resolume_slices.json", new Blob([data], { type: "application/json" }));
  }

  function exportCSV() {
    const data = buildResolumeJSON();
    const out = [["layer", "slice", "row", "col", "x", "y", "w", "h"]];
    data.layers.forEach((L) => {
      (L.slices || []).forEach((S) => {
        out.push([L.name, S.name, S.row, S.col, S.x, S.y, S.width, S.height]);
      });
    });
    const csv = out.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    saveBlob("resolume_slices.csv", new Blob([csv], { type: "text/csv" }));
  }

  function exportPNG() {
    const off = document.createElement("canvas");
    off.width = state.w;
    off.height = state.h;
    const c = off.getContext("2d");
    c.fillStyle = "#000";
    c.fillRect(0, 0, off.width, off.height);
    if (state.clipToBase) {
      c.save();
      c.beginPath();
      c.rect(0, 0, state.w, state.h);
      c.clip();
    }
    state.layers.forEach((L) => {
      if (!L.visible) return;
      c.save();
      c.translate(L.ledX, L.ledY);
      for (let r = 0; r < L.rows; r++) {
        for (let cc = 0; cc < L.cols; cc++) {
          const x = cc * L.tileW,
            y = r * L.tileH;
          const even = (r + cc) % 2 === 0;
          c.globalAlpha = L.opacity;
          c.fillStyle = even ? "#EAF2FF" : "#FFF5E6";
          c.fillRect(x, y, L.tileW, L.tileH);
          c.globalAlpha = 1;
          c.lineWidth = state.thick;
          c.strokeStyle = "#1b2a38";
          c.strokeRect(x + 0.5, y + 0.5, L.tileW - 1, L.tileH - 1);
          if (state.labels) {
            c.fillStyle = "#607a92";
            c.font = `${Math.max(12, Math.min(32, Math.floor(Math.min(L.tileW, L.tileH) * 0.28)))}px ui-sans-serif,system-ui`;
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(`${r + 1}.${cc + 1}`, x + L.tileW / 2, y + L.tileH / 2);
          }
        }
      }
      if (state.majorEvery > 0) {
        for (let col = 0; col <= L.cols; col++) {
          if (col % state.majorEvery === 0) {
            const x = Math.round(col * L.tileW) + 0.5;
            c.lineWidth = state.majorThick;
            c.strokeStyle = state.majorColor;
            c.beginPath();
            c.moveTo(x, 0);
            c.lineTo(x, L.rows * L.tileH);
            c.stroke();
          }
        }
        for (let rr = 0; rr <= L.rows; rr++) {
          if (rr % state.majorEvery === 0) {
            const y = Math.round(rr * L.tileH) + 0.5;
            c.lineWidth = state.majorThick;
            c.strokeStyle = state.majorColor;
            c.beginPath();
            c.moveTo(0, y);
            c.lineTo(L.cols * L.tileW, y);
            c.stroke();
          }
        }
      }
      c.restore();
    });
    if (state.clipToBase) c.restore();

    const a = document.createElement("a");
    a.download = `pixl-grid_BASE-${state.w}x${state.h}.png`;
    a.href = off.toDataURL("image/png");
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ---------- Live Output ----------
  let outputWin = null,
    outputVid = null,
    outputStream = null,
    wakeLock = null,
    screenDetails = null;

  async function ensureWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener?.("release", () => (wakeLock = null));
      }
    } catch {}
  }

  function openOutput() {
    const borderless = $("borderless")?.checked !== false;
    const features = [
      "noopener",
      "popup=1",
      "width=1280",
      "height=720",
      borderless ? "menubar=0" : "",
      borderless ? "toolbar=0" : "",
      borderless ? "location=0" : "",
      borderless ? "status=0" : "",
      borderless ? "scrollbars=0" : "",
      "resizable=1",
    ]
      .filter(Boolean)
      .join(",");

    if (!outputWin || outputWin.closed) {
      outputWin = window.open("", "pixl-output", features);
      if (!outputWin) {
        alert("Popup bloccato: consenti i popup per aprire il Live Output.");
        return;
      }
      const html = `<!DOCTYPE html><html><head><meta charset='utf-8'><title>Live Output</title><style>html,body{margin:0;background:#000;height:100%} body{overflow:hidden} video{width:100%;height:100%;object-fit:contain;background:#000;display:block}</style></head><body><video id='vid' autoplay playsinline muted></video></body></html>`;
      outputWin.document.open();
      outputWin.document.write(html);
      outputWin.document.close();
    }
    outputVid = outputWin.document.getElementById("vid");
    try {
      if (outputStream) outputStream.getTracks().forEach((t) => t.stop());
      outputStream = canvas.captureStream(60);
      outputVid.srcObject = outputStream;
      outputVid.play().catch(() => {});
      ensureWakeLock();
    } catch (e) {
      alert("Impossibile avviare il Live Output: " + e.message);
    }

    Promise.resolve().then(async () => {
      await populateDisplays();
      await placeOutputOnSelected();
      if ($("autoFullscreen")?.checked) {
        await fullscreenOutput();
      }
      if ($("alwaysOnTop")?.checked) {
        try {
          if (outputWin.setAlwaysOnTop) outputWin.setAlwaysOnTop(true);
        } catch {}
      }
    });
  }

  async function populateDisplays() {
    const sel = $("outputDisplay");
    if (!sel) return;
    sel.innerHTML = '<option value="auto">Seleziona automaticamente</option>';
    try {
      const perm = await navigator.permissions?.query?.({ name: "window-management" });
      if (perm && perm.state === "denied") return;
      if ("getScreenDetails" in window) {
        screenDetails = await window.getScreenDetails();
        screenDetails.screens.forEach((s, idx) => {
          const opt = document.createElement("option");
          opt.value = String(idx);
          opt.textContent = `${idx + 1}: ${s.label || s.width + "x" + s.height}`;
          sel.appendChild(opt);
        });
      }
    } catch {}
  }

  async function placeOutputOnSelected() {
    if (!outputWin || outputWin.closed) return;
    const sel = $("outputDisplay").value;
    if (sel === "auto") return;
    const idx = +sel;
    if (!screenDetails || !screenDetails.screens[idx]) return;
    const s = screenDetails.screens[idx];
    try {
      outputWin.moveTo(s.availLeft || s.left || 0, s.availTop || s.top || 0);
      outputWin.resizeTo(s.availWidth || s.width || 1280, s.availHeight || s.height || 720);
    } catch {}
  }

  async function fullscreenOutput() {
    if (!outputWin || outputWin.closed) openOutput();
    try {
      const doc = outputWin.document;
      const el = doc.getElementById("vid") || doc.documentElement;
      await (el.requestFullscreen?.() || doc.documentElement.requestFullscreen?.());
    } catch (e) {
      alert("Fullscreen non consentito: " + e.message);
    }
  }

  // ---------- Wiring ----------
  function wire() {
    // inputs
    Array.from(document.querySelectorAll("input,select")).forEach((el) => {
      ["input", "change"].forEach((ev) =>
        el.addEventListener(ev, () => {
          readUI();
        })
      );
    });

    $("canvasPreset").addEventListener("change", (e) => {
      const v = e.target.value;
      if (v === "custom") return;
      const [pw, ph] = v.split("x").map(Number);
      state.w = pw;
      state.h = ph;
      writeUI();
    });

    // layer controls
    $("addLayer").addEventListener("click", () => {
      state.layers.push(makeLayer(state.layers.length));
      state.activeLayer = state.layers.length - 1;
      writeUI();
    });
    $("dupLayer").addEventListener("click", () => {
      const L = JSON.parse(JSON.stringify(active()));
      L.id = crypto.randomUUID?.() || String(Date.now() + "-" + Math.random());
      L.name = (L.name || "Layer") + " copy";
      state.layers.splice(state.activeLayer + 1, 0, L);
      state.activeLayer++;
      writeUI();
    });
    $("delLayer").addEventListener("click", () => {
      if (state.layers.length <= 1) return;
      state.layers.splice(state.activeLayer, 1);
      state.activeLayer = Math.max(0, state.activeLayer - 1);
      writeUI();
    });
    $("layerUp").addEventListener("click", () => {
      const i = state.activeLayer;
      if (i <= 0) return;
      [state.layers[i - 1], state.layers[i]] = [state.layers[i], state.layers[i - 1]];
      state.activeLayer = i - 1;
      writeUI();
    });
    $("layerDown").addEventListener("click", () => {
      const i = state.activeLayer;
      if (i >= state.layers.length - 1) return;
      [state.layers[i], state.layers[i + 1]] = [state.layers[i + 1], state.layers[i]];
      state.activeLayer = i + 1;
      writeUI();
    });
    $("activeLayer").addEventListener("change", (e) => {
      state.activeLayer = +e.target.value;
      writeUI();
    });
    $("layerVisible").addEventListener("change", () => {
      active().visible = $("layerVisible").checked;
    });

    // export
    $("exportJSON").addEventListener("click", exportResolume);
    $("exportCSV").addEventListener("click", exportCSV);
    $("exportPNG").addEventListener("click", exportPNG);

    // live
    $("openOutput").addEventListener("click", () => {
      openOutput();
    });
    $("outputFullscreen").addEventListener("click", async () => {
      await placeOutputOnSelected();
      await fullscreenOutput();
    });

    window.addEventListener("beforeunload", () => {
      try {
        outputStream?.getTracks().forEach((t) => t.stop());
        outputWin?.close();
      } catch {}
    });
  }

  // ---------- Boot ----------
  writeUI();
  wire();
  const loop = () => {
    resize(); // keep sharp on resize/zoom changes
    requestAnimationFrame(draw);
  };
  resize();
  requestAnimationFrame(draw);
})();
