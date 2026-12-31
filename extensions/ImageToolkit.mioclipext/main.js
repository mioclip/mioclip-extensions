// Official MioClip Image Toolkit extension.
// Reuses native mioclip.image.{info,process}, mioclip.fs.{readBase64,writeBase64,copyFile},
// mioclip.clipboard.{readImage,writeImage}, and UiNode::Tabs / UiNode::Image.
// All temporary outputs live in <cacheDir>/toolkit/ and are pruned automatically.

const TOOLKIT_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

const MAX_KEEP_CACHE_FILES = 4;
const PREVIEW_B64_CHARS = 500;
const LOCAL_IMG_RE = /^(?!https?:\/\/)(?:[A-Za-z]:[\\/]|\/|~\/).+\.(?:png|jpe?g|webp|gif)$/i;
const DATA_URI_RE = /^\s*data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)\s*$/i;
const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function baseName(p) {
  const norm = String(p || "").replace(/[\\/]+$/, "");
  const idx = Math.max(norm.lastIndexOf("/"), norm.lastIndexOf("\\"));
  return idx < 0 ? norm : norm.slice(idx + 1);
}

function stemName(p) {
  const b = baseName(p);
  const dot = b.lastIndexOf(".");
  return dot > 0 ? b.slice(0, dot) : b || "image";
}

function normPath(p) {
  return String(p || "").replace(/\\/g, "/").toLowerCase();
}

function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function fmtDeltaPct(beforeBytes, afterBytes) {
  const b = Number(beforeBytes) || 0;
  const a = Number(afterBytes) || 0;
  if (b <= 0) return "";
  const pct = ((a - b) / b) * 100;
  if (Math.abs(pct) < 0.05) return "0%";
  return pct < 0 ? `${pct.toFixed(1)}%` : `+${pct.toFixed(1)}%`;
}

function mimeForFormat(fmt) {
  const f = String(fmt || "png").toLowerCase();
  if (f === "jpg" || f === "jpeg") return "image/jpeg";
  if (f === "webp") return "image/webp";
  if (f === "gif") return "image/gif";
  return "image/png";
}

function extForFormat(fmt) {
  const f = String(fmt || "png").toLowerCase();
  if (f === "jpeg") return "jpg";
  if (f === "jpg" || f === "png" || f === "webp" || f === "gif") return f;
  return "png";
}

function toolkitDir() {
  const root = String((mioclip.context && mioclip.context.cacheDir) || "").replace(/[\\/]+$/, "");
  if (!root) {
    throw new Error(tr("无法获取扩展缓存目录", "Cannot resolve extension cacheDir"));
  }
  const dir = `${root}/toolkit`;
  try {
    mioclip.fs.mkdir(dir);
  } catch (_) {}
  return dir;
}

function pruneToolkitCache(keepPaths) {
  let dir;
  try {
    dir = toolkitDir();
  } catch (_) {
    return;
  }
  const keep = new Set((keepPaths || []).filter(Boolean).map(normPath));
  let entries = [];
  try {
    entries = mioclip.fs.readDir(dir) || [];
  } catch (_) {
    return;
  }
  const files = entries.filter((e) => e && e.isFile && e.path);
  files.sort((a, b) => {
    const ta = Number(a.modifiedMs || a.mtimeMs || a.mtime || 0);
    const tb = Number(b.modifiedMs || b.mtimeMs || b.mtime || 0);
    if (tb !== ta) return tb - ta;
    return String(b.name || b.path).localeCompare(String(a.name || a.path));
  });
  let keptRecent = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    if (keep.has(normPath(f.path))) continue;
    if (keptRecent < MAX_KEEP_CACHE_FILES) {
      keptRecent += 1;
      continue;
    }
    try {
      mioclip.fs.remove(f.path);
    } catch (_) {}
  }
}

function decodeBase64Prefix(b64, maxBytes) {
  const clean = String(b64 || "").replace(/\s+/g, "");
  const takeChars = Math.min(clean.length, Math.ceil((maxBytes * 4) / 3) + 4);
  const out = [];
  for (let i = 0; i + 3 < takeChars && out.length < maxBytes; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i]);
    const c1 = B64_ALPHABET.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === "=" ? 0 : B64_ALPHABET.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === "=" ? 0 : B64_ALPHABET.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) break;
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out.push((n >>> 16) & 0xff);
    if (clean[i + 2] !== "=" && out.length < maxBytes) out.push((n >>> 8) & 0xff);
    if (clean[i + 3] !== "=" && out.length < maxBytes) out.push(n & 0xff);
  }
  return out;
}

function detectImageFormatFromBase64(b64, hintMime) {
  const b = decodeBase64Prefix(b64, 16);
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return "png";
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "jpeg";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return "webp";
  }
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
    return "gif";
  }
  const h = String(hintMime || "").toLowerCase();
  if (h === "jpg" || h === "jpeg") return "jpeg";
  if (h === "webp") return "webp";
  if (h === "gif") return "gif";
  return "png";
}

