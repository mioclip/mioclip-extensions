// Official MioClip Text Diff extension.
// Reuses the native UiNode::Diff / mioclip.showDiff renderer (omits `mode` to inherit
// the user's remembered Inline / Split view preference).

const MAX_SELECTION_LEN = 200000;
const MAX_FILE_BYTES = 1024 * 1024; // 1 MiB text file cap for responsive diffing
const DIFF_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/></svg>';

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function isOptTrue(v, fallback) {
  if (v === undefined || v === null) return !!fallback;
  return v === true || v === "1" || v === "true";
}

function baseName(p) {
  const norm = String(p || "").replace(/[\\/]+$/, "");
  const idx = Math.max(norm.lastIndexOf("/"), norm.lastIndexOf("\\"));
  return idx < 0 ? norm : norm.slice(idx + 1);
}

function countLines(text) {
  const s = String(text || "");
  if (!s) return 0;
  return s.split(/\r?\n/).length;
}

function normalizeForDiff(text, ignoreTrim, ignoreCase) {
  let out = String(text == null ? "" : text);
  if (ignoreTrim) {
    out = out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .join("\n");
  }
  if (ignoreCase) {
    out = out.toLowerCase();
  }
  return out;
}

function formatSideHeader(side, label, text) {
  const base = label || (side === "left" ? tr("原文 / 左侧", "Original / Left") : tr("对比文本 / 右侧", "Modified / Right"));
  const s = String(text || "");
  if (!s) return base;
  return `${base} · ${countLines(s)} ${tr("行", "lines")} / ${s.length} ${tr("字", "chars")}`;
}

function formatSummary(left, right, ignoreTrim, ignoreCase) {
  const lLines = countLines(left);
  const rLines = countLines(right);
  const flags = [];
  if (ignoreTrim) flags.push(tr("忽略首尾空白", "trim lines"));
  if (ignoreCase) flags.push(tr("忽略大小写", "ignore case"));
  const base = tr(
    `左侧 ${lLines} 行 (${String(left || "").length} 字) · 右侧 ${rLines} 行 (${String(right || "").length} 字)`,
    `Left ${lLines}L (${String(left || "").length}c) · Right ${rLines}L (${String(right || "").length}c)`
  );
  return flags.length > 0 ? `${base} · ${flags.join(", ")}` : base;
}

function readTextFileCapped(filePath) {
  const st = mioclip.fs.stat(filePath);
  if (!st || !st.exists || !st.isFile) {
    throw new Error(tr("文件不存在或不是普通文件", "File does not exist or is not a regular file"));
  }
  const size = Number(st.size) || 0;
  if (size > MAX_FILE_BYTES) {
    throw new Error(
      tr(
        `文件过大（${(size / 1024 / 1024).toFixed(2)} MB），上限 1 MB`,
        `File too large (${(size / 1024 / 1024).toFixed(2)} MB), limit is 1 MB`
      )
    );
  }
  return String(mioclip.fs.readText(filePath) || "");
}

