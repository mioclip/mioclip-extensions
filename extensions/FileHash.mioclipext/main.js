// Official MioClip File Hash Checker extension (streaming, constant 256 KiB RAM, up to 8 GiB/file).
// Supports: MD5, SHA-1, SHA-256, SHA-512, single-pass multi-algorithm, drag-and-drop files/folders,
// Ctrl/Cmd+V paste, automatic expected-hash verification (incl. sha256sum format), and duplicate detection.

const MAX_HASH_BYTES = 8 * 1024 * 1024 * 1024; // 8 GiB
const MAX_FOLDER_FILES = 100;
const ALGO_ORDER = ["sha256", "md5", "sha1", "sha512"];
const ALGO_LABELS = {
  sha256: "SHA-256",
  md5: "MD5",
  sha1: "SHA-1",
  sha512: "SHA-512"
};
const ALGO_PRESETS = {
  common: ["sha256", "md5"],
  sha256: ["sha256"],
  md5: ["md5"],
  sha1: ["sha1"],
  sha512: ["sha512"],
  all: ["sha256", "md5", "sha1", "sha512"]
};
const HEX_LEN_TO_ALGO = {
  32: "md5",
  40: "sha1",
  64: "sha256",
  128: "sha512"
};

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function pasteShortcutLabel() {
  return String((mioclip.context && mioclip.context.platform) || "").toLowerCase() === "macos"
    ? "⌘V"
    : "Ctrl+V";
}

function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function baseName(p) {
  const norm = String(p || "").replace(/[\\/]+$/, "");
  const idx = Math.max(norm.lastIndexOf("/"), norm.lastIndexOf("\\"));
  return idx < 0 ? norm : norm.slice(idx + 1);
}

function normPathKey(p) {
  const s = String(p || "").replace(/\\/g, "/");
  return String((mioclip.context && mioclip.context.platform) || "").toLowerCase() === "windows"
    ? s.toLowerCase()
    : s;
}

function formatHex(val, uppercase) {
  const s = String(val || "");
  return uppercase ? s.toUpperCase() : s.toLowerCase();
}

function resolvePreset(raw) {
  const key = String(raw || "common").trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(ALGO_PRESETS, key) ? key : "common";
}

function algosForPreset(preset) {
  return ALGO_PRESETS[resolvePreset(preset)].slice();
}

function isOptTrue(v) {
  return v === true || v === "1" || v === "true";
}

function parseExpectedHash(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  const match = s.match(/\b([0-9a-f]{128}|[0-9a-f]{64}|[0-9a-f]{40}|[0-9a-f]{32})\b/i);
  if (!match) return null;
  const hexLower = match[1].toLowerCase();
  const algo = HEX_LEN_TO_ALGO[hexLower.length];
  if (!algo) return null;
  return { hexLower, algo };
}

function collectFilesFromItems(items) {
  const out = [];
  const seen = new Set();
  const pushFile = (path, label) => {
    const clean = String(path || "").trim();
    if (!clean) return;
    const key = normPathKey(clean);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      path: clean,
      label: label || baseName(clean) || clean,
      size: null,
      hashes: {},
      error: ""
    });
  };

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || !it.path) continue;
    let isDir = !!it.isDir;
    if (typeof it.isDir !== "boolean" && mioclip.fs && typeof mioclip.fs.stat === "function") {
      try {
        isDir = !!mioclip.fs.stat(it.path).isDir;
      } catch (_) {}
    }
    if (isDir) {
      if (!mioclip.fs || typeof mioclip.fs.readDir !== "function") continue;
      try {
        const entries = mioclip.fs.readDir(it.path, {
          recursive: true,
          maxDepth: 6,
          maxEntries: MAX_FOLDER_FILES
        });
        const rootName = baseName(it.path);
        for (let j = 0; j < entries.length; j++) {
          const e = entries[j];
          if (e && e.isFile) {
            pushFile(e.path, `${rootName}/${e.relativePath || e.name}`);
          }
        }
        if (entries.length >= MAX_FOLDER_FILES) {
          mioclip.toast(
            tr(
              `文件夹「${rootName}」文件较多，已取前 ${MAX_FOLDER_FILES} 项`,
              `Folder "${rootName}" capped at first ${MAX_FOLDER_FILES} entries`
            ),
            "warning"
          );
        }
      } catch (err) {
        mioclip.toast(
          tr(
            `读取文件夹失败：${(err && err.message) || err}`,
            `Failed to read folder: ${(err && err.message) || err}`
          ),
          "warning"
        );
      }
    } else {
      pushFile(it.path, it.name || baseName(it.path));
    }
  }
  return out;
}

