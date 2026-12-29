// MioClip Screen OCR & Translate extension (multi-engine, cross-platform).
// Engines:
//   - rapidocr:   Offline RapidOCR (PP-OCRv4 / PP-OCRv3) on Windows — default on Windows,
//                 with first-install (`extension.installed`) & pre-capture multi-language setup wizard,
//                 unified mirror fallback (`useMirror: true`), multi-thread download & live progress.
//   - system:     Native OS OCR (Apple Vision on macOS 13+, default on macOS; WinRT fallback on Windows).
//   - vision_llm:  OpenAI-compatible multimodal Vision LLM API (API key stored in mioclip.storage.secret).
//   - baidu_ocr:   Baidu Cloud OCR (accurate_basic / general_basic; keys in mioclip.storage.secret).
//   - tencent_ocr: Tencent Cloud OCR (TC3-HMAC-SHA256 via mioclip.crypto.hmac keyEncoding; keys in secret).
//   - local_http:  Local HTTP OCR server (e.g. Umi-OCR http://127.0.0.1:1224/api/ocr).

const PREFS_V1_KEY = "screen_ocr_prefs_v1";
const PREFS_KEY = "screen_ocr_prefs_v2";
const LOCAL_PREFS_KEY = "screen_ocr_local_v1";
const VISION_API_KEY_SECRET = "vision_api_key";
const BAIDU_API_KEY_SECRET = "baidu_api_key";
const BAIDU_SECRET_KEY_SECRET = "baidu_secret_key";
const BAIDU_TOKEN_CACHE_KEY = "baidu_token_cache_v1";
const TENCENT_SECRET_ID_SECRET = "tencent_secret_id";
const TENCENT_SECRET_KEY_SECRET = "tencent_secret_key";
const SELF_ID = "com.mioclip.extension.screen-ocr";

const OCR_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8.5h6"/><path d="M10 8.5v7.5"/><path d="M14.5 10.5h3"/><path d="M14.5 14.5h3"/></svg>';
const JOIN_LINES_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="M16 16l-2 2 2 2"/><path d="M3 18h7"/></svg>';

const RAPIDOCR_RUNTIME_URL =
  "https://github.com/hiroi-sora/RapidOCR-json/releases/download/v0.1.0/RapidOCR-json.v0.1.0.zip";
const RAPIDOCR_RUNTIME_SIZE_MB = 17.6;
const MODELSCOPE_BASE =
  "https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0";

const SHARED_DET_MODEL = {
  file: "ch_PP-OCRv4_det_mobile.onnx",
  url: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/det/ch_PP-OCRv4_det_mobile.onnx`,
  sizeMB: 4.5
};

const BUNDLED_CLS_FILE = "ch_ppocr_mobile_v2.0_cls_infer.onnx";

const RAPIDOCR_LANGS = [
  {
    id: "zh-Hans",
    labelZh: "简体中文（中英数混合 · PP-OCRv4）",
    labelEn: "Chinese Simplified (mixed ZH/EN · PP-OCRv4)",
    shortLabel: "zh-Hans",
    recFile: "ch_PP-OCRv4_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/ch_PP-OCRv4_rec_mobile.onnx`,
    keysFile: "ppocr_keys_v1.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/ch_PP-OCRv4_rec_mobile/ppocr_keys_v1.txt`,
    sizeMB: 10.4
  },
  {
    id: "zh-Hant",
    labelZh: "繁体中文（PP-OCRv3）",
    labelEn: "Chinese Traditional (PP-OCRv3)",
    shortLabel: "zh-Hant",
    recFile: "chinese_cht_PP-OCRv3_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/chinese_cht_PP-OCRv3_rec_mobile.onnx`,
    keysFile: "chinese_cht_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/chinese_cht_PP-OCRv3_rec_mobile/chinese_cht_dict.txt`,
    sizeMB: 10.7
  },
  {
    id: "en",
    labelZh: "英语（纯英文 · PP-OCRv4）",
    labelEn: "English (PP-OCRv4)",
    shortLabel: "en",
    recFile: "en_PP-OCRv4_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/en_PP-OCRv4_rec_mobile.onnx`,
    keysFile: "en_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/en_PP-OCRv4_rec_mobile/en_dict.txt`,
    sizeMB: 7.3
  },
  {
    id: "ja",
    labelZh: "日语（PP-OCRv4）",
    labelEn: "Japanese (PP-OCRv4)",
    shortLabel: "ja",
    recFile: "japan_PP-OCRv4_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/japan_PP-OCRv4_rec_mobile.onnx`,
    keysFile: "japan_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/japan_PP-OCRv4_rec_mobile/japan_dict.txt`,
    sizeMB: 9.3
  },
  {
    id: "ko",
    labelZh: "韩语（PP-OCRv4）",
    labelEn: "Korean (PP-OCRv4)",
    shortLabel: "ko",
    recFile: "korean_PP-OCRv4_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/korean_PP-OCRv4_rec_mobile.onnx`,
    keysFile: "korean_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/korean_PP-OCRv4_rec_mobile/korean_dict.txt`,
    sizeMB: 23.0
  },
  {
    id: "latin",
    labelZh: "拉丁语系（德 / 法 / 西等 · PP-OCRv3）",
    labelEn: "Latin (DE / FR / ES etc. · PP-OCRv3)",
    shortLabel: "latin",
    recFile: "latin_PP-OCRv3_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv4/rec/latin_PP-OCRv3_rec_mobile.onnx`,
    keysFile: "latin_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv4/rec/latin_PP-OCRv3_rec_mobile/latin_dict.txt`,
    sizeMB: 8.6
  }
];

function getPlatform() {
  return String((mioclip.context && mioclip.context.platform) || "").toLowerCase();
}

function isMacOS() {
  return getPlatform() === "macos";
}

function isWindows() {
  return getPlatform() === "windows";
}

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function pasteShortcutLabel() {
  return isMacOS() ? "⌘V" : "Ctrl+V";
}

function defaultEngine() {
  return isMacOS() ? "system" : "rapidocr";
}

function hasOcrApis() {
  return !!(
    mioclip.screen &&
    typeof mioclip.screen.captureRegion === "function" &&
    mioclip.ocr &&
    typeof mioclip.ocr.recognize === "function"
  );
}

function hasCaptureApi() {
  return !!(mioclip.screen && typeof mioclip.screen.captureRegion === "function");
}

function hasExtensionsApi() {
  return !!(
    mioclip.extensions &&
    typeof mioclip.extensions.list === "function" &&
    typeof mioclip.extensions.invoke === "function"
  );
}

function hasDownloadAndArchiveApis() {
  return !!(
    typeof mioclip.download === "function" &&
    mioclip.archive &&
    typeof mioclip.archive.unzip === "function" &&
    mioclip.fs &&
    typeof mioclip.fs.exists === "function" &&
    typeof mioclip.fs.copyFile === "function"
  );
}

function joinPath(base, sub) {
  const sep = isWindows() ? "\\" : "/";
  const left = String(base || "").replace(/[\\/]+$/, "");
  const right = String(sub || "").replace(/^[\\/]+/, "");
  if (!left) return right;
  if (!right) return left;
  return left + sep + right;
}

function normalizeRapidLangId(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  if (s === "zh-hans" || s === "zh-cn" || s === "zh_cn" || s === "zh" || s === "ch") {
    return "zh-Hans";
  }
  if (
    s === "zh-hant" ||
    s === "zh-tw" ||
    s === "zh_tw" ||
    s === "zh-hk" ||
    s === "zh_hk"
  ) {
    return "zh-Hant";
  }
  if (s.startsWith("en")) return "en";
  if (s.startsWith("ja") || s === "jp") return "ja";
  if (s.startsWith("ko")) return "ko";
  if (
    s === "latin" ||
    s.startsWith("de") ||
    s.startsWith("fr") ||
    s.startsWith("es") ||
    s.startsWith("pt") ||
    s.startsWith("it")
  ) {
    return "latin";
  }
  return "";
}

function defaultLanguagesForContext() {
  const raw = String((mioclip.context && mioclip.context.language) || "").toLowerCase();
  if (raw.includes("tw") || raw.includes("hk") || raw.includes("hant")) {
    return ["zh-Hant", "zh-Hans"];
  }
  if (raw.startsWith("zh")) return ["zh-Hans"];
  if (raw.startsWith("ja")) return ["ja", "en"];
  if (raw.startsWith("ko")) return ["ko", "en"];
  if (raw.startsWith("de") || raw.startsWith("fr") || raw.startsWith("es")) {
    return ["latin", "en"];
  }
  if (raw.startsWith("en")) return ["en"];
  return ["zh-Hans"];
}

function getLangSpec(langId) {
  return RAPIDOCR_LANGS.find((l) => l.id === langId) || RAPIDOCR_LANGS[0];
}

function loadPrefs() {
  const localRaw = mioclip.storage.get(LOCAL_PREFS_KEY);
  const syncRaw = mioclip.storage.sync.get(PREFS_KEY);
  const v1 =
    !syncRaw || typeof syncRaw !== "object"
      ? mioclip.storage.sync.get(PREFS_V1_KEY)
      : null;
  const s =
    syncRaw && typeof syncRaw === "object"
      ? syncRaw
      : v1 && typeof v1 === "object"
        ? v1
        : {};
  const l = localRaw && typeof localRaw === "object" ? localRaw : {};
  const allowed = [
    "rapidocr",
    "vision_llm",
    "baidu_ocr",
    "tencent_ocr",
    "local_http",
    "system"
  ];
  const cloudEngines = ["vision_llm", "baidu_ocr", "tencent_ocr"];
  let engine;
  if (typeof l.engine === "string" && allowed.includes(l.engine)) {
    engine = isMacOS() && l.engine === "rapidocr" ? defaultEngine() : l.engine;
  } else if (
    syncRaw &&
    typeof syncRaw === "object" &&
    typeof syncRaw.engine === "string" &&
    cloudEngines.includes(syncRaw.engine)
  ) {
    engine = syncRaw.engine;
  } else {
    engine = defaultEngine();
  }
  const localHttpUrl =
    typeof l.localHttpUrl === "string" && l.localHttpUrl.trim()
      ? l.localHttpUrl.trim()
      : syncRaw &&
          typeof syncRaw === "object" &&
          typeof syncRaw.localHttpUrl === "string" &&
          syncRaw.localHttpUrl.trim()
        ? syncRaw.localHttpUrl.trim()
        : "http://127.0.0.1:1224/api/ocr";
  return {
    engine,
    language: typeof s.language === "string" ? s.language : "",
    autoCopy: s.autoCopy !== false,
    translateExtId: typeof s.translateExtId === "string" ? s.translateExtId : "",
    stripLineBreaks: !!s.stripLineBreaks,
    visionBaseUrl:
      typeof s.visionBaseUrl === "string" && s.visionBaseUrl.trim()
        ? s.visionBaseUrl.trim()
        : "https://api.openai.com/v1",
    visionModel:
      typeof s.visionModel === "string" && s.visionModel.trim()
        ? s.visionModel.trim()
        : "gpt-4o-mini",
    baiduMode: s.baiduMode === "general_basic" ? "general_basic" : "accurate_basic",
    tencentAction:
      s.tencentAction === "GeneralBasicOCR" ? "GeneralBasicOCR" : "GeneralAccurateOCR",
    tencentRegion:
      typeof s.tencentRegion === "string" && s.tencentRegion.trim()
        ? s.tencentRegion.trim()
        : "ap-beijing",
    localHttpUrl,
    setupPrompted: !!l.setupPrompted
  };
}