function parseBase64ImageInput(raw) {
  const s = String(raw || "").trim();
  if (!s) throw new Error(tr("请输入或复制 Base64 图片字符串", "Please enter or copy a Base64 image string"));
  let hintMime = "";
  let body = s;
  const m = s.match(/^data:image\/([^;,]+);base64,([\s\S]+)$/i);
  if (m) {
    hintMime = m[1].toLowerCase();
    body = m[2];
  }
  const clean = body.replace(/\s+/g, "");
  if (clean.length < 16 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error(tr("无效的 Base64 图片数据", "Invalid Base64 image data"));
  }
  const format = detectImageFormatFromBase64(clean, hintMime);
  return { cleanBase64: clean, format };
}

function loadImageMeta(path) {
  const info = mioclip.image.info(path);
  return {
    path: String(path),
    name: baseName(path),
    width: Number(info.width) || 0,
    height: Number(info.height) || 0,
    format: String(info.format || "png").toLowerCase(),
    bytes: Number(info.bytes) || 0
  };
}

function effectiveSrcDims(src, rotate) {
  if (!src) return { w: 0, h: 0 };
  const rot = Number(rotate) || 0;
  const swap = rot === 90 || rot === 270;
  return {
    w: Number(swap ? src.height : src.width) || 0,
    h: Number(swap ? src.width : src.height) || 0
  };
}

function formatConvertMetaLine(src, out) {
  if (!src) return "";
  if (out) {
    return `${src.name} · ${src.width}×${src.height} (${fmtSize(src.bytes)}) → ${out.width}×${out.height} ${out.format.toUpperCase()} (${fmtSize(out.bytes)}, ${fmtDeltaPct(src.bytes, out.bytes)})`;
  }
  return `${src.name} · ${src.width}×${src.height} · ${src.format.toUpperCase()} · ${fmtSize(src.bytes)}`;
}

function defaultState() {
  return {
    tab: "convert",
    // Tab 1: Convert & Compress
    src: null,
    out: null,
    format: "jpeg",
    quality: "85",
    rotate: "0",
    resize: "orig",
    customWidth: "",
    customHeight: "",
    keepRatio: true,
    grayscale: false,
    // Tab 2: Image -> Base64 (never stores full Base64 in state!)
    b64Src: null,
    includePrefix: true,
    // Tab 3: Base64 -> Image
    decoded: null,
    b64Input: "",
    statusMsg: ""
  };
}

function panelCardStyle() {
  return {
    padding: 10,
    radius: 10,
    bg: { light: "#00000006", dark: "#FFFFFF0A" },
    borderWidth: 1,
    borderColor: { light: "#00000010", dark: "#FFFFFF14" }
  };
}

function dropPlaceholder(textStr, iconName) {
  return {
    type: "col",
    gap: "xs",
    align: "center",
    style: {
      padding: 20,
      radius: 10,
      borderWidth: 1,
      borderColor: { light: "#007AFF55", dark: "#0A84FF66" },
      bg: { light: "#007AFF0A", dark: "#0A84FF14" }
    },
    children: [
      { type: "icon", name: iconName || "image", size: 22, tone: "accent" },
      { type: "text", size: "xs", tone: "muted", text: textStr }
    ]
  };
}

