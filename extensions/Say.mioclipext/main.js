// MioClip Read Aloud / Say Extension (v2.0.2)
// Default engine: Free Microsoft Edge Neural TTS via direct wss:// (mioclip.net.wsConnect)
// Optional engines: OpenAI-compatible /v1/audio/speech (fetch responseType: "base64") & offline OS TTS.

var PREFS_KEY = "voice_tts_prefs_v1";
var TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
var EDGE_WSS_BASE = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";
var CHROMIUM_FULL_VERSION = "143.0.3650.75";
var CHROMIUM_MAJOR = "143";
var SEC_MS_GEC_VERSION = "2-" + CHROMIUM_FULL_VERSION;
var EDGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" +
  CHROMIUM_MAJOR +
  ".0.0.0 Safari/537.36 Edg/" +
  CHROMIUM_MAJOR +
  ".0.0.0";
var WIN_EPOCH_SEC = 11644473600;
var MAX_SPEAK_CHARS = 2000;

var CARD_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

var DEFAULT_PREFS = {
  engine: "edge",
  edgeVoice: "auto",
  rate: "+0%",
  pitch: "+0Hz",
  fallbackSystem: true,
  miliVoice: "suqing",
  miliNonZhFallback: "edge",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiModel: "tts-1",
  openaiVoice: "alloy"
};

var MILI_CLI_RELEASE_TAG = "mili-tts-v0.1.0";
var MILI_CLI_BASE_URL =
  "https://github.com/mioclip/mioclip-extensions/releases/download/" + MILI_CLI_RELEASE_TAG;
var MILI_MODEL_VERSION = "v0.2.0";
var MILI_VERSIONS_KEY = "mili_tts_installed_versions_v1";
var MILI_MODEL_BASE_URL =
  "https://github.com/kevinzhow/mili-tts/releases/download/" + MILI_MODEL_VERSION;
var MILI_YOMI_FILE = "mili-yomi-zh-q4_1.gguf";
var MILI_VOICES = [
  {
    id: "suqing",
    file: "mili-tts-zh-suqing-q8_0.gguf",
    labelZh: "苏晴 · 温润自然女声 (4.8 MiB)",
    labelEn: "Suqing · Warm Mandarin Female (4.8 MiB)"
  },
  {
    id: "linxi",
    file: "mili-tts-zh-linxi-q8_0.gguf",
    labelZh: "林溪 · 清亮旁白女声 (4.8 MiB)",
    labelEn: "Linxi · Crisp Mandarin Narrator (4.8 MiB)"
  },
  {
    id: "luchuan",
    file: "mili-tts-zh-luchuan-q8_0.gguf",
    labelZh: "陆川 · 沉稳清晰男声 (4.8 MiB)",
    labelEn: "Luchuan · Clear Mandarin Male (4.8 MiB)"
  }
];

var EDGE_VOICES = [
  { value: "auto", label: "自动检测语言（中: 晓晓 / 英: Jenny / 日: 七海）", keywords: ["auto", "default"] },
  { value: "zh-CN-XiaoxiaoNeural", label: "晓晓 · 中文女声 (zh-CN-XiaoxiaoNeural)", keywords: ["zh", "cn", "xiaoxiao", "chinese", "female"] },
  { value: "zh-CN-YunxiNeural", label: "云希 · 中文男声 (zh-CN-YunxiNeural)", keywords: ["zh", "cn", "yunxi", "chinese", "male"] },
  { value: "zh-CN-YunjianNeural", label: "云健 · 中文旁白男声 (zh-CN-YunjianNeural)", keywords: ["zh", "cn", "yunjian", "male"] },
  { value: "zh-CN-XiaoyiNeural", label: "晓伊 · 中文年轻女声 (zh-CN-XiaoyiNeural)", keywords: ["zh", "cn", "xiaoyi", "female"] },
  { value: "zh-CN-YunxiaNeural", label: "云夏 · 中文少年音 (zh-CN-YunxiaNeural)", keywords: ["zh", "cn", "yunxia"] },
  { value: "zh-TW-HsiaoChenNeural", label: "曉臻 · 繁中女声 (zh-TW-HsiaoChenNeural)", keywords: ["zh", "tw", "traditional"] },
  { value: "zh-HK-HiuMaanNeural", label: "曉曼 · 粤语女声 (zh-HK-HiuMaanNeural)", keywords: ["zh", "hk", "cantonese"] },
  { value: "en-US-JennyNeural", label: "Jenny · 美式英语女声 (en-US-JennyNeural)", keywords: ["en", "us", "jenny", "female"] },
  { value: "en-US-AriaNeural", label: "Aria · 美式英语女声 (en-US-AriaNeural)", keywords: ["en", "us", "aria", "female"] },
  { value: "en-US-GuyNeural", label: "Guy · 美式英语男声 (en-US-GuyNeural)", keywords: ["en", "us", "guy", "male"] },
  { value: "en-US-EmmaMultilingualNeural", label: "Emma · 多语言女声 (en-US-EmmaMultilingualNeural)", keywords: ["en", "us", "emma", "multilingual"] },
  { value: "en-GB-SoniaNeural", label: "Sonia · 英式英语女声 (en-GB-SoniaNeural)", keywords: ["en", "gb", "uk", "sonia", "female"] },
  { value: "en-GB-RyanNeural", label: "Ryan · 英式英语男声 (en-GB-RyanNeural)", keywords: ["en", "gb", "uk", "ryan", "male"] },
  { value: "ja-JP-NanamiNeural", label: "七海 · 日语女声 (ja-JP-NanamiNeural)", keywords: ["ja", "jp", "nanami", "japanese"] },
  { value: "ja-JP-KeitaNeural", label: "圭太 · 日语男声 (ja-JP-KeitaNeural)", keywords: ["ja", "jp", "keita", "japanese"] },
  { value: "ko-KR-SunHiNeural", label: "SunHi · 韩语女声 (ko-KR-SunHiNeural)", keywords: ["ko", "kr", "sunhi", "korean"] },
  { value: "fr-FR-DeniseNeural", label: "Denise · 法语女声 (fr-FR-DeniseNeural)", keywords: ["fr", "french"] },
  { value: "de-DE-KatjaNeural", label: "Katja · 德语女声 (de-DE-KatjaNeural)", keywords: ["de", "german"] },
  { value: "es-ES-ElviraNeural", label: "Elvira · 西班牙语女声 (es-ES-ElviraNeural)", keywords: ["es", "spanish"] },
  { value: "ru-RU-SvetlanaNeural", label: "Svetlana · 俄语女声 (ru-RU-SvetlanaNeural)", keywords: ["ru", "russian"] }
];

var RATE_OPTIONS = [
  { value: "-25%", label: "较慢 (-25%)" },
  { value: "-10%", label: "稍慢 (-10%)" },
  { value: "+0%", label: "正常 (0%)" },
  { value: "+15%", label: "稍快 (+15%)" },
  { value: "+30%", label: "较快 (+30%)" },
  { value: "+50%", label: "快速 (+50%)" }
];

var PITCH_OPTIONS = [
  { value: "-15Hz", label: "较低 (-15Hz)" },
  { value: "-5Hz", label: "稍低 (-5Hz)" },
  { value: "+0Hz", label: "正常 (0Hz)" },
  { value: "+5Hz", label: "稍高 (+5Hz)" },
  { value: "+15Hz", label: "较高 (+15Hz)" }
];

// ---------------------------------------------------------------------------
// Microsoft Edge Sec-MS-GEC v2 token generator (port of rany2/edge-tts drm.py)
// ---------------------------------------------------------------------------
var _SHA256_INITIAL = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
];
var _SHA256_STATE = [
  0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a,
  0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2
];
var _SHA256_SCHEDULE = [
  0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba,
  0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6,
  0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33,
  0xd258b060, 0x72766564
];
var _SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];
var _SHA256_ADJ = 0xc9dc06a7;
var _SHA256_BLOCK_K = _SHA256_K.slice(0, 14).concat([_SHA256_ADJ], _SHA256_K.slice(15));
var _SHA256_S0_ADJ = 0x059c0b80;
var _SHA256_S1_ADJ = 0x000b92c0;
var _CS64_COEFF = [
  [0xe82e91b1, 0xb32700d0], [0x44de24c6, 0x88dff51d],
  [0x3beb65bc, 0x29514038], [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5], [0x314ef5d5, 0x26e55f3c],
  [0xe92491b1, 0x607801c6], [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da], [0xda79fa60, 0x207cc464],
  [0xbed20560, 0x3c3c74f3], [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1], [0xcb49e3c6, 0xc5626167]
];
var _CS64_FACTOR = 0x82893933;
var _CS64_ADJ0 = 0xf2f90b1a;
var _CS64_ADJ1 = 0x0b1a0000;

