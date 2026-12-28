// Standalone MioClip Clipboard History extension (stateful event listener + virtualized UI).
// Persists history index in `mioclip.context.dataDir/index.json` (never cloud-synced)
// and stores large text blobs (`blobs/`) & image PNG/thumbnail files (`clipboard/`) inside `dataDir`.

const INLINE_TEXT_MAX = 1024;
const MAX_TEXT_BYTES = 4 * 1024 * 1024;
const PREVIEW_MAX_CHARS = 240;

const ROW_HOVER_BG = { light: "#0000000D", dark: "#FFFFFF14" };
const ROW_SELECTED_BG = { light: "#007AFF1C", dark: "#0A84FF33" };
const THUMB_BG = { light: "#0000000A", dark: "#FFFFFF12" };

function buildRowStyle(isImage, isSelected) {
  const style = {
    padding: isImage ? [8, 10] : [7, 10],
    radius: 8,
    minHeight: isImage ? 76 : 52,
    hoverBg: ROW_HOVER_BG
  };
  if (isSelected) {
    style.bg = ROW_SELECTED_BG;
  }
  return style;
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

function clampMaxItems(options) {
  const n = Number(options && options.maxItems);
  if (!Number.isFinite(n) || n <= 0) return 100;
  return Math.min(Math.max(Math.round(n), 10), 1000);
}

function indexPath() {
  return mioclip.context && mioclip.context.dataDir
    ? `${mioclip.context.dataDir}/index.json`
    : null;
}

function externalizeLargeText(item) {
  if (
    item &&
    item.kind === "text" &&
    typeof item.text === "string" &&
    item.text.length > INLINE_TEXT_MAX &&
    mioclip.context &&
    mioclip.context.dataDir
  ) {
    const blobKey = item.hash || `m-${item.id}`;
    const blobPath = `${mioclip.context.dataDir}/blobs/${blobKey}.txt`;
    try {
      mioclip.fs.writeText(blobPath, item.text);
      item.blobPath = blobPath;
      item.text = null;
    } catch (_) {}
  }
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
    if (seen <= maxItems) {
      kept.push(it);
    } else {
      removed.push(it);
    }
  }
  if (removed.length > 0) {
    cleanupUnreferencedFiles(removed, kept);
  }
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

function emptyMessage(tab, query) {
  if (String(query || "").trim().length > 0) {
    return tr("未找到匹配记录", "No matching entries");
  }
  return tab === "pinned"
    ? tr("暂无收藏记录", "No favorite entries yet")
    : tr("暂无剪贴板记录，复制任意文字或图片试试", "No clipboard history yet");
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

function buildMetaLine(item) {
  const parts = [];
  if (item.kind !== "image") {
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

function filterItems(items, tab, query) {
  const q = String(query || "").trim().toLowerCase();
  return items.filter((it) => {
    if (tab === "pinned" && !it.pinned) return false;
    if (!q) return true;
    if (String(it.preview || "").toLowerCase().includes(q)) return true;
    if (String(it.sourceApp || "").toLowerCase().includes(q)) return true;
    if (typeof it.text === "string" && it.text.toLowerCase().includes(q)) return true;
    return false;
  });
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

function buildRow(item, idx, selectedIdx) {
  const isImage = item.kind === "image";
  const mainChildren = [];

  if (isImage && (item.thumbPath || item.imagePath)) {
    mainChildren.push({
      type: "image",
      id: `clip-img-${item.id}`,
      src: item.thumbPath || item.imagePath,
      width: 92,
      height: 60,
      fit: "contain",
      style: { radius: 6, bg: THUMB_BG }
    });
  }

  const titleText = isImage
    ? `${item.width || 0} × ${item.height || 0}`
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
        text: buildMetaLine(item),
        style: { fontSize: 11.5, wrap: false, padding: [2, 0, 0, 0] }
      }
    ]
  });

  const children = [
    {
      type: "row",
      id: `clip-main-${item.id}`,
      gap: "sm",
      align: "center",
      style: { flex: 1 },
      on: { press: { action: "paste", payload: { id: item.id } } },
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

  const menuItems = [];
  if (!isImage) {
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

  children.push({
    type: "menu",
    id: `clip-more-${item.id}`,
    icon: "moreHorizontal",
    variant: "ghost",
    placement: "auto",
    align: "end",
    width: 204,
    tooltip: tr("更多操作", "More actions"),
    items: menuItems
  });

  return {
    type: "row",
    id: `clip-item-${item.id}`,
    gap: "xs",
    align: "center",
    style: buildRowStyle(isImage, idx === selectedIdx),
    children
  };
}

function buildRows(visible, selectedIdx) {
  return visible.map((it, idx) => buildRow(it, idx, selectedIdx));
}

function buildDoc(tab, query, selectedIdx, items) {
  const visible = filterItems(items, tab, query);
  const clamped = visible.length === 0 ? 0 : Math.min(Math.max(0, selectedIdx), visible.length - 1);
  const visibleIds = visible.map((it) => it.id);
  const visibleMeta = visible.map((it) => ({
    id: it.id,
    isImage: it.kind === "image"
  }));
  return {
    title: tr("剪贴板历史", "Clipboard History"),
    icon: "clipboard",
    help: isEn()
      ? `Click / ↵: Paste item\n${modKeyLabel()}↵: Paste plain text\n${altKeyLabel()}↵: Run actions bar\n↑↓ Select · Tab Favorites · Esc Close\nClick ··· on each row for more actions`
      : `点击条目 / ↵：直接粘贴\n${modKeyLabel()}↵：无格式粘贴\n${altKeyLabel()}↵：用动作条处理\n↑↓ 选择 · Tab 切换收藏 · Esc 关闭\n点击每行右侧 ··· 查看更多操作`,
    width: 580,
    maxHeight: 620,
    window: {
      movable: true,
      closeOnBlur: true,
      alwaysOnTop: false,
      resizable: true,
      minWidth: 480,
      minHeight: 420,
      showCopy: false,
      showPin: true,
      showSettings: false,
      rememberPosition: "clipboard-history"
    },
    state: {
      tab,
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
          children: [
            buildTabsNode(tab, items),
            {
              type: "button",
              id: "refresh",
              icon: "rotateCw",
              variant: "ghost",
              tooltip: tr("刷新", "Refresh"),
              on: { press: { action: "refresh" } }
            },
            {
              type: "button",
              id: "clearUnpinned",
              icon: "trash",
              label: tr("清空", "Clear"),
              variant: "ghost",
              on: {
                press: {
                  action: "clearUnpinned",
                  confirm: {
                    title: tr("清空非收藏记录", "Clear Unpinned Items"),
                    message: tr(
                      "将删除所有未收藏的剪贴板记录，已收藏记录会保留。",
                      "Deletes all unpinned items while keeping favorites."
                    ),
                    confirmLabel: tr("确认清空", "Clear"),
                    cancelLabel: tr("取消", "Cancel"),
                    destructive: true
                  }
                }
              }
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
              id: "q",
              value: query,
              autoFocus: true,
              style: { flex: 1 },
              placeholder: tr("搜索文本或来源应用…", "Search text or source app…"),
              on: {
                change: { action: "search", debounceMs: 50 },
                submit: { action: "pasteSelected" }
              }
            },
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
        text: emptyMessage(tab, query)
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
        `↵ 粘贴 · ${modKeyLabel()}↵ 纯文本 · ${altKeyLabel()}↵ 动作条 · ↑↓ 选择 · Tab 收藏 · Esc 关闭`,
        `↵ Paste · ${modKeyLabel()}↵ Plain · ${altKeyLabel()}↵ Actions · ↑↓ Select · Tab Favorites · Esc Close`
      )
    },
    shortcuts: {
      down: { action: "moveDown" },
      up: { action: "moveUp" },
      tab: { action: "toggleTab" },
      enter: { action: "pasteSelected" },
      "mod+enter": { action: "pastePlainSelected" },
      "alt+enter": { action: "triggerActionsSelected" }
    }
  };
}

function patchView(tab, query, selectedIdx, items, clearInput, scrollTop) {
  const visible = filterItems(items, tab, query);
  const clamped = visible.length === 0 ? 0 : Math.min(Math.max(0, selectedIdx), visible.length - 1);
  const visibleIds = visible.map((it) => it.id);
  const visibleMeta = visible.map((it) => ({
    id: it.id,
    isImage: it.kind === "image"
  }));
  const ops = [
    { op: "replaceNode", id: "tab", node: buildTabsNode(tab, items) },
    {
      op: "patchNode",
      id: "emptyHint",
      patch: {
        hidden: visible.length > 0,
        text: emptyMessage(tab, query)
      }
    },
    {
      op: "patchNode",
      id: "clipList",
      patch: { hidden: visible.length === 0 }
    },
    {
      op: "replaceChildren",
      id: "clipList",
      children: buildRows(visible, clamped)
    },
    {
      op: "setState",
      value: { tab, query, selectedIdx: clamped, visibleIds, visibleMeta },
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

function copyItemToClipboard(item) {
  if (!item) return false;
  if (item.kind === "image") {
    return item.imagePath ? mioclip.clipboard.writeImage(item.imagePath) : false;
  }
  return mioclip.clipboard.write(readFullText(item));
}

function touchItem(items, id) {
  const idx = items.findIndex((it) => it.id === id);
  if (idx < 0) return items;
  const moved = items.splice(idx, 1)[0];
  moved.updatedAtMs = Date.now();
  items.unshift(moved);
  return items;
}

function runPaste({ items, tab, query, selectedIdx, payloadId, winPinned, plain }) {
  let target = payloadId ? items.find((x) => x.id === payloadId) : null;
  if (!target) {
    const visible = filterItems(items, tab, query);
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
  if (!winPinned) {
    mioclip.closeUI();
  }
  const pasted = mioclip.paste();
  const okLabel =
    plain && target.kind === "text"
      ? tr("已无格式粘贴", "Pasted plain text")
      : tr("已粘贴", "Pasted");
  if (winPinned) {
    patchView(tab, query, 0, updated, false);
    mioclip.toast(
      pasted
        ? okLabel
        : tr(
            `已复制到剪贴板，请按 ${pasteShortcutLabel()} 粘贴`,
            `Copied to clipboard; press ${pasteShortcutLabel()} to paste`
          )
    );
  } else if (!pasted) {
    mioclip.toast(
      tr(
        `已复制到剪贴板，请按 ${pasteShortcutLabel()} 粘贴`,
        `Copied to clipboard; press ${pasteShortcutLabel()} to paste`
      )
    );
  }
}

const CLIP_ACTIONS = {
  switchTab({ ev, query, items }) {
    const tab = String(ev.value || "all") === "pinned" ? "pinned" : "all";
    patchView(tab, query, 0, items, false, true);
  },
  toggleTab({ tab, query, items }) {
    const next = tab === "pinned" ? "all" : "pinned";
    patchView(next, query, 0, items, false, true);
  },
  search({ ev, tab, query, items }) {
    const nextQ = ev.value != null ? String(ev.value) : query;
    patchView(tab, nextQ, 0, items, false, true);
  },
  clearSearch({ tab, items }) {
    patchView(tab, "", 0, items, true, true);
  },
  togglePin({ items, tab, query, selectedIdx, payloadId, options }) {
    let nextItems = items;
    const it = nextItems.find((x) => x.id === payloadId);
    if (it) {
      it.pinned = !it.pinned;
      if (!it.pinned) {
        nextItems = pruneUnpinned(nextItems, clampMaxItems(options));
      }
      saveItems(nextItems);
    }
    patchView(tab, query, selectedIdx, nextItems, false);
  },
  delete({ items, tab, query, selectedIdx, payloadId }) {
    const idx = items.findIndex((x) => x.id === payloadId);
    if (idx >= 0) {
      const removed = items.splice(idx, 1);
      cleanupUnreferencedFiles(removed, items);
      saveItems(items);
    }
    patchView(tab, query, selectedIdx, items, false);
  },
  clearUnpinned({ items, tab, query }) {
    const kept = [];
    const removed = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].pinned) kept.push(items[i]);
      else removed.push(items[i]);
    }
    cleanupUnreferencedFiles(removed, kept);
    saveItems(kept);
    patchView(tab, query, 0, kept, false, true);
    mioclip.toast(isEn() ? `Cleared ${removed.length}` : `已清空 ${removed.length} 条`);
  },
  copy({ items, tab, query, selectedIdx, payloadId }) {
    const it = items.find((x) => x.id === payloadId);
    if (copyItemToClipboard(it)) {
      const updated = touchItem(items, payloadId);
      saveItems(updated);
      patchView(tab, query, selectedIdx, updated, false);
      mioclip.toast(tr("已复制", "Copied"));
    }
  },
  paste(ctx) {
    runPaste(Object.assign({}, ctx, { plain: false }));
  },
  pasteSelected(ctx) {
    runPaste(Object.assign({}, ctx, { plain: false }));
  },
  pastePlain(ctx) {
    runPaste(Object.assign({}, ctx, { plain: true }));
  },
  pastePlainSelected(ctx) {
    runPaste(Object.assign({}, ctx, { plain: true }));
  },
  triggerActions({ items, tab, query, selectedIdx, payloadId, winPinned }) {
    let it = payloadId ? items.find((x) => x.id === payloadId) : null;
    if (!it) {
      const visible = filterItems(items, tab, query);
      if (visible.length > 0) {
        it = visible[Math.min(Math.max(0, selectedIdx), visible.length - 1)];
      }
    }
    if (it && it.kind === "text") {
      mioclip.triggerActions(readFullText(it));
      if (!winPinned) mioclip.closeUI();
    }
  },
  refresh({ tab, query, selectedIdx, items }) {
    patchView(tab, query, selectedIdx, items, false);
  },
  hostNotify({ tab, query, selectedIdx, items }) {
    patchView(tab, query, selectedIdx, items, false);
  }
};

module.exports = {
  onStart() {
    lastHash = "";
    lastEventAt = 0;
  },

  onEvent(ev, options) {
    if (!ev || ev.type !== "clipboard.change") return;
    const now = Number(ev.timestamp) || Date.now();
    const hash = String(ev.hash || "");

    // Short-circuit duplicate OS burst events in memory.
    if (hash && hash === lastHash && now - lastEventAt < 500) {
      return;
    }

    const saveImages = !options || options.saveImages !== false;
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
      let inlineText = null;
      let blobPath = null;
      if (fullText.length <= INLINE_TEXT_MAX) {
        inlineText = fullText;
      } else if (mioclip.context.dataDir && hash) {
        blobPath = `${mioclip.context.dataDir}/blobs/${hash}.txt`;
        try {
          mioclip.fs.writeText(blobPath, fullText);
        } catch (_) {
          blobPath = null;
        }
      }
      if (!blobPath && inlineText === null) {
        inlineText = fullText;
      }
      entry = {
        id: nextId,
        kind: "text",
        hash: hash || `t-${nextId}-${now}`,
        preview: buildPreview(fullText),
        text: inlineText,
        blobPath,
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
        hash: hash || `i-${nextId}-${now}`,
        preview: `${ev.width || 0} × ${ev.height || 0}`,
        width: Number(ev.width) || 0,
        height: Number(ev.height) || 0,
        imagePath: String(ev.imagePath),
        thumbPath: ev.thumbPath ? String(ev.thumbPath) : null,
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
      const items = loadItems();
      return buildDoc("all", "", 0, items);
    }
  },

  actions(_input, _options, context) {
    if (!context || !context.canPaste) return [];
    return [
      {
        title: tr("剪贴板历史", "Clipboard History"),
        icon: "clipboard",
        code() {
          mioclip.showUI(buildDoc("all", "", 0, loadItems()));
        }
      }
    ];
  },

  onUIAction(ev, options) {
    if (!ev) return;
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const tab = state.tab === "pinned" ? "pinned" : "all";
    const query =
      ev.values && typeof ev.values.q === "string"
        ? ev.values.q
        : String(state.query || "");
    const selectedIdx = Number(state.selectedIdx) || 0;
    const action = String(ev.action || "");
    const payloadId =
      ev.payload && ev.payload.id != null ? Number(ev.payload.id) : 0;
    const winPinned = !!ev.windowPinned;
    if (action === "moveDown" || action === "moveUp") {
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
            {
              op: "patchNode",
              id: `clip-item-${cur.id}`,
              patch: { style: buildRowStyle(!!cur.isImage, false) }
            },
            {
              op: "patchNode",
              id: `clip-item-${next.id}`,
              patch: { style: buildRowStyle(!!next.isImage, true) }
            },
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
    handler({ ev, options, items: loadItems(), tab, query, selectedIdx, payloadId, winPinned });
  }
};