function buildConvertTab(st) {
  const src = st.src;
  const out = st.out;
  const activePreview = out || src;
  const children = [
    {
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: [
        {
          type: "button",
          id: "btnPickImg",
          icon: "folder",
          label: tr("选择图片", "Open Image"),
          variant: "secondary",
          on: { press: { action: "pickImage", payload: { target: "convert" } } }
        },
        {
          type: "button",
          id: "btnClipImg",
          icon: "clipboard",
          label: tr("剪贴板图片", "Clipboard Image"),
          variant: "secondary",
          on: { press: { action: "readClipboardImage", payload: { target: "convert" } } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnClearConvert",
          icon: "trash",
          variant: "ghost",
          disabled: !src,
          tooltip: tr("清空当前图片", "Clear image"),
          on: { press: { action: "clearConvert" } }
        }
      ]
    }
  ];

  if (!activePreview) {
    children.push(
      dropPlaceholder(
        tr(
          "拖入 PNG / JPEG / WebP / GIF 图片，或点击上方按钮 / 按 Ctrl+V 粘贴",
          "Drop a PNG / JPEG / WebP / GIF image, click Open, or paste with Ctrl/Cmd+V"
        ),
        "image"
      )
    );
  } else {
    const metaLine = formatConvertMetaLine(src, out);

    children.push({
      type: "col",
      gap: "xs",
      align: "center",
      style: panelCardStyle(),
      children: [
        {
          type: "image",
          id: "convertPreview",
          src: activePreview.path,
          width: 520,
          height: 180,
          fit: "contain"
        },
        {
          type: "text",
          id: "convertMetaText",
          size: "xs",
          weight: out ? "medium" : "normal",
          tone: out ? "default" : "muted",
          text: metaLine
        }
      ]
    });
  }

  // Processing options (auto-applied immediately when an image is loaded)
  const optRow1Children = [
    { type: "text", size: "xs", tone: "muted", text: tr("格式", "Format") },
    {
      type: "select",
      id: "selFormat",
      value: st.format,
      style: { width: 96 },
      options: [
        { value: "jpeg", label: "JPEG" },
        { value: "png", label: "PNG" },
        { value: "webp", label: "WebP" },
        { value: "gif", label: "GIF" }
      ],
      on: { change: { action: "changeFormat" } }
    }
  ];
  if (st.format === "jpeg") {
    optRow1Children.push(
      { type: "text", size: "xs", tone: "muted", text: tr("质量", "Quality") },
      {
        type: "select",
        id: "selQuality",
        value: String(st.quality || "85"),
        style: { width: 82 },
        options: [
          { value: "100", label: "100%" },
          { value: "95", label: "95%" },
          { value: "90", label: "90%" },
          { value: "85", label: "85%" },
          { value: "75", label: "75%" },
          { value: "60", label: "60%" },
          { value: "40", label: "40%" },
          { value: "20", label: "20%" }
        ],
        on: { change: { action: "changeQuality" } }
      }
    );
  }
  optRow1Children.push(
    { type: "text", size: "xs", tone: "muted", text: tr("旋转", "Rotate") },
    {
      type: "select",
      id: "selRotate",
      value: String(st.rotate || "0"),
      style: { width: 84 },
      options: [
        { value: "0", label: "0°" },
        { value: "90", label: "90°" },
        { value: "180", label: "180°" },
        { value: "270", label: "270°" }
      ],
      on: { change: { action: "changeRotate" } }
    }
  );
  const optRow1 = {
    type: "row",
    gap: "xs",
    wrap: true,
    align: "center",
    children: optRow1Children
  };

  const optRow2Children = [
    { type: "text", size: "xs", tone: "muted", text: tr("缩放", "Resize") },
    {
      type: "select",
      id: "selResize",
      value: st.resize || "orig",
      style: { width: 140 },
      options: [
        { value: "orig", label: tr("保持原尺寸", "Original Size") },
        { value: "1920", label: tr("最大宽 1920px", "Max W 1920px") },
        { value: "1280", label: tr("最大宽 1280px", "Max W 1280px") },
        { value: "800", label: tr("最大宽 800px", "Max W 800px") },
        { value: "half", label: tr("缩小至 50%", "Scale 50%") },
        { value: "custom", label: tr("自定义宽高…", "Custom Size…") }
      ],
      on: { change: { action: "changeResize" } }
    }
  ];
  optRow2Children.push({
    type: "button",
    id: "btnGrayscale",
    label: tr("灰度", "Grayscale"),
    variant: st.grayscale ? "primary" : "secondary",
    on: { press: { action: "toggleGrayscale" } }
  });
  if (src) {
    optRow2Children.push({ type: "spacer" });
    optRow2Children.push({
      type: "button",
      id: "btnProcess",
      icon: "zap",
      label: tr("重新处理", "Reprocess"),
      variant: "ghost",
      on: { press: { action: "processImage" } }
    });
  }

  const optCardChildren = [
    optRow1,
    { type: "row", gap: "xs", wrap: true, align: "center", children: optRow2Children }
  ];
  if (st.resize === "custom") {
    optCardChildren.push({
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("宽", "W") },
        {
          type: "input",
          id: "customWidthInput",
          value: String(st.customWidth || ""),
          placeholder: "px",
          style: { width: 76 },
          on: { change: { action: "changeCustomWidth", debounceMs: 300 } }
        },
        { type: "text", size: "xs", tone: "muted", text: "×" },
        { type: "text", size: "xs", tone: "muted", text: tr("高", "H") },
        {
          type: "input",
          id: "customHeightInput",
          value: String(st.customHeight || ""),
          placeholder: "px",
          style: { width: 76 },
          on: { change: { action: "changeCustomHeight", debounceMs: 300 } }
        },
        {
          type: "button",
          id: "btnKeepRatio",
          icon: st.keepRatio ? "lock" : "unlock",
          label: tr("保持比例", "Lock Ratio"),
          variant: st.keepRatio ? "primary" : "secondary",
          on: { press: { action: "toggleKeepRatio" } }
        }
      ]
    });
  }
  if (st.format === "png" || st.format === "webp") {
    optCardChildren.push({
      type: "text",
      size: "xs",
      tone: "muted",
      text: tr(
        "当前引擎下 PNG 与 WebP 为无损编码；如需压缩体积可切换 JPEG 或调整尺寸。",
        "PNG and WebP are encoded losslessly; switch to JPEG or resize to reduce size."
      )
    });
  }

  children.push({
    type: "col",
    gap: "xs",
    style: panelCardStyle(),
    children: optCardChildren
  });

  if (out) {
    children.push({
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "button",
          id: "btnCopyOut",
          icon: "copy",
          label: tr("复制图片", "Copy Image"),
          variant: "secondary",
          on: { press: { action: "copyImagePath", payload: { source: "out" } } }
        },
        {
          type: "button",
          id: "btnSaveOut",
          icon: "download",
          label: tr("另存为…", "Save As…"),
          variant: "primary",
          on: { press: { action: "saveImagePath", payload: { source: "out" } } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnSendToB64",
          label: tr("转 Base64 →", "To Base64 →"),
          variant: "ghost",
          on: { press: { action: "sendToBase64", payload: { source: "out" } } }
        }
      ]
    });
  }

  return children;
}

