// MioClip Copy & Edit (Big Bang Split & Compose Workbench)
// Triggered from selection action bar (`actions()`).

const PREFS_KEY = "copy_edit_prefs_v2";
const MAX_TOKENS = 260;
const MAX_ENTITIES_PER_TYPE = 24;

const ICON_MAIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h6"/><path d="M14 6h6"/><path d="M4 11h4"/><path d="M12 11h4"/><path d="M4 17l1.5 1.5L13 11"/><path d="M14.5 15.5l4-4 2 2-4 4-3 1 1-3z"/></svg>';
const ICON_JOIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M3 12h15a3 3 0 1 1 0 6h-4"/><path d="M16 16l-2 2 2 2"/><path d="M3 18h7"/></svg>';
const ICON_EXPLODE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4"/><path d="M12 17v4"/><path d="M3 12h4"/><path d="M17 12h4"/><path d="M5.6 5.6l2.8 2.8"/><path d="M15.6 15.6l2.8 2.8"/><path d="M18.4 5.6l-2.8 2.8"/><path d="M8.4 15.6l-2.8 2.8"/></svg>';

const FILENAME_EXT_PATTERN =
  "(?:exe|dll|ps1|sh|bat|cmd|json|yaml|yml|toml|rs|js|mjs|cjs|ts|tsx|jsx|py|go|java|c|cpp|h|cs|md|txt|log|zip|7z|tar|gz|dmg|msi|pkg|png|jpg|jpeg|webp|svg|ico|pdf|csv|xlsx|docx|nshc|mioclipextz|popclipextz|lock|ini|cfg|conf|env|xml|html|css|wasm|onnx|fbx|prefab|asset|tga|unity|mat|shader|anim|controller)";

const PATH_LOC_OPT =
  "(?::\\d+(?::\\d+)?(?:-\\d+(?::\\d+)?)?|#L\\d+(?:C\\d+)?(?:-L?\\d+(?:C\\d+)?)?|\\(\\d+(?:,\\s*\\d+)?\\))?";
const URL_RE = /https?:\/\/[^\s"'<>()[\]{}，。！？；：、]+/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const WIN_PATH_RE =
  /(?:^|[\s"'(\[=，。！？；：、])([A-Za-z]:(?:\\|\/(?!\/))[^\s"'<>|*?，。！？；：、)）\]】}]+)/g;
const POSIX_PATH_RE = new RegExp(
  `(?:^|[\\s"'(\\[=])(\\/(?:[A-Za-z0-9._-]+\\/)+[A-Za-z0-9._-]+${PATH_LOC_OPT})`,
  "gi"
);
const TILDE_PATH_RE = /~[\\/][^\s"'<>()[\]{}，。！？；：、)）\]】}]+/g;
const REL_PATH_RE = new RegExp(
  `(?:^|[\\s"'(\\[=，。！？；：、])((?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:[\\\\/][A-Za-z0-9._-]+)+${PATH_LOC_OPT})(?=$|[\\s"')\\]}>，。！？；：、—])`,
  "gi"
);
const FILENAME_RE = new RegExp(
  `(?:^|[\\s"'(\\[=，。！？；：、])([A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${FILENAME_EXT_PATTERN}${PATH_LOC_OPT})(?=$|[\\s"')\\]}>，。！？；：、—])`,
  "gi"
);
const IP_PORT_RE = /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?\b/g;
const COLOR_RE =
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\([^)]{3,32}\)|hsla?\([^)]{3,32}\)/gi;
const DATE_TIME_RE =
  /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?\b|\b\d{1,2}:\d{2}:\d{2}\b/g;
const NUMBER_CODE_RE = /\bv\d+\.\d+(?:\.\d+)*(?:[-+][A-Za-z0-9.-]+)?\b|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d+\.\d+\b|\b\d{4,}\b/gi;
const INLINE_CODE_RE = /`([^`\r\n]{1,64})`/g;

const NOISE_PUNCT_RE = /[，。！？；：、（）【】《》「」『』“”‘’•·\u2022-\u2027\u2500-\u25ff\u23fa.,!?;:()[\]{}"'+=|\\/—–\-~&×]/;
const NOISE_ONLY_RE = new RegExp(`^[\\s${NOISE_PUNCT_RE.source.slice(1, -1)}]+$`);

// Protected entity pattern (longest / most specific first) so Big Bang splitting never shreds them.
const PROTECTED_TOKEN_RE = new RegExp(
  [
    "https?:\\/\\/[^\\s\"'<>()[\\]{}，。！？；：、]+",
    "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    "(?<![A-Za-z0-9_])[A-Za-z]:(?:\\\\|\\/(?!\\/))[^\\s\"'<>|*?，。！？；：、)）\\]】}]+",
    "~[\\\\/][^\\s\"'<>()[\\]{}，。！？；：、)）\\]】}]+",
    "\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}(?:[ T]\\d{1,2}:\\d{2}(?::\\d{2})?)?",
    "\\d{1,2}:\\d{2}:\\d{2}",
    "(?:\\d{1,3}\\.){3}\\d{1,3}(?::\\d{1,5})?",
    "(?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:\\\\[A-Za-z0-9._-]+)+" + PATH_LOC_OPT,
    "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+(?:\\/[A-Za-z0-9._-]+){2,}" + PATH_LOC_OPT,
    "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+\\/[A-Za-z0-9._-]+\\.[A-Za-z][A-Za-z0-9]{0,7}" + PATH_LOC_OPT,
    "#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b",
    "rgba?\\([^)]{3,32}\\)",
    "hsla?\\([^)]{3,32}\\)",
    "\\bv\\d+\\.\\d+(?:\\.\\d+)*(?:[-+][A-Za-z0-9.-]+)?\\b",
    `[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${FILENAME_EXT_PATTERN}${PATH_LOC_OPT}(?![A-Za-z0-9_])`,
    "\\d+(?:\\.\\d+)?(?:ms|us|ns|s|m|h|KB|MB|GB|TB|KiB|MiB|GiB|px|em|rem|%)(?![A-Za-z0-9_])",
    "\\b\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?\\b",
    "\\b\\d+\\.\\d+\\b",
    "[A-Za-z_][A-Za-z0-9_]*-[A-Za-z0-9_-]+",
    "[A-Za-z_][A-Za-z0-9_]*",
    "[0-9]+"
  ].join("|"),
  "gi"
);

function stripTrailingPunct(val) {
  let s = String(val || "").replace(/[）\]】}>。，、;；:："'`]+$/, "");
  while (s.endsWith(")")) {
    if (/\.[A-Za-z][A-Za-z0-9]{0,7}\(\d+(?:,\s*\d+)?\)$/.test(s)) break;
    s = s.slice(0, -1);
  }
  return s.replace(/[）\]】}>。，、;；:："'`]+$/, "");
}