function cloneEntries(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.map((e) => ({
    path: String(e.path || ""),
    label: String(e.label || baseName(e.path)),
    size: typeof e.size === "number" ? e.size : null,
    hashes: e.hashes && typeof e.hashes === "object" ? Object.assign({}, e.hashes) : {},
    error: e.error ? String(e.error) : ""
  }));
}

function mergeEntries(existing, incoming) {
  const out = cloneEntries(existing);
  const seen = new Set(out.map((e) => normPathKey(e.path)));
  let added = 0;
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i];
    const key = normPathKey(item.path);
    if (!item.path || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    added += 1;
  }
  return { entries: out, added };
}

function ensureHashesForEntries(entries, algos) {
  if (!mioclip.crypto || typeof mioclip.crypto.hashFile !== "function") {
    throw new Error(tr("需要 MioClip 0.8.0+ 才能流式计算文件哈希", "Requires MioClip 0.8.0+ for streaming file hashing"));
  }
  const uniqueAlgos = [];
  for (let i = 0; i < algos.length; i++) {
    const a = String(algos[i] || "").toLowerCase();
    if (ALGO_LABELS[a] && !uniqueAlgos.includes(a)) uniqueAlgos.push(a);
  }
  let computedCount = 0;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.error) continue;
    if (e.size == null) {
      try {
        const st = mioclip.fs.stat(e.path);
        if (!st || !st.exists || !st.isFile) {
          e.error = tr("文件不存在或不是普通文件", "File does not exist or is not a regular file");
          continue;
        }
        e.size = Number(st.size) || 0;
      } catch (err) {
        e.error = String((err && err.message) || err);
        continue;
      }
    }
    if (e.size > MAX_HASH_BYTES) {
      e.error = tr("文件超过 8 GiB 上限，无法计算", "File exceeds 8 GiB limit");
      continue;
    }
    const missing = uniqueAlgos.filter((a) => !e.hashes[a]);
    if (missing.length === 0) continue;
    try {
      if (missing.length === 1) {
        const algo = missing[0];
        e.hashes[algo] = String(mioclip.crypto.hashFile(algo, e.path) || "").toLowerCase();
        computedCount += 1;
      } else {
        const res = mioclip.crypto.hashFile(missing, e.path);
        if (res && typeof res === "object") {
          for (let j = 0; j < missing.length; j++) {
            const algo = missing[j];
            if (res[algo] != null) {
              e.hashes[algo] = String(res[algo]).toLowerCase();
              computedCount += 1;
            }
          }
        } else {
          for (let j = 0; j < missing.length; j++) {
            const algo = missing[j];
            e.hashes[algo] = String(mioclip.crypto.hashFile(algo, e.path) || "").toLowerCase();
            computedCount += 1;
          }
        }
      }
    } catch (err) {
      e.error = String((err && err.message) || err);
    }
  }
  return computedCount;
}

function findDuplicatePeers(entries, displayAlgos) {
  const peersByPath = {};
  let primaryAlgo = "";
  for (let i = 0; i < displayAlgos.length; i++) {
    const a = displayAlgos[i];
    if (entries.some((e) => !e.error && e.hashes && e.hashes[a])) {
      primaryAlgo = a;
      break;
    }
  }
  if (!primaryAlgo) return peersByPath;

  const groups = {};
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const h = !e.error && e.hashes ? e.hashes[primaryAlgo] : "";
    if (!h) continue;
    if (!groups[h]) groups[h] = [];
    groups[h].push(e);
  }

  const keys = Object.keys(groups);
  for (let i = 0; i < keys.length; i++) {
    const grp = groups[keys[i]];
    if (grp.length < 2) continue;
    for (let j = 0; j < grp.length; j++) {
      const me = grp[j];
      const others = grp.filter((x) => x.path !== me.path).map((x) => x.label);
      peersByPath[me.path] = others;
    }
  }
  return peersByPath;
}

