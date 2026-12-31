// MioClip Screen OCR & Translate extension (multi-engine, cross-platform).
// Engines:
//   - rapidocr:   Offline cross-platform mioclip-ocr-cli (oar-ocr: PP-OCRv6 / PP-OCRv5 ONNX)
//                 — default on Windows & Linux, optional on macOS;
//                 independent CLI & model version tracking, static Release URLs (zero GitHub API),
//                 unified mirror routing (`useMirror: true`), and rolling screenshot cache cleanup.
//   - system:     Native OS OCR (Apple Vision on macOS 13+, default on macOS; WinRT fallback on Windows).
//   - vision_llm:  OpenAI-compatible multimodal Vision LLM API (API key stored in mioclip.storage.secret).
//   - baidu_ocr:   Baidu Cloud OCR (accurate_basic / general_basic; keys in mioclip.storage.secret).
//   - tencent_ocr: Tencent Cloud OCR (TC3-HMAC-SHA256 via mioclip.crypto.hmac keyEncoding; keys in secret).
//   - local_http:  Local HTTP OCR server (e.g. Umi-OCR http://127.0.0.1:1224/api/ocr).

const PREFS_V1_KEY = "screen_ocr_prefs_v1";
const PREFS_KEY = "screen_ocr_prefs_v2";
const LOCAL_PREFS_KEY = "screen_ocr_local_v1";
const OCR_VERSIONS_KEY = "screen_ocr_installed_versions_v1";
const VISION_API_KEY_SECRET = "vision_api_key";
const BAIDU_API_KEY_SECRET = "baidu_api_key";
const BAIDU_SECRET_KEY_SECRET = "baidu_secret_key";
const BAIDU_TOKEN_CACHE_KEY = "baidu_token_cache_v1";
const TENCENT_SECRET_ID_SECRET = "tencent_secret_id";
const TENCENT_SECRET_KEY_SECRET = "tencent_secret_key";
const SELF_ID = "com.mioclip.extension.screen-ocr";
const MAX_CACHED_CAPTURES = 5;
const OCR_DAEMON_PORT_FILE = "ocr-daemon.json";
const OCR_DAEMON_IDLE_SECS = 180;
const OCR_ONESHOT_THREADS = 8;

let activeOcrLoadingJobId = "";
let runningOcrLoadingJobId = "";
let ocrLoadingSeq = 0;
let ocrDaemonFailCount = 0;

const OCR_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8.5h6"/><path d="M10 8.5v7.5"/><path d="M14.5 10.5h3"/><path d="M14.5 14.5h3"/></svg>';
const JOIN_LINES_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="M16 16l-2 2 2 2"/><path d="M3 18h7"/></svg>';

const OCR_CLI_RELEASE_TAG = "ocr-cli-v0.2.0";
const OCR_CLI_BASE_URL =
  "https://github.com/mioclip/mioclip-extensions/releases/download/" + OCR_CLI_RELEASE_TAG;
const MODELSCOPE_VERSION = "v3.10.1";
const MODELSCOPE_BASE =
  "https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/" + MODELSCOPE_VERSION;

const DEFAULT_OFFLINE_MODEL = "pp-ocrv6-small";

const OFFLINE_MODEL_PRESETS = [
  {
    id: "pp-ocrv6-small",
    shortLabel: "PP-OCRv6 Small",
    labelZh: "PP-OCRv6 Small（推荐 · 50 语通用 · 简/繁/日/英/韩）",
    labelEn: "PP-OCRv6 Small (Recommended · 50 langs: ZH/JA/EN/KO)",
    detFile: "PP-OCRv6_det_small.onnx",
    detUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/det/PP-OCRv6_det_small.onnx`,
    recFile: "PP-OCRv6_rec_small.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/rec/PP-OCRv6_rec_small.onnx`,
    keysFile: "ppocrv6_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv6/rec/PP-OCRv6_rec_small/ppocrv6_dict.txt`,
    presetArg: "pp-ocrv6",
    sizeMB: 29.8
  },
  {
    id: "pp-ocrv5-mobile",
    shortLabel: "PP-OCRv5 Mobile",
    labelZh: "PP-OCRv5 Mobile（经典轻量 · 简/繁/日/英）",
    labelEn: "PP-OCRv5 Mobile (Classic Light · ZH/JA/EN)",
    detFile: "ch_PP-OCRv5_det_mobile.onnx",
    detUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv5/det/ch_PP-OCRv5_det_mobile.onnx`,
    recFile: "ch_PP-OCRv5_rec_mobile.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv5/rec/ch_PP-OCRv5_rec_mobile.onnx`,
    keysFile: "ppocrv5_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv5/rec/ch_PP-OCRv5_rec_mobile/ppocrv5_dict.txt`,
    presetArg: "default",
    sizeMB: 20.6
  },
  {
    id: "pp-ocrv6-tiny",
    shortLabel: "PP-OCRv6 Tiny",
    labelZh: "PP-OCRv6 Tiny（超轻 · 简/繁/英/欧语，不含日语）",
    labelEn: "PP-OCRv6 Tiny (Ultra-light · ZH/EN/Latin, no Japanese)",
    detFile: "PP-OCRv6_det_tiny.onnx",
    detUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/det/PP-OCRv6_det_tiny.onnx`,
    recFile: "PP-OCRv6_rec_tiny.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/rec/PP-OCRv6_rec_tiny.onnx`,
    keysFile: "ppocrv6_tiny_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv6/rec/PP-OCRv6_rec_tiny/ppocrv6_tiny_dict.txt`,
    presetArg: "pp-ocrv6-tiny",
    sizeMB: 6.0
  },
  {
    id: "pp-ocrv6-medium",
    shortLabel: "PP-OCRv6 Medium",
    labelZh: "PP-OCRv6 Medium（高精度 · 50 语通用）",
    labelEn: "PP-OCRv6 Medium (High Accuracy · 50 langs)",
    detFile: "PP-OCRv6_det_medium.onnx",
    detUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/det/PP-OCRv6_det_medium.onnx`,
    recFile: "PP-OCRv6_rec_medium.onnx",
    recUrl: `${MODELSCOPE_BASE}/onnx/PP-OCRv6/rec/PP-OCRv6_rec_medium.onnx`,
    keysFile: "ppocrv6_dict.txt",
    keysUrl: `${MODELSCOPE_BASE}/paddle/PP-OCRv6/rec/PP-OCRv6_rec_medium/ppocrv6_dict.txt`,
    presetArg: "pp-ocrv6",
    sizeMB: 132.4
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

function joinPath(base, sub) {
  const sep = isWindows() ? "\\" : "/";
  const left = String(base || "").replace(/[\\/]+$/, "");
  const right = String(sub || "").replace(/^[\\/]+/, "");
  if (!left) return right;
  if (!right) return left;
  return left + sep + right;
}

function getCliSpec() {
  const plat = getPlatform();
  if (plat === "macos") {
    return {
      zip: "mioclip-ocr-cli-macos-arm64.zip",
      exe: "mioclip-ocr-cli",
      sizeMB: 10.0
    };
  }
  if (plat === "linux") {
    return {
      zip: "mioclip-ocr-cli-linux-x64.zip",
      exe: "mioclip-ocr-cli",
      sizeMB: 10.5
    };
  }
  return {
    zip: "mioclip-ocr-cli-windows-x64.zip",
    exe: "mioclip-ocr-cli.exe",
    sizeMB: 9.7
  };
}

function getModelPreset(presetId) {
  return (
    OFFLINE_MODEL_PRESETS.find((m) => m.id === presetId) || OFFLINE_MODEL_PRESETS[0]
  );
}

function loadInstalledVersions() {
  try {
    const raw = mioclip.storage.get(OCR_VERSIONS_KEY);
    if (raw && typeof raw === "object") {
      return {
        cliTag: typeof raw.cliTag === "string" ? raw.cliTag : "",
        models:
          raw.models && typeof raw.models === "object" ? Object.assign({}, raw.models) : {}
      };
    }
  } catch (_) {}
  return { cliTag: "", models: {} };
}

function saveInstalledVersions(v) {
  try {
    mioclip.storage.set(OCR_VERSIONS_KEY, {
      cliTag: String((v && v.cliTag) || ""),
      models: v && v.models && typeof v.models === "object" ? v.models : {}
    });
  } catch (_) {}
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
    engine = l.engine;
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
  const offlineModel =
    typeof l.offlineModel === "string" &&
    OFFLINE_MODEL_PRESETS.some((m) => m.id === l.offlineModel)
      ? l.offlineModel
      : DEFAULT_OFFLINE_MODEL;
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
    offlineModel,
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
    offlineModel: OFFLINE_MODEL_PRESETS.some((m) => m.id === prefs.offlineModel)
      ? prefs.offlineModel
      : DEFAULT_OFFLINE_MODEL,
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

function getOcrCliRoot() {
  const dataDir = String((mioclip.context && mioclip.context.dataDir) || "");
  if (!dataDir) return "";
  return joinPath(dataDir, "ocr-cli");
}

function getOcrDaemonPortFile() {
  const root = getOcrCliRoot();
  if (!root) return "";
  return joinPath(root, OCR_DAEMON_PORT_FILE);
}

function readOcrDaemonInfo() {
  const pf = getOcrDaemonPortFile();
  if (!pf || !safeExists(pf)) return null;
  try {
    const raw = mioclip.fs.readText(pf);
    const parsed = JSON.parse(String(raw || "{}"));
    const port = Number(parsed && parsed.port);
    const pid = Number(parsed && parsed.pid);
    const token = String((parsed && parsed.token) || "");
    if (!port || port < 1 || port > 65535 || !token) return null;
    return {
      port,
      pid: pid > 0 ? pid : 0,
      token,
      version: String((parsed && parsed.version) || "")
    };
  } catch (_) {
    return null;
  }
}

function removeOcrDaemonPortFile() {
  const pf = getOcrDaemonPortFile();
  if (!pf) return;
  try {
    if (safeExists(pf)) mioclip.fs.remove(pf);
  } catch (_) {}
}

async function probeOcrDaemon(info, timeoutMs) {
  if (!info || !info.port) return null;
  try {
    const resp = await mioclip.fetch(`http://127.0.0.1:${info.port}/health`, {
      method: "GET",
      timeout: timeoutMs || 400
    });
    if (!resp || !resp.ok) return null;
    const data = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
    return data && data.ok ? data : null;
  } catch (_) {
    return null;
  }
}