function splitPathLocation(raw) {
  const s = String(raw || "");
  if (!s) return { path: s, loc: null, label: null };
  const lastSep = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
  const tail = s.slice(lastSep + 1);
  // Colon line/col suffix: :47, :47-53, :47:12, :47:12-53, :47:12-53:20
  let m = tail.match(/:(\d+(?::\d+)?(?:-\d+(?::\d+)?)?)$/);
  if (m && s.length - m[0].length > 2) {
    const base = s.slice(0, s.length - m[0].length);
    if (base && !/[:\\/]$/.test(base)) {
      return { path: base, loc: m[0], label: `L${m[1]}` };
    }
  }
  // Hash line/col suffix: #L47, #L47C12, #L47-L53, #L47-53, #L47C2-L53C8
  m = tail.match(/#(L\d+(?:C\d+)?(?:-L?\d+(?:C\d+)?)?)$/i);
  if (m && s.length - m[0].length > 2) {
    const base = s.slice(0, s.length - m[0].length);
    if (base && !/[:\\/]$/.test(base)) {
      return { path: base, loc: m[0], label: m[1].toUpperCase() };
    }
  }
  // Paren line/col suffix: Program.cs(47,12) — only when base has a file extension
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

function isAbsLocalPath(p) {
  const s = String(p || "");
  return /^[A-Za-z]:[\\/]/.test(s) || /^\/[^/]/.test(s) || /^~[\\/]/.test(s);
}

// Common Chinese boundary words/particles for phrase-friendly segmentation without a heavy dict.
const CJK_PARTICLES_2 = new Set([
  "可以", "能够", "需要", "如果", "因为", "所以", "但是", "然后", "或者", "以及",
  "关于", "通过", "使用", "支持", "进行", "已经", "正在", "不会", "不能", "不是",
  "没有", "还是", "而且", "并且", "虽然", "只是", "应该", "可能", "比如", "例如",
  "之后", "之前", "之间", "里面", "上面", "下面", "时候", "问题", "功能", "方式"
]);
const CJK_PARTICLES_1 = new Set([
  "的", "了", "在", "是", "和", "与", "或", "及", "把", "被", "将", "对", "向",
  "从", "到", "为", "以", "而", "但", "却", "并", "且", "就", "也", "都", "还",
  "再", "又", "更", "最", "很", "让", "给", "跟", "比", "像", "呢", "吗", "吧", "啊"
]);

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

function loadPrefs() {
  const raw = mioclip.storage.sync.get(PREFS_KEY);
  const splitModes = ["smart", "line", "sentence", "char", "punct"];
  const joiners = ["smart", "space", "newline", "comma", "none"];
  return {
    splitMode: raw && splitModes.includes(raw.splitMode) ? raw.splitMode : "smart",
    joiner: raw && joiners.includes(raw.joiner) ? raw.joiner : "smart",
    orderMode: raw && raw.orderMode === "click" ? "click" : "original",
    defaultSelectAll: !!(raw && raw.defaultSelectAll),
    autoCopyOnOpen: !!(raw && raw.autoCopyOnOpen)
  };
}

function savePrefs(prefs) {
  mioclip.storage.sync.set(PREFS_KEY, {
    splitMode: String(prefs.splitMode || "smart"),
    joiner: String(prefs.joiner || "smart"),
    orderMode: prefs.orderMode === "click" ? "click" : "original",
    defaultSelectAll: !!prefs.defaultSelectAll,
    autoCopyOnOpen: !!prefs.autoCopyOnOpen
  });
}

function uniqueMatches(text, regex, groupIdx) {
  const out = [];
  const seen = new Set();
  const re = new RegExp(regex.source, regex.flags);
  let m;
  while ((m = re.exec(text)) !== null) {
    const val = String(m[groupIdx] != null ? m[groupIdx] : m[0]).trim();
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
  const urls = uniqueMatches(s, URL_RE, 0).map(stripTrailingPunct).filter(Boolean);
  const emails = uniqueMatches(s, EMAIL_RE, 0);
  const winPaths = uniqueMatches(s, WIN_PATH_RE, 1)
    .map(stripTrailingPunct)
    .filter((p) => p && !urls.some((u) => u.includes(p)));
  const tildePaths = uniqueMatches(s, TILDE_PATH_RE, 0).map(stripTrailingPunct).filter(Boolean);
  const posixPaths = uniqueMatches(s, POSIX_PATH_RE, 1)
    .map(stripTrailingPunct)
    .filter(
      (p) =>
        p &&
        !urls.some((u) => u.includes(p)) &&
        !tildePaths.some((tp) => tp.includes(p))
    );
  const absPaths = winPaths.concat(tildePaths, posixPaths);
  const relPaths = uniqueMatches(s, REL_PATH_RE, 1)
    .map(stripTrailingPunct)
    .filter((p) => {
      if (!p) return false;
      if (/^\d{4}[/-]\d{1,2}[/-]\d{1,2}/.test(p)) return false;
      if (/^\d+[\\/]\d+$/.test(p)) return false;
      if (/^[A-Za-z]:[\\/]/.test(p) || /^~[\\/]/.test(p)) return false;
      const cleanCheck = splitPathLocation(p).path;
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
    const sp = splitPathLocation(raw);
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
  const fileCandidates = uniqueMatches(s, FILENAME_RE, 1).map(stripTrailingPunct);
  for (let i = 0; i < fileCandidates.length; i++) {
    const raw = fileCandidates[i];
    if (!raw) continue;
    rawFiles.push(raw);
    const sp = splitPathLocation(raw);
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
  return {
    urls,
    emails,
    paths,
    pathLocs,
    files,
    fileLocs,
    ips,
    colors,
    dates,
    numbers,
    codes
  };
}

function collectFlatEntities(ent) {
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

function isCjkChar(ch) {
  return !!ch && /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/.test(ch);
}

function isWordAscii(ch) {
  return !!ch && /[A-Za-z0-9_]/.test(ch);
}

function isClosingPunct(ch) {
  return !!ch && /^[,.;:!?)}\]"'，。！？；：、）》】」』”’]/.test(ch);
}

function isOpeningPunct(ch) {
  return !!ch && /^[(\[{"'（《【「『“‘]/.test(ch);
}

// Segment a contiguous CJK run into readable phrase chunks without heavy dictionaries.
function splitCjkRun(run) {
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
    if (two.length === 2 && CJK_PARTICLES_2.has(two)) {
      flush();
      out.push(two);
      i += 2;
      continue;
    }
    const one = run[i];
    if (CJK_PARTICLES_1.has(one) && buf.length >= 1) {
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

function splitNonProtectedSmart(segment) {
  const out = [];
  let i = 0;
  while (i < segment.length) {
    const ch = segment[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (isCjkChar(ch)) {
      let j = i + 1;
      while (j < segment.length && isCjkChar(segment[j])) j++;
      const chunks = splitCjkRun(segment.slice(i, j));
      for (let k = 0; k < chunks.length; k++) out.push(chunks[k]);
      i = j;
      continue;
    }
    if (NOISE_PUNCT_RE.test(ch)) {
      i++;
      continue;
    }
    let j = i + 1;
    while (
      j < segment.length &&
      !/\s/.test(segment[j]) &&
      !isCjkChar(segment[j]) &&
      !NOISE_PUNCT_RE.test(segment[j])
    ) {
      j++;
    }
    const word = segment.slice(i, j).trim();
    if (word) out.push(word);
    i = j;
  }
  return out;
}

function segmentGapSmart(gap) {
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
          if (!s || NOISE_ONLY_RE.test(s)) continue;
          out.push(s);
        }
        if (out.length > 0) return out;
      }
    } catch (_e) {
      // fall back to JS heuristic splitter
    }
  }
  return splitNonProtectedSmart(gap);
}

function tokenizeLineSmart(line) {
  const out = [];
  const re = new RegExp(PROTECTED_TOKEN_RE.source, PROTECTED_TOKEN_RE.flags);
  let last = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      const before = segmentGapSmart(line.slice(last, m.index));
      for (let k = 0; k < before.length; k++) out.push(before[k]);
    }
    const hit = stripTrailingPunct(m[0].trim());
    if (hit) {
      if (!/^https?:\/\//i.test(hit) && !/^(?:\d{1,3}\.){3}\d{1,3}(?::\d{1,5})?$/.test(hit)) {
        const sp = splitPathLocation(hit);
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
    const tail = segmentGapSmart(line.slice(last));
    for (let k = 0; k < tail.length; k++) out.push(tail[k]);
  }
  return out;
}

function tokenizeLineChar(line) {
  const out = [];
  const re = new RegExp(PROTECTED_TOKEN_RE.source, PROTECTED_TOKEN_RE.flags);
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
      } catch (_e) {}
    }
    if (!chars) chars = Array.from(seg);
    for (let i = 0; i < chars.length; i++) {
      const ch = String(chars[i] || "").trim();
      if (!ch) continue;
      if (NOISE_ONLY_RE.test(ch)) continue;
      out.push(ch);
    }
  };
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) pushChars(line.slice(last, m.index));
    const hit = stripTrailingPunct(m[0].trim());
    if (hit) out.push(hit);
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < line.length) pushChars(line.slice(last));
  return out;
}

function tokenizeLinePunct(line) {
  const out = [];
  const placeholders = [];
  // Temporarily shield URLs, emails, Windows/tilde/relative paths, filenames, and IPs from punctuation splitting.
  const shieldRe = new RegExp(
    [
      "https?:\\/\\/[^\\s\"'<>()[\\]{}，。！？；：、]+",
      "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
      "(?<![A-Za-z0-9_])[A-Za-z]:(?:\\\\|\\/(?!\\/))[^\\s\"'<>|*?，。！？；：、)）\\]】}]+",
      "~[\\\\/][^\\s\"'<>()[\\]{}，。！？；：、)）\\]】}]+",
      "(?:\\.\\.?[\\\\/])?[A-Za-z0-9._-]+(?:\\\\[A-Za-z0-9._-]+)+" + PATH_LOC_OPT,
      "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+(?:\\/[A-Za-z0-9._-]+){2,}" + PATH_LOC_OPT,
      "(?:\\.\\.?\\/)?[A-Za-z0-9._-]+\\/[A-Za-z0-9._-]+\\.[A-Za-z][A-Za-z0-9]{0,7}" + PATH_LOC_OPT,
      `[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*\\.${FILENAME_EXT_PATTERN}${PATH_LOC_OPT}(?![A-Za-z0-9_])`,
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

function tokenizeText(text, mode) {
  const raw = String(text || "").replace(/\r\n?/g, "\n");
  if (!raw.trim()) return { tokens: [], truncated: false };
  const tokens = [];
  let truncated = false;
  const push = (t, lineIdx) => {
    if (!t) return;
    if (tokens.length >= MAX_TOKENS) {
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
        } catch (_e) {
          // fall back to regex sentence split
        }
      }
      // Split on CJK sentence terminators or ASCII terminators followed by space/EOL (keeps URLs & decimals intact).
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
        ? tokenizeLineChar(cleanLine)
        : mode === "punct"
          ? tokenizeLinePunct(cleanLine)
          : tokenizeLineSmart(cleanLine);
    for (let j = 0; j < parts.length; j++) {
      push(parts[j], i);
    }
  }
  return { tokens, truncated };
}

function joinSmartPair(acc, next) {
  const prevChar = acc[acc.length - 1] || "";
  const nextChar = next[0] || "";
  if (/^(?::\d|#L\d|\(\d)/i.test(next)) return acc + next;
  if (isClosingPunct(nextChar) || isOpeningPunct(prevChar)) return acc + next;
  if (isCjkChar(prevChar) && isCjkChar(nextChar)) return acc + next;
  if (isWordAscii(prevChar) && isWordAscii(nextChar)) return acc + " " + next;
  if ((isCjkChar(prevChar) && /^https?:\/\//i.test(next)) || (/^https?:\/\//i.test(acc) && isCjkChar(nextChar))) {
    return acc + " " + next;
  }
  if (isCjkChar(prevChar) || isCjkChar(nextChar)) return acc + next;
  return acc + " " + next;
}

function composeTokens(tokens, selectedIndices, orderMode, joiner) {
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
    if (item && typeof item.t === "string" && item.t.length > 0) {
      picked.push(item);
    }
  }
  if (picked.length === 0) return "";
  if (joiner === "none") return picked.map((x) => x.t).join("");
  if (joiner === "space") return picked.map((x) => x.t).join(" ");
  if (joiner === "newline") return picked.map((x) => x.t).join("\n");
  if (joiner === "comma") return picked.map((x) => x.t).join(isEn() ? ", " : "，");

  // Smart joiner: preserves line breaks when original-ordered tokens span lines,
  // omits spaces between CJK tokens, and separates Latin/numeric words cleanly.
  let out = picked[0].t;
  let prevLine = picked[0].line;
  for (let i = 1; i < picked.length; i++) {
    const cur = picked[i];
    if (orderMode === "original" && cur.line !== prevLine) {
      out += "\n" + cur.t;
    } else {
      out = joinSmartPair(out, cur.t);
    }
    prevLine = cur.line;
  }
  return out;
}

function joinParagraphLines(text) {
  const blocks = String(text || "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return blocks
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce((acc, cur) => (acc ? joinSmartPair(acc, cur) : cur), "")
    )
    .filter(Boolean)
    .join("\n\n");
}

function dedupeLines(text) {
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

function cleanExtraSpaces(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function explodeTokenText(tokenStr) {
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
    } catch (_e) {}
  }
  const chars = Array.from(s);
  if (chars.length > 1) return chars;
  return null;
}

function snapshotState(state, editorText) {
  return {
    tokens: Array.isArray(state.tokens) ? state.tokens.slice() : [],
    selectedIndices: Array.isArray(state.selectedIndices) ? state.selectedIndices.slice() : [],
    editorText: String(editorText != null ? editorText : state.editorText || "")
  };
}

function visibleTokenIndices(tokens, filterQuery) {
  const q = String(filterQuery || "").trim().toLowerCase();
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!q || String(tokens[i].t || "").toLowerCase().includes(q)) {
      out.push(i);
    }
  }
  return out;
}

function buildChipButtons(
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
        text: tr("没有可拆分的片段", "No segments to split")
      }
    ];
  }
  const visible = visibleTokenIndices(tokens, filterQuery);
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
  for (let i = 0; i < selectedIndices.length; i++) {
    posMap.set(selectedIndices[i], i + 1);
  }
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
      id: `tok-${idx}`,
      label,
      variant,
      tooltip: tip,
      on: {
        press: { action: "pressToken", payload: { index: idx } },
        rightClick: { action: "explodeToken", payload: { index: idx } }
      }
    };
  });
}

