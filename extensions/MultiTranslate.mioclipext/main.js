"use strict";

var CARD_ICON = "iconify:solar:translate-bold";

var FROM_LANGS = [
  { label: "自动检测", value: "auto" },
  { label: "English", value: "en" },
  { label: "中文（简体）", value: "zh-CN" },
  { label: "日本語", value: "ja" },
  { label: "한국어", value: "ko" }
];

var TO_LANGS = [
  { label: "中文（简体）", value: "zh-CN" },
  { label: "English", value: "en" },
  { label: "日本語", value: "ja" },
  { label: "한국어", value: "ko" }
];

var DEFAULT_TARGET_OPTIONS = [
  { label: "智能中英互译 (Auto)", value: "auto" },
  { label: "简体中文 (zh-CN)", value: "zh-CN" },
  { label: "English (en)", value: "en" },
  { label: "日本語 (ja)", value: "ja" },
  { label: "한국어 (ko)", value: "ko" }
];

var BILI_MODEL_OPTIONS = [
  { label: "Index-Translate-9B", value: "Index-Translate-9B" },
  { label: "Index-Translate-2B", value: "Index-Translate-2B" },
  { label: "Index-Translate-35B-A3B", value: "Index-Translate-35B-A3B" }
];

var ENGINES = {
  microsoft: { id: "microsoft", name: "微软翻译", tag: "Edge 免费 / Azure", configurable: true },
  google: { id: "google", name: "Google 翻译", tag: "免费直连", configurable: false },
  bilibili: { id: "bilibili", name: "Bilibili 翻译", tag: "Index-Translate", configurable: true },
  deepl: { id: "deepl", name: "DeepL", tag: "官方 API", configurable: true },
  deeplx: { id: "deeplx", name: "DeepLX", tag: "自建接口", configurable: true },
  youdao: { id: "youdao", name: "有道词典", tag: "免费词典", configurable: false }
};

var DEFAULT_ORDER = ["microsoft", "google", "bilibili", "deepl", "deeplx", "youdao"];

var MAX_CUSTOM_AI_ENGINES = 8;

var DEFAULT_PREFS = {
  order: DEFAULT_ORDER.slice(),
  enabled: {
    microsoft: true,
    google: true,
    bilibili: true,
    deepl: false,
    deeplx: false,
    youdao: true
  },
  defaultTarget: "auto",
  bilibiliModel: "Index-Translate-9B",
  bilibiliUrl: "",
  deeplUrl: "",
  deeplxUrl: "http://127.0.0.1:1188/translate",
  microsoftRegion: "",
  customEngines: []
};

var DEFAULT_SECRETS = {
  deeplKey: "",
  deeplxToken: "",
  bilibiliKey: "",
  microsoftKey: "",
  aiKeys: {}
};

function normalizeCustomEngines(raw) {
  var out = [];
  var seen = {};
  if (!Array.isArray(raw)) return out;
  for (var i = 0; i < raw.length && out.length < MAX_CUSTOM_AI_ENGINES; i++) {
    var item = raw[i];
    if (!item || typeof item !== "object") continue;
    var id = String(item.id || "").trim();
    if (!/^ai_[a-zA-Z0-9_-]{1,24}$/.test(id) || seen[id]) continue;
    seen[id] = true;
    out.push({
      id: id,
      name: String(item.name || "").trim() || "OpenAI 兼容",
      baseUrl: String(item.baseUrl || "").trim(),
      model: String(item.model || "").trim(),
      prompt: String(item.prompt || "").trim()
    });
  }
  return out;
}

function getEngineMeta(id, prefs) {
  if (ENGINES[id]) return ENGINES[id];
  var list = (prefs && Array.isArray(prefs.customEngines)) ? prefs.customEngines : [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      return {
        id: list[i].id,
        name: list[i].name || "OpenAI 兼容",
        tag: list[i].model || "OpenAI 兼容",
        configurable: true,
        isCustomAi: true,
        custom: list[i]
      };
    }
  }
  return null;
}

function normalizeOrder(rawOrder, customEngines) {
  var customMap = {};
  var cList = Array.isArray(customEngines) ? customEngines : [];
  for (var c = 0; c < cList.length; c++) {
    customMap[cList[c].id] = true;
  }
  var out = [];
  var seen = {};
  if (Array.isArray(rawOrder)) {
    for (var i = 0; i < rawOrder.length; i++) {
      var id = String(rawOrder[i] || "");
      if ((ENGINES[id] || customMap[id]) && !seen[id]) {
        seen[id] = true;
        out.push(id);
      }
    }
  }
  for (var j = 0; j < DEFAULT_ORDER.length; j++) {
    var did = DEFAULT_ORDER[j];
    if (!seen[did]) {
      seen[did] = true;
      out.push(did);
    }
  }
  for (var k = 0; k < cList.length; k++) {
    var cid = cList[k].id;
    if (!seen[cid]) {
      seen[cid] = true;
      out.push(cid);
    }
  }
  return out;
}

function loadPrefs() {
  var stored = null;
  try {
    stored = mioclip.storage && mioclip.storage.sync ? mioclip.storage.sync.get("mt_prefs") : null;
  } catch (_) {}
  var src = (stored && typeof stored === "object") ? stored : {};
  var customEngines = normalizeCustomEngines(src.customEngines);
  var enabled = {};
  var srcEnabled = (src.enabled && typeof src.enabled === "object") ? src.enabled : {};
  for (var i = 0; i < DEFAULT_ORDER.length; i++) {
    var id = DEFAULT_ORDER[i];
    enabled[id] = typeof srcEnabled[id] === "boolean" ? srcEnabled[id] : DEFAULT_PREFS.enabled[id];
  }
  for (var c = 0; c < customEngines.length; c++) {
    var cid = customEngines[c].id;
    enabled[cid] = typeof srcEnabled[cid] === "boolean" ? srcEnabled[cid] : true;
  }
  return {
    order: normalizeOrder(src.order, customEngines),
    enabled: enabled,
    defaultTarget: typeof src.defaultTarget === "string" && src.defaultTarget ? src.defaultTarget : "auto",
    bilibiliModel: typeof src.bilibiliModel === "string" && src.bilibiliModel ? src.bilibiliModel : DEFAULT_PREFS.bilibiliModel,
    bilibiliUrl: typeof src.bilibiliUrl === "string" ? src.bilibiliUrl.trim() : "",
    deeplUrl: typeof src.deeplUrl === "string" ? src.deeplUrl.trim() : "",
    deeplxUrl: typeof src.deeplxUrl === "string" ? src.deeplxUrl.trim() : DEFAULT_PREFS.deeplxUrl,
    microsoftRegion: typeof src.microsoftRegion === "string" ? src.microsoftRegion.trim() : "",
    customEngines: customEngines
  };
}

function savePrefs(prefs) {
  if (mioclip.storage && mioclip.storage.sync) {
    var customEngines = normalizeCustomEngines(prefs.customEngines);
    mioclip.storage.sync.set("mt_prefs", {
      order: normalizeOrder(prefs.order, customEngines),
      enabled: prefs.enabled,
      defaultTarget: prefs.defaultTarget || "auto",
      bilibiliModel: prefs.bilibiliModel || DEFAULT_PREFS.bilibiliModel,
      bilibiliUrl: prefs.bilibiliUrl || "",
      deeplUrl: prefs.deeplUrl || "",
      deeplxUrl: prefs.deeplxUrl || "",
      microsoftRegion: prefs.microsoftRegion || "",
      customEngines: customEngines
    });
  }
}