async function shutdownOcrDaemon() {
  const info = readOcrDaemonInfo();
  if (info) {
    try {
      await mioclip.fetch(`http://127.0.0.1:${info.port}/shutdown`, {
        method: "POST",
        timeout: 1000,
        headers: { "X-Mioclip-Token": info.token }
      });
    } catch (_) {}
    for (let i = 0; i < 5; i++) {
      mioclip.sleep(100);
      const alive = await probeOcrDaemon(info, 150);
      if (!alive) break;
    }
  }
  if (isWindows()) {
    if (info && info.pid > 0) {
      try {
        mioclip.run("taskkill", ["/F", "/PID", String(info.pid)], {
          hideWindow: true,
          timeout: 3000
        });
      } catch (_) {}
    }
    try {
      mioclip.run("taskkill", ["/F", "/IM", "mioclip-ocr-cli.exe"], {
        hideWindow: true,
        timeout: 3000
      });
    } catch (_) {}
    mioclip.sleep(150);
  } else {
    if (info && info.pid > 0) {
      try {
        mioclip.run("kill", ["-9", String(info.pid)], {
          hideWindow: true,
          timeout: 2000
        });
      } catch (_) {}
    }
    try {
      mioclip.run("pkill", ["-9", "-x", "mioclip-ocr-cli"], {
        hideWindow: true,
        timeout: 2000
      });
    } catch (_) {}
    mioclip.sleep(100);
  }
  removeOcrDaemonPortFile();
}