function buildSummaryText(
  tokens,
  selectedIndices,
  text,
  truncated,
  clickMode,
  rangeMode,
  filterQuery
) {
  const q = String(filterQuery || "").trim();
  const modeHint = rangeMode
    ? `${tr("连选中", "Range")} · ${tr("已选", "Selected")} ${selectedIndices.length}/${tokens.length}`
    : clickMode === "copy"
      ? tr("单点复制中", "Quick-copy")
      : `${tr("已选", "Selected")} ${selectedIndices.length}/${tokens.length}`;
  const filterHint = q
    ? ` · ${tr("匹配", "Match")} ${visibleTokenIndices(tokens, q).length}/${tokens.length}`
    : "";
  const truncHint = truncated ? tr(`（已截断前 ${MAX_TOKENS} 段）`, ` (first ${MAX_TOKENS})`) : "";
  const charPart = isEn() ? `${String(text || "").length} chars` : `${String(text || "").length} 字符`;
  return `${modeHint}${filterHint}${truncHint} · ${charPart}`;
}

function buildEntitySectionChildren(entities, activeEntityKind) {
  const groups = collectFlatEntities(entities);
  if (groups.length === 0) return [];
  const activeGrp = activeEntityKind
    ? groups.find((g) => g.kind === activeEntityKind) || null
    : null;
  const pillRowChildren = [
    {
      type: "text",
      size: "xs",
      tone: "muted",
      text: tr("提取", "Found")
    }
  ];
  for (let g = 0; g < groups.length; g++) {
    const grp = groups[g];
    const isActive = !!(activeGrp && activeGrp.kind === grp.kind);
    pillRowChildren.push({
      type: "button",
      id: `ent-pill-${grp.kind}`,
      label: `${grp.tag} ${grp.items.length}`,
      variant: isActive ? "primary" : "secondary",
      tooltip: isActive
        ? tr("点击收起", "Click to collapse")
        : tr(`展开 ${grp.items.length} 项${grp.tag}`, `Show ${grp.items.length} ${grp.tag} item(s)`),
      on: { press: { action: "toggleEntityKind", payload: { kind: grp.kind } } }
    });
  }
  pillRowChildren.push({
    type: "button",
    id: "btnEntitiesToEditor",
    label: tr("全部→框", "All→Ed"),
    variant: "ghost",
    tooltip: tr("全部识别项发送到编辑框", "Send all detected items to editor"),
    on: { press: { action: "entitiesToEditor" } }
  });

  const out = [
    {
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: pillRowChildren
    }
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
          id: `ent-${activeGrp.kind}-${i}`,
          align: "center",
          style: { flex: 1 },
          on: { press: { action: "copyValue", payload: { value: val } } },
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
          id: `ent-loc-${activeGrp.kind}-${i}`,
          label: info.label,
          variant: "ghost",
          tooltip: tr(`复制带行号：${info.full}`, `Copy with line: ${info.full}`),
          on: { press: { action: "copyValue", payload: { value: info.full } } }
        });
      }
      rowChildren.push({
        type: "button",
        id: `ent-copy-${activeGrp.kind}-${i}`,
        icon: "copy",
        variant: "ghost",
        tooltip: tr("复制", "Copy"),
        on: { press: { action: "copyValue", payload: { value: val } } }
      });
      if (activeGrp.isUrl) {
        rowChildren.push({
          type: "button",
          id: `ent-open-${i}`,
          icon: "external-link",
          variant: "ghost",
          tooltip: tr("打开链接", "Open URL"),
          on: { press: { action: "openUrl", payload: { value: val } } }
        });
      }
      if (activeGrp.kind === "path" && isAbsLocalPath(val)) {
        rowChildren.push({
          type: "button",
          id: `ent-reveal-${i}`,
          icon: "folder",
          variant: "ghost",
          tooltip: tr("在文件管理器中定位", "Reveal in file manager"),
          on: { press: { action: "revealPath", payload: { value: val } } }
        });
      }
      drawerRows.push({
        type: "row",
        id: `ent-row-${activeGrp.kind}-${i}`,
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
      id: "entitiesScroll",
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
              id: `ent-copy-grp-${activeGrp.kind}`,
              label: tr(
                `复制全部${activeGrp.tag} (${activeGrp.items.length})`,
                `Copy ${activeGrp.tag} (${activeGrp.items.length})`
              ),
              variant: "ghost",
              on: { press: { action: "copyEntityGroup", payload: { kind: activeGrp.kind } } }
            },
            {
              type: "button",
              id: `ent-extract-grp-${activeGrp.kind}`,
              label: tr("→编辑框", "→Editor"),
              variant: "ghost",
              on: { press: { action: "extractEntityGroup", payload: { kind: activeGrp.kind } } }
            },
            {
              type: "button",
              id: "ent-close-drawer",
              label: tr("收起", "Hide"),
              variant: "ghost",
              on: { press: { action: "toggleEntityKind", payload: { kind: null } } }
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

function splitModeOptions() {
  return [
    { value: "smart", label: tr("智能拆词", "Smart") },
    { value: "line", label: tr("按行", "Lines") },
    { value: "sentence", label: tr("按句", "Sentences") },
    { value: "punct", label: tr("按标点", "Punct") },
    { value: "char", label: tr("细拆字/词", "Chars") }
  ];
}

function joinerOptions() {
  return [
    { value: "smart", label: tr("智能拼接", "Smart") },
    { value: "space", label: tr("空格", "Space") },
    { value: "newline", label: tr("换行", "Newline") },
    { value: "comma", label: tr("逗号", "Comma") },
    { value: "none", label: tr("无分隔", "None") }
  ];
}

function buildWorkbenchDoc(rawText, overrides) {
  const prefs = loadPrefs();
  const ov = overrides && typeof overrides === "object" ? overrides : {};
  const sourceText = String(rawText || "");
  const splitMode = ov.splitMode || prefs.splitMode;
  const joiner = ov.joiner || prefs.joiner;
  const orderMode = ov.orderMode || prefs.orderMode;
  const clickMode = ov.clickMode === "copy" ? "copy" : "select";
  const rangeMode = !!ov.rangeMode && clickMode !== "copy";
  const rangeAnchor = typeof ov.rangeAnchor === "number" ? ov.rangeAnchor : null;
  const filterQuery = typeof ov.filterQuery === "string" ? ov.filterQuery : "";
  const activeEntityKind = ov.activeEntityKind ? String(ov.activeEntityKind) : null;

  const { tokens, truncated } = tokenizeText(sourceText, splitMode);
  const selectedIndices = Array.isArray(ov.selectedIndices)
    ? ov.selectedIndices.filter((i) => i >= 0 && i < tokens.length)
    : prefs.defaultSelectAll
      ? tokens.map((_, i) => i)
      : [];
  const merged =
    typeof ov.editorText === "string"
      ? ov.editorText
      : selectedIndices.length === 0
        ? sourceText
        : selectedIndices.length === tokens.length && orderMode === "original" && joiner === "smart"
          ? sourceText
          : composeTokens(tokens, selectedIndices, orderMode, joiner);
  const entities = extractEntities(sourceText);
  const entityChildren = buildEntitySectionChildren(entities, activeEntityKind);

  const blocks = [];
  if (entityChildren.length > 0) {
    blocks.push({
      type: "col",
      id: "entitySection",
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
            id: "optSplitMode",
            value: splitMode,
            options: splitModeOptions(),
            style: { width: 102 },
            on: { change: { action: "changeSplitMode" } }
          },
          {
            type: "select",
            id: "optJoiner",
            value: joiner,
            options: joinerOptions(),
            style: { width: 94 },
            on: { change: { action: "changeJoiner" } }
          },
          {
            type: "button",
            id: "btnOrderMode",
            label: orderMode === "click" ? tr("按点击顺序", "Click Order") : tr("按原文顺序", "Orig Order"),
            variant: orderMode === "click" ? "primary" : "secondary",
            on: { press: { action: "toggleOrderMode" } }
          },
          {
            type: "button",
            id: "btnRangeMode",
            label: rangeMode ? tr("连选 ✓", "Range ✓") : tr("连选", "Range"),
            variant: rangeMode ? "primary" : "ghost",
            tooltip: tr("点起点和终点词块，自动连选中间全部词块", "Click start and end segments to select range"),
            on: { press: { action: "toggleRangeMode" } }
          },
          {
            type: "button",
            id: "btnClickMode",
            label: clickMode === "copy" ? tr("点即复制 ✓", "Quick Copy ✓") : tr("点即复制", "Quick Copy"),
            variant: clickMode === "copy" ? "primary" : "ghost",
            on: { press: { action: "toggleClickMode" } }
          },
          {
            type: "button",
            id: "btnSelAll",
            label: tr("全选", "All"),
            variant: "ghost",
            tooltip: tr("全选当前可见词块", "Select all visible segments"),
            on: { press: { action: "selectAll" } }
          },
          {
            type: "button",
            id: "btnInvert",
            label: tr("反选", "Invert"),
            variant: "ghost",
            on: { press: { action: "invertSelection" } }
          },
          {
            type: "button",
            id: "btnSelNone",
            label: tr("清空重选", "Clear"),
            variant: "ghost",
            on: { press: { action: "selectNone" } }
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
            id: "chipFilter",
            value: filterQuery,
            placeholder: tr("过滤词块（如 exe / prefab / 关键词）…", "Filter segments…"),
            style: { flex: 1 },
            on: { change: { action: "filterChips", debounceMs: 120 } }
          }
        ]
      },
      {
        type: "scroll",
        id: "chipsScroll",
        maxHeight: 185,
        style: {
          radius: 8,
          padding: 8,
          bg: { light: "#00000006", dark: "#FFFFFF08" }
        },
        children: [
          {
            type: "row",
            id: "chipsWrap",
            gap: "xs",
            wrap: true,
            children: buildChipButtons(
              tokens,
              selectedIndices,
              orderMode,
              clickMode,
              rangeMode,
              rangeAnchor,
              filterQuery
            )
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
        id: "btnJoinLines",
        icon: ICON_JOIN_SVG,
        label: tr("合并换行", "Join Lines"),
        variant: "ghost",
        on: { press: { action: "joinLines" } }
      },
      {
        type: "button",
        id: "btnCleanSpaces",
        label: tr("去多余空格", "Trim Spaces"),
        variant: "ghost",
        on: { press: { action: "cleanSpaces" } }
      },
      {
        type: "button",
        id: "btnDedupeLines",
        label: tr("去重行", "Dedupe"),
        variant: "ghost",
        on: { press: { action: "dedupeLines" } }
      },
      {
        type: "button",
        id: "btnReexplode",
        icon: ICON_EXPLODE_SVG,
        label: tr("重拆编辑框", "Re-split"),
        variant: "ghost",
        on: { press: { action: "reexplode" } }
      },
      {
        type: "button",
        id: "btnUndo",
        label: tr("撤销", "Undo"),
        variant: "ghost",
        tooltip: tr("撤销上一步拆分/清理/提取", "Undo last split/clean/extract"),
        on: { press: { action: "undoLast" } }
      },
      {
        type: "button",
        id: "btnResetOrig",
        label: tr("还原原文", "Reset"),
        variant: "ghost",
        on: { press: { action: "resetOriginal" } }
      }
    ]
  });

  blocks.push({
    type: "input",
    id: "editorText",
    value: merged.slice(0, 4000),
    multiline: true,
    rows: 7,
    maxLength: 4000,
    style: { flex: 1 },
    placeholder: tr("点击上方片段剔除或自由重组，也可直接编辑…", "Click segments above to remove or compose, or edit directly…")
  });

  return {
    title: tr("复制并编辑", "Copy & Edit"),
    icon: ICON_MAIN_SVG,
    width: 640,
    maxHeight: 560,
    window: {
      movable: true,
      closeOnBlur: true,
      alwaysOnTop: false,
      resizable: true,
      minWidth: 500,
      minHeight: 420,
      showCopy: false,
      showPin: true,
      showSettings: true,
      rememberPosition: "copy-edit"
    },
    state: {
      sourceText,
      editorText: merged,
      splitMode,
      joiner,
      orderMode,
      clickMode,
      rangeMode,
      rangeAnchor,
      filterQuery,
      activeEntityKind,
      lastSnapshot: null,
      tokens,
      selectedIndices,
      truncated,
      entities
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "text",
          id: "statusSummary",
          size: "xs",
          tone: "muted",
          text: buildSummaryText(
            tokens,
            selectedIndices,
            merged,
            truncated,
            clickMode,
            rangeMode,
            filterQuery
          )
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
          variant: "primary",
          on: { press: { action: "pasteText" } }
        }
      ]
    }
  };
}