function loadSecrets() {
  var stored = null;
  var secretStore = mioclip.storage && mioclip.storage.secret ? mioclip.storage.secret : null;
  if (secretStore) {
    try {
      stored = secretStore.get("mt_secrets");
    } catch (_) {}
    if (!stored || typeof stored !== "object") {
      try {
        var legacy = mioclip.storage.get("mt_secrets");
        if (legacy && typeof legacy === "object") {
          stored = legacy;
          secretStore.set("mt_secrets", legacy);
          mioclip.storage.remove("mt_secrets");
        }
      } catch (_) {}
    }
  } else {
    try {
      stored = mioclip.storage ? mioclip.storage.get("mt_secrets") : null;
    } catch (_) {}
  }
  var src = (stored && typeof stored === "object") ? stored : {};
  var aiKeys = {};
  if (src.aiKeys && typeof src.aiKeys === "object") {
    var keys = Object.keys(src.aiKeys);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (typeof src.aiKeys[k] === "string" && src.aiKeys[k].trim()) {
        aiKeys[k] = src.aiKeys[k].trim();
      }
    }
  }
  return {
    deeplKey: typeof src.deeplKey === "string" ? src.deeplKey.trim() : "",
    deeplxToken: typeof src.deeplxToken === "string" ? src.deeplxToken.trim() : "",
    bilibiliKey: typeof src.bilibiliKey === "string" ? src.bilibiliKey.trim() : "",
    microsoftKey: typeof src.microsoftKey === "string" ? src.microsoftKey.trim() : "",
    aiKeys: aiKeys
  };
}

function saveSecrets(secrets) {
  var payload = {
    deeplKey: secrets.deeplKey || "",
    deeplxToken: secrets.deeplxToken || "",
    bilibiliKey: secrets.bilibiliKey || "",
    microsoftKey: secrets.microsoftKey || "",
    aiKeys: (secrets.aiKeys && typeof secrets.aiKeys === "object") ? secrets.aiKeys : {}
  };
  if (mioclip.storage && mioclip.storage.secret) {
    mioclip.storage.secret.set("mt_secrets", payload);
    try {
      mioclip.storage.remove("mt_secrets");
    } catch (_) {}
  } else if (mioclip.storage) {
    mioclip.storage.set("mt_secrets", payload);
  }
}

function getEnabledEngines(prefs) {
  var list = [];
  for (var i = 0; i < prefs.order.length; i++) {
    var id = prefs.order[i];
    if (prefs.enabled[id] && getEngineMeta(id, prefs)) {
      list.push(id);
    }
  }
  return list;
}

function isChineseText(text) {
  return /[\u4e00-\u9fff]/.test(String(text || ""));
}

function resolveTargetLang(text, from, preferredTo, allowAutoFlip) {
  var zh = isChineseText(text);
  if (!preferredTo || preferredTo === "auto") {
    return zh ? "en" : "zh-CN";
  }
  if (allowAutoFlip && from === "auto") {
    if (zh && preferredTo === "zh-CN") return "en";
    if (!zh && preferredTo === "en") return "zh-CN";
  }
  return preferredTo;
}

function langDisplayName(code) {
  if (code === "zh-CN") return "Simplified Chinese";
  if (code === "en") return "English";
  if (code === "ja") return "Japanese";
  if (code === "ko") return "Korean";
  return code || "Simplified Chinese";
}

function msLangCode(code) {
  if (!code || code === "auto") return "";
  if (code === "zh-CN") return "zh-Hans";
  return code;
}

function deeplLangCode(code) {
  if (!code || code === "auto") return "ZH-HANS";
  if (code === "zh-CN") return "ZH-HANS";
  if (code === "en") return "EN-US";
  if (code === "ja") return "JA";
  if (code === "ko") return "KO";
  return String(code).toUpperCase();
}

function deeplxLangCode(code) {
  if (!code || code === "auto") return "auto";
  if (code === "zh-CN") return "ZH";
  if (code === "en") return "EN";
  if (code === "ja") return "JA";
  if (code === "ko") return "KO";
  return String(code).toUpperCase();
}

function resolveDeepLUrl(inputUrl, authKey) {
  if (!inputUrl) {
    return String(authKey || "").endsWith(":fx")
      ? "https://api-free.deepl.com/v2/translate"
      : "https://api.deepl.com/v2/translate";
  }
  var trimmed = String(inputUrl).replace(/\/+$/, "");
  if (/\/v2$/i.test(trimmed)) return trimmed + "/translate";
  if (!/\/translate$/i.test(trimmed) && trimmed.indexOf("?") === -1) {
    return trimmed + "/v2/translate";
  }
  return trimmed;
}

function resolveDeepLXUrl(inputUrl) {
  var trimmed = String(inputUrl || "").replace(/\/+$/, "");
  if (/^https?:\/\/[^/]+$/i.test(trimmed)) {
    return trimmed + "/translate";
  }
  return trimmed;
}

function resolveBiliUrl(inputUrl) {
  var base = String(inputUrl || "https://index-translate.bilibili.com/v1").trim().replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(base)) return base;
  return base + "/chat/completions";
}

function resolveOpenAIUrl(inputUrl) {
  var base = String(inputUrl || "").trim().replace(/\/+$/, "");
  if (!base) return "";
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/^https?:\/\/[^\/]+$/i.test(base)) return base + "/v1/chat/completions";
  return base + "/chat/completions";
}

function makeSimpleResult(out) {
  var ui = mioclip.ui;
  return {
    status: "ok",
    children: [
      ui.text(out, { size: "md" }),
      ui.row([
        ui.button({ icon: "volume2", action: "speak_text", payload: out, tooltip: "朗读" }),
        ui.button({ icon: "copy", copy: out, tooltip: "复制" })
      ], { gap: "xs" })
    ]
  };
}

function makeErrorResult(engineId, msg, showSettingsBtn) {
  var ui = mioclip.ui;
  var btns = [];
  if (showSettingsBtn) {
    btns.push(ui.button({ label: "去配置", variant: "primary", action: "open_settings" }));
  }
  btns.push(ui.button({ label: "重试", variant: "secondary", action: "retry", payload: engineId }));
  return {
    status: "error",
    children: [
      ui.text(msg, { tone: "danger", size: "sm" }),
      ui.row(btns, { gap: "xs" })
    ]
  };
}

