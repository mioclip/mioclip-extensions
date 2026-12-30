// Standalone MioClip Clipboard History extension (local-only, v1.1).
// Features: type classification & filtering, Mod+1..9 quick paste, detail preview/edit/alias,
// smart extract (URL/email/path/color/code) & clickable word split, zip import & export,
// and sensitive app exclusion.

const INLINE_TEXT_MAX = 1024;
const MAX_TEXT_BYTES = 4 * 1024 * 1024;
const PREVIEW_MAX_CHARS = 240;
const MAX_SPLIT_TOKENS = 260;
const MAX_ENTITIES_PER_TYPE = 24;

const ROW_HOVER_BG = { light: "#0000000D", dark: "#FFFFFF14" };
const ROW_SELECTED_BG = { light: "#007AFF1C", dark: "#0A84FF33" };
const THUMB_BG = { light: "#0000000A", dark: "#FFFFFF12" };

const EXT_FILENAME_EXT_PATTERN =
  "(?:exe|dll|ps1|sh|bat|cmd|json|yaml|yml|toml|rs|js|mjs|cjs|ts|tsx|jsx|py|go|java|c|cpp|h|cs|md|txt|log|zip|7z|tar|gz|dmg|msi|pkg|png|jpg|jpeg|webp|svg|ico|pdf|csv|xlsx|docx|nshc|mioclipextz|popclipextz|lock|ini|cfg|conf|env|xml|html|css|wasm|onnx|fbx|prefab|asset|tga|unity|mat|shader|anim|controller)";

const EXT_PATH_LOC_OPT =
  "(?::\\d+(?::\\d+)?(?:-\\d+(?::\\d+)?)?|#L\\d+(?:C\\d+)?(?:-L?\\d+(?:C\\d+)?)?|\\(\\d+(?:,\\s*\\d+)?\\))?";
const URL_RE = /https?:\/\/[^\s"'<>()[\]{}，。！？；：、]+/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const WIN_PATH_RE =
  /(?:^|[\s"'(\[=，。！？；：、])([A-Za-z]:(?:\\|\/(?!\/))[^\s"'<>|*?，。！？；：、)）\]】}]+)/g;
const POSIX_PATH_RE = new RegExp(
  `(?:^|[\\s"'(\\[=])(\\/(?:[A-Za-z0-9._-]+\\/)+[A-Za-z0-9._-]+${EXT_PATH_LOC_OPT})`,
  "gi"
);
const TILDE_PATH_RE = /~[\\/][^\s"'<>()[\]{}，。！？；：、)）\]】}]+/g;
const REL_PATH_RE = new RegExp(
  `(?:^|[\\s"'(\\[=，。！？；：、])((?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:[\\\\/][A-Za-z0-9._-]+)+${EXT_PATH_LOC_OPT})(?=$|[\\s"')\\]}>，。！？；：、—])`,
  "gi"
);
const FILENAME_RE = new RegExp(
  `(?:^|[\\s"'(\\[=，。！？；：、])([A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${EXT_FILENAME_EXT_PATTERN}${EXT_PATH_LOC_OPT})(?=$|[\\s"')\\]}>，。！？；：、—])`,
  "gi"
);
const IP_PORT_RE = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g;
const COLOR_RE =
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\([^)]{3,32}\)|hsla?\([^)]{3,32}\)/gi;
const DATE_TIME_RE =
  /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?\b|\b\d{1,2}:\d{2}:\d{2}\b/g;
const NUMBER_CODE_RE =
  /\bv\d+\.\d+(?:\.\d+)*(?:[-+][A-Za-z0-9.-]+)?\b|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d+\.\d+\b|\b\d{4,}\b/gi;
const INLINE_CODE_RE = /`([^`\r\n]{1,64})`/g;

const EXT_NOISE_PUNCT_RE =
  /[，。！？；：、（）【】《》「」『』“”‘’•·\u2022-\u2027\u2500-\u25ff\u23fa.,!?;:()[\]{}"'+=|\\/—–\-~&×]/;
const EXT_NOISE_ONLY_RE = new RegExp(`^[\\s${EXT_NOISE_PUNCT_RE.source.slice(1, -1)}]+$`);

const EXT_PROTECTED_TOKEN_RE = new RegExp(
  [
    "https?:\\/\\/[^\\s\"'<>()[\\]{}，。！？；：、]+",
    "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    "(?<![A-Za-z0-9_])[A-Za-z]:(?:\\\\|\\/(?!\\/))[^\\s\"'<>|*?，。！？；：、)）\\]】}]+",
    "~[\\\\/][^\\s\"'<>()[\\]{}，。！？；：、)）\\]】}]+",
    "\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}(?:[ T]\\d{1,2}:\\d{2}(?::\\d{2})?)?",
    "\\d{1,2}:\\d{2}:\\d{2}",
    "(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{1,5})?",
    "(?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:\\\\[A-Za-z0-9._-]+)+" + EXT_PATH_LOC_OPT,
    "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+(?:\\/[A-Za-z0-9._-]+){2,}" + EXT_PATH_LOC_OPT,
    "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+\\/[A-Za-z0-9._-]+\\.[A-Za-z][A-Za-z0-9]{0,7}" + EXT_PATH_LOC_OPT,
    "#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b",
    "rgba?\\([^)]{3,32}\\)",
    "hsla?\\([^)]{3,32}\\)",
    "\\bv\\d+\\.\\d+(?:\\.\\d+)*(?:[-+][A-Za-z0-9.-]+)?\\b",
    `[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${EXT_FILENAME_EXT_PATTERN}${EXT_PATH_LOC_OPT}(?![A-Za-z0-9_])`,
    "\\d+(?:\\.\\d+)?(?:ms|us|ns|s|m|h|KB|MB|GB|TB|KiB|MiB|GiB|px|em|rem|%)(?![A-Za-z0-9_])",
    "\\b\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?\\b",
    "\\b\\d+\\.\\d+\\b",
    "[A-Za-z_][A-Za-z0-9_]*-[A-Za-z0-9_-]+",
    "[A-Za-z_][A-Za-z0-9_]*",
    "[0-9]+"
  ].join("|"),
  "gi"
);

const EXT_CJK_PARTICLES_2 = new Set([
  "可以", "能够", "需要", "如果", "因为", "所以", "但是", "然后", "或者", "以及",
  "关于", "通过", "使用", "支持", "进行", "已经", "正在", "不会", "不能", "不是",
  "没有", "还是", "而且", "并且", "虽然", "只是", "应该", "可能", "比如", "例如",
  "之后", "之前", "之间", "里面", "上面", "下面", "时候", "问题", "功能", "方式"
]);
const EXT_CJK_PARTICLES_1 = new Set([
  "的", "了", "在", "是", "和", "与", "或", "及", "把", "被", "将", "对", "向",
  "从", "到", "为", "以", "而", "但", "却", "并", "且", "就", "也", "都", "还",
  "再", "又", "更", "最", "很", "让", "给", "跟", "比", "像", "呢", "吗", "吧", "啊"
]);

let lastHash = "";
let lastEventAt = 0;

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function pasteShortcutLabel() {
  return String((mioclip.context && mioclip.context.platform) || "")
    .toLowerCase() === "macos"
    ? "⌘V"
    : "Ctrl+V";
}

function modKeyLabel() {
  return String((mioclip.context && mioclip.context.platform) || "")
    .toLowerCase() === "macos"
    ? "⌘"
    : "Ctrl+";
}

function altKeyLabel() {
  return String((mioclip.context && mioclip.context.platform) || "")
    .toLowerCase() === "macos"
    ? "⌥"
    : "Alt+";
}

const CLIP_PREFS_KEY = "clipboard_prefs_v1";
const LEGACY_CLIP_OPTION_KEYS = ["maxItems", "saveImages", "ignoredApps"];

function parseLegacyBool(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (s === "true" || s === "1") return true;
    if (s === "false" || s === "0") return false;
  }
  return undefined;
}

function readLegacyClipOptions() {
  if (
    typeof mioclip !== "undefined" &&
    mioclip.legacyOptions &&
    typeof mioclip.legacyOptions.getAll === "function"
  ) {
    try {
      const all = mioclip.legacyOptions.getAll();
      if (all && typeof all === "object") return all;
    } catch (_) {}
  }
  return {};
}

function clearLegacyClipOptions() {
  if (
    typeof mioclip !== "undefined" &&
    mioclip.legacyOptions &&
    typeof mioclip.legacyOptions.clear === "function"
  ) {
    try {
      mioclip.legacyOptions.clear(LEGACY_CLIP_OPTION_KEYS);
    } catch (_) {}
  }
}

function loadClipPrefs(options) {
  const raw =
    mioclip.storage && mioclip.storage.sync && typeof mioclip.storage.sync.get === "function"
      ? mioclip.storage.sync.get(CLIP_PREFS_KEY)
      : null;
  const legacy = readLegacyClipOptions();
  const hasLegacyMax =
    Object.prototype.hasOwnProperty.call(legacy, "maxItems") && legacy.maxItems != null && legacy.maxItems !== "";
  const hasLegacySave =
    Object.prototype.hasOwnProperty.call(legacy, "saveImages") && parseLegacyBool(legacy.saveImages) !== undefined;
  const hasLegacyIgnored =
    Object.prototype.hasOwnProperty.call(legacy, "ignoredApps") && typeof legacy.ignoredApps === "string";
  const hasAnyLegacy = hasLegacyMax || hasLegacySave || hasLegacyIgnored;

  const optMax = hasLegacyMax ? Number(legacy.maxItems) : Number(options && options.maxItems);
  const rawMax = raw && Number.isFinite(Number(raw.maxItems)) ? Number(raw.maxItems) : optMax;
  const maxItems =
    Number.isFinite(rawMax) && rawMax > 0 ? Math.min(Math.max(Math.round(rawMax), 10), 1000) : 100;

  let saveImages;
  if (raw && typeof raw.saveImages === "boolean") {
    saveImages = raw.saveImages;
  } else if (hasLegacySave) {
    saveImages = parseLegacyBool(legacy.saveImages);
  } else {
    saveImages = !options || options.saveImages !== false;
  }

  const ignoredApps =
    raw && typeof raw.ignoredApps === "string"
      ? raw.ignoredApps
      : hasLegacyIgnored
        ? legacy.ignoredApps
        : options && typeof options.ignoredApps === "string"
          ? options.ignoredApps
          : "1password,bitwarden,keepass,keepassxc";

  const ocrExtId = raw && typeof raw.ocrExtId === "string" ? raw.ocrExtId.trim() : "";
  const prefs = { maxItems, saveImages, ignoredApps, ocrExtId };

  if (!raw && hasAnyLegacy) {
    saveClipPrefs(prefs);
  }
  return prefs;
}

function saveClipPrefs(prefs) {
  if (!mioclip.storage || !mioclip.storage.sync || typeof mioclip.storage.sync.set !== "function") {
    return;
  }
  mioclip.storage.sync.set(CLIP_PREFS_KEY, {
    maxItems: Number(prefs.maxItems) || 100,
    saveImages: prefs.saveImages !== false,
    ignoredApps: String(prefs.ignoredApps || ""),
    ocrExtId: String(prefs.ocrExtId || "").trim()
  });
  clearLegacyClipOptions();
}

function listOcrExtensions() {
  if (!mioclip.extensions || typeof mioclip.extensions.list !== "function") return [];
  try {
    const list = mioclip.extensions.list({ provides: "ocr.image" });
    if (!Array.isArray(list)) return [];
    return list.filter(
      (e) =>
        e &&
        e.id &&
        Array.isArray(e.provides) &&
        e.provides.some((p) => String(p).toLowerCase() === "ocr.image")
    );
  } catch (_) {
    return [];
  }
}

function buildClipSettingsDoc(options) {
  const prefs = loadClipPrefs(options);
  const ocrList = listOcrExtensions();
  const ocrOptions = ocrList.map((ext) => ({
    value: ext.id,
    label: ext.name || ext.id,
    keywords: [ext.id]
  }));
  const safeOcrExt = ocrOptions.some((o) => o.value === prefs.ocrExtId) ? prefs.ocrExtId : "";
  return {
    title: tr("剪贴板历史 · 设置", "Clipboard History · Settings"),
    icon: "clipboard",
    width: 480,
    maxHeight: 460,
    blocks: [
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("最多保留非收藏条数", "Max unpinned items") },
          {
            type: "select",
            id: "setMaxItems",
            value: String(prefs.maxItems),
            options: [
              { value: "50", label: "50" },
              { value: "100", label: "100" },
              { value: "200", label: "200" },
              { value: "500", label: "500" }
            ],
            on: { change: { action: "saveSettings" } }
          }
        ]
      },
      {
        type: "toggle",
        id: "setSaveImages",
        label: tr("保存复制的图片", "Save copied images"),
        checked: prefs.saveImages,
        on: { change: { action: "saveSettings" } }
      },
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("忽略记录的应用（逗号分隔）", "Ignored apps (comma-separated)") },
          {
            type: "input",
            id: "setIgnoredApps",
            value: prefs.ignoredApps,
            placeholder: "1password,bitwarden,keepass,keepassxc",
            on: { change: { action: "saveSettings" } }
          }
        ]
      },
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("图片 OCR 扩展（仅显示支持 ocr.image 的扩展）", "Image OCR Extension (ocr.image providers only)") },
          {
            type: "select",
            id: "setOcrExt",
            value: safeOcrExt,
            options: ocrOptions,
            searchable: true,
            clearable: true,
            placeholder:
              ocrOptions.length > 0
                ? tr(`自动（当前：${ocrOptions[0].label}）`, `Auto (Current: ${ocrOptions[0].label})`)
                : tr("自动（默认 OCR 扩展）", "Auto (Default OCR)"),
            emptyText: tr("未安装支持图片 OCR 的扩展", "No OCR extension installed"),
            on: { change: { action: "saveSettings" } }
          }
        ]
      }
    ]
  };
}

function clampMaxItems(options) {
  return loadClipPrefs(options).maxItems;
}

function isIgnoredApp(sourceApp, options) {
  const app = String(sourceApp || "").trim().toLowerCase();
  if (!app) return false;
  const raw = loadClipPrefs(options).ignoredApps;
  const tokens = raw
    .split(/[,;\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    if (app.includes(tokens[i])) return true;
  }
  return false;
}

function dataDir() {
  return mioclip.context && mioclip.context.dataDir ? String(mioclip.context.dataDir) : "";
}

function cacheDir() {
  return mioclip.context && mioclip.context.cacheDir ? String(mioclip.context.cacheDir) : "";
}

function indexPath() {
  const d = dataDir();
  return d ? `${d}/index.json` : null;
}

function joinPath(base, rel) {
  const b = String(base || "").replace(/[\\/]+$/, "");
  const r = String(rel || "").replace(/^[\\/]+/, "");
  return `${b}/${r}`;
}

function baseNameOf(p) {
  const parts = String(p || "").split(/[\\/]/);
  return parts[parts.length - 1] || "";
}

function isSafeRelativeZipPath(rel) {
  const s = String(rel || "").replace(/\\/g, "/");
  if (!s || s.startsWith("/") || s.includes(":") || s.includes("\0")) return false;
  const parts = s.split("/");
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === ".." || parts[i] === ".") return false;
  }
  return true;
}

function hasArchiveZip() {
  return !!(mioclip.archive && typeof mioclip.archive.zip === "function");
}

function hasArchiveUnzip() {
  return !!(mioclip.archive && typeof mioclip.archive.unzip === "function");
}

function copyFileCrossCompat(src, dst) {
  if (mioclip.fs && typeof mioclip.fs.copyFile === "function") {
    mioclip.fs.copyFile(src, dst, { overwrite: true });
    return true;
  }
  if (mioclip.fs && typeof mioclip.fs.readBase64 === "function" && typeof mioclip.fs.writeBase64 === "function") {
    const b64 = mioclip.fs.readBase64(src);
    mioclip.fs.writeBase64(dst, b64);
    return true;
  }
  return false;
}

function externalizeLargeText(item) {
  const d = dataDir();
  if (item && item.kind === "text" && typeof item.text === "string" && item.text.length > INLINE_TEXT_MAX && d) {
    const blobKey = String(item.hash || `m-${item.id}`).replace(/[^a-zA-Z0-9._-]/g, "_");
    const blobPath = `${d}/blobs/${blobKey}.txt`;
    try {
      mioclip.fs.writeText(blobPath, item.text);
      item.blobPath = blobPath;
      item.text = null;
    } catch (_) {}
  }
}

function parseColorHex(raw) {
  const s = String(raw || "").trim();
  if (/^#([0-9a-fA-F]{3})$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toUpperCase();
  }
  if (/^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.test(s)) {
    return s.slice(0, 7).toUpperCase();
  }
  const rgb = s.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i);
  if (rgb) {
    const hex = (v) => Math.max(0, Math.min(255, Number(v) || 0)).toString(16).padStart(2, "0");
    return `#${hex(rgb[1])}${hex(rgb[2])}${hex(rgb[3])}`.toUpperCase();
  }
  return null;
}