function buildSettingsDoc() {
  const prefs = loadPrefs();
  return {
    title: tr("复制并编辑 · 设置", "Copy & Edit · Settings"),
    icon: ICON_MAIN_SVG,
    width: 460,
    maxHeight: 420,
    blocks: [
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("默认拆词粒度", "Default Split Mode") },
          {
            type: "select",
            id: "setSplitMode",
            value: prefs.splitMode,
            options: splitModeOptions(),
            on: { change: { action: "saveSettings" } }
          }
        ]
      },
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("默认拼接方式", "Default Joiner") },
          {
            type: "select",
            id: "setJoiner",
            value: prefs.joiner,
            options: joinerOptions(),
            on: { change: { action: "saveSettings" } }
          }
        ]
      },
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("默认合并顺序", "Default Merge Order") },
          {
            type: "select",
            id: "setOrderMode",
            value: prefs.orderMode,
            options: [
              { value: "original", label: tr("按原文顺序", "Original Order") },
              { value: "click", label: tr("按点击顺序（自由重组）", "Click Order (Reorder)") }
            ],
            on: { change: { action: "saveSettings" } }
          }
        ]
      },
      {
        type: "toggle",
        id: "setSelectAll",
        label: tr("打开时默认全选（点击即剔除）", "Select all on open (click to remove)"),
        checked: prefs.defaultSelectAll,
        on: { change: { action: "saveSettings" } }
      },
      {
        type: "toggle",
        id: "setAutoCopy",
        label: tr("打开时自动复制原文到剪贴板", "Auto-copy original text on open"),
        checked: prefs.autoCopyOnOpen,
        on: { change: { action: "saveSettings" } }
      }
    ]
  };
}