function rotr(x, n) {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

function rol16(x) {
  return (((x << 16) | (x >>> 16)) >>> 0);
}

function sigma0(x) {
  return (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
}

function sigma1(x) {
  return (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0;
}

function capSigma0(x) {
  return (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0;
}

function capSigma1(x) {
  return (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0;
}

function expandSha256Schedule(w, start) {
  for (var i = start; i < 64; i++) {
    w[i] = (sigma1(w[i - 2]) + w[i - 7] + sigma0(w[i - 15]) + w[i - 16]) >>> 0;
  }
}

function sha256Rounds(state, w, firstRound) {
  var a = state[0], b = state[1], c = state[2], d = state[3];
  var e = state[4], f = state[5], g = state[6], h = state[7];
  var k = firstRound === 14 ? _SHA256_BLOCK_K : _SHA256_K;
  for (var i = firstRound; i < 64; i++) {
    var t1 = (h + capSigma1(e) + ((e & f) ^ ((~e) & g)) + k[i] + w[i]) >>> 0;
    var t2 = (capSigma0(a) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0;
    d = c; c = b; b = a; a = (t1 + t2) >>> 0;
  }
  return [a, b, c, d, e, f, g, h];
}

function sha256Init(bytes) {
  var w = new Array(64);
  for (var z = 0; z < 14; z++) w[z] = 0;
  w[14] = ((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) >>> 0;
  w[15] = ((bytes[3] << 24) | (bytes[4] << 16) | (bytes[5] << 8) | bytes[6]) >>> 0;
  for (var i = 16; i < 30; i++) {
    var val = _SHA256_SCHEDULE[i - 16] >>> 0;
    if (i - 2 >= 14) {
      val = (val + (i === 16 ? ((sigma1(w[i - 2]) ^ _SHA256_S1_ADJ) >>> 0) : sigma1(w[i - 2]))) >>> 0;
    }
    if (i - 7 >= 14) {
      val = (val + w[i - 7]) >>> 0;
    }
    if (i - 15 >= 14) {
      val = (val + (i === 29 ? ((sigma0(w[i - 15]) ^ _SHA256_S0_ADJ) >>> 0) : sigma0(w[i - 15]))) >>> 0;
    }
    w[i] = val >>> 0;
  }
  w[30] = (sigma1(w[28]) + w[23] + sigma0(w[15]) + w[14] + _SHA256_ADJ - _SHA256_K[14]) >>> 0;
  expandSha256Schedule(w, 31);
  var working = sha256Rounds(_SHA256_STATE, w, 14);
  var out = new Array(8);
  for (var j = 0; j < 8; j++) out[j] = (_SHA256_INITIAL[j] + working[j]) >>> 0;
  return out;
}

function edgeSha256Digest(bytes) {
  var len = 57 + bytes.length;
  var tail = bytes.slice(7);
  tail.push(0x80);
  var padCount = ((55 - len) % 64 + 64) % 64;
  for (var p = 0; p < padCount; p++) tail.push(0);
  var bitLen = len * 8;
  var hi = Math.floor(bitLen / 0x100000000) >>> 0;
  var lo = bitLen >>> 0;
  tail.push(
    (hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff,
    (lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff
  );
  var state = sha256Init(bytes.slice(0, 7));
  var w = new Array(64);
  for (var off = 0; off < tail.length; off += 64) {
    for (var j = 0; j < 16; j++) {
      var idx = off + j * 4;
      w[j] = ((tail[idx] << 24) | (tail[idx + 1] << 16) | (tail[idx + 2] << 8) | tail[idx + 3]) >>> 0;
    }
    expandSha256Schedule(w, 16);
    var wk = sha256Rounds(state, w, 0);
    for (var s = 0; s < 8; s++) state[s] = (state[s] + wk[s]) >>> 0;
  }
  var digest = [];
  for (var d = 0; d < 8; d++) {
    digest.push((state[d] >>> 24) & 0xff, (state[d] >>> 16) & 0xff, (state[d] >>> 8) & 0xff, state[d] & 0xff);
  }
  return digest;
}

function wordsLe4Even(bytes) {
  var padded = bytes.slice();
  var rem = (-padded.length % 4 + 4) % 4;
  for (var i = 0; i < rem; i++) padded.push(0);
  var words = [];
  for (var j = 0; j < padded.length; j += 4) {
    words.push((padded[j] | (padded[j + 1] << 8) | (padded[j + 2] << 16) | (padded[j + 3] << 24)) >>> 0);
  }
  if (words.length % 2 !== 0) words.push(0);
  return words;
}

function cs64Digest(bytes, digest) {
  var keyA = ((digest[0] | (digest[1] << 8) | (digest[2] << 16) | (digest[3] << 24)) | 1) >>> 0;
  var keyB = ((digest[4] | (digest[5] << 8) | (digest[6] << 16) | (digest[7] << 24)) | 1) >>> 0;
  var factors = [Math.imul(keyA, _CS64_FACTOR) >>> 0, Math.imul(keyB, _CS64_FACTOR) >>> 0];
  var terms = [];
  var offsets = [];
  for (var c = 0; c < _CS64_COEFF.length; c++) {
    terms.push(Math.imul(_CS64_COEFF[c][0], factors[c % 2]) >>> 0);
    offsets.push(_CS64_COEFF[c][1] >>> 0);
  }
  var words = wordsLe4Even([0].concat(bytes));
  for (var wi = 0; wi < words.length; wi++) {
    var word = words[wi] >>> 0;
    var term = Math.imul(word, wi % 2 === 0 ? keyA : keyB) >>> 0;
    var off = Math.imul(rol16(word), wi % 2 === 0 ? 0xef0569fb : 0xc31713db) >>> 0;
    if (wi === 0) {
      term = (term + Math.imul(_CS64_ADJ0, factors[0])) >>> 0;
      off = (off + _CS64_ADJ1) >>> 0;
    }
    terms.push(term);
    offsets.push(off);
  }
  var swapAcc = 0, swapLast = 0, state = 0, acc = 0;
  for (var i = 0; i < terms.length; i += 2) {
    var x = terms[i], y = terms[i + 1];
    var t = rol16((offsets[i] + x) >>> 0);
    var q = Math.imul(t, 0x76f50f34) >>> 0;
    swapAcc = (swapAcc + Math.imul(rol16(q), 0xc3efea97) + q) >>> 0;

    t = rol16((offsets[i + 1] + y) >>> 0);
    q = Math.imul(t, 0x1881ce3c) >>> 0;
    swapLast = (Math.imul(rol16(q), 0x35bd1ec9) + q) >>> 0;
    swapAcc = (swapAcc + swapLast) >>> 0;

    state = (Math.imul(state, keyA) + x) >>> 0;
    state = Math.imul(rol16(state), 0xcf98b111) >>> 0;
    state = Math.imul(rol16(state), 0x87085b9f) >>> 0;
    state = Math.imul(rol16(state), 0x12ceb96d) >>> 0;
    state = Math.imul(rol16(state), 0x257e1d83) >>> 0;
    acc = (acc + state) >>> 0;

    t = (Math.imul(state, keyB) + y) >>> 0;
    t = Math.imul(rol16(t), 0xa27416f5) >>> 0;
    t = Math.imul(rol16(t), 0xd38396ff) >>> 0;
    state = Math.imul(rol16(Math.imul(rol16(t), 0x7c932b89) >>> 0), 0xbfa49f69) >>> 0;
    acc = (acc + state) >>> 0;
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

function u32LeHexUpper(n) {
  var out = "";
  for (var i = 0; i < 4; i++) {
    var b = (n >>> (i * 8)) & 0xff;
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out.toUpperCase();
}

function bytesHexUpper(bytes) {
  var out = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] & 0xff;
    out += (b < 16 ? "0" : "") + b.toString(16);
  }
  return out.toUpperCase();
}

function generateSecMsGecV2(unixSecOverride) {
  var unixSec = unixSecOverride != null ? Math.floor(unixSecOverride) : Math.floor(Date.now() / 1000);
  var ticks = unixSec + WIN_EPOCH_SEC;
  ticks -= ticks % 300;
  // Append "0000000" as text to avoid float64 overflow past 2^53.
  var str = String(ticks) + "0000000" + TRUSTED_CLIENT_TOKEN;
  var bytes = new Array(str.length);
  for (var i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
  var digest = edgeSha256Digest(bytes);
  var cs = cs64Digest(bytes, digest);
  return u32LeHexUpper(cs[0]) + u32LeHexUpper(cs[1]) + "-" + bytesHexUpper(digest);
}

// ---------------------------------------------------------------------------
// Helpers & Prefs
// ---------------------------------------------------------------------------
function isZh() {
  var l = String((mioclip.context && mioclip.context.language) || "").toLowerCase();
  return !l || l.indexOf("zh") === 0;
}

function tr(zh, en) {
  return isZh() ? zh : en;
}

function loadPrefs() {
  var raw = null;
  try {
    if (mioclip.storage && mioclip.storage.sync) raw = mioclip.storage.sync.get(PREFS_KEY);
  } catch (_) {}
  var s = raw && typeof raw === "object" ? raw : {};
  return {
    engine:
      s.engine === "openai" || s.engine === "system" || s.engine === "mili"
        ? s.engine
        : "edge",
    edgeVoice: typeof s.edgeVoice === "string" && s.edgeVoice.trim() ? s.edgeVoice.trim() : "auto",
    rate: typeof s.rate === "string" && s.rate.trim() ? s.rate.trim() : "+0%",
    pitch: typeof s.pitch === "string" && s.pitch.trim() ? s.pitch.trim() : "+0Hz",
    fallbackSystem: s.fallbackSystem !== false,
    miliVoice:
      s.miliVoice === "linxi" || s.miliVoice === "luchuan" || s.miliVoice === "suqing"
        ? s.miliVoice
        : "suqing",
    miliNonZhFallback: s.miliNonZhFallback === "system" ? "system" : "edge",
    openaiBaseUrl:
      typeof s.openaiBaseUrl === "string" && s.openaiBaseUrl.trim()
        ? s.openaiBaseUrl.trim()
        : DEFAULT_PREFS.openaiBaseUrl,
    openaiModel:
      typeof s.openaiModel === "string" && s.openaiModel.trim()
        ? s.openaiModel.trim()
        : DEFAULT_PREFS.openaiModel,
    openaiVoice:
      typeof s.openaiVoice === "string" && s.openaiVoice.trim()
        ? s.openaiVoice.trim()
        : DEFAULT_PREFS.openaiVoice
  };
}

function savePrefs(prefs) {
  if (!mioclip.storage || !mioclip.storage.sync) return;
  mioclip.storage.sync.set(PREFS_KEY, {
    engine: prefs.engine,
    edgeVoice: prefs.edgeVoice,
    rate: prefs.rate,
    pitch: prefs.pitch,
    fallbackSystem: !!prefs.fallbackSystem,
    miliVoice: prefs.miliVoice || "suqing",
    miliNonZhFallback: prefs.miliNonZhFallback === "system" ? "system" : "edge",
    openaiBaseUrl: prefs.openaiBaseUrl,
    openaiModel: prefs.openaiModel,
    openaiVoice: prefs.openaiVoice
  });
}

function loadApiKey() {
  try {
    if (mioclip.storage && mioclip.storage.secret) {
      return String(mioclip.storage.secret.get("openai_api_key") || "").trim();
    }
  } catch (_) {}
  return "";
}

function saveApiKey(key) {
  if (!mioclip.storage || !mioclip.storage.secret) return;
  var clean = String(key || "").trim();
  if (clean) mioclip.storage.secret.set("openai_api_key", clean);
  else mioclip.storage.secret.remove("openai_api_key");
}

function randomHexUpper(byteLen) {
  if (mioclip.crypto && typeof mioclip.crypto.randomBytes === "function") {
    return String(mioclip.crypto.randomBytes(byteLen, "hex")).toUpperCase();
  }
  var hex = "0123456789ABCDEF";
  var out = "";
  for (var i = 0; i < byteLen * 2; i++) out += hex[Math.floor(Math.random() * 16)];
  return out;
}

function connectId() {
  if (mioclip.crypto && typeof mioclip.crypto.uuid === "function") {
    return String(mioclip.crypto.uuid()).replace(/-/g, "").toLowerCase();
  }
  return randomHexUpper(16).toLowerCase();
}

function edgeTimestamp() {
  var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var d = new Date();
  var pad = function (n) { return n < 10 ? "0" + n : String(n); };
  return (
    days[d.getUTCDay()] + " " +
    months[d.getUTCMonth()] + " " +
    pad(d.getUTCDate()) + " " +
    d.getUTCFullYear() + " " +
    pad(d.getUTCHours()) + ":" +
    pad(d.getUTCMinutes()) + ":" +
    pad(d.getUTCSeconds()) + " GMT+0000 (Coordinated Universal Time)"
  );
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function detectVoiceForText(text, langHint) {
  var l = String(langHint || "").toLowerCase();
  if (l.indexOf("ja") === 0) return "ja-JP-NanamiNeural";
  if (l.indexOf("ko") === 0) return "ko-KR-SunHiNeural";
  if (l.indexOf("zh-tw") === 0 || l.indexOf("zh-hant") === 0) return "zh-TW-HsiaoChenNeural";
  if (l.indexOf("zh-hk") === 0) return "zh-HK-HiuMaanNeural";
  if (l.indexOf("zh") === 0) return "zh-CN-XiaoxiaoNeural";
  if (l.indexOf("fr") === 0) return "fr-FR-DeniseNeural";
  if (l.indexOf("de") === 0) return "de-DE-KatjaNeural";
  if (l.indexOf("es") === 0) return "es-ES-ElviraNeural";
  if (l.indexOf("ru") === 0) return "ru-RU-SvetlanaNeural";
  if (l.indexOf("en-gb") === 0) return "en-GB-SoniaNeural";
  if (l.indexOf("en") === 0) return "en-US-JennyNeural";
  if (/[\u3040-\u30ff]/.test(text)) return "ja-JP-NanamiNeural";
  if (/[\uac00-\ud7af]/.test(text)) return "ko-KR-SunHiNeural";
  if (/[\u4e00-\u9fff]/.test(text)) return "zh-CN-XiaoxiaoNeural";
  return "en-US-JennyNeural";
}

function resolveEdgeVoice(prefs, text, langHint) {
  if (prefs.edgeVoice && prefs.edgeVoice !== "auto") return prefs.edgeVoice;
  return detectVoiceForText(text, langHint);
}

// ---------------------------------------------------------------------------
// Synthesizers
// ---------------------------------------------------------------------------
async function synthesizeEdge(text, prefs, langHint) {
  if (!mioclip.net || typeof mioclip.net.wsConnect !== "function") {
    throw new Error(tr("请升级 MioClip 至支持 WebSocket 的 0.7.0 版本", "Please upgrade MioClip to 0.7.0 with WebSocket support"));
  }
  var voice = resolveEdgeVoice(prefs, text, langHint);
  var url =
    EDGE_WSS_BASE +
    "?TrustedClientToken=" + TRUSTED_CLIENT_TOKEN +
    "&ConnectionId=" + connectId() +
    "&Sec-MS-GEC=" + generateSecMsGecV2() +
    "&Sec-MS-GEC-Version=" + SEC_MS_GEC_VERSION;

  var ws = await mioclip.net.wsConnect(url, {
    timeout: 12000,
    headers: {
      Pragma: "no-cache",
      "Cache-Control": "no-cache",
      Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
      "User-Agent": EDGE_UA,
      "Accept-Language": "en-US,en;q=0.9",
      Cookie: "muid=" + randomHexUpper(16) + ";"
    }
  });

  var audioParts = [];
  var totalBytes = 0;
  try {
    var ts = edgeTimestamp();
    var speechCfg =
      "X-Timestamp:" + ts + "\r\n" +
      "Content-Type:application/json; charset=utf-8\r\n" +
      "Path:speech.config\r\n\r\n" +
      '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n';
    await ws.send(speechCfg);

    var safeText = escapeXml(text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, " "));
    var ssml =
      "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
      "<voice name='" + voice + "'>" +
      "<prosody pitch='" + prefs.pitch + "' rate='" + prefs.rate + "' volume='+0%'>" +
      safeText +
      "</prosody></voice></speak>";
    var ssmlMsg =
      "X-RequestId:" + connectId() + "\r\n" +
      "Content-Type:application/ssml+xml\r\n" +
      "X-Timestamp:" + ts + "Z\r\n" +
      "Path:ssml\r\n\r\n" +
      ssml;
    await ws.send(ssmlMsg);

    for (var i = 0; i < 400; i++) {
      var msg = await ws.recv(15000);
      if (!msg || msg.type === "close") break;
      if (msg.type === "text") {
        if (String(msg.data || "").indexOf("Path:turn.end") >= 0) break;
      } else if (msg.type === "binary" && msg.data) {
        var binStr = atob(msg.data);
        if (binStr.length >= 2) {
          var hdrLen = ((binStr.charCodeAt(0) & 0xff) << 8) | (binStr.charCodeAt(1) & 0xff);
          if (2 + hdrLen <= binStr.length) {
            var hdr = binStr.slice(2, 2 + hdrLen);
            if (hdr.indexOf("Path:audio") >= 0) {
              var chunk = binStr.slice(2 + hdrLen);
              if (chunk.length > 0) {
                audioParts.push(chunk);
                totalBytes += chunk.length;
              }
            }
          }
        }
      }
    }
  } finally {
    try { await ws.close(); } catch (_) {}
  }

  if (totalBytes === 0) {
    throw new Error(tr("Edge TTS 未返回音频数据", "Edge TTS returned no audio data"));
  }
  return {
    engine: "edge",
    voice: voice,
    bytes: totalBytes,
    base64: btoa(audioParts.join(""))
  };
}

function resolveOpenAiSpeechUrl(baseUrl) {
  var b = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!b) return "https://api.openai.com/v1/audio/speech";
  if (/\/audio\/speech$/i.test(b)) return b;
  if (/\/v1$/i.test(b)) return b + "/audio/speech";
  return b + "/v1/audio/speech";
}

async function synthesizeOpenAi(text, prefs) {
  var apiKey = loadApiKey();
  var headers = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = "Bearer " + apiKey;
  var resp = await mioclip.fetch(resolveOpenAiSpeechUrl(prefs.openaiBaseUrl), {
    method: "POST",
    responseType: "base64",
    timeout: 25000,
    headers: headers,
    body: JSON.stringify({
      model: prefs.openaiModel || "tts-1",
      voice: prefs.openaiVoice || "alloy",
      input: text,
      response_format: "mp3"
    })
  });
  if (!resp.ok) {
    throw new Error("TTS API HTTP " + resp.status);
  }
  var b64 = String(resp.text() || "").trim();
  if (!b64) throw new Error(tr("TTS API 返回空音频", "TTS API returned empty audio"));
  var pad = b64.endsWith("==") ? 2 : (b64.endsWith("=") ? 1 : 0);
  var bytes = Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
  return {
    engine: "openai",
    voice: prefs.openaiVoice || "alloy",
    bytes: bytes,
    base64: b64
  };
}

function isWindowsOs() {
  var os = String((mioclip.context && mioclip.context.platform) || "").toLowerCase();
  if (os) return os.indexOf("win") >= 0;
  var d = String((mioclip.context && mioclip.context.dataDir) || "");
  return /^[a-zA-Z]:[\\/]/.test(d);
}

function joinPath(a, b) {
  var sep = isWindowsOs() ? "\\" : "/";
  var left = String(a || "").replace(/[\\/]+$/, "");
  var right = String(b || "").replace(/^[\\/]+/, "");
  if (!left) return right;
  if (!right) return left;
  return left + sep + right;
}

function safeExists(p) {
  if (!p || !mioclip.fs || typeof mioclip.fs.exists !== "function") return false;
  try {
    return !!mioclip.fs.exists(p);
  } catch (_) {
    return false;
  }
}

function safeFileReady(p) {
  if (!safeExists(p)) return false;
  if (mioclip.fs && typeof mioclip.fs.stat === "function") {
    try {
      var st = mioclip.fs.stat(p);
      return !!(st && st.isFile && Number(st.size) > 0);
    } catch (_) {
      return false;
    }
  }
  return true;
}

function formatMB(bytes) {
  var n = Number(bytes) || 0;
  return (n / (1024 * 1024)).toFixed(1) + " MB";
}

function getMiliRoot() {
  var dataDir = String((mioclip.context && mioclip.context.dataDir) || "");
  return dataDir ? joinPath(dataDir, "mili-tts") : "";
}

function getMiliModelsDir() {
  var root = getMiliRoot();
  return root ? joinPath(root, "models") : "";
}

function getMiliCacheDir() {
  var cacheDir = String((mioclip.context && mioclip.context.cacheDir) || "");
  return cacheDir ? joinPath(cacheDir, "mili-tts") : "";
}

function getMiliCliPath() {
  var root = getMiliRoot();
  if (!root) return "";
  return joinPath(root, isWindowsOs() ? "mili-tts-cli.exe" : "mili-tts-cli");
}

function getMiliCliAssetName() {
  var p = String((mioclip.context && mioclip.context.platform) || "").toLowerCase();
  if (p.indexOf("mac") >= 0 || p.indexOf("darwin") >= 0) {
    return "mili-tts-cli-macos-arm64.zip";
  }
  if (p.indexOf("linux") >= 0) {
    return "mili-tts-cli-linux-x64.zip";
  }
  return isWindowsOs() ? "mili-tts-cli-windows-x64.zip" : "mili-tts-cli-linux-x64.zip";
}

function getMiliVoiceSpec(voiceId) {
  for (var i = 0; i < MILI_VOICES.length; i++) {
    if (MILI_VOICES[i].id === voiceId) return MILI_VOICES[i];
  }
  return MILI_VOICES[0];
}

function isMiliCliInstalled() {
  return safeFileReady(getMiliCliPath());
}

function isMiliYomiInstalled() {
  var dir = getMiliModelsDir();
  return !!dir && safeFileReady(joinPath(dir, MILI_YOMI_FILE));
}

function isMiliVoiceInstalled(voiceId) {
  var dir = getMiliModelsDir();
  var spec = getMiliVoiceSpec(voiceId);
  return !!dir && safeFileReady(joinPath(dir, spec.file));
}

function cleanupDeprecatedMiliAfterReady(versions) {
  var result = { totalRemoved: 0 };
  if (!isMiliCliInstalled()) return result;

  var root = getMiliRoot();
  var keepExe = (isWindowsOs() ? "mili-tts-cli.exe" : "mili-tts-cli").toLowerCase();
  if (root && safeExists(root) && mioclip.fs && typeof mioclip.fs.readDir === "function") {
    try {
      var rootEntries = mioclip.fs.readDir(root) || [];
      for (var ri = 0; ri < rootEntries.length; ri++) {
        var re = rootEntries[ri];
        if (!re || !re.path || re.isDir) continue;
        var rName = String(re.name || "").toLowerCase();
        if (rName === keepExe) continue;
        try {
          if (mioclip.fs.remove(re.path)) result.totalRemoved++;
        } catch (_) {}
      }
    } catch (_) {}
  }

  var modelsDir = getMiliModelsDir();
  if (modelsDir && safeExists(modelsDir) && mioclip.fs && typeof mioclip.fs.readDir === "function") {
    var allowed = {};
    allowed[MILI_YOMI_FILE.toLowerCase()] = true;
    for (var ai = 0; ai < MILI_VOICES.length; ai++) {
      allowed[String(MILI_VOICES[ai].file || "").toLowerCase()] = true;
    }
    try {
      var modelEntries = mioclip.fs.readDir(modelsDir) || [];
      for (var mi = 0; mi < modelEntries.length; mi++) {
        var me = modelEntries[mi];
        if (!me || !me.path || me.isDir) continue;
        var mName = String(me.name || "").toLowerCase();
        if (allowed[mName]) continue;
        try {
          if (mioclip.fs.remove(me.path)) result.totalRemoved++;
        } catch (_) {}
      }
    } catch (_) {}
  }

  if (versions && versions.voices && typeof versions.voices === "object") {
    var validVoices = {};
    for (var vi = 0; vi < MILI_VOICES.length; vi++) {
      validVoices[MILI_VOICES[vi].id] = true;
    }
    var pruned = false;
    var vKeys = Object.keys(versions.voices);
    for (var ki = 0; ki < vKeys.length; ki++) {
      if (!validVoices[vKeys[ki]]) {
        delete versions.voices[vKeys[ki]];
        pruned = true;
      }
    }
    if (pruned) saveMiliVersions(versions);
  }

  return result;
}

function isMiliReady(voiceId) {
  return isMiliCliInstalled() && isMiliVoiceInstalled(voiceId);
}

function loadMiliVersions() {
  var fallback = { cliTag: "", yomiVersion: "", voices: {} };
  try {
    if (!mioclip.storage || typeof mioclip.storage.get !== "function") return fallback;
    var raw = mioclip.storage.get(MILI_VERSIONS_KEY);
    if (!raw || typeof raw !== "object") return fallback;
    return {
      cliTag: typeof raw.cliTag === "string" ? raw.cliTag : "",
      yomiVersion: typeof raw.yomiVersion === "string" ? raw.yomiVersion : "",
      voices: raw.voices && typeof raw.voices === "object" && !Array.isArray(raw.voices)
        ? Object.assign({}, raw.voices)
        : {}
    };
  } catch (_) {
    return fallback;
  }
}

function saveMiliVersions(v) {
  try {
    if (!mioclip.storage || typeof mioclip.storage.set !== "function") return;
    mioclip.storage.set(MILI_VERSIONS_KEY, {
      cliTag: typeof v.cliTag === "string" ? v.cliTag : "",
      yomiVersion: typeof v.yomiVersion === "string" ? v.yomiVersion : "",
      voices: v.voices && typeof v.voices === "object" ? v.voices : {}
    });
  } catch (_) {}
}

function isMiliCliUpToDate(v) {
  return isMiliCliInstalled() && v.cliTag === MILI_CLI_RELEASE_TAG;
}

function isMiliYomiUpToDate(v) {
  return isMiliYomiInstalled() && v.yomiVersion === MILI_MODEL_VERSION;
}

function isMiliVoiceUpToDate(voiceId, v) {
  return isMiliVoiceInstalled(voiceId) && !!(v.voices && v.voices[voiceId] === MILI_MODEL_VERSION);
}

function rateToMiliSpeed(rateStr) {
  var m = String(rateStr || "").match(/([+-]?\d+)\s*%/);
  var pct = m ? Number(m[1]) : 0;
  var speed = 1 + pct / 100;
  return Math.max(0.5, Math.min(2.0, Number(speed.toFixed(2))));
}

function pitchToMiliSemitones(pitchStr) {
  var m = String(pitchStr || "").match(/([+-]?\d+)\s*Hz/i);
  var hz = m ? Number(m[1]) : 0;
  var semi = hz / 6;
  return Math.max(-6.0, Math.min(6.0, Number(semi.toFixed(2))));
}

function pruneOldMiliWavs(cacheDir) {
  if (!cacheDir || !mioclip.fs || typeof mioclip.fs.readDir !== "function") return;
  try {
    var items = mioclip.fs.readDir(cacheDir) || [];
    var wavs = [];
    for (var i = 0; i < items.length; i++) {
      var name = typeof items[i] === "string" ? items[i] : (items[i] && items[i].name) || "";
      if (/^mili-\d+\.wav$/.test(name)) wavs.push(name);
    }
    wavs.sort();
    while (wavs.length > 5) {
      var old = wavs.shift();
      try { mioclip.fs.remove(joinPath(cacheDir, old)); } catch (_) {}
    }
  } catch (_) {}
}

function synthesizeMili(text, prefs, includeBase64) {
  var cliPath = getMiliCliPath();
  if (!isMiliCliInstalled()) {
    throw new Error(
      tr(
        "Mili-TTS 运行时未安装（请将 mili-tts-cli 放入数据目录 mili-tts/）",
        "Mili-TTS CLI binary is not installed in dataDir/mili-tts/"
      )
    );
  }
  var spec = getMiliVoiceSpec(prefs.miliVoice);
  var modelsDir = getMiliModelsDir();
  var modelPath = joinPath(modelsDir, spec.file);
  if (!safeExists(modelPath)) {
    throw new Error(
      tr(
        "音色模型未下载，请在设置中点击「下载模型」",
        "Voice model not downloaded. Click Download in Settings."
      )
    );
  }
  var cacheDir = getMiliCacheDir() || modelsDir;
  pruneOldMiliWavs(cacheDir);
  var wavPath = joinPath(cacheDir, "mili-" + Date.now() + ".wav");
  var args = [
    "--model", modelPath,
    "--speed", String(rateToMiliSpeed(prefs.rate)),
    "--pitch", String(pitchToMiliSemitones(prefs.pitch)),
    "--out", wavPath
  ];
  var yomiPath = joinPath(modelsDir, MILI_YOMI_FILE);
  if (safeExists(yomiPath)) {
    args.push("--yomi", yomiPath);
  }

  var runRes = mioclip.run(cliPath, args, {
    stdin: text,
    hideWindow: true,
    timeout: 20000
  });
  if (!runRes || runRes.code !== 0) {
    var errDetail = String((runRes && runRes.stderr) || "").trim().slice(0, 180);
    throw new Error(
      tr(
        "Mili-TTS 合成失败（code=" + (runRes ? runRes.code : -1) + "）：" + errDetail,
        "Mili-TTS synthesis failed (code=" + (runRes ? runRes.code : -1) + "): " + errDetail
      )
    );
  }
  if (!safeExists(wavPath)) {
    throw new Error(tr("Mili-TTS 未生成音频文件", "Mili-TTS produced no WAV file"));
  }
  var bytes = 0;
  try {
    var st = mioclip.fs.stat(wavPath);
    if (st && typeof st.size === "number") bytes = st.size;
  } catch (_) {}
  var out = {
    engine: "mili",
    voice: spec.id,
    bytes: bytes,
    wavPath: wavPath
  };
  if (includeBase64 && mioclip.fs && typeof mioclip.fs.readBase64 === "function") {
    out.base64 = mioclip.fs.readBase64(wavPath);
  }
  return out;
}

function patchMiliDownloadProgress(value, label, statusText, disableBtn) {
  var ops = [
    {
      op: "patchNode",
      id: "miliDlProgress",
      patch: { hidden: false, value: Math.max(0, Math.min(1, value)), label: label }
    },
    { op: "patchNode", id: "miliDlStatus", patch: { text: statusText } }
  ];
  if (typeof disableBtn === "boolean") {
    ops.push({ op: "patchNode", id: "btnDownloadMili", patch: { disabled: disableBtn } });
  }
  try {
    mioclip.patchUI(ops, { mode: "atomic" });
  } catch (_) {}
}

async function downloadMiliModelFile(fileName, destPath, label, taskIdx, totalTasks) {
  var baseFrac = taskIdx / totalTasks;
  var stepSpan = 1 / totalTasks;
  var dlRes = await mioclip.download(MILI_MODEL_BASE_URL + "/" + fileName, destPath, {
    useMirror: true,
    threads: 1,
    idleTimeout: 10000,
    timeout: 60000,
    overwrite: true,
    onProgress: function (p) {
      var inner = p && typeof p.percent === "number" ? p.percent / 100 : 0;
      var totalFrac = baseFrac + inner * stepSpan;
      var detail =
        p && p.total
          ? formatMB(p.loaded) + " / " + formatMB(p.total) + " (" + Math.round(p.percent || 0) + "%)"
          : (p && p.loaded ? formatMB(p.loaded) : "");
      patchMiliDownloadProgress(
        totalFrac,
        (taskIdx + 1) + "/" + totalTasks + " · " + Math.round(totalFrac * 100) + "%",
        tr("正在下载 " + label + " " + detail, "Downloading " + label + " " + detail),
        true
      );
    }
  });
  if (!dlRes || !dlRes.ok) {
    throw new Error(label + ": " + ((dlRes && dlRes.error) || ("HTTP " + (dlRes ? dlRes.status : 0))));
  }
  return true;
}

async function downloadMiliCliArchive(task, taskIdx, totalTasks) {
  var baseFrac = taskIdx / totalTasks;
  var stepSpan = 1 / totalTasks;
  var cacheDir = getMiliCacheDir() || getMiliRoot();
  var zipPath = joinPath(cacheDir, task.asset);
  var dlRes = await mioclip.download(task.url, zipPath, {
    useMirror: true,
    threads: 1,
    idleTimeout: 10000,
    timeout: 60000,
    overwrite: true,
    onProgress: function (p) {
      var inner = p && typeof p.percent === "number" ? p.percent / 100 : 0;
      var totalFrac = baseFrac + inner * stepSpan * 0.9;
      var detail =
        p && p.total
          ? formatMB(p.loaded) + " / " + formatMB(p.total) + " (" + Math.round(p.percent || 0) + "%)"
          : (p && p.loaded ? formatMB(p.loaded) : "");
      patchMiliDownloadProgress(
        totalFrac,
        (taskIdx + 1) + "/" + totalTasks + " · " + Math.round(totalFrac * 100) + "%",
        tr("正在下载 " + task.label + " " + detail, "Downloading " + task.label + " " + detail),
        true
      );
    }
  });
  if (!dlRes || !dlRes.ok) {
    throw new Error(task.label + ": " + ((dlRes && dlRes.error) || ("HTTP " + (dlRes ? dlRes.status : 0))));
  }
  patchMiliDownloadProgress(
    baseFrac + stepSpan * 0.94,
    (taskIdx + 1) + "/" + totalTasks + " · " + tr("解压中…", "Extracting…"),
    tr("正在解压 " + task.label + "…", "Extracting " + task.label + "…"),
    true
  );
  mioclip.archive.unzip(zipPath, getMiliRoot(), { overwrite: true });
  try { mioclip.fs.remove(zipPath); } catch (_) {}
  if (!isWindowsOs() && typeof mioclip.run === "function") {
    try {
      mioclip.run("chmod", ["+x", getMiliCliPath()], { hideWindow: true, timeout: 5000 });
    } catch (_) {}
  }
  if (!isMiliCliInstalled()) {
    throw new Error(
      tr(
        "已解压但未找到 mili-tts-cli 可执行文件",
        "Extracted archive did not contain mili-tts-cli binary"
      )
    );
  }
}

async function handleDownloadMiliModels(prefs) {
  if (!mioclip.download) {
    mioclip.toast(tr("需要 MioClip 0.7.0+ 支持模型下载", "Requires MioClip 0.7.0+ for model download"), "error");
    return;
  }
  var modelsDir = getMiliModelsDir();
  if (!modelsDir) {
    mioclip.toast(tr("无法定位扩展数据目录", "Missing extension dataDir"), "error");
    return;
  }
  var spec = getMiliVoiceSpec(prefs.miliVoice);
  var versions = loadMiliVersions();
  var tasks = [];
  if (!isMiliCliUpToDate(versions)) {
    if (!mioclip.archive || typeof mioclip.archive.unzip !== "function") {
      mioclip.toast(
        tr("需要 MioClip 0.7.0+ 支持解压运行时", "Requires MioClip 0.7.0+ with archive.unzip"),
        "error"
      );
      return;
    }
    var asset = getMiliCliAssetName();
    tasks.push({
      kind: "cli",
      asset: asset,
      url: MILI_CLI_BASE_URL + "/" + asset,
      label: tr("Mili-TTS 运行时 (CLI)", "Mili-TTS CLI Runtime")
    });
  }
  if (!isMiliYomiUpToDate(versions)) {
    tasks.push({ kind: "yomi", file: MILI_YOMI_FILE, label: tr("多音字前端 (mili-yomi-zh)", "Polyphone frontend") });
  }
  if (!isMiliVoiceUpToDate(spec.id, versions)) {
    tasks.push({ kind: "voice", voiceId: spec.id, file: spec.file, label: tr(spec.labelZh, spec.labelEn) });
  }
  if (tasks.length === 0) {
    var cleanedIdle = cleanupDeprecatedMiliAfterReady(versions);
    var idleNote = cleanedIdle.totalRemoved > 0
      ? tr("（已自动清理 " + cleanedIdle.totalRemoved + " 个废弃文件）", " (cleaned " + cleanedIdle.totalRemoved + " obsolete file(s))")
      : "";
    mioclip.toast(tr("运行时与当前音色模型均已是最新" + idleNote, "Runtime and selected voice model are up to date" + idleNote));
    mioclip.showUI(buildSettingsDoc(prefs));
    return;
  }
  patchMiliDownloadProgress(
    0.02,
    tr("准备下载…", "Preparing…"),
    tr("开始下载 " + tasks.length + " 项资源…", "Downloading " + tasks.length + " item(s)…"),
    true
  );
  try {
    for (var i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.kind === "cli") {
        await downloadMiliCliArchive(t, i, tasks.length);
        versions.cliTag = MILI_CLI_RELEASE_TAG;
        saveMiliVersions(versions);
      } else {
        await downloadMiliModelFile(
          t.file,
          joinPath(modelsDir, t.file),
          t.label,
          i,
          tasks.length
        );
        if (t.kind === "yomi") {
          versions.yomiVersion = MILI_MODEL_VERSION;
        } else {
          versions.voices[t.voiceId] = MILI_MODEL_VERSION;
        }
        saveMiliVersions(versions);
      }
    }
    var cleaned = (isMiliCliInstalled() && isMiliVoiceInstalled(spec.id))
      ? cleanupDeprecatedMiliAfterReady(versions)
      : { totalRemoved: 0 };
    var cleanNote = cleaned.totalRemoved > 0
      ? tr("（已自动清理 " + cleaned.totalRemoved + " 个废弃文件）", " (cleaned " + cleaned.totalRemoved + " obsolete file(s))")
      : "";
    mioclip.toast(tr("Mili-TTS 运行时与模型已就绪" + cleanNote, "Mili-TTS runtime and models are ready" + cleanNote), { tone: "success", durationMs: 2000 });
    mioclip.showUI(buildSettingsDoc(prefs));
  } catch (err) {
    var msg = String((err && err.message) || err);
    patchMiliDownloadProgress(0, tr("下载失败", "Failed"), msg, false);
    mioclip.toast(tr("下载失败：" + msg, "Download failed: " + msg), "error");
  }
}

function handleDeleteMiliModels(prefs) {
  var modelsDir = getMiliModelsDir();
  if (!modelsDir || !mioclip.fs || typeof mioclip.fs.remove !== "function") return;
  var removed = 0;
  var targets = [MILI_YOMI_FILE];
  for (var i = 0; i < MILI_VOICES.length; i++) targets.push(MILI_VOICES[i].file);
  for (var j = 0; j < targets.length; j++) {
    var p = joinPath(modelsDir, targets[j]);
    if (safeExists(p)) {
      try {
        mioclip.fs.remove(p);
        removed++;
      } catch (_) {}
    }
  }
  var versions = loadMiliVersions();
  versions.yomiVersion = "";
  versions.voices = {};
  saveMiliVersions(versions);
  mioclip.toast(
    removed > 0
      ? tr("已清理 " + removed + " 个 Mili-TTS 模型文件（保留 CLI）", "Removed " + removed + " model file(s) (CLI kept)")
      : tr("没有可清理的模型文件", "No model files to remove")
  );
  mioclip.showUI(buildSettingsDoc(prefs));
}

async function speakTextWithPrefs(rawText, opts) {
  var text = String(rawText || "").trim().slice(0, MAX_SPEAK_CHARS);
  if (!text) return { ok: false, error: tr("没有可朗读的文本", "No text to speak") };

  var o = opts && typeof opts === "object" ? opts : {};
  var shouldPlay = o.play !== false;
  var langHint = o.lang || "";
  var prefs = loadPrefs();
  var engine = o.engine || prefs.engine;

  if (engine === "mili") {
    var hasCjk = /[\u4e00-\u9fff]/.test(text);
    if (!hasCjk) {
      engine = prefs.miliNonZhFallback === "system" ? "system" : "edge";
    }
  }

  if (engine === "system") {
    if (!shouldPlay) return { ok: true, engine: "system", voice: "system", bytes: 0 };
    var sysRes = mioclip.audio.speak(text, { lang: langHint });
    return { ok: !!(sysRes && sysRes.ok), engine: "system", voice: "system", bytes: 0, error: sysRes && sysRes.error };
  }

  if (engine === "mili") {
    try {
      var miliSynth = synthesizeMili(text, prefs, !!o.includeBase64);
      if (shouldPlay) {
        var miliPlay = mioclip.audio.play(miliSynth.wavPath);
        if (!miliPlay || !miliPlay.ok) {
          throw new Error((miliPlay && miliPlay.error) || tr("音频播放失败", "Audio playback failed"));
        }
      }
      var miliOut = { ok: true, engine: "mili", voice: miliSynth.voice, bytes: miliSynth.bytes };
      if (o.includeBase64 && miliSynth.base64) miliOut.base64 = miliSynth.base64;
      return miliOut;
    } catch (miliErr) {
      var miliMsg = String((miliErr && miliErr.message) || miliErr);
      if (shouldPlay && prefs.fallbackSystem) {
        var miliFb = mioclip.audio.speak(text, { lang: langHint });
        if (miliFb && miliFb.ok) {
          var miliBrief = miliMsg.length > 60 ? miliMsg.slice(0, 60) + "…" : miliMsg;
          mioclip.toast(
            tr("离线语音失败（" + miliBrief + "），已切换系统朗读", "Mili-TTS failed (" + miliBrief + "), fell back to system TTS"),
            "warning"
          );
          return { ok: true, engine: "system", voice: "system", bytes: 0, fallbackReason: miliMsg };
        }
      }
      return { ok: false, engine: "mili", error: miliMsg };
    }
  }

  try {
    var synth = engine === "openai"
      ? await synthesizeOpenAi(text, prefs)
      : await synthesizeEdge(text, prefs, langHint);
    if (shouldPlay) {
      var playRes = mioclip.audio.playBase64(synth.base64, "mp3");
      if (!playRes || !playRes.ok) {
        throw new Error((playRes && playRes.error) || tr("音频播放失败", "Audio playback failed"));
      }
    }
    var out = { ok: true, engine: synth.engine, voice: synth.voice, bytes: synth.bytes };
    if (o.includeBase64) out.base64 = synth.base64;
    return out;
  } catch (err) {
    var msg = String((err && err.message) || err);
    if (shouldPlay && prefs.fallbackSystem) {
      var fb = mioclip.audio.speak(text, { lang: langHint });
      if (fb && fb.ok) {
        var brief = msg.length > 60 ? msg.slice(0, 60) + "…" : msg;
        mioclip.toast(
          tr("在线语音失败（" + brief + "），已切换系统朗读", "Online voice failed (" + brief + "), fell back to system TTS"),
          "warning"
        );
        return { ok: true, engine: "system", voice: "system", bytes: 0, fallbackReason: msg };
      }
    }
    return { ok: false, engine: engine, error: msg };
  }
}

// ---------------------------------------------------------------------------
// Settings UI
// ---------------------------------------------------------------------------
function buildSettingsDoc(prefs) {
  var ui = mioclip.ui;
  var isOpenAi = prefs.engine === "openai";
  var isEdge = prefs.engine === "edge";
  var isMili = prefs.engine === "mili";
  var apiKey = loadApiKey();

  var blocks = [
    ui.col([
      ui.text(tr("语音引擎", "Voice Engine"), { size: "xs", tone: "muted" }),
      ui.select("cfgEngine", prefs.engine, [
        { value: "edge", label: tr("微软 Edge 神经语音（免费免 Key · 推荐）", "Microsoft Edge Neural (Free · Recommended)") },
        { value: "mili", label: tr("Mili-TTS 离线中文神经语音（约 6.7 MB · 免费免网）", "Mili-TTS Offline Mandarin Neural (~6.7 MB)") },
        { value: "openai", label: tr("OpenAI 兼容接口（如 OpenAI / 硅基流动 CosyVoice）", "OpenAI-compatible API (OpenAI / SiliconFlow)") },
        { value: "system", label: tr("系统离线语音（免网络）", "System Offline TTS") }
      ], { on: { change: { action: "saveSettings" } } })
    ], { gap: "xs" })
  ];

  if (isMili) {
    var versions = loadMiliVersions();
    var cliOk = isMiliCliInstalled();
    var yomiOk = isMiliYomiInstalled();
    var curVoiceOk = isMiliVoiceInstalled(prefs.miliVoice);
    var cliUpToDate = isMiliCliUpToDate(versions);
    var yomiUpToDate = isMiliYomiUpToDate(versions);
    var curVoiceUpToDate = isMiliVoiceUpToDate(prefs.miliVoice, versions);
    var miliOptions = [];
    for (var mi = 0; mi < MILI_VOICES.length; mi++) {
      var mv = MILI_VOICES[mi];
      var mark = isMiliVoiceInstalled(mv.id)
        ? (isMiliVoiceUpToDate(mv.id, versions) ? " ✓" : tr("（可更新）", " (update)"))
        : tr("（未下载）", " (not downloaded)");
      miliOptions.push({ value: mv.id, label: tr(mv.labelZh, mv.labelEn) + mark });
    }
    var allInstalled = cliOk && yomiOk && curVoiceOk;
    var allUpToDate = cliUpToDate && yomiUpToDate && curVoiceUpToDate;
    var cliNeedsUpd = cliOk && !cliUpToDate;
    var modelMissing = !yomiOk || !curVoiceOk;
    var modelNeedsUpd = (yomiOk && !yomiUpToDate) || (curVoiceOk && !curVoiceUpToDate);
    var statusLabel;
    if (!cliOk && modelMissing) {
      statusLabel = tr(
        "未安装 Mili-TTS 运行时与模型，点击下方按钮一键下载（约 8.5 MB）",
        "Mili-TTS runtime and models not installed. Click below to download (~8.5 MB)."
      );
    } else if (allUpToDate) {
      statusLabel = tr(
        "✓ 已是最新 · 运行时 " + MILI_CLI_RELEASE_TAG + " · 模型 " + MILI_MODEL_VERSION,
        "✓ Up to date · CLI " + MILI_CLI_RELEASE_TAG + " · Model " + MILI_MODEL_VERSION
      );
    } else if (cliNeedsUpd && modelNeedsUpd) {
      statusLabel = tr(
        "检测到运行时 (" + MILI_CLI_RELEASE_TAG + ") 与模型 (" + MILI_MODEL_VERSION + ") 更新，可一键更新",
        "Updates available: CLI (" + MILI_CLI_RELEASE_TAG + ") & Model (" + MILI_MODEL_VERSION + ")"
      );
    } else if (!cliOk) {
      statusLabel = tr(
        "未安装 Mili-TTS 运行时 (" + MILI_CLI_RELEASE_TAG + ")，点击下方按钮下载",
        "Mili-TTS runtime (" + MILI_CLI_RELEASE_TAG + ") not installed. Click below to download."
      );
    } else if (cliNeedsUpd) {
      statusLabel = tr(
        "检测到运行时新版本 (" + MILI_CLI_RELEASE_TAG + ")，更新不会重下模型",
        "Runtime update available (" + MILI_CLI_RELEASE_TAG + "); models will be kept."
      );
    } else if (modelMissing) {
      statusLabel = tr(
        "当前音色或前端尚未下载（约 4.8–6.7 MB），点击下方按钮下载",
        "Selected voice or frontend not downloaded (~4.8–6.7 MB)."
      );
    } else {
      statusLabel = tr(
        "检测到模型新版本 (" + MILI_MODEL_VERSION + ")，更新不会重下运行时",
        "Model update available (" + MILI_MODEL_VERSION + "); runtime will be kept."
      );
    }

    var btnLabel;
    if (!cliOk && modelMissing) {
      btnLabel = tr("下载运行时与模型", "Download Runtime & Models");
    } else if (allUpToDate) {
      btnLabel = tr("已是最新", "Up to date");
    } else if (cliNeedsUpd && modelNeedsUpd) {
      btnLabel = tr("更新运行时与模型", "Update Runtime & Models");
    } else if (!cliOk) {
      btnLabel = tr("下载运行时", "Download Runtime");
    } else if (cliNeedsUpd) {
      btnLabel = tr("更新运行时 (" + MILI_CLI_RELEASE_TAG + ")", "Update Runtime (" + MILI_CLI_RELEASE_TAG + ")");
    } else if (modelNeedsUpd && !modelMissing) {
      btnLabel = tr("更新模型 (" + MILI_MODEL_VERSION + ")", "Update Models (" + MILI_MODEL_VERSION + ")");
    } else {
      btnLabel = tr("下载所选音色", "Download Voice");
    }
    blocks.push(
      ui.col([
        ui.text(tr("中文音色", "Mandarin Voice"), { size: "xs", tone: "muted" }),
        ui.select("cfgMiliVoice", prefs.miliVoice, miliOptions, {
          on: { change: { action: "saveSettings" } }
        })
      ], { gap: "xs" }),
      ui.row([
        ui.col([
          ui.text(tr("语速", "Rate"), { size: "xs", tone: "muted" }),
          ui.select("cfgRate", prefs.rate, RATE_OPTIONS, { on: { change: { action: "saveSettings" } } })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("音调", "Pitch"), { size: "xs", tone: "muted" }),
          ui.select("cfgPitch", prefs.pitch, PITCH_OPTIONS, { on: { change: { action: "saveSettings" } } })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.col([
        ui.text(tr("非中文文本回退", "Non-Chinese Text Fallback"), { size: "xs", tone: "muted" }),
        ui.select("cfgMiliNonZhFallback", prefs.miliNonZhFallback, [
          { value: "edge", label: tr("自动切换 Edge 在线语音", "Use Edge Neural (online)") },
          { value: "system", label: tr("自动切换系统离线语音", "Use System Offline TTS") }
        ], { on: { change: { action: "saveSettings" } } })
      ], { gap: "xs" }),
      ui.col([
        ui.text(statusLabel, { id: "miliDlStatus", size: "xs", tone: allUpToDate ? "muted" : (allInstalled ? "accent" : "warning") }),
        ui.progress(0, { id: "miliDlProgress", hidden: true, label: "" }),
        ui.row([
          ui.button({
            id: "btnDownloadMili",
            label: btnLabel,
            variant: allUpToDate ? "secondary" : "primary",
            icon: "download",
            disabled: allUpToDate,
            action: "downloadMiliModels"
          }),
          ui.button({
            label: tr("清理模型", "Clean Models"),
            variant: "secondary",
            action: "deleteMiliModels"
          })
        ], { gap: "xs" })
      ], { gap: "xs" })
    );
  }

  if (isEdge) {
    blocks.push(
      ui.col([
        ui.text(tr("Edge 语音音色", "Edge Voice"), { size: "xs", tone: "muted" }),
        ui.combobox("cfgEdgeVoice", prefs.edgeVoice, EDGE_VOICES, {
          searchable: true,
          clearable: false,
          placeholder: tr("搜索音色（如 晓晓 / Jenny / 日语）", "Search voices..."),
          on: { change: { action: "saveSettings" } }
        })
      ], { gap: "xs" }),
      ui.row([
        ui.col([
          ui.text(tr("语速", "Rate"), { size: "xs", tone: "muted" }),
          ui.select("cfgRate", prefs.rate, RATE_OPTIONS, { on: { change: { action: "saveSettings" } } })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("音调", "Pitch"), { size: "xs", tone: "muted" }),
          ui.select("cfgPitch", prefs.pitch, PITCH_OPTIONS, { on: { change: { action: "saveSettings" } } })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" })
    );
  }

  if (isOpenAi) {
    blocks.push(
      ui.col([
        ui.text(tr("API Base URL", "API Base URL"), { size: "xs", tone: "muted" }),
        ui.input("cfgOpenAiUrl", prefs.openaiBaseUrl, { placeholder: "https://api.openai.com/v1" })
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("API Key（本地加密存储）", "API Key (encrypted locally)"), { size: "xs", tone: "muted" }),
        ui.input("cfgOpenAiKey", apiKey, { secret: true, placeholder: "sk-..." })
      ], { gap: "xs" }),
      ui.row([
        ui.col([
          ui.text(tr("模型", "Model"), { size: "xs", tone: "muted" }),
          ui.input("cfgOpenAiModel", prefs.openaiModel, { placeholder: "tts-1" })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("音色", "Voice"), { size: "xs", tone: "muted" }),
          ui.input("cfgOpenAiVoice", prefs.openaiVoice, { placeholder: "alloy" })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" })
    );
  }

  if (prefs.engine !== "system") {
    blocks.push(
      ui.toggle("cfgFallback", prefs.fallbackSystem, {
        label: tr("在线语音失败时自动回退系统离线朗读", "Fallback to system TTS on network failure"),
        on: { toggle: { action: "saveSettings" } }
      })
    );
  }

  blocks.push(
    ui.divider(),
    ui.row([
      ui.button({ label: tr("试听测试", "Test Voice"), variant: "primary", action: "testVoice" }),
      ui.button({ label: tr("停止", "Stop"), variant: "secondary", action: "stopVoice" }),
      ui.spacer(),
      ui.button({ label: tr("保存设置", "Save"), variant: "secondary", action: "saveSettings" })
    ], { gap: "xs", align: "center" })
  );

  return {
    title: tr("语音朗读 · 设置", "Read Aloud (Say) · Settings"),
    icon: CARD_ICON,
    width: 480,
    maxHeight: 520,
    blocks: blocks
  };
}

function applySettingsValues(values) {
  var prev = loadPrefs();
  var v = values && typeof values === "object" ? values : {};
  var next = {
    engine: v.cfgEngine != null ? String(v.cfgEngine) : prev.engine,
    edgeVoice: v.cfgEdgeVoice != null ? String(v.cfgEdgeVoice) : prev.edgeVoice,
    rate: v.cfgRate != null ? String(v.cfgRate) : prev.rate,
    pitch: v.cfgPitch != null ? String(v.cfgPitch) : prev.pitch,
    fallbackSystem: typeof v.cfgFallback === "boolean" ? v.cfgFallback : prev.fallbackSystem,
    miliVoice: v.cfgMiliVoice != null ? String(v.cfgMiliVoice) : prev.miliVoice,
    miliNonZhFallback: v.cfgMiliNonZhFallback != null ? String(v.cfgMiliNonZhFallback) : prev.miliNonZhFallback,
    openaiBaseUrl: v.cfgOpenAiUrl != null ? String(v.cfgOpenAiUrl).trim() : prev.openaiBaseUrl,
    openaiModel: v.cfgOpenAiModel != null ? String(v.cfgOpenAiModel).trim() : prev.openaiModel,
    openaiVoice: v.cfgOpenAiVoice != null ? String(v.cfgOpenAiVoice).trim() : prev.openaiVoice
  };
  savePrefs(next);
  if (Object.prototype.hasOwnProperty.call(v, "cfgOpenAiKey")) {
    saveApiKey(v.cfgOpenAiKey);
  }
  return next;
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
exports.actions = function () {
  return [
    {
      title: { en: "Read Aloud", "zh-CN": "朗读" },
      icon: CARD_ICON,
      requirements: ["text"],
      code: async function (input) {
        var res = await speakTextWithPrefs(input.text);
        if (!res.ok) {
          mioclip.showFailure(res.error || tr("朗读失败", "Speech failed"));
        }
      }
    }
  ];
};

exports.commands = {
  "speak-clipboard": async function () {
    if (mioclip.audio.isPlaying()) {
      mioclip.audio.stop();
      mioclip.toast(tr("已停止朗读", "Playback stopped"));
      return;
    }
    var text = String(mioclip.readClipboard() || "").trim();
    if (!text) {
      mioclip.toast(tr("剪贴板中没有文本", "Clipboard is empty"), "warning");
      return;
    }
    var res = await speakTextWithPrefs(text);
    if (!res.ok) mioclip.toast(res.error || tr("朗读失败", "Speech failed"), "error");
  }
};

exports.services = {
  "tts.speak": async function (payload, _options, context) {
    var isObj = payload && typeof payload === "object";
    var text = isObj ? String(payload.text || "") : String(payload || "");
    var lang = isObj && payload.lang ? String(payload.lang) : "";
    var isCall = context && context.serviceMode === "call";
    var play = isObj && typeof payload.play === "boolean" ? payload.play : true;
    var res = await speakTextWithPrefs(text, {
      lang: lang,
      play: play,
      includeBase64: isCall && !play
    });
    if (!isCall && !res.ok) {
      mioclip.toast(res.error || tr("朗读失败", "Speech failed"), "error");
    }
    return res;
  }
};

exports.settingsUI = function () {
  return buildSettingsDoc(loadPrefs());
};

exports.onSettingsAction = async function (ev) {
  if (ev.action === "stopVoice") {
    mioclip.audio.stop();
    return;
  }
  var next = applySettingsValues(ev.values);
  if (ev.action === "downloadMiliModels") {
    await handleDownloadMiliModels(next);
    return;
  }
  if (ev.action === "deleteMiliModels") {
    handleDeleteMiliModels(next);
    return;
  }
  if (ev.action === "saveSettings") {
    mioclip.showUI(buildSettingsDoc(next));
    mioclip.toast(tr("设置已保存", "Settings saved"), { tone: "success", durationMs: 1400 });
    return;
  }
  if (ev.action === "testVoice") {
    if (next.engine === "mili" && !isMiliReady(next.miliVoice)) {
      mioclip.showUI(buildSettingsDoc(next));
      mioclip.toast(
        tr(
          "Mili-TTS 运行时或当前音色尚未下载，请先点击下方按钮下载",
          "Mili-TTS runtime or selected voice not downloaded yet. Click Download below."
        ),
        "warning"
      );
      return;
    }
    var sample = next.engine === "mili"
      ? "你好，欢迎使用 MioClip 离线中文神经语音朗读。"
      : (isZh()
        ? "你好，欢迎使用 MioClip 神经语音朗读。"
        : "Hello, welcome to MioClip neural voice synthesis.");
    mioclip.toast(tr("正在合成试听…", "Synthesizing sample..."));
    var res = await speakTextWithPrefs(sample);
    if (!res.ok) {
      mioclip.toast(res.error || tr("试听失败", "Test failed"), "error");
    }
    if (next.engine === "mili" && (!res.ok || res.fallbackReason)) {
      mioclip.showUI(buildSettingsDoc(next));
    }
  }
};

// Expose helper for direct unit verification in Node/QuickJS
exports._generateSecMsGecV2 = generateSecMsGecV2;