function saveLocalPrefs(prefs) {
  mioclip.storage.set(LOCAL_PREFS_KEY, {
    engine: String(prefs.engine || defaultEngine()),
    localHttpUrl: String(prefs.localHttpUrl || "http://127.0.0.1:1224/api/ocr").trim(),
    setupPrompted: !!prefs.setupPrompted
  });
}

function savePrefs(prefs) {
  saveLocalPrefs(prefs);
  mioclip.storage.sync.set(PREFS_KEY, {
    language: String(prefs.language || ""),
    autoCopy: !!prefs.autoCopy,
    translateExtId: String(prefs.translateExtId || ""),
    stripLineBreaks: !!prefs.stripLineBreaks,
    visionBaseUrl: String(prefs.visionBaseUrl || "https://api.openai.com/v1").trim(),
    visionModel: String(prefs.visionModel || "gpt-4o-mini").trim(),
    baiduMode: prefs.baiduMode === "general_basic" ? "general_basic" : "accurate_basic",
    tencentAction:
      prefs.tencentAction === "GeneralBasicOCR" ? "GeneralBasicOCR" : "GeneralAccurateOCR",
    tencentRegion: String(prefs.tencentRegion || "ap-beijing").trim()
  });
}

function hasSecret(key) {
  try {
    const val = mioclip.storage.secret.get(key);
    return typeof val === "string" && val.trim().length > 0;
  } catch (_) {
    return false;
  }
}

function hasVisionApiKey() {
  return hasSecret(VISION_API_KEY_SECRET);
}

function getRapidOcrRoot() {
  const dataDir = String((mioclip.context && mioclip.context.dataDir) || "");
  if (!dataDir) return "";
  return joinPath(dataDir, "rapidocr");
}

function getRapidOcrCacheDir() {
  const cacheDir = String((mioclip.context && mioclip.context.cacheDir) || "");
  if (!cacheDir) return "";
  return joinPath(cacheDir, "rapidocr-dl");
}

function safeExists(p) {
  if (!p || !mioclip.fs || typeof mioclip.fs.exists !== "function") return false;
  try {
    return !!mioclip.fs.exists(p);
  } catch (_) {
    return false;
  }
}

function locateRapidOcrLayout() {
  const root = getRapidOcrRoot();
  if (!root) return { root: "", exeDir: "", exePath: "", modelsDir: "", installed: false };
  const candidates = [
    { exeDir: joinPath(root, "RapidOCR-json"), exeName: "RapidOCR_json.exe" },
    { exeDir: joinPath(root, "RapidOCR-json"), exeName: "RapidOCR-json.exe" },
    { exeDir: root, exeName: "RapidOCR_json.exe" },
    { exeDir: root, exeName: "RapidOCR-json.exe" }
  ];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const exePath = joinPath(c.exeDir, c.exeName);
    if (safeExists(exePath)) {
      const modelsDir = joinPath(c.exeDir, "models");
      return {
        root,
        exeDir: c.exeDir,
        exePath,
        modelsDir,
        installed: true
      };
    }
  }
  const fallbackExeDir = joinPath(root, "RapidOCR-json");
  return {
    root,
    exeDir: fallbackExeDir,
    exePath: joinPath(fallbackExeDir, "RapidOCR_json.exe"),
    modelsDir: joinPath(fallbackExeDir, "models"),
    installed: false
  };
}

function isDetModelInstalled(layout) {
  return !!(layout.installed && safeExists(joinPath(layout.modelsDir, SHARED_DET_MODEL.file)));
}

function isLangInstalled(layout, langId) {
  if (!layout.installed) return false;
  const spec = getLangSpec(langId);
  return (
    safeExists(joinPath(layout.modelsDir, spec.recFile)) &&
    safeExists(joinPath(layout.modelsDir, spec.keysFile))
  );
}

function getInstalledLangIds(layout) {
  if (!layout || !layout.installed) return [];
  return RAPIDOCR_LANGS.filter((l) => isLangInstalled(layout, l.id)).map((l) => l.id);
}

function resolveRapidOcrLangId(prefs, layout) {
  const fromPref = normalizeRapidLangId(prefs.language);
  if (fromPref && isLangInstalled(layout, fromPref)) return fromPref;
  const defaults = defaultLanguagesForContext();
  for (let i = 0; i < defaults.length; i++) {
    if (isLangInstalled(layout, defaults[i])) return defaults[i];
  }
  const installed = getInstalledLangIds(layout);
  if (installed.length > 0) return installed[0];
  return fromPref || defaults[0] || "zh-Hans";
}

function isRapidOcrReady(prefs) {
  if (isMacOS()) return false;
  const layout = locateRapidOcrLayout();
  if (!layout.installed || !isDetModelInstalled(layout)) return false;
  const preferredLang = normalizeRapidLangId(prefs.language);
  if (preferredLang) return isLangInstalled(layout, preferredLang);
  return getInstalledLangIds(layout).length > 0;
}

function joinParagraphLines(text) {
  const blocks = String(text || "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return blocks
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce((acc, cur) => {
          if (!acc) return cur;
          const prevChar = acc[acc.length - 1];
          const nextChar = cur[0];
          const bothCjk =
            /[\u3000-\u9fff\uff00-\uffef]/.test(prevChar) &&
            /[\u3000-\u9fff\uff00-\uffef]/.test(nextChar);
          return bothCjk ? acc + cur : acc + " " + cur;
        }, "")
    )
    .filter(Boolean)
    .join("\n\n");
}

function reconstructRapidOcrText(items) {
  if (!Array.isArray(items) || items.length === 0) return "";
  const parsed = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || typeof it.text !== "string") continue;
    const text = it.text.trim();
    if (!text) continue;
    const box = Array.isArray(it.box) ? it.box : null;
    if (box && box.length >= 4) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let j = 0; j < box.length; j++) {
        const pt = box[j];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const x = Number(pt[0]);
        const y = Number(pt[1]);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (isFinite(minX) && isFinite(minY)) {
        const height = Math.max(1, maxY - minY);
        const midY = (minY + maxY) * 0.5;
        parsed.push({ text, minX, maxX, minY, maxY, midY, height });
        continue;
      }
    }
    parsed.push({ text, minX: 0, maxX: 0, minY: i * 20, maxY: i * 20 + 16, midY: i * 20 + 8, height: 16 });
  }
  parsed.sort((a, b) => a.midY - b.midY || a.minX - b.minX);
  const lines = [];
  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    let targetLine = null;
    for (let j = lines.length - 1; j >= 0; j--) {
      const line = lines[j];
      const tol = Math.max(line.avgHeight, cur.height) * 0.55;
      if (Math.abs(line.avgMidY - cur.midY) <= tol) {
        targetLine = line;
        break;
      }
      if (cur.midY - line.avgMidY > Math.max(line.avgHeight, cur.height) * 1.6) {
        break;
      }
    }
    if (!targetLine) {
      lines.push({ avgMidY: cur.midY, avgHeight: cur.height, items: [cur] });
    } else {
      const n = targetLine.items.length;
      targetLine.avgMidY = (targetLine.avgMidY * n + cur.midY) / (n + 1);
      targetLine.avgHeight = (targetLine.avgHeight * n + cur.height) / (n + 1);
      targetLine.items.push(cur);
    }
  }
  lines.sort((a, b) => a.avgMidY - b.avgMidY);
  return lines
    .map((line) => {
      line.items.sort((a, b) => a.minX - b.minX);
      let out = "";
      let prev = null;
      for (let i = 0; i < line.items.length; i++) {
        const cur = line.items[i];
        if (!prev) {
          out = cur.text;
        } else {
          const gap = cur.minX - prev.maxX;
          const prevChar = out[out.length - 1] || "";
          const nextChar = cur.text[0] || "";
          const bothCjk =
            /[\u3000-\u9fff\uff00-\uffef]/.test(prevChar) &&
            /[\u3000-\u9fff\uff00-\uffef]/.test(nextChar);
          if (gap > Math.max(prev.height, cur.height) * 1.5) {
            out += "  " + cur.text;
          } else if (bothCjk && gap < cur.height * 0.4) {
            out += cur.text;
          } else {
            out += " " + cur.text;
          }
        }
        prev = cur;
      }
      return out.trim();
    })
    .filter(Boolean)
    .join("\n");
}