function buildEngineRequest(engineId, text, from, to, prefs, secrets) {
  var q = encodeURIComponent(text);

  if (engineId === "microsoft") {
    var msFrom = msLangCode(from);
    var msTo = msLangCode(to) || "zh-Hans";
    if (secrets.microsoftKey) {
      var azUrl = "https://api.cognitive.microsofttranslator.com/translate?api-version=3.0" +
        (msFrom ? "&from=" + encodeURIComponent(msFrom) : "") +
        "&to=" + encodeURIComponent(msTo);
      var azHeaders = {
        "Content-Type": "application/json",
        "Ocp-Apim-Subscription-Key": secrets.microsoftKey
      };
      if (prefs.microsoftRegion) {
        azHeaders["Ocp-Apim-Subscription-Region"] = prefs.microsoftRegion;
      }
      return {
        engineId: "microsoft",
        url: azUrl,
        method: "POST",
        headers: azHeaders,
        body: JSON.stringify([{ Text: text }]),
        timeoutMs: 10000
      };
    }
    var edgeUrl = "https://edge.microsoft.com/translate/translatetext?from=" +
      encodeURIComponent(msFrom) +
      "&to=" + encodeURIComponent(msTo) +
      "&isEnterpriseClient=false";
    return {
      engineId: "microsoft",
      url: edgeUrl,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([text]),
      timeoutMs: 10000
    };
  }

  if (engineId === "google") {
    var gFrom = (!from || from === "auto") ? "auto" : from;
    return {
      engineId: "google",
      url: "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" +
        encodeURIComponent(gFrom) + "&tl=" + encodeURIComponent(to) + "&dt=t&q=" + q,
      method: "GET",
      timeoutMs: 10000
    };
  }

  if (engineId === "bilibili") {
    var targetName = langDisplayName(to);
    return {
      engineId: "bilibili",
      url: resolveBiliUrl(prefs.bilibiliUrl),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + (secrets.bilibiliKey || "sk-bilibili"),
        "User-Agent": "Index-Translate-Client/1.0"
      },
      body: JSON.stringify({
        model: prefs.bilibiliModel || DEFAULT_PREFS.bilibiliModel,
        temperature: 0,
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          {
            role: "system",
            content: "You are a professional translator. Translate the user text directly into " +
              targetName + ". Output ONLY the translation without explanations."
          },
          { role: "user", content: text }
        ]
      }),
      timeoutMs: 15000
    };
  }

  if (engineId === "deepl") {
    if (!secrets.deeplKey && !prefs.deeplUrl) {
      return { engineId: "deepl", unconfigured: "未配置 DeepL API Key" };
    }
    var dlHeaders = { "Content-Type": "application/json" };
    if (secrets.deeplKey) {
      dlHeaders["Authorization"] = "DeepL-Auth-Key " + secrets.deeplKey;
    }
    return {
      engineId: "deepl",
      url: resolveDeepLUrl(prefs.deeplUrl, secrets.deeplKey),
      method: "POST",
      headers: dlHeaders,
      body: JSON.stringify({
        text: [text],
        target_lang: deeplLangCode(to)
      }),
      timeoutMs: 12000
    };
  }

  if (engineId === "deeplx") {
    if (!prefs.deeplxUrl) {
      return { engineId: "deeplx", unconfigured: "未配置 DeepLX 接口地址" };
    }
    var dlxHeaders = { "Content-Type": "application/json" };
    if (secrets.deeplxToken) {
      dlxHeaders["Authorization"] = "Bearer " + secrets.deeplxToken;
    }
    return {
      engineId: "deeplx",
      url: resolveDeepLXUrl(prefs.deeplxUrl),
      method: "POST",
      headers: dlxHeaders,
      body: JSON.stringify({
        text: text,
        source_lang: (!from || from === "auto") ? "auto" : deeplxLangCode(from),
        target_lang: deeplxLangCode(to)
      }),
      timeoutMs: 12000
    };
  }

  if (engineId === "youdao") {
    return {
      engineId: "youdao",
      url: "https://dict.youdao.com/jsonapi_s?doctype=json&jsonversion=4&q=" + q,
      method: "GET",
      timeoutMs: 10000
    };
  }

  var customMeta = getEngineMeta(engineId, prefs);
  if (customMeta && customMeta.isCustomAi && customMeta.custom) {
    var c = customMeta.custom;
    if (!/^https?:\/\//i.test(c.baseUrl || "") || !c.model) {
      return { engineId: engineId, unconfigured: "请先配置接口地址与模型名" };
    }
    var aiTargetName = langDisplayName(to);
    var sysPrompt = c.prompt
      ? c.prompt.replace(/\{targetLang\}/g, aiTargetName)
      : ("You are a professional translator. Translate the user text directly into " +
        aiTargetName + ". Output ONLY the translation without explanations.");
    var aiHeaders = { "Content-Type": "application/json" };
    var aiKey = (secrets && secrets.aiKeys && secrets.aiKeys[engineId]) ? secrets.aiKeys[engineId] : "";
    if (aiKey) {
      aiHeaders["Authorization"] = "Bearer " + aiKey;
    }
    return {
      engineId: engineId,
      url: resolveOpenAIUrl(c.baseUrl),
      method: "POST",
      headers: aiHeaders,
      body: JSON.stringify({
        model: c.model,
        temperature: 0.2,
        stream: false,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: text }
        ]
      }),
      timeoutMs: 25000
    };
  }

  return null;
}

function parseHttpError(engineId, res) {
  var detail = res && res.status ? " (HTTP " + res.status + ")" : (res && res.error ? "：" + res.error : "");
  return makeErrorResult(engineId, "请求失败" + detail, false);
}

function parseMicrosoft(res) {
  if (!res || !res.ok) return parseHttpError("microsoft", res);
  try {
    var data = res.json();
    var out = "";
    if (Array.isArray(data) && data.length) {
      out = data.map(function (item) {
        if (item && Array.isArray(item.translations) && item.translations[0] && item.translations[0].text) {
          return String(item.translations[0].text);
        }
        if (item && typeof item.text === "string") return item.text;
        return "";
      }).filter(Boolean).join("\n").trim();
    }
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult("microsoft", "解析失败：" + String(e && e.message || e), false);
  }
}

function parseGoogle(res) {
  if (!res || !res.ok) return parseHttpError("google", res);
  try {
    var data = res.json();
    var parts = (data && Array.isArray(data[0])) ? data[0] : [];
    var out = parts.map(function (p) { return p && p[0] ? p[0] : ""; }).join("").trim();
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult("google", "解析失败：" + String(e && e.message || e), false);
  }
}

function parseBilibili(res) {
  if (!res || !res.ok) return parseHttpError("bilibili", res);
  try {
    var data = res.json();
    var out = data && Array.isArray(data.choices) && data.choices[0] &&
      data.choices[0].message && data.choices[0].message.content
      ? String(data.choices[0].message.content).replace(/<think>[\s\S]*?<\/think>/g, "").trim()
      : "";
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult("bilibili", "解析失败：" + String(e && e.message || e), false);
  }
}

function parseOpenAI(engineId, res) {
  if (!res || !res.ok) {
    var errMsg = "";
    try {
      var errData = res && typeof res.json === "function" ? res.json() : null;
      if (errData && errData.error && errData.error.message) {
        errMsg = String(errData.error.message);
      }
    } catch (_) {}
    if (errMsg) {
      return makeErrorResult(engineId, "请求失败：" + errMsg, true);
    }
    return parseHttpError(engineId, res);
  }
  try {
    var data = res.json();
    var content = data && Array.isArray(data.choices) && data.choices[0] &&
      data.choices[0].message ? data.choices[0].message.content : "";
    var out = "";
    if (typeof content === "string") {
      out = content;
    } else if (Array.isArray(content)) {
      out = content.map(function (p) {
        return typeof p === "string" ? p : (p && p.text ? String(p.text) : "");
      }).join("");
    }
    out = out.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult(engineId, "解析失败：" + String(e && e.message || e), true);
  }
}

function parseDeepL(res) {
  if (!res || !res.ok) return parseHttpError("deepl", res);
  try {
    var data = res.json();
    var out = data && Array.isArray(data.translations) && data.translations[0] && data.translations[0].text
      ? String(data.translations[0].text).trim()
      : "";
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult("deepl", "解析失败：" + String(e && e.message || e), true);
  }
}

function parseDeepLX(res) {
  if (!res || !res.ok) return parseHttpError("deeplx", res);
  try {
    var data = res.json();
    if (data && typeof data.code === "number" && data.code !== 200) {
      throw new Error(String(data.message || data.data || ("code " + data.code)));
    }
    var out = "";
    if (data && typeof data.data === "string") {
      out = data.data.trim();
    } else if (data && Array.isArray(data.translations) && data.translations[0] && data.translations[0].text) {
      out = String(data.translations[0].text).trim();
    }
    if (!out) throw new Error("空结果");
    return makeSimpleResult(out);
  } catch (e) {
    return makeErrorResult("deeplx", "解析失败：" + String(e && e.message || e), true);
  }
}

function asObj(v) {
  if (Array.isArray(v)) return v.length ? v[0] : null;
  return (v && typeof v === "object") ? v : null;
}

function stripTags(s) {
  return String(s || "").replace(/<[^>]+>/g, "").trim();
}

function extractYoudaoText(v) {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) {
    return v.map(extractYoudaoText).filter(Boolean).join("");
  }
  if (typeof v === "object") {
    if (v["#text"] != null) return extractYoudaoText(v["#text"]);
    if (v.l && v.l.i != null) return extractYoudaoText(v.l.i);
    if (v.i != null) return extractYoudaoText(v.i);
    if (v.value != null) return extractYoudaoText(v.value);
    if (v.tran != null) return extractYoudaoText(v.tran);
  }
  return "";
}