function spawnOcrDaemon(layout, preset) {
  const pf = getOcrDaemonPortFile();
  if (!pf || !isCliInstalled(layout) || !preset) return { ok: false, error: "missing layout" };
  const args = [
    "--serve",
    `--port-file=${pf}`,
    `--idle-secs=${OCR_DAEMON_IDLE_SECS}`,
    `--models=${layout.modelsDir}`,
    `--det=${preset.detFile}`,
    `--rec=${preset.recFile}`,
    `--keys=${preset.keysFile}`,
    `--preset=${preset.presetArg}`,
    `--threads=${OCR_ONESHOT_THREADS}`,
    "--max-side-len=1024"
  ];
  try {
    const res = mioclip.spawn(layout.exePath, args, {
      cwd: layout.binDir,
      showWindow: false
    });
    if (res && res.ok === false) {
      return { ok: false, error: String(res.error || "spawn failed") };
    }
    return { ok: true, pid: res && res.pid ? res.pid : 0 };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

function prewarmOcrDaemon(prefs) {
  if (!prefs || prefs.engine !== "rapidocr") return;
  if (ocrDaemonFailCount >= 2) return;
  if (readOcrDaemonInfo()) return;
  const layout = locateOcrCliLayout();
  if (!isCliInstalled(layout)) return;
  const preset = resolveActiveModelPreset(prefs, layout);
  if (!isModelPresetInstalled(layout, preset.id)) return;
  spawnOcrDaemon(layout, preset);
}

async function waitForOcrDaemon(maxWaitMs) {
  const deadline = Date.now() + (maxWaitMs || 3500);
  while (Date.now() < deadline) {
    const info = readOcrDaemonInfo();
    if (info) {
      const health = await probeOcrDaemon(info, 350);
      if (health && health.ok) {
        ocrDaemonFailCount = 0;
        return info;
      }
    }
    mioclip.sleep(80);
  }
  return null;
}

async function postDaemonOcr(info, imagePath, layout, preset) {
  if (!info || !info.port || !info.token) return { ok: false, dead: true };
  let resp;
  try {
    resp = await mioclip.fetch(`http://127.0.0.1:${info.port}/ocr`, {
      method: "POST",
      timeout: 25000,
      headers: {
        "Content-Type": "application/json",
        "X-Mioclip-Token": info.token
      },
      body: JSON.stringify({
        image: imagePath,
        modelsDir: layout.modelsDir,
        det: preset.detFile,
        rec: preset.recFile,
        keys: preset.keysFile,
        preset: preset.presetArg,
        maxSideLen: 1024,
        threads: OCR_ONESHOT_THREADS
      })
    });
  } catch (_) {
    return { ok: false, dead: true };
  }
  if (!resp || resp.status === 401 || resp.status === 404) {
    return { ok: false, dead: true };
  }
  let payload;
  try {
    payload = typeof resp.json === "function" ? resp.json() : JSON.parse(resp.data || "{}");
  } catch (_) {
    return { ok: false, dead: true };
  }
  if (!payload || typeof payload.code !== "number") {
    return { ok: false, dead: true };
  }
  if (payload.code === 101) {
    ocrDaemonFailCount = 0;
    return { ok: true, text: "", language: "auto", lines: 0, engineLabel: preset.shortLabel };
  }
  if (payload.code === 100) {
    ocrDaemonFailCount = 0;
    return {
      ok: true,
      text: reconstructRapidOcrText(payload.data),
      language: "auto",
      lines: Array.isArray(payload.data) ? payload.data.length : 0,
      engineLabel: preset.shortLabel
    };
  }
  return {
    ok: true,
    error: tr(
      `离线 OCR 识别错误（code=${payload.code}）：${String(payload.data || "")}`,
      `Offline OCR error (code=${payload.code}): ${String(payload.data || "")}`
    )
  };
}

function getLegacyRapidOcrRoot() {
  const dataDir = String((mioclip.context && mioclip.context.dataDir) || "");
  if (!dataDir) return "";
  return joinPath(dataDir, "rapidocr");
}

function getLegacyRapidOcrCacheDir() {
  const cacheDir = String((mioclip.context && mioclip.context.cacheDir) || "");
  if (!cacheDir) return "";
  return joinPath(cacheDir, "rapidocr-dl");
}

function getOcrCliCacheDir() {
  const cacheDir = String((mioclip.context && mioclip.context.cacheDir) || "");
  if (!cacheDir) return "";
  return joinPath(cacheDir, "ocr-cli-dl");
}

function getScreenCaptureCacheDir() {
  const cacheDir = String((mioclip.context && mioclip.context.cacheDir) || "");
  if (!cacheDir) return "";
  return joinPath(cacheDir, "screen");
}

function safeExists(p) {
  if (!p) return false;
  try {
    return !!mioclip.fs.exists(p);
  } catch (_) {
    return false;
  }
}

function safeFileReady(p) {
  if (!safeExists(p)) return false;
  try {
    const st = mioclip.fs.stat(p);
    return !!(st && st.isFile && Number(st.size) > 0);
  } catch (_) {
    return false;
  }
}

function locateOcrCliLayout() {
  const root = getOcrCliRoot();
  const cliSpec = getCliSpec();
  if (!root) {
    return { root: "", binDir: "", exePath: "", modelsDir: "", cliSpec, installed: false };
  }
  const binDir = joinPath(root, "bin");
  const modelsDir = joinPath(root, "models");
  const exePath = joinPath(binDir, cliSpec.exe);
  return {
    root,
    binDir,
    exePath,
    modelsDir,
    cliSpec,
    installed: safeFileReady(exePath)
  };
}

function isCliInstalled(layout) {
  return !!(layout && layout.installed && safeFileReady(layout.exePath));
}

function cliNeedsUpdate(layout, versions) {
  if (!isCliInstalled(layout)) return false;
  return !versions || versions.cliTag !== OCR_CLI_RELEASE_TAG;
}

function isModelPresetInstalled(layout, presetId) {
  if (!layout || !layout.modelsDir) return false;
  const spec = getModelPreset(presetId);
  return (
    safeFileReady(joinPath(layout.modelsDir, spec.detFile)) &&
    safeFileReady(joinPath(layout.modelsDir, spec.recFile)) &&
    safeFileReady(joinPath(layout.modelsDir, spec.keysFile))
  );
}

function modelPresetNeedsUpdate(layout, presetId, versions) {
  if (!isModelPresetInstalled(layout, presetId)) return false;
  const installedVer =
    versions && versions.models && typeof versions.models[presetId] === "string"
      ? versions.models[presetId]
      : "";
  return installedVer !== MODELSCOPE_VERSION;
}

function getInstalledModelPresetIds(layout) {
  if (!layout || !layout.modelsDir) return [];
  return OFFLINE_MODEL_PRESETS.filter((m) => isModelPresetInstalled(layout, m.id)).map(
    (m) => m.id
  );
}

function resolveActiveModelPreset(prefs, layout) {
  const preferred = getModelPreset(prefs && prefs.offlineModel);
  if (isModelPresetInstalled(layout, preferred.id)) return preferred;
  const installed = getInstalledModelPresetIds(layout);
  if (installed.length > 0) return getModelPreset(installed[0]);
  return preferred;
}

function isOfflineOcrReady(prefs) {
  const layout = locateOcrCliLayout();
  if (!isCliInstalled(layout)) return false;
  const preferred = getModelPreset(prefs && prefs.offlineModel);
  return isModelPresetInstalled(layout, preferred.id);
}

function pruneOldScreenCaptures(keepPath, maxKeep) {
  const keepLimit = Math.max(1, Number(maxKeep) || MAX_CACHED_CAPTURES);
  const dir = getScreenCaptureCacheDir();
  if (!dir) return 0;
  let removed = 0;
  try {
    if (!safeExists(dir)) return 0;
    const entries = mioclip.fs.readDir(dir);
    if (!Array.isArray(entries)) return 0;
    const normalizedKeep = String(keepPath || "").replace(/[\\/]+/g, "/").toLowerCase();
    const files = entries
      .filter((e) => e && !e.isDir && e.name && /^(?:cap|screen)_\d+\.png$/i.test(String(e.name)))
      .sort((a, b) => String(b.name).localeCompare(String(a.name)));
    let kept = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const fPath = String(f.path || joinPath(dir, f.name));
      const norm = fPath.replace(/[\\/]+/g, "/").toLowerCase();
      if (normalizedKeep && norm === normalizedKeep) {
        kept++;
        continue;
      }
      if (kept < keepLimit) {
        kept++;
        continue;
      }
      try {
        if (mioclip.fs.remove(fPath)) removed++;
      } catch (_) {}
    }
  } catch (_) {}
  return removed;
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

function runOfflineOcrOneShot(imagePath, layout, preset) {
  const args = [
    `--models=${layout.modelsDir}`,
    `--det=${preset.detFile}`,
    `--rec=${preset.recFile}`,
    `--keys=${preset.keysFile}`,
    `--preset=${preset.presetArg}`,
    `--threads=${OCR_ONESHOT_THREADS}`,
    "--max-side-len=1024",
    "--format=json",
    `--image=${imagePath}`
  ];
  const runRes = mioclip.run(layout.exePath, args, {
    cwd: layout.binDir,
    hideWindow: true
  });
  const stdout = String((runRes && runRes.stdout) || "");
  const stderr = String((runRes && runRes.stderr) || "");
  if (!runRes || runRes.code !== 0) {
    if (/timed out/i.test(stderr)) {
      throw new Error(
        tr(
          "离线 OCR 识别超时（图片过大或文字过密），请框选小一些的区域或切换 PP-OCRv5 Mobile / 视觉大模型",
          "Offline OCR timed out on dense/large image; try a smaller region or PP-OCRv5 Mobile / Visual LLM"
        )
      );
    }
    throw new Error(
      tr(
        `mioclip-ocr-cli 执行失败（code=${runRes ? runRes.code : -1}）：${stderr.slice(0, 180)}`,
        `mioclip-ocr-cli failed (code=${runRes ? runRes.code : -1}): ${stderr.slice(0, 180)}`
      )
    );
  }
  const jsonLine = stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.startsWith("{") && l.endsWith("}"));
  if (!jsonLine) {
    throw new Error(tr("mioclip-ocr-cli 未返回有效 JSON 结果", "mioclip-ocr-cli returned no valid JSON output"));
  }
  const payload = JSON.parse(jsonLine);
  if (payload.code === 101) {
    return { text: "", language: "auto", lines: 0, engineLabel: preset.shortLabel };
  }
  if (payload.code !== 100) {
    throw new Error(
      tr(
        `离线 OCR 识别错误（code=${payload.code}）：${String(payload.data || "")}`,
        `Offline OCR error (code=${payload.code}): ${String(payload.data || "")}`
      )
    );
  }
  const text = reconstructRapidOcrText(payload.data);
  return {
    text,
    language: "auto",
    lines: Array.isArray(payload.data) ? payload.data.length : 0,
    engineLabel: preset.shortLabel
  };
}

async function runOfflineOcr(imagePath, prefs) {
  const layout = locateOcrCliLayout();
  if (!isCliInstalled(layout)) {
    throw new Error(tr("离线 OCR 运行时未安装", "Offline OCR runtime not installed"));
  }
  const preset = resolveActiveModelPreset(prefs, layout);
  if (!isModelPresetInstalled(layout, preset.id)) {
    throw new Error(
      tr(`离线模型 ${preset.shortLabel} 未安装`, `Offline model ${preset.shortLabel} not installed`)
    );
  }

  // Try warm daemon first when available (zero model reload overhead).
  let info = readOcrDaemonInfo();
  if (info) {
    const res = await postDaemonOcr(info, imagePath, layout, preset);
    if (res.ok) {
      if (res.error) throw new Error(res.error);
      return res;
    }
    if (res.dead) {
      removeOcrDaemonPortFile();
      info = null;
    }
  }

  // Spawn warm daemon if not temporarily disabled after repeated failures.
  if (ocrDaemonFailCount < 2) {
    const spawned = spawnOcrDaemon(layout, preset);
    if (spawned.ok) {
      info = await waitForOcrDaemon(3500);
      if (info) {
        const res = await postDaemonOcr(info, imagePath, layout, preset);
        if (res.ok) {
          if (res.error) throw new Error(res.error);
          return res;
        }
        removeOcrDaemonPortFile();
      }
    }
    ocrDaemonFailCount++;
  }

  // Seamless fallback to one-shot CLI with multi-thread default.
  return runOfflineOcrOneShot(imagePath, layout, preset);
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
  const keyTag = mioclip.crypto.hash("sha256", `${apiKey}:${secretKey}`, "hex").slice(0, 16);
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
  opts.push({
    value: "rapidocr",
    label: compact
      ? tr("离线 OCR", "Offline OCR")
      : isMacOS()
        ? tr("离线 OCR（PP-OCRv6 / v5）", "Offline OCR (PP-OCRv6 / v5)")
        : tr("离线 OCR（推荐 · PP-OCRv6 / v5）", "Offline OCR (Recommended · PP-OCRv6 / v5)")
  });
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
  if (prefs.engine === "rapidocr") {
    out = await runOfflineOcr(imagePath, prefs);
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
  if (prefs.engine === "rapidocr" && !isOfflineOcrReady(prefs)) {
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
  pruneOldScreenCaptures(cap.path, MAX_CACHED_CAPTURES);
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

function buildModelSelectOptions(layout, versions) {
  return OFFLINE_MODEL_PRESETS.map((m) => {
    const installed = isModelPresetInstalled(layout, m.id);
    const needsUpd = modelPresetNeedsUpdate(layout, m.id, versions);
    const base = isEn() ? m.labelEn : m.labelZh;
    const suffix = needsUpd
      ? tr(" · 可更新", " · Update")
      : installed
        ? tr(" · 已安装", " · Installed")
        : ` · ~${m.sizeMB.toFixed(1)} MB`;
    return {
      value: m.id,
      label: base + suffix
    };
  });
}

function buildSetupDoc(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const prefs = loadPrefs();
  const layout = locateOcrCliLayout();
  const versions = loadInstalledVersions();
  const cliOk = isCliInstalled(layout);
  const cliUpd = cliNeedsUpdate(layout, versions);
  const activePreset = getModelPreset(o.selectedModel || prefs.offlineModel);
  const modelOk = isModelPresetInstalled(layout, activePreset.id);
  const modelUpd = modelPresetNeedsUpdate(layout, activePreset.id, versions);
  const installedIds = getInstalledModelPresetIds(layout);
  const hasAnyFiles = cliOk || installedIds.length > 0;
  const ready = cliOk && modelOk;
  const upToDate = ready && !cliUpd && !modelUpd;

  const cliStateText = !cliOk
    ? tr(
        `运行时未安装（${OCR_CLI_RELEASE_TAG} · ~${layout.cliSpec.sizeMB.toFixed(1)} MB）`,
        `Runtime not installed (${OCR_CLI_RELEASE_TAG} · ~${layout.cliSpec.sizeMB.toFixed(1)} MB)`
      )
    : cliUpd
      ? tr(
          `运行时可更新：${versions.cliTag || tr("旧版本", "older")} → ${OCR_CLI_RELEASE_TAG}（~${layout.cliSpec.sizeMB.toFixed(1)} MB）`,
          `Runtime update available: ${versions.cliTag || "older"} → ${OCR_CLI_RELEASE_TAG} (~${layout.cliSpec.sizeMB.toFixed(1)} MB)`
        )
      : tr(
          `运行时已就绪（${OCR_CLI_RELEASE_TAG}）`,
          `Runtime ready (${OCR_CLI_RELEASE_TAG})`
        );

  const modelStateText = !modelOk
    ? tr(
        `模型未安装：${activePreset.shortLabel}（${MODELSCOPE_VERSION} · ~${activePreset.sizeMB.toFixed(1)} MB）`,
        `Model not installed: ${activePreset.shortLabel} (${MODELSCOPE_VERSION} · ~${activePreset.sizeMB.toFixed(1)} MB)`
      )
    : modelUpd
      ? tr(
          `模型可更新：${activePreset.shortLabel}（${versions.models[activePreset.id] || tr("旧版本", "older")} → ${MODELSCOPE_VERSION}）`,
          `Model update available: ${activePreset.shortLabel} (${versions.models[activePreset.id] || "older"} → ${MODELSCOPE_VERSION})`
        )
      : tr(
          `模型已就绪：${activePreset.shortLabel}（${MODELSCOPE_VERSION}）`,
          `Model ready: ${activePreset.shortLabel} (${MODELSCOPE_VERSION})`
        );

  const statusText = upToDate
    ? tr(
        `离线 OCR 已就绪 · 当前使用 ${activePreset.shortLabel}`,
        `Offline OCR ready · Using ${activePreset.shortLabel}`
      )
    : ready
      ? tr(
          "离线 OCR 可正常使用，检测到可更新组件。",
          "Offline OCR is ready; component update(s) available."
        )
      : tr(
          "首次使用需按需下载自研离线运行时（mioclip-ocr-cli）与所选模型。GitHub 资源自动遵循设置→关于中的镜像优先级并保底回源。",
          "First-time setup downloads mioclip-ocr-cli and the selected ONNX model. GitHub assets follow Settings → About mirror priority with fallback."
        );

  const blocks = [
    {
      type: "text",
      size: "xs",
      tone: upToDate ? "success" : cliUpd || modelUpd ? "accent" : "muted",
      text: statusText
    },
    { type: "divider" },
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("离线模型档位", "Offline Model Preset") },
        {
          type: "select",
          id: "setupModel",
          value: activePreset.id,
          options: buildModelSelectOptions(layout, versions),
          on: { change: { action: "selectSetupModel" } }
        }
      ]
    },
    {
      type: "col",
      gap: "xs",
      children: [
        {
          type: "text",
          size: "xs",
          tone: cliOk && !cliUpd ? "success" : "muted",
          text: cliStateText
        },
        {
          type: "text",
          size: "xs",
          tone: modelOk && !modelUpd ? "success" : "muted",
          text: modelStateText
        }
      ]
    },
    { type: "divider" },
    {
      type: "progress",
      id: "dlProgress",
      hidden: true,
      value: 0,
      label: "",
      tone: upToDate ? "success" : "accent"
    },
    {
      type: "text",
      id: "dlStatus",
      size: "xs",
      tone: "muted",
      text: tr(
        "点击右下角按钮开始下载运行时与所选模型（升级运行时不会重下模型，切换/升级模型也不会重下运行时）。",
        "Click below to download runtime and selected model. Runtime and model versions are tracked independently."
      )
    }
  ];

  const footerChildren = [];
  if (o.fromSettings) {
    footerChildren.push({
      type: "button",
      id: "btnBackSettings",
      icon: "chevron-left",
      label: tr("返回设置", "Back"),
      variant: "ghost",
      on: { press: { action: "backToSettings" } }
    });
  } else {
    footerChildren.push({
      type: "button",
      id: "btnUseSystem",
      label: tr("改用系统 OCR", "Use System OCR"),
      variant: "secondary",
      on: { press: { action: "useSystemOcr" } }
    });
  }

  if (hasAnyFiles) {
    footerChildren.push({
      type: "button",
      id: "btnRemoveModels",
      icon: "trash",
      label: tr("清理全部", "Remove All"),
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

  let dlLabel;
  if (!cliOk && !modelOk) {
    dlLabel = tr("下载并启用离线 OCR", "Download & Enable");
  } else if (upToDate) {
    dlLabel = tr("已是最新", "Up to date");
  } else if (cliUpd && modelUpd) {
    dlLabel = tr("更新运行时与模型", "Update Runtime & Model");
  } else if (!cliOk || cliUpd) {
    dlLabel = cliOk
      ? tr("仅更新运行时", "Update Runtime Only")
      : tr("下载运行时", "Download Runtime");
  } else if (modelUpd) {
    dlLabel = tr("仅更新模型", "Update Model Only");
  } else {
    dlLabel = tr("下载所选模型", "Download Model");
  }

  footerChildren.push({
    type: "button",
    id: "btnDownload",
    icon: "download",
    label: dlLabel,
    disabled: upToDate,
    variant: "primary",
    on: { press: { action: "downloadModels" } }
  });

  return {
    title: tr("截图 OCR · 离线运行时与模型", "Screen OCR · Runtime & Models"),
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
      fromSettings: !!o.fromSettings,
      selectedModel: activePreset.id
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

function buildOcrLoadingDoc(cap, prefs, opts) {
  const safeCap = cap || {};
  const compactEngines = buildEngineOptions(true);
  const rawEngineId = (prefs && prefs.engine) || "rapidocr";
  const currentEngineId = compactEngines.some((o) => o.value === rawEngineId)
    ? rawEngineId
    : compactEngines[0].value;
  let engineLabel = currentEngineId;
  if (currentEngineId === "rapidocr") {
    const layout = locateOcrCliLayout();
    engineLabel = resolveActiveModelPreset(prefs, layout).shortLabel;
  } else {
    const found = compactEngines.find((o) => o.value === currentEngineId);
    if (found && found.label) engineLabel = found.label;
  }
  const metaParts = [
    tr(`正在识别（${engineLabel}）…`, `Recognizing (${engineLabel})…`)
  ];
  if (safeCap.width && safeCap.height) {
    metaParts.push(`${safeCap.width} × ${safeCap.height}`);
  }
  const metaText = metaParts.join(" · ");
  const loadingJobId = `job_${Date.now()}_${++ocrLoadingSeq}`;
  activeOcrLoadingJobId = loadingJobId;

  const headerChildren = [];
  if (safeCap.path) {
    headerChildren.push({
      type: "row",
      gap: "sm",
      align: "center",
      children: [
        {
          type: "image",
          id: "ocrThumb",
          src: safeCap.path,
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
                  disabled: true,
                  style: { width: 132 }
                },
                {
                  type: "button",
                  id: "btnRecapture",
                  icon: OCR_ICON_SVG,
                  label: tr("重新截图", "Recapture"),
                  variant: "secondary",
                  disabled: true
                },
                {
                  type: "button",
                  id: "btnJoinLines",
                  icon: JOIN_LINES_ICON_SVG,
                  label: tr("合并换行", "Join Lines"),
                  variant: "ghost",
                  disabled: true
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
    timers: [
      {
        id: "autoOcr",
        intervalMs: 250,
        action: "runPendingOcr",
        enabled: true
      }
    ],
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
      view: "loading",
      loadingJobId,
      pendingCommand: (opts && opts.pendingCommand) || "ocr",
      ocrText: "",
      imagePath: safeCap.path || "",
      width: safeCap.width || 0,
      height: safeCap.height || 0,
      language: "",
      engineId: currentEngineId,
      engineLabel,
      metaText
    },
    header: headerChildren.length > 0 ? { type: "col", gap: "xs", children: headerChildren } : undefined,
    blocks: [
      {
        type: "input",
        id: "ocrText",
        value: "",
        multiline: true,
        rows: 10,
        maxLength: 4000,
        disabled: true,
        style: { flex: 1 },
        placeholder: tr("正在识别文字，请稍候…", "Recognizing text, please wait…")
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
          disabled: true
        },
        {
          type: "button",
          id: "btnActions",
          icon: "zap",
          label: tr("动作条", "Actions"),
          variant: "secondary",
          disabled: true
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnCopy",
          icon: "copy",
          label: tr("复制", "Copy"),
          variant: "secondary",
          disabled: true
        },
        {
          type: "button",
          id: "btnPaste",
          icon: "clipboard",
          label: tr("粘贴", "Paste"),
          variant: "secondary",
          disabled: true
        }
      ]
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
  if (result.metaNote) {
    metaParts.push(result.metaNote);
  } else {
    metaParts.push(isEn() ? `${text.length} chars` : `${text.length} 字符`);
  }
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
  const layout = locateOcrCliLayout();
  const versions = loadInstalledVersions();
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

  let offlineState = { view: "settings" };
  if (prefs.engine === "rapidocr") {
    const activePreset = getModelPreset(prefs.offlineModel);
    const cliOk = isCliInstalled(layout);
    const cliUpd = cliNeedsUpdate(layout, versions);
    const modelOk = isModelPresetInstalled(layout, activePreset.id);
    const modelUpd = modelPresetNeedsUpdate(layout, activePreset.id, versions);
    const installedIds = getInstalledModelPresetIds(layout);
    const hasAnyFiles = cliOk || installedIds.length > 0;
    const ready = cliOk && modelOk;
    const upToDate = ready && !cliUpd && !modelUpd;
    offlineState = { view: "settings", selectedModel: activePreset.id };

    const cliStateText = !cliOk
      ? tr(
          `运行时未安装（${OCR_CLI_RELEASE_TAG} · ~${layout.cliSpec.sizeMB.toFixed(1)} MB）`,
          `Runtime not installed (${OCR_CLI_RELEASE_TAG} · ~${layout.cliSpec.sizeMB.toFixed(1)} MB)`
        )
      : cliUpd
        ? tr(
            `运行时可更新：${versions.cliTag || tr("旧版本", "older")} → ${OCR_CLI_RELEASE_TAG}（~${layout.cliSpec.sizeMB.toFixed(1)} MB）`,
            `Runtime update available: ${versions.cliTag || "older"} → ${OCR_CLI_RELEASE_TAG} (~${layout.cliSpec.sizeMB.toFixed(1)} MB)`
          )
        : tr(
            `运行时已就绪（${OCR_CLI_RELEASE_TAG}）`,
            `Runtime ready (${OCR_CLI_RELEASE_TAG})`
          );

    const modelStateText = !modelOk
      ? tr(
          `模型未安装：${activePreset.shortLabel}（${MODELSCOPE_VERSION} · ~${activePreset.sizeMB.toFixed(1)} MB）`,
          `Model not installed: ${activePreset.shortLabel} (${MODELSCOPE_VERSION} · ~${activePreset.sizeMB.toFixed(1)} MB)`
        )
      : modelUpd
        ? tr(
            `模型可更新：${activePreset.shortLabel}（${versions.models[activePreset.id] || tr("旧版本", "older")} → ${MODELSCOPE_VERSION}）`,
            `Model update available: ${activePreset.shortLabel} (${versions.models[activePreset.id] || "older"} → ${MODELSCOPE_VERSION})`
          )
        : tr(
            `模型已就绪：${activePreset.shortLabel}（${MODELSCOPE_VERSION}）`,
            `Model ready: ${activePreset.shortLabel} (${MODELSCOPE_VERSION})`
          );

    let dlLabel;
    if (!cliOk && !modelOk) {
      dlLabel = tr("下载运行时与模型", "Download Runtime & Model");
    } else if (upToDate) {
      dlLabel = tr("已是最新", "Up to date");
    } else if (cliUpd && modelUpd) {
      dlLabel = tr("更新运行时与模型", "Update Runtime & Model");
    } else if (!cliOk || cliUpd) {
      dlLabel = cliOk
        ? tr("更新运行时", "Update Runtime")
        : tr("下载运行时", "Download Runtime");
    } else if (modelUpd) {
      dlLabel = tr("更新模型", "Update Model");
    } else {
      dlLabel = tr("下载所选模型", "Download Model");
    }

    const actionRowChildren = [
      {
        type: "button",
        id: "btnDownload",
        icon: "download",
        label: dlLabel,
        disabled: upToDate,
        variant: upToDate ? "secondary" : "primary",
        on: { press: { action: "downloadModels" } }
      }
    ];
    if (hasAnyFiles) {
      actionRowChildren.push({
        type: "button",
        id: "btnRemoveModels",
        icon: "trash",
        label: tr("清理模型", "Remove Models"),
        variant: "ghost",
        on: { press: { action: "removeModels" } }
      });
    }

    blocks.push({
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("离线模型档位", "Offline Model Preset") },
        {
          type: "select",
          id: "optOfflineModel",
          value: activePreset.id,
          options: buildModelSelectOptions(layout, versions),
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
          tone: cliOk && !cliUpd ? "success" : "muted",
          text: cliStateText
        },
        {
          type: "text",
          size: "xs",
          tone: modelOk && !modelUpd ? "success" : "muted",
          text: modelStateText
        },
        {
          type: "progress",
          id: "dlProgress",
          hidden: true,
          value: 0,
          label: "",
          tone: "accent"
        },
        {
          type: "text",
          id: "dlStatus",
          hidden: true,
          size: "xs",
          tone: "muted",
          text: ""
        },
        {
          type: "row",
          gap: "xs",
          align: "center",
          children: actionRowChildren
        }
      ]
    });
  } else {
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
  }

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
    state: offlineState,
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
    {
      op: "patchNode",
      id: "dlProgress",
      patch: { hidden: false, value: Math.max(0, Math.min(1, value)), label }
    },
    { op: "patchNode", id: "dlStatus", patch: { hidden: false, text: statusText } }
  ];
  if (typeof disableDownload === "boolean") {
    ops.push({ op: "patchNode", id: "btnDownload", patch: { disabled: disableDownload } });
  }
  try {
    mioclip.patchUI(ops, { mode: "atomic" });
  } catch (_) {}
}

function removeDirFilesRecursive(dir) {
  let removed = 0;
  if (!dir || !safeExists(dir)) return 0;
  try {
    const entries = mioclip.fs.readDir(dir);
    if (Array.isArray(entries)) {
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        if (!e || !e.path) continue;
        if (e.isDir) {
          removed += removeDirFilesRecursive(e.path);
        } else {
          try {
            if (mioclip.fs.remove(e.path)) removed++;
          } catch (_) {}
        }
      }
    }
  } catch (_) {}
  try {
    mioclip.fs.remove(dir);
  } catch (_) {}
  return removed;
}

function cleanupDeprecatedAfterReady(layout, versions) {
  const result = {
    legacyRemoved: 0,
    obsoleteBinRemoved: 0,
    obsoleteModelsRemoved: 0,
    totalRemoved: 0
  };
  if (!isCliInstalled(layout)) return result;

  // 1. Clean legacy RapidOCR-json v1.x runtime, models, and download cache.
  result.legacyRemoved += removeDirFilesRecursive(getLegacyRapidOcrRoot());
  result.legacyRemoved += removeDirFilesRecursive(getLegacyRapidOcrCacheDir());

  // 2. Clean obsolete files inside ocr-cli/bin (keep current CLI exe and ONNXRuntime shared libs).
  if (layout.binDir && safeExists(layout.binDir)) {
    const keepExe = String((layout.cliSpec && layout.cliSpec.exe) || "").toLowerCase();
    const ortLibRe = /^(?:lib)?onnxruntime.*\.(?:dll|dylib|so(?:\.\d+)*)$/i;
    try {
      const entries = mioclip.fs.readDir(layout.binDir);
      if (Array.isArray(entries)) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (!e || !e.path) continue;
          const name = String(e.name || "");
          if (e.isDir) {
            result.obsoleteBinRemoved += removeDirFilesRecursive(e.path);
            continue;
          }
          const lower = name.toLowerCase();
          if (lower === keepExe || ortLibRe.test(name)) continue;
          try {
            if (mioclip.fs.remove(e.path)) result.obsoleteBinRemoved++;
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  // 3. Clean orphan model files not referenced by any current OFFLINE_MODEL_PRESETS entry.
  if (layout.modelsDir && safeExists(layout.modelsDir)) {
    const allowedFiles = new Set();
    for (let i = 0; i < OFFLINE_MODEL_PRESETS.length; i++) {
      const p = OFFLINE_MODEL_PRESETS[i];
      if (p.detFile) allowedFiles.add(String(p.detFile).toLowerCase());
      if (p.recFile) allowedFiles.add(String(p.recFile).toLowerCase());
      if (p.keysFile) allowedFiles.add(String(p.keysFile).toLowerCase());
    }
    try {
      const entries = mioclip.fs.readDir(layout.modelsDir);
      if (Array.isArray(entries)) {
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          if (!e || !e.path) continue;
          if (e.isDir) {
            result.obsoleteModelsRemoved += removeDirFilesRecursive(e.path);
            continue;
          }
          const lower = String(e.name || "").toLowerCase();
          if (allowedFiles.has(lower)) continue;
          try {
            if (mioclip.fs.remove(e.path)) result.obsoleteModelsRemoved++;
          } catch (_) {}
        }
      }
    } catch (_) {}
  }

  // 4. Prune retired model version keys.
  if (versions && versions.models && typeof versions.models === "object") {
    const validIds = new Set(OFFLINE_MODEL_PRESETS.map((m) => m.id));
    let pruned = false;
    const keys = Object.keys(versions.models);
    for (let i = 0; i < keys.length; i++) {
      if (!validIds.has(keys[i])) {
        delete versions.models[keys[i]];
        pruned = true;
      }
    }
    if (pruned) saveInstalledVersions(versions);
  }

  result.totalRemoved =
    result.legacyRemoved + result.obsoleteBinRemoved + result.obsoleteModelsRemoved;
  return result;
}

async function handleDownloadModels(ev) {
  const values = ev && ev.values && typeof ev.values === "object" ? ev.values : {};
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  const prefs = loadPrefs();
  const targetModelId =
    typeof values.setupModel === "string" && values.setupModel
      ? values.setupModel
      : typeof values.optOfflineModel === "string" && values.optOfflineModel
        ? values.optOfflineModel
        : typeof state.selectedModel === "string" && state.selectedModel
          ? state.selectedModel
          : prefs.offlineModel;
  const inSettings = state.view === "settings";
  const preset = getModelPreset(targetModelId);

  let layout = locateOcrCliLayout();
  const versions = loadInstalledVersions();
  const cacheDir = getOcrCliCacheDir();
  const tasks = [];

  const needCli = !isCliInstalled(layout) || cliNeedsUpdate(layout, versions);
  const needModel =
    !isModelPresetInstalled(layout, preset.id) ||
    modelPresetNeedsUpdate(layout, preset.id, versions);
  const forceModelUpdate = modelPresetNeedsUpdate(layout, preset.id, versions);

  if (needCli) {
    tasks.push({
      kind: "cli",
      label: `mioclip-ocr-cli (${OCR_CLI_RELEASE_TAG})`,
      url: `${OCR_CLI_BASE_URL}/${layout.cliSpec.zip}`,
      dest: joinPath(cacheDir, layout.cliSpec.zip),
      useMirror: true,
      threads: 1
    });
  }

  if (needModel) {
    const modelFiles = [
      { file: preset.detFile, url: preset.detUrl, label: `${preset.shortLabel} det` },
      { file: preset.recFile, url: preset.recUrl, label: `${preset.shortLabel} rec` },
      { file: preset.keysFile, url: preset.keysUrl, label: `${preset.shortLabel} dict` }
    ];
    for (let i = 0; i < modelFiles.length; i++) {
      const mf = modelFiles[i];
      if (forceModelUpdate || !safeExists(joinPath(layout.modelsDir, mf.file))) {
        tasks.push({
          kind: "model_file",
          label: `${mf.label} (${mf.file})`,
          url: mf.url,
          fileName: mf.file,
          useMirror: false,
          threads: 4
        });
      }
    }
  }

  if (tasks.length === 0) {
    const cleaned = cleanupDeprecatedAfterReady(layout, versions);
    prefs.engine = "rapidocr";
    prefs.offlineModel = preset.id;
    saveLocalPrefs(prefs);
    const cleanNote =
      cleaned.totalRemoved > 0
        ? tr(
            `（已自动清理 ${cleaned.totalRemoved} 个旧版/废弃文件）`,
            ` (cleaned ${cleaned.totalRemoved} deprecated file(s))`
          )
        : "";
    mioclip.toast(
      tr(
        `运行时与所选模型均已安装且为最新${cleanNote}`,
        `Runtime and selected model are up to date${cleanNote}`
      )
    );
    mioclip.showUI(
      inSettings
        ? buildSettingsDoc()
        : buildSetupDoc({
            pendingCommand: state.pendingCommand || "ocr",
            fromSettings: !!state.fromSettings,
            selectedModel: preset.id
          })
    );
    return;
  }

  patchDownloadProgress(
    0.02,
    tr("准备下载…", "Preparing…"),
    tr(`共 ${tasks.length} 项任务，开始下载…`, `Starting ${tasks.length} download task(s)…`),
    true
  );

  try {
    let modelFilesCount = 0;
    let modelFilesDone = 0;
    for (let i = 0; i < tasks.length; i++) {
      if (tasks[i].kind === "model_file") modelFilesCount++;
    }

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      const baseFrac = i / tasks.length;
      const stepSpan = 1 / tasks.length;
      const destPath =
        task.kind === "cli" ? task.dest : joinPath(layout.modelsDir, task.fileName);

      const dlRes = await mioclip.download(task.url, destPath, {
        useMirror: task.useMirror,
        threads: task.threads,
        idleTimeout: 10000,
        timeout: 90000,
        overwrite: true,
        onProgress(p) {
          const inner = p && typeof p.percent === "number" ? p.percent / 100 : 0;
          const totalFrac = baseFrac + inner * stepSpan;
          const detail =
            p && p.total
              ? `${formatMB(p.loaded)} / ${formatMB(p.total)} (${Math.round(p.percent || 0)}%)`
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

      if (task.kind === "cli") {
        await shutdownOcrDaemon();
        patchDownloadProgress(
          baseFrac + stepSpan * 0.95,
          tr("正在解压运行时…", "Extracting runtime…"),
          tr(`正在解压 ${layout.cliSpec.zip}…`, `Extracting ${layout.cliSpec.zip}…`),
          true
        );
        mioclip.archive.unzip(destPath, layout.binDir, { overwrite: true });
        ocrDaemonFailCount = 0;
        try {
          mioclip.fs.remove(destPath);
        } catch (_) {}
        layout = locateOcrCliLayout();
        if (!isCliInstalled(layout)) {
          throw new Error(
            tr(
              `解压后未找到 ${layout.cliSpec.exe}`,
              `${layout.cliSpec.exe} not found after unzip`
            )
          );
        }
        if (!isWindows()) {
          try {
            mioclip.run("chmod", ["+x", layout.exePath], { hideWindow: true });
          } catch (_) {}
        }
        versions.cliTag = OCR_CLI_RELEASE_TAG;
        saveInstalledVersions(versions);
      } else if (task.kind === "model_file") {
        modelFilesDone++;
        if (modelFilesDone >= modelFilesCount && isModelPresetInstalled(layout, preset.id)) {
          versions.models[preset.id] = MODELSCOPE_VERSION;
          saveInstalledVersions(versions);
        }
      }
    }

    if (needModel && modelFilesCount === 0 && isModelPresetInstalled(layout, preset.id)) {
      versions.models[preset.id] = MODELSCOPE_VERSION;
      saveInstalledVersions(versions);
    }

    const cleaned = isModelPresetInstalled(layout, preset.id)
      ? cleanupDeprecatedAfterReady(layout, versions)
      : { totalRemoved: 0 };

    prefs.engine = "rapidocr";
    prefs.offlineModel = preset.id;
    prefs.setupPrompted = true;
    saveLocalPrefs(prefs);

    const cleanNote =
      cleaned.totalRemoved > 0
        ? tr(
            `（已自动清理 ${cleaned.totalRemoved} 个旧版/废弃文件）`,
            ` (cleaned ${cleaned.totalRemoved} deprecated file(s))`
          )
        : "";
    mioclip.toast(
      tr(
        `${preset.shortLabel} 已就绪并启用${cleanNote}`,
        `${preset.shortLabel} ready & enabled${cleanNote}`
      )
    );
    mioclip.showUI(
      inSettings
        ? buildSettingsDoc()
        : buildSetupDoc({
            pendingCommand: state.pendingCommand || "ocr",
            fromSettings: !!state.fromSettings,
            selectedModel: preset.id
          })
    );
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    patchDownloadProgress(0, tr("下载失败", "Download failed"), msg, false);
    mioclip.toast(tr(`下载失败：${msg}`, `Download failed: ${msg}`), "error");
  }
}

async function handleRemoveModels(ev) {
  await shutdownOcrDaemon();
  ocrDaemonFailCount = 0;
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  const layout = locateOcrCliLayout();
  let removed = 0;

  removed += removeDirFilesRecursive(layout.modelsDir);
  removed += removeDirFilesRecursive(layout.binDir);
  removed += removeDirFilesRecursive(getOcrCliCacheDir());
  // Also clean up legacy RapidOCR-json v0.1.0 directories if present
  removed += removeDirFilesRecursive(getLegacyRapidOcrRoot());
  removed += removeDirFilesRecursive(getLegacyRapidOcrCacheDir());

  try {
    mioclip.storage.remove(OCR_VERSIONS_KEY);
  } catch (_) {}

  mioclip.toast(
    removed > 0
      ? tr(`已清理 ${removed} 个离线运行时与模型文件`, `Removed ${removed} local runtime/model file(s)`)
      : tr("没有可清理的离线文件", "No local runtime/model files found")
  );
  const inSettings = state.view === "settings";
  mioclip.showUI(
    inSettings
      ? buildSettingsDoc()
      : buildSetupDoc({
          pendingCommand: state.pendingCommand || "ocr",
          fromSettings: !!state.fromSettings,
          selectedModel: state.selectedModel
        })
  );
}

async function handleRunCommand(cmdId) {
  const prefs = loadPrefs();
  if (cmdId === "ocr") {
    if (prefs.engine === "rapidocr" && !isOfflineOcrReady(prefs)) {
      return buildSetupDoc({ pendingCommand: "ocr" });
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
      return null;
    }
    if (!cap || !cap.path) {
      return null;
    }
    pruneOldScreenCaptures(cap.path, MAX_CACHED_CAPTURES);
    prewarmOcrDaemon(prefs);
    return buildOcrLoadingDoc(cap, prefs, { pendingCommand: "ocr" });
  }
  if (cmdId === "translate") {
    if (prefs.engine === "rapidocr" && !isOfflineOcrReady(prefs)) {
      return buildSetupDoc({ pendingCommand: "translate" });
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
      return null;
    }
    if (!cap || !cap.path) {
      return null;
    }
    pruneOldScreenCaptures(cap.path, MAX_CACHED_CAPTURES);
    prewarmOcrDaemon(prefs);
    mioclip.toast(tr("正在识别…", "Recognizing…"), "loading");
    let out;
    try {
      out = await recognizeImage(cap.path, prefs);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      mioclip.toast(tr(`OCR 识别失败：${msg}`, `OCR failed: ${msg}`), "error");
      return null;
    }
    if (!out || !out.text) {
      mioclip.toast(tr("未在截图中识别到文字", "No text recognized"), "warning");
      return null;
    }
    if (!sendTextToTranslate(out.text, prefs)) {
      return buildOcrDoc({
        cap,
        text: out.text,
        language: out.language,
        engineId: out.engineId,
        engineLabel: out.engineLabel,
        lines: out.lines
      });
    }
    return null;
  }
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
    await handleRemoveModels(ev);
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
  if (action === "selectSetupModel") {
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const nextModel = String(values.setupModel || DEFAULT_OFFLINE_MODEL);
    mioclip.showUI(
      buildSetupDoc({
        pendingCommand: state.pendingCommand || "ocr",
        fromSettings: !!state.fromSettings,
        selectedModel: nextModel
      })
    );
    return;
  }
  if (action !== "saveSettings") return;

  const values = ev.values && typeof ev.values === "object" ? ev.values : {};
  const prev = loadPrefs();
  const prevEngine = prev.engine;
  const prevModel = prev.offlineModel;
  const nextEngine = values.optEngine != null ? String(values.optEngine) : prev.engine;
  const nextModel =
    values.optOfflineModel != null ? String(values.optOfflineModel) : prev.offlineModel;
  savePrefs({
    engine: nextEngine,
    offlineModel: nextModel,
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
  if (nextEngine !== prevEngine || nextModel !== prevModel) {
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
  if (prefs.engine === "rapidocr" && !isOfflineOcrReady(prefs)) {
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
    if (prefs.engine !== "rapidocr" || prefs.setupPrompted || isOfflineOcrReady(prefs)) return;
    prefs.setupPrompted = true;
    saveLocalPrefs(prefs);
    try {
      mioclip.extensions.invoke(SELF_ID, { commandId: "ocr" });
    } catch (_) {}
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

    if (action === "selectSetupModel") {
      const values = ev.values && typeof ev.values === "object" ? ev.values : {};
      mioclip.showUI(
        buildSetupDoc({
          pendingCommand: state.pendingCommand || "ocr",
          fromSettings: !!state.fromSettings,
          selectedModel: String(values.setupModel || DEFAULT_OFFLINE_MODEL)
        })
      );
      return;
    }

    if (action === "downloadModels") {
      await handleDownloadModels(ev);
      return;
    }

    if (action === "removeModels") {
      await handleRemoveModels(ev);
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
      mioclip.closeUI();
      mioclip.extensions.invoke(SELF_ID, { commandId: cmdId });
      return;
    }

    if (action === "runPendingOcr") {
      if (state.view !== "loading") return;
      const jobId = String(state.loadingJobId || "");
      if (jobId && jobId === runningOcrLoadingJobId) return;
      if (jobId && activeOcrLoadingJobId && jobId !== activeOcrLoadingJobId) return;
      runningOcrLoadingJobId = jobId || `job_${Date.now()}`;
      mioclip.patchUI(
        [
          { op: "setMeta", timers: [] },
          { op: "setState", value: { view: "loading_running" }, merge: true }
        ],
        { mode: "atomic" }
      );
      const imagePath = String(state.imagePath || "");
      const cap = {
        path: imagePath,
        width: state.width || 0,
        height: state.height || 0
      };
      if (!imagePath || !safeExists(imagePath)) {
        mioclip.toast(
          tr("原截图文件已不存在，请重新截图", "Original screenshot missing; please recapture"),
          "error"
        );
        mioclip.showUI(
          buildOcrDoc({
            cap,
            text: "",
            language: "",
            engineId: state.engineId || prefs.engine,
            engineLabel: state.engineLabel || "",
            metaNote: tr("截图文件已失效，请重新截图", "Screenshot missing; recapture")
          })
        );
        return;
      }
      try {
        const out = await recognizeImage(imagePath, prefs);
        if (!out.text) {
          mioclip.toast(tr("未在截图中识别到文字", "No text recognized"));
        } else if (prefs.autoCopy && mioclip.clipboard.write(out.text)) {
          mioclip.toast(tr("已识别并复制到剪贴板", "Recognized & copied"));
        }
        mioclip.showUI(
          buildOcrDoc({
            cap,
            text: out.text,
            language: out.language,
            engineId: out.engineId,
            engineLabel: out.engineLabel,
            lines: out.lines
          })
        );
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        mioclip.toast(tr(`OCR 识别失败：${msg}`, `OCR failed: ${msg}`), "error");
        mioclip.showUI(
          buildOcrDoc({
            cap,
            text: "",
            language: "",
            engineId: state.engineId || prefs.engine,
            engineLabel: state.engineLabel || "",
            metaNote: tr("识别失败，可切换引擎或重新截图", "Failed; switch engine or recapture")
          })
        );
      }
      return;
    }

    if (action === "recapture") {
      if (isMacOS()) {
        mioclip.closeUI();
        mioclip.extensions.invoke(SELF_ID, { commandId: "ocr" });
        return;
      }
      if (prefs.engine === "rapidocr" && !isOfflineOcrReady(prefs)) {
        mioclip.showUI(buildSetupDoc({ pendingCommand: "ocr" }));
        return;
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
        return;
      }
      if (!cap || !cap.path) return;
      pruneOldScreenCaptures(cap.path, MAX_CACHED_CAPTURES);
      prewarmOcrDaemon(prefs);
      mioclip.showUI(buildOcrLoadingDoc(cap, prefs, { pendingCommand: "ocr" }));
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
      if (nextEngine === "rapidocr" && !isOfflineOcrReady(prefs)) {
        mioclip.toast(
          tr(
            "离线 OCR 运行时或模型尚未下载，请先在设置中下载",
            "Offline OCR runtime or model not installed yet; download in Settings first"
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
      mioclip.sleep(80);
      mioclip.triggerActions(text);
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