function runRapidOcr(imagePath, prefs) {
  const layout = locateRapidOcrLayout();
  if (!layout.installed || !isDetModelInstalled(layout)) {
    throw new Error(tr("RapidOCR 运行时或检测模型未安装", "RapidOCR runtime or det model not installed"));
  }
  const langId = resolveRapidOcrLangId(prefs, layout);
  const spec = getLangSpec(langId);
  if (!isLangInstalled(layout, langId)) {
    throw new Error(
      tr(`RapidOCR 语言模型 ${langId} 未安装`, `RapidOCR language model ${langId} not installed`)
    );
  }
  const tmpName = "tmp_ocr.png";
  const tmpPath = joinPath(layout.exeDir, tmpName);
  mioclip.fs.copyFile(imagePath, tmpPath, { overwrite: true });
  try {
    const clsFile = safeExists(joinPath(layout.modelsDir, BUNDLED_CLS_FILE))
      ? BUNDLED_CLS_FILE
      : "";
    const args = [
      "--models=models",
      `--det=${SHARED_DET_MODEL.file}`,
      `--rec=${spec.recFile}`,
      `--keys=${spec.keysFile}`,
      "--ensureAscii=1",
      "--numThread=4",
      "--doAngle=0",
      "--mostAngle=0",
      "--maxSideLen=1024",
      `--imagePath=${tmpName}`
    ];
    if (clsFile) args.splice(2, 0, `--cls=${clsFile}`);
    const runRes = mioclip.run(layout.exePath, args, {
      cwd: layout.exeDir,
      hideWindow: true
    });
    const stdout = String((runRes && runRes.stdout) || "");
    const stderr = String((runRes && runRes.stderr) || "");
    if (!runRes || runRes.code !== 0) {
      if (/timed out/i.test(stderr)) {
        throw new Error(
          tr(
            "RapidOCR 识别超时（图片过大或文字过密），请框选小一些的区域或切换视觉大模型 / 系统 OCR",
            "RapidOCR timed out on dense/large image; try a smaller region or Visual LLM / System OCR"
          )
        );
      }
      throw new Error(
        tr(
          `RapidOCR 执行失败（code=${runRes ? runRes.code : -1}）：${stderr.slice(0, 160)}`,
          `RapidOCR failed (code=${runRes ? runRes.code : -1}): ${stderr.slice(0, 160)}`
        )
      );
    }
    const jsonLine = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.startsWith("{") && l.endsWith("}"));
    if (!jsonLine) {
      throw new Error(tr("RapidOCR 未返回有效 JSON 结果", "RapidOCR returned no valid JSON output"));
    }
    const payload = JSON.parse(jsonLine);
    if (payload.code === 101) {
      return { text: "", language: langId, lines: 0, engineLabel: `RapidOCR · ${spec.shortLabel}` };
    }
    if (payload.code !== 100) {
      throw new Error(
        tr(
          `RapidOCR 识别错误（code=${payload.code}）：${String(payload.data || "")}`,
          `RapidOCR error (code=${payload.code}): ${String(payload.data || "")}`
        )
      );
    }
    const text = reconstructRapidOcrText(payload.data);
    return {
      text,
      language: langId,
      lines: Array.isArray(payload.data) ? payload.data.length : 0,
      engineLabel: `RapidOCR · ${spec.shortLabel}`
    };
  } finally {
    try {
      mioclip.fs.remove(tmpPath);
    } catch (_) {}
  }
}

async function runVisionLlmOcr(imagePath, prefs) {
  const apiKey = String(mioclip.storage.secret.get(VISION_API_KEY_SECRET) || "").trim();
  if (!apiKey) {
    throw new Error(
      tr(
        "未配置视觉大模型 API Key，请点击右上角设置填写",
        "Vision LLM API key missing; configure it in Settings"
      )
    );
  }
  const b64 = mioclip.fs.readBase64(imagePath);
  const endpoint = `${prefs.visionBaseUrl.replace(/\/+$/, "")}/chat/completions`;
  const resp = await mioclip.fetch(endpoint, {
    method: "POST",
    timeout: 45000,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: prefs.visionModel || "gpt-4o-mini",
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "You are an OCR engine. Extract all visible text from the image accurately, preserving line breaks, code indentation, and table columns when possible. Output ONLY the extracted text with no markdown fences or extra commentary."
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract all text from this screenshot." },
            {
              type: "image_url",
              image_url: { url: `data:image/png;base64,${b64}` }
            }
          ]
        }
      ]
    })
  });
  if (!resp || !resp.ok) {
    const errText = resp && typeof resp.text === "function" ? String(resp.text() || "").slice(0, 180) : "";
    throw new Error(
      tr(
        `视觉大模型请求失败（HTTP ${resp ? resp.status : 0}）${errText ? "：" + errText : ""}`,
        `Vision LLM failed (HTTP ${resp ? resp.status : 0})${errText ? ": " + errText : ""}`
      )
    );
  }
  const data = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
  const content =
    data &&
    data.choices &&
    data.choices[0] &&
    data.choices[0].message &&
    data.choices[0].message.content;
  const text = Array.isArray(content)
    ? content.map((p) => (p && p.text ? p.text : "")).join("").trim()
    : String(content || "").trim();
  return {
    text,
    language: "",
    lines: text ? text.split(/\r?\n/).length : 0,
    engineLabel: `Vision LLM · ${prefs.visionModel || "api"}`
  };
}

async function getBaiduAccessToken(apiKey, secretKey, forceRefresh) {
  const keyTag =
    mioclip.crypto && typeof mioclip.crypto.hash === "function"
      ? mioclip.crypto.hash("sha256", `${apiKey}:${secretKey}`, "hex").slice(0, 16)
      : `${apiKey.slice(0, 6)}:${apiKey.length}`;
  if (!forceRefresh) {
    try {
      const cached = mioclip.storage.get(BAIDU_TOKEN_CACHE_KEY);
      if (
        cached &&
        cached.keyTag === keyTag &&
        typeof cached.token === "string" &&
        cached.token &&
        Number(cached.expiresAt || 0) > Date.now()
      ) {
        return cached.token;
      }
    } catch (_) {}
  }
  const url =
    `https://aip.baidubce.com/oauth/2.0/token?grant_type=client_credentials` +
    `&client_id=${encodeURIComponent(apiKey)}` +
    `&client_secret=${encodeURIComponent(secretKey)}`;
  const resp = await mioclip.fetch(url, { method: "POST", timeout: 15000 });
  if (!resp || !resp.ok) {
    throw new Error(
      tr(
        `获取百度 OCR access_token 失败（HTTP ${resp ? resp.status : 0}）`,
        `Failed to get Baidu OCR token (HTTP ${resp ? resp.status : 0})`
      )
    );
  }
  const data = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
  if (!data || !data.access_token) {
    throw new Error(
      tr(
        `百度 OCR 鉴权失败：${(data && (data.error_description || data.error)) || "unknown"}`,
        `Baidu OCR auth failed: ${(data && (data.error_description || data.error)) || "unknown"}`
      )
    );
  }
  const expiresSec = Math.max(60, Math.min(Number(data.expires_in) || 2592000, 25 * 24 * 3600));
  try {
    mioclip.storage.set(BAIDU_TOKEN_CACHE_KEY, {
      keyTag,
      token: data.access_token,
      expiresAt: Date.now() + expiresSec * 1000
    });
  } catch (_) {}
  return data.access_token;
}

async function runBaiduOcr(imagePath, prefs) {
  const apiKey = String(mioclip.storage.secret.get(BAIDU_API_KEY_SECRET) || "").trim();
  const secretKey = String(mioclip.storage.secret.get(BAIDU_SECRET_KEY_SECRET) || "").trim();
  if (!apiKey || !secretKey) {
    throw new Error(
      tr(
        "未配置百度 OCR API Key / Secret Key，请在设置中填写",
        "Baidu OCR API Key / Secret Key missing; configure them in Settings"
      )
    );
  }
  const mode = prefs.baiduMode === "general_basic" ? "general_basic" : "accurate_basic";
  const b64 = mioclip.fs.readBase64(imagePath);
  const langMap = {
    "": "CHN_ENG",
    "zh-Hans": "CHN_ENG",
    "zh-Hant": "CHN_ENG",
    en: "ENG",
    ja: "JAP",
    ko: "KOR"
  };
  const baiduLang = langMap[prefs.language] || "";
  const body =
    `image=${encodeURIComponent(b64)}` +
    (baiduLang ? `&language_type=${encodeURIComponent(baiduLang)}` : "");

  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getBaiduAccessToken(apiKey, secretKey, attempt > 0);
    const endpoint = `https://aip.baidubce.com/rest/2.0/ocr/v1/${mode}?access_token=${encodeURIComponent(token)}`;
    const resp = await mioclip.fetch(endpoint, {
      method: "POST",
      timeout: 25000,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body
    });
    if (!resp || !resp.ok) {
      throw new Error(
        tr(
          `百度 OCR 请求失败（HTTP ${resp ? resp.status : 0}）`,
          `Baidu OCR failed (HTTP ${resp ? resp.status : 0})`
        )
      );
    }
    const payload = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
    if (payload && (payload.error_code === 110 || payload.error_code === 111) && attempt === 0) {
      try {
        mioclip.storage.remove(BAIDU_TOKEN_CACHE_KEY);
      } catch (_) {}
      continue;
    }
    if (payload && payload.error_code) {
      throw new Error(
        tr(
          `百度 OCR 错误（${payload.error_code}）：${payload.error_msg || ""}`,
          `Baidu OCR error (${payload.error_code}): ${payload.error_msg || ""}`
        )
      );
    }
    const list = Array.isArray(payload.words_result) ? payload.words_result : [];
    const text = list
      .map((item) => (item && typeof item.words === "string" ? item.words : ""))
      .filter(Boolean)
      .join("\n")
      .trim();
    return {
      text,
      language: baiduLang,
      lines: list.length,
      engineLabel:
        mode === "general_basic"
          ? tr("百度 OCR · 标准版", "Baidu OCR · Standard")
          : tr("百度 OCR · 高精度", "Baidu OCR · Accurate")
    };
  }
  throw new Error(tr("百度 OCR 鉴权重试失败", "Baidu OCR token refresh failed"));
}