function classifyText(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return "text";
  if (!/\s/.test(trimmed) && (/^https?:\/\/\S+$/i.test(trimmed) || /^www\.\S+\.\S+$/i.test(trimmed))) {
    return "link";
  }
  if (
    /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed) ||
    /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[\d.]+)?\s*\)$/i.test(trimmed) ||
    /^hsla?\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*[\d.]+)?\s*\)$/i.test(trimmed)
  ) {
    return "color";
  }
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      JSON.parse(trimmed);
      return "code";
    } catch (_) {}
  }
  let score = 0;
  if (/^\s*(#!\/|import |from |export |const |let |var |function |def |class |pub |fn |SELECT |INSERT |UPDATE |DELETE |CREATE TABLE )/m.test(trimmed)) score += 2;
  if (/=>|::|===|!==|->|<\w+[\s>]/.test(trimmed)) score += 1;
  if (trimmed.includes("\n") && /[;{}]\s*$/m.test(trimmed)) score += 2;
  if (trimmed.startsWith("```")) score += 2;
  if (score >= 2) return "code";
  return "text";
}

function getCategory(item) {
  if (!item) return "text";
  if (item.kind === "image") return "image";
  if (item.kind === "files") return "files";
  if (item.category && ["text", "link", "color", "code", "files"].includes(item.category)) {
    return item.category;
  }
  const sample = typeof item.text === "string" ? item.text : item.preview || "";
  return classifyText(sample);
}

function categoryLabel(cat) {
  switch (cat) {
    case "link":
      return tr("链接", "Link");
    case "color":
      return tr("颜色", "Color");
    case "code":
      return tr("代码", "Code");
    case "image":
      return tr("图片", "Image");
    case "files":
      return tr("文件", "Files");
    default:
      return tr("文本", "Text");
  }
}

function simpleHash(prefix, text) {
  const s = `${prefix}:${text}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function loadItems() {
  const p = indexPath();
  if (p) {
    try {
      if (mioclip.fs.exists(p)) {
        const parsed = JSON.parse(mioclip.fs.readText(p));
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch (_) {
      return [];
    }
    const legacy = mioclip.storage.get("items");
    if (Array.isArray(legacy) && legacy.length > 0) {
      const migrated = legacy.map((it) => {
        const copy = Object.assign({}, it);
        externalizeLargeText(copy);
        return copy;
      });
      try {
        mioclip.fs.writeText(p, JSON.stringify(migrated));
        mioclip.storage.remove("items");
      } catch (_) {}
      return migrated;
    }
    return [];
  }
  const raw = mioclip.storage.get("items");
  return Array.isArray(raw) ? raw.slice() : [];
}

function saveItems(items) {
  const p = indexPath();
  if (p) {
    mioclip.fs.writeText(p, JSON.stringify(items));
    return;
  }
  mioclip.storage.set("items", items);
}

function safeRemove(path) {
  if (!path) return;
  try {
    mioclip.fs.remove(String(path));
  } catch (_) {}
}

function buildPreview(text) {
  const trimmed = String(text || "").trim();
  const lines = trimmed.split(/\r?\n/);
  let out = "";
  let lineCount = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].replace(/\s+$/, "");
    if (lineCount > 0) {
      if (out.length + 1 >= PREVIEW_MAX_CHARS) {
        out += "…";
        break;
      }
      out += "\n";
    }
    lineCount += 1;
    if (lineCount > 3) {
      out += "…";
      break;
    }
    if (out.length + l.length > PREVIEW_MAX_CHARS) {
      out += l.slice(0, Math.max(0, PREVIEW_MAX_CHARS - out.length)) + "…";
      break;
    }
    out += l;
  }
  return out;
}

function readFullText(item) {
  if (!item || item.kind !== "text") return "";
  if (typeof item.text === "string") return item.text;
  if (item.blobPath) {
    try {
      return mioclip.fs.readText(item.blobPath);
    } catch (_) {
      return item.preview || "";
    }
  }
  return item.preview || "";
}

function handoffToActionBar(text, winPinned) {
  const clean = String(text || "");
  if (!clean.trim()) return;
  if (typeof mioclip.sleep === "function") mioclip.sleep(80);
  if (typeof mioclip.triggerActions === "function") mioclip.triggerActions(clean);
  if (!winPinned && typeof mioclip.closeUI === "function") mioclip.closeUI();
}

function cleanupUnreferencedFiles(removed, kept) {
  const livePaths = new Set();
  for (let i = 0; i < kept.length; i++) {
    const it = kept[i];
    if (it.imagePath) livePaths.add(it.imagePath);
    if (it.thumbPath) livePaths.add(it.thumbPath);
    if (it.blobPath) livePaths.add(it.blobPath);
  }
  for (let i = 0; i < removed.length; i++) {
    const it = removed[i];
    if (it.imagePath && !livePaths.has(it.imagePath)) safeRemove(it.imagePath);
    if (it.thumbPath && !livePaths.has(it.thumbPath)) safeRemove(it.thumbPath);
    if (it.blobPath && !livePaths.has(it.blobPath)) safeRemove(it.blobPath);
  }
}

function pruneUnpinned(items, maxItems) {
  let seen = 0;
  const kept = [];
  const removed = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.pinned) {
      kept.push(it);
      continue;
    }
    seen += 1;
    if (seen <= maxItems) kept.push(it);
    else removed.push(it);
  }
  if (removed.length > 0) cleanupUnreferencedFiles(removed, kept);
  return kept;
}

function formatShortTime(epochMs) {
  if (!epochMs) return "";
  try {
    const d = new Date(Number(epochMs));
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  } catch (_) {
    return "";
  }
}

function toPlainText(raw) {
  return String(raw || "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

function buildRowStyle(isImage, isSelected) {
  const style = {
    padding: isImage ? [8, 10] : [7, 10],
    radius: 8,
    minHeight: isImage ? 76 : 52,
    hoverBg: ROW_HOVER_BG
  };
  if (isSelected) style.bg = ROW_SELECTED_BG;
  return style;
}

function buildMetaLine(item, cat) {
  const parts = [];
  if (item.alias && String(item.alias).trim()) {
    parts.push(`[${String(item.alias).trim()}]`);
  }
  if (cat !== "text" && cat !== "image") {
    parts.push(categoryLabel(cat));
  }
  if (item.kind === "files") {
    const fc = Array.isArray(item.files) ? item.files.length : 0;
    parts.push(isEn() ? `${fc} item(s)` : `${fc} 项`);
  } else if (item.kind !== "image") {
    const n = item.charCount || 0;
    parts.push(isEn() ? `${n} chars` : `${n} 字符`);
  }
  if (item.sourceApp && String(item.sourceApp).trim().length > 0) {
    parts.push(String(item.sourceApp));
  }
  const tm = formatShortTime(item.updatedAtMs);
  if (tm) parts.push(tm);
  return parts.join(" · ");
}

function countCategories(items, tab) {
  const counts = { all: 0, text: 0, image: 0, files: 0, link: 0, color: 0, code: 0 };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (tab === "pinned" && !it.pinned) continue;
    counts.all += 1;
    const cat = getCategory(it);
    counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

function filterItems(items, tab, category, query) {
  const qRaw = String(query || "").trim();
  const q = qRaw.toLowerCase();
  const catFilter = category || "all";
  const candidates = items.filter((it) => {
    if (tab === "pinned" && !it.pinned) return false;
    if (catFilter !== "all" && getCategory(it) !== catFilter) return false;
    return true;
  });
  if (!q) return candidates;
  if (mioclip.text && typeof mioclip.text.pinyinFilter === "function") {
    const haystacks = candidates.map((it) =>
      [
        it.alias,
        it.preview,
        it.sourceApp,
        typeof it.text === "string" ? it.text.slice(0, 4000) : "",
        Array.isArray(it.files) ? it.files.join("\n") : ""
      ]
        .filter(Boolean)
        .join("\n")
    );
    try {
      const matched = new Set(mioclip.text.pinyinFilter(haystacks, qRaw));
      return candidates.filter((it, idx) => {
        if (matched.has(idx)) return true;
        return typeof it.text === "string" && it.text.length > 4000 && it.text.toLowerCase().includes(q);
      });
    } catch (_) {
      // Fallback to literal substring matching if host call fails.
    }
  }
  return candidates.filter((it) => {
    if (String(it.alias || "").toLowerCase().includes(q)) return true;
    if (String(it.preview || "").toLowerCase().includes(q)) return true;
    if (String(it.sourceApp || "").toLowerCase().includes(q)) return true;
    if (typeof it.text === "string" && it.text.toLowerCase().includes(q)) return true;
    if (Array.isArray(it.files) && it.files.some((f) => String(f).toLowerCase().includes(q))) return true;
    return false;
  });
}

function emptyMessage(tab, category, query) {
  if (String(query || "").trim().length > 0 || (category && category !== "all")) {
    return tr("未找到匹配记录", "No matching entries");
  }
  return tab === "pinned"
    ? tr("暂无收藏记录", "No favorite entries yet")
    : tr("暂无剪贴板记录，复制任意文字或图片试试", "No clipboard history yet");
}

function buildTabsNode(tab, items) {
  const pinnedCount = items.filter((it) => it.pinned).length;
  return {
    type: "tabs",
    id: "tab",
    variant: "segmented",
    value: tab,
    style: { flex: 1 },
    tabs: [
      { id: "all", label: `${tr("全部", "All")} (${items.length})` },
      { id: "pinned", label: `${tr("收藏", "Favorites")} (${pinnedCount})` }
    ],
    on: { change: { action: "switchTab" } }
  };
}

function buildCategorySelectNode(tab, category, items) {
  const c = countCategories(items, tab);
  return {
    type: "select",
    id: "catFilter",
    value: category || "all",
    style: { width: 126 },
    options: [
      { value: "all", label: `${tr("全部类型", "All Types")} (${c.all})` },
      { value: "text", label: `${tr("文本", "Text")} (${c.text})` },
      { value: "image", label: `${tr("图片", "Image")} (${c.image})` },
      { value: "files", label: `${tr("文件", "Files")} (${c.files})` },
      { value: "link", label: `${tr("链接", "Links")} (${c.link})` },
      { value: "color", label: `${tr("颜色", "Colors")} (${c.color})` },
      { value: "code", label: `${tr("代码", "Code")} (${c.code})` }
    ],
    on: { change: { action: "switchCategory" } }
  };
}

function buildHeaderMenuNode() {
  const exportLabel = tr("导出备份 (.zip 含图片)", "Export Backup (.zip)");
  const importLabel = tr("导入备份 (.zip)", "Import Backup (.zip)");
  return {
    type: "menu",
    id: "headerMore",
    icon: "moreHorizontal",
    variant: "ghost",
    placement: "bottom",
    align: "end",
    width: 220,
    tooltip: tr("更多操作", "More actions"),
    items: [
      { id: "refresh", label: tr("刷新", "Refresh"), icon: "rotateCw", on: { press: { action: "refresh" } } },
      { divider: true },
      { id: "export", label: exportLabel, icon: "download", on: { press: { action: "exportBackup" } } },
      { id: "import", label: importLabel, icon: "upload", on: { press: { action: "importBackup" } } },
      { divider: true },
      {
        id: "clearUnpinned",
        label: tr("清空非收藏", "Clear Unpinned"),
        icon: "trash",
        tone: "danger",
        confirm: {
          title: tr("清空非收藏记录", "Clear Unpinned Items"),
          message: tr("将删除所有未收藏的剪贴板记录，已收藏记录会保留。", "Deletes all unpinned items while keeping favorites."),
          confirmLabel: tr("确认清空", "Clear"),
          cancelLabel: tr("取消", "Cancel"),
          destructive: true
        },
        on: { press: { action: "clearUnpinned" } }
      }
    ]
  };
}

function buildRow(item, idx, selectedIdx) {
  const isImage = item.kind === "image";
  const cat = getCategory(item);
  const mainChildren = [];

  if (idx < 9) {
    mainChildren.push({
      type: "text",
      tone: "muted",
      text: String(idx + 1),
      mono: true,
      style: { fontSize: 10.5, width: 14, align: "center", opacity: 0.7 }
    });
  }

  if (isImage && (item.thumbPath || item.imagePath)) {
    mainChildren.push({
      type: "image",
      id: `clip-img-${item.id}`,
      src: item.thumbPath || item.imagePath,
      width: 88,
      height: 58,
      fit: "contain",
      style: { radius: 6, bg: THUMB_BG }
    });
  } else if (cat === "color") {
    const swatch = parseColorHex(item.preview || item.text);
    if (swatch) {
      mainChildren.push({
        type: "text",
        text: " ",
        style: {
          bg: swatch,
          width: 18,
          height: 18,
          radius: 4,
          borderWidth: 1,
          borderColor: { light: "#00000024", dark: "#FFFFFF38" }
        }
      });
    }
  } else if (cat === "files") {
    mainChildren.push({ type: "icon", name: "folder", size: 16, tone: "primary" });
  } else if (cat === "link") {
    mainChildren.push({ type: "icon", name: "link", size: 15, tone: "primary" });
  } else if (cat === "code") {
    mainChildren.push({ type: "icon", name: "code", size: 15, tone: "muted" });
  }

  const titleText = isImage
    ? (item.alias ? String(item.alias) : `${item.width || 0} × ${item.height || 0}`)
    : String(item.preview || "").replace(/\r?\n+/g, " ");

  mainChildren.push({
    type: "col",
    gap: "none",
    style: { flex: 1 },
    children: [
      {
        type: "text",
        text: titleText,
        weight: "medium",
        style: { fontSize: 13, wrap: false }
      },
      {
        type: "text",
        tone: "muted",
        text: buildMetaLine(item, cat),
        style: { fontSize: 11.5, wrap: false, padding: [2, 0, 0, 0] }
      }
    ]
  });

  const rowOn = { press: { action: "paste", payload: { id: item.id } } };

  const children = [
    {
      type: "row",
      id: `clip-main-${item.id}`,
      gap: "sm",
      align: "center",
      style: { flex: 1 },
      on: rowOn,
      children: mainChildren
    }
  ];

  if (item.pinned) {
    children.push({
      type: "button",
      id: `clip-pin-${item.id}`,
      icon: "star",
      variant: "ghost",
      tooltip: tr("取消收藏", "Unfavorite"),
      style: { color: "#F59E0B" },
      on: { press: { action: "togglePin", payload: { id: item.id } } }
    });
  }

  const isFiles = item.kind === "files";
  const menuItems = [];
  if (!isFiles) {
    menuItems.push({
      id: "detail",
      label: tr("查看 / 编辑", "Preview / Edit"),
      icon: "eye",
      on: { press: { action: "openDetail", payload: { id: item.id } } }
    });
  }
  if (isFiles) {
    menuItems.push({
      id: "reveal",
      label: tr("打开所在位置", "Reveal file"),
      icon: "folder-open",
      on: { press: { action: "revealFile", payload: { id: item.id } } }
    });
    menuItems.push({
      id: "copyPaths",
      label: tr("复制文件路径", "Copy paths"),
      icon: "file-text",
      on: { press: { action: "copyFilePaths", payload: { id: item.id } } }
    });
  } else if (!isImage) {
    menuItems.push({
      id: "extract",
      label: tr("拆词 / 提取", "Split / Extract"),
      icon: "scissors",
      on: { press: { action: "openExtract", payload: { id: item.id } } }
    });
    menuItems.push({
      id: "plain",
      label: tr("无格式粘贴", "Paste plain text"),
      shortcut: `${modKeyLabel()}↵`,
      icon: "eraser",
      on: { press: { action: "pastePlain", payload: { id: item.id } } }
    });
    menuItems.push({
      id: "actions",
      label: tr("用动作条处理", "Run actions"),
      shortcut: `${altKeyLabel()}↵`,
      icon: "zap",
      on: { press: { action: "triggerActions", payload: { id: item.id } } }
    });
  } else if (item.imagePath) {
    menuItems.push({
      id: "scanCode",
      label: tr("识别二维码 / 条码", "Scan QR / Barcode"),
      icon: "qr-code",
      on: { press: { action: "scanImage", payload: { id: item.id } } }
    });
    menuItems.push({
      id: "ocr",
      label: tr("OCR 提取文字", "OCR Extract Text"),
      icon: "scan-text",
      on: { press: { action: "ocrImage", payload: { id: item.id } } }
    });
    menuItems.push({
      id: "reveal",
      label: tr("打开文件位置", "Reveal file"),
      icon: "folder-open",
      on: { press: { action: "revealFile", payload: { id: item.id } } }
    });
  }
  menuItems.push({
    id: "copy",
    label: tr("仅复制", "Copy only"),
    icon: "copy",
    on: { press: { action: "copy", payload: { id: item.id } } }
  });
  menuItems.push({
    id: "pin",
    label: item.pinned ? tr("取消收藏", "Unfavorite") : tr("收藏", "Favorite"),
    icon: "star",
    on: { press: { action: "togglePin", payload: { id: item.id } } }
  });
  menuItems.push({ divider: true });
  menuItems.push({
    id: "del",
    label: tr("删除", "Delete"),
    icon: "trash",
    tone: "danger",
    on: { press: { action: "delete", payload: { id: item.id } } }
  });

  if (!isImage && !isFiles) {
    children.push({
      type: "button",
      id: `clip-actions-${item.id}`,
      icon: "zap",
      variant: "ghost",
      tooltip: tr("用动作条处理", "Run actions"),
      on: { press: { action: "triggerActions", payload: { id: item.id } } }
    });
  } else if (isImage && item.imagePath) {
    children.push({
      type: "button",
      id: `clip-scan-${item.id}`,
      icon: "qr-code",
      variant: "ghost",
      tooltip: tr("识别二维码 / 条码", "Scan QR / Barcode"),
      on: { press: { action: "scanImage", payload: { id: item.id } } }
    });
  }

  children.push({
    type: "menu",
    id: `clip-more-${item.id}`,
    icon: "moreHorizontal",
    variant: "ghost",
    placement: "auto",
    align: "end",
    width: 210,
    tooltip: tr("更多操作", "More actions"),
    items: menuItems
  });

  return {
    type: "row",
    id: `clip-item-${item.id}`,
    gap: "xs",
    align: "center",
    style: buildRowStyle(isImage, idx === selectedIdx),
    contextMenu: menuItems,
    children
  };
}

function buildRows(visible, selectedIdx) {
  return visible.map((it, idx) => buildRow(it, idx, selectedIdx));
}

function buildMainDoc(tab, category, query, selectedIdx, items) {
  const cat = category || "all";
  const visible = filterItems(items, tab, cat, query);
  const clamped = visible.length === 0 ? 0 : Math.min(Math.max(0, selectedIdx), visible.length - 1);
  const visibleIds = visible.map((it) => it.id);
  const visibleMeta = visible.map((it) => ({ id: it.id, isImage: it.kind === "image" }));
  const shortcuts = {
    down: { action: "moveDown" },
    up: { action: "moveUp" },
    tab: { action: "toggleTab" },
    enter: { action: "pasteSelected" },
    "mod+enter": { action: "pastePlainSelected" },
    "alt+enter": { action: "triggerActionsSelected" }
  };
  for (let i = 1; i <= 9; i++) {
    shortcuts[`mod+${i}`] = { action: "pasteIndex", payload: { index: i - 1 } };
  }

  return {
    title: tr("剪贴板历史", "Clipboard History"),
    icon: "clipboard",
    help: isEn()
      ? `Click / ↵: Paste item\n${modKeyLabel()}1–9: Quick paste top 9\n${modKeyLabel()}↵: Paste plain text\n⚡ / ${altKeyLabel()}↵: Run actions bar\n↑↓ Select · Tab Favorites · Esc Close\nRight-click / ···: More actions`
      : `点击 / ↵：直接粘贴\n${modKeyLabel()}1–9：秒贴前 9 条\n${modKeyLabel()}↵：无格式粘贴\n⚡ / ${altKeyLabel()}↵：用动作条处理\n↑↓ 选择 · Tab 切换收藏 · Esc 关闭\n右键 / ···：更多操作`,
    width: 610,
    maxHeight: 620,
    window: {
      movable: true,
      closeOnBlur: true,
      alwaysOnTop: false,
      resizable: true,
      minWidth: 500,
      minHeight: 420,
      showCopy: false,
      showPin: true,
      showSettings: false,
      rememberPosition: "clipboard-history"
    },
    state: {
      view: "main",
      tab,
      category: cat,
      query,
      selectedIdx: clamped,
      visibleIds,
      visibleMeta
    },
    header: {
      type: "col",
      gap: "sm",
      children: [
        {
          type: "row",
          gap: "sm",
          align: "center",
          children: [buildTabsNode(tab, items), buildHeaderMenuNode()]
        },
        {
          type: "row",
          gap: "xs",
          align: "center",
          children: [
            {
              type: "input",
              id: "q",
              value: query,
              autoFocus: true,
              style: { flex: 1 },
              placeholder: tr("搜索内容、备注或来源应用…", "Search text, alias, or source app…"),
              on: {
                change: { action: "search", debounceMs: 50 },
                submit: { action: "pasteSelected" }
              }
            },
            buildCategorySelectNode(tab, cat, items),
            {
              type: "button",
              id: "clearSearch",
              icon: "x",
              variant: "ghost",
              tooltip: tr("清除搜索", "Clear search"),
              on: { press: { action: "clearSearch" } }
            }
          ]
        }
      ]
    },
    blocks: [
      {
        type: "text",
        id: "emptyHint",
        hidden: visible.length > 0,
        tone: "muted",
        style: { align: "center", padding: [24, 12] },
        text: emptyMessage(tab, cat, query)
      },
      {
        type: "scroll",
        id: "clipList",
        hidden: visible.length === 0,
        virtualized: true,
        estimatedItemHeight: 64,
        style: { flex: 1 },
        gap: "xs",
        children: buildRows(visible, clamped)
      }
    ],
    footer: {
      type: "text",
      tone: "muted",
      size: "xs",
      text: tr(
        `↵ 粘贴 · ${modKeyLabel()}1–9 秒贴 · ⚡/${altKeyLabel()}↵ 动作条 · 右键 菜单 · Esc 关闭`,
        `↵ Paste · ${modKeyLabel()}1–9 Quick · ⚡/${altKeyLabel()}↵ Actions · Right-click Menu · Esc Close`
      )
    },
    shortcuts
  };
}

function patchMainView(tab, category, query, selectedIdx, items, clearInput, scrollTop) {
  const cat = category || "all";
  const visible = filterItems(items, tab, cat, query);
  const clamped = visible.length === 0 ? 0 : Math.min(Math.max(0, selectedIdx), visible.length - 1);
  const visibleIds = visible.map((it) => it.id);
  const visibleMeta = visible.map((it) => ({ id: it.id, isImage: it.kind === "image" }));
  const ops = [
    { op: "replaceNode", id: "tab", node: buildTabsNode(tab, items) },
    { op: "replaceNode", id: "catFilter", node: buildCategorySelectNode(tab, cat, items) },
    {
      op: "patchNode",
      id: "emptyHint",
      patch: { hidden: visible.length > 0, text: emptyMessage(tab, cat, query) }
    },
    { op: "patchNode", id: "clipList", patch: { hidden: visible.length === 0 } },
    { op: "replaceChildren", id: "clipList", children: buildRows(visible, clamped) },
    {
      op: "setState",
      value: { view: "main", tab, category: cat, query, selectedIdx: clamped, visibleIds, visibleMeta },
      merge: true
    }
  ];
  if (scrollTop && visible.length > 0 && clamped === 0) {
    ops.push({ op: "scrollTo", id: "clipList", to: "top" });
  }
  if (clearInput) {
    ops.unshift({ op: "patchNode", id: "q", patch: { value: "" } });
  }
  mioclip.patchUI(ops, { mode: "atomic" });
}

function buildDetailDoc(item, mainCtx) {
  const isImage = item.kind === "image";
  const fullText = isImage ? "" : readFullText(item);
  const cat = getCategory(item);
  const metaParts = [categoryLabel(cat)];
  if (isImage) metaParts.push(`${item.width || 0} × ${item.height || 0}`);
  else metaParts.push(isEn() ? `${fullText.length} chars` : `${fullText.length} 字符`);
  if (item.sourceApp) metaParts.push(String(item.sourceApp));
  const tm = formatShortTime(item.updatedAtMs);
  if (tm) metaParts.push(tm);

  const blocks = [
    { type: "text", size: "xs", tone: "muted", text: metaParts.join(" · ") },
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("备注 / 别名（便于搜索）", "Alias / Note (searchable)") },
        {
          type: "input",
          id: "detailAlias",
          value: String(item.alias || ""),
          placeholder: tr("可选，如：测试账号 / 公司邮箱", "Optional, e.g. Work email"),
          maxLength: 120
        }
      ]
    }
  ];

  if (isImage && item.imagePath) {
    blocks.push({
      type: "row",
      align: "center",
      style: { padding: [6, 6], radius: 8, bg: THUMB_BG },
      children: [
        {
          type: "image",
          id: "detailImg",
          src: item.imagePath,
          width: 480,
          height: 300,
          fit: "contain"
        }
      ]
    });
  } else {
    blocks.push({
      type: "col",
      gap: "xs",
      style: { flex: 1 },
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("内容", "Content") },
        {
          type: "input",
          id: "detailText",
          value: fullText.slice(0, 4000),
          multiline: true,
          rows: 10,
          maxLength: 4000,
          placeholder: tr("编辑内容…", "Edit content…")
        }
      ]
    });
    if (fullText.length > 4000) {
      blocks.push({
        type: "text",
        size: "xs",
        tone: "warning",
        text: tr(
          `内容共 ${fullText.length} 字符，编辑框仅展示前 4000 字符；若只需保存备注请勿修改正文。`,
          `Item has ${fullText.length} chars; editor shows first 4000. Leave content unchanged if only saving alias.`
        )
      });
    }
  }

  const footerChildren = [
    {
      type: "button",
      id: "detailBack",
      icon: "chevron-left",
      label: tr("返回", "Back"),
      variant: "ghost",
      on: { press: { pop: true } }
    },
    { type: "spacer" }
  ];

  if (isImage) {
    if (item.imagePath) {
      footerChildren.push({
        type: "button",
        id: "detailScan",
        icon: "qr-code",
        label: tr("识别码", "Scan Code"),
        variant: "secondary",
        on: { press: { action: "scanImage", payload: { id: item.id } } }
      });
      footerChildren.push({
        type: "button",
        id: "detailOcr",
        icon: "scan-text",
        label: tr("OCR 提字", "OCR"),
        variant: "secondary",
        on: { press: { action: "ocrImage", payload: { id: item.id } } }
      });
      footerChildren.push({
        type: "button",
        id: "detailReveal",
        icon: "folder-open",
        label: tr("位置", "Reveal"),
        variant: "secondary",
        on: { press: { action: "revealFile", payload: { id: item.id } } }
      });
    }
    footerChildren.push({
      type: "button",
      id: "detailSave",
      label: tr("保存备注", "Save Alias"),
      variant: "secondary",
      on: { press: { action: "saveDetail", payload: { id: item.id, pasteAfter: false, truncated: false } } }
    });
    footerChildren.push({
      type: "button",
      id: "detailPaste",
      label: tr("粘贴", "Paste"),
      variant: "primary",
      on: { press: { action: "paste", payload: { id: item.id } } }
    });
  } else {
    footerChildren.push({
      type: "button",
      id: "detailExtract",
      icon: "scissors",
      label: tr("拆词", "Extract"),
      variant: "secondary",
      on: { press: { action: "openExtract", payload: { id: item.id } } }
    });
    footerChildren.push({
      type: "button",
      id: "detailSave",
      label: tr("保存", "Save"),
      variant: "secondary",
      on: { press: { action: "saveDetail", payload: { id: item.id, pasteAfter: false, truncated: fullText.length > 4000 } } }
    });
    footerChildren.push({
      type: "button",
      id: "detailSavePaste",
      label: tr("保存并粘贴", "Save & Paste"),
      variant: "primary",
      on: { press: { action: "saveDetail", payload: { id: item.id, pasteAfter: true, truncated: fullText.length > 4000 } } }
    });
  }

  return {
    title: isImage ? tr("图片详情", "Image Detail") : tr("查看 / 编辑", "Preview / Edit"),
    icon: isImage ? "image" : "edit",
    width: 600,
    maxHeight: 600,
    state: {
      view: "detail",
      detailId: item.id,
      tab: mainCtx.tab,
      category: mainCtx.category,
      query: mainCtx.query,
      selectedIdx: mainCtx.selectedIdx,
      visibleIds: mainCtx.visibleIds,
      visibleMeta: mainCtx.visibleMeta
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: footerChildren
    }
  };
}

function extStripTrailingPunct(val) {
  let s = String(val || "").replace(/[）\]】}>。，、;；:："'`]+$/, "");
  while (s.endsWith(")")) {
    if (/\.[A-Za-z][A-Za-z0-9]{0,7}\(\d+(?:,\s*\d+)?\)$/.test(s)) break;
    s = s.slice(0, -1);
  }
  return s.replace(/[）\]】}>。，、;；:："'`]+$/, "");
}