function buildWorkbenchDoc(initLeft, initRight, options, initLeftLabel, initRightLabel) {
  const left = String(initLeft == null ? "" : initLeft);
  const right = String(initRight == null ? "" : initRight);
  const leftLabel = String(initLeftLabel || "");
  const rightLabel = String(initRightLabel || "");
  const ignoreTrim = isOptTrue(options && options.ignoreTrim, false);
  const ignoreCase = isOptTrue(options && options.ignoreCase, false);

  const normLeft = normalizeForDiff(left, ignoreTrim, ignoreCase);
  const normRight = normalizeForDiff(right, ignoreTrim, ignoreCase);

  return {
    title: tr("文本对比", "Text Diff"),
    icon: DIFF_ICON_SVG,
    width: 720,
    maxHeight: 680,
    window: {
      closeOnBlur: false,
      alwaysOnTop: true,
      movable: true,
      resizable: true,
      minWidth: 520,
      minHeight: 440,
      showCopy: false,
      showPin: true,
      rememberPosition: "text-diff"
    },
    on: {
      fileDrop: { action: "onDrop" }
    },
    state: {
      left,
      right,
      leftLabel,
      rightLabel,
      ignoreTrim,
      ignoreCase
    },
    header: {
      type: "row",
      gap: "xs",
      wrap: true,
      align: "center",
      children: [
        {
          type: "button",
          id: "btnSwap",
          icon: "shuffle",
          label: tr("互换", "Swap"),
          variant: "secondary",
          tooltip: tr("交换左右两侧文本", "Swap left and right"),
          on: { press: { action: "swap" } }
        },
        {
          type: "button",
          id: "btnPasteLeft",
          icon: "clipboard",
          label: tr("左侧粘贴", "Paste Left"),
          variant: "secondary",
          on: { press: { action: "pasteLeft" } }
        },
        {
          type: "button",
          id: "btnPasteRight",
          icon: "clipboard",
          label: tr("右侧粘贴", "Paste Right"),
          variant: "secondary",
          on: { press: { action: "pasteRight" } }
        },
        {
          type: "button",
          id: "btnLoadFiles",
          icon: "folder",
          label: tr("加载文件", "Load Files"),
          variant: "secondary",
          on: { press: { action: "loadFiles" } }
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnTrim",
          label: tr("忽略空白", "Trim Lines"),
          variant: ignoreTrim ? "primary" : "secondary",
          tooltip: tr("忽略每行首尾空白差异", "Ignore leading/trailing line whitespace"),
          on: { press: { action: "toggleTrim" } }
        },
        {
          type: "button",
          id: "btnCase",
          label: tr("忽略大小写", "Ignore Case"),
          variant: ignoreCase ? "primary" : "secondary",
          tooltip: tr("忽略字母大小写差异", "Ignore letter case differences"),
          on: { press: { action: "toggleCase" } }
        },
        {
          type: "button",
          id: "btnClear",
          icon: "trash",
          variant: "ghost",
          tooltip: tr("清空全部", "Clear all"),
          on: { press: { action: "clearAll" } }
        }
      ]
    },
    blocks: [
      {
        type: "row",
        gap: "sm",
        children: [
          {
            type: "col",
            gap: "xs",
            style: { flex: 1 },
            children: [
              {
                type: "text",
                id: "leftHeader",
                size: "xs",
                tone: "muted",
                text: formatSideHeader("left", leftLabel, left)
              },
              {
                type: "input",
                id: "leftInput",
                multiline: true,
                value: left,
                placeholder: tr("输入、粘贴或拖入左侧原文…", "Type, paste, or drop original text…"),
                style: { height: 145, mono: true },
                on: { change: { action: "onInput", debounceMs: 120 } }
              }
            ]
          },
          {
            type: "col",
            gap: "xs",
            style: { flex: 1 },
            children: [
              {
                type: "text",
                id: "rightHeader",
                size: "xs",
                tone: "muted",
                text: formatSideHeader("right", rightLabel, right)
              },
              {
                type: "input",
                id: "rightInput",
                multiline: true,
                value: right,
                placeholder: tr("输入、粘贴或拖入右侧对比文本…", "Type, paste, or drop modified text…"),
                style: { height: 145, mono: true },
                on: { change: { action: "onInput", debounceMs: 120 } }
              }
            ]
          }
        ]
      },
      {
        type: "col",
        id: "emptyHint",
        gap: "xs",
        align: "center",
        hidden: !!(left || right),
        style: {
          padding: 24,
          radius: 10,
          bg: { light: "#00000005", dark: "#FFFFFF08" },
          borderWidth: 1,
          borderColor: { light: "#00000010", dark: "#FFFFFF12" }
        },
        children: [
          { type: "icon", name: "git-branch", size: 22, tone: "muted" },
          {
            type: "text",
            size: "xs",
            tone: "muted",
            text: tr(
              "在上方输入、粘贴或拖入 1–2 个文本文件即可实时对比差异",
              "Enter, paste, or drop 1–2 text files above to compare in real time"
            )
          }
        ]
      },
      {
        type: "diff",
        id: "diffView",
        hidden: !(left || right),
        original: normLeft,
        modified: normRight,
        originalLabel: leftLabel || tr("原文", "Original"),
        modifiedLabel: rightLabel || tr("对比文本", "Modified"),
        showModeSwitch: true,
        mono: true,
        style: { flex: 1 }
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
          text: formatSummary(left, right, ignoreTrim, ignoreCase)
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnCopyLeft",
          icon: "copy",
          label: tr("复制原文", "Copy Left"),
          variant: "secondary",
          on: { press: { action: "copyLeft" } }
        },
        {
          type: "button",
          id: "btnCopyRight",
          icon: "copy",
          label: tr("复制右侧", "Copy Right"),
          variant: "primary",
          on: { press: { action: "copyRight" } }
        }
      ]
    }
  };
}