function evaluateCompare(expectedRaw, entries) {
  const trimmed = String(expectedRaw || "").trim();
  if (!trimmed) return null;
  const parsed = parseExpectedHash(trimmed);
  if (!parsed) {
    return {
      kind: "invalid",
      algo: "",
      matchedPaths: [],
      text: tr(
        "请输入有效的 32 / 40 / 64 / 128 位十六进制哈希值（支持 sha256sum 行格式）",
        "Enter a valid 32 / 40 / 64 / 128-char hex hash (sha256sum lines supported)"
      )
    };
  }
  if (entries.length === 0) {
    return {
      kind: "waiting",
      algo: parsed.algo,
      matchedPaths: [],
      text: tr(
        `已识别为 ${ALGO_LABELS[parsed.algo]}，拖入文件即可自动比对`,
        `Detected ${ALGO_LABELS[parsed.algo]}; drop files to verify`
      )
    };
  }

  ensureHashesForEntries(entries, [parsed.algo]);
  const validEntries = entries.filter((e) => !e.error && e.hashes && e.hashes[parsed.algo]);
  const matched = validEntries.filter((e) => e.hashes[parsed.algo] === parsed.hexLower);
  if (matched.length > 0) {
    const names = matched.slice(0, 3).map((e) => e.label).join("、");
    const extra = matched.length > 3 ? tr(` 等 ${matched.length} 个文件`, ` (+${matched.length - 3})`) : "";
    return {
      kind: "match",
      algo: parsed.algo,
      matchedPaths: matched.map((e) => e.path),
      text: tr(
        `校验一致（${ALGO_LABELS[parsed.algo]}）：${names}${extra}`,
        `Match (${ALGO_LABELS[parsed.algo]}): ${names}${extra}`
      )
    };
  }
  return {
    kind: "mismatch",
    algo: parsed.algo,
    matchedPaths: [],
    text: tr(
      `校验不一致（${ALGO_LABELS[parsed.algo]}）：已比对 ${validEntries.length} 个文件，无匹配项`,
      `Mismatch (${ALGO_LABELS[parsed.algo]}): checked ${validEntries.length} file(s), no match`
    )
  };
}

function buildDisplayAlgos(preset, compare) {
  const list = algosForPreset(preset);
  if (compare && compare.algo && ALGO_LABELS[compare.algo] && !list.includes(compare.algo)) {
    list.push(compare.algo);
  }
  return ALGO_ORDER.filter((a) => list.includes(a));
}

function buildCompareBannerChildren(compare) {
  if (!compare) return [];
  let iconName = "info";
  let tone = "muted";
  if (compare.kind === "match") {
    iconName = "check";
    tone = "success";
  } else if (compare.kind === "mismatch") {
    iconName = "x";
    tone = "danger";
  } else if (compare.kind === "invalid") {
    iconName = "alert-circle";
    tone = "warning";
  }
  return [
    { type: "icon", name: iconName, size: 14, tone },
    { type: "text", size: "xs", weight: "medium", tone, text: compare.text, style: { flex: 1 } }
  ];
}

function buildCompareBannerStyle(compare) {
  if (!compare) return {};
  if (compare.kind === "match") {
    return {
      padding: [6, 10],
      radius: 8,
      bg: { light: "#34C7591A", dark: "#30D15826" }
    };
  }
  if (compare.kind === "mismatch") {
    return {
      padding: [6, 10],
      radius: 8,
      bg: { light: "#FF3B301A", dark: "#FF453A26" }
    };
  }
  if (compare.kind === "invalid") {
    return {
      padding: [6, 10],
      radius: 8,
      bg: { light: "#FF95001A", dark: "#FF9F0A26" }
    };
  }
  return {
    padding: [6, 10],
    radius: 8,
    bg: { light: "#00000008", dark: "#FFFFFF10" }
  };
}