function buildToBase64Tab(st) {
  const b = st.b64Src;
  const children = [
    {
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: [
        {
          type: "button",
          icon: "folder",
          label: tr("选择图片", "Open Image"),
          variant: "secondary",
          on: { press: { action: "pickImage", payload: { target: "to_b64" } } }
        },
        {
          type: "button",
          icon: "clipboard",
          label: tr("剪贴板图片", "Clipboard Image"),
          variant: "secondary",
          on: { press: { action: "readClipboardImage", payload: { target: "to_b64" } } }
        },
        {
          type: "button",
          label: tr("使用转换结果", "Use Converted"),
          variant: "secondary",
          hidden: !st.out,
          on: { press: { action: "sendToBase64", payload: { path: st.out ? st.out.path : "" } } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnPrefix",
          label: st.includePrefix ? tr("含 data: 前缀", "With data: URI") : tr("纯 Base64", "Raw Base64"),
          variant: st.includePrefix ? "primary" : "secondary",
          on: { press: { action: "togglePrefix" } }
        },
        {
          type: "button",
          icon: "trash",
          variant: "ghost",
          disabled: !b,
          on: { press: { action: "clearToB64" } }
        }
      ]
    }
  ];

  if (!b) {
    children.push(
      dropPlaceholder(
        tr("拖入或选择图片，生成 Base64 编码预览与一键复制", "Drop or pick an image to encode as Base64"),
        "code"
      )
    );
    return children;
  }

  const prefix = st.includePrefix ? `data:${mimeForFormat(b.format)};base64,` : "";
  const fullLen = prefix.length + b.b64Length;
  const displaySnippet = `${prefix}${b.previewSnippet}`.slice(0, PREVIEW_B64_CHARS) + (fullLen > PREVIEW_B64_CHARS ? "…" : "");

  children.push({
    type: "col",
    gap: "xs",
    align: "center",
    style: panelCardStyle(),
    children: [
      { type: "image", id: "b64SrcPreview", src: b.path, width: 520, height: 140, fit: "contain" },
      {
        type: "text",
        size: "xs",
        tone: "muted",
        text: `${b.name} · ${b.width}×${b.height} · ${fmtSize(b.bytes)} → ${fullLen.toLocaleString()} chars (${mimeForFormat(b.format)})`
      }
    ]
  });

  children.push({
    type: "col",
    gap: "xs",
    style: panelCardStyle(),
    children: [
      { type: "text", size: "xs", weight: "semibold", text: tr("编码预览（仅展示前 500 字符）", "Preview (first 500 characters)") },
      {
        type: "text",
        size: "xs",
        selectable: true,
        text: displaySnippet,
        style: { mono: true }
      }
    ]
  });

  children.push({
    type: "row",
    gap: "xs",
    align: "center",
    children: [
      { type: "spacer" },
      {
        type: "button",
        icon: "download",
        label: tr("保存为 .txt", "Save .txt"),
        variant: "secondary",
        on: { press: { action: "saveBase64Txt" } }
      },
      {
        type: "button",
        icon: "copy",
        label: tr("复制 Base64", "Copy Base64"),
        variant: "primary",
        on: { press: { action: "copyBase64" } }
      }
    ]
  });

  return children;
}

function buildFromBase64Tab(st) {
  const d = st.decoded;
  const children = [
    {
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: [
        {
          type: "button",
          icon: "clipboard",
          label: tr("从剪贴板解码", "Decode Clipboard"),
          variant: "primary",
          on: { press: { action: "decodeClipboard" } }
        },
        {
          type: "button",
          icon: "play",
          label: tr("解码输入", "Decode Input"),
          variant: "secondary",
          on: { press: { action: "decodeInput" } }
        },
        { type: "spacer" },
        {
          type: "button",
          icon: "trash",
          variant: "ghost",
          on: { press: { action: "clearFromB64" } }
        }
      ]
    },
    {
      type: "input",
      id: "b64Input",
      multiline: true,
      value: String(st.b64Input || ""),
      placeholder: tr(
        "粘贴 data:image/...;base64,... 或纯 Base64 字符串（大图建议直接点「从剪贴板解码」）…",
        "Paste data:image/...;base64,... or raw Base64 (for large images, use Decode Clipboard)…"
      ),
      style: { height: 92, mono: true },
      on: { change: { action: "onB64InputChange", debounceMs: 180 } }
    }
  ];

  if (!d) {
    children.push(
      dropPlaceholder(
        tr("支持自动识别 PNG / JPEG / WebP / GIF 文件头", "Auto-detects PNG / JPEG / WebP / GIF magic bytes"),
        "image"
      )
    );
    return children;
  }

  children.push({
    type: "col",
    gap: "xs",
    align: "center",
    style: panelCardStyle(),
    children: [
      { type: "image", id: "decodedPreview", src: d.path, width: 520, height: 200, fit: "contain" },
      {
        type: "text",
        size: "xs",
        tone: "muted",
        text: `${d.format.toUpperCase()} · ${d.width}×${d.height} · ${fmtSize(d.bytes)}`
      }
    ]
  });

  children.push({
    type: "row",
    gap: "xs",
    align: "center",
    children: [
      {
        type: "button",
        icon: "copy",
        label: tr("复制图片", "Copy Image"),
        variant: "secondary",
        on: { press: { action: "copyImagePath", payload: { path: d.path } } }
      },
      {
        type: "button",
        icon: "download",
        label: tr("另存为…", "Save As…"),
        variant: "primary",
        on: { press: { action: "saveImagePath", payload: { path: d.path, format: d.format, stem: "decoded" } } }
      },
      { type: "spacer" },
      {
        type: "button",
        label: tr("送去压缩/转换 →", "Convert →"),
        variant: "ghost",
        on: { press: { action: "sendToConvert", payload: { path: d.path } } }
      }
    ]
  });

  return children;
}

function buildTabBody(st) {
  if (st.tab === "to_b64") return buildToBase64Tab(st);
  if (st.tab === "from_b64") return buildFromBase64Tab(st);
  return buildConvertTab(st);
}

function buildFooterStatus(st) {
  if (st.statusMsg) return st.statusMsg;
  return tr("本地处理，临时文件自动清理", "Processed locally; temp cache auto-pruned");
}

function buildDoc(initState) {
  const st = Object.assign(defaultState(), initState || {});
  return {
    title: tr("图片工具箱", "Image Toolkit"),
    icon: TOOLKIT_ICON_SVG,
    width: 600,
    maxHeight: 680,
    window: {
      closeOnBlur: false,
      alwaysOnTop: true,
      movable: true,
      resizable: true,
      minWidth: 500,
      minHeight: 460,
      showCopy: false,
      showPin: true,
      rememberPosition: "image-toolkit"
    },
    on: {
      fileDrop: { action: "onDrop" },
      paste: { action: "onPaste" }
    },
    state: st,
    header: {
      type: "tabs",
      id: "mainTabs",
      value: st.tab,
      variant: "segmented",
      tabs: [
        { id: "convert", label: tr("压缩与转换", "Compress & Convert"), children: [] },
        { id: "to_b64", label: tr("图片 → Base64", "Image → Base64"), children: [] },
        { id: "from_b64", label: tr("Base64 → 图片", "Base64 → Image"), children: [] }
      ],
      on: { change: { action: "switchTab" } }
    },
    blocks: [
      {
        type: "scroll",
        id: "tabContent",
        maxHeight: 520,
        gap: "sm",
        children: buildTabBody(st)
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "text",
          id: "statusText",
          size: "xs",
          tone: "muted",
          text: buildFooterStatus(st)
        }
      ]
    }
  };
}