function extSplitPathLocation(raw) {
  const s = String(raw || "");
  if (!s) return { path: s, loc: null, label: null };
  const lastSep = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
  const tail = s.slice(lastSep + 1);
  let m = tail.match(/:(\d+(?::\d+)?(?:-\d+(?::\d+)?)?)$/);
  if (m && s.length - m[0].length > 2) {
    const base = s.slice(0, s.length - m[0].length);
    if (base && !/[:\\/]$/.test(base)) {
      return { path: base, loc: m[0], label: `L${m[1]}` };
    }
  }
  m = tail.match(/#(L\d+(?:C\d+)?(?:-L?\d+(?:C\d+)?)?)$/i);
  if (m && s.length - m[0].length > 2) {
    const base = s.slice(0, s.length - m[0].length);
    if (base && !/[:\\/]$/.test(base)) {
      return { path: base, loc: m[0], label: m[1].toUpperCase() };
    }
  }
  m = tail.match(/\((\d+(?:,\s*\d+)?)\)$/);
  if (m && s.length - m[0].length > 2) {
    const base = s.slice(0, s.length - m[0].length);
    const filePart = base.slice(lastSep + 1);
    if (/\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(filePart)) {
      return { path: base, loc: m[0], label: `L${m[1].replace(/\s+/g, "")}` };
    }
  }
  return { path: s, loc: null, label: null };
}

function extIsAbsLocalPath(p) {
  const s = String(p || "");
  return /^[A-Za-z]:[\\/]/.test(s) || /^\/[^/]/.test(s) || /^~[\\/]/.test(s);
}

function extIsCjkChar(ch) {
  return !!ch && /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/.test(ch);
}

function extIsWordAscii(ch) {
  return !!ch && /[A-Za-z0-9_]/.test(ch);
}

function extIsClosingPunct(ch) {
  return !!ch && /^[,.;:!?)}\]"'，。！？；：、）》】」』”’]/.test(ch);
}

