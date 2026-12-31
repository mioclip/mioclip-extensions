"use strict";

// MioClip AI Rewrite & Agents Extension (v2.1.0)
// Supports multiple AI providers & protocols (OpenAI Chat / Responses, Anthropic Messages, Gemini Native)
// with keys encrypted locally in mioclip.storage.secret, plus customizable AI agents, submenu categories,
// and top-level bar promotion.

var PREFS_KEY = "ai_rewrite_prefs_v2";
var SECRETS_KEY = "ai_rewrite_secrets_v2";
var MODELS_CACHE_KEY = "ai_rewrite_models_cache_v2";
var MAX_PROVIDERS = 16;
var MAX_AGENTS = 32;
var MAX_GROUPS = 16;
var GROUP_ALL = "__all__";
var GROUP_UNGROUPED = "__ungrouped__";
var MAX_CACHED_MODELS = 200;
var STREAM_IDLE_TIMEOUT_MS = 30000;

var VALID_API_TYPES = {
  "openai-chat": true,
  "openai-responses": true,
  "anthropic": true,
  "gemini": true
};

var PROVIDER_PRESETS = [
  { id: "", labelZh: "选择预设快速填充…", labelEn: "Apply a provider preset…", apiType: "openai-chat", name: "", baseUrl: "", model: "" },
  { id: "openai-chat", labelZh: "OpenAI · Chat Completions (gpt-4o-mini)", labelEn: "OpenAI · Chat Completions (gpt-4o-mini)", apiType: "openai-chat", name: "OpenAI Chat", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { id: "openai-responses", labelZh: "OpenAI · Responses API (gpt-4.1-mini)", labelEn: "OpenAI · Responses API (gpt-4.1-mini)", apiType: "openai-responses", name: "OpenAI Responses", baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini" },
  { id: "anthropic", labelZh: "Anthropic · Claude Messages (claude-sonnet-4-5)", labelEn: "Anthropic · Claude Messages (claude-sonnet-4-5)", apiType: "anthropic", name: "Claude", baseUrl: "https://api.anthropic.com/v1", model: "claude-sonnet-4-5" },
  { id: "gemini", labelZh: "Google · Gemini 原生 (gemini-2.5-flash)", labelEn: "Google · Gemini Native (gemini-2.5-flash)", apiType: "gemini", name: "Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.5-flash" },
  { id: "deepseek", labelZh: "DeepSeek (deepseek-chat)", labelEn: "DeepSeek (deepseek-chat)", apiType: "openai-chat", name: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { id: "minimax", labelZh: "MiniMax (MiniMax-Text-01)", labelEn: "MiniMax (MiniMax-Text-01)", apiType: "openai-chat", name: "MiniMax", baseUrl: "https://api.minimaxi.com/v1", model: "MiniMax-Text-01" },
  { id: "siliconflow", labelZh: "硅基流动 SiliconFlow (Qwen2.5-7B)", labelEn: "SiliconFlow (Qwen2.5-7B)", apiType: "openai-chat", name: "SiliconFlow", baseUrl: "https://api.siliconflow.cn/v1", model: "Qwen/Qwen2.5-7B-Instruct" },
  { id: "zhipu", labelZh: "智谱 GLM (glm-4-flash)", labelEn: "Zhipu GLM (glm-4-flash)", apiType: "openai-chat", name: "Zhipu GLM", baseUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash" },
  { id: "ollama", labelZh: "本地 Ollama (qwen2.5:7b)", labelEn: "Local Ollama (qwen2.5:7b)", apiType: "openai-chat", name: "Ollama", baseUrl: "http://127.0.0.1:11434/v1", model: "qwen2.5:7b" },
  { id: "lmstudio", labelZh: "本地 LM Studio", labelEn: "Local LM Studio", apiType: "openai-chat", name: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1", model: "local-model" }
];

var ICON_OPTIONS = [
  { value: "iconify:lucide:sparkles", label: "Sparkles (润色)" },
  { value: "iconify:lucide:wand-sparkles", label: "Wand Sparkles (魔法)" },
  { value: "iconify:lucide:bot", label: "Bot (智能体)" },
  { value: "iconify:lucide:spell-check", label: "Spell Check (语法纠错)" },
  { value: "iconify:lucide:list-tree", label: "List Tree (总结要点)" },
  { value: "iconify:lucide:align-left", label: "Align Left (摘要)" },
  { value: "iconify:lucide:minimize-2", label: "Minimize (精简)" },
  { value: "iconify:lucide:maximize-2", label: "Maximize (扩写)" },
  { value: "iconify:lucide:languages", label: "Languages (翻译)" },
  { value: "iconify:lucide:code-2", label: "Code (代码)" },
  { value: "iconify:lucide:terminal", label: "Terminal (终端)" },
  { value: "iconify:lucide:file-text", label: "File Text (文档)" },
  { value: "iconify:lucide:pen-line", label: "Pen Line (写作)" },
  { value: "iconify:lucide:eraser", label: "Eraser (清理)" },
  { value: "iconify:lucide:brain", label: "Brain (深度思考)" },
  { value: "iconify:lucide:lightbulb", label: "Lightbulb (灵感)" },
  { value: "iconify:lucide:message-square", label: "Message (对话)" },
  { value: "iconify:lucide:mail", label: "Mail (邮件)" },
  { value: "iconify:lucide:book-open", label: "Book Open (解释)" },
  { value: "iconify:lucide:search", label: "Search (分析)" },
  { value: "iconify:lucide:quote", label: "Quote (引用)" },
  { value: "iconify:lucide:zap", label: "Zap (快捷)" },
  { value: "iconify:lucide:rocket", label: "Rocket (效率)" },
  { value: "iconify:lucide:star", label: "Star (收藏)" },
  { value: "iconify:lucide:folder", label: "Folder (分类文件夹)" },
  { value: "iconify:lucide:folder-open", label: "Folder Open (展开分类)" },
  { value: "iconify:lucide:briefcase", label: "Briefcase (工作)" },
  { value: "iconify:lucide:globe", label: "Globe (语言/翻译)" },
  { value: "iconify:lucide:graduation-cap", label: "Graduation Cap (学习/学术)" }
];

var LEGACY_ICON_MAP = {
  "spell-check": "iconify:lucide:spell-check",
  "list": "iconify:lucide:list-tree",
  "minimize-2": "iconify:lucide:minimize-2",
  "maximize-2": "iconify:lucide:maximize-2",
  "wand-sparkles": "iconify:lucide:wand-sparkles",
  "bot": "iconify:lucide:bot",
  "pen-line": "iconify:lucide:pen-line",
  "brain": "iconify:lucide:brain"
};

function normalizeIconSpec(raw) {
  var s = String(raw || "").trim();
  if (!s) return "iconify:lucide:sparkles";
  if (LEGACY_ICON_MAP[s]) return LEGACY_ICON_MAP[s];
  if (
    /^iconify:/i.test(s) ||
    /^appicon:/i.test(s) ||
    /^labeled:/i.test(s) ||
    /^text:/i.test(s) ||
    s.toLowerCase() === "text" ||
    s.toLowerCase() === "none" ||
    /^<svg/i.test(s)
  ) {
    return s;
  }
  if (/^[a-z0-9-]+:[a-z0-9-]+$/i.test(s)) {
    return "iconify:" + s;
  }
  return s;
}

function isPresetIcon(spec) {
  for (var i = 0; i < ICON_OPTIONS.length; i++) {
    if (ICON_OPTIONS[i].value === spec) return true;
  }
  return false;
}

var TEMP_VALUES = ["0", "0.2", "0.3", "0.5", "0.7", "0.9", "1"];

function isZh() {
  var loc = String((mioclip.context && (mioclip.context.locale || mioclip.context.language)) || "").toLowerCase();
  if (!loc) return true;
  return loc.indexOf("zh") === 0;
}

function tr(zh, en) {
  return isZh() ? zh : en;
}

function isLocalUrl(baseUrl) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(String(baseUrl || "").trim());
}

function normalizeApiType(raw) {
  var t = String(raw || "").trim().toLowerCase();
  return VALID_API_TYPES[t] ? t : "openai-chat";
}

function getApiTypeShortLabel(apiType) {
  var t = normalizeApiType(apiType);
  if (t === "openai-responses") return "Responses";
  if (t === "anthropic") return "Claude";
  if (t === "gemini") return "Gemini";
  return "Chat";
}

function getApiTypeOptions() {
  return [
    { value: "openai-chat", label: tr("OpenAI Chat Completions（通用兼容）", "OpenAI Chat Completions (Compatible)") },
    { value: "openai-responses", label: tr("OpenAI Responses API (/v1/responses)", "OpenAI Responses API (/v1/responses)") },
    { value: "anthropic", label: tr("Anthropic Claude Messages (/v1/messages)", "Anthropic Claude Messages (/v1/messages)") },
    { value: "gemini", label: tr("Google Gemini 原生 (generateContent)", "Google Gemini Native (generateContent)") }
  ];
}

function resolveProviderEndpoint(apiType, baseUrl, model, stream) {
  var t = normalizeApiType(apiType);
  var b = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!b) return "";
  if (t === "openai-responses") {
    if (/\/responses$/i.test(b)) return b;
    return b + "/responses";
  }
  if (t === "anthropic") {
    if (/\/messages$/i.test(b)) return b;
    if (/\/v1$/i.test(b)) return b + "/messages";
    return b + "/v1/messages";
  }
  if (t === "gemini") {
    if (/:(stream)?generateContent(\?|$)/i.test(b)) return b;
    if (/^https?:\/\/generativelanguage\.googleapis\.com$/i.test(b)) b += "/v1beta";
    var cleanModel = String(model || "").trim().replace(/^models\//i, "");
    if (!cleanModel) return "";
    return (
      b +
      "/models/" +
      encodeURIComponent(cleanModel) +
      (stream ? ":streamGenerateContent?alt=sse" : ":generateContent")
    );
  }
  if (/\/chat\/completions$/i.test(b)) return b;
  return b + "/chat/completions";
}

function resolveChatEndpoint(baseUrl) {
  return resolveProviderEndpoint("openai-chat", baseUrl, "", false);
}

function resolveModelsEndpoint(apiType, baseUrl) {
  var t = normalizeApiType(apiType);
  var b = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!b) return "";
  if (t === "gemini") {
    b = b.replace(/\/models\/[^/?]+(?::[^/?]+)?(?:\?.*)?$/i, "").replace(/\/+$/, "");
    if (/^https?:\/\/generativelanguage\.googleapis\.com$/i.test(b)) b += "/v1beta";
    if (/\/models$/i.test(b)) return b + "?pageSize=200";
    return b + "/models?pageSize=200";
  }
  if (t === "anthropic") {
    b = b.replace(/\/messages$/i, "").replace(/\/+$/, "");
    if (/\/models$/i.test(b)) return b;
    if (/\/v1$/i.test(b)) return b + "/models";
    return b + "/v1/models";
  }
  b = b.replace(/\/(chat\/completions|responses)$/i, "").replace(/\/+$/, "");
  if (/\/models$/i.test(b)) return b;
  return b + "/models";
}

function buildModelsHeaders(apiType, apiKey) {
  var t = normalizeApiType(apiType);
  var key = String(apiKey || "").trim();
  var headers = {};
  if (t === "anthropic") {
    if (key) headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
  } else if (t === "gemini") {
    if (key) headers["x-goog-api-key"] = key;
  } else {
    if (key) headers.Authorization = "Bearer " + key;
  }
  return headers;
}

function parseModelsResponse(apiType, data) {
  var t = normalizeApiType(apiType);
  var rawList = [];
  if (t === "gemini") {
    rawList = data && Array.isArray(data.models) ? data.models : [];
  } else if (t === "anthropic") {
    rawList = data && Array.isArray(data.data) ? data.data : (data && Array.isArray(data.models) ? data.models : []);
  } else {
    if (Array.isArray(data)) rawList = data;
    else if (data && Array.isArray(data.data)) rawList = data.data;
    else if (data && Array.isArray(data.models)) rawList = data.models;
  }
  var seen = {};
  var out = [];
  for (var i = 0; i < rawList.length; i++) {
    var m = rawList[i];
    var id = "";
    var label = "";
    if (t === "gemini") {
      if (!m || typeof m !== "object") continue;
      if (Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.indexOf("generateContent") < 0) {
        continue;
      }
      id = String(m.name || "").trim().replace(/^models\//i, "");
      var dName = String(m.displayName || "").trim();
      label = dName && dName !== id ? (id + " · " + dName) : id;
    } else if (t === "anthropic") {
      if (!m || typeof m !== "object") continue;
      id = String(m.id || "").trim();
      var aName = String(m.display_name || "").trim();
      label = aName && aName !== id ? (id + " · " + aName) : id;
    } else {
      id = typeof m === "string" ? m.trim() : String((m && m.id) || "").trim();
      label = id;
    }
    if (!id || seen[id]) continue;
    seen[id] = true;
    out.push({ value: id, label: label });
  }
  out.sort(function (a, b) {
    return a.value.localeCompare(b.value);
  });
  return out.slice(0, MAX_CACHED_MODELS);
}

function renderPrompt(template, text) {
  var tpl = String(template || "");
  var input = String(text || "");
  var hasToken = tpl.indexOf("{{text}}") >= 0 || tpl.indexOf("${选中的文字}") >= 0;
  if (!hasToken) {
    return tpl ? (tpl + "\n\n" + input) : input;
  }
  return tpl
    .split("{{text}}").join(input)
    .split("${选中的文字}").join(input);
}

function buildDefaultProviders() {
  return [
    {
      id: "p_default",
      apiType: "openai-chat",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      temperature: 0.3,
      thinkingEffort: "",
      stream: true
    }
  ];
}

function buildDefaultAgents() {
  if (isZh()) {
    return [
      {
        id: "ag_polish",
        name: "润色",
        icon: "iconify:lucide:sparkles",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: true,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "你是专业编辑。请润色以下文字，使其更清晰自然、表达专业，同时保留原意和原始语言。只返回润色后的结果：\n\n{{text}}"
      },
      {
        id: "ag_grammar",
        name: "语法纠错",
        icon: "iconify:lucide:spell-check",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: true,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "请修正以下文字中的拼写、标点和语法错误，保持原有语气和语言。只返回修正后的文字：\n\n{{text}}"
      },
      {
        id: "ag_summarize",
        name: "总结要点",
        icon: "iconify:lucide:list-tree",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: true,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "请用简洁的要点列表总结以下文字的核心内容，使用相同语言，不超过 5 条：\n\n{{text}}"
      },
      {
        id: "ag_shorten",
        name: "精简",
        icon: "iconify:lucide:minimize-2",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: true,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "请在不丢失关键信息的前提下大幅精简以下文字，使用相同语言。只返回精简后的结果：\n\n{{text}}"
      },
      {
        id: "ag_expand",
        name: "扩写",
        icon: "iconify:lucide:maximize-2",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: true,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "请在保留原意和语言的前提下，适当补充细节和过渡使以下文字更充实流畅。只返回扩写后的结果：\n\n{{text}}"
      },
      {
        id: "ag_translate",
        name: "中英互译",
        icon: "iconify:lucide:languages",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: false,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "",
        systemPrompt: "",
        prompt: "中英互译以下文字（中文译英文，英文译中文），只返回译文，不要解释：\n\n{{text}}"
      },
      {
        id: "ag_code",
        name: "解释代码",
        icon: "iconify:lucide:code-2",
        displayMode: "",
        groupId: "",
        pinToTop: false,
        enabled: false,
        providerId: "",
        model: "",
        temperature: "",
        outputMode: "preview",
        systemPrompt: "",
        prompt: "请用简洁清晰的中文逐段解释以下代码的作用、逻辑和关键细节：\n\n{{text}}"
      }
    ];
  }
  return [
    {
      id: "ag_polish",
      name: "Polish",
      icon: "iconify:lucide:sparkles",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: true,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "You are a professional editor. Polish the text below to be clearer, more natural, and well-written while preserving its original meaning and language. Output only the revised text:\n\n{{text}}"
    },
    {
      id: "ag_grammar",
      name: "Fix Grammar",
      icon: "iconify:lucide:spell-check",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: true,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "Fix spelling, punctuation, and grammar errors in the text below while keeping its original tone and language. Output only the corrected text:\n\n{{text}}"
    },
    {
      id: "ag_summarize",
      name: "Summarize",
      icon: "iconify:lucide:list-tree",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: true,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "Summarize the key points of the text below as concise bullet points (at most 5) in the same language:\n\n{{text}}"
    },
    {
      id: "ag_shorten",
      name: "Shorten",
      icon: "iconify:lucide:minimize-2",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: true,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "Rewrite the text below to be noticeably shorter and more concise without losing key information, in the same language. Output only the shortened text:\n\n{{text}}"
    },
    {
      id: "ag_expand",
      name: "Expand",
      icon: "iconify:lucide:maximize-2",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: true,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "Expand and elaborate on the text below with clear details and smooth transitions while preserving the original intent and language. Output only the expanded text:\n\n{{text}}"
    },
    {
      id: "ag_translate",
      name: "Translate ZH/EN",
      icon: "iconify:lucide:languages",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: false,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "",
      systemPrompt: "",
      prompt: "Translate between Chinese and English (Chinese to English, English to Chinese). Output only the translation:\n\n{{text}}"
    },
    {
      id: "ag_code",
      name: "Explain Code",
      icon: "iconify:lucide:code-2",
      displayMode: "",
      groupId: "",
      pinToTop: false,
      enabled: false,
      providerId: "",
      model: "",
      temperature: "",
      outputMode: "preview",
      systemPrompt: "",
      prompt: "Explain what the following code does, step by step, clearly and concisely:\n\n{{text}}"
    }
  ];
}

function getPrefsStore() {
  return mioclip.storage.sync;
}

function clampTemp(val, fallback) {
  var n = Number(val);
  if (isNaN(n) || n < 0 || n > 2) return fallback;
  return Math.round(n * 100) / 100;
}

function normalizeProviderThinking(raw) {
  var v = String(raw || "").trim().toLowerCase();
  if (v === "off" || v === "low" || v === "medium" || v === "high") return v;
  return "";
}

function normalizeAgentThinking(raw) {
  var v = String(raw || "").trim().toLowerCase();
  if (v === "auto" || v === "off" || v === "low" || v === "medium" || v === "high") return v;
  return "";
}

function resolveThinkingEffort(agentThinking, providerThinking) {
  var ag = normalizeAgentThinking(agentThinking);
  if (ag === "auto") return "";
  if (ag) return ag;
  return normalizeProviderThinking(providerThinking);
}

function getThinkingShortLabel(effort) {
  var v = normalizeProviderThinking(effort);
  if (v === "off") return tr("思考: 关闭", "Thinking: Off");
  if (v === "low") return tr("思考: 低", "Thinking: Low");
  if (v === "medium") return tr("思考: 中", "Thinking: Medium");
  if (v === "high") return tr("思考: 高", "Thinking: High");
  return "";
}

function normalizeProvider(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = String(raw.id || "").trim();
  if (!id || !/^[a-zA-Z0-9_-]{1,36}$/.test(id)) return null;
  var apiType = normalizeApiType(raw.apiType);
  var defaultUrl =
    apiType === "anthropic"
      ? "https://api.anthropic.com/v1"
      : (apiType === "gemini"
        ? "https://generativelanguage.googleapis.com/v1beta"
        : "https://api.openai.com/v1");
  var defaultModel =
    apiType === "anthropic"
      ? "claude-sonnet-4-5"
      : (apiType === "gemini"
        ? "gemini-2.5-flash"
        : (apiType === "openai-responses" ? "gpt-4.1-mini" : "gpt-4o-mini"));
  return {
    id: id,
    apiType: apiType,
    name: String(raw.name || "").trim() || getApiTypeShortLabel(apiType),
    baseUrl: String(raw.baseUrl || "").trim() || defaultUrl,
    model: String(raw.model || "").trim() || defaultModel,
    temperature: clampTemp(raw.temperature, 0.3),
    thinkingEffort: normalizeProviderThinking(raw.thinkingEffort),
    stream: typeof raw.stream === "boolean" ? raw.stream : true
  };
}

function normalizeGroup(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = String(raw.id || "").trim();
  if (!id || !/^[a-zA-Z0-9_-]{1,36}$/.test(id)) return null;
  var displayMode = String(raw.displayMode || "labeled").trim();
  if (displayMode !== "icon" && displayMode !== "labeled" && displayMode !== "text") {
    displayMode = "labeled";
  }
  return {
    id: id,
    name: String(raw.name || "").trim() || "Group",
    icon: normalizeIconSpec(raw.icon || "iconify:lucide:folder"),
    displayMode: displayMode,
    pinToTop: !!raw.pinToTop
  };
}

function normalizeAgent(raw) {
  if (!raw || typeof raw !== "object") return null;
  var id = String(raw.id || "").trim();
  if (!id || !/^[a-zA-Z0-9_-]{1,36}$/.test(id)) return null;
  var outMode = String(raw.outputMode || "").trim();
  if (outMode !== "preview" && outMode !== "diff" && outMode !== "copy" && outMode !== "paste") {
    outMode = "";
  }
  var tempStr = raw.temperature === undefined || raw.temperature === null ? "" : String(raw.temperature).trim();
  if (tempStr !== "") {
    var tn = Number(tempStr);
    tempStr = (!isNaN(tn) && tn >= 0 && tn <= 2) ? String(Math.round(tn * 100) / 100) : "";
  }
  var displayMode = String(raw.displayMode || "").trim();
  if (displayMode !== "icon" && displayMode !== "labeled" && displayMode !== "text") {
    displayMode = "";
  }
  return {
    id: id,
    name: String(raw.name || "").trim() || "Agent",
    icon: normalizeIconSpec(raw.icon),
    displayMode: displayMode,
    groupId: String(raw.groupId || "").trim(),
    pinToTop: !!raw.pinToTop,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : true,
    providerId: String(raw.providerId || "").trim(),
    model: String(raw.model || "").trim(),
    temperature: tempStr,
    thinkingEffort: normalizeAgentThinking(raw.thinkingEffort),
    outputMode: outMode,
    systemPrompt: String(raw.systemPrompt || "").trim(),
    prompt: String(raw.prompt || "")
  };
}

function loadPrefs() {
  var store = getPrefsStore();
  var stored = null;
  try {
    stored = store ? store.get(PREFS_KEY) : null;
  } catch (_) {}
  var src = stored && typeof stored === "object" ? stored : {};

  var providers = [];
  var pSeen = {};
  if (Array.isArray(src.providers)) {
    for (var i = 0; i < src.providers.length && providers.length < MAX_PROVIDERS; i++) {
      var p = normalizeProvider(src.providers[i]);
      if (p && !pSeen[p.id]) {
        pSeen[p.id] = true;
        providers.push(p);
      }
    }
  }
  if (providers.length === 0) {
    providers = buildDefaultProviders();
    pSeen[providers[0].id] = true;
  }

  var defaultProviderId = String(src.defaultProviderId || "").trim();
  if (!pSeen[defaultProviderId]) defaultProviderId = providers[0].id;

  var groups = [];
  var gSeen = {};
  if (Array.isArray(src.groups)) {
    for (var g = 0; g < src.groups.length && groups.length < MAX_GROUPS; g++) {
      var grp = normalizeGroup(src.groups[g]);
      if (grp && !gSeen[grp.id]) {
        gSeen[grp.id] = true;
        groups.push(grp);
      }
    }
  }

  var agents = [];
  var aSeen = {};
  if (Array.isArray(src.agents)) {
    for (var j = 0; j < src.agents.length && agents.length < MAX_AGENTS; j++) {
      var a = normalizeAgent(src.agents[j]);
      if (a && !aSeen[a.id]) {
        aSeen[a.id] = true;
        if (a.providerId && !pSeen[a.providerId]) a.providerId = "";
        if (a.groupId && !gSeen[a.groupId]) a.groupId = "";
        agents.push(a);
      }
    }
  } else {
    agents = buildDefaultAgents();
  }

  var defaultOutputMode = String(src.defaultOutputMode || "preview");
  if (
    defaultOutputMode !== "preview" &&
    defaultOutputMode !== "diff" &&
    defaultOutputMode !== "copy" &&
    defaultOutputMode !== "paste"
  ) {
    defaultOutputMode = "preview";
  }
  var buttonStyle = String(src.buttonStyle || "icon");
  if (buttonStyle !== "icon" && buttonStyle !== "labeled" && buttonStyle !== "text") {
    buttonStyle = "icon";
  }

  return {
    collapseMenu: typeof src.collapseMenu === "boolean" ? src.collapseMenu : true,
    buttonStyle: buttonStyle,
    defaultOutputMode: defaultOutputMode,
    defaultProviderId: defaultProviderId,
    providers: providers,
    groups: groups,
    agents: agents
  };
}

function savePrefs(prefs) {
  var store = getPrefsStore();
  if (!store || typeof store.set !== "function") return;
  try {
    store.set(PREFS_KEY, prefs);
  } catch (_) {}
}

function loadSecrets() {
  var out = { keys: {} };
  try {
    var raw = mioclip.storage.secret.get(SECRETS_KEY);
    if (raw && typeof raw === "object" && raw.keys && typeof raw.keys === "object") {
      out.keys = raw.keys;
    }
  } catch (_) {}
  return out;
}

function saveSecrets(secrets) {
  try {
    mioclip.storage.secret.set(SECRETS_KEY, { keys: secrets.keys || {} });
  } catch (_) {}
}

function getLocalStore() {
  return mioclip.storage;
}

function loadModelsCache() {
  var store = getLocalStore();
  try {
    var raw = store ? store.get(MODELS_CACHE_KEY) : null;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
  } catch (_) {}
  return {};
}

function saveModelsCache(cache) {
  var store = getLocalStore();
  if (!store || typeof store.set !== "function") return;
  try {
    store.set(MODELS_CACHE_KEY, cache || {});
  } catch (_) {}
}

function normalizeModelOptionList(list) {
  if (!Array.isArray(list)) return [];
  var out = [];
  var seen = {};
  for (var i = 0; i < list.length && out.length < MAX_CACHED_MODELS; i++) {
    var item = list[i];
    var val = typeof item === "string" ? item.trim() : String((item && item.value) || "").trim();
    if (!val || seen[val]) continue;
    seen[val] = true;
    var lbl = (item && typeof item === "object" && item.label) ? String(item.label) : val;
    out.push({ value: val, label: lbl });
  }
  return out;
}

function getCachedModelsForProvider(providerId) {
  if (!providerId) return [];
  var cache = loadModelsCache();
  return normalizeModelOptionList(cache[providerId]);
}

function setCachedModelsForProvider(providerId, list) {
  if (!providerId) return;
  var cache = loadModelsCache();
  var clean = normalizeModelOptionList(list);
  if (clean.length) cache[providerId] = clean;
  else delete cache[providerId];
  saveModelsCache(cache);
}

function deleteCachedModelsForProvider(providerId) {
  if (!providerId) return;
  var cache = loadModelsCache();
  if (Object.prototype.hasOwnProperty.call(cache, providerId)) {
    delete cache[providerId];
    saveModelsCache(cache);
  }
}

function findProvider(prefs, id) {
  if (!prefs || !Array.isArray(prefs.providers)) return null;
  for (var i = 0; i < prefs.providers.length; i++) {
    if (prefs.providers[i].id === id) return prefs.providers[i];
  }
  return null;
}

function findAgent(prefs, id) {
  if (!prefs || !Array.isArray(prefs.agents)) return null;
  for (var i = 0; i < prefs.agents.length; i++) {
    if (prefs.agents[i].id === id) return prefs.agents[i];
  }
  return null;
}

function findGroup(prefs, id) {
  if (!prefs || !Array.isArray(prefs.groups)) return null;
  for (var i = 0; i < prefs.groups.length; i++) {
    if (prefs.groups[i].id === id) return prefs.groups[i];
  }
  return null;
}

function resolveGroupFilter(prefs, filterId) {
  var f = String(filterId || "").trim();
  if (f === GROUP_ALL || f === GROUP_UNGROUPED) return f;
  if (f && findGroup(prefs, f)) return f;
  return GROUP_ALL;
}

function resolveProviderForAgent(prefs, agent) {
  if (agent && agent.providerId) {
    var bound = findProvider(prefs, agent.providerId);
    if (bound) return bound;
  }
  var def = findProvider(prefs, prefs.defaultProviderId);
  if (def) return def;
  return prefs.providers && prefs.providers.length ? prefs.providers[0] : null;
}

function nextId(prefix, existingList) {
  var used = {};
  for (var i = 0; i < existingList.length; i++) {
    used[existingList[i].id] = true;
  }
  var seq = 1;
  while (used[prefix + seq]) seq++;
  return prefix + seq;
}

// ---------------------------------------------------------------------------
// Request Execution Engine (4 Native Protocols + Streaming SSE)
// ---------------------------------------------------------------------------
function extractErrorSnippet(resp) {
  try {
    var body = String((resp && resp.text()) || "").trim();
    if (!body) return "";
    try {
      var parsed = JSON.parse(body);
      var obj = Array.isArray(parsed) ? parsed[0] : parsed;
      var msg = obj && obj.error && (obj.error.message || obj.error);
      if (typeof msg === "string" && msg.trim()) return msg.trim().slice(0, 140);
    } catch (_) {}
    return body.slice(0, 140);
  } catch (_) {
    return "";
  }
}

function buildProtocolRequest(apiType, opts) {
  var t = normalizeApiType(apiType);
  var apiKey = String((opts && opts.apiKey) || "").trim();
  var model = String((opts && opts.model) || "").trim();
  var baseUrl = String((opts && opts.baseUrl) || "").trim().toLowerCase();
  var userPrompt = String((opts && opts.userPrompt) || "");
  var systemPrompt = String((opts && opts.systemPrompt) || "").trim();
  var stream = !!(opts && opts.stream);
  var isTest = !!(opts && opts.isTest);
  var temp = clampTemp(opts && opts.temperature, 0.3);
  var thinkingEffort = isTest ? "" : normalizeProviderThinking(opts && opts.thinkingEffort);

  var headers = { "Content-Type": "application/json" };
  var body;

  if (t === "openai-responses") {
    if (apiKey) headers.Authorization = "Bearer " + apiKey;
    body = { model: model, input: userPrompt, stream: stream };
    if (systemPrompt) body.instructions = systemPrompt;
    if (isTest) {
      body.max_output_tokens = 16;
    } else {
      if (thinkingEffort) {
        var rEff = thinkingEffort === "off"
          ? (/^(o1|o3|o4)/i.test(model) ? "low" : "none")
          : thinkingEffort;
        body.reasoning = { effort: rEff };
      }
      if (!/^(o1|o3|o4|gpt-5)/i.test(model) && (!thinkingEffort || thinkingEffort === "off")) {
        body.temperature = temp;
      }
    }
    return { headers: headers, body: body };
  }

  if (t === "anthropic") {
    if (apiKey) headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    body = {
      model: model,
      max_tokens: isTest ? 16 : 4096,
      stream: stream,
      messages: [{ role: "user", content: userPrompt }]
    };
    if (systemPrompt) body.system = systemPrompt;
    if (!isTest) {
      if (thinkingEffort === "off") {
        body.thinking = { type: "disabled" };
        body.temperature = Math.max(0, Math.min(1, temp));
      } else if (thinkingEffort) {
        var aBudget = thinkingEffort === "low" ? 1024 : (thinkingEffort === "medium" ? 4096 : 10240);
        body.thinking = { type: "enabled", budget_tokens: aBudget };
        body.max_tokens = Math.max(4096, aBudget + 4096);
      } else {
        body.temperature = Math.max(0, Math.min(1, temp));
      }
    }
    return { headers: headers, body: body };
  }

  if (t === "gemini") {
    if (apiKey) headers["x-goog-api-key"] = apiKey;
    var genCfg = isTest ? { maxOutputTokens: 16 } : { temperature: temp };
    if (!isTest && thinkingEffort) {
      if (/gemini-3/i.test(model)) {
        var gLvl = thinkingEffort === "off"
          ? (/pro/i.test(model) ? "LOW" : "MINIMAL")
          : thinkingEffort.toUpperCase();
        genCfg.thinkingConfig = { thinkingLevel: gLvl };
      } else {
        var gBudget = thinkingEffort === "off"
          ? (/2\.5-pro/i.test(model) ? 128 : 0)
          : (thinkingEffort === "low" ? 1024 : (thinkingEffort === "medium" ? 4096 : 12288));
        genCfg.thinkingConfig = { thinkingBudget: gBudget };
      }
    }
    body = {
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: genCfg
    };
    if (systemPrompt) {
      body.systemInstruction = { parts: [{ text: systemPrompt }] };
    }
    return { headers: headers, body: body };
  }

  // Default: openai-chat
  if (apiKey) headers.Authorization = "Bearer " + apiKey;
  var messages = [];
  if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
  messages.push({ role: "user", content: userPrompt });
  var isOSeries = /^(o1|o3|o4)/i.test(model);
  var isChatReasoning = isOSeries || /^gpt-5/i.test(model);
  var isDashScopeOrQwen = /dashscope|aliyuncs\.com|siliconflow/i.test(baseUrl) || /^qwen3/i.test(model);
  var isVolcOrGlm = /volces\.com|bigmodel\.cn/i.test(baseUrl) || /^(glm-4\.5|glm-z1|doubao-seed)/i.test(model);
  body = {
    model: model,
    stream: stream,
    messages: messages
  };
  if (!isChatReasoning) {
    body.temperature = temp;
  }
  if (!isTest && thinkingEffort) {
    if (thinkingEffort === "off") {
      if (isDashScopeOrQwen) {
        body.enable_thinking = false;
      } else if (isVolcOrGlm) {
        body.thinking = { type: "disabled" };
      } else if (isOSeries) {
        body.reasoning_effort = "low";
      } else {
        body.reasoning_effort = "none";
      }
    } else {
      body.reasoning_effort = thinkingEffort;
      if (isDashScopeOrQwen) body.enable_thinking = true;
      if (isVolcOrGlm) body.thinking = { type: "enabled" };
    }
  }
  if (isTest) {
    if (isChatReasoning) body.max_completion_tokens = 16;
    else body.max_tokens = 8;
  }
  return { headers: headers, body: body };
}

function extractGeminiPartsText(parts) {
  if (!Array.isArray(parts)) return "";
  var out = "";
  for (var i = 0; i < parts.length; i++) {
    var pt = parts[i];
    if (pt && !pt.thought && typeof pt.text === "string") {
      out += pt.text;
    }
  }
  return out;
}

function extractSseDelta(apiType, json) {
  if (!json || typeof json !== "object") return { delta: "", doneText: "", error: "" };
  var t = normalizeApiType(apiType);

  if (t === "openai-responses") {
    if (json.type === "response.output_text.delta" && typeof json.delta === "string") {
      return { delta: json.delta, doneText: "", error: "" };
    }
    if (json.type === "response.output_text.done" && typeof json.text === "string") {
      return { delta: "", doneText: json.text, error: "" };
    }
    if (json.type === "response.completed" && json.response) {
      return { delta: "", doneText: extractNonStreamText("openai-responses", json.response), error: "" };
    }
    if (json.type === "error") {
      var rErr = (json.error && json.error.message) || json.message || "Responses API error";
      return { delta: "", doneText: "", error: String(rErr) };
    }
    if (json.type === "response.failed") {
      var fErr = (json.response && json.response.error && json.response.error.message) || "Response failed";
      return { delta: "", doneText: "", error: String(fErr) };
    }
    return { delta: "", doneText: "", error: "" };
  }

  if (t === "anthropic") {
    if (json.type === "content_block_delta" && json.delta && json.delta.type === "text_delta" && typeof json.delta.text === "string") {
      return { delta: json.delta.text, doneText: "", error: "" };
    }
    if (json.type === "error") {
      var aErr = (json.error && json.error.message) || "Anthropic API error";
      return { delta: "", doneText: "", error: String(aErr) };
    }
    return { delta: "", doneText: "", error: "" };
  }

  if (t === "gemini") {
    if (json.error && json.error.message) {
      return { delta: "", doneText: "", error: String(json.error.message) };
    }
    var parts = json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
    return { delta: extractGeminiPartsText(parts), doneText: "", error: "" };
  }

  // Default: openai-chat
  var delta =
    json.choices &&
    json.choices[0] &&
    json.choices[0].delta &&
    json.choices[0].delta.content;
  return { delta: typeof delta === "string" ? delta : "", doneText: "", error: "" };
}

function extractNonStreamText(apiType, data) {
  if (!data || typeof data !== "object") return "";
  var t = normalizeApiType(apiType);

  if (t === "openai-responses") {
    if (typeof data.output_text === "string" && data.output_text) return data.output_text;
    var rOut = "";
    if (Array.isArray(data.output)) {
      for (var i = 0; i < data.output.length; i++) {
        var item = data.output[i];
        if (!item || !Array.isArray(item.content)) continue;
        for (var j = 0; j < item.content.length; j++) {
          var blk = item.content[j];
          if (blk && blk.type === "output_text" && typeof blk.text === "string") {
            rOut += blk.text;
          }
        }
      }
    }
    return rOut;
  }

  if (t === "anthropic") {
    var aOut = "";
    if (Array.isArray(data.content)) {
      for (var k = 0; k < data.content.length; k++) {
        var c = data.content[k];
        if (c && c.type === "text" && typeof c.text === "string") {
          aOut += c.text;
        }
      }
    }
    return aOut;
  }

  if (t === "gemini") {
    var parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    return extractGeminiPartsText(parts);
  }

  return String(
    (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || ""
  );
}

async function runAgent(agentId, rawText) {
  var text = String(rawText || "").trim();
  if (!text) return;

  var prefs = loadPrefs();
  var agent = findAgent(prefs, agentId);
  if (!agent) {
    mioclip.showFailure(tr("未找到该智能体配置", "Agent not found"));
    return;
  }
  var provider = resolveProviderForAgent(prefs, agent);
  if (!provider) {
    mioclip.showFailure(tr("请先在扩展设置中配置 AI 服务商", "Please configure an AI provider in Settings"));
    return;
  }
  var apiType = normalizeApiType(provider.apiType);
  var model = agent.model || provider.model || "gpt-4o-mini";
  var temperature = agent.temperature !== "" ? clampTemp(agent.temperature, provider.temperature) : provider.temperature;
  var outputMode = agent.outputMode || prefs.defaultOutputMode || "preview";
  var useStream = provider.stream !== false;
  var endpoint = resolveProviderEndpoint(apiType, provider.baseUrl, model, useStream);
  if (!/^https?:\/\//i.test(endpoint)) {
    mioclip.showFailure(tr("服务商 API 地址无效：" + provider.name, "Invalid API URL for provider: " + provider.name));
    return;
  }

  var secrets = loadSecrets();
  var apiKey = String((secrets.keys && secrets.keys[provider.id]) || "").trim();
  if (!apiKey && !isLocalUrl(provider.baseUrl)) {
    mioclip.showText(
      tr(
        "请先在「AI 改写与智能体」设置 → AI 服务商中填写「" + provider.name + "」的 API 密钥",
        "Please configure the API key for \"" + provider.name + "\" in Settings → AI Providers"
      ),
      { preview: true }
    );
    return;
  }

  var thinkingEffort = resolveThinkingEffort(agent.thinkingEffort, provider.thinkingEffort);
  var reqSpec = buildProtocolRequest(apiType, {
    apiKey: apiKey,
    model: model,
    baseUrl: provider.baseUrl,
    temperature: temperature,
    thinkingEffort: thinkingEffort,
    stream: useStream,
    userPrompt: renderPrompt(agent.prompt, text),
    systemPrompt: agent.systemPrompt,
    isTest: false
  });

  var sseBuf = "";
  var acc = "";
  var fallbackDoneText = "";
  var streamErr = "";
  var parseSseLine = function (line) {
    var t = String(line || "").trim();
    if (t.indexOf("data:") !== 0) return;
    var payload = t.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      var json = JSON.parse(payload);
      var parsed = extractSseDelta(apiType, json);
      if (parsed.error && !streamErr) streamErr = parsed.error;
      if (parsed.doneText && !fallbackDoneText) fallbackDoneText = parsed.doneText;
      if (parsed.delta) {
        acc += parsed.delta;
        if (outputMode === "preview") {
          mioclip.showText(acc, { preview: true });
        } else if (outputMode === "diff") {
          if (typeof mioclip.showDiff === "function") {
            mioclip.showDiff(text, acc, {
              mode: "inline",
              title: agent.name
            });
          } else {
            mioclip.showText(acc, { preview: true });
          }
        }
      }
    } catch (_) {}
  };

  var fetchOpts = {
    method: "POST",
    headers: reqSpec.headers,
    body: JSON.stringify(reqSpec.body),
    timeout: 60000
  };
  if (useStream) {
    fetchOpts.idleTimeout = STREAM_IDLE_TIMEOUT_MS;
    fetchOpts.onChunk = function (chunk) {
      sseBuf += String(chunk || "");
      var lines = sseBuf.split(/\r?\n/);
      sseBuf = lines.pop() || "";
      for (var i = 0; i < lines.length; i++) {
        parseSseLine(lines[i]);
      }
    };
  }

  var resp;
  try {
    resp = await mioclip.fetch(endpoint, fetchOpts);
  } catch (err) {
    var emsg = String((err && err.message) || err);
    mioclip.showFailure(tr(provider.name + " 请求失败：" + emsg.slice(0, 120), provider.name + " request failed: " + emsg.slice(0, 120)));
    return;
  }

  if (!resp.ok) {
    var detail = extractErrorSnippet(resp);
    mioclip.showFailure(
      provider.name + " API (" + resp.status + ")" + (detail ? ": " + detail : "")
    );
    return;
  }

  if (useStream && sseBuf.trim()) {
    parseSseLine(sseBuf);
  }

  var out = acc.trim() || fallbackDoneText.trim();
  if (!out && streamErr) {
    mioclip.showFailure(provider.name + " API: " + streamErr.slice(0, 140));
    return;
  }
  if (!out) {
    try {
      var data = await resp.json();
      out = String(extractNonStreamText(apiType, data) || "").trim();
    } catch (_) {}
  }

  if (!out) {
    mioclip.showFailure(tr("未返回有效文本内容", "No text returned from API"));
    return;
  }

  if (outputMode === "paste") {
    mioclip.pasteText(out);
  } else if (outputMode === "copy") {
    mioclip.copyText(out);
    mioclip.showSuccess(tr("已复制到剪贴板", "Copied to clipboard"));
  } else if (outputMode === "diff") {
    if (typeof mioclip.showDiff === "function") {
      mioclip.showDiff(text, out, {
        mode: "inline",
        title: agent.name
      });
    } else {
      mioclip.showText(out, { preview: true });
    }
  } else {
    mioclip.showText(out, { preview: true });
  }
}

// ---------------------------------------------------------------------------
// Settings UI
// ---------------------------------------------------------------------------
function getOutputModeOptions(includeInherit) {
  var opts = [];
  if (includeInherit) {
    opts.push({ value: "", label: tr("跟随全局默认", "Follow Global Default") });
  }
  opts.push(
    { value: "preview", label: tr("气泡预览（可点击粘贴）", "Preview Bubble") },
    { value: "diff", label: tr("Diff 对比预览", "Diff Preview") },
    { value: "copy", label: tr("复制到剪贴板", "Copy to Clipboard") },
    { value: "paste", label: tr("直接粘贴替换", "Paste & Replace") }
  );
  return opts;
}

function getTempOptions(includeInherit) {
  var opts = [];
  if (includeInherit) {
    opts.push({ value: "", label: tr("跟随服务商默认", "Follow Provider Default") });
  }
  for (var i = 0; i < TEMP_VALUES.length; i++) {
    opts.push({ value: TEMP_VALUES[i], label: TEMP_VALUES[i] });
  }
  return opts;
}

function getThinkingOptions(isAgent) {
  var opts = [];
  if (isAgent) {
    opts.push(
      { value: "", label: tr("跟随服务商默认", "Follow Provider Default") },
      { value: "auto", label: tr("模型默认（不传参数）", "Model Default (omit)") }
    );
  } else {
    opts.push({ value: "", label: tr("默认（跟随模型）", "Default (Model)") });
  }
  opts.push(
    { value: "off", label: tr("关闭思考（最快）", "Off (Fastest)") },
    { value: "low", label: tr("低（轻度思考）", "Low") },
    { value: "medium", label: tr("中（均衡思考）", "Medium") },
    { value: "high", label: tr("高（深度思考）", "High") }
  );
  return opts;
}

function buildProviderStatusBadge(provider, secrets) {
  var key = String((secrets.keys && secrets.keys[provider.id]) || "").trim();
  if (key) return { text: tr("✓ 已配密钥", "✓ Key set"), tone: "muted" };
  if (isLocalUrl(provider.baseUrl)) return { text: tr("本地免密", "Local (no key)"), tone: "muted" };
  return { text: tr("未填密钥", "No API key"), tone: "warning" };
}

function buildSettingsDoc(activeTab, activeGroupFilter) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var secrets = loadSecrets();
  var tab = activeTab === "providers" || activeTab === "general" ? activeTab : "agents";
  var activeGroup = resolveGroupFilter(prefs, activeGroupFilter);

  var groupCountMap = {};
  var ungroupedCount = 0;
  for (var gi = 0; gi < prefs.groups.length; gi++) {
    groupCountMap[prefs.groups[gi].id] = 0;
  }
  for (var ci = 0; ci < prefs.agents.length; ci++) {
    var cg = prefs.agents[ci].groupId;
    if (cg && Object.prototype.hasOwnProperty.call(groupCountMap, cg)) {
      groupCountMap[cg]++;
    } else {
      ungroupedCount++;
    }
  }

  var filterButtons = [];
  if (prefs.groups.length > 0) {
    filterButtons.push(
      ui.button({
        id: "ag_filter_all",
        label: tr("全部 (" + prefs.agents.length + ")", "All (" + prefs.agents.length + ")"),
        variant: activeGroup === GROUP_ALL ? "primary" : "ghost",
        action: "select_group_filter",
        payload: GROUP_ALL
      }),
      ui.button({
        id: "ag_filter_ungrouped",
        label: tr("未分组 (" + ungroupedCount + ")", "Ungrouped (" + ungroupedCount + ")"),
        variant: activeGroup === GROUP_UNGROUPED ? "primary" : "ghost",
        action: "select_group_filter",
        payload: GROUP_UNGROUPED
      })
    );
    for (var fi = 0; fi < prefs.groups.length; fi++) {
      var fGrp = prefs.groups[fi];
      filterButtons.push(
        ui.button({
          id: "ag_filter_" + fGrp.id,
          label: fGrp.name + " (" + (groupCountMap[fGrp.id] || 0) + ")",
          variant: activeGroup === fGrp.id ? "primary" : "ghost",
          action: "select_group_filter",
          payload: fGrp.id
        })
      );
    }
  }

  // Tab 1: Agents
  var agentRows = [];
  for (var i = 0; i < prefs.agents.length; i++) {
    var ag = prefs.agents[i];
    if (activeGroup === GROUP_UNGROUPED && ag.groupId) continue;
    if (activeGroup !== GROUP_ALL && activeGroup !== GROUP_UNGROUPED && ag.groupId !== activeGroup) continue;
    var boundProv = resolveProviderForAgent(prefs, ag);
    var agGroup = ag.groupId ? findGroup(prefs, ag.groupId) : null;
    var tagParts = [];
    if (agGroup) tagParts.push(agGroup.name);
    if (ag.pinToTop) tagParts.push(tr("一级", "Top"));
    if (ag.providerId && boundProv) {
      tagParts.push(boundProv.name);
    } else if (boundProv) {
      tagParts.push(tr("默认 · ", "Default · ") + boundProv.name);
    }
    if (ag.model) tagParts.push(ag.model);
    if (ag.outputMode) {
      tagParts.push(
        ag.outputMode === "paste"
          ? tr("粘贴", "Paste")
          : ag.outputMode === "copy"
            ? tr("复制", "Copy")
            : ag.outputMode === "diff"
              ? tr("Diff 对比", "Diff")
              : tr("预览", "Preview")
      );
    }
    if (ag.displayMode) {
      tagParts.push(
        ag.displayMode === "text"
          ? tr("仅文字", "Text")
          : (ag.displayMode === "labeled" ? tr("图标+文字", "Icon+Text") : tr("仅图标", "Icon"))
      );
    }
    var rowChildren = [
      ui.toggle("tg_ag_" + ag.id, !!ag.enabled, {
        label: ag.name,
        on: { toggle: { action: "toggle_agent", payload: ag.id } }
      })
    ];
    var effDisplay = ag.displayMode || prefs.buttonStyle || "icon";
    if (effDisplay !== "text" && ag.icon && !/^text(:|$)/i.test(ag.icon)) {
      rowChildren.push(ui.icon(ag.icon.replace(/^labeled:/i, ""), { size: 15, tone: "muted" }));
    }
    rowChildren.push(
      ui.text(tagParts.join(" · "), { tone: "muted", size: "xs" }),
      ui.spacer(),
      ui.button({
        id: "btn_pin_ag_" + ag.id,
        icon: "pin",
        variant: ag.pinToTop ? "primary" : "ghost",
        tooltip: ag.pinToTop
          ? tr("取消提到一级菜单", "Unpin from top bar")
          : tr("提到一级菜单", "Promote to top bar"),
        action: "toggle_agent_pin",
        payload: ag.id
      }),
      ui.button({
        id: "btn_edit_ag_" + ag.id,
        icon: "settings",
        tooltip: tr("编辑 " + ag.name, "Edit " + ag.name),
        action: "open_agent_edit",
        payload: ag.id
      })
    );
    agentRows.push(
      ui.row(rowChildren, { id: ag.id, gap: "xs", align: "center" })
    );
  }

  var agentsTabChildren = [
    ui.text(
      activeGroup === GROUP_ALL
        ? tr(
            "拖动左侧手柄调整顺序；可按分类整理子菜单，或点击图钉将常用项提到一级菜单。",
            "Drag to reorder. Organize agents into submenu categories or pin favorites to the top bar."
          )
        : tr(
            "当前正在按分类筛选（切回「全部」可拖拽调整全局顺序）。",
            "Filtered by category (switch to All to drag-reorder)."
          ),
      { tone: "muted", size: "xs" }
    )
  ];
  if (filterButtons.length > 0) {
    agentsTabChildren.push(ui.row(filterButtons, { gap: "xs", wrap: true, align: "center" }));
  }
  agentsTabChildren.push(
    agentRows.length
      ? ui.col(agentRows, {
          id: "agent_list",
          gap: "xs",
          reorderable: activeGroup === GROUP_ALL,
          on: activeGroup === GROUP_ALL ? { reorder: { action: "reorder_agents" } } : undefined
        })
      : ui.text(
          activeGroup === GROUP_ALL
            ? tr("暂无智能体，点击下方按钮添加。", "No agents yet. Click below to add one.")
            : tr("当前分类下暂无智能体。", "No agents in this category."),
          { tone: "muted", size: "sm" }
        ),
    ui.divider(),
    ui.row([
      ui.button({
        id: "btn_add_agent",
        label: tr("+ 添加智能体", "+ Add Agent"),
        variant: "primary",
        action: "open_add_agent"
      }),
      ui.button({
        id: "btn_manage_groups",
        icon: "folder",
        label: tr("管理分类 (" + prefs.groups.length + ")", "Categories (" + prefs.groups.length + ")"),
        variant: "secondary",
        action: "open_groups_manage"
      }),
      ui.spacer(),
      ui.button({
        label: tr("恢复默认智能体", "Reset Default Agents"),
        variant: "secondary",
        on: {
          press: {
            confirm: {
              title: tr("恢复默认智能体？", "Reset default agents?"),
              message: tr(
                "将重置智能体列表（分类、AI 服务商与密钥会保留）。",
                "This resets the agent list while keeping your categories, AI providers, and API keys."
              ),
              confirmLabel: tr("恢复默认", "Reset"),
              cancelLabel: tr("取消", "Cancel")
            },
            action: "reset_agents"
          }
        }
      })
    ], { gap: "xs", align: "center" })
  );

  // Tab 2: Providers
  var defaultProvOptions = [];
  var provRows = [];
  for (var p = 0; p < prefs.providers.length; p++) {
    var pv = prefs.providers[p];
    var pvProto = getApiTypeShortLabel(pv.apiType);
    defaultProvOptions.push({ value: pv.id, label: pv.name + " [" + pvProto + "] (" + pv.model + ")" });
    var badge = buildProviderStatusBadge(pv, secrets);
    var isDef = pv.id === prefs.defaultProviderId;
    provRows.push(
      ui.row([
        ui.col([
          ui.row([
            ui.text(pv.name, { size: "sm", weight: "medium" }),
            ui.text(pvProto, { size: "xs", tone: "muted" }),
            isDef ? ui.text(tr("默认", "Default"), { size: "xs", tone: "accent" }) : ui.spacer(0)
          ], { gap: "xs", align: "center" }),
          ui.text(
            pv.model +
              (pv.thinkingEffort ? " · " + getThinkingShortLabel(pv.thinkingEffort) : "") +
              (pv.stream === false ? tr(" · 非流式", " · Non-stream") : "") +
              " · " + badge.text,
            { size: "xs", tone: badge.tone }
          )
        ], { gap: "none", style: { flex: 1 } }),
        ui.button({
          id: "btn_edit_pv_" + pv.id,
          icon: "settings",
          tooltip: tr("配置 " + pv.name, "Configure " + pv.name),
          action: "open_provider_edit",
          payload: pv.id
        })
      ], { id: "pv_row_" + pv.id, gap: "xs", align: "center" })
    );
  }

  var providersTabChildren = [
    ui.row([
      ui.text(tr("默认 AI 服务商", "Default AI Provider"), { size: "sm", weight: "medium" }),
      ui.spacer(),
      ui.select("cfg_default_provider", prefs.defaultProviderId, defaultProvOptions, {
        on: { change: { action: "set_default_provider" } }
      })
    ], { gap: "sm", align: "center" }),
    ui.divider(),
    ui.col(provRows, { gap: "xs" }),
    ui.divider(),
    ui.row([
      ui.button({
        id: "btn_add_provider",
        label: tr("+ 添加 AI 服务商", "+ Add AI Provider"),
        variant: "primary",
        action: "open_add_provider"
      }),
      ui.spacer(),
      ui.text(tr("密钥本机加密存储，不同步", "Keys encrypted locally"), { tone: "muted", size: "xs" })
    ], { gap: "xs", align: "center" })
  ];

  // Tab 3: General
  var generalTabChildren = [
    ui.toggle("cfg_collapse_menu", !!prefs.collapseMenu, {
      label: tr("折叠为二级子菜单（关闭则平铺在工具条上）", "Collapse into submenu (off = show flat on bar)"),
      on: { toggle: { action: "save_general" } }
    }),
    ui.row([
      ui.text(tr("按钮显示样式", "Button Display Style"), { size: "sm" }),
      ui.spacer(),
      ui.select("cfg_button_style", prefs.buttonStyle || "icon", [
        { value: "icon", label: tr("仅图标", "Icon Only") },
        { value: "labeled", label: tr("图标 + 文字", "Icon + Label") },
        { value: "text", label: tr("仅文字", "Text Only") }
      ], {
        on: { change: { action: "save_general" } }
      })
    ], { gap: "sm", align: "center" }),
    ui.row([
      ui.text(tr("默认结果处理方式", "Default Result Action"), { size: "sm" }),
      ui.spacer(),
      ui.select("cfg_default_output", prefs.defaultOutputMode, getOutputModeOptions(false), {
        on: { change: { action: "save_general" } }
      })
    ], { gap: "sm", align: "center" }),
    ui.divider(),
    ui.text(
      tr(
        "提示：每个智能体的提示词支持 {{text}}（兼容 ${选中的文字}）引用选中文本；未写占位符时会自动追加在末尾。",
        "Tip: Use {{text}} (or ${选中的文字}) in prompts to reference selected text. If omitted, it is appended automatically."
      ),
      { tone: "muted", size: "xs" }
    )
  ];

  return {
    title: tr("AI 改写与智能体 · 设置", "AI Rewrite & Agents · Settings"),
    width: 520,
    maxHeight: 580,
    state: { view: "main", activeTab: tab, activeGroup: activeGroup },
    blocks: [
      ui.tabs("ai_tabs", tab, [
        { id: "agents", label: tr("智能体 (" + prefs.agents.length + ")", "Agents (" + prefs.agents.length + ")"), children: agentsTabChildren },
        { id: "providers", label: tr("AI 服务商 (" + prefs.providers.length + ")", "Providers (" + prefs.providers.length + ")"), children: providersTabChildren },
        { id: "general", label: tr("通用", "General"), children: generalTabChildren }
      ], {
        on: { change: { action: "switch_tab" } }
      })
    ]
  };
}

function buildAgentEditDoc(agentId, draft, manualModel, defaultGroupId, returnGroup) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var existing = agentId ? findAgent(prefs, agentId) : null;
  var initialGroupId = (!agentId && !draft && defaultGroupId && findGroup(prefs, defaultGroupId)) ? defaultGroupId : "";
  var cur = draft || existing || {
    id: "",
    name: "",
    icon: "iconify:lucide:sparkles",
    displayMode: "",
    groupId: initialGroupId,
    pinToTop: false,
    enabled: true,
    providerId: "",
    model: "",
    temperature: "",
    thinkingEffort: "",
    outputMode: "",
    systemPrompt: "",
    prompt: ""
  };
  var resolvedReturnGroup = resolveGroupFilter(prefs, returnGroup);

  var groupOptions = [
    { value: "", label: tr("未分组（AI 改写根菜单）", "Ungrouped (AI Rewrite root)") }
  ];
  for (var gi = 0; gi < prefs.groups.length; gi++) {
    groupOptions.push({ value: prefs.groups[gi].id, label: prefs.groups[gi].name });
  }

  var provOptions = [
    { value: "", label: tr("跟随默认服务商", "Follow Default Provider") }
  ];
  for (var i = 0; i < prefs.providers.length; i++) {
    var pv = prefs.providers[i];
    provOptions.push({ value: pv.id, label: pv.name + " [" + getApiTypeShortLabel(pv.apiType) + "] (" + pv.model + ")" });
  }

  var effectiveProvId = cur.providerId || prefs.defaultProviderId;
  var cachedModels = getCachedModelsForProvider(effectiveProvId);
  var useAgCombobox = cachedModels.length > 0 && !manualModel;
  var agentModelPickerOpts = cachedModels.length
    ? [{ value: "", label: tr("使用服务商默认模型", "Use Provider Default") }].concat(cachedModels)
    : [];
  if (useAgCombobox && cur.model) {
    var hasAgModel = false;
    for (var am = 0; am < agentModelPickerOpts.length; am++) {
      if (agentModelPickerOpts[am].value === cur.model) { hasAgModel = true; break; }
    }
    if (!hasAgModel) agentModelPickerOpts.splice(1, 0, { value: cur.model, label: cur.model });
  }
  var agModelRowChildren = [
    useAgCombobox
      ? ui.combobox("ag_model", cur.model || "", agentModelPickerOpts, {
          searchable: true,
          clearable: true,
          placeholder: tr("搜索模型（留空跟随默认）", "Search models (blank = default)"),
          style: { flex: 1 }
        })
      : ui.input("ag_model", cur.model || "", {
          placeholder: tr("留空使用服务商默认", "Leave blank for provider default"),
          style: { flex: 1 }
        })
  ];
  if (cachedModels.length > 0) {
    agModelRowChildren.push(
      ui.button({
        id: "btn_ag_manual_model",
        icon: useAgCombobox ? "edit" : "list-ordered",
        tooltip: useAgCombobox
          ? tr("切换为手动输入模型名", "Switch to manual input")
          : tr("从已获取的 " + cachedModels.length + " 个模型中选择", "Pick from cached models"),
        variant: "secondary",
        action: "toggle_agent_manual_model"
      })
    );
  }

  var curIconNorm = normalizeIconSpec(cur.icon);
  var presetIconVal = isPresetIcon(curIconNorm) ? curIconNorm : "iconify:lucide:sparkles";
  var customIconVal = isPresetIcon(curIconNorm) ? "" : curIconNorm;
  var displayModeOpts = [
    { value: "", label: tr("跟随全局默认", "Follow Global Default") },
    { value: "icon", label: tr("仅图标", "Icon Only") },
    { value: "labeled", label: tr("图标 + 文字", "Icon + Label") },
    { value: "text", label: tr("仅文字", "Text Only") }
  ];

  var footer = [];
  if (existing) {
    footer.push(
      ui.button({
        id: "btn_delete_agent",
        label: tr("删除", "Delete"),
        variant: "destructive",
        on: {
          press: {
            confirm: {
              title: tr("删除智能体？", "Delete agent?"),
              message: tr("将移除「" + cur.name + "」。", "Remove \"" + cur.name + "\"?"),
              confirmLabel: tr("删除", "Delete"),
              cancelLabel: tr("取消", "Cancel")
            },
            action: "delete_agent",
            payload: cur.id
          }
        }
      })
    );
  }
  footer.push(
    ui.spacer(),
    ui.button({ label: tr("返回", "Back"), variant: "secondary", on: { press: { pop: true } } }),
    ui.button({
      id: "btn_save_agent",
      label: tr("保存", "Save"),
      variant: "primary",
      action: "save_agent",
      payload: existing ? cur.id : ""
    })
  );

  return {
    title: existing ? tr("编辑智能体：" + cur.name, "Edit Agent: " + cur.name) : tr("添加智能体", "Add Agent"),
    width: 520,
    maxHeight: 620,
    state: { view: "agent_edit", agentId: existing ? cur.id : "", manualModel: !!manualModel, returnGroup: resolvedReturnGroup },
    blocks: [
      ui.row([
        ui.col([
          ui.text(tr("名称（按钮标题）", "Name"), { size: "xs", tone: "muted" }),
          ui.input("ag_name", cur.name, { placeholder: tr("例如：学术润色 / SQL 生成", "e.g. Polish / Explain Code") })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("显示样式（单独控制）", "Display Style"), { size: "xs", tone: "muted" }),
          ui.select("ag_display_mode", cur.displayMode || "", displayModeOpts)
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.row([
        ui.col([
          ui.text(tr("所属分类（子菜单）", "Category (Submenu)"), { size: "xs", tone: "muted" }),
          ui.select("ag_group", cur.groupId || "", groupOptions)
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("菜单层级", "Menu Level"), { size: "xs", tone: "muted" }),
          ui.toggle("ag_pin_top", !!cur.pinToTop, {
            label: tr("提到一级菜单", "Promote to top-level bar")
          })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.row([
        ui.col([
          ui.text(tr("预设图标（在线 Iconify）", "Preset Icon (Iconify)"), { size: "xs", tone: "muted" }),
          ui.row([
            ui.icon(curIconNorm.replace(/^labeled:/i, ""), { size: 16, tone: "muted" }),
            ui.combobox("ag_icon_preset", presetIconVal, ICON_OPTIONS, { searchable: true, clearable: false, style: { flex: 1 } })
          ], { gap: "xs", align: "center" })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("自定义 Iconify 或短字（优先）", "Custom Iconify / text: (optional)"), { size: "xs", tone: "muted" }),
          ui.input("ag_icon_custom", customIconVal, { placeholder: "lucide:bot / solar:star-bold / text:缩写" })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.row([
        ui.col([
          ui.text(tr("绑定 AI 服务商", "AI Provider"), { size: "xs", tone: "muted" }),
          ui.select("ag_provider", cur.providerId || "", provOptions, {
            on: { change: { action: "change_agent_provider" } }
          })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("覆盖模型（可选）", "Model Override (optional)"), { size: "xs", tone: "muted" }),
          ui.row(agModelRowChildren, { gap: "xs", align: "center" })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.row([
        ui.col([
          ui.text(tr("结果处理方式", "Result Action"), { size: "xs", tone: "muted" }),
          ui.select("ag_output", cur.outputMode || "", getOutputModeOptions(true))
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("温度覆盖", "Temperature"), { size: "xs", tone: "muted" }),
          ui.select("ag_temp", cur.temperature || "", getTempOptions(true))
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.col([
        ui.text(tr("思考等级覆盖（推理模型生效）", "Thinking Effort Override (reasoning models)"), { size: "xs", tone: "muted" }),
        ui.select("ag_thinking", cur.thinkingEffort || "", getThinkingOptions(true))
      ], { gap: "xs" }),
      ui.col([
        ui.text(
          tr("提示词（用 {{text}} 或 ${选中的文字} 引用选区；不写则自动追加末尾）", "Prompt (use {{text}} for selection; appended automatically if omitted)"),
          { size: "xs", tone: "muted" }
        ),
        ui.input("ag_prompt", cur.prompt || "", {
          multiline: true,
          rows: 5,
          placeholder: tr("例如：润色以下文字，只返回结果：\n\n{{text}}", "e.g. Polish the text below:\n\n{{text}}")
        })
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("System Prompt（可选）", "System Prompt (optional)"), { size: "xs", tone: "muted" }),
        ui.input("ag_system", cur.systemPrompt || "", {
          multiline: true,
          rows: 2,
          placeholder: tr("留空则不注入额外 system 指令（避免限制「解释代码」等任务）", "Optional system instruction")
        })
      ], { gap: "xs" }),
      ui.divider(),
      ui.row(footer, { gap: "xs", align: "center" })
    ]
  };
}

function buildGroupsManageDoc(returnGroup) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var resolvedReturn = resolveGroupFilter(prefs, returnGroup);
  var counts = {};
  for (var i = 0; i < prefs.agents.length; i++) {
    var gid = prefs.agents[i].groupId;
    if (gid) counts[gid] = (counts[gid] || 0) + 1;
  }

  var rows = [];
  for (var g = 0; g < prefs.groups.length; g++) {
    var grp = prefs.groups[g];
    var tags = [tr((counts[grp.id] || 0) + " 个智能体", (counts[grp.id] || 0) + " agent(s)")];
    if (grp.pinToTop) tags.push(tr("一级", "Top"));
    rows.push(
      ui.row([
        ui.icon((grp.icon || "iconify:lucide:folder").replace(/^labeled:/i, ""), { size: 16, tone: "muted" }),
        ui.col([
          ui.text(grp.name, { size: "sm", weight: "medium" }),
          ui.text(tags.join(" · "), { size: "xs", tone: "muted" })
        ], { gap: "none", style: { flex: 1 } }),
        ui.button({
          id: "btn_pin_grp_" + grp.id,
          icon: "pin",
          variant: grp.pinToTop ? "primary" : "ghost",
          tooltip: grp.pinToTop
            ? tr("取消提到一级菜单", "Unpin from top bar")
            : tr("提到一级菜单（独立子菜单）", "Promote category to top bar"),
          action: "toggle_group_pin",
          payload: grp.id
        }),
        ui.button({
          id: "btn_edit_grp_" + grp.id,
          icon: "settings",
          tooltip: tr("编辑 " + grp.name, "Edit " + grp.name),
          action: "open_group_edit",
          payload: grp.id
        })
      ], { id: grp.id, gap: "xs", align: "center" })
    );
  }

  return {
    title: tr("管理分类", "Manage Categories"),
    width: 480,
    maxHeight: 540,
    state: { view: "groups_manage", returnGroup: resolvedReturn },
    blocks: [
      ui.text(
        tr(
          "折叠模式下分类显示为「AI 改写 → 分类 → 智能体」子菜单；点击图钉可将整个分类直接提到一级菜单。",
          "Categories appear as nested submenus under AI Rewrite; pin a category to promote it to the top bar."
        ),
        { tone: "muted", size: "xs" }
      ),
      rows.length
        ? ui.col(rows, {
            id: "group_list",
            gap: "xs",
            reorderable: true,
            on: { reorder: { action: "reorder_groups" } }
          })
        : ui.text(tr("暂无分类，点击下方按钮新建。", "No categories yet. Click below to create one."), { tone: "muted", size: "sm" }),
      ui.divider(),
      ui.row([
        ui.button({
          id: "btn_add_group",
          label: tr("+ 新建分类", "+ New Category"),
          variant: "primary",
          action: "open_add_group"
        }),
        ui.spacer(),
        ui.button({
          label: tr("返回", "Back"),
          variant: "secondary",
          action: "close_groups_manage"
        })
      ], { gap: "xs", align: "center" })
    ]
  };
}

function buildGroupEditDoc(groupId, returnGroup) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var existing = groupId ? findGroup(prefs, groupId) : null;
  var cur = existing || {
    id: "",
    name: "",
    icon: "iconify:lucide:folder",
    displayMode: "labeled",
    pinToTop: false
  };
  var resolvedReturn = resolveGroupFilter(prefs, returnGroup);
  var curIconNorm = normalizeIconSpec(cur.icon || "iconify:lucide:folder");
  var presetIconVal = isPresetIcon(curIconNorm) ? curIconNorm : "iconify:lucide:folder";
  var customIconVal = isPresetIcon(curIconNorm) ? "" : curIconNorm;
  var displayOpts = [
    { value: "labeled", label: tr("图标 + 文字（推荐）", "Icon + Label (recommended)") },
    { value: "icon", label: tr("仅图标", "Icon Only") },
    { value: "text", label: tr("仅文字", "Text Only") }
  ];

  var footer = [];
  if (existing) {
    footer.push(
      ui.button({
        id: "btn_delete_group",
        label: tr("删除", "Delete"),
        variant: "destructive",
        on: {
          press: {
            confirm: {
              title: tr("删除分类？", "Delete category?"),
              message: tr(
                "删除「" + existing.name + "」后，其中的智能体会回到「未分组」，不会丢失配置。",
                "Deleting \"" + existing.name + "\" moves its agents back to Ungrouped."
              ),
              confirmLabel: tr("删除", "Delete"),
              cancelLabel: tr("取消", "Cancel")
            },
            action: "delete_group",
            payload: existing.id
          }
        }
      })
    );
  }
  footer.push(
    ui.spacer(),
    ui.button({ label: tr("返回", "Back"), variant: "secondary", on: { press: { pop: true } } }),
    ui.button({
      id: "btn_save_group",
      label: tr("保存", "Save"),
      variant: "primary",
      action: "save_group",
      payload: existing ? existing.id : ""
    })
  );

  var memberRows = [];
  for (var ai = 0; ai < prefs.agents.length; ai++) {
    var ag = prefs.agents[ai];
    var isInThis = !!(existing && ag.groupId === existing.id);
    var otherGrp = (!isInThis && ag.groupId) ? findGroup(prefs, ag.groupId) : null;
    var statusParts = [];
    if (otherGrp) {
      statusParts.push(tr("当前：" + otherGrp.name, "In: " + otherGrp.name));
    } else if (!isInThis) {
      statusParts.push(tr("未分组", "Ungrouped"));
    }
    if (!ag.enabled) {
      statusParts.push(tr("已停用", "Disabled"));
    }
    var mChildren = [
      ui.toggle("grp_ag_" + ag.id, isInThis, { label: ag.name })
    ];
    if (ag.icon && !/^text(:|$)/i.test(ag.icon)) {
      mChildren.push(ui.icon(ag.icon.replace(/^labeled:/i, ""), { size: 14, tone: "muted" }));
    }
    mChildren.push(ui.spacer());
    if (statusParts.length) {
      mChildren.push(ui.text(statusParts.join(" · "), { size: "xs", tone: "muted" }));
    }
    memberRows.push(ui.row(mChildren, { id: "grp_member_" + ag.id, gap: "xs", align: "center" }));
  }

  return {
    title: existing ? tr("编辑分类：" + existing.name, "Edit Category: " + existing.name) : tr("新建分类", "New Category"),
    width: 480,
    maxHeight: 600,
    state: { view: "group_edit", groupId: existing ? existing.id : "", returnGroup: resolvedReturn },
    blocks: [
      ui.row([
        ui.col([
          ui.text(tr("分类名称", "Category Name"), { size: "xs", tone: "muted" }),
          ui.input("grp_name", cur.name, { placeholder: tr("例如：写作 / 翻译 / 代码", "e.g. Writing / Translate / Code") })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("显示样式", "Display Style"), { size: "xs", tone: "muted" }),
          ui.select("grp_display_mode", cur.displayMode || "labeled", displayOpts)
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.row([
        ui.col([
          ui.text(tr("预设图标（在线 Iconify）", "Preset Icon (Iconify)"), { size: "xs", tone: "muted" }),
          ui.row([
            ui.icon(curIconNorm.replace(/^labeled:/i, ""), { size: 16, tone: "muted" }),
            ui.combobox("grp_icon_preset", presetIconVal, ICON_OPTIONS, { searchable: true, clearable: false, style: { flex: 1 } })
          ], { gap: "xs", align: "center" })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("自定义 Iconify 或短字（优先）", "Custom Iconify / text: (optional)"), { size: "xs", tone: "muted" }),
          ui.input("grp_icon_custom", customIconVal, { placeholder: "lucide:folder / text:写" })
        ], { gap: "xs", style: { flex: 1 } })
      ], { gap: "sm" }),
      ui.toggle("grp_pin_top", !!cur.pinToTop, {
        label: tr("提到一级菜单（作为独立一级子菜单显示）", "Promote to top-level bar as a standalone submenu")
      }),
      ui.divider(),
      ui.text(tr("包含的智能体（勾选直接加入该分类）", "Agents in Category (toggle to include)"), { size: "xs", tone: "muted" }),
      memberRows.length
        ? ui.col(memberRows, { gap: "xs" })
        : ui.text(tr("暂无智能体", "No agents yet"), { size: "xs", tone: "muted" }),
      ui.divider(),
      ui.row(footer, { gap: "xs", align: "center" })
    ]
  };
}

function buildProviderEditDoc(providerId, draft, fetchedModels, manualModel) {
  var ui = mioclip.ui;
  var prefs = loadPrefs();
  var secrets = loadSecrets();
  var existing = providerId ? findProvider(prefs, providerId) : null;
  var cur = draft || (existing
    ? {
        apiType: normalizeApiType(existing.apiType),
        name: existing.name,
        baseUrl: existing.baseUrl,
        model: existing.model,
        temperature: String(existing.temperature),
        thinkingEffort: normalizeProviderThinking(existing.thinkingEffort),
        stream: existing.stream !== false,
        apiKey: String((secrets.keys && secrets.keys[existing.id]) || "")
      }
    : {
        apiType: "openai-chat",
        name: "",
        baseUrl: "",
        model: "",
        temperature: "0.3",
        thinkingEffort: "",
        stream: true,
        apiKey: ""
      });

  var modelOptions = normalizeModelOptionList(
    Array.isArray(fetchedModels) ? fetchedModels : (existing ? getCachedModelsForProvider(existing.id) : [])
  );
  var usePvCombobox = modelOptions.length > 0 && !manualModel;
  var modelOptionsWithCur = modelOptions.slice();
  if (cur.model && modelOptions.length) {
    var hasCurModel = false;
    for (var mc = 0; mc < modelOptions.length; mc++) {
      if (modelOptions[mc].value === cur.model) { hasCurModel = true; break; }
    }
    if (!hasCurModel) modelOptionsWithCur.unshift({ value: cur.model, label: cur.model });
  }

  var curApiType = normalizeApiType(cur.apiType);
  var urlPlaceholder =
    curApiType === "anthropic"
      ? "https://api.anthropic.com/v1"
      : (curApiType === "gemini"
        ? "https://generativelanguage.googleapis.com/v1beta"
        : (curApiType === "openai-responses" ? "https://api.openai.com/v1" : "https://api.deepseek.com/v1"));
  var modelPlaceholder =
    curApiType === "anthropic"
      ? "claude-sonnet-4-5 / claude-haiku-4-5"
      : (curApiType === "gemini"
        ? "gemini-2.5-flash / gemini-2.5-pro"
        : (curApiType === "openai-responses" ? "gpt-4.1-mini / gpt-5-mini" : "deepseek-chat / gpt-4o-mini / qwen2.5:7b"));

  var presetOpts = [];
  for (var i = 0; i < PROVIDER_PRESETS.length; i++) {
    presetOpts.push({
      value: PROVIDER_PRESETS[i].id,
      label: tr(PROVIDER_PRESETS[i].labelZh, PROVIDER_PRESETS[i].labelEn)
    });
  }

  var footer = [];
  if (existing && prefs.providers.length > 1) {
    footer.push(
      ui.button({
        id: "btn_delete_provider",
        label: tr("删除", "Delete"),
        variant: "destructive",
        on: {
          press: {
            confirm: {
              title: tr("删除 AI 服务商？", "Delete AI provider?"),
              message: tr(
                "将移除「" + existing.name + "」及其本机密钥。绑定到它的智能体会自动切回默认服务商。",
                "Remove \"" + existing.name + "\" and its local key? Bound agents will fall back to default."
              ),
              confirmLabel: tr("删除", "Delete"),
              cancelLabel: tr("取消", "Cancel")
            },
            action: "delete_provider",
            payload: existing.id
          }
        }
      })
    );
  }
  footer.push(
    ui.button({
      id: "btn_test_provider",
      label: tr("测试连接", "Test"),
      variant: "secondary",
      action: "test_provider",
      payload: existing ? existing.id : ""
    }),
    ui.spacer(),
    ui.button({ label: tr("返回", "Back"), variant: "secondary", on: { press: { pop: true } } }),
    ui.button({
      id: "btn_save_provider",
      label: tr("保存", "Save"),
      variant: "primary",
      action: "save_provider",
      payload: existing ? existing.id : ""
    })
  );

  var pvModelRowChildren = [
    usePvCombobox
      ? ui.combobox("pv_model", cur.model || "", modelOptionsWithCur, {
          searchable: true,
          clearable: false,
          placeholder: tr("搜索已获取的模型（共 " + modelOptions.length + " 个）…", "Search " + modelOptions.length + " models…"),
          style: { flex: 1 }
        })
      : ui.input("pv_model", cur.model, { placeholder: modelPlaceholder, style: { flex: 1 } })
  ];
  if (modelOptions.length > 0) {
    pvModelRowChildren.push(
      ui.button({
        id: "btn_pv_manual_model",
        icon: usePvCombobox ? "edit" : "list-ordered",
        tooltip: usePvCombobox
          ? tr("切换为手动输入模型名", "Switch to manual input")
          : tr("从已获取的 " + modelOptions.length + " 个模型中选择", "Pick from fetched models"),
        variant: "secondary",
        action: "toggle_provider_manual_model"
      })
    );
  }
  pvModelRowChildren.push(
    ui.button({
      id: "btn_fetch_models",
      label: tr("获取模型", "Fetch Models"),
      icon: "search",
      variant: "secondary",
      action: "fetch_provider_models",
      payload: existing ? existing.id : ""
    })
  );

  return {
    title: existing ? tr("配置服务商：" + existing.name, "Configure Provider: " + existing.name) : tr("添加 AI 服务商", "Add AI Provider"),
    width: 500,
    maxHeight: 580,
    state: {
      view: "provider_edit",
      providerId: existing ? existing.id : "",
      fetchedModels: modelOptions,
      manualModel: !!manualModel
    },
    blocks: [
      ui.col([
        ui.text(tr("快速填充预设（可选）", "Quick Preset (optional)"), { size: "xs", tone: "muted" }),
        ui.select("pv_preset", "", presetOpts, {
          on: { change: { action: "apply_provider_preset" } }
        })
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("接口协议", "API Protocol"), { size: "xs", tone: "muted" }),
        ui.select("pv_api_type", curApiType, getApiTypeOptions())
      ], { gap: "xs" }),
      ui.row([
        ui.col([
          ui.text(tr("显示名称", "Name"), { size: "xs", tone: "muted" }),
          ui.input("pv_name", cur.name, { placeholder: tr("例如：Claude / OpenAI Responses / DeepSeek", "e.g. Claude / OpenAI / DeepSeek") })
        ], { gap: "xs", style: { flex: 1 } }),
        ui.col([
          ui.text(tr("默认温度", "Default Temp"), { size: "xs", tone: "muted" }),
          ui.select("pv_temp", cur.temperature || "0.3", getTempOptions(false))
        ], { gap: "xs", style: { width: 110 } })
      ], { gap: "sm" }),
      ui.col([
        ui.text(tr("API Base URL", "API Base URL"), { size: "xs", tone: "muted" }),
        ui.input("pv_url", cur.baseUrl, { placeholder: urlPlaceholder })
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("默认模型名称", "Default Model"), { size: "xs", tone: "muted" }),
        ui.row(pvModelRowChildren, { gap: "xs", align: "center" })
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("默认思考等级（推理模型生效）", "Default Thinking Effort (reasoning models)"), { size: "xs", tone: "muted" }),
        ui.select("pv_thinking", normalizeProviderThinking(cur.thinkingEffort), getThinkingOptions(false))
      ], { gap: "xs" }),
      ui.col([
        ui.text(tr("API Key（本机加密存储，本地服务可留空）", "API Key (encrypted locally; optional for local)"), { size: "xs", tone: "muted" }),
        ui.input("pv_key", cur.apiKey, { inputType: "password", placeholder: "sk-..." })
      ], { gap: "xs" }),
      ui.toggle("pv_stream", cur.stream !== false, {
        label: tr("启用流式输出（打字机效果，仅气泡预览时实时显示）", "Enable streaming output (live preview while typing)")
      }),
      ui.divider(),
      ui.row(footer, { gap: "xs", align: "center" })
    ]
  };
}

async function fetchProviderModelsAction(vals, state, editPid) {
  var apiType = normalizeApiType(vals.pv_api_type);
  var baseUrl = String(vals.pv_url || "").trim();
  var apiKey = String(vals.pv_key || "").trim();
  var endpoint = resolveModelsEndpoint(apiType, baseUrl);
  if (!/^https?:\/\//i.test(endpoint)) {
    mioclip.toast(tr("API 地址需以 http:// 或 https:// 开头", "API URL must start with http:// or https://"), "error");
    return;
  }
  if (!apiKey && !isLocalUrl(baseUrl)) {
    mioclip.toast(tr("请先填写 API Key（本地服务除外）", "Please enter an API Key"), "warning");
    return;
  }
  mioclip.toast(tr("正在获取模型列表…", "Fetching models…"));
  try {
    var resp = await mioclip.fetch(endpoint, {
      method: "GET",
      headers: buildModelsHeaders(apiType, apiKey),
      timeout: 20000
    });
    if (!resp.ok) {
      var detail = extractErrorSnippet(resp);
      mioclip.toast(
        tr("获取失败 (HTTP " + resp.status + ")" + (detail ? ": " + detail : ""), "Failed (HTTP " + resp.status + ")" + (detail ? ": " + detail : "")),
        "error"
      );
      return;
    }
    var data = await resp.json();
    var models = parseModelsResponse(apiType, data);
    if (!models.length) {
      mioclip.toast(tr("接口返回成功，但未解析到可用模型", "No models found in response"), "warning");
      return;
    }
    if (editPid) {
      setCachedModelsForProvider(editPid, models);
    }
    var curModel = String(vals.pv_model || "").trim() || models[0].value;
    var draft = {
      apiType: apiType,
      name: String(vals.pv_name || ""),
      baseUrl: baseUrl,
      model: curModel,
      temperature: String(vals.pv_temp || "0.3"),
      thinkingEffort: normalizeProviderThinking(vals.pv_thinking),
      stream: typeof vals.pv_stream === "boolean" ? vals.pv_stream : true,
      apiKey: apiKey
    };
    mioclip.showUI(buildProviderEditDoc(editPid || null, draft, models, false));
    mioclip.toast(tr("已获取 " + models.length + " 个模型，点击下拉框可搜索选择", "Fetched " + models.length + " model(s)"), { tone: "success", durationMs: 2000 });
  } catch (err) {
    var msg = String((err && err.message) || err);
    mioclip.toast(tr("获取异常：" + msg.slice(0, 120), "Fetch error: " + msg.slice(0, 120)), "error");
  }
}

async function testProviderConnection(vals) {
  var apiType = normalizeApiType(vals.pv_api_type);
  var name = String(vals.pv_name || getApiTypeShortLabel(apiType)).trim() || "Provider";
  var baseUrl = String(vals.pv_url || "").trim();
  var model = String(vals.pv_model || "").trim();
  var apiKey = String(vals.pv_key || "").trim();
  if (!model) {
    mioclip.toast(tr("请先填写模型名称", "Please enter a model name"), "error");
    return;
  }
  var endpoint = resolveProviderEndpoint(apiType, baseUrl, model, false);
  if (!/^https?:\/\//i.test(endpoint)) {
    mioclip.toast(tr("API 地址需以 http:// 或 https:// 开头", "API URL must start with http:// or https://"), "error");
    return;
  }
  if (!apiKey && !isLocalUrl(baseUrl)) {
    mioclip.toast(tr("请先填写 API Key（本地服务除外）", "Please enter an API Key"), "warning");
    return;
  }
  mioclip.toast(tr("正在测试连接…", "Testing connection…"));
  var reqSpec = buildProtocolRequest(apiType, {
    apiKey: apiKey,
    model: model,
    temperature: 0,
    stream: false,
    userPrompt: "Hi",
    systemPrompt: "",
    isTest: true
  });
  var t0 = Date.now();
  try {
    var resp = await mioclip.fetch(endpoint, {
      method: "POST",
      headers: reqSpec.headers,
      body: JSON.stringify(reqSpec.body),
      timeout: 20000
    });
    var elapsed = Date.now() - t0;
    if (!resp.ok) {
      var detail = extractErrorSnippet(resp);
      mioclip.toast(
        tr("连接失败 (HTTP " + resp.status + ")" + (detail ? ": " + detail : ""), "Failed (HTTP " + resp.status + ")" + (detail ? ": " + detail : "")),
        "error"
      );
      return;
    }
    mioclip.toast(
      tr(name + " 连接成功 (" + elapsed + " ms)", name + " connected (" + elapsed + " ms)"),
      { tone: "success", durationMs: 2200 }
    );
  } catch (err) {
    var msg = String((err && err.message) || err);
    mioclip.toast(tr("连接异常：" + msg.slice(0, 120), "Connection error: " + msg.slice(0, 120)), "error");
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
function formatActionIcon(iconName, effectiveStyle) {
  var base = normalizeIconSpec(iconName).replace(/^labeled:/i, "");
  var style = effectiveStyle === "labeled" || effectiveStyle === "text" ? effectiveStyle : "icon";
  if (style === "text") {
    return /^text:/i.test(base) ? base : "text";
  }
  if (style === "labeled") {
    if (base.toLowerCase() === "text" || /^text:/i.test(base)) return base;
    return "labeled:" + base;
  }
  return base;
}

function makeAgentAction(ag, globalButtonStyle) {
  var effStyle = ag.displayMode || globalButtonStyle || "icon";
  return {
    title: ag.name,
    icon: formatActionIcon(ag.icon, effStyle),
    requirements: ["text"],
    code: async function (input) {
      await runAgent(ag.id, input && input.text);
    }
  };
}

function buildMenuActions(prefs) {
  var enabledAgents = [];
  for (var i = 0; i < prefs.agents.length; i++) {
    var ag = prefs.agents[i];
    if (ag && ag.enabled && ag.prompt && ag.prompt.trim()) {
      enabledAgents.push(ag);
    }
  }
  if (!enabledAgents.length) return [];

  var groupMap = {};
  var groupedMap = {};
  for (var g = 0; g < prefs.groups.length; g++) {
    var grp = prefs.groups[g];
    groupMap[grp.id] = grp;
    groupedMap[grp.id] = [];
  }

  var topPinnedAgents = [];
  var ungroupedActions = [];
  for (var j = 0; j < enabledAgents.length; j++) {
    var cur = enabledAgents[j];
    var act = makeAgentAction(cur, prefs.buttonStyle);
    if (cur.pinToTop) {
      topPinnedAgents.push(act);
    } else if (!cur.groupId || !groupMap[cur.groupId]) {
      ungroupedActions.push(act);
    } else {
      groupedMap[cur.groupId].push(act);
    }
  }

  var topPinnedGroups = [];
  var nestedGroups = [];
  for (var k = 0; k < prefs.groups.length; k++) {
    var curGrp = prefs.groups[k];
    var children = groupedMap[curGrp.id];
    if (!children || !children.length) continue;
    var grpMenu = {
      title: curGrp.name,
      icon: formatActionIcon(curGrp.icon || "iconify:lucide:folder", curGrp.displayMode || "labeled"),
      requirements: ["text"],
      submenu: children
    };
    if (curGrp.pinToTop || !prefs.collapseMenu) {
      topPinnedGroups.push(grpMenu);
    } else {
      nestedGroups.push(grpMenu);
    }
  }

  if (prefs.collapseMenu) {
    var out = [].concat(topPinnedAgents, topPinnedGroups);
    var aiChildren = ungroupedActions.slice();
    if (aiChildren.length > 0 && nestedGroups.length > 0) {
      aiChildren.push({ separator: true });
    }
    for (var n = 0; n < nestedGroups.length; n++) {
      aiChildren.push(nestedGroups[n]);
    }
    if (aiChildren.length > 0) {
      out.push({
        title: { en: "AI Rewrite", "zh-CN": "AI 改写" },
        icon: "iconify:lucide:wand-sparkles",
        requirements: ["text"],
        submenu: aiChildren
      });
    }
    return out;
  }

  return [].concat(topPinnedAgents, ungroupedActions, topPinnedGroups);
}

exports.actions = function (input) {
  var text = input && typeof input.text === "string" ? input.text.trim() : "";
  if (!text) return [];
  var prefs = loadPrefs();
  return buildMenuActions(prefs);
};

exports.services = {
  "ai.ask": async function (payload) {
    var text = payload && typeof payload === "object"
      ? String(payload.text || payload.prompt || "")
      : String(payload || "");
    text = text.trim();
    if (!text) return;
    var prefs = loadPrefs();
    var targetId = payload && typeof payload === "object" && payload.agentId
      ? String(payload.agentId)
      : "";
    var agent = targetId ? findAgent(prefs, targetId) : null;
    if (!agent) {
      for (var i = 0; i < prefs.agents.length; i++) {
        if (prefs.agents[i] && prefs.agents[i].enabled) {
          agent = prefs.agents[i];
          break;
        }
      }
    }
    if (!agent && prefs.agents.length > 0) agent = prefs.agents[0];
    if (!agent) {
      mioclip.showFailure(tr("未配置可用的 AI 智能体", "No AI agent configured"));
      return;
    }
    await runAgent(agent.id, text);
  }
};

exports.settingsUI = function () {
  return buildSettingsDoc("agents");
};

exports.onSettingsAction = async function (ev) {
  var state = ev.state || {};
  var vals = ev.values || {};
  var prefs = loadPrefs();
  var secrets = loadSecrets();

  if (ev.action === "switch_tab") {
    return;
  }

  if (ev.action === "select_group_filter") {
    var nextFilter = resolveGroupFilter(prefs, ev.payload);
    mioclip.showUI(buildSettingsDoc("agents", nextFilter));
    return;
  }

  if (ev.action === "toggle_agent_pin") {
    var pinAid = String(ev.payload || "");
    var pinAg = findAgent(prefs, pinAid);
    if (pinAg) {
      pinAg.pinToTop = !pinAg.pinToTop;
      savePrefs(prefs);
      mioclip.showUI(buildSettingsDoc("agents", state.activeGroup || GROUP_ALL));
      mioclip.toast(
        pinAg.name + (pinAg.pinToTop ? tr(" 已提到一级菜单", " pinned to top bar") : tr(" 已移回子菜单", " moved back to submenu")),
        { tone: "success", durationMs: 1200 }
      );
    }
    return;
  }

  if (ev.action === "open_groups_manage") {
    mioclip.pushUI(buildGroupsManageDoc(state.activeGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "close_groups_manage") {
    mioclip.popUI(buildSettingsDoc("agents", resolveGroupFilter(prefs, state.returnGroup)));
    return;
  }

  if (ev.action === "reorder_groups") {
    var nextGrpOrder = ev.value && Array.isArray(ev.value.order) ? ev.value.order : null;
    if (nextGrpOrder && nextGrpOrder.length) {
      var gMap = {};
      for (var gm = 0; gm < prefs.groups.length; gm++) gMap[prefs.groups[gm].id] = prefs.groups[gm];
      var gOrdered = [];
      var gUsed = {};
      for (var go = 0; go < nextGrpOrder.length; go++) {
        var goid = String(nextGrpOrder[go] || "");
        if (gMap[goid] && !gUsed[goid]) {
          gUsed[goid] = true;
          gOrdered.push(gMap[goid]);
        }
      }
      for (var gr = 0; gr < prefs.groups.length; gr++) {
        var gRest = prefs.groups[gr];
        if (!gUsed[gRest.id]) gOrdered.push(gRest);
      }
      prefs.groups = gOrdered;
      savePrefs(prefs);
      mioclip.toast(tr("分类顺序已更新", "Category order updated"), { tone: "success", durationMs: 1200 });
    }
    return;
  }

  if (ev.action === "toggle_group_pin") {
    var pinGid = String(ev.payload || "");
    var pinGrp = findGroup(prefs, pinGid);
    if (pinGrp) {
      pinGrp.pinToTop = !pinGrp.pinToTop;
      savePrefs(prefs);
      mioclip.showUI(buildGroupsManageDoc(state.returnGroup || GROUP_ALL));
      mioclip.toast(
        pinGrp.name + (pinGrp.pinToTop ? tr(" 已提到一级菜单", " pinned to top bar") : tr(" 已移回子菜单", " moved back to submenu")),
        { tone: "success", durationMs: 1200 }
      );
    }
    return;
  }

  if (ev.action === "open_add_group") {
    if (prefs.groups.length >= MAX_GROUPS) {
      mioclip.toast(tr("最多支持 " + MAX_GROUPS + " 个分类", "Maximum " + MAX_GROUPS + " categories"), "error");
      return;
    }
    mioclip.pushUI(buildGroupEditDoc(null, state.returnGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "open_group_edit") {
    mioclip.pushUI(buildGroupEditDoc(String(ev.payload || ""), state.returnGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "save_group") {
    var editGid = String(ev.payload || state.groupId || "").trim();
    var gName = String(vals.grp_name || "").trim();
    var gIconCustom = String(vals.grp_icon_custom || "").trim();
    var gIconPreset = String(vals.grp_icon_preset || "iconify:lucide:folder").trim();
    var gIcon = normalizeIconSpec(gIconCustom || gIconPreset);
    var gDisplay = String(vals.grp_display_mode || "labeled").trim();
    if (gDisplay !== "icon" && gDisplay !== "labeled" && gDisplay !== "text") gDisplay = "labeled";
    var gPinTop = !!vals.grp_pin_top;
    if (!gName) {
      mioclip.toast(tr("请填写分类名称", "Please enter a category name"), "error");
      return;
    }
    var gRec = normalizeGroup({
      id: editGid || nextId("grp_", prefs.groups),
      name: gName,
      icon: gIcon,
      displayMode: gDisplay,
      pinToTop: gPinTop
    });
    if (editGid) {
      var gFound = false;
      for (var gj = 0; gj < prefs.groups.length; gj++) {
        if (prefs.groups[gj].id === editGid) {
          prefs.groups[gj] = gRec;
          gFound = true;
          break;
        }
      }
      if (!gFound) prefs.groups.push(gRec);
    } else {
      prefs.groups.push(gRec);
    }
    for (var ga = 0; ga < prefs.agents.length; ga++) {
      var memberKey = "grp_ag_" + prefs.agents[ga].id;
      if (Object.prototype.hasOwnProperty.call(vals, memberKey)) {
        if (vals[memberKey]) {
          prefs.agents[ga].groupId = gRec.id;
        } else if (prefs.agents[ga].groupId === gRec.id) {
          prefs.agents[ga].groupId = "";
        }
      }
    }
    savePrefs(prefs);
    mioclip.toast(tr("分类已保存", "Category saved"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildGroupsManageDoc(state.returnGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "delete_group") {
    var delGid = String(ev.payload || state.groupId || "").trim();
    prefs.groups = prefs.groups.filter(function (x) { return x.id !== delGid; });
    for (var da = 0; da < prefs.agents.length; da++) {
      if (prefs.agents[da].groupId === delGid) prefs.agents[da].groupId = "";
    }
    savePrefs(prefs);
    var nextRet = state.returnGroup === delGid ? GROUP_ALL : resolveGroupFilter(prefs, state.returnGroup);
    mioclip.toast(tr("已删除分类", "Category deleted"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildGroupsManageDoc(nextRet));
    return;
  }

  if (ev.action === "toggle_agent") {
    var tid = String(ev.payload || "");
    var tAg = findAgent(prefs, tid);
    if (tAg) {
      tAg.enabled = typeof ev.value === "boolean" ? ev.value : !tAg.enabled;
      savePrefs(prefs);
      mioclip.toast(
        tAg.name + (tAg.enabled ? tr(" 已启用", " enabled") : tr(" 已停用", " disabled")),
        { tone: "success", durationMs: 1200 }
      );
    }
    return;
  }

  if (ev.action === "reorder_agents") {
    var nextOrder = ev.value && Array.isArray(ev.value.order) ? ev.value.order : null;
    if (nextOrder && nextOrder.length) {
      var map = {};
      for (var i = 0; i < prefs.agents.length; i++) map[prefs.agents[i].id] = prefs.agents[i];
      var ordered = [];
      var used = {};
      for (var j = 0; j < nextOrder.length; j++) {
        var oid = String(nextOrder[j] || "");
        if (map[oid] && !used[oid]) {
          used[oid] = true;
          ordered.push(map[oid]);
        }
      }
      for (var k = 0; k < prefs.agents.length; k++) {
        var rest = prefs.agents[k];
        if (!used[rest.id]) ordered.push(rest);
      }
      prefs.agents = ordered;
      savePrefs(prefs);
      mioclip.toast(tr("顺序已更新", "Order updated"), { tone: "success", durationMs: 1200 });
    }
    return;
  }

  if (ev.action === "open_add_agent") {
    if (prefs.agents.length >= MAX_AGENTS) {
      mioclip.toast(tr("最多支持 " + MAX_AGENTS + " 个智能体", "Maximum " + MAX_AGENTS + " agents"), "error");
      return;
    }
    var curGrpFilter = resolveGroupFilter(prefs, state.activeGroup);
    var prefillGroup = curGrpFilter !== GROUP_ALL && curGrpFilter !== GROUP_UNGROUPED ? curGrpFilter : "";
    mioclip.pushUI(buildAgentEditDoc(null, null, false, prefillGroup, curGrpFilter));
    return;
  }

  if (ev.action === "open_agent_edit") {
    mioclip.pushUI(buildAgentEditDoc(String(ev.payload || ""), null, false, "", resolveGroupFilter(prefs, state.activeGroup)));
    return;
  }

  if (ev.action === "change_agent_provider") {
    var nextProvId = String(ev.value != null ? ev.value : (vals.ag_provider || "")).trim();
    var agDraft = {
      id: state.agentId || "",
      name: String(vals.ag_name || ""),
      icon: normalizeIconSpec(String(vals.ag_icon_custom || "").trim() || String(vals.ag_icon_preset || "iconify:lucide:sparkles")),
      displayMode: String(vals.ag_display_mode || ""),
      groupId: String(vals.ag_group || ""),
      pinToTop: !!vals.ag_pin_top,
      providerId: nextProvId,
      model: String(vals.ag_model || ""),
      temperature: String(vals.ag_temp || ""),
      thinkingEffort: normalizeAgentThinking(vals.ag_thinking),
      outputMode: String(vals.ag_output || ""),
      systemPrompt: String(vals.ag_system || ""),
      prompt: String(vals.ag_prompt || "")
    };
    mioclip.showUI(buildAgentEditDoc(state.agentId || null, agDraft, false, "", state.returnGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "toggle_agent_manual_model") {
    var agToggleDraft = {
      id: state.agentId || "",
      name: String(vals.ag_name || ""),
      icon: normalizeIconSpec(String(vals.ag_icon_custom || "").trim() || String(vals.ag_icon_preset || "iconify:lucide:sparkles")),
      displayMode: String(vals.ag_display_mode || ""),
      groupId: String(vals.ag_group || ""),
      pinToTop: !!vals.ag_pin_top,
      providerId: String(vals.ag_provider || ""),
      model: String(vals.ag_model || ""),
      temperature: String(vals.ag_temp || ""),
      thinkingEffort: normalizeAgentThinking(vals.ag_thinking),
      outputMode: String(vals.ag_output || ""),
      systemPrompt: String(vals.ag_system || ""),
      prompt: String(vals.ag_prompt || "")
    };
    mioclip.showUI(buildAgentEditDoc(state.agentId || null, agToggleDraft, !state.manualModel, "", state.returnGroup || GROUP_ALL));
    return;
  }

  if (ev.action === "save_agent") {
    var editAid = String(ev.payload || state.agentId || "").trim();
    var aName = String(vals.ag_name || "").trim();
    var aIconCustom = String(vals.ag_icon_custom || "").trim();
    var aIconPreset = String(vals.ag_icon_preset || vals.ag_icon || "iconify:lucide:sparkles").trim();
    var aIcon = normalizeIconSpec(aIconCustom || aIconPreset);
    var aDisplay = String(vals.ag_display_mode || "").trim();
    if (aDisplay !== "icon" && aDisplay !== "labeled" && aDisplay !== "text") aDisplay = "";
    var aGroup = String(vals.ag_group || "").trim();
    if (aGroup && !findGroup(prefs, aGroup)) aGroup = "";
    var aPinTop = !!vals.ag_pin_top;
    var aProv = String(vals.ag_provider || "").trim();
    var aModel = String(vals.ag_model || "").trim();
    var aOut = String(vals.ag_output || "").trim();
    var aTemp = String(vals.ag_temp || "").trim();
    var aThinking = normalizeAgentThinking(vals.ag_thinking);
    var aPrompt = String(vals.ag_prompt || "");
    var aSys = String(vals.ag_system || "").trim();

    if (!aName) {
      mioclip.toast(tr("请填写智能体名称", "Please enter an agent name"), "error");
      return;
    }
    if (!aPrompt.trim()) {
      mioclip.toast(tr("请填写提示词", "Please enter a prompt"), "error");
      return;
    }
    if (aProv && !findProvider(prefs, aProv)) aProv = "";
    if (aOut !== "preview" && aOut !== "diff" && aOut !== "copy" && aOut !== "paste") {
      aOut = "";
    }

    var record = normalizeAgent({
      id: editAid || nextId("ag_", prefs.agents),
      name: aName,
      icon: aIcon,
      displayMode: aDisplay,
      groupId: aGroup,
      pinToTop: aPinTop,
      enabled: editAid ? !!(findAgent(prefs, editAid) || { enabled: true }).enabled : true,
      providerId: aProv,
      model: aModel,
      temperature: aTemp,
      thinkingEffort: aThinking,
      outputMode: aOut,
      systemPrompt: aSys,
      prompt: aPrompt
    });

    if (editAid) {
      var replaced = false;
      for (var ai = 0; ai < prefs.agents.length; ai++) {
        if (prefs.agents[ai].id === editAid) {
          prefs.agents[ai] = record;
          replaced = true;
          break;
        }
      }
      if (!replaced) prefs.agents.push(record);
    } else {
      prefs.agents.push(record);
    }
    savePrefs(prefs);
    mioclip.toast(tr("智能体已保存", "Agent saved"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildSettingsDoc("agents", resolveGroupFilter(prefs, state.returnGroup)));
    return;
  }

  if (ev.action === "delete_agent") {
    var delAid = String(ev.payload || state.agentId || "").trim();
    prefs.agents = prefs.agents.filter(function (x) { return x.id !== delAid; });
    savePrefs(prefs);
    mioclip.toast(tr("已删除智能体", "Agent deleted"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildSettingsDoc("agents", resolveGroupFilter(prefs, state.returnGroup)));
    return;
  }

  if (ev.action === "reset_agents") {
    prefs.agents = buildDefaultAgents();
    savePrefs(prefs);
    mioclip.showUI(buildSettingsDoc("agents", resolveGroupFilter(prefs, state.activeGroup)));
    mioclip.toast(tr("已恢复默认智能体列表", "Default agents restored"), { tone: "success", durationMs: 1600 });
    return;
  }

  if (ev.action === "set_default_provider") {
    var nextDef = String(ev.value || vals.cfg_default_provider || "").trim();
    if (findProvider(prefs, nextDef)) {
      prefs.defaultProviderId = nextDef;
      savePrefs(prefs);
      mioclip.showUI(buildSettingsDoc("providers"));
      mioclip.toast(tr("默认服务商已更新", "Default provider updated"), { tone: "success", durationMs: 1400 });
    }
    return;
  }

  if (ev.action === "open_add_provider") {
    if (prefs.providers.length >= MAX_PROVIDERS) {
      mioclip.toast(tr("最多支持 " + MAX_PROVIDERS + " 个服务商", "Maximum " + MAX_PROVIDERS + " providers"), "error");
      return;
    }
    mioclip.pushUI(buildProviderEditDoc(null, null));
    return;
  }

  if (ev.action === "open_provider_edit") {
    mioclip.pushUI(buildProviderEditDoc(String(ev.payload || ""), null));
    return;
  }

  if (ev.action === "apply_provider_preset") {
    var presetId = String(ev.value || vals.pv_preset || "").trim();
    if (!presetId) return;
    var preset = null;
    for (var pi = 0; pi < PROVIDER_PRESETS.length; pi++) {
      if (PROVIDER_PRESETS[pi].id === presetId) { preset = PROVIDER_PRESETS[pi]; break; }
    }
    if (!preset) return;
    var draft = {
      apiType: normalizeApiType(preset.apiType),
      name: preset.name,
      baseUrl: preset.baseUrl,
      model: preset.model,
      temperature: String(vals.pv_temp || "0.3"),
      thinkingEffort: normalizeProviderThinking(vals.pv_thinking),
      stream: typeof vals.pv_stream === "boolean" ? vals.pv_stream : true,
      apiKey: String(vals.pv_key || "")
    };
    mioclip.showUI(buildProviderEditDoc(state.providerId || null, draft));
    return;
  }

  if (ev.action === "fetch_provider_models") {
    await fetchProviderModelsAction(vals, state, String(ev.payload || state.providerId || "").trim());
    return;
  }

  if (ev.action === "toggle_provider_manual_model") {
    var pvToggleDraft = {
      apiType: normalizeApiType(vals.pv_api_type),
      name: String(vals.pv_name || ""),
      baseUrl: String(vals.pv_url || ""),
      model: String(vals.pv_model || ""),
      temperature: String(vals.pv_temp || "0.3"),
      thinkingEffort: normalizeProviderThinking(vals.pv_thinking),
      stream: typeof vals.pv_stream === "boolean" ? vals.pv_stream : true,
      apiKey: String(vals.pv_key || "")
    };
    mioclip.showUI(buildProviderEditDoc(state.providerId || null, pvToggleDraft, state.fetchedModels, !state.manualModel));
    return;
  }

  if (ev.action === "test_provider") {
    await testProviderConnection(vals);
    return;
  }

  if (ev.action === "save_provider") {
    var editPid = String(ev.payload || state.providerId || "").trim();
    var pApiType = normalizeApiType(vals.pv_api_type);
    var pName = String(vals.pv_name || "").trim();
    var pUrl = String(vals.pv_url || "").trim();
    var pModel = String(vals.pv_model || "").trim();
    var pTemp = clampTemp(vals.pv_temp, 0.3);
    var pThinking = normalizeProviderThinking(vals.pv_thinking);
    var pStream = typeof vals.pv_stream === "boolean" ? vals.pv_stream : true;
    var pKey = String(vals.pv_key || "").trim();

    if (!pName) {
      mioclip.toast(tr("请填写服务商名称", "Please enter a provider name"), "error");
      return;
    }
    if (!/^https?:\/\//i.test(pUrl)) {
      mioclip.toast(tr("API 地址需以 http:// 或 https:// 开头", "API URL must start with http:// or https://"), "error");
      return;
    }
    if (!pModel) {
      mioclip.toast(tr("请填写默认模型名称", "Please enter a model name"), "error");
      return;
    }

    var targetPid = editPid || nextId("p_", prefs.providers);
    var pRec = { id: targetPid, apiType: pApiType, name: pName, baseUrl: pUrl, model: pModel, temperature: pTemp, thinkingEffort: pThinking, stream: pStream };
    if (editPid) {
      var pFound = false;
      for (var pj = 0; pj < prefs.providers.length; pj++) {
        if (prefs.providers[pj].id === editPid) {
          prefs.providers[pj] = pRec;
          pFound = true;
          break;
        }
      }
      if (!pFound) prefs.providers.push(pRec);
    } else {
      prefs.providers.push(pRec);
    }

    if (!secrets.keys || typeof secrets.keys !== "object") secrets.keys = {};
    if (pKey) {
      secrets.keys[targetPid] = pKey;
    } else {
      delete secrets.keys[targetPid];
    }
    savePrefs(prefs);
    saveSecrets(secrets);
    if (Array.isArray(state.fetchedModels) && state.fetchedModels.length) {
      setCachedModelsForProvider(targetPid, state.fetchedModels);
    }
    mioclip.toast(tr(pName + " 已保存", pName + " saved"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildSettingsDoc("providers"));
    return;
  }

  if (ev.action === "delete_provider") {
    if (prefs.providers.length <= 1) {
      mioclip.toast(tr("至少需保留一个 AI 服务商", "At least one AI provider is required"), "error");
      return;
    }
    var delPid = String(ev.payload || state.providerId || "").trim();
    prefs.providers = prefs.providers.filter(function (x) { return x.id !== delPid; });
    if (prefs.defaultProviderId === delPid) {
      prefs.defaultProviderId = prefs.providers[0].id;
    }
    for (var ak = 0; ak < prefs.agents.length; ak++) {
      if (prefs.agents[ak].providerId === delPid) prefs.agents[ak].providerId = "";
    }
    if (secrets.keys) delete secrets.keys[delPid];
    deleteCachedModelsForProvider(delPid);
    savePrefs(prefs);
    saveSecrets(secrets);
    mioclip.toast(tr("已删除服务商", "Provider deleted"), { tone: "success", durationMs: 1400 });
    mioclip.popUI(buildSettingsDoc("providers"));
    return;
  }

  if (ev.action === "save_general") {
    if (typeof vals.cfg_collapse_menu === "boolean") prefs.collapseMenu = vals.cfg_collapse_menu;
    if (vals.cfg_button_style === "icon" || vals.cfg_button_style === "labeled" || vals.cfg_button_style === "text") {
      prefs.buttonStyle = vals.cfg_button_style;
    }
    if (
      vals.cfg_default_output === "preview" ||
      vals.cfg_default_output === "diff" ||
      vals.cfg_default_output === "copy" ||
      vals.cfg_default_output === "paste"
    ) {
      prefs.defaultOutputMode = vals.cfg_default_output;
    }
    savePrefs(prefs);
    mioclip.toast(tr("通用设置已保存", "General settings saved"), { tone: "success", durationMs: 1200 });
  }
};

// Expose pure helpers for unit verification
exports._renderPrompt = renderPrompt;
exports._resolveChatEndpoint = resolveChatEndpoint;
exports._resolveProviderEndpoint = resolveProviderEndpoint;
exports._resolveModelsEndpoint = resolveModelsEndpoint;
exports._parseModelsResponse = parseModelsResponse;
exports._buildProtocolRequest = buildProtocolRequest;
exports._resolveThinkingEffort = resolveThinkingEffort;
exports._extractSseDelta = extractSseDelta;
exports._extractNonStreamText = extractNonStreamText;
exports._normalizeIconSpec = normalizeIconSpec;
exports._formatActionIcon = formatActionIcon;
exports._resolveProviderForAgent = resolveProviderForAgent;
exports._buildMenuActions = buildMenuActions;