function signTencentTc3({ secretId, secretKey, service, host, action, version, payloadJson, timestamp }) {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const contentType = "application/json; charset=utf-8";
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`;
  const signedHeaders = "content-type;host;x-tc-action";
  const hashedPayload = mioclip.crypto.hash("sha256", payloadJson, "hex");
  const canonicalRequest = [
    "POST",
    "/",
    "",
    canonicalHeaders,
    signedHeaders,
    hashedPayload
  ].join("\n");
  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign = [
    "TC3-HMAC-SHA256",
    String(timestamp),
    credentialScope,
    mioclip.crypto.hash("sha256", canonicalRequest, "hex")
  ].join("\n");
  const secretDate = mioclip.crypto.hmac("sha256", `TC3${secretKey}`, date, "hex");
  const secretService = mioclip.crypto.hmac("sha256", secretDate, service, {
    encoding: "hex",
    keyEncoding: "hex"
  });
  const secretSigning = mioclip.crypto.hmac("sha256", secretService, "tc3_request", {
    encoding: "hex",
    keyEncoding: "hex"
  });
  const signature = mioclip.crypto.hmac("sha256", secretSigning, stringToSign, {
    encoding: "hex",
    keyEncoding: "hex"
  });
  return (
    `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`
  );
}

async function runTencentOcr(imagePath, prefs) {
  if (!mioclip.crypto || typeof mioclip.crypto.hmac !== "function") {
    throw new Error(
      tr(
        "腾讯云 OCR 需要 MioClip 0.7.0+（mioclip.crypto.hmac keyEncoding 支持）",
        "Tencent Cloud OCR requires MioClip 0.7.0+ (mioclip.crypto.hmac keyEncoding)"
      )
    );
  }
  const secretId = String(mioclip.storage.secret.get(TENCENT_SECRET_ID_SECRET) || "").trim();
  const secretKey = String(mioclip.storage.secret.get(TENCENT_SECRET_KEY_SECRET) || "").trim();
  if (!secretId || !secretKey) {
    throw new Error(
      tr(
        "未配置腾讯云 OCR SecretId / SecretKey，请在设置中填写",
        "Tencent Cloud SecretId / SecretKey missing; configure them in Settings"
      )
    );
  }
  const action =
    prefs.tencentAction === "GeneralBasicOCR" ? "GeneralBasicOCR" : "GeneralAccurateOCR";
  const region = prefs.tencentRegion || "ap-beijing";
  const host = "ocr.tencentcloudapi.com";
  const version = "2018-11-19";
  const timestamp = Math.floor(Date.now() / 1000);
  const b64 = mioclip.fs.readBase64(imagePath);
  const langMap = {
    "zh-Hans": "zh",
    ja: "jap",
    ko: "kor"
  };
  const bodyObj = { ImageBase64: b64 };
  if (langMap[prefs.language]) {
    bodyObj.LanguageType = langMap[prefs.language];
  } else {
    bodyObj.LanguageType = "auto";
  }
  const payloadJson = JSON.stringify(bodyObj);
  const authorization = signTencentTc3({
    secretId,
    secretKey,
    service: "ocr",
    host,
    action,
    version,
    payloadJson,
    timestamp
  });

  const resp = await mioclip.fetch(`https://${host}/`, {
    method: "POST",
    timeout: 25000,
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json; charset=utf-8",
      Host: host,
      "X-TC-Action": action,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Version": version,
      "X-TC-Region": region
    },
    body: payloadJson
  });
  if (!resp || !resp.ok) {
    throw new Error(
      tr(
        `腾讯云 OCR 请求失败（HTTP ${resp ? resp.status : 0}）`,
        `Tencent Cloud OCR failed (HTTP ${resp ? resp.status : 0})`
      )
    );
  }
  const payload = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
  const inner = payload && payload.Response ? payload.Response : payload;
  if (inner && inner.Error) {
    throw new Error(
      tr(
        `腾讯云 OCR 错误（${inner.Error.Code}）：${inner.Error.Message || ""}`,
        `Tencent Cloud OCR error (${inner.Error.Code}): ${inner.Error.Message || ""}`
      )
    );
  }
  const detections = Array.isArray(inner && inner.TextDetections) ? inner.TextDetections : [];
  let text = "";
  const hasBoxes = detections.some((d) => d && Array.isArray(d.Polygon) && d.Polygon.length >= 4);
  if (hasBoxes) {
    const mapped = detections
      .filter((d) => d && typeof d.DetectedText === "string")
      .map((d) => ({
        text: d.DetectedText,
        box: Array.isArray(d.Polygon) ? d.Polygon.map((p) => [p.X, p.Y]) : null
      }));
    text = reconstructRapidOcrText(mapped);
  } else {
    text = detections
      .map((d) => (d && typeof d.DetectedText === "string" ? d.DetectedText : ""))
      .filter(Boolean)
      .join("\n")
      .trim();
  }
  return {
    text,
    language: bodyObj.LanguageType,
    lines: detections.length,
    engineLabel:
      action === "GeneralBasicOCR"
        ? tr("腾讯云 OCR · 标准版", "Tencent OCR · Standard")
        : tr("腾讯云 OCR · 高精度", "Tencent OCR · Accurate")
  };
}

async function runLocalHttpOcr(imagePath, prefs) {
  const b64 = mioclip.fs.readBase64(imagePath);
  const endpoint = prefs.localHttpUrl || "http://127.0.0.1:1224/api/ocr";
  const resp = await mioclip.fetch(endpoint, {
    method: "POST",
    timeout: 20000,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      base64: b64,
      options: { "data.format": "text" }
    })
  });
  if (!resp || !resp.ok) {
    throw new Error(
      tr(
        `本地 HTTP OCR 连接失败（${endpoint}，HTTP ${resp ? resp.status : 0}）`,
        `Local HTTP OCR failed (${endpoint}, HTTP ${resp ? resp.status : 0})`
      )
    );
  }
  const payload = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
  if (payload && payload.code === 101) {
    return { text: "", language: "", lines: 0, engineLabel: "Local HTTP OCR" };
  }
  if (payload && typeof payload.code === "number" && payload.code !== 100) {
    throw new Error(
      tr(
        `本地 HTTP OCR 错误（code=${payload.code}）：${String(payload.data || "")}`,
        `Local HTTP OCR error (code=${payload.code}): ${String(payload.data || "")}`
      )
    );
  }
  let text = "";
  if (typeof payload.data === "string") {
    text = payload.data.trim();
  } else if (Array.isArray(payload.data)) {
    text = reconstructRapidOcrText(payload.data);
  } else if (typeof payload.text === "string") {
    text = payload.text.trim();
  }
  return {
    text,
    language: "",
    lines: text ? text.split(/\r?\n/).length : 0,
    engineLabel: "Local HTTP OCR"
  };
}

async function runSystemOcr(imagePath, prefs) {
  if (!hasOcrApis()) {
    throw new Error(
      tr(
        "需要 MioClip 0.7.0+ 才能使用系统 OCR",
        "Requires MioClip 0.7.0+ for system OCR"
      )
    );
  }
  const langMap = {
    "zh-Hans": "zh-Hans",
    "zh-Hant": "zh-Hant",
    en: "en-US",
    ja: "ja",
    ko: "ko",
    latin: "de"
  };
  const mappedLang = langMap[prefs.language] || prefs.language || "";
  const opts = mappedLang ? { language: mappedLang } : {};
  const res = await mioclip.ocr.recognize(imagePath, opts);
  const text = res && typeof res.text === "string" ? res.text.trim() : "";
  return {
    text,
    language: (res && res.language) || "",
    lines: res && Array.isArray(res.lines) ? res.lines.length : 0,
    engineLabel: isMacOS() ? "Apple Vision" : tr("Windows 系统 OCR", "Windows OCR")
  };
}

function listAvailableTargetExtensions() {
  if (!hasExtensionsApi()) return [];
  try {
    const typed = mioclip.extensions.list({ provides: "translate.text" });
    if (!Array.isArray(typed)) return [];
    return typed.filter(
      (e) =>
        e &&
        e.id &&
        e.id !== SELF_ID &&
        Array.isArray(e.provides) &&
        e.provides.some((p) => String(p).toLowerCase() === "translate.text")
    );
  } catch (_) {
    return [];
  }
}

function resolveTranslateTarget(prefs) {
  const list = listAvailableTargetExtensions();
  if (prefs.translateExtId && list.some((e) => e.id === prefs.translateExtId)) {
    return prefs.translateExtId;
  }
  return list.length > 0 ? list[0].id : "";
}

function sendTextToTranslate(text, prefs) {
  const clean = String(text || "").trim();
  if (!clean) return false;
  if (!hasExtensionsApi()) {
    mioclip.toast(
      tr(
        "当前主程序暂不支持调用翻译扩展，请升级至 0.7.0+",
        "Requires MioClip 0.7.0+ to invoke translate extension"
      ),
      "error"
    );
    return false;
  }
  const targetId = resolveTranslateTarget(prefs);
  if (!targetId) {
    mioclip.toast(
      tr(
        "未安装支持翻译能力的扩展（translate.text），请先安装翻译扩展",
        "No translate extension (translate.text) installed"
      ),
      "error"
    );
    return false;
  }
  let res = null;
  try {
    res = mioclip.extensions.invoke(targetId, {
      service: "translate.text",
      payload: { text: clean }
    });
  } catch (_) {}
  if (res && res.ok) return true;
  const reason = res && res.reason ? String(res.reason) : "";
  if (reason === "not_installed") {
    mioclip.toast(
      tr(
        "配置的翻译扩展未安装，请重新安装或在设置中更换",
        "Configured translate extension is not installed"
      ),
      "error"
    );
  } else if (reason === "disabled") {
    mioclip.toast(
      tr(
        "翻译扩展已禁用，请先在扩展列表中启用",
        "Translate extension is disabled; please enable it first"
      ),
      "error"
    );
  } else if (reason === "service_not_found") {
    mioclip.toast(
      tr(
        "该翻译扩展不支持 translate.text 服务，请更新扩展",
        "Extension does not support translate.text service"
      ),
      "error"
    );
  } else {
    mioclip.toast(
      tr("调用翻译扩展失败，请检查扩展状态", "Failed to invoke translate extension"),
      "error"
    );
  }
  return false;
}

function buildEngineOptions(compact) {
  const opts = [];
  if (!isMacOS()) {
    opts.push({
      value: "rapidocr",
      label: compact
        ? "RapidOCR"
        : tr("RapidOCR 离线引擎（推荐 · PP-OCRv4）", "RapidOCR Offline (Recommended · PP-OCRv4)")
    });
  }
  opts.push({
    value: "system",
    label: compact
      ? isMacOS()
        ? "Apple Vision"
        : tr("系统 OCR", "Windows OCR")
      : isMacOS()
        ? tr("系统原生 Apple Vision（推荐）", "Apple Vision (Recommended)")
        : tr("系统内置 Windows OCR（免下载）", "Windows OCR (No download)")
  });
  opts.push({
    value: "vision_llm",
    label: compact
      ? tr("视觉大模型", "Vision LLM")
      : tr("视觉大模型 API（OpenAI 兼容）", "Visual LLM API (OpenAI-compatible)")
  });
  opts.push({
    value: "baidu_ocr",
    label: compact
      ? tr("百度 OCR", "Baidu OCR")
      : tr("百度智能云 OCR（标准 / 高精度）", "Baidu Cloud OCR (Standard / Accurate)")
  });
  opts.push({
    value: "tencent_ocr",
    label: compact
      ? tr("腾讯云 OCR", "Tencent OCR")
      : tr("腾讯云 OCR（标准 / 高精度）", "Tencent Cloud OCR (Standard / Accurate)")
  });
  opts.push({
    value: "local_http",
    label: compact
      ? tr("本地 HTTP", "Local HTTP")
      : tr("本地 HTTP OCR（如 Umi-OCR）", "Local HTTP OCR (e.g. Umi-OCR)")
  });
  return opts;
}

async function recognizeImage(imagePath, prefs) {
  let out;
  if (prefs.engine === "rapidocr" && !isMacOS()) {
    out = runRapidOcr(imagePath, prefs);
  } else if (prefs.engine === "vision_llm") {
    out = await runVisionLlmOcr(imagePath, prefs);
  } else if (prefs.engine === "baidu_ocr") {
    out = await runBaiduOcr(imagePath, prefs);
  } else if (prefs.engine === "tencent_ocr") {
    out = await runTencentOcr(imagePath, prefs);
  } else if (prefs.engine === "local_http") {
    out = await runLocalHttpOcr(imagePath, prefs);
  } else {
    out = await runSystemOcr(imagePath, prefs);
  }
  let text = out && typeof out.text === "string" ? out.text.trim() : "";
  if (text && prefs.stripLineBreaks) {
    text = joinParagraphLines(text);
  }
  return {
    text,
    language: (out && out.language) || "",
    engineId: prefs.engine,
    engineLabel: (out && out.engineLabel) || prefs.engine,
    lines: (out && out.lines) || 0
  };
}