function buildResultCards(entries, displayAlgos, uppercase, compare) {
  if (entries.length === 0) {
    return [
      {
        type: "text",
        size: "xs",
        tone: "muted",
        style: { padding: [8, 4], align: "center" },
        text: tr(
          "还没有文件。拖入任意文件或文件夹，或者点击右上角「选择文件」。",
          "No files yet. Drop files/folders above or click Add Files."
        )
      }
    ];
  }

  const matchedSet = new Set(compare && Array.isArray(compare.matchedPaths) ? compare.matchedPaths : []);
  const dupPeers = findDuplicatePeers(entries, displayAlgos);

  return entries.map((entry, idx) => {
    const isMatchedFile = matchedSet.has(entry.path);
    const peers = dupPeers[entry.path] || [];
    const headerChildren = [
      { type: "icon", name: "file-text", size: 14, tone: isMatchedFile ? "success" : "muted" },
      {
        type: "text",
        size: "xs",
        weight: "semibold",
        text: entry.label,
        style: { flex: 1, wrap: false }
      }
    ];
    if (entry.size != null) {
      headerChildren.push({
        type: "text",
        size: "xs",
        tone: "muted",
        mono: true,
        text: fmtSize(entry.size)
      });
    }
    if (isMatchedFile) {
      headerChildren.push({
        type: "text",
        size: "xs",
        weight: "semibold",
        tone: "success",
        text: tr("✓ 匹配", "✓ Match")
      });
    } else if (peers.length > 0) {
      const peerText =
        peers.length === 1
          ? tr(`≡ 与 ${peers[0]} 一致`, `≡ Same as ${peers[0]}`)
          : tr(`≡ 与 ${peers.length} 个文件一致`, `≡ Matches ${peers.length} file(s)`);
      headerChildren.push({
        type: "text",
        size: "xs",
        weight: "medium",
        tone: "accent",
        text: peerText
      });
    }
    headerChildren.push(
      {
        type: "button",
        id: `hash-reveal-${idx}`,
        icon: "folder",
        variant: "ghost",
        tooltip: tr("打开所在位置", "Reveal in folder"),
        on: { press: { action: "revealFile", payload: { path: entry.path } } }
      },
      {
        type: "button",
        id: `hash-remove-${idx}`,
        icon: "x",
        variant: "ghost",
        tooltip: tr("移除", "Remove"),
        on: { press: { action: "removeFile", payload: { path: entry.path } } }
      }
    );

    const cardChildren = [{ type: "row", gap: "xs", align: "center", children: headerChildren }];

    if (entry.error) {
      cardChildren.push({
        type: "text",
        size: "xs",
        tone: "danger",
        text: entry.error
      });
    } else {
      for (let j = 0; j < displayAlgos.length; j++) {
        const algo = displayAlgos[j];
        const rawHex = entry.hashes && entry.hashes[algo] ? entry.hashes[algo] : "";
        if (!rawHex) continue;
        const formatted = formatHex(rawHex, uppercase);
        const isAlgoMatched = isMatchedFile && compare && compare.algo === algo;
        cardChildren.push({
          type: "row",
          gap: "xs",
          align: "center",
          children: [
            {
              type: "text",
              size: "xs",
              weight: "semibold",
              mono: true,
              tone: isAlgoMatched ? "success" : "accent",
              text: ALGO_LABELS[algo],
              style: { width: 64 }
            },
            {
              type: "text",
              size: "xs",
              mono: true,
              selectable: true,
              text: formatted,
              style: { flex: 1 }
            },
            {
              type: "button",
              id: `hash-copy-${idx}-${algo}`,
              icon: "copy",
              variant: "ghost",
              tooltip: tr(`复制 ${ALGO_LABELS[algo]}`, `Copy ${ALGO_LABELS[algo]}`),
              on: {
                press: {
                  action: "copyHash",
                  payload: { value: formatted, label: ALGO_LABELS[algo] }
                }
              }
            }
          ]
        });
      }
    }

    return {
      type: "col",
      id: `hash-card-${idx}`,
      gap: "xs",
      style: {
        padding: 10,
        radius: 8,
        borderWidth: isMatchedFile ? 1 : 0,
        borderColor: isMatchedFile ? { light: "#34C75966", dark: "#30D15866" } : undefined,
        bg: isMatchedFile
          ? { light: "#34C7590D", dark: "#30D15814" }
          : { light: "#00000006", dark: "#FFFFFF0A" }
      },
      children: cardChildren
    };
  });
}

function buildSummaryText(entries, displayAlgos) {
  if (entries.length === 0) {
    return tr("低内存流式计算（单遍多算法）· 单文件上限 8 GiB", "Single-pass streaming · 8 GiB limit per file");
  }
  const totalBytes = entries.reduce((sum, e) => sum + (e.error ? 0 : Number(e.size) || 0), 0);
  const errCount = entries.filter((e) => !!e.error).length;
  const dupPeers = findDuplicatePeers(entries, displayAlgos);
  const dupCount = Object.keys(dupPeers).length;
  const parts = [
    tr(`共 ${entries.length} 个文件`, `${entries.length} file(s)`),
    fmtSize(totalBytes)
  ];
  if (dupCount > 0) parts.push(tr(`${dupCount} 个内容相同`, `${dupCount} duplicate(s)`));
  if (errCount > 0) parts.push(tr(`${errCount} 个失败`, `${errCount} failed`));
  return parts.join(" · ");
}