function commitPatch(next, patchInputs) {
  const left = String(next.left == null ? "" : next.left);
  const right = String(next.right == null ? "" : next.right);
  const leftLabel = String(next.leftLabel || "");
  const rightLabel = String(next.rightLabel || "");
  const ignoreTrim = !!next.ignoreTrim;
  const ignoreCase = !!next.ignoreCase;

  const ops = [
    {
      op: "setState",
      value: { left, right, leftLabel, rightLabel, ignoreTrim, ignoreCase },
      merge: true
    },
    {
      op: "patchNode",
      id: "leftHeader",
      patch: { text: formatSideHeader("left", leftLabel, left) }
    },
    {
      op: "patchNode",
      id: "rightHeader",
      patch: { text: formatSideHeader("right", rightLabel, right) }
    },
    {
      op: "patchNode",
      id: "btnTrim",
      patch: { variant: ignoreTrim ? "primary" : "secondary" }
    },
    {
      op: "patchNode",
      id: "btnCase",
      patch: { variant: ignoreCase ? "primary" : "secondary" }
    },
    {
      op: "patchNode",
      id: "emptyHint",
      patch: { hidden: !!(left || right) }
    },
    {
      op: "patchNode",
      id: "diffView",
      patch: {
        hidden: !(left || right),
        original: normalizeForDiff(left, ignoreTrim, ignoreCase),
        modified: normalizeForDiff(right, ignoreTrim, ignoreCase)
      }
    },
    {
      op: "patchNode",
      id: "summaryText",
      patch: { text: formatSummary(left, right, ignoreTrim, ignoreCase) }
    }
  ];

  if (patchInputs) {
    ops.push({ op: "patchNode", id: "leftInput", patch: { value: left } });
    ops.push({ op: "patchNode", id: "rightInput", patch: { value: right } });
  }

  mioclip.patchUI(ops, { mode: "atomic" });
}

function applyFilePaths(paths, cur) {
  const list = Array.isArray(paths) ? paths.filter(Boolean).map(String) : [];
  if (list.length === 0) return;

  try {
    if (list.length >= 2) {
      const left = readTextFileCapped(list[0]);
      const right = readTextFileCapped(list[1]);
      commitPatch(
        Object.assign({}, cur, {
          left,
          right,
          leftLabel: baseName(list[0]),
          rightLabel: baseName(list[1])
        }),
        true
      );
      mioclip.toast(
        tr(
          `已加载 ${baseName(list[0])} 与 ${baseName(list[1])}`,
          `Loaded ${baseName(list[0])} and ${baseName(list[1])}`
        )
      );
      return;
    }

    const content = readTextFileCapped(list[0]);
    const name = baseName(list[0]);
    if (!cur.left) {
      commitPatch(Object.assign({}, cur, { left: content, leftLabel: name }), true);
      mioclip.toast(tr(`已填入左侧：${name}`, `Loaded into left: ${name}`));
    } else {
      commitPatch(Object.assign({}, cur, { right: content, rightLabel: name }), true);
      mioclip.toast(tr(`已填入右侧：${name}`, `Loaded into right: ${name}`));
    }
  } catch (err) {
    mioclip.toast(String((err && err.message) || err), "warning");
  }
}