function parseYoudao(queryText, res) {
  var ui = mioclip.ui;
  if (!res || !res.ok) return parseHttpError("youdao", res);
  try {
    var data = res.json();
    var ec = data && data.ec ? asObj(data.ec.word) : null;
    if (ec && Array.isArray(ec.trs) && ec.trs.length) {
      var children = [];
      var headword = extractYoudaoText(ec["return-phrase"]) || String(queryText || "");
      children.push(ui.text(headword, { size: "lg", weight: "semibold" }));

      var examTypes = data && data.ec && Array.isArray(data.ec.exam_type) ? data.ec.exam_type : [];
      if (examTypes.length) {
        children.push(ui.row(examTypes.slice(0, 8).map(function (tag) {
          return ui.text(extractYoudaoText(tag), { style: "examTag" });
        }), { gap: "xs", wrap: true }));
      }

      var phoneItems = [];
      var ukPhone = extractYoudaoText(ec.ukphone);
      if (ukPhone) {
        var ukSpeech = extractYoudaoText(ec.ukspeech);
        var ukUrl = ukSpeech
          ? ("https://dict.youdao.com/dictvoice?audio=" + ukSpeech)
          : ("https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(headword) + "&type=1");
        phoneItems.push(ui.text("英 /" + ukPhone + "/", { tone: "muted", size: "xs" }));
        phoneItems.push(ui.button({ icon: "volume2", audioUrl: ukUrl, tooltip: "英式发音" }));
      }
      var usPhone = extractYoudaoText(ec.usphone);
      if (usPhone) {
        var usSpeech = extractYoudaoText(ec.usspeech);
        var usUrl = usSpeech
          ? ("https://dict.youdao.com/dictvoice?audio=" + usSpeech)
          : ("https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(headword) + "&type=2");
        phoneItems.push(ui.text("美 /" + usPhone + "/", { tone: "muted", size: "xs" }));
        phoneItems.push(ui.button({ icon: "volume2", audioUrl: usUrl, tooltip: "美式发音" }));
      }
      if (phoneItems.length) {
        children.push(ui.row(phoneItems, { gap: "xs", wrap: true, align: "center" }));
      }

      var trs = ec.trs;
      var copyLines = [headword];
      for (var i = 0; i < Math.min(trs.length, 8); i++) {
        var tr = trs[i];
        var pos = tr ? extractYoudaoText(tr.pos) : "";
        var tran = tr ? extractYoudaoText(tr.tran) : "";
        if (!tran && tr && Array.isArray(tr.tr)) {
          tran = tr.tr.map(extractYoudaoText).filter(Boolean).join("；");
        }
        if (tran) {
          copyLines.push(pos ? (pos + " " + tran) : tran);
          children.push(ui.row([
            pos ? ui.text(pos, { tone: "muted", size: "xs", style: { minWidth: 26 } }) : ui.spacer(0),
            ui.text(tran, { size: "sm", style: { flex: 1 } })
          ], { gap: "xs", align: "start" }));
        }
      }

      var wfs = Array.isArray(ec.wfs) ? ec.wfs : [];
      if (wfs.length) {
        var wfParts = [];
        for (var wi = 0; wi < wfs.length; wi++) {
          var wf = wfs[wi] && wfs[wi].wf ? wfs[wi].wf : wfs[wi];
          var wfName = wf ? extractYoudaoText(wf.name) : "";
          var wfValue = wf ? extractYoudaoText(wf.value) : "";
          if (wfName && wfValue) {
            wfParts.push(wfName + "：" + wfValue);
          }
        }
        if (wfParts.length) {
          children.push(ui.divider());
          children.push(ui.text("词态变化", { tone: "muted", size: "xs" }));
          children.push(ui.text(wfParts.join(" · "), { tone: "muted", size: "xs" }));
        }
      }

      var phrs = data && data.phrs && Array.isArray(data.phrs.phrs) ? data.phrs.phrs : [];
      if (phrs.length) {
        children.push(ui.divider());
        children.push(ui.text("短语", { tone: "muted", size: "xs" }));
        for (var pi = 0; pi < Math.min(phrs.length, 4); pi++) {
          var ph = phrs[pi];
          var phw = ph ? extractYoudaoText(ph.headword) : "";
          var pht = ph ? extractYoudaoText(ph.translation) : "";
          if (phw) {
            children.push(ui.row([
              ui.text(phw, { size: "xs", weight: "medium", style: { minWidth: 110 } }),
              ui.text(pht, { tone: "muted", size: "xs", style: { flex: 1 } })
            ], { gap: "xs", align: "start" }));
          }
        }
      }

      var sents = data && data.blng_sents_part && Array.isArray(data.blng_sents_part["sentence-pair"])
        ? data.blng_sents_part["sentence-pair"]
        : [];
      if (sents.length) {
        children.push(ui.divider());
        children.push(ui.text("例句", { tone: "muted", size: "xs" }));
        for (var j = 0; j < Math.min(sents.length, 3); j++) {
          var pair = sents[j];
          var enLine = pair && pair["sentence-eng"]
            ? stripTags(extractYoudaoText(pair["sentence-eng"]))
            : (pair ? extractYoudaoText(pair.sentence) : "");
          var zhLine = pair ? extractYoudaoText(pair["sentence-translation"]) : "";
          if (enLine) children.push(ui.text(enLine, { size: "sm" }));
          if (zhLine) children.push(ui.text(zhLine, { tone: "muted", size: "xs" }));
        }
      }

      children.push(ui.row([
        ui.button({ icon: "volume2", action: "speak_text", payload: headword, tooltip: "朗读词头" }),
        ui.button({ icon: "copy", copy: copyLines.join("\n"), tooltip: "复制释义" })
      ], { gap: "xs" }));
      return { status: "ok", children: children };
    }

    var ce = data && data.ce ? asObj(data.ce.word) : null;
    if (ce && Array.isArray(ce.trs) && ce.trs.length) {
      var ceChildren = [];
      var ceHead = extractYoudaoText(ce["return-phrase"]) || String(queryText || "");
      ceChildren.push(ui.text(ceHead, { size: "lg", weight: "semibold" }));
      var cePhone = extractYoudaoText(ce.phone);
      if (cePhone) {
        ceChildren.push(ui.row([
          ui.text("/" + cePhone + "/", { tone: "muted", size: "xs" }),
          ui.button({ icon: "volume2", action: "speak_text", payload: ceHead, tooltip: "朗读" })
        ], { gap: "xs", align: "center" }));
      }
      var ceLines = [ceHead];
      for (var k = 0; k < Math.min(ce.trs.length, 6); k++) {
        var cTr = ce.trs[k];
        if (!cTr) continue;
        var cTerm = extractYoudaoText(cTr["#text"]);
        var cNote = extractYoudaoText(cTr["#tran"]);
        if (!cTerm && Array.isArray(cTr.tr)) {
          cTerm = cTr.tr.map(extractYoudaoText).filter(Boolean).join("; ");
        }
        if (cTerm) {
          ceLines.push(cNote ? (cTerm + " — " + cNote) : cTerm);
          var rowItems = [ui.text(cTerm, { size: "sm", weight: "medium" })];
          var cVoice = extractYoudaoText(cTr.voice);
          if (cVoice) {
            rowItems.push(ui.button({
              icon: "volume2",
              audioUrl: "https://dict.youdao.com/dictvoice?audio=" + cVoice,
              tooltip: "朗读"
            }));
          }
          ceChildren.push(ui.col([
            ui.row(rowItems, { gap: "xs", align: "center" }),
            cNote ? ui.text(cNote, { tone: "muted", size: "xs" }) : ui.spacer(0)
          ], { gap: "none" }));
        }
      }
      var ceSents = data && data.blng_sents_part && Array.isArray(data.blng_sents_part["sentence-pair"])
        ? data.blng_sents_part["sentence-pair"]
        : [];
      if (ceSents.length) {
        ceChildren.push(ui.divider());
        ceChildren.push(ui.text("例句", { tone: "muted", size: "xs" }));
        for (var sj = 0; sj < Math.min(ceSents.length, 2); sj++) {
          var sp = ceSents[sj];
          var sSrc = sp && sp["sentence-eng"]
            ? stripTags(extractYoudaoText(sp["sentence-eng"]))
            : (sp ? extractYoudaoText(sp.sentence) : "");
          var sDst = sp ? extractYoudaoText(sp["sentence-translation"]) : "";
          if (sSrc) ceChildren.push(ui.text(sSrc, { size: "sm" }));
          if (sDst) ceChildren.push(ui.text(sDst, { tone: "muted", size: "xs" }));
        }
      }
      ceChildren.push(ui.row([
        ui.button({ icon: "copy", copy: ceLines.join("\n"), tooltip: "复制释义" })
      ], { gap: "xs" }));
      return { status: "ok", children: ceChildren };
    }

    var webList = data && data.web_trans && Array.isArray(data.web_trans["web-translation"])
      ? data.web_trans["web-translation"]
      : [];
    if (webList.length && Array.isArray(webList[0].trans) && webList[0].trans.length) {
      var wVals = webList[0].trans.map(function (t) { return t ? extractYoudaoText(t.value) : ""; }).filter(Boolean).slice(0, 5);
      if (wVals.length) return makeSimpleResult(wVals.join("; "));
    }

    var webTrans = data && data.fanyi ? extractYoudaoText(data.fanyi.tran) : "";
    if (webTrans) return makeSimpleResult(webTrans);

    return {
      status: "ok",
      children: [ui.text("未找到有道词典释义", { tone: "muted", size: "sm" })]
    };
  } catch (e) {
    return makeErrorResult("youdao", "解析失败：" + String(e && e.message || e), false);
  }
}

function parseEngineResponse(engineId, queryText, res) {
  if (engineId === "microsoft") return parseMicrosoft(res);
  if (engineId === "google") return parseGoogle(res);
  if (engineId === "bilibili") return parseBilibili(res);
  if (engineId === "deepl") return parseDeepL(res);
  if (engineId === "deeplx") return parseDeepLX(res);
  if (engineId === "youdao") return parseYoudao(queryText, res);
  if (String(engineId || "").indexOf("ai_") === 0) return parseOpenAI(engineId, res);
  return makeErrorResult(engineId, "未知引擎", false);
}

function buildTranslateCard(text, from, to, prefs) {
  var ui = mioclip.ui;
  var activeEngines = getEnabledEngines(prefs);
  var blocks = [];

  if (!activeEngines.length) {
    blocks.push(
      ui.group("empty_engines", "未启用任何翻译引擎", { status: "ok" }, [
        ui.text("请点击右上角齿轮按钮启用并排序需要使用的翻译引擎。", { tone: "muted", size: "sm" }),
        ui.button({ label: "打开设置启用引擎", variant: "primary", action: "open_settings" })
      ])
    );
  } else {
    for (var i = 0; i < activeEngines.length; i++) {
      var id = activeEngines[i];
      var meta = getEngineMeta(id, prefs);
      if (!meta) continue;
      blocks.push(
        ui.group(id, meta.name, { collapsible: true, status: "loading" }, [
          ui.text(id === "youdao" ? "查询中…" : "翻译中…", { tone: "muted", size: "sm" })
        ])
      );
    }
  }

  var isMac = !!(mioclip.context && mioclip.context.platform === "macos");
  return {
    frameless: true,
    width: 520,
    maxHeight: 580,
    icon: CARD_ICON,
    help: isMac
      ? "Return：重新翻译\nShift + Return / Option + Return：换行\nEsc：关闭窗口"
      : "Enter：重新翻译\nShift + Enter / Alt + Enter：换行\nEsc：关闭窗口",
    window: {
      movable: true,
      resizable: true,
      minWidth: 400,
      minHeight: 280,
      showCopy: false,
      showSettings: false
    },
    copyText: text,
    state: { mode: "translate", query: text, from: from, to: to },
    styles: {
      examTag: {
        fontSize: 10.5,
        color: { light: "#5C5C62", dark: "#C7C7CC" },
        bg: { light: "#0000000D", dark: "#FFFFFF14" },
        padding: [1, 6],
        radius: 5
      }
    },
    actions: {
      retranslate: { action: "retranslate" },
      clearQuery: { setValues: { query: "" } }
    },
    header: ui.col([
      ui.input("query", text, {
        variant: "ghost",
        multiline: true,
        placeholder: "输入要翻译的文本，按回车查询…",
        style: { minHeight: 28, maxHeight: 94 },
        on: { submit: "retranslate" }
      }),
      ui.row([
        ui.select("from", from, FROM_LANGS, {
          variant: "ghost",
          on: { change: "retranslate" }
        }),
        ui.text("→", { tone: "muted", size: "xs" }),
        ui.select("to", to, TO_LANGS, {
          variant: "ghost",
          on: { change: "retranslate" }
        }),
        ui.spacer(),
        ui.button({ icon: "volume2", action: "speak_query", tooltip: "朗读输入" }),
        ui.button({ icon: "copy", copy: "{{values.query}}", tooltip: "复制输入" }),
        ui.divider({ vertical: true }),
        ui.button({ icon: "x", tooltip: "清空（纯本地）", on: { press: "clearQuery" } }),
        ui.button({ icon: "settings", tooltip: "翻译引擎与排序设置", action: "open_settings" })
      ], { gap: "xs", align: "center", drag: true })
    ], { gap: "xs" }),
    blocks: blocks
  };
}

function runEngines(engineIds, text, from, to, prefs, secrets) {
  var reqs = [];
  var reqIds = [];
  for (var i = 0; i < engineIds.length; i++) {
    var id = engineIds[i];
    var built = buildEngineRequest(id, text, from, to, prefs, secrets);
    if (!built) continue;
    if (built.unconfigured) {
      mioclip.patchUI(id, makeErrorResult(id, built.unconfigured, true));
      continue;
    }
    reqIds.push(id);
    reqs.push(built);
  }
  if (!reqs.length) return;
  mioclip.fetchAll(reqs, function (idx, res) {
    var eid = reqIds[idx];
    if (eid) {
      mioclip.patchUI(eid, parseEngineResponse(eid, text, res));
    }
  });
}

function translateAndShow(text, from, to) {
  var q = String(text || "").trim();
  if (!q) return;
  var prefs = loadPrefs();
  var secrets = loadSecrets();
  mioclip.showUI(buildTranslateCard(q, from, to, prefs));
  var activeEngines = getEnabledEngines(prefs);
  if (activeEngines.length) {
    runEngines(activeEngines, q, from, to, prefs, secrets);
  }
}

function buildSettingsDoc(mode, translateCtx) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();

  var engineRows = [];
  for (var i = 0; i < prefs.order.length; i++) {
    var id = prefs.order[i];
    var meta = getEngineMeta(id, prefs);
    if (!meta) continue;
    var isOn = !!prefs.enabled[id];
    var rowChildren = [
      ui.toggle("tg_" + id, isOn, {
        label: meta.name,
        on: { toggle: { action: "toggle_engine", payload: id } }
      }),
      ui.text(meta.tag, { tone: "muted", size: "xs" }),
      ui.spacer()
    ];
    if (meta.configurable) {
      rowChildren.push(
        ui.button({
          id: "cfg_btn_" + id,
          icon: "settings",
          tooltip: "配置 " + meta.name,
          action: "open_engine_config",
          payload: id
        })
      );
    }
    engineRows.push(
      ui.row(rowChildren, { gap: "xs", align: "center", id: id })
    );
  }

  var doc = {
    title: "多引擎翻译设置",
    state: {
      mode: mode,
      query: (translateCtx && translateCtx.query) || "",
      from: (translateCtx && translateCtx.from) || "auto",
      to: (translateCtx && translateCtx.to) || "auto"
    },
    blocks: [
      ui.row([
        ui.text("默认目标语言", { size: "sm", weight: "medium" }),
        ui.spacer(),
        ui.select("cfg_default_target", prefs.defaultTarget, DEFAULT_TARGET_OPTIONS, {
          on: { change: { action: "set_default_target" } }
        })
      ], { gap: "sm", align: "center" }),
      ui.divider(),
      ui.text("拖动左侧手柄调整顺序，点击右侧设置配置引擎参数", { tone: "muted", size: "xs" }),
      ui.col(engineRows, {
        id: "engine_list",
        gap: "xs",
        reorderable: true,
        on: { reorder: { action: "reorder_engines" } }
      }),
      ui.divider(),
      ui.row([
        ui.button({
          label: "恢复默认",
          variant: "secondary",
          on: {
            press: {
              confirm: {
                title: "恢复默认设置？",
                message: "将重置内置引擎开关与显示顺序（自定义 AI 引擎与密钥保留）。",
                confirmLabel: "恢复默认",
                cancelLabel: "取消"
              },
              action: "reset_prefs"
            }
          }
        }),
        ui.button({
          id: "btn_add_openai",
          label: "+ 添加 AI",
          variant: "secondary",
          action: "open_add_openai"
        }),
        ui.spacer(),
        mode === "card"
          ? ui.button({ label: "应用并返回", variant: "primary", action: "apply_and_back" })
          : ui.text("改动立即保存", { tone: "muted", size: "xs" })
      ], { gap: "xs", align: "center" })
    ]
  };

  if (mode === "card") {
    doc.frameless = true;
    doc.width = 520;
    doc.maxHeight = 580;
    doc.icon = CARD_ICON;
    doc.window = {
      movable: true,
      resizable: true,
      minWidth: 400,
      minHeight: 280,
      showCopy: false,
      showSettings: false
    };
    doc.header = ui.row([
      ui.button({ label: "← 返回翻译", variant: "secondary", action: "apply_and_back" }),
      ui.spacer(),
      ui.text("引擎开关与排序", { size: "sm", weight: "semibold" })
    ], { gap: "sm", align: "center", drag: true });
  }
  return doc;
}

function buildOpenAIConfigDoc(mode, engineId, translateCtx) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var secrets = loadSecrets();
  var existing = engineId ? getEngineMeta(engineId, prefs) : null;
  var cur = (existing && existing.isCustomAi && existing.custom)
    ? existing.custom
    : { id: "", name: "", baseUrl: "", model: "", prompt: "" };
  var curKey = (engineId && secrets.aiKeys && secrets.aiKeys[engineId]) ? secrets.aiKeys[engineId] : "";
  var title = engineId ? (cur.name + " 参数配置") : "添加 OpenAI 兼容引擎";

  var footerChildren = [];
  if (engineId) {
    footerChildren.push(
      ui.button({
        id: "btn_delete_openai",
        label: "删除",
        variant: "destructive",
        on: {
          press: {
            confirm: {
              title: "删除此 AI 引擎？",
              message: "将移除「" + cur.name + "」及其本机加密保存的 API Key。",
              confirmLabel: "删除",
              cancelLabel: "取消"
            },
            action: "delete_openai_engine",
            payload: engineId
          }
        }
      })
    );
  } else {
    footerChildren.push(ui.text("密钥加密存本机，不进入同步", { tone: "muted", size: "xs" }));
  }
  footerChildren.push(ui.spacer());
  footerChildren.push(
    ui.button({
      id: "btn_save_openai_cfg",
      label: "保存配置",
      variant: "primary",
      action: "save_openai_config",
      payload: engineId || ""
    })
  );

  var doc = {
    title: title,
    state: {
      mode: mode,
      engineId: engineId || "",
      query: (translateCtx && translateCtx.query) || "",
      from: (translateCtx && translateCtx.from) || "auto",
      to: (translateCtx && translateCtx.to) || "auto"
    },
    blocks: [
      ui.col([
        ui.text("支持 DeepSeek、OpenAI、Gemini 兼容接口及本地 Ollama / LM Studio。", { tone: "muted", size: "xs" }),
        ui.input("inp_ai_name", cur.name, {
          placeholder: "显示名称（如 DeepSeek、GPT-4o mini、本地 Ollama）"
        }),
        ui.input("inp_ai_url", cur.baseUrl, {
          placeholder: "API 地址（如 https://api.deepseek.com/v1）"
        }),
        ui.input("inp_ai_model", cur.model, {
          placeholder: "模型名称（如 deepseek-chat、qwen2.5:7b）"
        }),
        ui.input("inp_ai_key", curKey, {
          inputType: "password",
          placeholder: "API Key（本地无鉴权模型可留空）"
        }),
        ui.input("inp_ai_prompt", cur.prompt, {
          multiline: true,
          rows: 3,
          placeholder: "自定义系统提示词（可选，支持 {targetLang}，留空使用默认翻译提示词）"
        })
      ], { gap: "sm" }),
      ui.divider(),
      ui.row(footerChildren, { gap: "sm", align: "center" })
    ]
  };

  if (mode === "card") {
    doc.frameless = true;
    doc.width = 520;
    doc.maxHeight = 580;
    doc.icon = CARD_ICON;
    doc.window = {
      movable: true,
      resizable: true,
      minWidth: 400,
      minHeight: 280,
      showCopy: false,
      showSettings: false
    };
    doc.header = ui.row([
      ui.button({ label: "← 返回列表", variant: "secondary", on: { press: { pop: true } } }),
      ui.spacer(),
      ui.text(title, { size: "sm", weight: "semibold" })
    ], { gap: "sm", align: "center", drag: true });
  }
  return doc;
}