function readEditorText(ev) {
  const values = ev && ev.values && typeof ev.values === "object" ? ev.values : {};
  const state = ev && ev.state && typeof ev.state === "object" ? ev.state : {};
  return String(values.editorText != null ? values.editorText : state.editorText || "");
}

function patchSelection(
  state,
  nextSelected,
  nextOrderMode,
  nextJoiner,
  nextClickMode,
  nextRangeMode,
  nextRangeAnchor,
  nextFilterQuery
) {
  const tokens = Array.isArray(state.tokens) ? state.tokens : [];
  const orderMode = nextOrderMode || state.orderMode || "original";
  const joiner = nextJoiner || state.joiner || "smart";
  const clickMode = nextClickMode || state.clickMode || "select";
  const rangeMode =
    typeof nextRangeMode === "boolean" ? nextRangeMode : !!state.rangeMode && clickMode !== "copy";
  const rangeAnchor =
    nextRangeAnchor === null || typeof nextRangeAnchor === "number"
      ? nextRangeAnchor
      : typeof state.rangeAnchor === "number"
        ? state.rangeAnchor
        : null;
  const filterQuery =
    typeof nextFilterQuery === "string"
      ? nextFilterQuery
      : typeof state.filterQuery === "string"
        ? state.filterQuery
        : "";
  const merged = composeTokens(tokens, nextSelected, orderMode, joiner);
  const ops = [
    {
      op: "replaceChildren",
      id: "chipsWrap",
      children: buildChipButtons(
        tokens,
        nextSelected,
        orderMode,
        clickMode,
        rangeMode,
        rangeAnchor,
        filterQuery
      )
    },
    { op: "patchNode", id: "editorText", patch: { value: merged.slice(0, 4000) } },
    {
      op: "patchNode",
      id: "statusSummary",
      patch: {
        text: buildSummaryText(
          tokens,
          nextSelected,
          merged,
          !!state.truncated,
          clickMode,
          rangeMode,
          filterQuery
        )
      }
    },
    {
      op: "patchNode",
      id: "btnOrderMode",
      patch: {
        label: orderMode === "click" ? tr("按点击顺序", "Click Order") : tr("按原文顺序", "Orig Order"),
        variant: orderMode === "click" ? "primary" : "secondary"
      }
    },
    {
      op: "patchNode",
      id: "btnRangeMode",
      patch: {
        label: rangeMode ? tr("连选 ✓", "Range ✓") : tr("连选", "Range"),
        variant: rangeMode ? "primary" : "ghost"
      }
    },
    {
      op: "patchNode",
      id: "btnClickMode",
      patch: {
        label: clickMode === "copy" ? tr("点即复制 ✓", "Quick Copy ✓") : tr("点即复制", "Quick Copy"),
        variant: clickMode === "copy" ? "primary" : "ghost"
      }
    },
    {
      op: "setState",
      value: {
        selectedIndices: nextSelected,
        editorText: merged,
        orderMode,
        joiner,
        clickMode,
        rangeMode,
        rangeAnchor,
        filterQuery
      },
      merge: true
    }
  ];
  mioclip.patchUI(ops, { mode: "atomic" });
}