module.exports = {
  commands: {
    open(options) {
      return buildWorkbenchDoc("", "", options);
    }
  },

  actions(input, options) {
    if (!isOptTrue(options && options.showSelectionAction, true)) return [];
    const sel = input && typeof input.text === "string" ? input.text : "";
    if (!sel.trim() || sel.length > MAX_SELECTION_LEN) return [];

    return [
      {
        title: tr("与剪贴板对比", "Diff with Clipboard"),
        icon: DIFF_ICON_SVG,
        code() {
          const clip = String(mioclip.clipboard.read() || "");
          const trim = isOptTrue(options && options.ignoreTrim, false);
          const ic = isOptTrue(options && options.ignoreCase, false);
          if (clip && typeof mioclip.showDiff === "function") {
            mioclip.showDiff(
              normalizeForDiff(clip, trim, ic),
              normalizeForDiff(sel, trim, ic),
              {
                title: tr("剪贴板 vs 选区", "Clipboard vs Selection"),
                originalLabel: tr("剪贴板", "Clipboard"),
                modifiedLabel: tr("选区", "Selection")
              }
            );
          } else {
            if (!clip) {
              mioclip.toast(
                tr("剪贴板为空，已打开对比工作台", "Clipboard is empty; opened Diff workbench"),
                "warning"
              );
            }
            mioclip.showUI(
              buildWorkbenchDoc(
                clip,
                sel,
                options,
                clip ? tr("剪贴板", "Clipboard") : "",
                tr("选区", "Selection")
              )
            );
          }
        }
      }
    ];
  },

  async onUIAction(ev, options) {
    if (!ev) return;
    const action = String(ev.action || "");
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const values = ev.values && typeof ev.values === "object" ? ev.values : {};
    const cur = {
      left: typeof values.leftInput === "string" ? values.leftInput : String(state.left || ""),
      right: typeof values.rightInput === "string" ? values.rightInput : String(state.right || ""),
      leftLabel: String(state.leftLabel || ""),
      rightLabel: String(state.rightLabel || ""),
      ignoreTrim:
        typeof state.ignoreTrim === "boolean"
          ? state.ignoreTrim
          : isOptTrue(options && options.ignoreTrim, false),
      ignoreCase:
        typeof state.ignoreCase === "boolean"
          ? state.ignoreCase
          : isOptTrue(options && options.ignoreCase, false)
    };

    if (action === "onInput") {
      commitPatch(cur, false);
      return;
    }

    if (action === "swap") {
      commitPatch(
        Object.assign({}, cur, {
          left: cur.right,
          right: cur.left,
          leftLabel: cur.rightLabel,
          rightLabel: cur.leftLabel
        }),
        true
      );
      return;
    }

    if (action === "pasteLeft") {
      const clip = String(mioclip.clipboard.read() || "");
      commitPatch(
        Object.assign({}, cur, { left: clip, leftLabel: clip ? tr("剪贴板", "Clipboard") : "" }),
        true
      );
      return;
    }

    if (action === "pasteRight") {
      const clip = String(mioclip.clipboard.read() || "");
      commitPatch(
        Object.assign({}, cur, { right: clip, rightLabel: clip ? tr("剪贴板", "Clipboard") : "" }),
        true
      );
      return;
    }

    if (action === "loadFiles") {
      const picked = await mioclip.dialog.openFile({
        title: tr("选择要对比的文本文件（可选 1–2 个）", "Select Text Files to Diff (1–2 files)"),
        multiple: true
      });
      if (!picked) return;
      applyFilePaths(Array.isArray(picked) ? picked : [picked], cur);
      return;
    }

    if (action === "onDrop") {
      const items = ev.value && Array.isArray(ev.value.items) ? ev.value.items : [];
      const paths = items.filter((it) => it && it.path && !it.isDir).map((it) => String(it.path));
      if (paths.length === 0) {
        mioclip.toast(tr("请拖入普通文本文件", "Please drop regular text files"), "warning");
        return;
      }
      applyFilePaths(paths, cur);
      return;
    }

    if (action === "toggleTrim") {
      commitPatch(Object.assign({}, cur, { ignoreTrim: !cur.ignoreTrim }), false);
      return;
    }

    if (action === "toggleCase") {
      commitPatch(Object.assign({}, cur, { ignoreCase: !cur.ignoreCase }), false);
      return;
    }

    if (action === "clearAll") {
      commitPatch(
        Object.assign({}, cur, { left: "", right: "", leftLabel: "", rightLabel: "" }),
        true
      );
      return;
    }

    if (action === "copyLeft") {
      if (cur.left && mioclip.clipboard.write(cur.left)) {
        mioclip.toast(tr("已复制左侧原文", "Copied left text"));
      }
      return;
    }

    if (action === "copyRight") {
      if (cur.right && mioclip.clipboard.write(cur.right)) {
        mioclip.toast(tr("已复制右侧文本", "Copied right text"));
      }
    }
  },

  _test: {
    normalizeForDiff,
    formatSummary,
    buildWorkbenchDoc
  }
};