function formatAllResults(entries, displayAlgos, uppercase) {
  const blocks = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const header = e.size != null ? `${e.label} (${fmtSize(e.size)})` : e.label;
    if (e.error) {
      blocks.push(`${header}\n  ERROR: ${e.error}`);
      continue;
    }
    const lines = [header];
    for (let j = 0; j < displayAlgos.length; j++) {
      const a = displayAlgos[j];
      if (e.hashes && e.hashes[a]) {
        lines.push(`  ${ALGO_LABELS[a]}: ${formatHex(e.hashes[a], uppercase)}`);
      }
    }
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n");
}

function commitView(entries, algoPreset, uppercase, expectedRaw, extraOps) {
  const compare = evaluateCompare(expectedRaw, entries);
  const displayAlgos = buildDisplayAlgos(algoPreset, compare);
  const hasEntries = entries.length > 0;
  const ops = [
    {
      op: "setState",
      value: { entries, algoPreset, uppercase, expectedRaw },
      merge: true
    },
    {
      op: "patchNode",
      id: "btnCase",
      patch: { label: uppercase ? tr("大写", "UPPER") : tr("小写", "lower") }
    },
    { op: "patchNode", id: "btnClear", patch: { disabled: !hasEntries } },
    { op: "patchNode", id: "btnCopyAll", patch: { disabled: !hasEntries } },
    {
      op: "patchNode",
      id: "compareBanner",
      patch: { hidden: !compare, style: buildCompareBannerStyle(compare) }
    },
    {
      op: "replaceChildren",
      id: "compareBanner",
      children: buildCompareBannerChildren(compare)
    },
    {
      op: "replaceChildren",
      id: "resultsScroll",
      children: buildResultCards(entries, displayAlgos, uppercase, compare)
    },
    {
      op: "patchNode",
      id: "summaryText",
      patch: { text: buildSummaryText(entries, displayAlgos) }
    }
  ];
  if (Array.isArray(extraOps) && extraOps.length > 0) {
    for (let i = 0; i < extraOps.length; i++) ops.push(extraOps[i]);
  }
  mioclip.patchUI(ops, { mode: "atomic" });
  return compare;
}