function patchChipsView(state, editorText, overrides, toastMsg) {
  const ov = overrides || {};
  const tokens = Array.isArray(state.tokens) ? state.tokens : [];
  const selected = Array.isArray(state.selectedIndices) ? state.selectedIndices : [];
  const orderMode = ov.orderMode || state.orderMode || "original";
  const clickMode = ov.clickMode || state.clickMode || "select";
  const rangeMode = typeof ov.rangeMode === "boolean" ? ov.rangeMode : !!state.rangeMode;
  const rangeAnchor =
    ov.rangeAnchor === null || typeof ov.rangeAnchor === "number"
      ? ov.rangeAnchor
      : typeof state.rangeAnchor === "number"
        ? state.rangeAnchor
        : null;
  const filterQuery =
    typeof ov.filterQuery === "string"
      ? ov.filterQuery
      : typeof state.filterQuery === "string"
        ? state.filterQuery
        : "";
  const ops = [
    {
      op: "replaceChildren",
      id: "chipsWrap",
      children: buildChipButtons(
        tokens,
        selected,
        orderMode,
        clickMode,
        rangeMode,
        rangeAnchor,
        filterQuery
      )
    },
    {
      op: "patchNode",
      id: "btnRangeMode",
      patch: {
        label: rangeMode ? tr("连选 ✓", "Range ✓") : tr("连选", "Range"),
        variant: rangeMode ? "primary" : "ghost"
      }
    },
    {
      op: "patchNode",
      id: "btnClickMode",
      patch: {
        label: clickMode === "copy" ? tr("点即复制 ✓", "Quick Copy ✓") : tr("点即复制", "Quick Copy"),
        variant: clickMode === "copy" ? "primary" : "ghost"
      }
    },
    {
      op: "patchNode",
      id: "statusSummary",
      patch: {
        text: buildSummaryText(
          tokens,
          selected,
          editorText,
          !!state.truncated,
          clickMode,
          rangeMode,
          filterQuery
        )
      }
    },
    {
      op: "setState",
      value: { clickMode, rangeMode, rangeAnchor, filterQuery },
      merge: true
    }
  ];
  if (toastMsg) ops.push({ op: "toast", message: toastMsg });
  mioclip.patchUI(ops, { mode: "atomic" });
}

function patchEditorOnly(state, nextText, toastMsg, extraState) {
  const tokens = Array.isArray(state.tokens) ? state.tokens : [];
  const selected = Array.isArray(state.selectedIndices) ? state.selectedIndices : [];
  const statePatch = Object.assign({ editorText: nextText }, extraState || {});
  const ops = [
    { op: "patchNode", id: "editorText", patch: { value: nextText.slice(0, 4000) } },
    {
      op: "patchNode",
      id: "statusSummary",
      patch: {
        text: buildSummaryText(
          tokens,
          selected,
          nextText,
          !!state.truncated,
          state.clickMode || "select",
          !!state.rangeMode,
          state.filterQuery || ""
        )
      }
    },
    { op: "setState", value: statePatch, merge: true }
  ];
  if (toastMsg) ops.push({ op: "toast", message: toastMsg });
  mioclip.patchUI(ops, { mode: "atomic" });
}

function openWithText(rawText) {
  const text = String(rawText || "");
  if (!text.trim()) {
    mioclip.toast(tr("没有可编辑的文本", "No text to edit"));
    return null;
  }
  const prefs = loadPrefs();
  if (prefs.autoCopyOnOpen) {
    mioclip.clipboard.write(text);
  }
  return buildWorkbenchDoc(text);
}