function buildEngineConfigDoc(mode, engineId, translateCtx) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var meta = getEngineMeta(engineId, prefs);
  if (!meta || !meta.configurable) return null;
  if (meta.isCustomAi) return buildOpenAIConfigDoc(mode, engineId, translateCtx);
  var secrets = loadSecrets();
  var fields = [];

  if (engineId === "deepl") {
    fields.push(ui.text("DeepL 官方 API 参数，留空接口地址时自动识别 Free（:fx）或 Pro。", { tone: "muted", size: "xs" }));
    fields.push(ui.input("inp_deepl_key", secrets.deeplKey, {
      inputType: "password",
      placeholder: "填写 DeepL Auth Key（Free 以 :fx 结尾）"
    }));
    fields.push(ui.input("inp_deepl_url", prefs.deeplUrl, {
      placeholder: "接口地址（留空自动识别官方 Free / Pro）"
    }));
  } else if (engineId === "deeplx") {
    fields.push(ui.text("填写自建或第三方 DeepLX 服务地址，Token 无鉴权时可留空。", { tone: "muted", size: "xs" }));
    fields.push(ui.input("inp_deeplx_url", prefs.deeplxUrl, {
      placeholder: "例如 http://127.0.0.1:1188/translate"
    }));
    fields.push(ui.input("inp_deeplx_token", secrets.deeplxToken, {
      inputType: "password",
      placeholder: "Bearer Token（无鉴权可留空）"
    }));
  } else if (engineId === "bilibili") {
    fields.push(ui.text("默认使用官方免费公网 Index-Translate 端点，也可自定义兼容 OpenAI 的地址。", { tone: "muted", size: "xs" }));
    fields.push(ui.row([
      ui.text("模型", { size: "sm" }),
      ui.spacer(),
      ui.select("sel_bili_model", prefs.bilibiliModel, BILI_MODEL_OPTIONS)
    ], { gap: "sm", align: "center" }));
    fields.push(ui.input("inp_bili_url", prefs.bilibiliUrl, {
      placeholder: "留空使用官方免费公网端点"
    }));
    fields.push(ui.input("inp_bili_key", secrets.bilibiliKey, {
      inputType: "password",
      placeholder: "API Key（官方公网端点免 Key 可留空）"
    }));
  } else if (engineId === "microsoft") {
    fields.push(ui.text("留空密钥时使用 Edge 免费直连；填入 Azure Key 可切换为官方 API。", { tone: "muted", size: "xs" }));
    fields.push(ui.input("inp_ms_key", secrets.microsoftKey, {
      inputType: "password",
      placeholder: "留空使用 Edge 免费直连，或填写 Azure Key"
    }));
    fields.push(ui.input("inp_ms_region", prefs.microsoftRegion, {
      placeholder: "Azure 区域（如 eastasia，可选）"
    }));
  }

  var doc = {
    title: meta.name + " 参数配置",
    state: {
      mode: mode,
      engineId: engineId,
      query: (translateCtx && translateCtx.query) || "",
      from: (translateCtx && translateCtx.from) || "auto",
      to: (translateCtx && translateCtx.to) || "auto"
    },
    blocks: [
      ui.col(fields, { gap: "sm" }),
      ui.divider(),
      ui.row([
        ui.text("密钥仅存本机，不进入同步", { tone: "muted", size: "xs" }),
        ui.spacer(),
        ui.button({
          id: "btn_save_engine_cfg",
          label: "保存配置",
          variant: "primary",
          action: "save_engine_config",
          payload: engineId
        })
      ], { gap: "sm", align: "center" })
    ]
  };

  if (mode === "card") {
    doc.frameless = true;
    doc.width = 520;
    doc.maxHeight = 580;
    doc.icon = CARD_ICON;
    doc.window = {
      movable: true,
      resizable: true,
      minWidth: 400,
      minHeight: 280,
      showCopy: false,
      showSettings: false
    };
    doc.header = ui.row([
      ui.button({ label: "← 返回列表", variant: "secondary", on: { press: { pop: true } } }),
      ui.spacer(),
      ui.text(meta.name + " 参数配置", { size: "sm", weight: "semibold" })
    ], { gap: "sm", align: "center", drag: true });
  }
  return doc;
}