function buildDoc(options) {
  const algoPreset = resolvePreset(options && options.defaultAlgoPreset);
  const uppercase = isOptTrue(options && options.uppercase);

  return {
    title: tr("文件哈希校验", "File Hash Checker"),
    icon: "hash",
    width: 580,
    maxHeight: 620,
    window: {
      closeOnBlur: false,
      alwaysOnTop: true,
      movable: true,
      resizable: true,
      minWidth: 500,
      minHeight: 420,
      showCopy: false,
      showPin: true,
      rememberPosition: "file-hash"
    },
    on: {
      fileDrop: { action: "onDrop" },
      paste: { action: "onPaste" }
    },
    state: {
      entries: [],
      algoPreset,
      uppercase,
      expectedRaw: ""
    },
    header: {
      type: "col",
      gap: "sm",
      children: [
        {
          type: "row",
          gap: "xs",
          align: "center",
          children: [
            {
              type: "select",
              id: "algoPreset",
              value: algoPreset,
              style: { width: 196 },
              on: { change: { action: "changePreset" } },
              options: [
                { value: "common", label: "SHA-256 + MD5" },
                { value: "sha256", label: "SHA-256" },
                { value: "md5", label: "MD5" },
                { value: "sha1", label: "SHA-1" },
                { value: "sha512", label: "SHA-512" },
                { value: "all", label: tr("全部 4 种算法", "All 4 Algorithms") }
              ]
            },
            {
              type: "button",
              id: "btnCase",
              label: uppercase ? tr("大写", "UPPER") : tr("小写", "lower"),
              variant: "secondary",
              tooltip: tr("切换十六进制大小写", "Toggle hex case"),
              on: { press: { action: "toggleCase" } }
            },
            { type: "spacer" },
            {
              type: "button",
              id: "btnPick",
              icon: "folder",
              label: tr("选择文件", "Add Files"),
              variant: "secondary",
              on: { press: { action: "pickFiles" } }
            },
            {
              type: "button",
              id: "btnClear",
              icon: "trash",
              variant: "ghost",
              tooltip: tr("清空列表", "Clear all"),
              disabled: true,
              on: { press: { action: "clearAll" } }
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
              id: "compareInput",
              value: "",
              style: { flex: 1 },
              placeholder: tr(
                "粘贴预期哈希值自动比对（MD5 / SHA-1 / SHA-256 / SHA-512）…",
                "Paste expected hash to verify (MD5 / SHA-1 / SHA-256 / SHA-512)…"
              ),
              on: { change: { action: "onCompare", debounceMs: 120 } }
            },
            {
              type: "button",
              id: "btnClearCompare",
              icon: "x",
              variant: "ghost",
              tooltip: tr("清空比对", "Clear hash"),
              on: { press: { action: "clearCompare" } }
            }
          ]
        },
        {
          type: "row",
          id: "compareBanner",
          gap: "xs",
          align: "center",
          hidden: true,
          children: []
        }
      ]
    },
    blocks: [
      {
        type: "col",
        id: "dropzone",
        gap: "xs",
        align: "center",
        style: {
          padding: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: { light: "#007AFF55", dark: "#0A84FF66" },
          bg: { light: "#007AFF0A", dark: "#0A84FF14" }
        },
        on: { fileDrop: { action: "onDrop" } },
        children: [
          { type: "icon", name: "hash", size: 18, tone: "accent" },
          {
            type: "text",
            size: "xs",
            weight: "medium",
            text: tr(
              `拖入文件或整个文件夹（流式计算，单文件最大 8 GiB），或按 ${pasteShortcutLabel()} 粘贴文件 / 哈希值`,
              `Drop files or folders (streaming, up to 8 GiB), or press ${pasteShortcutLabel()} to paste files / hash`
            )
          }
        ]
      },
      {
        type: "scroll",
        id: "resultsScroll",
        maxHeight: 340,
        gap: "xs",
        children: buildResultCards([], algosForPreset(algoPreset), uppercase, null)
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "text",
          id: "summaryText",
          size: "xs",
          tone: "muted",
          text: buildSummaryText([], algosForPreset(algoPreset))
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnCopyAll",
          icon: "copy",
          label: tr("复制全部", "Copy All"),
          variant: "secondary",
          disabled: true,
          on: { press: { action: "copyAll" } }
        }
      ]
    }
  };
}

function addFilesAndCommit(rawItems, state, algoPreset, uppercase, expectedRaw) {
  const incoming = collectFilesFromItems(rawItems);
  if (incoming.length === 0) {
    mioclip.toast(tr("未找到可计算的文件", "No files found to hash"), "warning");
    return;
  }
  const { entries, added } = mergeEntries(state.entries, incoming);
  try {
    ensureHashesForEntries(entries, algosForPreset(algoPreset));
  } catch (err) {
    mioclip.toast(String((err && err.message) || err), "error");
    return;
  }
  const compare = commitView(entries, algoPreset, uppercase, expectedRaw);
  if (compare && compare.kind === "match") {
    mioclip.toast(compare.text);
  } else if (compare && compare.kind === "mismatch") {
    mioclip.toast(compare.text, "warning");
  } else if (added > 0) {
    mioclip.toast(tr(`已计算 ${added} 个文件`, `Hashed ${added} file(s)`));
  } else {
    mioclip.toast(tr("文件已在列表中", "File(s) already in list"));
  }
}