module.exports = {
  services: {
    "text.edit"(payload) {
      const text = payload && typeof payload === "object" ? payload.text : payload;
      const doc = openWithText(text);
      if (doc) mioclip.showUI(doc);
    }
  },

  actions() {
    return [
      {
        title: {
          "zh-CN": "复制并编辑",
          en: "Copy & Edit"
        },
        icon: ICON_MAIN_SVG,
        requirements: ["text"],
        code(input) {
          const doc = openWithText(input && input.text);
          if (doc) mioclip.showUI(doc);
        }
      }
    ];
  },

  settingsUI() {
    return buildSettingsDoc();
  },

  onSettingsAction(ev) {
    if (!ev || ev.action !== "saveSettings") return;
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const prev = loadPrefs();
    savePrefs({
      splitMode: values.setSplitMode != null ? String(values.setSplitMode) : prev.splitMode,
      joiner: values.setJoiner != null ? String(values.setJoiner) : prev.joiner,
      orderMode: values.setOrderMode != null ? String(values.setOrderMode) : prev.orderMode,
      defaultSelectAll:
        typeof values.setSelectAll === "boolean" ? values.setSelectAll : prev.defaultSelectAll,
      autoCopyOnOpen:
        typeof values.setAutoCopy === "boolean" ? values.setAutoCopy : prev.autoCopyOnOpen
    });
    mioclip.toast(tr("已保存设置", "Settings saved"));
  },

  onUIAction(ev) {
    if (!ev) return;
    const action = String(ev.action || "");
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
    const tokens = Array.isArray(state.tokens) ? state.tokens : [];
    const selected = Array.isArray(state.selectedIndices) ? state.selectedIndices.slice() : [];
    const winPinned = !!ev.windowPinned;

    if (action === "copyValue") {
      const val = payload.value != null ? String(payload.value) : "";
      if (val && mioclip.clipboard.write(val)) {
        mioclip.toast(tr("已复制片段", "Copied segment"));
      }
      return;
    }

    if (action === "openUrl") {
      const val = payload.value != null ? String(payload.value) : "";
      if (val) mioclip.openUrl(val);
      return;
    }

    if (action === "revealPath") {
      const val = payload.value != null ? String(payload.value) : "";
      if (val) {
        const ok =
          typeof mioclip.openPath === "function"
            ? mioclip.openPath(val, { reveal: true })
            : false;
        if (!ok) {
          mioclip.toast(tr("路径不存在或无法定位", "Path not found or cannot be revealed"));
        }
      }
      return;
    }

    if (action === "copyEntityGroup") {
      const kind = payload.kind != null ? String(payload.kind) : "";
      const ent = state.entities || extractEntities(state.sourceText || "");
      const grp = collectFlatEntities(ent).find((g) => g.kind === kind);
      if (grp && grp.items.length > 0 && mioclip.clipboard.write(grp.items.join("\n"))) {
        mioclip.toast(
          tr(`已复制 ${grp.items.length} 项${grp.tag}`, `Copied ${grp.items.length} ${grp.tag} item(s)`)
        );
      }
      return;
    }

    if (action === "extractEntityGroup") {
      const kind = payload.kind != null ? String(payload.kind) : "";
      const ent = state.entities || extractEntities(state.sourceText || "");
      const grp = collectFlatEntities(ent).find((g) => g.kind === kind);
      if (grp && grp.items.length > 0) {
        patchEditorOnly(
          state,
          grp.items.join("\n"),
          tr(`已提取 ${grp.items.length} 项${grp.tag}到编辑框`, `Extracted ${grp.items.length} ${grp.tag} item(s)`),
          { lastSnapshot: snapshotState(state, readEditorText(ev)) }
        );
      }
      return;
    }

    if (action === "entitiesToEditor") {
      const ent = state.entities || extractEntities(state.sourceText || "");
      const groups = collectFlatEntities(ent);
      const lines = [];
      for (let g = 0; g < groups.length; g++) {
        for (let i = 0; i < groups[g].items.length; i++) {
          lines.push(groups[g].items[i]);
        }
      }
      if (lines.length > 0) {
        patchEditorOnly(
          state,
          lines.join("\n"),
          tr(`已提取 ${lines.length} 项识别结果`, `Extracted ${lines.length} item(s)`),
          { lastSnapshot: snapshotState(state, readEditorText(ev)) }
        );
      }
      return;
    }

    if (action === "toggleEntityKind") {
      const reqKind = payload.kind ? String(payload.kind) : null;
      const nextKind = reqKind && reqKind === state.activeEntityKind ? null : reqKind;
      const ent = state.entities || extractEntities(state.sourceText || "");
      mioclip.patchUI(
        [
          {
            op: "replaceChildren",
            id: "entitySection",
            children: buildEntitySectionChildren(ent, nextKind)
          },
          { op: "setState", value: { activeEntityKind: nextKind }, merge: true }
        ],
        { mode: "atomic" }
      );
      return;
    }

    if (action === "pressToken") {
      const idx = typeof payload.index === "number" ? payload.index : -1;
      if (idx < 0 || idx >= tokens.length) return;
      if (state.clickMode === "copy") {
        if (mioclip.clipboard.write(tokens[idx].t)) {
          mioclip.toast(tr(`已复制：${tokens[idx].t.slice(0, 20)}`, `Copied: ${tokens[idx].t.slice(0, 20)}`));
        }
        return;
      }
      if (state.rangeMode) {
        const anchor = typeof state.rangeAnchor === "number" ? state.rangeAnchor : null;
        if (anchor === null) {
          patchChipsView(
            state,
            readEditorText(ev),
            { rangeMode: true, rangeAnchor: idx },
            tr("已定起点，请点终点词块", "Start set; click end segment")
          );
          return;
        }
        const visible = visibleTokenIndices(tokens, state.filterQuery || "");
        const lo = Math.min(anchor, idx);
        const hi = Math.max(anchor, idx);
        const selSet = new Set(selected);
        for (let k = 0; k < visible.length; k++) {
          const vi = visible[k];
          if (vi >= lo && vi <= hi && !selSet.has(vi)) {
            selected.push(vi);
            selSet.add(vi);
          }
        }
        if (state.orderMode !== "click") selected.sort((a, b) => a - b);
        patchSelection(
          state,
          selected,
          state.orderMode,
          state.joiner,
          state.clickMode,
          true,
          null,
          state.filterQuery || ""
        );
        return;
      }
      const pos = selected.indexOf(idx);
      if (pos >= 0) selected.splice(pos, 1);
      else selected.push(idx);
      if (state.orderMode !== "click") selected.sort((a, b) => a - b);
      patchSelection(state, selected);
      return;
    }

    if (action === "changeSplitMode") {
      const nextMode = String(values.optSplitMode || "smart");
      mioclip.showUI(
        buildWorkbenchDoc(state.sourceText || "", {
          splitMode: nextMode,
          joiner: state.joiner,
          orderMode: state.orderMode,
          clickMode: state.clickMode,
          rangeMode: state.rangeMode,
          filterQuery: state.filterQuery,
          activeEntityKind: state.activeEntityKind
        })
      );
      return;
    }

    if (action === "changeJoiner") {
      const nextJoiner = String(values.optJoiner || "smart");
      patchSelection(state, selected, state.orderMode, nextJoiner, state.clickMode);
      return;
    }

    if (action === "toggleOrderMode") {
      const nextOrder = state.orderMode === "click" ? "original" : "click";
      patchSelection(state, selected, nextOrder, state.joiner, state.clickMode);
      return;
    }

    if (action === "toggleRangeMode") {
      const nextRange = !state.rangeMode;
      const nextClick = nextRange ? "select" : state.clickMode || "select";
      patchChipsView(
        state,
        readEditorText(ev),
        { rangeMode: nextRange, rangeAnchor: null, clickMode: nextClick },
        nextRange ? tr("连选模式：先点起点，再点终点", "Range mode: click start then end") : null
      );
      return;
    }

    if (action === "toggleClickMode") {
      const nextClick = state.clickMode === "copy" ? "select" : "copy";
      const nextRange = nextClick === "copy" ? false : !!state.rangeMode;
      patchChipsView(state, readEditorText(ev), {
        clickMode: nextClick,
        rangeMode: nextRange,
        rangeAnchor: null
      });
      return;
    }

    if (action === "filterChips") {
      const nextFilter = values.chipFilter != null ? String(values.chipFilter) : "";
      const visible = visibleTokenIndices(tokens, nextFilter);
      const nextAnchor =
        typeof state.rangeAnchor === "number" && visible.includes(state.rangeAnchor)
          ? state.rangeAnchor
          : null;
      patchChipsView(state, readEditorText(ev), {
        filterQuery: nextFilter,
        rangeAnchor: nextAnchor
      });
      return;
    }

    if (action === "selectAll") {
      const visible = visibleTokenIndices(tokens, state.filterQuery || "");
      patchSelection(
        state,
        visible,
        state.orderMode,
        state.joiner,
        "select",
        state.rangeMode,
        null,
        state.filterQuery || ""
      );
      return;
    }

    if (action === "explodeToken") {
      const idx = typeof payload.index === "number" ? payload.index : -1;
      if (idx < 0 || idx >= tokens.length) return;
      const parts = explodeTokenText(tokens[idx].t);
      if (!parts || parts.length <= 1) {
        mioclip.toast(tr("该词块已不可再拆", "Segment cannot be split further"));
        return;
      }
      const lineNum = tokens[idx].line;
      const room = Math.max(1, MAX_TOKENS - (tokens.length - 1));
      const keptParts = parts.slice(0, room);
      const addedLen = keptParts.length;
      if (addedLen <= 1) {
        mioclip.toast(tr("已达词块上限，无法继续拆分", "Token limit reached"));
        return;
      }
      const nextTokens = tokens
        .slice(0, idx)
        .concat(keptParts.map((t) => ({ t, line: lineNum })), tokens.slice(idx + 1));
      const nextSelected = [];
      for (let i = 0; i < selected.length; i++) {
        const s = selected[i];
        if (s < idx) {
          nextSelected.push(s);
        } else if (s === idx) {
          for (let k = 0; k < addedLen; k++) nextSelected.push(idx + k);
        } else {
          const shifted = s + addedLen - 1;
          if (shifted < nextTokens.length) nextSelected.push(shifted);
        }
      }
      const orderMode = state.orderMode || "original";
      const joiner = state.joiner || "smart";
      const clickMode = state.clickMode || "select";
      const rangeMode = !!state.rangeMode && clickMode !== "copy";
      const filterQuery = typeof state.filterQuery === "string" ? state.filterQuery : "";
      const prevEditor = readEditorText(ev);
      const nextEditor =
        nextSelected.length > 0
          ? composeTokens(nextTokens, nextSelected, orderMode, joiner)
          : prevEditor;
      const snap = snapshotState(state, prevEditor);
      mioclip.patchUI(
        [
          {
            op: "replaceChildren",
            id: "chipsWrap",
            children: buildChipButtons(
              nextTokens,
              nextSelected,
              orderMode,
              clickMode,
              rangeMode,
              null,
              filterQuery
            )
          },
          { op: "patchNode", id: "editorText", patch: { value: nextEditor.slice(0, 4000) } },
          {
            op: "patchNode",
            id: "statusSummary",
            patch: {
              text: buildSummaryText(
                nextTokens,
                nextSelected,
                nextEditor,
                !!state.truncated,
                clickMode,
                rangeMode,
                filterQuery
              )
            }
          },
          {
            op: "setState",
            value: {
              tokens: nextTokens,
              selectedIndices: nextSelected,
              editorText: nextEditor,
              rangeAnchor: null,
              lastSnapshot: snap
            },
            merge: true
          },
          {
            op: "toast",
            message: tr(`已拆分为 ${addedLen} 段`, `Split into ${addedLen} segments`)
          }
        ],
        { mode: "atomic" }
      );
      return;
    }

    if (action === "undoLast") {
      const snap = state.lastSnapshot;
      if (!snap || !Array.isArray(snap.tokens)) {
        mioclip.toast(tr("没有可撤销的操作", "Nothing to undo"));
        return;
      }
      const nextTokens = snap.tokens;
      const nextSelected = Array.isArray(snap.selectedIndices) ? snap.selectedIndices : [];
      const nextEditor = String(snap.editorText || "");
      const orderMode = state.orderMode || "original";
      const clickMode = state.clickMode || "select";
      const rangeMode = !!state.rangeMode && clickMode !== "copy";
      const filterQuery = typeof state.filterQuery === "string" ? state.filterQuery : "";
      mioclip.patchUI(
        [
          {
            op: "replaceChildren",
            id: "chipsWrap",
            children: buildChipButtons(
              nextTokens,
              nextSelected,
              orderMode,
              clickMode,
              rangeMode,
              null,
              filterQuery
            )
          },
          { op: "patchNode", id: "editorText", patch: { value: nextEditor.slice(0, 4000) } },
          {
            op: "patchNode",
            id: "statusSummary",
            patch: {
              text: buildSummaryText(
                nextTokens,
                nextSelected,
                nextEditor,
                !!state.truncated,
                clickMode,
                rangeMode,
                filterQuery
              )
            }
          },
          {
            op: "setState",
            value: {
              tokens: nextTokens,
              selectedIndices: nextSelected,
              editorText: nextEditor,
              rangeAnchor: null,
              lastSnapshot: null
            },
            merge: true
          },
          { op: "toast", message: tr("已撤销", "Undone") }
        ],
        { mode: "atomic" }
      );
      return;
    }

    if (action === "selectNone") {
      const snap = snapshotState(state, readEditorText(ev));
      const filterQuery = typeof state.filterQuery === "string" ? state.filterQuery : "";
      mioclip.patchUI(
        [
          {
            op: "replaceChildren",
            id: "chipsWrap",
            children: buildChipButtons(tokens, [], "click", "select", false, null, filterQuery)
          },
          { op: "patchNode", id: "editorText", patch: { value: "" } },
          {
            op: "patchNode",
            id: "statusSummary",
            patch: { text: buildSummaryText(tokens, [], "", !!state.truncated, "select", false, filterQuery) }
          },
          {
            op: "patchNode",
            id: "btnOrderMode",
            patch: { label: tr("按点击顺序", "Click Order"), variant: "primary" }
          },
          {
            op: "patchNode",
            id: "btnRangeMode",
            patch: { label: tr("连选", "Range"), variant: "ghost" }
          },
          {
            op: "patchNode",
            id: "btnClickMode",
            patch: { label: tr("点即复制", "Quick Copy"), variant: "ghost" }
          },
          {
            op: "setState",
            value: {
              selectedIndices: [],
              editorText: "",
              orderMode: "click",
              clickMode: "select",
              rangeMode: false,
              rangeAnchor: null,
              lastSnapshot: snap
            },
            merge: true
          },
          { op: "toast", message: tr("已清空，按点击顺序点选重组", "Cleared; click segments to compose in order") }
        ],
        { mode: "atomic" }
      );
      return;
    }

    if (action === "invertSelection") {
      const selSet = new Set(selected);
      const next = [];
      for (let i = 0; i < tokens.length; i++) {
        if (!selSet.has(i)) next.push(i);
      }
      patchSelection(
        state,
        next,
        state.orderMode === "click" ? "original" : state.orderMode,
        state.joiner,
        "select",
        state.rangeMode,
        null,
        state.filterQuery || ""
      );
      return;
    }

    if (action === "joinLines") {
      const cur = readEditorText(ev);
      patchEditorOnly(state, joinParagraphLines(cur), tr("已合并多余换行", "Joined line breaks"), {
        lastSnapshot: snapshotState(state, cur)
      });
      return;
    }

    if (action === "cleanSpaces") {
      const cur = readEditorText(ev);
      patchEditorOnly(state, cleanExtraSpaces(cur), tr("已清理多余空格", "Cleaned spaces"), {
        lastSnapshot: snapshotState(state, cur)
      });
      return;
    }

    if (action === "dedupeLines") {
      const cur = readEditorText(ev);
      patchEditorOnly(state, dedupeLines(cur), tr("已去除重复行", "Removed duplicate lines"), {
        lastSnapshot: snapshotState(state, cur)
      });
      return;
    }

    if (action === "reexplode") {
      const cur = readEditorText(ev);
      if (!cur.trim()) return;
      mioclip.showUI(
        buildWorkbenchDoc(cur, {
          splitMode: state.splitMode,
          joiner: state.joiner,
          orderMode: state.orderMode,
          clickMode: state.clickMode
        })
      );
      return;
    }

    if (action === "resetOriginal") {
      const prefs = loadPrefs();
      mioclip.showUI(
        buildWorkbenchDoc(state.sourceText || "", {
          splitMode: state.splitMode,
          joiner: state.joiner,
          orderMode: state.orderMode,
          clickMode: state.clickMode,
          rangeMode: false,
          rangeAnchor: null,
          filterQuery: "",
          activeEntityKind: null,
          selectedIndices: prefs.defaultSelectAll ? tokens.map((_, i) => i) : [],
          editorText: String(state.sourceText || "")
        })
      );
      return;
    }

    if (action === "openActions") {
      const text = readEditorText(ev).trim();
      if (!text) return;
      if (typeof mioclip.triggerActions === "function") {
        mioclip.triggerActions(text);
      }
      return;
    }

    if (action === "copyText") {
      const text = readEditorText(ev);
      if (text && mioclip.clipboard.write(text)) {
        mioclip.toast(tr("已复制", "Copied"));
      }
      return;
    }

    if (action === "pasteText") {
      const text = readEditorText(ev);
      if (!text || !mioclip.clipboard.write(text)) return;
      if (!winPinned) mioclip.closeUI();
      const pasted = mioclip.paste();
      if (!pasted) {
        mioclip.toast(
          tr(`已复制，请按 ${pasteShortcutLabel()} 粘贴`, `Copied; press ${pasteShortcutLabel()} to paste`)
        );
      }
    }
  }
};