async function captureAndRecognize(prefs) {
  if (!hasCaptureApi()) {
    mioclip.toast(
      tr(
        "需要 MioClip 0.7.0+（当前宿主暂不支持截图与离线 OCR）",
        "Requires MioClip 0.7.0+ for screenshot & OCR"
      ),
      "error"
    );
    return { unsupported: true };
  }
  if (prefs.engine === "rapidocr" && !isMacOS() && !isRapidOcrReady(prefs)) {
    return { needsSetup: true };
  }
  let cap;
  try {
    cap = await mioclip.screen.captureRegion();
  } catch (err) {
    mioclip.toast(
      tr(
        `截图失败：${err && err.message ? err.message : err}`,
        `Capture failed: ${err && err.message ? err.message : err}`
      ),
      "error"
    );
    return { error: true };
  }
  if (!cap || !cap.path) {
    return { cancelled: true };
  }
  try {
    const out = await recognizeImage(cap.path, prefs);
    return {
      cap,
      text: out.text,
      language: out.language,
      engineId: out.engineId,
      engineLabel: out.engineLabel,
      lines: out.lines
    };
  } catch (err) {
    mioclip.toast(
      tr(
        `OCR 识别失败：${err && err.message ? err.message : err}`,
        `OCR failed: ${err && err.message ? err.message : err}`
      ),
      "error"
    );
    return { error: true };
  }
}

function formatMB(bytes) {
  return (Number(bytes || 0) / (1024 * 1024)).toFixed(1) + " MB";
}