function handleSettingsEvent(ev, defaultMode) {
  var state = ev.state || {};
  var vals = ev.values || {};
  var mode = (state.mode === "card" || state.mode === "modal") ? state.mode : defaultMode;
  var tCtx = {
    query: state.query || ev.text || "",
    from: state.from || "auto",
    to: state.to || "auto"
  };

  var prefs = loadPrefs();
  var secrets = loadSecrets();

  if (ev.action === "toggle_engine") {
    var tid = String(ev.payload || "");
    var tMeta = getEngineMeta(tid, prefs);
    if (tMeta) {
      prefs.enabled[tid] = typeof ev.value === "boolean" ? ev.value : !prefs.enabled[tid];
      savePrefs(prefs);
      mioclip.toast(tMeta.name + (prefs.enabled[tid] ? " 已启用" : " 已停用"), { tone: "success", durationMs: 1400 });
    }
    return true;
  }

  if (ev.action === "reorder_engines") {
    var nextOrder = ev.value && Array.isArray(ev.value.order) ? ev.value.order : null;
    if (nextOrder && nextOrder.length) {
      prefs.order = normalizeOrder(nextOrder, prefs.customEngines);
      savePrefs(prefs);
      mioclip.toast("显示顺序已更新", { tone: "success", durationMs: 1400 });
    }
    return true;
  }

  if (ev.action === "open_engine_config") {
    var cfgId = String(ev.payload || "");
    var cfgDoc = buildEngineConfigDoc(mode, cfgId, tCtx);
    if (cfgDoc) {
      mioclip.pushUI(cfgDoc);
    }
    return true;
  }

  if (ev.action === "open_add_openai") {
    if (prefs.customEngines.length >= MAX_CUSTOM_AI_ENGINES) {
      mioclip.toast("最多支持添加 " + MAX_CUSTOM_AI_ENGINES + " 个自定义 AI 引擎", { tone: "danger", durationMs: 2000 });
      return true;
    }
    mioclip.pushUI(buildOpenAIConfigDoc(mode, null, tCtx));
    return true;
  }

  if (ev.action === "save_openai_config") {
    var editId = String(ev.payload || state.engineId || "").trim();
    var aiName = String(vals.inp_ai_name || "").trim();
    var aiUrl = String(vals.inp_ai_url || "").trim();
    var aiModel = String(vals.inp_ai_model || "").trim();
    var aiKey = String(vals.inp_ai_key || "").trim();
    var aiPrompt = String(vals.inp_ai_prompt || "").trim();
    if (!aiName) {
      mioclip.toast("请填写显示名称", { tone: "danger", durationMs: 1800 });
      return true;
    }
    if (!/^https?:\/\//i.test(aiUrl)) {
      mioclip.toast("API 地址需以 http:// 或 https:// 开头", { tone: "danger", durationMs: 1800 });
      return true;
    }
    if (!aiModel) {
      mioclip.toast("请填写模型名称", { tone: "danger", durationMs: 1800 });
      return true;
    }
    var targetId = editId;
    if (!targetId) {
      if (prefs.customEngines.length >= MAX_CUSTOM_AI_ENGINES) {
        mioclip.toast("最多支持添加 " + MAX_CUSTOM_AI_ENGINES + " 个自定义 AI 引擎", { tone: "danger", durationMs: 2000 });
        return true;
      }
      var used = {};
      for (var uiIdx = 0; uiIdx < prefs.customEngines.length; uiIdx++) {
        used[prefs.customEngines[uiIdx].id] = true;
      }
      var seq = 1;
      while (used["ai_" + seq]) seq++;
      targetId = "ai_" + seq;
      prefs.customEngines.push({
        id: targetId,
        name: aiName,
        baseUrl: aiUrl,
        model: aiModel,
        prompt: aiPrompt
      });
      prefs.enabled[targetId] = true;
      prefs.order.push(targetId);
    } else {
      var found = false;
      for (var ej = 0; ej < prefs.customEngines.length; ej++) {
        if (prefs.customEngines[ej].id === targetId) {
          prefs.customEngines[ej] = {
            id: targetId,
            name: aiName,
            baseUrl: aiUrl,
            model: aiModel,
            prompt: aiPrompt
          };
          found = true;
          break;
        }
      }
      if (!found) {
        mioclip.toast("未找到该 AI 引擎", { tone: "danger", durationMs: 1800 });
        return true;
      }
    }
    if (!secrets.aiKeys || typeof secrets.aiKeys !== "object") {
      secrets.aiKeys = {};
    }
    if (aiKey) {
      secrets.aiKeys[targetId] = aiKey;
    } else {
      delete secrets.aiKeys[targetId];
    }
    savePrefs(prefs);
    saveSecrets(secrets);
    mioclip.toast(aiName + " 配置已保存", { tone: "success", durationMs: 1600 });
    mioclip.popUI(buildSettingsDoc(mode, tCtx));
    return true;
  }

  if (ev.action === "delete_openai_engine") {
    var delId = String(ev.payload || state.engineId || "").trim();
    prefs.customEngines = prefs.customEngines.filter(function (c) { return c.id !== delId; });
    prefs.order = prefs.order.filter(function (x) { return x !== delId; });
    delete prefs.enabled[delId];
    if (secrets.aiKeys) delete secrets.aiKeys[delId];
    savePrefs(prefs);
    saveSecrets(secrets);
    mioclip.toast("已删除 AI 引擎", { tone: "success", durationMs: 1600 });
    mioclip.popUI(buildSettingsDoc(mode, tCtx));
    return true;
  }

  if (ev.action === "set_default_target") {
    var nextTarget = String(ev.value || vals.cfg_default_target || "auto");
    prefs.defaultTarget = nextTarget;
    savePrefs(prefs);
    mioclip.toast("默认目标语言已更新", { tone: "success", durationMs: 1400 });
    return true;
  }

  if (ev.action === "reset_prefs") {
    var keptEnabled = Object.assign({}, DEFAULT_PREFS.enabled);
    for (var ke = 0; ke < prefs.customEngines.length; ke++) {
      var kcid = prefs.customEngines[ke].id;
      keptEnabled[kcid] = !!prefs.enabled[kcid];
    }
    savePrefs({
      order: DEFAULT_ORDER.concat(prefs.customEngines.map(function (c) { return c.id; })),
      enabled: keptEnabled,
      defaultTarget: DEFAULT_PREFS.defaultTarget,
      bilibiliModel: DEFAULT_PREFS.bilibiliModel,
      bilibiliUrl: DEFAULT_PREFS.bilibiliUrl,
      deeplUrl: DEFAULT_PREFS.deeplUrl,
      deeplxUrl: DEFAULT_PREFS.deeplxUrl,
      microsoftRegion: DEFAULT_PREFS.microsoftRegion,
      customEngines: prefs.customEngines
    });
    mioclip.showUI(buildSettingsDoc(mode, tCtx));
    mioclip.toast("已恢复默认内置引擎与顺序", { tone: "success", durationMs: 1800 });
    return true;
  }

  if (ev.action === "save_engine_config") {
    var sid = String(ev.payload || state.engineId || "");
    var sMeta = ENGINES[sid];
    if (Object.prototype.hasOwnProperty.call(vals, "inp_deepl_url")) {
      prefs.deeplUrl = String(vals.inp_deepl_url || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_deeplx_url")) {
      prefs.deeplxUrl = String(vals.inp_deeplx_url || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "sel_bili_model") && vals.sel_bili_model) {
      prefs.bilibiliModel = String(vals.sel_bili_model).trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_bili_url")) {
      prefs.bilibiliUrl = String(vals.inp_bili_url || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_ms_region")) {
      prefs.microsoftRegion = String(vals.inp_ms_region || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_deepl_key")) {
      secrets.deeplKey = String(vals.inp_deepl_key || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_deeplx_token")) {
      secrets.deeplxToken = String(vals.inp_deeplx_token || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_bili_key")) {
      secrets.bilibiliKey = String(vals.inp_bili_key || "").trim();
    }
    if (Object.prototype.hasOwnProperty.call(vals, "inp_ms_key")) {
      secrets.microsoftKey = String(vals.inp_ms_key || "").trim();
    }
    savePrefs(prefs);
    saveSecrets(secrets);
    mioclip.toast((sMeta ? sMeta.name : "引擎") + " 配置已保存", { tone: "success", durationMs: 1600 });
    mioclip.popUI();
    return true;
  }

  if (ev.action === "apply_and_back") {
    var q = String(tCtx.query || "").trim();
    var to = resolveTargetLang(q, tCtx.from, prefs.defaultTarget, true);
    if (q) {
      translateAndShow(q, tCtx.from, to);
    } else {
      mioclip.showUI(buildTranslateCard("", tCtx.from, to, prefs));
    }
    return true;
  }

  return false;
}

function extractPlainTextFromResult(parsed) {
  if (!parsed || parsed.status !== "ok" || !Array.isArray(parsed.children)) return "";
  for (var i = parsed.children.length - 1; i >= 0; i--) {
    var node = parsed.children[i];
    if (node && node.type === "row" && Array.isArray(node.children)) {
      for (var j = 0; j < node.children.length; j++) {
        var btn = node.children[j];
        if (btn && typeof btn.copy === "string" && btn.copy.trim()) {
          return btn.copy.trim();
        }
      }
    }
  }
  for (var k = 0; k < parsed.children.length; k++) {
    var c = parsed.children[k];
    if (c && c.type === "text" && typeof c.text === "string" && c.text.trim()) {
      return c.text.trim();
    }
  }
  return "";
}

exports.actions = function () {
  return [
    {
      title: {
        en: "Multi-Engine Translate",
        "zh-CN": "多引擎翻译"
      },
      icon: CARD_ICON,
      requirements: ["text"],
      code: function (input) {
        var prefs = loadPrefs();
        var to = resolveTargetLang(input.text, "auto", prefs.defaultTarget, true);
        translateAndShow(input.text, "auto", to);
      }
    }
  ];
};

exports.services = {
  "translate.text": function (payload, _options, context) {
    var text = payload && typeof payload === "object" ? String(payload.text || "") : String(payload || "");
    text = text.trim();
    if (!text) return null;
    var prefs = loadPrefs();
    var from = payload && payload.from ? String(payload.from) : "auto";
    var prefTo = payload && payload.to ? String(payload.to) : prefs.defaultTarget;
    var to = resolveTargetLang(text, from, prefTo, true);
    if (context && context.serviceMode === "call") {
      var secrets = loadSecrets();
      var activeEngines = getEnabledEngines(prefs);
      var reqs = [];
      var reqIds = [];
      var results = {};
      for (var i = 0; i < activeEngines.length; i++) {
        var id = activeEngines[i];
        var built = buildEngineRequest(id, text, from, to, prefs, secrets);
        if (!built || built.unconfigured) continue;
        reqIds.push(id);
        reqs.push(built);
      }
      if (!reqs.length) {
        return { text: "", engine: null, from: from, to: to, results: {} };
      }
      mioclip.fetchAll(reqs, function (idx, res) {
        var eid = reqIds[idx];
        if (!eid) return;
        var parsed = parseEngineResponse(eid, text, res);
        var plain = extractPlainTextFromResult(parsed);
        if (plain) {
          results[eid] = plain;
        }
      });
      var firstText = "";
      var firstEngine = null;
      for (var r = 0; r < reqIds.length; r++) {
        var rid = reqIds[r];
        if (results[rid]) {
          firstText = results[rid];
          firstEngine = rid;
          break;
        }
      }
      return { text: firstText, engine: firstEngine, from: from, to: to, results: results };
    }
    translateAndShow(text, from, to);
  }
};

exports.settingsUI = function () {
  return buildSettingsDoc("modal", null);
};

exports.onSettingsAction = function (ev) {
  handleSettingsEvent(ev, "modal");
};

function speakTextSmart(rawText) {
  var text = String(rawText || "").trim();
  if (!text) return;
  try {
    var providers = mioclip.extensions.list({ provides: "tts.speak" }) || [];
    if (providers.length > 0 && providers[0] && providers[0].id) {
      var res = mioclip.extensions.invoke(providers[0].id, {
        service: "tts.speak",
        payload: { text: text }
      });
      if (res && res.ok) return;
    }
  } catch (_) {}
  mioclip.audio.speak(text);
}

exports.onUIAction = function (ev) {
  var state = ev.state || {};
  if (handleSettingsEvent(ev, state.mode || "card")) {
    return;
  }

  var vals = ev.values || {};
  var q = String(vals.query != null ? vals.query : (state.query || ev.text || "")).trim();
  var from = vals.from ? String(vals.from) : (state.from || "auto");
  var prefs = loadPrefs();
  var prefTo = vals.to ? String(vals.to) : (state.to || prefs.defaultTarget || "auto");

  if (ev.action === "speak_text") {
    speakTextSmart(ev.payload);
    return;
  }

  if (ev.action === "speak_query") {
    speakTextSmart(q);
    return;
  }

  if (ev.action === "open_settings") {
    mioclip.showUI(buildSettingsDoc("card", { query: q, from: from, to: prefTo }));
    return;
  }

  var isSubmit = ev.component === "input" && ev.event === "submit";
  var to = resolveTargetLang(q, from, prefTo, isSubmit);
  var secrets = loadSecrets();
  var activeEngines = getEnabledEngines(prefs);

  if (ev.action === "retranslate") {
    if (!q) return;
    if (to !== prefTo) {
      mioclip.patchUI("to", { value: to });
    }
    for (var i = 0; i < activeEngines.length; i++) {
      var id = activeEngines[i];
      mioclip.patchUI(id, {
        status: "loading",
        children: [mioclip.ui.text(id === "youdao" ? "查询中…" : "翻译中…", { tone: "muted", size: "sm" })]
      });
    }
    runEngines(activeEngines, q, from, to, prefs, secrets);
    return;
  }

  if (ev.action === "retry") {
    var eng = String(ev.payload || "");
    if (!getEngineMeta(eng, prefs) || !q) return;
    mioclip.patchUI(eng, {
      status: "loading",
      children: [mioclip.ui.text("重试中…", { tone: "muted", size: "sm" })]
    });
    runEngines([eng], q, from, to, prefs, secrets);
  }
};