module.exports = {
  commands: {
    open(options) {
      return buildDoc(options);
    }
  },

  async onUIAction(ev, options) {
    if (!ev) return;
    const action = String(ev.action || "");
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const algoPreset = resolvePreset(
      values.algoPreset != null
        ? values.algoPreset
        : state.algoPreset || (options && options.defaultAlgoPreset)
    );
    const uppercase =
      typeof state.uppercase === "boolean"
        ? state.uppercase
        : isOptTrue(options && options.uppercase);
    const expectedRaw =
      typeof values.compareInput === "string"
        ? values.compareInput
        : String(state.expectedRaw || "");

    if (action === "onDrop") {
      const items = ev.value && Array.isArray(ev.value.items) ? ev.value.items : [];
      addFilesAndCommit(items, state, algoPreset, uppercase, expectedRaw);
      return;
    }

    if (action === "onPaste") {
      const p = ev.value;
      if (!p || typeof p !== "object") return;
      if (p.kind === "files" && Array.isArray(p.items)) {
        addFilesAndCommit(p.items, state, algoPreset, uppercase, expectedRaw);
        return;
      }
      if (p.kind === "text") {
        const pastedText = String(p.text || "").trim();
        if (!parseExpectedHash(pastedText)) {
          mioclip.toast(
            tr("剪贴板文本不是有效的哈希值或文件路径", "Clipboard text is not a valid hash or file"),
            "warning"
          );
          return;
        }
        const entries = cloneEntries(state.entries);
        try {
          const compare = commitView(entries, algoPreset, uppercase, pastedText, [
            { op: "patchNode", id: "compareInput", patch: { value: pastedText } }
          ]);
          if (compare && compare.kind === "match") mioclip.toast(compare.text);
          else if (compare && compare.kind === "mismatch") mioclip.toast(compare.text, "warning");
        } catch (err) {
          mioclip.toast(String((err && err.message) || err), "error");
        }
      }
      return;
    }

    if (action === "pickFiles") {
      if (!mioclip.dialog || typeof mioclip.dialog.openFile !== "function") {
        mioclip.toast(tr("当前宿主版本不支持文件选择框", "File picker not supported"), "error");
        return;
      }
      const picked = await mioclip.dialog.openFile({
        title: tr("选择要校验的文件", "Select Files to Hash"),
        multiple: true
      });
      if (!picked) return;
      const list = Array.isArray(picked) ? picked : [picked];
      const items = list.filter(Boolean).map((p) => ({ path: String(p), name: baseName(p), isDir: false }));
      addFilesAndCommit(items, state, algoPreset, uppercase, expectedRaw);
      return;
    }

    if (action === "changePreset") {
      const nextPreset = resolvePreset(ev.value != null ? ev.value : algoPreset);
      const entries = cloneEntries(state.entries);
      try {
        ensureHashesForEntries(entries, algosForPreset(nextPreset));
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
        return;
      }
      commitView(entries, nextPreset, uppercase, expectedRaw);
      return;
    }

    if (action === "toggleCase") {
      const nextUpper = !uppercase;
      commitView(cloneEntries(state.entries), algoPreset, nextUpper, expectedRaw);
      return;
    }

    if (action === "onCompare") {
      const nextRaw = ev.value != null ? String(ev.value) : expectedRaw;
      const entries = cloneEntries(state.entries);
      try {
        commitView(entries, algoPreset, uppercase, nextRaw);
      } catch (err) {
        mioclip.toast(String((err && err.message) || err), "error");
      }
      return;
    }

    if (action === "clearCompare") {
      commitView(cloneEntries(state.entries), algoPreset, uppercase, "", [
        { op: "patchNode", id: "compareInput", patch: { value: "" } }
      ]);
      return;
    }

    if (action === "copyHash") {
      const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
      const val = String(payload.value || "");
      const label = String(payload.label || "HASH");
      if (val && mioclip.clipboard.write(val)) {
        mioclip.toast(tr(`已复制 ${label}`, `Copied ${label}`));
      }
      return;
    }

    if (action === "copyAll") {
      const entries = cloneEntries(state.entries);
      if (entries.length === 0) return;
      const compare = evaluateCompare(expectedRaw, entries);
      const displayAlgos = buildDisplayAlgos(algoPreset, compare);
      const out = formatAllResults(entries, displayAlgos, uppercase);
      if (out && mioclip.clipboard.write(out)) {
        mioclip.toast(tr(`已复制 ${entries.length} 个文件的哈希值`, `Copied hashes for ${entries.length} file(s)`));
      }
      return;
    }

    if (action === "revealFile") {
      const p = ev.payload && ev.payload.path ? String(ev.payload.path) : "";
      if (p) mioclip.openPath(p, { reveal: true });
      return;
    }

    if (action === "removeFile") {
      const target = normPathKey(ev.payload && ev.payload.path);
      const nextEntries = cloneEntries(state.entries).filter((e) => normPathKey(e.path) !== target);
      commitView(nextEntries, algoPreset, uppercase, expectedRaw);
      return;
    }

    if (action === "clearAll") {
      commitView([], algoPreset, uppercase, expectedRaw);
    }
  }
};