function buildSetupDoc(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const prefs = loadPrefs();
  const layout = locateRapidOcrLayout();
  const detOk = isDetModelInstalled(layout);
  const installedIds = getInstalledLangIds(layout);
  const defaultIds = defaultLanguagesForContext();
  const preselected = new Set(installedIds.length > 0 ? installedIds : defaultIds);
  if (o.pendingCommand && !isRapidOcrReady(prefs)) {
    const needed = normalizeRapidLangId(prefs.language) || defaultIds[0] || "zh-Hans";
    preselected.add(needed);
  }
  const hasFiles = layout.installed || installedIds.length > 0;
  const runtimeReady = layout.installed && detOk;
  const ready = runtimeReady && installedIds.length > 0;

  const statusText = isMacOS()
    ? tr(
        "macOS 13+ 默认使用系统原生 Apple Vision，无需下载离线模型。",
        "macOS 13+ uses native Apple Vision by default — no model download needed."
      )
    : ready
      ? tr(
          `RapidOCR 已就绪 · 已安装语言：${installedIds.join(", ")}`,
          `RapidOCR ready · Installed languages: ${installedIds.join(", ")}`
        )
      : tr(
          "首次使用需下载 RapidOCR 离线运行时（~17.6 MB）与所选语言模型（PP-OCRv4，暗色终端/表格准确率远高于系统 OCR）。GitHub 资源自动遵循设置→关于中的镜像优先级并保底回源。",
          "First-time setup downloads the RapidOCR runtime (~17.6 MB) and selected PP-OCRv4 language packs. GitHub assets follow Settings → About mirror priority with fallback."
        );

  const blocks = [
    {
      type: "text",
      size: "xs",
      tone: ready ? "success" : "muted",
      text: statusText
    }
  ];

  if (!isMacOS()) {
    blocks.push({ type: "divider" });
    blocks.push({
      type: "text",
      size: "xs",
      tone: "muted",
      text: tr(
        "选择要下载的识别语言（已根据当前系统语言预选）：",
        "Select OCR language packs to download (pre-selected for your locale):"
      )
    });
    for (let i = 0; i < RAPIDOCR_LANGS.length; i++) {
      const lang = RAPIDOCR_LANGS[i];
      const installed = isLangInstalled(layout, lang.id);
      const labelBase = isEn() ? lang.labelEn : lang.labelZh;
      const suffix = installed
        ? tr(" · 已安装", " · Installed")
        : ` · ~${lang.sizeMB.toFixed(1)} MB`;
      blocks.push({
        type: "toggle",
        id: `lang_${lang.id}`,
        label: labelBase + suffix,
        checked: preselected.has(lang.id)
      });
    }
    blocks.push({ type: "divider" });
    blocks.push({
      type: "progress",
      id: "dlProgress",
      value: ready ? 1 : 0,
      label: ready ? tr("模型就绪", "Ready") : tr("等待下载", "Waiting"),
      tone: ready ? "success" : "accent"
    });
    blocks.push({
      type: "text",
      id: "dlStatus",
      size: "xs",
      tone: "muted",
      text: runtimeReady
        ? tr(
            "运行时与通用检测模型已就绪，可随时增删语言包。",
            "Runtime and detection model installed. You can add or remove packs anytime."
          )
        : tr(
            `点击下方按钮将多线程下载并解压至扩展数据目录（运行时 ~${RAPIDOCR_RUNTIME_SIZE_MB} MB + 通用检测 ~${SHARED_DET_MODEL.sizeMB} MB）。`,
            `Download uses multi-threaded Range transfer into extension dataDir (runtime ~${RAPIDOCR_RUNTIME_SIZE_MB} MB + det ~${SHARED_DET_MODEL.sizeMB} MB).`
          )
    });
  }

  const footerChildren = [];
  if (o.fromSettings) {
    footerChildren.push({
      type: "button",
      id: "btnBackSettings",
      icon: "arrow-left",
      label: tr("返回设置", "Back"),
      variant: "ghost",
      on: { press: { action: "backToSettings" } }
    });
  } else if (!isMacOS()) {
    footerChildren.push({
      type: "button",
      id: "btnUseSystem",
      label: tr("改用系统 OCR", "Use System OCR"),
      variant: "secondary",
      on: { press: { action: "useSystemOcr" } }
    });
  }

  if (!isMacOS() && hasFiles) {
    footerChildren.push({
      type: "button",
      id: "btnRemoveModels",
      icon: "trash",
      label: tr("删除模型", "Remove"),
      variant: "ghost",
      on: { press: { action: "removeModels" } }
    });
  }

  footerChildren.push({ type: "spacer" });

  if (ready && !o.fromSettings) {
    footerChildren.push({
      type: "button",
      id: "btnStartOcr",
      icon: OCR_ICON_SVG,
      label:
        o.pendingCommand === "translate"
          ? tr("立即截图翻译", "Capture & Translate")
          : tr("立即截图识别", "Capture OCR"),
      variant: "secondary",
      on: { press: { action: "startPendingCommand" } }
    });
  }

  if (!isMacOS()) {
    footerChildren.push({
      type: "button",
      id: "btnDownload",
      icon: "download",
      label: runtimeReady
        ? tr("下载所选语言", "Download Selected")
        : tr("下载并启用 RapidOCR", "Download & Enable"),
      variant: "primary",
      on: { press: { action: "downloadModels" } }
    });
  } else {
    footerChildren.push({
      type: "button",
      id: "btnStartOcr",
      icon: OCR_ICON_SVG,
      label: tr("立即截图识别", "Capture OCR"),
      variant: "primary",
      on: { press: { action: "startPendingCommand" } }
    });
  }

  return {
    title: tr("截图 OCR · 离线引擎与模型", "Screen OCR · Engine & Models"),
    icon: "download",
    width: 540,
    maxHeight: 540,
    window: {
      movable: true,
      closeOnBlur: false,
      alwaysOnTop: true,
      showCopy: false,
      showPin: true,
      showSettings: true,
      rememberPosition: "screen-ocr-setup"
    },
    state: {
      view: "setup",
      pendingCommand: o.pendingCommand || "ocr",
      fromSettings: !!o.fromSettings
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

function buildOcrDoc(result) {
  const cap = result.cap || {};
  const text = String(result.text || "");
  const prefs = loadPrefs();
  const compactEngines = buildEngineOptions(true);
  const rawEngineId = result.engineId || prefs.engine;
  const currentEngineId = compactEngines.some((o) => o.value === rawEngineId)
    ? rawEngineId
    : compactEngines[0].value;
  const metaParts = [];
  if (result.engineLabel) metaParts.push(result.engineLabel);
  if (cap.width && cap.height) metaParts.push(`${cap.width} × ${cap.height}`);
  if (result.language && (!result.engineLabel || !result.engineLabel.includes(result.language))) {
    metaParts.push(result.language);
  }
  metaParts.push(isEn() ? `${text.length} chars` : `${text.length} 字符`);
  const metaText = metaParts.join(" · ");

  const headerChildren = [];
  if (cap.path) {
    headerChildren.push({
      type: "row",
      gap: "sm",
      align: "center",
      children: [
        {
          type: "image",
          id: "ocrThumb",
          src: cap.path,
          width: 180,
          height: 84,
          fit: "contain",
          style: { radius: 6, bg: { light: "#0000000A", dark: "#FFFFFF12" } }
        },
        {
          type: "col",
          gap: "xs",
          style: { flex: 1 },
          children: [
            { type: "text", id: "ocrMeta", tone: "muted", size: "xs", text: metaText },
            {
              type: "row",
              gap: "xs",
              wrap: true,
              align: "center",
              children: [
                {
                  type: "select",
                  id: "resEngine",
                  value: currentEngineId,
                  options: compactEngines,
                  style: { width: 132 },
                  on: { change: { action: "switchResultEngine" } }
                },
                {
                  type: "button",
                  id: "btnRecapture",
                  icon: OCR_ICON_SVG,
                  label: tr("重新截图", "Recapture"),
                  variant: "secondary",
                  on: { press: { action: "recapture" } }
                },
                {
                  type: "button",
                  id: "btnJoinLines",
                  icon: JOIN_LINES_ICON_SVG,
                  label: tr("合并换行", "Join Lines"),
                  variant: "ghost",
                  on: { press: { action: "joinLines" } }
                }
              ]
            }
          ]
        }
      ]
    });
  }

  return {
    title: tr("截图 OCR 识别", "Screen OCR"),
    icon: OCR_ICON_SVG,
    width: 580,
    maxHeight: 460,
    window: {
      movable: true,
      closeOnBlur: true,
      alwaysOnTop: false,
      resizable: true,
      minWidth: 460,
      minHeight: 320,
      showCopy: false,
      showPin: true,
      showSettings: true,
      rememberPosition: "screen-ocr"
    },
    state: {
      view: "result",
      ocrText: text,
      imagePath: cap.path || "",
      width: cap.width || 0,
      height: cap.height || 0,
      language: result.language || "",
      engineId: currentEngineId,
      engineLabel: result.engineLabel || "",
      metaText
    },
    header: headerChildren.length > 0 ? { type: "col", gap: "xs", children: headerChildren } : undefined,
    blocks: [
      {
        type: "input",
        id: "ocrText",
        value: text.slice(0, 4000),
        multiline: true,
        rows: 10,
        maxLength: 4000,
        style: { flex: 1 },
        placeholder: tr("未识别到文字", "No text recognized")
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "button",
          id: "btnTranslate",
          icon: "languages",
          label: tr("翻译", "Translate"),
          variant: "primary",
          on: { press: { action: "translateText" } }
        },
        {
          type: "button",
          id: "btnActions",
          icon: "zap",
          label: tr("动作条", "Actions"),
          variant: "secondary",
          on: { press: { action: "openActions" } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnCopy",
          icon: "copy",
          label: tr("复制", "Copy"),
          variant: "secondary",
          on: { press: { action: "copyText" } }
        },
        {
          type: "button",
          id: "btnPaste",
          icon: "clipboard",
          label: tr("粘贴", "Paste"),
          variant: "secondary",
          on: { press: { action: "pasteText" } }
        }
      ]
    }
  };
}

function buildSettingsDoc() {
  const prefs = loadPrefs();
  const layout = locateRapidOcrLayout();
  const installedIds = getInstalledLangIds(layout);
  const extList = listAvailableTargetExtensions();
  const extOptions = [];
  for (let i = 0; i < extList.length; i++) {
    extOptions.push({
      value: extList[i].id,
      label: extList[i].name || extList[i].id,
      keywords: [extList[i].id]
    });
  }
  const safeTarget = extOptions.some((o) => o.value === prefs.translateExtId)
    ? prefs.translateExtId
    : "";

  const engineOptions = buildEngineOptions(false);

  const blocks = [
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("OCR 识别引擎", "OCR Engine") },
        {
          type: "select",
          id: "optEngine",
          value: engineOptions.some((o) => o.value === prefs.engine)
            ? prefs.engine
            : engineOptions[0].value,
          options: engineOptions,
          on: { change: { action: "saveSettings" } }
        }
      ]
    }
  ];

  if (!isMacOS()) {
    const rapidStatus =
      layout.installed && isDetModelInstalled(layout) && installedIds.length > 0
        ? tr(
            `RapidOCR 已就绪 · 语言包：${installedIds.join(", ")}`,
            `RapidOCR ready · Packs: ${installedIds.join(", ")}`
          )
        : tr(
            "RapidOCR 尚未下载完整，点击右侧按钮下载运行时与语言包。",
            "RapidOCR is not fully installed yet. Click to download."
          );
    blocks.push({
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        { type: "text", size: "xs", tone: "muted", text: rapidStatus, style: { flex: 1 } },
        {
          type: "button",
          id: "btnOpenSetup",
          icon: "download",
          label: tr("下载 / 管理离线语言包", "Manage Models"),
          variant: "secondary",
          on: { press: { action: "openSetup" } }
        }
      ]
    });
  }

  blocks.push({
    type: "col",
    gap: "xs",
    children: [
      { type: "text", size: "xs", tone: "muted", text: tr("识别语言", "OCR Language") },
      {
        type: "select",
        id: "optLang",
        value: prefs.language,
        options: [
          { value: "", label: tr("自动（跟随界面语言）", "Auto (Follow UI Language)") },
          { value: "zh-Hans", label: tr("简体中文（中英数）", "Chinese (Simplified)") },
          { value: "zh-Hant", label: tr("繁体中文", "Chinese (Traditional)") },
          { value: "en", label: "English" },
          { value: "ja", label: "日本語" },
          { value: "ko", label: "한국어" },
          { value: "latin", label: tr("拉丁语系（德 / 法 / 西等）", "Latin (DE / FR / ES etc.)") }
        ],
        on: { change: { action: "saveSettings" } }
      }
    ]
  });

  if (prefs.engine === "vision_llm") {
    const keySaved = hasVisionApiKey();
    blocks.push({ type: "divider" });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("视觉大模型 Base URL", "Vision LLM Base URL") },
        {
          type: "input",
          id: "optVisionBaseUrl",
          value: prefs.visionBaseUrl,
          placeholder: "https://api.openai.com/v1",
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("模型名称", "Model") },
        {
          type: "input",
          id: "optVisionModel",
          value: prefs.visionModel,
          placeholder: "gpt-4o-mini",
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: "muted",
          text: keySaved
            ? tr("API Key（已安全保存，留空保持不变）", "API Key (saved securely; leave blank to keep)")
            : tr("API Key（加密保存于系统密钥环）", "API Key (stored in system keyring)")
        },
        {
          type: "input",
          id: "optVisionApiKey",
          value: "",
          inputType: "password",
          placeholder: keySaved ? "••••••••" : "sk-...",
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
  }

  if (prefs.engine === "baidu_ocr") {
    const apiKeySaved = hasSecret(BAIDU_API_KEY_SECRET);
    const secretSaved = hasSecret(BAIDU_SECRET_KEY_SECRET);
    blocks.push({ type: "divider" });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("百度 OCR 接口版本", "Baidu OCR Tier") },
        {
          type: "select",
          id: "optBaiduMode",
          value: prefs.baiduMode,
          options: [
            { value: "accurate_basic", label: tr("通用文字识别（高精度版）", "Accurate Basic") },
            { value: "general_basic", label: tr("通用文字识别（标准版）", "General Basic") }
          ],
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: "muted",
          text: apiKeySaved
            ? tr("API Key（已安全保存，留空保持不变）", "API Key (saved securely; leave blank to keep)")
            : tr("API Key（加密保存于系统密钥环）", "API Key (stored in system keyring)")
        },
        {
          type: "input",
          id: "optBaiduApiKey",
          value: "",
          inputType: "password",
          placeholder: apiKeySaved ? "••••••••" : tr("百度智能云应用 API Key", "Baidu API Key"),
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: "muted",
          text: secretSaved
            ? tr("Secret Key（已安全保存，留空保持不变）", "Secret Key (saved securely; leave blank to keep)")
            : tr("Secret Key（加密保存于系统密钥环）", "Secret Key (stored in system keyring)")
        },
        {
          type: "input",
          id: "optBaiduSecretKey",
          value: "",
          inputType: "password",
          placeholder: secretSaved ? "••••••••" : tr("百度智能云应用 Secret Key", "Baidu Secret Key"),
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
  }

  if (prefs.engine === "tencent_ocr") {
    const idSaved = hasSecret(TENCENT_SECRET_ID_SECRET);
    const keySaved = hasSecret(TENCENT_SECRET_KEY_SECRET);
    blocks.push({ type: "divider" });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("腾讯云 OCR 接口版本", "Tencent OCR Tier") },
        {
          type: "select",
          id: "optTencentAction",
          value: prefs.tencentAction,
          options: [
            { value: "GeneralAccurateOCR", label: tr("通用印刷体识别（高精度版）", "General Accurate OCR") },
            { value: "GeneralBasicOCR", label: tr("通用印刷体识别（标准版）", "General Basic OCR") }
          ],
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("地域 (Region)", "Region") },
        {
          type: "select",
          id: "optTencentRegion",
          value: prefs.tencentRegion,
          options: [
            { value: "ap-beijing", label: "ap-beijing (北京)" },
            { value: "ap-shanghai", label: "ap-shanghai (上海)" },
            { value: "ap-guangzhou", label: "ap-guangzhou (广州)" },
            { value: "ap-hongkong", label: "ap-hongkong (香港)" },
            { value: "ap-singapore", label: "ap-singapore (新加坡)" }
          ],
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: "muted",
          text: idSaved
            ? tr("SecretId（已安全保存，留空保持不变）", "SecretId (saved securely; leave blank to keep)")
            : tr("SecretId（加密保存于系统密钥环）", "SecretId (stored in system keyring)")
        },
        {
          type: "input",
          id: "optTencentSecretId",
          value: "",
          inputType: "password",
          placeholder: idSaved ? "••••••••" : "AKID...",
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: "muted",
          text: keySaved
            ? tr("SecretKey（已安全保存，留空保持不变）", "SecretKey (saved securely; leave blank to keep)")
            : tr("SecretKey（加密保存于系统密钥环）", "SecretKey (stored in system keyring)")
        },
        {
          type: "input",
          id: "optTencentSecretKey",
          value: "",
          inputType: "password",
          placeholder: keySaved ? "••••••••" : tr("腾讯云 API SecretKey", "Tencent SecretKey"),
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
  }

  if (prefs.engine === "local_http") {
    blocks.push({ type: "divider" });
    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("本地 HTTP OCR 接口地址", "Local HTTP OCR Endpoint") },
        {
          type: "input",
          id: "optLocalHttpUrl",
          value: prefs.localHttpUrl,
          placeholder: "http://127.0.0.1:1224/api/ocr",
          on: { change: { action: "saveSettings" } }
        }
      ]
    });
  }

  blocks.push({ type: "divider" });
  blocks.push({
    type: "col",
    gap: "xs",
    children: [
      { type: "text", size: "xs", tone: "muted", text: tr("截图翻译目标扩展（仅显示支持 translate.text 的扩展）", "Target Translation Extension (translate.text providers only)") },
      {
        type: "select",
        id: "optTranslateExt",
        value: safeTarget,
        searchable: true,
        clearable: true,
        placeholder:
          extOptions.length > 0
            ? tr(`自动（当前：${extOptions[0].label}）`, `Auto (Current: ${extOptions[0].label})`)
            : tr("自动（默认翻译扩展）", "Auto (Default Translate)"),
        emptyText: tr("未安装支持翻译能力的扩展（translate.text）", "No translate extension (translate.text) installed"),
        options: extOptions,
        on: { change: { action: "saveSettings" } }
      }
    ]
  });
  blocks.push({
    type: "toggle",
    id: "optAutoCopy",
    label: tr("识别文字后自动复制到剪贴板", "Auto-copy recognized text"),
    checked: prefs.autoCopy,
    on: { change: { action: "saveSettings" } }
  });
  blocks.push({
    type: "toggle",
    id: "optStripLines",
    label: tr("自动合并段落内的多余换行", "Auto-join extra line breaks"),
    checked: prefs.stripLineBreaks,
    on: { change: { action: "saveSettings" } }
  });

  return {
    title: tr("截图 OCR 设置", "Screen OCR Settings"),
    icon: OCR_ICON_SVG,
    width: 500,
    maxHeight: 540,
    state: { view: "settings" },
    blocks
  };
}

function readCurrentText(ev) {
  const values = ev && ev.values && typeof ev.values === "object" ? ev.values : {};
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  return String(values.ocrText != null ? values.ocrText : state.ocrText || "");
}