function extIsOpeningPunct(ch) {
  return !!ch && /^[(\[{"'（《【「『“‘]/.test(ch);
}

function uniqueMatches(text, regex, groupIdx) {
  const seen = new Set();
  const out = [];
  const re = new RegExp(regex.source, regex.flags);
  let m;
  while ((m = re.exec(text)) !== null) {
    const val = String(groupIdx != null && m[groupIdx] != null ? m[groupIdx] : m[0]).trim();
    if (!val || seen.has(val)) continue;
    if (groupIdx === 0 && m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    seen.add(val);
    out.push(val);
    if (out.length >= MAX_ENTITIES_PER_TYPE) break;
  }
  return out;
}

function extractEntities(text) {
  const s = String(text || "");
  const urls = uniqueMatches(s, URL_RE, 0).map(extStripTrailingPunct).filter(Boolean);
  const emails = uniqueMatches(s, EMAIL_RE, 0);
  const winPaths = uniqueMatches(s, WIN_PATH_RE, 1)
    .map(extStripTrailingPunct)
    .filter((p) => p && !urls.some((u) => u.includes(p)));
  const tildePaths = uniqueMatches(s, TILDE_PATH_RE, 0).map(extStripTrailingPunct).filter(Boolean);
  const posixPaths = uniqueMatches(s, POSIX_PATH_RE, 1)
    .map(extStripTrailingPunct)
    .filter(
      (p) =>
        p &&
        !urls.some((u) => u.includes(p)) &&
        !tildePaths.some((tp) => tp.includes(p))
    );
  const absPaths = winPaths.concat(tildePaths, posixPaths);
  const relPaths = uniqueMatches(s, REL_PATH_RE, 1)
    .map(extStripTrailingPunct)
    .filter((p) => {
      if (!p) return false;
      if (/^\d{4}[/-]\d{1,2}[/-]\d{1,2}/.test(p)) return false;
      if (/^\d+[\\/]\d+$/.test(p)) return false;
      if (/^[A-Za-z]:[\\/]/.test(p) || /^~[\\/]/.test(p)) return false;
      const cleanCheck = extSplitPathLocation(p).path;
      const slashCount = (cleanCheck.match(/\//g) || []).length;
      const isValidRel =
        cleanCheck.includes("\\") ||
        slashCount >= 2 ||
        /\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(cleanCheck);
      if (!isValidRel) return false;
      if (urls.some((u) => u.includes(p))) return false;
      if (emails.some((e) => e.includes(p))) return false;
      if (absPaths.some((ap) => ap.includes(p))) return false;
      return true;
    });
  const pathSeen = new Set();
  const paths = [];
  const rawPaths = [];
  const pathLocs = {};
  const allCandidates = absPaths.concat(relPaths);
  for (let i = 0; i < allCandidates.length; i++) {
    const raw = allCandidates[i];
    if (!raw) continue;
    rawPaths.push(raw);
    const sp = extSplitPathLocation(raw);
    const clean = sp.path;
    if (!clean) continue;
    if (sp.loc && !pathLocs[clean]) {
      pathLocs[clean] = { loc: sp.loc, label: sp.label, full: clean + sp.loc };
    }
    if (pathSeen.has(clean)) continue;
    pathSeen.add(clean);
    paths.push(clean);
    if (paths.length >= MAX_ENTITIES_PER_TYPE) break;
  }
  const fileSeen = new Set();
  const files = [];
  const rawFiles = [];
  const fileLocs = {};
  const fileCandidates = uniqueMatches(s, FILENAME_RE, 1).map(extStripTrailingPunct);
  for (let i = 0; i < fileCandidates.length; i++) {
    const raw = fileCandidates[i];
    if (!raw) continue;
    rawFiles.push(raw);
    const sp = extSplitPathLocation(raw);
    const f = sp.path;
    if (
      !f ||
      f.startsWith(".") ||
      urls.some((u) => u.includes(f)) ||
      emails.some((e) => e.includes(f)) ||
      paths.some((p) => p === f)
    ) {
      continue;
    }
    if (sp.loc && !fileLocs[f]) {
      fileLocs[f] = { loc: sp.loc, label: sp.label, full: f + sp.loc };
    }
    if (fileSeen.has(f)) continue;
    fileSeen.add(f);
    files.push(f);
    if (files.length >= MAX_ENTITIES_PER_TYPE) break;
  }
  const ips = uniqueMatches(s, IP_PORT_RE, 0);
  const colors = uniqueMatches(s, COLOR_RE, 0);
  const dates = uniqueMatches(s, DATE_TIME_RE, 0);
  const numbers = uniqueMatches(s, NUMBER_CODE_RE, 0).filter(
    (n) =>
      !urls.some((u) => u.includes(n)) &&
      !rawPaths.some((p) => p.includes(n)) &&
      !rawFiles.some((f) => f.includes(n)) &&
      !ips.some((ip) => ip.includes(n)) &&
      !dates.some((d) => d.includes(n))
  );
  const codes = uniqueMatches(s, INLINE_CODE_RE, 1);
  return { urls, emails, paths, pathLocs, files, fileLocs, ips, colors, dates, numbers, codes };
}

function extCollectFlatEntities(ent) {
  const groups = [
    { kind: "url", tag: tr("链接", "URL"), items: ent.urls, isUrl: true },
    { kind: "path", tag: tr("路径", "Path"), items: ent.paths },
    { kind: "file", tag: tr("文件", "File"), items: ent.files },
    { kind: "email", tag: tr("邮箱", "Email"), items: ent.emails },
    { kind: "ip", tag: "IP", items: ent.ips },
    { kind: "color", tag: tr("颜色", "Color"), items: ent.colors },
    { kind: "code", tag: tr("代码", "Code"), items: ent.codes },
    { kind: "date", tag: tr("时间", "Time"), items: ent.dates },
    { kind: "number", tag: tr("数字", "Num"), items: ent.numbers }
  ];
  return groups.filter((g) => g.items && g.items.length > 0);
}

function extSplitCjkRun(run) {
  if (run.length <= 3) return [run];
  const out = [];
  let buf = "";
  let i = 0;
  const flush = () => {
    if (buf) {
      out.push(buf);
      buf = "";
    }
  };
  while (i < run.length) {
    const two = run.slice(i, i + 2);
    if (two.length === 2 && EXT_CJK_PARTICLES_2.has(two)) {
      flush();
      out.push(two);
      i += 2;
      continue;
    }
    const one = run[i];
    if (EXT_CJK_PARTICLES_1.has(one) && buf.length >= 1) {
      flush();
      out.push(one);
      i += 1;
      continue;
    }
    buf += one;
    if (buf.length >= 5 && run.length - i - 1 >= 2) {
      flush();
    }
    i += 1;
  }
  flush();
  return out;
}

function extSplitNonProtectedSmart(segment) {
  const out = [];
  let i = 0;
  while (i < segment.length) {
    const ch = segment[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (extIsCjkChar(ch)) {
      let j = i + 1;
      while (j < segment.length && extIsCjkChar(segment[j])) j++;
      const chunks = extSplitCjkRun(segment.slice(i, j));
      for (let k = 0; k < chunks.length; k++) out.push(chunks[k]);
      i = j;
      continue;
    }
    if (EXT_NOISE_PUNCT_RE.test(ch)) {
      i++;
      continue;
    }
    let j = i + 1;
    while (
      j < segment.length &&
      !/\s/.test(segment[j]) &&
      !extIsCjkChar(segment[j]) &&
      !EXT_NOISE_PUNCT_RE.test(segment[j])
    ) {
      j++;
    }
    const word = segment.slice(i, j).trim();
    if (word) out.push(word);
    i = j;
  }
  return out;
}

function extSegmentGapSmart(gap) {
  if (!gap || !gap.trim()) return [];
  const hasNonAscii = /[^\x00-\x7f]/.test(gap);
  if (
    hasNonAscii &&
    typeof mioclip !== "undefined" &&
    mioclip.text &&
    typeof mioclip.text.segment === "function"
  ) {
    try {
      const raw = mioclip.text.segment(gap, {
        granularity: "word",
        keepPunctuation: false
      });
      if (Array.isArray(raw) && raw.length > 0) {
        const out = [];
        for (let i = 0; i < raw.length; i++) {
          const s = String(raw[i] || "").trim();
          if (!s || EXT_NOISE_ONLY_RE.test(s)) continue;
          out.push(s);
        }
        if (out.length > 0) return out;
      }
    } catch (_) {}
  }
  return extSplitNonProtectedSmart(gap);
}

function extTokenizeLineSmart(line) {
  const out = [];
  const re = new RegExp(EXT_PROTECTED_TOKEN_RE.source, EXT_PROTECTED_TOKEN_RE.flags);
  let last = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      const before = extSegmentGapSmart(line.slice(last, m.index));
      for (let k = 0; k < before.length; k++) out.push(before[k]);
    }
    const hit = extStripTrailingPunct(m[0].trim());
    if (hit) {
      if (!/^https?:\/\//i.test(hit) && !/^(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?$/.test(hit)) {
        const sp = extSplitPathLocation(hit);
        if (sp.loc) {
          out.push(sp.path);
          out.push(sp.loc);
        } else {
          out.push(hit);
        }
      } else {
        out.push(hit);
      }
    }
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < line.length) {
    const tail = extSegmentGapSmart(line.slice(last));
    for (let k = 0; k < tail.length; k++) out.push(tail[k]);
  }
  return out;
}

function extTokenizeLineChar(line) {
  const out = [];
  const re = new RegExp(EXT_PROTECTED_TOKEN_RE.source, EXT_PROTECTED_TOKEN_RE.flags);
  let last = 0;
  let m;
  const pushChars = (seg) => {
    let chars = null;
    if (
      typeof mioclip !== "undefined" &&
      mioclip.text &&
      typeof mioclip.text.segment === "function"
    ) {
      try {
        const res = mioclip.text.segment(seg, { granularity: "grapheme" });
        if (Array.isArray(res) && res.length > 0) chars = res;
      } catch (_) {}
    }
    if (!chars) chars = Array.from(seg);
    for (let i = 0; i < chars.length; i++) {
      const ch = String(chars[i] || "").trim();
      if (!ch || EXT_NOISE_ONLY_RE.test(ch)) continue;
      out.push(ch);
    }
  };
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) pushChars(line.slice(last, m.index));
    const hit = extStripTrailingPunct(m[0].trim());
    if (hit) out.push(hit);
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < line.length) pushChars(line.slice(last));
  return out;
}

function extTokenizeLinePunct(line) {
  const out = [];
  const placeholders = [];
  const shieldRe = new RegExp(
    [
      "https?:\\/\\/[^\\s\"'<>()[\\]{}，。！？；：、]+",
      "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
      "(?<![A-Za-z0-9_])[A-Za-z]:(?:\\\\|\\/(?!\\/))[^\\s\"'<>|*?，。！？；：、)）\\]】}]+",
      "~[\\\\/][^\\s\"'<>()[\\]{}，。！？；：、)）\\]】}]+",
      "(?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:\\\\[A-Za-z0-9._-]+)+" + EXT_PATH_LOC_OPT,
      "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+(?:\\/[A-Za-z0-9._-]+){2,}" + EXT_PATH_LOC_OPT,
      "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+\\/[A-Za-z0-9._-]+\\.[A-Za-z][A-Za-z0-9]{0,7}" + EXT_PATH_LOC_OPT,
      `[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${EXT_FILENAME_EXT_PATTERN}${EXT_PATH_LOC_OPT}(?![A-Za-z0-9_])`,
      "(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{1,5})?"
    ].join("|"),
    "gi"
  );
  const shielded = line.replace(shieldRe, (match) => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `\u0000P${idx}\u0000`;
  });
  const parts = shielded.split(/[\s,，;；:：!！?？。、()（）\[\]【】{}<>《》"'`“”‘’|/\\+=]+/);
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i].trim();
    if (!p) continue;
    p = p.replace(/\u0000P(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] || "");
    if (p) out.push(p);
  }
  return out;
}

function extTokenizeText(text, mode) {
  const raw = String(text || "").replace(/\r\n?/g, "\n");
  if (!raw.trim()) return { tokens: [], truncated: false };
  const tokens = [];
  let truncated = false;
  const push = (t, lineIdx) => {
    if (!t) return;
    if (tokens.length >= MAX_SPLIT_TOKENS) {
      truncated = true;
      return;
    }
    tokens.push({ t, line: lineIdx });
  };
  const lines = raw.split("\n");
  if (mode === "line") {
    for (let i = 0; i < lines.length; i++) {
      const clean = lines[i].trim();
      if (clean) push(clean, i);
    }
    return { tokens, truncated };
  }
  if (mode === "sentence") {
    for (let i = 0; i < lines.length; i++) {
      const cleanLine = lines[i].trim();
      if (!cleanLine) continue;
      if (
        typeof mioclip !== "undefined" &&
        mioclip.text &&
        typeof mioclip.text.segment === "function"
      ) {
        try {
          const nativeParts = mioclip.text.segment(cleanLine, { granularity: "sentence" });
          if (Array.isArray(nativeParts) && nativeParts.length > 0) {
            for (let j = 0; j < nativeParts.length; j++) {
              const s = String(nativeParts[j] || "").trim();
              if (s) push(s, i);
            }
            continue;
          }
        } catch (_) {}
      }
      const parts = cleanLine.split(/(?<=[。！？；])|(?<=[.!?;])(?=\s|$)/);
      for (let j = 0; j < parts.length; j++) {
        const s = parts[j].trim();
        if (s) push(s, i);
      }
    }
    return { tokens, truncated };
  }
  for (let i = 0; i < lines.length; i++) {
    const cleanLine = lines[i].trim();
    if (!cleanLine) continue;
    const parts =
      mode === "char"
        ? extTokenizeLineChar(cleanLine)
        : mode === "punct"
          ? extTokenizeLinePunct(cleanLine)
          : extTokenizeLineSmart(cleanLine);
    for (let j = 0; j < parts.length; j++) push(parts[j], i);
  }
  return { tokens, truncated };
}

function extJoinSmartPair(acc, next) {
  const prevChar = acc[acc.length - 1] || "";
  const nextChar = next[0] || "";
  if (/^(?::\d|#L\d|\(\d)/i.test(next)) return acc + next;
  if (extIsClosingPunct(nextChar) || extIsOpeningPunct(prevChar)) return acc + next;
  if (extIsCjkChar(prevChar) && extIsCjkChar(nextChar)) return acc + next;
  if (extIsWordAscii(prevChar) && extIsWordAscii(nextChar)) return acc + " " + next;
  if (
    (extIsCjkChar(prevChar) && /^https?:\/\//i.test(next)) ||
    (/^https?:\/\//i.test(acc) && extIsCjkChar(nextChar))
  ) {
    return acc + " " + next;
  }
  if (extIsCjkChar(prevChar) || extIsCjkChar(nextChar)) return acc + next;
  return acc + " " + next;
}

function extComposeTokens(tokens, selectedIndices, orderMode, joiner) {
  if (!Array.isArray(tokens) || !Array.isArray(selectedIndices) || selectedIndices.length === 0) {
    return "";
  }
  const indices =
    orderMode === "click"
      ? selectedIndices.slice()
      : selectedIndices.slice().sort((a, b) => a - b);
  const picked = [];
  for (let i = 0; i < indices.length; i++) {
    const item = tokens[indices[i]];
    if (item && typeof item.t === "string" && item.t.length > 0) picked.push(item);
  }
  if (picked.length === 0) return "";
  if (joiner === "none") return picked.map((x) => x.t).join("");
  if (joiner === "space") return picked.map((x) => x.t).join(" ");
  if (joiner === "newline") return picked.map((x) => x.t).join("\n");
  if (joiner === "comma") return picked.map((x) => x.t).join(isEn() ? ", " : "，");
  let out = picked[0].t;
  let prevLine = picked[0].line;
  for (let i = 1; i < picked.length; i++) {
    const cur = picked[i];
    if (orderMode === "original" && cur.line !== prevLine) out += "\n" + cur.t;
    else out = extJoinSmartPair(out, cur.t);
    prevLine = cur.line;
  }
  return out;
}

function extExplodeTokenText(tokenStr) {
  const s = String(tokenStr || "").trim();
  if (s.length <= 1) return null;
  if (s.includes("://") || s.includes("/") || s.includes("\\")) {
    const parts = s.split(/(?::\/\/|[\\/])+/).filter(Boolean);
    if (parts.length > 1) return parts;
  }
  if (/[.\-_:]/.test(s)) {
    const parts = s.split(/[.\-_:]+/).filter(Boolean);
    if (parts.length > 1) return parts;
  }
  const camelParts = s.match(/[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[0-9]+|[^\x00-\x7f]+/g);
  if (camelParts && camelParts.length > 1) return camelParts;
  if (
    typeof mioclip !== "undefined" &&
    mioclip.text &&
    typeof mioclip.text.segment === "function"
  ) {
    try {
      const gs = mioclip.text.segment(s, { granularity: "grapheme" });
      if (Array.isArray(gs) && gs.length > 1) return gs;
    } catch (_) {}
  }
  const chars = Array.from(s);
  return chars.length > 1 ? chars : null;
}

function extJoinParagraphLines(text) {
  const blocks = String(text || "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return blocks
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce((acc, cur) => (acc ? extJoinSmartPair(acc, cur) : cur), "")
    )
    .filter(Boolean)
    .join("\n\n");
}

function extDedupeLines(text) {
  const seen = new Set();
  const out = [];
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const key = lines[i].trim();
    if (!key) {
      out.push("");
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(lines[i]);
  }
  return out.join("\n");
}

function extCleanExtraSpaces(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extSnapshotState(state, editorText) {
  return {
    tokens: Array.isArray(state.extractTokens) ? state.extractTokens.slice() : [],
    selectedTokens: Array.isArray(state.selectedTokens) ? state.selectedTokens.slice() : [],
    editorText: String(editorText != null ? editorText : state.extEditorText || "")
  };
}

function extVisibleTokenIndices(tokens, filterQuery) {
  const q = String(filterQuery || "").trim().toLowerCase();
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!q || String(tokens[i].t || "").toLowerCase().includes(q)) out.push(i);
  }
  return out;
}

function extReadEditorText(ev) {
  const values = ev && ev.values && typeof ev.values === "object" ? ev.values : {};
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  return String(values.extEditorText != null ? values.extEditorText : state.extEditorText || "");
}

function extSplitModeOptions() {
  return [
    { value: "smart", label: tr("智能拆词", "Smart") },
    { value: "line", label: tr("按行", "Lines") },
    { value: "sentence", label: tr("按句", "Sentences") },
    { value: "punct", label: tr("按标点", "Punct") },
    { value: "char", label: tr("细拆字/词", "Chars") }
  ];
}

function extJoinerOptions() {
  return [
    { value: "smart", label: tr("智能拼接", "Smart") },
    { value: "space", label: tr("空格", "Space") },
    { value: "newline", label: tr("换行", "Newline") },
    { value: "comma", label: tr("逗号", "Comma") },
    { value: "none", label: tr("无分隔", "None") }
  ];
}

function buildTokenButtons(
  tokens,
  selectedIndices,
  orderMode,
  clickMode,
  rangeMode,
  rangeAnchor,
  filterQuery
) {
  if (!tokens || tokens.length === 0) {
    return [
      {
        type: "text",
        size: "sm",
        tone: "muted",
        text: tr("没有可拆分的词语", "No tokens to split")
      }
    ];
  }
  const visible = extVisibleTokenIndices(tokens, filterQuery);
  if (visible.length === 0) {
    return [
      {
        type: "text",
        size: "sm",
        tone: "muted",
        text: tr("没有匹配的词块", "No matching segments")
      }
    ];
  }
  const posMap = new Map();
  const sel = Array.isArray(selectedIndices) ? selectedIndices : [];
  for (let i = 0; i < sel.length; i++) posMap.set(sel[i], i + 1);
  return visible.map((idx) => {
    const item = tokens[idx];
    const order = posMap.get(idx);
    const isSel = order != null;
    const isAnchor = !!rangeMode && rangeAnchor === idx;
    const rawLabel = item.t.length > 26 ? item.t.slice(0, 25) + "…" : item.t;
    let label = rawLabel;
    let variant = "ghost";
    if (isAnchor) {
      label = `${tr("起·", "Start·")} ${rawLabel}`;
      variant = "primary";
    } else if (clickMode === "copy") {
      variant = "secondary";
    } else if (isSel) {
      label = orderMode === "click" ? `${order}· ${rawLabel}` : rawLabel;
      variant = "primary";
    }
    const tip =
      item.t.length > 26
        ? `${item.t} · ${tr("右键原地细拆", "Right-click to split")}`
        : tr("右键原地细拆此词块", "Right-click to split");
    return {
      type: "button",
      id: `ext-tok-${idx}`,
      label,
      variant,
      tooltip: tip,
      on: {
        press: { action: "extPressToken", payload: { index: idx } },
        rightClick: { action: "extExplodeToken", payload: { index: idx } }
      }
    };
  });
}

function extBuildSummaryText(tokens, selectedIndices, text, truncated, clickMode, rangeMode, filterQuery) {
  const q = String(filterQuery || "").trim();
  const modeHint = rangeMode
    ? `${tr("连选中", "Range")} · ${tr("已选", "Selected")} ${selectedIndices.length}/${tokens.length}`
    : clickMode === "copy"
      ? tr("单点复制中", "Quick-copy")
      : `${tr("已选", "Selected")} ${selectedIndices.length}/${tokens.length}`;
  const filterHint = q
    ? ` · ${tr("匹配", "Match")} ${extVisibleTokenIndices(tokens, q).length}/${tokens.length}`
    : "";
  const truncHint = truncated ? tr(`（已截断前 ${MAX_SPLIT_TOKENS} 段）`, ` (first ${MAX_SPLIT_TOKENS})`) : "";
  const charPart = isEn() ? `${String(text || "").length} chars` : `${String(text || "").length} 字符`;
  return `${modeHint}${filterHint}${truncHint} · ${charPart}`;
}

function extBuildEntitySectionChildren(entities, activeEntityKind) {
  const groups = extCollectFlatEntities(entities);
  if (groups.length === 0) return [];
  const activeGrp = activeEntityKind
    ? groups.find((g) => g.kind === activeEntityKind) || null
    : null;
  const pillRowChildren = [
    { type: "text", size: "xs", tone: "muted", text: tr("提取", "Found") }
  ];
  for (let g = 0; g < groups.length; g++) {
    const grp = groups[g];
    const isActive = !!(activeGrp && activeGrp.kind === grp.kind);
    pillRowChildren.push({
      type: "button",
      id: `ext-ent-pill-${grp.kind}`,
      label: `${grp.tag} ${grp.items.length}`,
      variant: isActive ? "primary" : "secondary",
      tooltip: isActive
        ? tr("点击收起", "Click to collapse")
        : tr(`展开 ${grp.items.length} 项${grp.tag}`, `Show ${grp.items.length} ${grp.tag} item(s)`),
      on: { press: { action: "extToggleEntityKind", payload: { kind: grp.kind } } }
    });
  }
  pillRowChildren.push({
    type: "button",
    id: "extBtnEntitiesToEditor",
    label: tr("全部→框", "All→Ed"),
    variant: "ghost",
    tooltip: tr("全部识别项发送到编辑框", "Send all detected items to editor"),
    on: { press: { action: "extEntitiesToEditor" } }
  });

  const out = [
    { type: "row", gap: "xs", wrap: true, align: "center", children: pillRowChildren }
  ];

  if (activeGrp) {
    const drawerRows = [];
    const locMap =
      activeGrp.kind === "path"
        ? entities.pathLocs || {}
        : activeGrp.kind === "file"
          ? entities.fileLocs || {}
          : {};
    const isMono = ["path", "file", "url", "ip"].includes(activeGrp.kind);
    for (let i = 0; i < activeGrp.items.length; i++) {
      const val = activeGrp.items[i];
      const rowChildren = [
        {
          type: "row",
          id: `ext-ent-${activeGrp.kind}-${i}`,
          align: "center",
          style: { flex: 1 },
          on: { press: { action: "copyTextVal", payload: { value: val } } },
          children: [
            {
              type: "text",
              text: val,
              mono: isMono,
              style: { fontSize: 12, wrap: false }
            }
          ]
        }
      ];
      if (locMap[val]) {
        const info = locMap[val];
        rowChildren.push({
          type: "button",
          id: `ext-ent-loc-${activeGrp.kind}-${i}`,
          label: info.label,
          variant: "ghost",
          tooltip: tr(`复制带行号：${info.full}`, `Copy with line: ${info.full}`),
          on: { press: { action: "copyTextVal", payload: { value: info.full } } }
        });
      }
      rowChildren.push({
        type: "button",
        id: `ext-ent-copy-${activeGrp.kind}-${i}`,
        icon: "copy",
        variant: "ghost",
        tooltip: tr("复制", "Copy"),
        on: { press: { action: "copyTextVal", payload: { value: val } } }
      });
      if (activeGrp.isUrl) {
        rowChildren.push({
          type: "button",
          id: `ext-ent-open-${i}`,
          icon: "external-link",
          variant: "ghost",
          tooltip: tr("打开链接", "Open URL"),
          on: { press: { action: "openExtractedUrl", payload: { value: val } } }
        });
      }
      if (activeGrp.kind === "path" && extIsAbsLocalPath(val)) {
        rowChildren.push({
          type: "button",
          id: `ext-ent-reveal-${i}`,
          icon: "folder",
          variant: "ghost",
          tooltip: tr("在文件管理器中定位", "Reveal in file manager"),
          on: { press: { action: "extRevealPath", payload: { value: val } } }
        });
      }
      drawerRows.push({
        type: "row",
        id: `ext-ent-row-${activeGrp.kind}-${i}`,
        gap: "xs",
        align: "center",
        style: {
          bg: { light: "#FFFFFFCC", dark: "#FFFFFF0D" },
          hoverBg: { light: "#0000000A", dark: "#FFFFFF14" },
          radius: 6,
          padding: [3, 6, 3, 8]
        },
        children: rowChildren
      });
    }
    out.push({
      type: "scroll",
      id: "extEntitiesScroll",
      maxHeight: 148,
      gap: "xs",
      style: {
        radius: 8,
        padding: 8,
        bg: { light: "#00000006", dark: "#FFFFFF08" }
      },
      children: [
        {
          type: "row",
          gap: "xs",
          wrap: true,
          align: "center",
          children: [
            {
              type: "button",
              id: `ext-copy-grp-${activeGrp.kind}`,
              label: tr(
                `复制全部${activeGrp.tag} (${activeGrp.items.length})`,
                `Copy ${activeGrp.tag} (${activeGrp.items.length})`
              ),
              variant: "ghost",
              on: { press: { action: "extCopyEntityGroup", payload: { kind: activeGrp.kind } } }
            },
            {
              type: "button",
              id: `ext-extract-grp-${activeGrp.kind}`,
              label: tr("→编辑框", "→Editor"),
              variant: "ghost",
              on: { press: { action: "extExtractEntityGroup", payload: { kind: activeGrp.kind } } }
            },
            {
              type: "button",
              id: "ext-ent-close",
              label: tr("收起", "Hide"),
              variant: "ghost",
              on: { press: { action: "extToggleEntityKind", payload: { kind: null } } }
            }
          ]
        },
        {
          type: "col",
          gap: "xs",
          children: drawerRows
        }
      ]
    });
  }
  return out;
}

function buildExtractDoc(item, mainCtx) {
  return buildExtractDocFromText(readFullText(item), item.id, mainCtx, null);
}

function buildExtractDocFromText(fullText, extractId, mainCtx, titleOverride) {
  const ctx = mainCtx || {};
  const ent = extractEntities(fullText);
  const { tokens, truncated } = extTokenizeText(fullText, "smart");
  const entityChildren = extBuildEntitySectionChildren(ent, null);
  const blocks = [];

  if (entityChildren.length > 0) {
    blocks.push({
      type: "col",
      id: "extEntitySection",
      gap: "xs",
      children: entityChildren
    });
  }

  blocks.push({
    type: "col",
    gap: "xs",
    children: [
      {
        type: "row",
        gap: "xs",
        wrap: true,
        align: "center",
        children: [
          {
            type: "select",
            id: "extSplitMode",
            value: "smart",
            options: extSplitModeOptions(),
            style: { width: 102 },
            on: { change: { action: "extChangeSplitMode" } }
          },
          {
            type: "select",
            id: "extJoiner",
            value: "smart",
            options: extJoinerOptions(),
            style: { width: 94 },
            on: { change: { action: "extChangeJoiner" } }
          },
          {
            type: "button",
            id: "extBtnOrderMode",
            label: tr("按原文顺序", "Orig Order"),
            variant: "secondary",
            on: { press: { action: "extToggleOrderMode" } }
          },
          {
            type: "button",
            id: "extBtnRangeMode",
            label: tr("连选", "Range"),
            variant: "ghost",
            tooltip: tr("点起点和终点词块，自动连选中间全部词块", "Click start and end segments to select range"),
            on: { press: { action: "extToggleRangeMode" } }
          },
          {
            type: "button",
            id: "extBtnClickMode",
            label: tr("点即复制", "Quick Copy"),
            variant: "ghost",
            on: { press: { action: "extToggleClickMode" } }
          },
          {
            type: "button",
            id: "extSelAll",
            label: tr("全选", "All"),
            variant: "ghost",
            on: { press: { action: "extSelectAll" } }
          },
          {
            type: "button",
            id: "extInvert",
            label: tr("反选", "Invert"),
            variant: "ghost",
            on: { press: { action: "extInvert" } }
          },
          {
            type: "button",
            id: "extSelNone",
            label: tr("清空重选", "Clear"),
            variant: "ghost",
            on: { press: { action: "extSelectNone" } }
          }
        ]
      },
      {
        type: "row",
        gap: "xs",
        align: "center",
        children: [
          {
            type: "input",
            id: "extChipFilter",
            value: "",
            placeholder: tr("过滤词块（如 exe / prefab / 关键词）…", "Filter segments…"),
            style: { flex: 1 },
            on: { change: { action: "extFilterChips", debounceMs: 120 } }
          }
        ]
      },
      {
        type: "scroll",
        id: "extChipsScroll",
        maxHeight: 175,
        style: {
          radius: 8,
          padding: 8,
          bg: { light: "#00000006", dark: "#FFFFFF08" }
        },
        children: [
          {
            type: "row",
            id: "ext-tokens-wrap",
            gap: "xs",
            wrap: true,
            children: buildTokenButtons(tokens, [], "original", "select", false, null, "")
          }
        ]
      }
    ]
  });

  blocks.push({
    type: "row",
    gap: "xs",
    wrap: true,
    align: "center",
    children: [
      {
        type: "button",
        id: "extJoinLines",
        label: tr("合并换行", "Join Lines"),
        variant: "ghost",
        on: { press: { action: "extJoinLines" } }
      },
      {
        type: "button",
        id: "extCleanSpaces",
        label: tr("去多余空格", "Trim Spaces"),
        variant: "ghost",
        on: { press: { action: "extCleanSpaces" } }
      },
      {
        type: "button",
        id: "extDedupeLines",
        label: tr("去重行", "Dedupe"),
        variant: "ghost",
        on: { press: { action: "extDedupeLines" } }
      },
      {
        type: "button",
        id: "extUndo",
        label: tr("撤销", "Undo"),
        variant: "ghost",
        on: { press: { action: "extUndoLast" } }
      },
      {
        type: "button",
        id: "extResetOrig",
        label: tr("还原原文", "Reset"),
        variant: "ghost",
        on: { press: { action: "extResetOriginal" } }
      }
    ]
  });

  blocks.push({
    type: "input",
    id: "extEditorText",
    value: fullText.slice(0, 4000),
    multiline: true,
    rows: 7,
    maxLength: 4000,
    style: { flex: 1 },
    placeholder: tr("点击上方片段剔除或自由重组，也可直接编辑…", "Click segments above to compose, or edit directly…")
  });

  return {
    title: titleOverride || tr("拆词 / 智能提取", "Split / Extract"),
    icon: "scissors",
    width: 640,
    maxHeight: 580,
    state: {
      view: "extract",
      extractId,
      extSourceText: fullText,
      extEditorText: fullText,
      extSplitMode: "smart",
      extJoiner: "smart",
      extOrderMode: "original",
      extClickMode: "select",
      extRangeMode: false,
      extRangeAnchor: null,
      extFilterQuery: "",
      extActiveEntityKind: null,
      extLastSnapshot: null,
      extractTokens: tokens,
      selectedTokens: [],
      extTruncated: truncated,
      extEntities: ent,
      tab: ctx.tab,
      category: ctx.category,
      query: ctx.query,
      selectedIdx: ctx.selectedIdx,
      visibleIds: ctx.visibleIds,
      visibleMeta: ctx.visibleMeta
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "button",
          id: "extBack",
          icon: "chevron-left",
          label: tr("返回", "Back"),
          variant: "ghost",
          on: { press: { pop: true } }
        },
        {
          type: "text",
          id: "extStatusSummary",
          size: "xs",
          tone: "muted",
          text: extBuildSummaryText(tokens, [], fullText, truncated, "select", false, "")
        },
        {
          type: "button",
          id: "extActions",
          icon: "zap",
          label: tr("动作条", "Actions"),
          variant: "secondary",
          on: { press: { action: "extOpenActions" } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "extCopySel",
          icon: "copy",
          label: tr("复制", "Copy"),
          variant: "secondary",
          on: { press: { action: "extOutput", payload: { paste: false } } }
        },
        {
          type: "button",
          id: "extPasteSel",
          icon: "clipboard",
          label: tr("粘贴", "Paste"),
          variant: "primary",
          on: { press: { action: "extOutput", payload: { paste: true } } }
        }
      ]
    }
  };
}

function copyItemToClipboard(item) {
  if (!item) return false;
  if (item.kind === "image") {
    return item.imagePath ? mioclip.clipboard.writeImage(item.imagePath) : false;
  }
  if (item.kind === "files") {
    const files = Array.isArray(item.files) ? item.files : [];
    if (!files.length) return false;
    if (mioclip.clipboard && typeof mioclip.clipboard.writeFiles === "function") {
      if (mioclip.clipboard.writeFiles(files)) return true;
    }
    return mioclip.clipboard.write(files.join("\n"));
  }
  return mioclip.clipboard.write(readFullText(item));
}

function buildOcrResultDoc(text, lang, mainCtx) {
  const ctx = mainCtx || {};
  return {
    title: tr("OCR 识别结果", "OCR Result") + (lang ? ` (${lang})` : ""),
    icon: "scan-text",
    width: 580,
    maxHeight: 540,
    state: {
      view: "ocrResult",
      ocrText: text,
      tab: ctx.tab,
      category: ctx.category,
      query: ctx.query,
      selectedIdx: ctx.selectedIdx,
      visibleIds: ctx.visibleIds,
      visibleMeta: ctx.visibleMeta
    },
    blocks: [
      {
        type: "input",
        id: "ocrOutput",
        value: String(text || "").slice(0, 4000),
        multiline: true,
        rows: 12,
        maxLength: 4000,
        placeholder: tr("未识别到文字", "No text recognized")
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        { type: "button", id: "ocrBack", icon: "chevron-left", label: tr("返回", "Back"), variant: "ghost", on: { press: { pop: true } } },
        { type: "spacer" },
        { type: "button", id: "ocrExtract", icon: "scissors", label: tr("拆词 / 提取", "Split / Extract"), variant: "secondary", on: { press: { action: "ocrToExtract" } } },
        { type: "button", id: "ocrActions", icon: "zap", label: tr("动作条", "Actions"), variant: "secondary", on: { press: { action: "ocrToActions" } } },
        { type: "button", id: "ocrCopy", icon: "copy", label: tr("复制", "Copy"), variant: "secondary", on: { press: { action: "ocrCopyPaste", payload: { paste: false } } } },
        { type: "button", id: "ocrPaste", icon: "clipboard", label: tr("粘贴", "Paste"), variant: "primary", on: { press: { action: "ocrCopyPaste", payload: { paste: true } } } }
      ]
    }
  };
}

function isHttpUrlString(s) {
  return /^https?:\/\/\S+$/i.test(String(s || "").trim());
}

function buildScanResultDoc(codes, item, mainCtx) {
  const ctx = mainCtx || {};
  const list = Array.isArray(codes) ? codes : [];
  const isSingle = list.length === 1;
  const combinedText = isSingle
    ? String(list[0].text || "")
    : list.map((c) => String((c && c.text) || "")).join("\n");
  const formatSet = [];
  for (let i = 0; i < list.length; i++) {
    const f = String((list[i] && list[i].format) || "CODE");
    if (!formatSet.includes(f)) formatSet.push(f);
  }
  const formatsSummary = formatSet.join(" · ");
  const headerMeta = isSingle
    ? `${formatsSummary} · ${isEn() ? `${combinedText.length} chars` : `${combinedText.length} 字符`}`
    : tr(`共识别 ${list.length} 个码 · ${formatsSummary}`, `${list.length} codes · ${formatsSummary}`);

  const blocks = [
    { type: "text", size: "xs", tone: "muted", text: headerMeta }
  ];

  if (list.length > 1) {
    const codeRows = list.map((c, idx) => {
      const val = String((c && c.text) || "");
      const fmt = String((c && c.format) || "CODE");
      const preview = val.replace(/\r?\n+/g, " ");
      const rowChildren = [
        {
          type: "text",
          size: "xs",
          weight: "semibold",
          mono: true,
          tone: "accent",
          text: fmt,
          style: { flexShrink: 0 }
        },
        {
          type: "text",
          size: "xs",
          mono: true,
          selectable: true,
          text: preview.length > 120 ? preview.slice(0, 120) + "…" : preview,
          style: { flex: 1, wrap: false }
        }
      ];
      if (isHttpUrlString(val)) {
        rowChildren.push({
          type: "button",
          id: `scan-item-open-${idx}`,
          icon: "external-link",
          variant: "ghost",
          tooltip: tr("打开链接", "Open URL"),
          on: { press: { action: "openExtractedUrl", payload: { value: val.trim() } } }
        });
      }
      rowChildren.push({
        type: "button",
        id: `scan-item-copy-${idx}`,
        icon: "copy",
        variant: "ghost",
        tooltip: tr("复制", "Copy"),
        on: { press: { action: "copyTextVal", payload: { value: val } } }
      });
      rowChildren.push({
        type: "button",
        id: `scan-item-extract-${idx}`,
        icon: "scissors",
        variant: "ghost",
        tooltip: tr("拆词 / 提取", "Split / Extract"),
        on: { press: { action: "scanToExtract", payload: { text: val } } }
      });
      return {
        type: "row",
        id: `scan-item-row-${idx}`,
        gap: "xs",
        align: "center",
        style: {
          bg: { light: "#FFFFFFCC", dark: "#FFFFFF0D" },
          hoverBg: { light: "#0000000A", dark: "#FFFFFF14" },
          radius: 6,
          padding: [4, 6, 4, 8]
        },
        children: rowChildren
      };
    });
    blocks.push({
      type: "scroll",
      id: "scanCodesScroll",
      maxHeight: 150,
      children: [{ type: "col", gap: "xs", children: codeRows }]
    });
  }

  blocks.push({
    type: "input",
    id: "scanOutput",
    value: combinedText.slice(0, 4000),
    multiline: true,
    rows: list.length > 1 ? 6 : 10,
    maxLength: 4000,
    style: { flex: 1 },
    placeholder: tr("未识别到内容", "No content decoded")
  });

  const footerChildren = [
    {
      type: "button",
      id: "scanBack",
      icon: "chevron-left",
      label: tr("返回", "Back"),
      variant: "ghost",
      on: { press: { pop: true } }
    },
    { type: "spacer" }
  ];
  if (isSingle && isHttpUrlString(combinedText)) {
    footerChildren.push({
      type: "button",
      id: "scanOpenUrl",
      icon: "external-link",
      label: tr("打开链接", "Open URL"),
      variant: "secondary",
      on: { press: { action: "openExtractedUrl", payload: { value: combinedText.trim() } } }
    });
  }
  footerChildren.push(
    {
      type: "button",
      id: "scanExtract",
      icon: "scissors",
      label: tr("拆词 / 提取", "Split / Extract"),
      variant: "secondary",
      on: { press: { action: "scanToExtract" } }
    },
    {
      type: "button",
      id: "scanActions",
      icon: "zap",
      label: tr("动作条", "Actions"),
      variant: "secondary",
      on: { press: { action: "scanToActions" } }
    },
    {
      type: "button",
      id: "scanCopy",
      icon: "copy",
      label: tr("复制", "Copy"),
      variant: "secondary",
      on: { press: { action: "scanCopyPaste", payload: { paste: false } } }
    },
    {
      type: "button",
      id: "scanPaste",
      icon: "clipboard",
      label: tr("粘贴", "Paste"),
      variant: "primary",
      on: { press: { action: "scanCopyPaste", payload: { paste: true } } }
    }
  );

  return {
    title: tr("扫码识别结果", "QR / Barcode Result"),
    icon: "qr-code",
    width: 600,
    maxHeight: 560,
    state: {
      view: "scanResult",
      scanItemId: item.id,
      scanText: combinedText,
      tab: ctx.tab,
      category: ctx.category,
      query: ctx.query,
      selectedIdx: ctx.selectedIdx,
      visibleIds: ctx.visibleIds,
      visibleMeta: ctx.visibleMeta
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: footerChildren
    }
  };
}

function touchItem(items, id) {
  const idx = items.findIndex((it) => it.id === id);
  if (idx < 0) return items;
  const moved = items.splice(idx, 1)[0];
  moved.updatedAtMs = Date.now();
  items.unshift(moved);
  return items;
}

function runPaste({ items, tab, category, query, selectedIdx, payloadId, winPinned, plain }) {
  let target = payloadId ? items.find((x) => x.id === payloadId) : null;
  if (!target) {
    const visible = filterItems(items, tab, category, query);
    if (visible.length > 0) {
      target = visible[Math.min(Math.max(0, selectedIdx), visible.length - 1)];
    }
  }
  if (!target) return;
  const wrote =
    plain && target.kind === "text"
      ? mioclip.clipboard.write(toPlainText(readFullText(target)))
      : copyItemToClipboard(target);
  if (!wrote) return;

  const updated = touchItem(items, target.id);
  saveItems(updated);
  if (!winPinned) mioclip.closeUI();
  const pasted = mioclip.paste();
  const okLabel = plain && target.kind === "text" ? tr("已无格式粘贴", "Pasted plain text") : tr("已粘贴", "Pasted");
  if (winPinned) {
    patchMainView(tab, category, query, 0, updated, false);
    mioclip.toast(pasted ? okLabel : tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`));
  } else if (!pasted) {
    mioclip.toast(tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`));
  }
}

function mergeImportedItem(items, raw, nextIdRef, remapFn) {
  if (!raw || typeof raw !== "object") return false;
  const hash = raw.hash ? String(raw.hash) : "";
  if (hash && items.some((x) => x.hash === hash)) return false;

  const now = Date.now();
  const id = nextIdRef.value++;
  if (raw.kind === "image" && raw.imagePath && remapFn) {
    const newImg = remapFn(String(raw.imagePath), "clipboard");
    if (!newImg) return false;
    const newThumb = raw.thumbPath ? remapFn(String(raw.thumbPath), "clipboard") : null;
    items.push({
      id,
      kind: "image",
      category: "image",
      hash: hash || simpleHash("I", `${raw.width || 0}x${raw.height || 0}:${id}`),
      preview: String(raw.preview || `${raw.width || 0} × ${raw.height || 0}`),
      width: Number(raw.width) || 0,
      height: Number(raw.height) || 0,
      imagePath: newImg,
      thumbPath: newThumb,
      alias: raw.alias ? String(raw.alias) : "",
      pinned: !!raw.pinned,
      sourceApp: String(raw.sourceApp || ""),
      createdAtMs: Number(raw.createdAtMs) || now,
      updatedAtMs: Number(raw.updatedAtMs) || now
    });
    return true;
  }

  let fullText = typeof raw.text === "string" ? raw.text : "";
  if (!fullText && raw.blobPath && remapFn) {
    const newBlob = remapFn(String(raw.blobPath), "blobs");
    if (newBlob) {
      const cat = classifyText(String(raw.preview || ""));
      items.push({
        id,
        kind: "text",
        category: raw.category || cat,
        hash: hash || simpleHash("T", String(raw.preview || id)),
        preview: String(raw.preview || ""),
        text: null,
        blobPath: newBlob,
        alias: raw.alias ? String(raw.alias) : "",
        charCount: Number(raw.charCount) || String(raw.preview || "").length,
        pinned: !!raw.pinned,
        sourceApp: String(raw.sourceApp || ""),
        createdAtMs: Number(raw.createdAtMs) || now,
        updatedAtMs: Number(raw.updatedAtMs) || now
      });
      return true;
    }
  }
  if (!fullText) fullText = String(raw.preview || "");
  if (!fullText.trim()) return false;
  const computedHash = hash || simpleHash("T", fullText);
  if (items.some((x) => x.hash === computedHash)) return false;

  const entry = {
    id,
    kind: "text",
    category: raw.category || classifyText(fullText),
    hash: computedHash,
    preview: buildPreview(fullText),
    text: fullText,
    blobPath: null,
    alias: raw.alias ? String(raw.alias) : "",
    charCount: Number(raw.charCount) || fullText.length,
    pinned: !!raw.pinned,
    sourceApp: String(raw.sourceApp || ""),
    createdAtMs: Number(raw.createdAtMs) || now,
    updatedAtMs: Number(raw.updatedAtMs) || now
  };
  externalizeLargeText(entry);
  items.push(entry);
  return true;
}

const CLIP_ACTIONS = {
  switchTab({ ev, category, query, items }) {
    const tab = String(ev.value || "all") === "pinned" ? "pinned" : "all";
    patchMainView(tab, category, query, 0, items, false, true);
  },
  switchCategory({ ev, tab, query, items }) {
    const nextCat = ["all", "text", "image", "files", "link", "color", "code"].includes(String(ev.value || ""))
      ? String(ev.value)
      : "all";
    patchMainView(tab, nextCat, query, 0, items, false, true);
  },
  toggleTab({ tab, category, query, items }) {
    const next = tab === "pinned" ? "all" : "pinned";
    patchMainView(next, category, query, 0, items, false, true);
  },
  search({ ev, tab, category, query, items }) {
    const nextQ = ev.value != null ? String(ev.value) : query;
    patchMainView(tab, category, nextQ, 0, items, false, true);
  },
  clearSearch({ tab, category, items }) {
    patchMainView(tab, category, "", 0, items, true, true);
  },
  togglePin({ items, tab, category, query, selectedIdx, payloadId, options }) {
    let nextItems = items;
    const it = nextItems.find((x) => x.id === payloadId);
    if (it) {
      it.pinned = !it.pinned;
      if (!it.pinned) nextItems = pruneUnpinned(nextItems, clampMaxItems(options));
      saveItems(nextItems);
    }
    patchMainView(tab, category, query, selectedIdx, nextItems, false);
  },
  delete({ items, tab, category, query, selectedIdx, payloadId }) {
    const idx = items.findIndex((x) => x.id === payloadId);
    if (idx >= 0) {
      const removed = items.splice(idx, 1);
      cleanupUnreferencedFiles(removed, items);
      saveItems(items);
    }
    patchMainView(tab, category, query, selectedIdx, items, false);
  },
  clearUnpinned({ items, tab, category, query }) {
    const kept = [];
    const removed = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].pinned) kept.push(items[i]);
      else removed.push(items[i]);
    }
    cleanupUnreferencedFiles(removed, kept);
    saveItems(kept);
    patchMainView(tab, category, query, 0, kept, false, true);
    mioclip.toast(isEn() ? `Cleared ${removed.length}` : `已清空 ${removed.length} 条`);
  },
  copy({ items, tab, category, query, selectedIdx, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (copyItemToClipboard(it)) {
      const updated = touchItem(items, payloadId);
      saveItems(updated);
      patchMainView(tab, category, query, selectedIdx, updated, false);
      mioclip.toast(tr("已复制", "Copied"));
    }
  },
  copyTextVal({ payload }) {
    const v = payload && payload.value != null ? String(payload.value) : "";
    if (v && mioclip.clipboard.write(v)) mioclip.toast(tr("已复制", "Copied"));
  },
  openExtractedUrl({ payload }) {
    const v = payload && payload.value != null ? String(payload.value) : "";
    if (v) mioclip.openUrl(v);
  },
  revealFile({ items, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it) return;
    if (it.kind === "files" && Array.isArray(it.files) && it.files.length > 0) {
      mioclip.openPath(it.files[0], { reveal: true });
    } else if (it.imagePath) {
      mioclip.openPath(it.imagePath, { reveal: true });
    }
  },
  copyFilePaths({ items, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (it && it.kind === "files" && Array.isArray(it.files) && it.files.length > 0) {
      if (mioclip.clipboard.write(it.files.join("\n"))) mioclip.toast(tr("已复制文件路径", "Copied file paths"));
    }
  },
  ocrImage({ items, payloadId, winPinned, options }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it || it.kind !== "image" || !it.imagePath) return;
    if (!mioclip.extensions || typeof mioclip.extensions.invoke !== "function") {
      mioclip.toast(
        tr(
          "当前主程序暂不支持调用 OCR 扩展，请升级至 0.7.0+",
          "Requires MioClip 0.7.0+ to invoke OCR extension"
        ),
        "error"
      );
      return;
    }
    const prefs = loadClipPrefs(options);
    const providers = listOcrExtensions();
    const targetId =
      prefs.ocrExtId && providers.some((e) => e.id === prefs.ocrExtId)
        ? prefs.ocrExtId
        : providers.length > 0
          ? providers[0].id
          : "";
    if (!targetId) {
      mioclip.toast(
        tr(
          "未找到支持图片 OCR 的扩展，请先安装「截图 OCR」或在设置中配置",
          "No OCR extension found; install Screen OCR or configure one in settings"
        ),
        "error"
      );
      return;
    }
    const res = mioclip.extensions.invoke(targetId, {
      service: "ocr.image",
      payload: { imagePath: it.imagePath }
    });
    if (res && res.ok) {
      if (!winPinned) mioclip.closeUI();
      return;
    }
    const reason = res && res.reason ? String(res.reason) : "";
    if (reason === "not_installed") {
      mioclip.toast(
        tr("配置的 OCR 扩展未安装，请重新安装或在设置中更换", "Configured OCR extension is not installed"),
        "error"
      );
    } else if (reason === "disabled") {
      mioclip.toast(
        tr("OCR 扩展已禁用，请先在扩展列表中启用", "OCR extension is disabled; please enable it first"),
        "error"
      );
    } else if (reason === "service_not_found") {
      mioclip.toast(
        tr("该 OCR 扩展暂不支持 ocr.image 服务，请更新扩展", "OCR extension does not implement ocr.image service"),
        "error"
      );
    } else {
      mioclip.toast(
        tr("调用 OCR 扩展失败，请检查扩展状态", "Failed to invoke OCR extension"),
        "error"
      );
    }
  },
  ocrCopyPaste({ ev, state, winPinned }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt = String(values.ocrOutput != null ? values.ocrOutput : state.ocrText || "");
    if (!txt || !mioclip.clipboard.write(txt)) return;
    if (ev.payload && ev.payload.paste) {
      if (!winPinned) mioclip.closeUI();
      const pasted = mioclip.paste();
      if (!pasted) mioclip.toast(tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`));
    } else {
      mioclip.toast(tr("已复制识别文字", "Copied OCR text"));
    }
  },
  ocrToActions({ ev, state, winPinned }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt = String(values.ocrOutput != null ? values.ocrOutput : state.ocrText || "").trim();
    if (!txt) return;
    handoffToActionBar(txt, winPinned);
  },
  ocrToExtract({ ev, state, tab, category, query, selectedIdx }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt = String(values.ocrOutput != null ? values.ocrOutput : state.ocrText || "").trim();
    if (!txt) {
      mioclip.toast(tr("没有可拆词的内容", "No text to split"), "warning");
      return;
    }
    mioclip.patchUI(
      [
        {
          op: "pushView",
          doc: buildExtractDocFromText(
            txt,
            0,
            { tab, category, query, selectedIdx, visibleIds: state.visibleIds, visibleMeta: state.visibleMeta },
            tr("OCR · 拆词 / 提取", "OCR · Split / Extract")
          )
        }
      ],
      { mode: "atomic" }
    );
  },
  scanImage({ items, tab, category, query, selectedIdx, state, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it || it.kind !== "image" || !it.imagePath) return;
    if (!mioclip.image || typeof mioclip.image.scanCodes !== "function") {
      mioclip.toast(
        tr(
          "当前宿主版本暂不支持识别二维码与条形码，请升级至 MioClip 0.8.0+",
          "Requires MioClip 0.8.0+ to scan QR codes and barcodes"
        ),
        "error"
      );
      return;
    }
    if (!mioclip.fs.exists(it.imagePath)) {
      mioclip.toast(tr("图片文件已不存在", "Image file no longer exists"), "error");
      return;
    }
    let codes = [];
    try {
      codes = mioclip.image.scanCodes(it.imagePath, { multiple: true, tryHarder: true });
    } catch (err) {
      mioclip.toast(
        tr(`识别失败：${(err && err.message) || err}`, `Scan failed: ${(err && err.message) || err}`),
        "error"
      );
      return;
    }
    if (!Array.isArray(codes) || codes.length === 0) {
      mioclip.toast(
        tr("未在图片中识别到二维码或条形码", "No QR code or barcode detected"),
        "warning"
      );
      return;
    }
    mioclip.patchUI(
      [
        {
          op: "pushView",
          doc: buildScanResultDoc(codes, it, {
            tab,
            category,
            query,
            selectedIdx,
            visibleIds: state.visibleIds,
            visibleMeta: state.visibleMeta
          })
        }
      ],
      { mode: "atomic" }
    );
  },
  scanToExtract({ ev, state, tab, category, query, selectedIdx }) {
    const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt =
      payload.text != null
        ? String(payload.text)
        : String(values.scanOutput != null ? values.scanOutput : state.scanText || "");
    if (!txt.trim()) {
      mioclip.toast(tr("没有可拆词的内容", "No text to split"), "warning");
      return;
    }
    mioclip.patchUI(
      [
        {
          op: "pushView",
          doc: buildExtractDocFromText(
            txt,
            Number(state.scanItemId) || 0,
            { tab, category, query, selectedIdx, visibleIds: state.visibleIds, visibleMeta: state.visibleMeta },
            tr("扫码结果 · 拆词 / 提取", "Scan Result · Split / Extract")
          )
        }
      ],
      { mode: "atomic" }
    );
  },
  scanToActions({ ev, state, winPinned }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt = String(values.scanOutput != null ? values.scanOutput : state.scanText || "").trim();
    if (!txt) return;
    handoffToActionBar(txt, winPinned);
  },
  scanCopyPaste({ ev, state, winPinned }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const txt = String(values.scanOutput != null ? values.scanOutput : state.scanText || "");
    if (!txt || !mioclip.clipboard.write(txt)) return;
    if (ev.payload && ev.payload.paste) {
      if (!winPinned) mioclip.closeUI();
      const pasted = mioclip.paste();
      if (!pasted) {
        mioclip.toast(tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`));
      }
    } else {
      mioclip.toast(tr("已复制识别结果", "Copied scan result"));
    }
  },
  paste(ctx) {
    runPaste(Object.assign({}, ctx, { plain: false }));
  },
  pasteSelected(ctx) {
    runPaste(Object.assign({}, ctx, { plain: false }));
  },
  pasteIndex(ctx) {
    const idx = ctx.ev.payload && typeof ctx.ev.payload.index === "number" ? ctx.ev.payload.index : -1;
    const visible = filterItems(ctx.items, ctx.tab, ctx.category, ctx.query);
    if (idx >= 0 && idx < visible.length) {
      runPaste(Object.assign({}, ctx, { payloadId: visible[idx].id, plain: false }));
    }
  },
  pastePlain(ctx) {
    runPaste(Object.assign({}, ctx, { plain: true }));
  },
  pastePlainSelected(ctx) {
    runPaste(Object.assign({}, ctx, { plain: true }));
  },
  triggerActions({ items, tab, category, query, selectedIdx, payloadId, winPinned }) {
    let it = payloadId ? items.find((x) => x.id === payloadId) : null;
    if (!it) {
      const visible = filterItems(items, tab, category, query);
      if (visible.length > 0) it = visible[Math.min(Math.max(0, selectedIdx), visible.length - 1)];
    }
    if (it && it.kind === "text") {
      handoffToActionBar(readFullText(it), winPinned);
    }
  },
  triggerActionsSelected(ctx) {
    CLIP_ACTIONS.triggerActions(ctx);
  },
  openDetail({ items, tab, category, query, selectedIdx, state, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it) return;
    mioclip.patchUI(
      [{ op: "pushView", doc: buildDetailDoc(it, { tab, category, query, selectedIdx, visibleIds: state.visibleIds, visibleMeta: state.visibleMeta }) }],
      { mode: "atomic" }
    );
  },
  saveDetail({ ev, items, tab, category, query, selectedIdx, payloadId, winPinned }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it) return;
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const pasteAfter = !!(ev.payload && ev.payload.pasteAfter);
    const truncated = !!(ev.payload && ev.payload.truncated);
    if (typeof values.detailAlias === "string") it.alias = values.detailAlias.trim();

    if (it.kind === "text" && typeof values.detailText === "string" && !truncated) {
      const nextText = values.detailText;
      if (!nextText.trim()) {
        mioclip.toast(tr("文本内容不能为空", "Content cannot be empty"), "error");
        return;
      }
      const oldBlob = it.blobPath;
      it.blobPath = null;
      it.text = nextText;
      it.preview = buildPreview(nextText);
      it.charCount = nextText.length;
      it.category = classifyText(nextText);
      it.hash = simpleHash("T", nextText);
      it.updatedAtMs = Date.now();
      externalizeLargeText(it);
      if (oldBlob && oldBlob !== it.blobPath && !items.some((x) => x.id !== it.id && x.blobPath === oldBlob)) {
        safeRemove(oldBlob);
      }
    }
    saveItems(items);

    if (pasteAfter) {
      const wrote = copyItemToClipboard(it);
      if (wrote) {
        if (!winPinned) mioclip.closeUI();
        else mioclip.patchUI([{ op: "popAndReplace", doc: buildMainDoc(tab, category, query, selectedIdx, items) }], { mode: "atomic" });
        const pasted = mioclip.paste();
        if (!pasted || winPinned) {
          mioclip.toast(pasted ? tr("已保存并粘贴", "Saved & pasted") : tr("已保存并复制", "Saved & copied"));
        }
        return;
      }
    }
    mioclip.patchUI(
      [
        { op: "toast", message: tr("已保存", "Saved") },
        { op: "popAndReplace", doc: buildMainDoc(tab, category, query, selectedIdx, items) }
      ],
      { mode: "atomic" }
    );
  },
  openExtract({ items, tab, category, query, selectedIdx, state, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (!it || it.kind !== "text") return;
    mioclip.patchUI(
      [{ op: "pushView", doc: buildExtractDoc(it, { tab, category, query, selectedIdx, visibleIds: state.visibleIds, visibleMeta: state.visibleMeta }) }],
      { mode: "atomic" }
    );
  },
  extToggleEntityKind({ state, ev }) {
    const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
    const reqKind = payload.kind ? String(payload.kind) : null;
    const nextKind = reqKind && reqKind === state.extActiveEntityKind ? null : reqKind;
    const ent = state.extEntities || extractEntities(state.extSourceText || "");
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "extEntitySection",
          children: extBuildEntitySectionChildren(ent, nextKind)
        },
        { op: "setState", value: { extActiveEntityKind: nextKind }, merge: true }
      ],
      { mode: "atomic" }
    );
  },
  extRevealPath({ ev }) {
    const val = ev.payload && ev.payload.value != null ? String(ev.payload.value) : "";
    if (!val) return;
    const ok =
      typeof mioclip.openPath === "function" ? mioclip.openPath(val, { reveal: true }) : false;
    if (!ok) mioclip.toast(tr("路径不存在或无法定位", "Path not found or cannot be revealed"));
  },
  extCopyEntityGroup({ state, ev }) {
    const kind = ev.payload && ev.payload.kind != null ? String(ev.payload.kind) : "";
    const ent = state.extEntities || extractEntities(state.extSourceText || "");
    const grp = extCollectFlatEntities(ent).find((g) => g.kind === kind);
    if (grp && grp.items.length > 0 && mioclip.clipboard.write(grp.items.join("\n"))) {
      mioclip.toast(
        tr(`已复制 ${grp.items.length} 项${grp.tag}`, `Copied ${grp.items.length} ${grp.tag} item(s)`)
      );
    }
  },
  extExtractEntityGroup({ state, ev }) {
    const kind = ev.payload && ev.payload.kind != null ? String(ev.payload.kind) : "";
    const ent = state.extEntities || extractEntities(state.extSourceText || "");
    const grp = extCollectFlatEntities(ent).find((g) => g.kind === kind);
    if (!grp || !grp.items.length) return;
    const nextText = grp.items.join("\n");
    const snap = extSnapshotState(state, extReadEditorText(ev));
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: {
            text: extBuildSummaryText(
              state.extractTokens || [],
              state.selectedTokens || [],
              nextText,
              !!state.extTruncated,
              state.extClickMode || "select",
              !!state.extRangeMode,
              state.extFilterQuery || ""
            )
          }
        },
        { op: "setState", value: { extEditorText: nextText, extLastSnapshot: snap }, merge: true },
        { op: "toast", message: tr(`已提取 ${grp.items.length} 项${grp.tag}到编辑框`, `Extracted ${grp.items.length} ${grp.tag} item(s)`) }
      ],
      { mode: "atomic" }
    );
  },
  extEntitiesToEditor({ state, ev }) {
    const ent = state.extEntities || extractEntities(state.extSourceText || "");
    const groups = extCollectFlatEntities(ent);
    const lines = [];
    for (let g = 0; g < groups.length; g++) {
      for (let i = 0; i < groups[g].items.length; i++) lines.push(groups[g].items[i]);
    }
    if (!lines.length) return;
    const nextText = lines.join("\n");
    const snap = extSnapshotState(state, extReadEditorText(ev));
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: {
            text: extBuildSummaryText(
              state.extractTokens || [],
              state.selectedTokens || [],
              nextText,
              !!state.extTruncated,
              state.extClickMode || "select",
              !!state.extRangeMode,
              state.extFilterQuery || ""
            )
          }
        },
        { op: "setState", value: { extEditorText: nextText, extLastSnapshot: snap }, merge: true },
        { op: "toast", message: tr(`已提取 ${lines.length} 项识别结果`, `Extracted ${lines.length} item(s)`) }
      ],
      { mode: "atomic" }
    );
  },
  extPressToken({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const idx = ev.payload && typeof ev.payload.index === "number" ? ev.payload.index : -1;
    if (idx < 0 || idx >= tokens.length) return;
    const orderMode = state.extOrderMode || "original";
    const joiner = state.extJoiner || "smart";
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    if (clickMode === "copy") {
      if (mioclip.clipboard.write(tokens[idx].t)) {
        mioclip.toast(tr(`已复制：${tokens[idx].t.slice(0, 20)}`, `Copied: ${tokens[idx].t.slice(0, 20)}`));
      }
      return;
    }
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens.slice() : [];
    if (rangeMode) {
      const anchor = typeof state.extRangeAnchor === "number" ? state.extRangeAnchor : null;
      if (anchor === null) {
        const editorTxt = extReadEditorText(ev);
        mioclip.patchUI(
          [
            {
              op: "replaceChildren",
              id: "ext-tokens-wrap",
              children: buildTokenButtons(tokens, sel, orderMode, clickMode, true, idx, filterQuery)
            },
            {
              op: "patchNode",
              id: "extStatusSummary",
              patch: { text: extBuildSummaryText(tokens, sel, editorTxt, !!state.extTruncated, clickMode, true, filterQuery) }
            },
            { op: "setState", value: { extRangeAnchor: idx }, merge: true },
            { op: "toast", message: tr("已定起点，请点终点词块", "Start set; click end segment") }
          ],
          { mode: "atomic" }
        );
        return;
      }
      const visible = extVisibleTokenIndices(tokens, filterQuery);
      const lo = Math.min(anchor, idx);
      const hi = Math.max(anchor, idx);
      const selSet = new Set(sel);
      for (let k = 0; k < visible.length; k++) {
        const vi = visible[k];
        if (vi >= lo && vi <= hi && !selSet.has(vi)) {
          sel.push(vi);
          selSet.add(vi);
        }
      }
      if (orderMode !== "click") sel.sort((a, b) => a - b);
    } else {
      const pos = sel.indexOf(idx);
      if (pos >= 0) sel.splice(pos, 1);
      else sel.push(idx);
      if (orderMode !== "click") sel.sort((a, b) => a - b);
    }
    const merged = extComposeTokens(tokens, sel, orderMode, joiner);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, sel, orderMode, clickMode, rangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: merged.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, sel, merged, !!state.extTruncated, clickMode, rangeMode, filterQuery) }
        },
        {
          op: "setState",
          value: { selectedTokens: sel, extEditorText: merged, extRangeAnchor: null },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extExplodeToken({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const idx = ev.payload && typeof ev.payload.index === "number" ? ev.payload.index : -1;
    if (idx < 0 || idx >= tokens.length) return;
    const parts = extExplodeTokenText(tokens[idx].t);
    if (!parts || parts.length <= 1) {
      mioclip.toast(tr("该词块已不可再拆", "Segment cannot be split further"));
      return;
    }
    const lineNum = tokens[idx].line;
    const room = Math.max(1, MAX_SPLIT_TOKENS - (tokens.length - 1));
    const keptParts = parts.slice(0, room);
    const addedLen = keptParts.length;
    if (addedLen <= 1) {
      mioclip.toast(tr("已达词块上限，无法继续拆分", "Token limit reached"));
      return;
    }
    const nextTokens = tokens
      .slice(0, idx)
      .concat(keptParts.map((t) => ({ t, line: lineNum })), tokens.slice(idx + 1));
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextSelected = [];
    for (let i = 0; i < sel.length; i++) {
      const s = sel[i];
      if (s < idx) nextSelected.push(s);
      else if (s === idx) {
        for (let k = 0; k < addedLen; k++) nextSelected.push(idx + k);
      } else {
        const shifted = s + addedLen - 1;
        if (shifted < nextTokens.length) nextSelected.push(shifted);
      }
    }
    const orderMode = state.extOrderMode || "original";
    const joiner = state.extJoiner || "smart";
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const prevEditor = extReadEditorText(ev);
    const nextEditor =
      nextSelected.length > 0 ? extComposeTokens(nextTokens, nextSelected, orderMode, joiner) : prevEditor;
    const snap = extSnapshotState(state, prevEditor);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(nextTokens, nextSelected, orderMode, clickMode, rangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: nextEditor.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(nextTokens, nextSelected, nextEditor, !!state.extTruncated, clickMode, rangeMode, filterQuery) }
        },
        {
          op: "setState",
          value: {
            extractTokens: nextTokens,
            selectedTokens: nextSelected,
            extEditorText: nextEditor,
            extRangeAnchor: null,
            extLastSnapshot: snap
          },
          merge: true
        },
        { op: "toast", message: tr(`已拆分为 ${addedLen} 段`, `Split into ${addedLen} segments`) }
      ],
      { mode: "atomic" }
    );
  },
  extChangeSplitMode({ state, ev }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const nextMode = String(values.extSplitMode || "smart");
    const sourceText = String(state.extSourceText || "");
    const { tokens, truncated } = extTokenizeText(sourceText, nextMode);
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, [], state.extOrderMode || "original", clickMode, rangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: sourceText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, [], sourceText, truncated, clickMode, rangeMode, filterQuery) }
        },
        {
          op: "setState",
          value: {
            extSplitMode: nextMode,
            extractTokens: tokens,
            selectedTokens: [],
            extEditorText: sourceText,
            extTruncated: truncated,
            extRangeAnchor: null,
            extLastSnapshot: null
          },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extChangeJoiner({ state, ev }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const nextJoiner = String(values.extJoiner || "smart");
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextEditor = sel.length > 0 ? extComposeTokens(tokens, sel, state.extOrderMode || "original", nextJoiner) : extReadEditorText(ev);
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextEditor.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, sel, nextEditor, !!state.extTruncated, state.extClickMode || "select", !!state.extRangeMode, state.extFilterQuery || "") }
        },
        { op: "setState", value: { extJoiner: nextJoiner, extEditorText: nextEditor }, merge: true }
      ],
      { mode: "atomic" }
    );
  },
  extToggleOrderMode({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextOrder = state.extOrderMode === "click" ? "original" : "click";
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const nextEditor = sel.length > 0 ? extComposeTokens(tokens, sel, nextOrder, state.extJoiner || "smart") : extReadEditorText(ev);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, sel, nextOrder, clickMode, rangeMode, state.extRangeAnchor, filterQuery)
        },
        {
          op: "patchNode",
          id: "extBtnOrderMode",
          patch: {
            label: nextOrder === "click" ? tr("按点击顺序", "Click Order") : tr("按原文顺序", "Orig Order"),
            variant: nextOrder === "click" ? "primary" : "secondary"
          }
        },
        { op: "patchNode", id: "extEditorText", patch: { value: nextEditor.slice(0, 4000) } },
        {
          op: "setState",
          value: { extOrderMode: nextOrder, extEditorText: nextEditor },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extToggleRangeMode({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextRange = !state.extRangeMode;
    const nextClick = nextRange ? "select" : state.extClickMode || "select";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const editorTxt = extReadEditorText(ev);
    const ops = [
      {
        op: "replaceChildren",
        id: "ext-tokens-wrap",
        children: buildTokenButtons(tokens, sel, state.extOrderMode || "original", nextClick, nextRange, null, filterQuery)
      },
      {
        op: "patchNode",
        id: "extBtnRangeMode",
        patch: { label: nextRange ? tr("连选 ✓", "Range ✓") : tr("连选", "Range"), variant: nextRange ? "primary" : "ghost" }
      },
      {
        op: "patchNode",
        id: "extBtnClickMode",
        patch: { label: nextClick === "copy" ? tr("点即复制 ✓", "Quick Copy ✓") : tr("点即复制", "Quick Copy"), variant: nextClick === "copy" ? "primary" : "ghost" }
      },
      {
        op: "patchNode",
        id: "extStatusSummary",
        patch: { text: extBuildSummaryText(tokens, sel, editorTxt, !!state.extTruncated, nextClick, nextRange, filterQuery) }
      },
      {
        op: "setState",
        value: { extRangeMode: nextRange, extClickMode: nextClick, extRangeAnchor: null },
        merge: true
      }
    ];
    if (nextRange) ops.push({ op: "toast", message: tr("连选模式：先点起点，再点终点", "Range mode: click start then end") });
    mioclip.patchUI(ops, { mode: "atomic" });
  },
  extToggleClickMode({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextClick = state.extClickMode === "copy" ? "select" : "copy";
    const nextRange = nextClick === "copy" ? false : !!state.extRangeMode;
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const editorTxt = extReadEditorText(ev);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, sel, state.extOrderMode || "original", nextClick, nextRange, null, filterQuery)
        },
        {
          op: "patchNode",
          id: "extBtnRangeMode",
          patch: { label: nextRange ? tr("连选 ✓", "Range ✓") : tr("连选", "Range"), variant: nextRange ? "primary" : "ghost" }
        },
        {
          op: "patchNode",
          id: "extBtnClickMode",
          patch: { label: nextClick === "copy" ? tr("点即复制 ✓", "Quick Copy ✓") : tr("点即复制", "Quick Copy"), variant: nextClick === "copy" ? "primary" : "ghost" }
        },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, sel, editorTxt, !!state.extTruncated, nextClick, nextRange, filterQuery) }
        },
        {
          op: "setState",
          value: { extClickMode: nextClick, extRangeMode: nextRange, extRangeAnchor: null },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extFilterChips({ state, ev }) {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const sel = Array.isArray(state.selectedTokens) ? state.selectedTokens : [];
    const nextFilter = values.extChipFilter != null ? String(values.extChipFilter) : "";
    const visible = extVisibleTokenIndices(tokens, nextFilter);
    const nextAnchor =
      typeof state.extRangeAnchor === "number" && visible.includes(state.extRangeAnchor)
        ? state.extRangeAnchor
        : null;
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const editorTxt = extReadEditorText(ev);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, sel, state.extOrderMode || "original", clickMode, rangeMode, nextAnchor, nextFilter)
        },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, sel, editorTxt, !!state.extTruncated, clickMode, rangeMode, nextFilter) }
        },
        { op: "setState", value: { extFilterQuery: nextFilter, extRangeAnchor: nextAnchor }, merge: true }
      ],
      { mode: "atomic" }
    );
  },
  extSelectAll({ state }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const visible = extVisibleTokenIndices(tokens, filterQuery);
    const orderMode = state.extOrderMode || "original";
    const joiner = state.extJoiner || "smart";
    const merged = extComposeTokens(tokens, visible, orderMode, joiner);
    const rangeMode = !!state.extRangeMode;
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, visible, orderMode, "select", rangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: merged.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, visible, merged, !!state.extTruncated, "select", rangeMode, filterQuery) }
        },
        {
          op: "patchNode",
          id: "extBtnClickMode",
          patch: { label: tr("点即复制", "Quick Copy"), variant: "ghost" }
        },
        {
          op: "setState",
          value: { selectedTokens: visible, extEditorText: merged, extClickMode: "select", extRangeAnchor: null },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extInvert({ state }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const selSet = new Set(Array.isArray(state.selectedTokens) ? state.selectedTokens : []);
    const next = [];
    for (let i = 0; i < tokens.length; i++) if (!selSet.has(i)) next.push(i);
    const orderMode = state.extOrderMode === "click" ? "original" : state.extOrderMode || "original";
    const joiner = state.extJoiner || "smart";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const merged = extComposeTokens(tokens, next, orderMode, joiner);
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, next, orderMode, "select", !!state.extRangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: merged.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, next, merged, !!state.extTruncated, "select", !!state.extRangeMode, filterQuery) }
        },
        {
          op: "setState",
          value: { selectedTokens: next, extEditorText: merged, extOrderMode: orderMode, extClickMode: "select", extRangeAnchor: null },
          merge: true
        }
      ],
      { mode: "atomic" }
    );
  },
  extSelectNone({ state, ev }) {
    const tokens = Array.isArray(state.extractTokens) ? state.extractTokens : [];
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    const snap = extSnapshotState(state, extReadEditorText(ev));
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(tokens, [], "click", "select", false, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: "" } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(tokens, [], "", !!state.extTruncated, "select", false, filterQuery) }
        },
        {
          op: "patchNode",
          id: "extBtnOrderMode",
          patch: { label: tr("按点击顺序", "Click Order"), variant: "primary" }
        },
        {
          op: "patchNode",
          id: "extBtnRangeMode",
          patch: { label: tr("连选", "Range"), variant: "ghost" }
        },
        {
          op: "patchNode",
          id: "extBtnClickMode",
          patch: { label: tr("点即复制", "Quick Copy"), variant: "ghost" }
        },
        {
          op: "setState",
          value: {
            selectedTokens: [],
            extEditorText: "",
            extOrderMode: "click",
            extClickMode: "select",
            extRangeMode: false,
            extRangeAnchor: null,
            extLastSnapshot: snap
          },
          merge: true
        },
        { op: "toast", message: tr("已清空，按点击顺序点选重组", "Cleared; click segments to compose in order") }
      ],
      { mode: "atomic" }
    );
  },
  extJoinLines({ state, ev }) {
    const cur = extReadEditorText(ev);
    const nextText = extJoinParagraphLines(cur);
    const snap = extSnapshotState(state, cur);
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(state.extractTokens || [], state.selectedTokens || [], nextText, !!state.extTruncated, state.extClickMode || "select", !!state.extRangeMode, state.extFilterQuery || "") }
        },
        { op: "setState", value: { extEditorText: nextText, extLastSnapshot: snap }, merge: true },
        { op: "toast", message: tr("已合并多余换行", "Joined line breaks") }
      ],
      { mode: "atomic" }
    );
  },
  extCleanSpaces({ state, ev }) {
    const cur = extReadEditorText(ev);
    const nextText = extCleanExtraSpaces(cur);
    const snap = extSnapshotState(state, cur);
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(state.extractTokens || [], state.selectedTokens || [], nextText, !!state.extTruncated, state.extClickMode || "select", !!state.extRangeMode, state.extFilterQuery || "") }
        },
        { op: "setState", value: { extEditorText: nextText, extLastSnapshot: snap }, merge: true },
        { op: "toast", message: tr("已清理多余空格", "Cleaned spaces") }
      ],
      { mode: "atomic" }
    );
  },
  extDedupeLines({ state, ev }) {
    const cur = extReadEditorText(ev);
    const nextText = extDedupeLines(cur);
    const snap = extSnapshotState(state, cur);
    mioclip.patchUI(
      [
        { op: "patchNode", id: "extEditorText", patch: { value: nextText.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(state.extractTokens || [], state.selectedTokens || [], nextText, !!state.extTruncated, state.extClickMode || "select", !!state.extRangeMode, state.extFilterQuery || "") }
        },
        { op: "setState", value: { extEditorText: nextText, extLastSnapshot: snap }, merge: true },
        { op: "toast", message: tr("已去除重复行", "Removed duplicate lines") }
      ],
      { mode: "atomic" }
    );
  },
  extUndoLast({ state }) {
    const snap = state.extLastSnapshot;
    if (!snap || !Array.isArray(snap.tokens)) {
      mioclip.toast(tr("没有可撤销的操作", "Nothing to undo"));
      return;
    }
    const nextTokens = snap.tokens;
    const nextSelected = Array.isArray(snap.selectedTokens) ? snap.selectedTokens : [];
    const nextEditor = String(snap.editorText || "");
    const orderMode = state.extOrderMode || "original";
    const clickMode = state.extClickMode || "select";
    const rangeMode = !!state.extRangeMode && clickMode !== "copy";
    const filterQuery = typeof state.extFilterQuery === "string" ? state.extFilterQuery : "";
    mioclip.patchUI(
      [
        {
          op: "replaceChildren",
          id: "ext-tokens-wrap",
          children: buildTokenButtons(nextTokens, nextSelected, orderMode, clickMode, rangeMode, null, filterQuery)
        },
        { op: "patchNode", id: "extEditorText", patch: { value: nextEditor.slice(0, 4000) } },
        {
          op: "patchNode",
          id: "extStatusSummary",
          patch: { text: extBuildSummaryText(nextTokens, nextSelected, nextEditor, !!state.extTruncated, clickMode, rangeMode, filterQuery) }
        },
        {
          op: "setState",
          value: {
            extractTokens: nextTokens,
            selectedTokens: nextSelected,
            extEditorText: nextEditor,
            extRangeAnchor: null,
            extLastSnapshot: null
          },
          merge: true
        },
        { op: "toast", message: tr("已撤销", "Undone") }
      ],
      { mode: "atomic" }
    );
  },
  extResetOriginal({ state }) {
    const sourceText = String(state.extSourceText || "");
    const splitMode = state.extSplitMode || "smart";
    const { tokens, truncated } = extTokenizeText(sourceText, splitMode);
    const ent = state.extEntities || extractEntities(sourceText);
    const ops = [
      {
        op: "replaceChildren",
        id: "ext-tokens-wrap",
        children: buildTokenButtons(tokens, [], state.extOrderMode || "original", "select", false, null, "")
      },
      { op: "patchNode", id: "extChipFilter", patch: { value: "" } },
      { op: "patchNode", id: "extEditorText", patch: { value: sourceText.slice(0, 4000) } },
      {
        op: "patchNode",
        id: "extBtnRangeMode",
        patch: { label: tr("连选", "Range"), variant: "ghost" }
      },
      {
        op: "patchNode",
        id: "extBtnClickMode",
        patch: { label: tr("点即复制", "Quick Copy"), variant: "ghost" }
      },
      {
        op: "patchNode",
        id: "extStatusSummary",
        patch: { text: extBuildSummaryText(tokens, [], sourceText, truncated, "select", false, "") }
      },
      {
        op: "setState",
        value: {
          extractTokens: tokens,
          selectedTokens: [],
          extEditorText: sourceText,
          extTruncated: truncated,
          extClickMode: "select",
          extRangeMode: false,
          extRangeAnchor: null,
          extFilterQuery: "",
          extActiveEntityKind: null,
          extLastSnapshot: null
        },
        merge: true
      }
    ];
    if (extCollectFlatEntities(ent).length > 0) {
      ops.push({
        op: "replaceChildren",
        id: "extEntitySection",
        children: extBuildEntitySectionChildren(ent, null)
      });
    }
    mioclip.patchUI(ops, { mode: "atomic" });
  },
  extOpenActions({ state, ev }) {
    const text = extReadEditorText(ev).trim();
    if (!text) return;
    handoffToActionBar(text, true);
  },
  extOutput({ state, ev, winPinned }) {
    const text = extReadEditorText(ev);
    if (!text) {
      mioclip.toast(tr("没有可输出的内容", "Nothing to copy or paste"), "error");
      return;
    }
    if (!mioclip.clipboard.write(text)) return;
    const paste = !!(ev.payload && ev.payload.paste);
    if (paste) {
      if (!winPinned) mioclip.closeUI();
      const pasted = mioclip.paste();
      if (!pasted) mioclip.toast(tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`));
      else if (winPinned) mioclip.toast(tr("已粘贴内容", "Pasted content"));
    } else {
      mioclip.toast(tr("已复制", "Copied"));
    }
  },
  async exportBackup() {
    if (!hasArchiveZip()) {
      mioclip.toast(tr("当前宿主版本不支持导出 ZIP 备份，请升级 MioClip", "Current host does not support ZIP export; please upgrade MioClip"), "error");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const savePath = await mioclip.dialog.saveFile({
      title: tr("导出剪贴板历史", "Export Clipboard History"),
      defaultName: `mioclip-clipboard-${stamp}.zip`,
      filters: [{ name: "ZIP Backup", extensions: ["zip"] }]
    });
    if (!savePath) return;

    const items = loadItems();
    try {
      const tmpDir = cacheDir() || dataDir();
      const portableIndexPath = joinPath(tmpDir, `_export_idx_${Date.now()}.json`);
      const seen = new Set();
      const sources = [{ path: portableIndexPath, name: "index.json" }];
      const portable = items.map((it) => {
        const copy = Object.assign({}, it);
        if (copy.blobPath && mioclip.fs.exists(copy.blobPath)) {
          const name = baseNameOf(copy.blobPath);
          const rel = `blobs/${name}`;
          if (!seen.has(rel)) {
            seen.add(rel);
            sources.push({ path: copy.blobPath, name: rel });
          }
          copy.blobPath = rel;
        } else {
          copy.blobPath = null;
        }
        if (copy.imagePath && mioclip.fs.exists(copy.imagePath)) {
          const name = baseNameOf(copy.imagePath);
          const rel = `clipboard/${name}`;
          if (!seen.has(rel)) {
            seen.add(rel);
            sources.push({ path: copy.imagePath, name: rel });
          }
          copy.imagePath = rel;
        } else {
          copy.imagePath = null;
        }
        if (copy.thumbPath && mioclip.fs.exists(copy.thumbPath)) {
          const name = baseNameOf(copy.thumbPath);
          const rel = `clipboard/${name}`;
          if (!seen.has(rel)) {
            seen.add(rel);
            sources.push({ path: copy.thumbPath, name: rel });
          }
          copy.thumbPath = rel;
        } else {
          copy.thumbPath = null;
        }
        return copy;
      });
      mioclip.fs.writeText(portableIndexPath, JSON.stringify(portable));
      try {
        const z = mioclip.archive.zip(sources, savePath, { level: 6, overwrite: true });
        mioclip.toast(tr(`已导出 ${portable.length} 条记录（${z.entries} 个文件）`, `Exported ${portable.length} items (${z.entries} files)`));
      } finally {
        safeRemove(portableIndexPath);
      }
    } catch (err) {
      mioclip.toast(tr(`导出失败：${err && err.message ? err.message : err}`, `Export failed: ${err && err.message ? err.message : err}`), "error");
    }
  },
  async importBackup({ tab, category, query, selectedIdx, options }) {
    if (!hasArchiveUnzip()) {
      mioclip.toast(tr("当前宿主版本不支持解压 ZIP 备份，请升级 MioClip", "Current host does not support ZIP import; please upgrade MioClip"), "error");
      return;
    }
    const picked = await mioclip.dialog.openFile({
      title: tr("导入剪贴板历史", "Import Clipboard History"),
      filters: [{ name: "ZIP Backup", extensions: ["zip"] }]
    });
    if (!picked) return;

    const items = loadItems();
    const nextIdRef = { value: items.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0) + 1 };
    let added = 0;

    try {
      const tmpBase = cacheDir() || dataDir();
      const tmpDir = joinPath(tmpBase, `import_tmp_${Date.now()}`);
      const u = mioclip.archive.unzip(picked, tmpDir, { overwrite: true });
      try {
        const idxFile = joinPath(tmpDir, "index.json");
        if (!mioclip.fs.exists(idxFile)) {
          throw new Error(tr("备份包缺少 index.json", "Archive missing index.json"));
        }
        const rawList = JSON.parse(mioclip.fs.readText(idxFile));
        if (!Array.isArray(rawList)) throw new Error("Invalid index.json");
        const remapFn = (relPath, folder) => {
          if (!isSafeRelativeZipPath(relPath)) return null;
          const src = joinPath(tmpDir, relPath);
          if (!mioclip.fs.exists(src)) return null;
          const dst = joinPath(joinPath(dataDir(), folder), baseNameOf(relPath));
          if (copyFileCrossCompat(src, dst)) return dst;
          return null;
        };
        for (let i = 0; i < rawList.length; i++) {
          if (mergeImportedItem(items, rawList[i], nextIdRef, remapFn)) added += 1;
        }
      } finally {
        if (u && Array.isArray(u.files)) {
          for (let i = 0; i < u.files.length; i++) {
            safeRemove(joinPath(tmpDir, u.files[i]));
          }
        }
      }

      items.sort((a, b) => (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0));
      const pruned = pruneUnpinned(items, clampMaxItems(options));
      saveItems(pruned);
      patchMainView(tab, category, query, selectedIdx, pruned, false, true);
      mioclip.toast(tr(`已导入 ${added} 条新记录`, `Imported ${added} new items`));
    } catch (err) {
      mioclip.toast(tr(`导入失败：${err && err.message ? err.message : err}`, `Import failed: ${err && err.message ? err.message : err}`), "error");
    }
  },
  refresh({ tab, category, query, selectedIdx, items }) {
    patchMainView(tab, category, query, selectedIdx, items, false);
  },
  hostNotify({ state, tab, category, query, selectedIdx, items }) {
    if (state.view && state.view !== "main") return;
    patchMainView(tab, category, query, selectedIdx, items, false);
  }
};

module.exports = {
  onStart() {
    lastHash = "";
    lastEventAt = 0;
  },

  onEvent(ev, options) {
    if (!ev || ev.type !== "clipboard.change") return;
    if (isIgnoredApp(ev.sourceApp, options)) {
      if (ev.kind === "image") {
        safeRemove(ev.imagePath);
        safeRemove(ev.thumbPath);
      }
      return;
    }

    const now = Number(ev.timestamp) || Date.now();
    const hash = String(ev.hash || "");
    if (hash && hash === lastHash && now - lastEventAt < 500) return;

    const saveImages = loadClipPrefs(options).saveImages;
    if (ev.kind === "image" && !saveImages) {
      safeRemove(ev.imagePath);
      safeRemove(ev.thumbPath);
      return;
    }

    lastHash = hash;
    lastEventAt = now;

    const maxItems = clampMaxItems(options);
    let items = loadItems();
    const existingIdx = hash ? items.findIndex((it) => it.hash === hash) : -1;

    if (existingIdx >= 0) {
      const moved = items.splice(existingIdx, 1)[0];
      moved.updatedAtMs = now;
      if (ev.sourceApp) moved.sourceApp = String(ev.sourceApp);
      items.unshift(moved);
      items = pruneUnpinned(items, maxItems);
      saveItems(items);
      mioclip.notifyUI({ type: "clipboard.change" });
      return;
    }

    const nextId = items.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0) + 1;
    let entry = null;

    if (ev.kind === "text") {
      const fullText = String(ev.text || "");
      if (!fullText.trim() || fullText.length > MAX_TEXT_BYTES) return;
      const d = dataDir();
      let inlineText = null;
      let blobPath = null;
      if (fullText.length <= INLINE_TEXT_MAX) {
        inlineText = fullText;
      } else if (d && hash) {
        blobPath = `${d}/blobs/${hash}.txt`;
        try {
          mioclip.fs.writeText(blobPath, fullText);
        } catch (_) {
          blobPath = null;
        }
      }
      if (!blobPath && inlineText === null) inlineText = fullText;
      entry = {
        id: nextId,
        kind: "text",
        category: classifyText(fullText),
        hash: hash || `t-${nextId}-${now}`,
        preview: buildPreview(fullText),
        text: inlineText,
        blobPath,
        alias: "",
        charCount: Number(ev.charCount) || fullText.length,
        pinned: false,
        sourceApp: String(ev.sourceApp || ""),
        createdAtMs: now,
        updatedAtMs: now
      };
    } else if (ev.kind === "image" && ev.imagePath) {
      entry = {
        id: nextId,
        kind: "image",
        category: "image",
        hash: hash || `i-${nextId}-${now}`,
        preview: `${ev.width || 0} × ${ev.height || 0}`,
        width: Number(ev.width) || 0,
        height: Number(ev.height) || 0,
        imagePath: String(ev.imagePath),
        thumbPath: ev.thumbPath ? String(ev.thumbPath) : null,
        alias: "",
        pinned: false,
        sourceApp: String(ev.sourceApp || ""),
        createdAtMs: now,
        updatedAtMs: now
      };
    } else if (ev.kind === "files" && Array.isArray(ev.files) && ev.files.length > 0) {
      const files = ev.files.map(String).filter(Boolean);
      if (files.length === 0) return;
      const first = baseNameOf(files[0]) || files[0];
      const preview = files.length === 1 ? first : `${first} (+${files.length - 1})`;
      entry = {
        id: nextId,
        kind: "files",
        category: "files",
        hash: hash || `f-${nextId}-${now}`,
        preview,
        files,
        pinned: false,
        sourceApp: String(ev.sourceApp || ""),
        createdAtMs: now,
        updatedAtMs: now
      };
    }

    if (!entry) return;
    items.unshift(entry);
    items = pruneUnpinned(items, maxItems);
    saveItems(items);
    mioclip.notifyUI({ type: "clipboard.change" });
  },

  commands: {
    open() {
      return buildMainDoc("all", "all", "", 0, loadItems());
    }
  },

  actions(input, _options, context) {
    if (!context || !context.canPaste) return [];
    if (input && typeof input.text === "string" && input.text.trim()) return [];
    return [
      {
        title: tr("剪贴板历史", "Clipboard History"),
        icon: "clipboard",
        code() {
          mioclip.showUI(buildMainDoc("all", "all", "", 0, loadItems()));
        }
      }
    ];
  },

  async onUIAction(ev, options) {
    if (!ev) return;
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const tab = state.tab === "pinned" ? "pinned" : "all";
    const category = ["all", "text", "image", "files", "link", "color", "code"].includes(state.category)
      ? state.category
      : "all";
    const query =
      ev.values && typeof ev.values.q === "string"
        ? ev.values.q
        : String(state.query || "");
    const selectedIdx = Number(state.selectedIdx) || 0;
    const action = String(ev.action || "");
    const payloadId = ev.payload && ev.payload.id != null ? Number(ev.payload.id) : 0;
    const winPinned = !!ev.windowPinned;

    if (action === "moveDown" || action === "moveUp") {
      if (state.view && state.view !== "main") return;
      const visibleMeta = Array.isArray(state.visibleMeta)
        ? state.visibleMeta
        : Array.isArray(state.visibleIds)
          ? state.visibleIds.map((id) => ({ id, isImage: false }))
          : null;
      if (visibleMeta && visibleMeta.length > 0) {
        const curIdx = Math.min(Math.max(0, selectedIdx), visibleMeta.length - 1);
        const nextIdx =
          action === "moveDown"
            ? Math.min(curIdx + 1, visibleMeta.length - 1)
            : Math.max(curIdx - 1, 0);
        if (nextIdx === curIdx) return;
        const cur = visibleMeta[curIdx];
        const next = visibleMeta[nextIdx];
        mioclip.patchUI(
          [
            { op: "patchNode", id: `clip-item-${cur.id}`, patch: { style: buildRowStyle(!!cur.isImage, false) } },
            { op: "patchNode", id: `clip-item-${next.id}`, patch: { style: buildRowStyle(!!next.isImage, true) } },
            { op: "scrollTo", id: `clip-item-${next.id}`, to: "nearest" },
            { op: "setState", value: { selectedIdx: nextIdx }, merge: true }
          ],
          { mode: "atomic" }
        );
      }
      return;
    }

    const handler = Object.prototype.hasOwnProperty.call(CLIP_ACTIONS, action)
      ? CLIP_ACTIONS[action]
      : null;
    if (!handler) return;
    await handler({ ev, options, state, items: loadItems(), tab, category, query, selectedIdx, payloadId, winPinned });
  },

  settingsUI(options) {
    return buildClipSettingsDoc(options);
  },

  onSettingsAction(ev, options) {
    if (!ev || ev.action !== "saveSettings") return;
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const prev = loadClipPrefs(options);
    saveClipPrefs({
      maxItems: values.setMaxItems != null ? Number(values.setMaxItems) : prev.maxItems,
      saveImages: typeof values.setSaveImages === "boolean" ? values.setSaveImages : prev.saveImages,
      ignoredApps: values.setIgnoredApps != null ? String(values.setIgnoredApps) : prev.ignoredApps,
      ocrExtId: values.setOcrExt != null ? String(values.setOcrExt) : prev.ocrExtId
    });
    mioclip.toast(tr("已保存设置", "Settings saved"));
  }
};