function commitState(st) {
  mioclip.patchUI(
    [
      { op: "setState", value: st, merge: true },
      { op: "patchNode", id: "mainTabs", patch: { value: st.tab } },
      { op: "replaceChildren", id: "tabContent", children: buildTabBody(st) },
      { op: "patchNode", id: "statusText", patch: { text: buildFooterStatus(st) } }
    ],
    { mode: "atomic" }
  );
}

function prepareB64Src(filePath) {
  const meta = loadImageMeta(filePath);
  const full = String(mioclip.fs.readBase64(filePath) || "");
  return Object.assign({}, meta, {
    b64Length: full.length,
    previewSnippet: full.slice(0, PREVIEW_B64_CHARS)
  });
}

function decodeBase64ToCache(raw, keepPaths) {
  const { cleanBase64, format } = parseBase64ImageInput(raw);
  const dir = toolkitDir();
  const ext = extForFormat(format);
  const dst = `${dir}/decoded-${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;
  mioclip.fs.writeBase64(dst, cleanBase64);
  const meta = loadImageMeta(dst);
  pruneToolkitCache((keepPaths || []).concat([dst]));
  return meta;
}

function runConvert(st) {
  if (!st.src || !st.src.path) return st;
  const dir = toolkitDir();
  const fmt = String(st.format || "jpeg").toLowerCase();
  const ext = extForFormat(fmt);
  const dst = `${dir}/out-${Date.now()}-${Math.floor(Math.random() * 1000)}.${ext}`;
  const opts = { format: fmt, overwrite: true };
  if (fmt === "jpeg") {
    opts.quality = Math.max(1, Math.min(100, Number(st.quality) || 85));
  }
  const rot = Number(st.rotate) || 0;
  if (rot === 90 || rot === 180 || rot === 270) {
    opts.rotate = rot;
  }
  if (st.grayscale) {
    opts.grayscale = true;
  }
  if (st.resize === "half") {
    const baseW = rot === 90 || rot === 270 ? st.src.height : st.src.width;
    opts.maxWidth = Math.max(1, Math.round(baseW / 2));
  } else if (st.resize === "custom") {
    const cw = Math.min(16384, Math.max(0, Math.round(Number(st.customWidth) || 0)));
    const ch = Math.min(16384, Math.max(0, Math.round(Number(st.customHeight) || 0)));
    if (st.keepRatio) {
      if (cw > 0 && ch > 0) {
        opts.maxWidth = cw;
        opts.maxHeight = ch;
        opts.upscale = true;
      } else if (cw > 0) {
        opts.width = cw;
      } else if (ch > 0) {
        opts.height = ch;
      }
    } else {
      if (cw > 0) opts.width = cw;
      if (ch > 0) opts.height = ch;
    }
  } else if (st.resize === "1920" || st.resize === "1280" || st.resize === "800") {
    opts.maxWidth = Number(st.resize);
  }

  const res = mioclip.image.process(st.src.path, dst, opts);
  const out = {
    path: String(res.path || dst),
    name: baseName(dst),
    width: Number(res.width) || 0,
    height: Number(res.height) || 0,
    format: String(res.format || fmt).toLowerCase(),
    bytes: Number(res.bytes) || 0
  };
  pruneToolkitCache([st.src.path, out.path, st.decoded && st.decoded.path]);
  return Object.assign({}, st, {
    out,
    statusMsg: `${fmtSize(st.src.bytes)} → ${fmtSize(out.bytes)} (${fmtDeltaPct(st.src.bytes, out.bytes)})`
  });
}

function autoConvertIfLoaded(nextState) {
  if (!nextState.src || !nextState.src.path) return nextState;
  try {
    return runConvert(nextState);
  } catch (err) {
    mioclip.toast(String((err && err.message) || err), "error");
    return Object.assign({}, nextState, { out: null });
  }
}

function loadIntoTarget(st, targetTab, filePath) {
  const meta = loadImageMeta(filePath);
  if (targetTab === "to_b64") {
    const b64Src = prepareB64Src(filePath);
    return Object.assign({}, st, {
      tab: "to_b64",
      b64Src,
      statusMsg: tr(`已加载 ${b64Src.name}`, `Loaded ${b64Src.name}`)
    });
  }
  const dims = effectiveSrcDims(meta, st.rotate);
  return autoConvertIfLoaded(
    Object.assign({}, st, {
      tab: "convert",
      src: meta,
      out: null,
      customWidth: dims.w > 0 ? String(dims.w) : st.customWidth,
      customHeight: dims.h > 0 ? String(dims.h) : st.customHeight,
      statusMsg: tr(`已加载 ${meta.name}`, `Loaded ${meta.name}`)
    })
  );
}

module.exports = {
  commands: {
    open() {
      return buildDoc();
    }
  },

  actions(input) {
    const raw = input && typeof input.text === "string" ? input.text.trim() : "";
    if (!raw) return [];
    if (DATA_URI_RE.test(raw)) {
      return [
        {
          title: tr("Base64 解码为图片", "Decode Base64 Image"),
          icon: TOOLKIT_ICON_SVG,
          code() {
            try {
              const decoded = decodeBase64ToCache(raw, []);
              mioclip.showUI(
                buildDoc({
                  tab: "from_b64",
                  decoded,
                  statusMsg: `${decoded.format.toUpperCase()} · ${decoded.width}×${decoded.height}`
                })
              );
            } catch (err) {
              mioclip.showFailure(String((err && err.message) || err));
            }
          }
        }
      ];
    }
    if (LOCAL_IMG_RE.test(raw)) {
      return [
        {
          title: tr("图片工具箱处理", "Open in Image Toolkit"),
          icon: TOOLKIT_ICON_SVG,
          code() {
            try {
              if (!mioclip.fs.exists(raw)) {
                mioclip.showFailure(tr("找不到该图片文件", "Image file not found"));
                return;
              }
              const loaded = loadIntoTarget(defaultState(), "convert", raw);
              mioclip.showUI(buildDoc(loaded));
            } catch (err) {
              mioclip.showFailure(String((err && err.message) || err));
            }
          }
        }
      ];
    }
    return [];
  },

  async onUIAction(ev) {
    if (!ev) return;
    const action = String(ev.action || "");
    const st = Object.assign(defaultState(), ev.state && typeof ev.state === "object" ? ev.state : {});
    const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};

    if (action === "switchTab") {
      const next = String(ev.value || "convert");
      if (next === "convert" || next === "to_b64" || next === "from_b64") {
        commitState(Object.assign({}, st, { tab: next }));
      }
      return;
    }

    if (action === "pickImage") {
      const picked = await mioclip.dialog.openFile({
        title: tr("选择图片", "Select Image"),
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }]
      });
      if (!picked) return;
      try {
        const p = String(Array.isArray(picked) ? picked[0] : picked);
        commitState(loadIntoTarget(st, payload.target || st.tab, p));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }

    if (action === "readClipboardImage") {
      const info = mioclip.clipboard.readImage();
      if (!info || !info.path) {
        mioclip.toast(tr("剪贴板中没有图片", "No image in clipboard"), "warning");
        return;
      }
      try {
        commitState(loadIntoTarget(st, payload.target || st.tab, String(info.path)));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }

    if (action === "onDrop") {
      const items = ev.value && Array.isArray(ev.value.items) ? ev.value.items : [];
      const first = items.find((it) => it && it.path && !it.isDir);
      if (!first) return;
      try {
        const target = st.tab === "to_b64" ? "to_b64" : "convert";
        commitState(loadIntoTarget(st, target, String(first.path)));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }

    if (action === "onPaste") {
      const p = ev.value;
      if (!p || typeof p !== "object") return;
      try {
        if (p.kind === "image" && p.image && p.image.path) {
          const target = st.tab === "to_b64" ? "to_b64" : "convert";
          commitState(loadIntoTarget(st, target, String(p.image.path)));
        } else if (p.kind === "files" && Array.isArray(p.items) && p.items[0] && p.items[0].path) {
          const target = st.tab === "to_b64" ? "to_b64" : "convert";
          commitState(loadIntoTarget(st, target, String(p.items[0].path)));
        } else if (p.kind === "text") {
          const pastedText = String(p.text || "");
          if (st.tab === "from_b64" || DATA_URI_RE.test(pastedText)) {
            const decoded = decodeBase64ToCache(pastedText, [
              st.src && st.src.path,
              st.out && st.out.path
            ]);
            commitState(
              Object.assign({}, st, {
                tab: "from_b64",
                decoded,
                b64Input: "",
                statusMsg: `${decoded.format.toUpperCase()} · ${decoded.width}×${decoded.height}`
              })
            );
          }
        }
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "warning");
      }
      return;
    }

    if (action === "changeFormat") {
      commitState(autoConvertIfLoaded(Object.assign({}, st, { format: String(ev.value || "jpeg") })));
      return;
    }
    if (action === "changeQuality") {
      commitState(autoConvertIfLoaded(Object.assign({}, st, { quality: String(ev.value || "85") })));
      return;
    }
    if (action === "changeRotate") {
      const oldRot = Number(st.rotate) || 0;
      const newRotStr = String(ev.value || "0");
      const newRot = Number(newRotStr) || 0;
      const patch = { rotate: newRotStr };
      if (st.resize === "custom" && (oldRot % 180) !== (newRot % 180)) {
        patch.customWidth = String(st.customHeight || "");
        patch.customHeight = String(st.customWidth || "");
      }
      commitState(autoConvertIfLoaded(Object.assign({}, st, patch)));
      return;
    }
    if (action === "changeResize") {
      const nextResize = String(ev.value || "orig");
      const patch = { resize: nextResize };
      if (nextResize === "custom" && st.src && (!st.customWidth || !st.customHeight)) {
        const dims = effectiveSrcDims(st.src, st.rotate);
        if (dims.w > 0) patch.customWidth = String(dims.w);
        if (dims.h > 0) patch.customHeight = String(dims.h);
      }
      commitState(autoConvertIfLoaded(Object.assign({}, st, patch)));
      return;
    }
    if (action === "changeCustomWidth") {
      const cwStr = String(ev.value || "").trim();
      const cw = Math.round(Number(cwStr) || 0);
      const patch = { customWidth: cwStr };
      let syncedHeight = null;
      if (st.keepRatio && st.src && cw > 0) {
        const dims = effectiveSrcDims(st.src, st.rotate);
        if (dims.w > 0 && dims.h > 0) {
          syncedHeight = String(Math.max(1, Math.min(16384, Math.round((dims.h * cw) / dims.w))));
          patch.customHeight = syncedHeight;
        }
      }
      const draft = Object.assign({}, st, patch);
      const next = cw > 0 ? autoConvertIfLoaded(draft) : draft;
      if (st.out && next.out) {
        const ops = [
          { op: "setState", value: next, merge: true },
          { op: "patchNode", id: "convertPreview", patch: { src: next.out.path } },
          { op: "patchNode", id: "convertMetaText", patch: { text: formatConvertMetaLine(next.src, next.out) } },
          { op: "patchNode", id: "statusText", patch: { text: buildFooterStatus(next) } }
        ];
        if (syncedHeight !== null) {
          ops.push({ op: "patchNode", id: "customHeightInput", patch: { value: syncedHeight } });
        }
        mioclip.patchUI(ops, { mode: "atomic" });
      } else {
        commitState(next);
      }
      return;
    }
    if (action === "changeCustomHeight") {
      const chStr = String(ev.value || "").trim();
      const ch = Math.round(Number(chStr) || 0);
      const patch = { customHeight: chStr };
      let syncedWidth = null;
      if (st.keepRatio && st.src && ch > 0) {
        const dims = effectiveSrcDims(st.src, st.rotate);
        if (dims.w > 0 && dims.h > 0) {
          syncedWidth = String(Math.max(1, Math.min(16384, Math.round((dims.w * ch) / dims.h))));
          patch.customWidth = syncedWidth;
        }
      }
      const draft = Object.assign({}, st, patch);
      const next = ch > 0 ? autoConvertIfLoaded(draft) : draft;
      if (st.out && next.out) {
        const ops = [
          { op: "setState", value: next, merge: true },
          { op: "patchNode", id: "convertPreview", patch: { src: next.out.path } },
          { op: "patchNode", id: "convertMetaText", patch: { text: formatConvertMetaLine(next.src, next.out) } },
          { op: "patchNode", id: "statusText", patch: { text: buildFooterStatus(next) } }
        ];
        if (syncedWidth !== null) {
          ops.push({ op: "patchNode", id: "customWidthInput", patch: { value: syncedWidth } });
        }
        mioclip.patchUI(ops, { mode: "atomic" });
      } else {
        commitState(next);
      }
      return;
    }
    if (action === "toggleKeepRatio") {
      const nextKeep = !st.keepRatio;
      const patch = { keepRatio: nextKeep };
      if (nextKeep && st.src) {
        const dims = effectiveSrcDims(st.src, st.rotate);
        const cw = Math.round(Number(st.customWidth) || 0);
        if (dims.w > 0 && dims.h > 0 && cw > 0) {
          patch.customHeight = String(Math.max(1, Math.min(16384, Math.round((dims.h * cw) / dims.w))));
        }
      }
      commitState(autoConvertIfLoaded(Object.assign({}, st, patch)));
      return;
    }
    if (action === "toggleGrayscale") {
      commitState(autoConvertIfLoaded(Object.assign({}, st, { grayscale: !st.grayscale })));
      return;
    }
    if (action === "processImage") {
      try {
        const next = runConvert(st);
        commitState(next);
        mioclip.toast(tr("处理完成", "Image processed"));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }
    if (action === "clearConvert") {
      commitState(Object.assign({}, st, { src: null, out: null, statusMsg: "" }));
      return;
    }

    if (action === "togglePrefix") {
      commitState(Object.assign({}, st, { includePrefix: !st.includePrefix }));
      return;
    }
    if (action === "sendToBase64") {
      const p = String(payload.path || (st.out && st.out.path) || (st.src && st.src.path) || "");
      if (!p) return;
      try {
        commitState(loadIntoTarget(st, "to_b64", p));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }
    if (action === "sendToConvert") {
      const p = String(payload.path || (st.decoded && st.decoded.path) || "");
      if (!p) return;
      try {
        commitState(loadIntoTarget(st, "convert", p));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }
    if (action === "clearToB64") {
      commitState(Object.assign({}, st, { b64Src: null, statusMsg: "" }));
      return;
    }
    if (action === "copyBase64") {
      if (!st.b64Src || !st.b64Src.path) return;
      try {
        const rawB64 = String(mioclip.fs.readBase64(st.b64Src.path) || "");
        const out = st.includePrefix ? `data:${mimeForFormat(st.b64Src.format)};base64,${rawB64}` : rawB64;
        if (mioclip.clipboard.write(out)) {
          mioclip.toast(tr("已复制 Base64", "Copied Base64"));
        }
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }
    if (action === "saveBase64Txt") {
      if (!st.b64Src || !st.b64Src.path) return;
      const dst = await mioclip.dialog.saveFile({
        title: tr("保存 Base64 文本", "Save Base64 Text"),
        defaultName: `${stemName(st.b64Src.name)}.b64.txt`,
        filters: [{ name: "Text", extensions: ["txt"] }]
      });
      if (!dst) return;
      try {
        const rawB64 = String(mioclip.fs.readBase64(st.b64Src.path) || "");
        const out = st.includePrefix ? `data:${mimeForFormat(st.b64Src.format)};base64,${rawB64}` : rawB64;
        mioclip.fs.writeText(String(dst), out);
        mioclip.toast(tr("已保存 Base64 文件", "Saved Base64 file"));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }

    if (action === "onB64InputChange") {
      const val = String(ev.value || "");
      const trimmed = val.trim();
      if (!trimmed) {
        commitState(Object.assign({}, st, { b64Input: "", decoded: null, statusMsg: "" }));
        return;
      }
      try {
        const decoded = decodeBase64ToCache(trimmed, [st.src && st.src.path, st.out && st.out.path]);
        commitState(
          Object.assign({}, st, {
            b64Input: val,
            decoded,
            statusMsg: `${decoded.format.toUpperCase()} · ${decoded.width}×${decoded.height}`
          })
        );
      } catch (_) {
        commitState(Object.assign({}, st, { b64Input: val }));
      }
      return;
    }
    if (action === "decodeClipboard") {
      try {
        const raw = String(mioclip.clipboard.read() || "");
        const decoded = decodeBase64ToCache(raw, [st.src && st.src.path, st.out && st.out.path]);
        commitState(
          Object.assign({}, st, {
            decoded,
            b64Input: "",
            statusMsg: `${decoded.format.toUpperCase()} · ${decoded.width}×${decoded.height}`
          })
        );
        mioclip.toast(tr("解码成功", "Image decoded"));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "warning");
      }
      return;
    }
    if (action === "decodeInput") {
      try {
        const raw = (ev.values && typeof ev.values.b64Input === "string") ? ev.values.b64Input : st.b64Input;
        const decoded = decodeBase64ToCache(raw, [st.src && st.src.path, st.out && st.out.path]);
        commitState(
          Object.assign({}, st, {
            decoded,
            statusMsg: `${decoded.format.toUpperCase()} · ${decoded.width}×${decoded.height}`
          })
        );
        mioclip.toast(tr("解码成功", "Image decoded"));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "warning");
      }
      return;
    }
    if (action === "clearFromB64") {
      commitState(Object.assign({}, st, { decoded: null, b64Input: "", statusMsg: "" }));
      return;
    }

    if (action === "copyImagePath") {
      const p = payload.source === "out"
        ? String((st.out && st.out.path) || "")
        : String(payload.path || "");
      if (p && mioclip.clipboard.writeImage(p)) {
        mioclip.toast(tr("已复制图片到剪贴板", "Image copied to clipboard"));
      }
      return;
    }
    if (action === "saveImagePath") {
      const isOut = payload.source === "out";
      const srcPath = isOut
        ? String((st.out && st.out.path) || "")
        : String(payload.path || "");
      if (!srcPath) return;
      const fmt = isOut ? (st.out && st.out.format) || "png" : payload.format || "png";
      const stem = isOut ? stemName((st.src && st.src.name) || "image") : payload.stem || "image";
      const ext = extForFormat(fmt);
      const dst = await mioclip.dialog.saveFile({
        title: tr("另存图片为…", "Save Image As…"),
        defaultName: `${stem}.${ext}`,
        filters: [{ name: "Image", extensions: [ext] }]
      });
      if (!dst) return;
      try {
        mioclip.fs.copyFile(srcPath, String(dst), true);
        mioclip.toast(tr("已保存图片", "Image saved"));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
    }
  },

  _test: {
    detectImageFormatFromBase64,
    parseBase64ImageInput,
    fmtDeltaPct,
    pruneToolkitCache,
    buildDoc
  }
};