function patchDownloadProgress(value, label, statusText, disableDownload) {
  const ops = [
    { op: "patchNode", id: "dlProgress", patch: { value: Math.max(0, Math.min(1, value)), label } },
    { op: "patchNode", id: "dlStatus", patch: { text: statusText } }
  ];
  if (typeof disableDownload === "boolean") {
    ops.push({ op: "patchNode", id: "btnDownload", patch: { disabled: disableDownload } });
  }
  try {
    mioclip.patchUI(ops, { mode: "atomic" });
  } catch (_) {}
}

async function handleDownloadModels(ev) {
  if (!hasDownloadAndArchiveApis()) {
    mioclip.toast(
      tr("需要 MioClip 0.7.0+ 才支持下载与解压离线模型", "Requires MioClip 0.7.0+ for model download"),
      "error"
    );
    return;
  }
  const values = ev && ev.values && typeof ev.values === "object" ? ev.values : {};
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  const selectedLangs = RAPIDOCR_LANGS.filter((l) => !!values[`lang_${l.id}`]).map((l) => l.id);
  if (selectedLangs.length === 0) {
    mioclip.toast(tr("请至少勾选一种识别语言", "Select at least one language pack"), "error");
    return;
  }

  let layout = locateRapidOcrLayout();
  const root = getRapidOcrRoot();
  const cacheDir = getRapidOcrCacheDir();
  const tasks = [];

  if (!layout.installed) {
    tasks.push({
      kind: "runtime",
      label: tr("RapidOCR 运行时", "RapidOCR Runtime"),
      url: RAPIDOCR_RUNTIME_URL,
      dest: joinPath(cacheDir, "RapidOCR-json.v0.1.0.zip"),
      useMirror: true
    });
  }
  if (!isDetModelInstalled(layout)) {
    tasks.push({
      kind: "det",
      label: tr("通用检测模型 (PP-OCRv4)", "Detection Model (PP-OCRv4)"),
      url: SHARED_DET_MODEL.url,
      fileName: SHARED_DET_MODEL.file,
      useMirror: false
    });
  }
  for (let i = 0; i < selectedLangs.length; i++) {
    const spec = getLangSpec(selectedLangs[i]);
    if (!isLangInstalled(layout, spec.id)) {
      tasks.push({
        kind: "lang_file",
        label: `${spec.shortLabel} (${spec.recFile})`,
        url: spec.recUrl,
        fileName: spec.recFile,
        useMirror: false
      });
      tasks.push({
        kind: "lang_file",
        label: `${spec.shortLabel} (${spec.keysFile})`,
        url: spec.keysUrl,
        fileName: spec.keysFile,
        useMirror: false
      });
    }
  }

  if (tasks.length === 0) {
    const prefs = loadPrefs();
    prefs.engine = "rapidocr";
    savePrefs(prefs);
    mioclip.toast(tr("所选模型均已安装", "All selected models are already installed"));
    mioclip.showUI(
      buildSetupDoc({
        pendingCommand: state.pendingCommand || "ocr",
        fromSettings: !!state.fromSettings
      })
    );
    return;
  }

  patchDownloadProgress(
    0.02,
    tr("准备下载…", "Preparing…"),
    tr(`共 ${tasks.length} 项任务，开始多线程下载…`, `Starting ${tasks.length} download task(s)…`),
    true
  );

  try {
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      const baseFrac = i / tasks.length;
      const stepSpan = 1 / tasks.length;
      const destPath =
        task.kind === "runtime" ? task.dest : joinPath(layout.modelsDir, task.fileName);

      const dlRes = await mioclip.download(task.url, destPath, {
        useMirror: task.useMirror,
        threads: 4,
        timeout: 60000,
        overwrite: true,
        onProgress(p) {
          const inner = p && typeof p.percent === "number" ? p.percent / 100 : 0;
          const totalFrac = baseFrac + inner * stepSpan;
          const detail =
            p && p.total
              ? `${formatMB(p.loaded)} / ${formatMB(p.total)} (${Math.round((p.percent || 0))}%)`
              : p && p.loaded
                ? formatMB(p.loaded)
                : "";
          patchDownloadProgress(
            totalFrac,
            `${i + 1}/${tasks.length} · ${Math.round(totalFrac * 100)}%`,
            tr(`正在下载 ${task.label} ${detail}`, `Downloading ${task.label} ${detail}`),
            true
          );
        }
      });
      if (!dlRes || !dlRes.ok) {
        throw new Error(
          `${task.label}: ${(dlRes && dlRes.error) || `HTTP ${dlRes ? dlRes.status : 0}`}`
        );
      }

      if (task.kind === "runtime") {
        patchDownloadProgress(
          baseFrac + stepSpan * 0.95,
          tr("正在解压运行时…", "Extracting runtime…"),
          tr("正在解压 RapidOCR-json.v0.1.0.zip…", "Extracting RapidOCR-json.v0.1.0.zip…"),
          true
        );
        mioclip.archive.unzip(destPath, root, { overwrite: true });
        try {
          mioclip.fs.remove(destPath);
        } catch (_) {}
        layout = locateRapidOcrLayout();
        if (!layout.installed) {
          throw new Error(tr("解压后未找到 RapidOCR_json.exe", "RapidOCR_json.exe not found after unzip"));
        }
      }
    }

    const prefs = loadPrefs();
    prefs.engine = "rapidocr";
    prefs.setupPrompted = true;
    savePrefs(prefs);

    mioclip.toast(tr("RapidOCR 模型下载完成并已启用", "RapidOCR installed & enabled"));
    mioclip.showUI(
      buildSetupDoc({
        pendingCommand: state.pendingCommand || "ocr",
        fromSettings: !!state.fromSettings
      })
    );
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    patchDownloadProgress(0, tr("下载失败", "Download failed"), msg, false);
    mioclip.toast(tr(`下载失败：${msg}`, `Download failed: ${msg}`), "error");
  }
}

function handleRemoveModels(ev) {
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  const layout = locateRapidOcrLayout();
  let removed = 0;

  const tryRemove = (p) => {
    if (!p || !safeExists(p)) return;
    try {
      if (mioclip.fs.remove(p)) removed++;
    } catch (_) {}
  };

  if (layout.modelsDir && safeExists(layout.modelsDir)) {
    try {
      const entries = mioclip.fs.readDir(layout.modelsDir);
      if (Array.isArray(entries)) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (e && !e.isDir && e.path) tryRemove(e.path);
        }
      }
    } catch (_) {}
    tryRemove(joinPath(layout.modelsDir, SHARED_DET_MODEL.file));
    tryRemove(joinPath(layout.modelsDir, BUNDLED_CLS_FILE));
    for (let i = 0; i < RAPIDOCR_LANGS.length; i++) {
      tryRemove(joinPath(layout.modelsDir, RAPIDOCR_LANGS[i].recFile));
      tryRemove(joinPath(layout.modelsDir, RAPIDOCR_LANGS[i].keysFile));
    }
  }
  tryRemove(layout.exePath);
  tryRemove(joinPath(layout.exeDir, "tmp_ocr.png"));
  tryRemove(joinPath(getRapidOcrCacheDir(), "RapidOCR-json.v0.1.0.zip"));

  mioclip.toast(
    removed > 0
      ? tr(`已清理 ${removed} 个离线模型文件`, `Removed ${removed} local model file(s)`)
      : tr("没有可清理的模型文件", "No local model files found")
  );
  mioclip.showUI(
    buildSetupDoc({
      pendingCommand: state.pendingCommand || "ocr",
      fromSettings: !!state.fromSettings
    })
  );
}

async function handleRunCommand(cmdId) {
  const prefs = loadPrefs();
  const res = await captureAndRecognize(prefs);
  if (res.needsSetup) {
    return buildSetupDoc({ pendingCommand: cmdId });
  }
  if (res.unsupported || res.error || res.cancelled) return null;
  if (!res.text) {
    mioclip.toast(tr("未在截图中识别到文字", "No text recognized"));
    return null;
  }
  if (cmdId === "translate") {
    if (!sendTextToTranslate(res.text, prefs)) {
      return buildOcrDoc(res);
    }
    return null;
  }
  if (prefs.autoCopy && mioclip.clipboard.write(res.text)) {
    mioclip.toast(tr("已识别并复制到剪贴板", "Recognized & copied"));
  }
  return buildOcrDoc(res);
}

async function handleSettingsAction(ev) {
  if (!ev) return;
  const action = String(ev.action || "");
  if (action === "openSetup") {
    mioclip.showUI(buildSetupDoc({ fromSettings: true }));
    return;
  }
  if (action === "backToSettings") {
    mioclip.showUI(buildSettingsDoc());
    return;
  }
  if (action === "downloadModels") {
    await handleDownloadModels(ev);
    return;
  }
  if (action === "removeModels") {
    handleRemoveModels(ev);
    return;
  }
  if (action === "useSystemOcr") {
    const prev = loadPrefs();
    prev.engine = "system";
    prev.setupPrompted = true;
    savePrefs(prev);
    mioclip.toast(tr("已切换为系统 OCR", "Switched to System OCR"));
    mioclip.showUI(buildSettingsDoc());
    return;
  }
  if (action !== "saveSettings") return;

  const values = ev.values && typeof ev.values === "object" ? ev.values : {};
  const prev = loadPrefs();
  const prevEngine = prev.engine;
  const nextEngine = values.optEngine != null ? String(values.optEngine) : prev.engine;
  savePrefs({
    engine: nextEngine,
    language: values.optLang != null ? String(values.optLang) : prev.language,
    translateExtId:
      values.optTranslateExt != null ? String(values.optTranslateExt) : prev.translateExtId,
    autoCopy: typeof values.optAutoCopy === "boolean" ? values.optAutoCopy : prev.autoCopy,
    stripLineBreaks:
      typeof values.optStripLines === "boolean" ? values.optStripLines : prev.stripLineBreaks,
    visionBaseUrl:
      values.optVisionBaseUrl != null ? String(values.optVisionBaseUrl) : prev.visionBaseUrl,
    visionModel:
      values.optVisionModel != null ? String(values.optVisionModel) : prev.visionModel,
    baiduMode: values.optBaiduMode != null ? String(values.optBaiduMode) : prev.baiduMode,
    tencentAction:
      values.optTencentAction != null ? String(values.optTencentAction) : prev.tencentAction,
    tencentRegion:
      values.optTencentRegion != null ? String(values.optTencentRegion) : prev.tencentRegion,
    localHttpUrl:
      values.optLocalHttpUrl != null ? String(values.optLocalHttpUrl) : prev.localHttpUrl,
    setupPrompted: prev.setupPrompted
  });
  if (typeof values.optVisionApiKey === "string" && values.optVisionApiKey.trim()) {
    mioclip.storage.secret.set(VISION_API_KEY_SECRET, values.optVisionApiKey.trim());
  }
  if (typeof values.optBaiduApiKey === "string" && values.optBaiduApiKey.trim()) {
    mioclip.storage.secret.set(BAIDU_API_KEY_SECRET, values.optBaiduApiKey.trim());
    try {
      mioclip.storage.remove(BAIDU_TOKEN_CACHE_KEY);
    } catch (_) {}
  }
  if (typeof values.optBaiduSecretKey === "string" && values.optBaiduSecretKey.trim()) {
    mioclip.storage.secret.set(BAIDU_SECRET_KEY_SECRET, values.optBaiduSecretKey.trim());
    try {
      mioclip.storage.remove(BAIDU_TOKEN_CACHE_KEY);
    } catch (_) {}
  }
  if (typeof values.optTencentSecretId === "string" && values.optTencentSecretId.trim()) {
    mioclip.storage.secret.set(TENCENT_SECRET_ID_SECRET, values.optTencentSecretId.trim());
  }
  if (typeof values.optTencentSecretKey === "string" && values.optTencentSecretKey.trim()) {
    mioclip.storage.secret.set(TENCENT_SECRET_KEY_SECRET, values.optTencentSecretKey.trim());
  }
  mioclip.toast(tr("已保存设置", "Settings saved"));
  if (nextEngine !== prevEngine) {
    mioclip.showUI(buildSettingsDoc());
  }
}

function isImageFilePathText(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .trim();
  if (!s || /[\r\n]/.test(s)) return false;
  return /^(?:[A-Za-z]:[\\/]|\/|~[\\/]).+\.(?:png|jpe?g|webp|bmp|gif|tiff?)$/i.test(s);
}

async function handleRecognizeFile(rawPath) {
  const imagePath = String(rawPath || "")
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .trim();
  if (!imagePath || !safeExists(imagePath)) {
    mioclip.toast(tr("图片文件不存在或无法读取", "Image file not found"), "error");
    return;
  }
  const prefs = loadPrefs();
  if (prefs.engine === "rapidocr" && !isMacOS() && !isRapidOcrReady(prefs)) {
    mioclip.showUI(buildSetupDoc({}));
    return;
  }
  let out;
  try {
    out = await recognizeImage(imagePath, prefs);
  } catch (err) {
    mioclip.toast(
      tr(
        `OCR 失败：${err && err.message ? err.message : err}`,
        `OCR failed: ${err && err.message ? err.message : err}`
      ),
      "error"
    );
    return;
  }
  if (!out || !out.text) {
    mioclip.toast(tr("未在图片中识别到文字", "No text recognized in image"));
    return;
  }
  if (prefs.autoCopy && mioclip.clipboard.write(out.text)) {
    mioclip.toast(tr("已识别并复制到剪贴板", "Recognized & copied"));
  }
  mioclip.showUI(
    buildOcrDoc({
      cap: { path: imagePath, width: 0, height: 0 },
      text: out.text,
      language: out.language,
      engineId: out.engineId,
      engineLabel: out.engineLabel,
      lines: out.lines
    })
  );
}

module.exports = {
  services: {
    "ocr.image"(payload) {
      const imagePath =
        payload && typeof payload === "object"
          ? payload.imagePath || payload.path || ""
          : typeof payload === "string"
            ? payload
            : "";
      return handleRecognizeFile(imagePath);
    }
  },

  actions(input) {
    const raw = String((input && input.text) || "").trim();
    if (!isImageFilePathText(raw)) return [];
    return [
      {
        title: {
          "zh-CN": "图片 OCR 识别",
          en: "OCR Image"
        },
        icon: OCR_ICON_SVG,
        async code(inp) {
          await handleRecognizeFile((inp && inp.text) || raw);
        }
      }
    ];
  },

  commands: {
    ocr() {
      return handleRunCommand("ocr");
    },

    translate() {
      return handleRunCommand("translate");
    }
  },

  onEvent(ev) {
    if (!ev || ev.type !== "extension.installed") return;
    if (isMacOS()) return;
    if (ev.reason !== "install" || ev.batch) return;
    const prefs = loadPrefs();
    if (prefs.engine !== "rapidocr" || prefs.setupPrompted || isRapidOcrReady(prefs)) return;
    prefs.setupPrompted = true;
    saveLocalPrefs(prefs);
    if (hasExtensionsApi()) {
      try {
        mioclip.extensions.invoke(SELF_ID, { commandId: "ocr" });
      } catch (_) {}
    }
  },

  settingsUI() {
    return buildSettingsDoc();
  },

  onSettingsAction(ev) {
    return handleSettingsAction(ev);
  },

  async onUIAction(ev) {
    if (!ev) return;
    const action = String(ev.action || "");
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const prefs = loadPrefs();
    const winPinned = !!ev.windowPinned;

    if (action === "downloadModels") {
      await handleDownloadModels(ev);
      return;
    }

    if (action === "removeModels") {
      handleRemoveModels(ev);
      return;
    }

    if (action === "useSystemOcr") {
      prefs.engine = "system";
      prefs.setupPrompted = true;
      savePrefs(prefs);
      mioclip.toast(tr("已切换为系统 OCR", "Switched to System OCR"));
      if (state.fromSettings) {
        mioclip.showUI(buildSettingsDoc());
      } else {
        mioclip.closeUI();
      }
      return;
    }

    if (action === "backToSettings") {
      mioclip.showUI(buildSettingsDoc());
      return;
    }

    if (action === "openSetup") {
      mioclip.showUI(buildSetupDoc({ fromSettings: true }));
      return;
    }

    if (action === "startPendingCommand") {
      const cmdId = state.pendingCommand === "translate" ? "translate" : "ocr";
      if (hasExtensionsApi()) {
        mioclip.closeUI();
        mioclip.extensions.invoke(SELF_ID, { commandId: cmdId });
        return;
      }
      const nextDoc = await handleRunCommand(cmdId);
      if (nextDoc) mioclip.showUI(nextDoc);
      return;
    }

    if (action === "recapture") {
      if (isMacOS() && hasExtensionsApi()) {
        mioclip.closeUI();
        mioclip.extensions.invoke(SELF_ID, { commandId: "ocr" });
        return;
      }
      const res = await captureAndRecognize(prefs);
      if (res.needsSetup) {
        mioclip.showUI(buildSetupDoc({ pendingCommand: "ocr" }));
        return;
      }
      if (res.unsupported || res.error || res.cancelled) return;
      if (!res.text) {
        mioclip.toast(tr("未在截图中识别到文字", "No text recognized"));
        return;
      }
      if (prefs.autoCopy) mioclip.clipboard.write(res.text);
      mioclip.showUI(buildOcrDoc(res));
      return;
    }

    if (action === "switchResultEngine") {
      const values = ev.values && typeof ev.values === "object" ? ev.values : {};
      const nextEngine = String(values.resEngine || "");
      const prevEngine = String(state.engineId || prefs.engine || "");
      const imagePath = String(state.imagePath || "");
      if (!nextEngine || nextEngine === prevEngine) return;
      if (!imagePath || !safeExists(imagePath)) {
        mioclip.toast(
          tr("原截图文件已不存在，请重新截图", "Original screenshot missing; please recapture"),
          "error"
        );
        mioclip.patchUI([{ op: "patchNode", id: "resEngine", patch: { value: prevEngine } }], {
          mode: "atomic"
        });
        return;
      }
      if (nextEngine === "rapidocr" && !isMacOS() && !isRapidOcrReady(prefs)) {
        mioclip.toast(
          tr(
            "RapidOCR 尚未下载，请先在设置中下载离线模型",
            "RapidOCR not installed yet; download models in Settings first"
          ),
          "error"
        );
        mioclip.patchUI([{ op: "patchNode", id: "resEngine", patch: { value: prevEngine } }], {
          mode: "atomic"
        });
        return;
      }
      mioclip.patchUI(
        [
          {
            op: "patchNode",
            id: "ocrMeta",
            patch: { text: tr("正在使用新引擎重新识别…", "Re-recognizing…") }
          }
        ],
        { mode: "atomic" }
      );
      try {
        const out = await recognizeImage(
          imagePath,
          Object.assign({}, prefs, { engine: nextEngine })
        );
        if (out.text && prefs.autoCopy) {
          mioclip.clipboard.write(out.text);
        }
        mioclip.showUI(
          buildOcrDoc({
            cap: {
              path: imagePath,
              width: state.width || 0,
              height: state.height || 0
            },
            text: out.text,
            language: out.language,
            engineId: out.engineId,
            engineLabel: out.engineLabel,
            lines: out.lines
          })
        );
        if (!out.text) {
          mioclip.toast(tr("该引擎未识别到文字，可切换其他引擎", "No text recognized; try another engine"));
        }
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        mioclip.toast(
          tr(`切换引擎识别失败：${msg}`, `Re-recognition failed: ${msg}`),
          "error"
        );
        mioclip.patchUI(
          [
            { op: "patchNode", id: "resEngine", patch: { value: prevEngine } },
            { op: "patchNode", id: "ocrMeta", patch: { text: String(state.metaText || "") } }
          ],
          { mode: "atomic" }
        );
      }
      return;
    }

    if (action === "joinLines") {
      const joined = joinParagraphLines(readCurrentText(ev));
      mioclip.patchUI(
        [
          { op: "patchNode", id: "ocrText", patch: { value: joined.slice(0, 4000) } },
          { op: "setState", value: { ocrText: joined }, merge: true },
          { op: "toast", message: tr("已合并多余换行", "Joined line breaks") }
        ],
        { mode: "atomic" }
      );
      return;
    }

    if (action === "translateText") {
      const text = readCurrentText(ev).trim();
      if (!text) return;
      if (sendTextToTranslate(text, prefs) && !winPinned) {
        mioclip.closeUI();
      }
      return;
    }

    if (action === "openActions") {
      const text = readCurrentText(ev).trim();
      if (!text) return;
      if (typeof mioclip.triggerActions === "function") {
        mioclip.triggerActions(text);
      }
      return;
    }

    if (action === "copyText") {
      const text = readCurrentText(ev);
      if (text && mioclip.clipboard.write(text)) {
        mioclip.toast(tr("已复制", "Copied"));
      }
      return;
    }

    if (action === "pasteText") {
      const text = readCurrentText(ev);
      if (!text || !mioclip.clipboard.write(text)) return;
      if (!winPinned) mioclip.closeUI();
      const pasted = mioclip.paste();
      if (!pasted) {
        mioclip.toast(
          tr(
            `已复制，请按 ${pasteShortcutLabel()} 粘贴`,
            `Copied; press ${pasteShortcutLabel()} to paste`
          )
        );
      }
    }
  }
};
