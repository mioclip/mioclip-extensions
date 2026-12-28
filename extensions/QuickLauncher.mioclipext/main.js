// MioClip Quick Launcher extension (local-only via `mioclip.storage`).
// - Tools Bar command exposes dynamic submenu via `populateCommand` (hover for instant launch).
// - Launcher-first main view: single search + `+ Add` menu, drag-and-drop reorder, per-row `···`,
//   and keyboard navigation (`↑↓` + `Enter` to launch, `Esc` to close).
// - Dedicated installed-apps picker view (`showUI`) with instant search & live "Added" feedback.
// - Native navigation sub-pages (`pushView` / `popAndReplace`) for Add URL, New Group, and Edit Item.

const STORAGE_KEY = "quick_launcher_v1";
const SCAN_CACHE_KEY = "_app_scan_cache_v3";
const SCAN_CACHE_TTL_MS = 120 * 1000;
const MANAGE_ID = "__manage__";
const GROUP_ALL = "__all__";
const GROUP_UNGROUPED = "__ungrouped__";
const ICON_PRESETS = ["rocket", "app-window", "folder", "globe", "code", "terminal", "file-text", "star", "zap"];
const JUNK_APP_RE = /(uninstall|卸载|readme|help|帮助|website|官网|manual|使用手册|license|changelog|更新日志|repair|修复|diagnostics|诊断)/i;

const ROW_HOVER_BG = { light: "#0000000D", dark: "#FFFFFF14" };
const ROW_SELECTED_BG = { light: "#007AFF1C", dark: "#0A84FF33" };

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function currentPlatform() {
  return String((mioclip.context && mioclip.context.platform) || mioclip.platform || "").toLowerCase();
}

function isMac() {
  return currentPlatform() === "macos";
}

function isWindows() {
  return currentPlatform() === "windows";
}

function defaultShowTitleForKind(kind) {
  return kind === "folder";
}

function defaultIconForKind(kind) {
  if (kind === "folder") return "folder";
  if (kind === "url") return "globe";
  return "auto";
}

function resolveItemIcon(item) {
  if (!item) return "app-window";
  const raw = typeof item.icon === "string" ? item.icon.trim() : "";
  if (item.kind === "app" && item.target && (!raw || raw === "auto" || raw === "app-window")) {
    return "appicon:" + item.target;
  }
  return raw || defaultIconForKind(item.kind);
}

function kindLabel(kind) {
  if (kind === "folder") return tr("文件夹", "Folder");
  if (kind === "url") return tr("网址", "URL");
  return tr("应用", "App");
}

function cleanBaseName(rawPath) {
  const s = String(rawPath || "").replace(/[\\/]+$/, "");
  if (!s) return "";
  const parts = s.split(/[\\/]/);
  let name = parts[parts.length - 1] || s;
  name = name.replace(/\.(exe|lnk|bat|cmd|app|desktop)$/i, "");
  return name.trim() || s;
}

function parentDirName(rawPath) {
  const s = String(rawPath || "").replace(/[\\/]+$/, "");
  const parts = s.split(/[\\/]/);
  if (parts.length < 2) return "";
  return parts[parts.length - 2] || "";
}

function shortenPath(rawPath) {
  const s = String(rawPath || "").trim();
  if (!s) return "";
  const norm = s.replace(/[\\/]+$/, "");
  const parts = norm.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 3) return s;
  const sep = s.includes("\\") ? "\\" : "/";
  return parts[0] + sep + "…" + sep + parts.slice(-2).join(sep);
}

function normalizeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s)) return s;
  return "https://" + s;
}

function nextId(prefix, list) {
  let max = 0;
  for (let i = 0; i < list.length; i++) {
    const m = String((list[i] && list[i].id) || "").match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]) || 0);
  }
  return prefix + "-" + (max + 1);
}

function loadData() {
  const raw = mioclip.storage.get(STORAGE_KEY);
  const groups = raw && Array.isArray(raw.groups) ? raw.groups.filter((g) => g && g.id && g.name) : [];
  const items = raw && Array.isArray(raw.items) ? raw.items.filter((it) => it && it.id && it.target) : [];
  return {
    groups: groups.map((g) => ({
      id: String(g.id),
      name: String(g.name),
      icon: typeof g.icon === "string" && g.icon.trim() ? g.icon.trim() : "folder"
    })),
    items: items.map((it) => {
      const kind = it.kind === "folder" || it.kind === "url" ? it.kind : "app";
      return {
        id: String(it.id),
        kind,
        title: String(it.title || cleanBaseName(it.target) || it.target),
        target: String(it.target),
        icon: typeof it.icon === "string" && it.icon.trim() ? it.icon.trim() : defaultIconForKind(kind),
        showTitle: typeof it.showTitle === "boolean" ? it.showTitle : defaultShowTitleForKind(kind),
        groupId: typeof it.groupId === "string" && it.groupId ? it.groupId : ""
      };
    })
  };
}

function saveData(data) {
  mioclip.storage.set(STORAGE_KEY, {
    groups: data.groups,
    items: data.items
  });
}

function launchItem(item) {
  if (!item || !item.target) return false;
  if (item.kind === "url") {
    return !!mioclip.openUrl(normalizeUrl(item.target));
  }
  const rawTarget = String(item.target);
  if (isMac() && (item.kind === "app" || /\.app\/?$/i.test(rawTarget))) {
    const clean = rawTarget.replace(/\/+$/, "");
    const openApp = mioclip.run("/usr/bin/open", ["-a", clean]);
    if (openApp && openApp.code === 0) return true;
    const openRaw = mioclip.run("/usr/bin/open", [clean]);
    if (openRaw && openRaw.code === 0) return true;
    return !!mioclip.openPath(clean);
  }
  if (!isWindows() && !isMac() && /\.desktop$/i.test(rawTarget)) {
    const gioRes = mioclip.run("gio", ["launch", rawTarget]);
    if (gioRes && gioRes.code === 0) return true;
    const base = rawTarget.split(/[\\/]/).pop().replace(/\.desktop$/i, "");
    if (base) {
      const gtkRes = mioclip.run("gtk-launch", [base]);
      if (gtkRes && gtkRes.code === 0) return true;
    }
  }
  return !!mioclip.openPath(rawTarget);
}

function scanInstalledApps(forceRefresh) {
  if (!forceRefresh) {
    const cached = mioclip.storage.get(SCAN_CACHE_KEY);
    if (
      cached &&
      typeof cached.ts === "number" &&
      Array.isArray(cached.apps) &&
      Date.now() - cached.ts < SCAN_CACHE_TTL_MS
    ) {
      return cached.apps;
    }
  }

  let res = null;
  let extRe = null;
  if (isWindows()) {
    extRe = /\.lnk$/i;
    res = mioclip.run("cmd.exe", ["/d", "/q"], {
      stdin:
        "@echo off\r\n" +
        "chcp 65001 >nul\r\n" +
        'dir /s /b "%ProgramData%\\Microsoft\\Windows\\Start Menu\\Programs\\*.lnk" 2>nul\r\n' +
        'dir /s /b "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\*.lnk" 2>nul\r\n' +
        "exit\r\n"
    });
  } else if (isMac()) {
    extRe = /\.app$/i;
    res = mioclip.run("/bin/sh", [
      "-c",
      'for d in /Applications "$HOME/Applications" /System/Applications; do [ -d "$d" ] && find "$d" -maxdepth 2 -name "*.app" -prune -print 2>/dev/null; done'
    ]);
  } else {
    extRe = /\.desktop$/i;
    res = mioclip.run("/bin/sh", [
      "-c",
      'for d in /usr/share/applications "$HOME/.local/share/applications"; do [ -d "$d" ] && find "$d" -maxdepth 2 -name "*.desktop" -print 2>/dev/null; done'
    ]);
  }

  const stdout = res && typeof res.stdout === "string" ? res.stdout : "";
  const lines = stdout.split(/\r?\n/);
  const seen = {};
  const apps = [];
  for (let i = 0; i < lines.length; i++) {
    let line = String(lines[i] || "").trim();
    if (!line || !extRe.test(line)) continue;
    if (isWindows()) {
      const m = line.match(/([A-Za-z]:\\[^\r\n">]+\.lnk)$/i);
      if (!m) continue;
      line = m[1];
    }
    const title = cleanBaseName(line);
    if (!title || JUNK_APP_RE.test(title)) continue;
    const key = title.toLowerCase();
    if (seen[key]) continue;
    seen[key] = true;
    const folder = parentDirName(line);
    apps.push({
      title,
      target: line,
      folder: folder && folder.toLowerCase() !== "programs" ? folder : ""
    });
  }

  apps.sort((a, b) => a.title.localeCompare(b.title));
  if (apps.length > 0) {
    mioclip.storage.set(SCAN_CACHE_KEY, {
      ts: Date.now(),
      apps
    });
  }
  return apps;
}

function resolveActiveGroupId(data, activeGroup) {
  if (activeGroup === GROUP_ALL || activeGroup === GROUP_UNGROUPED) return activeGroup;
  for (let i = 0; i < data.groups.length; i++) {
    if (data.groups[i].id === activeGroup) return activeGroup;
  }
  return GROUP_ALL;
}

function targetGroupForNewItem(data, activeGroup) {
  const resolved = resolveActiveGroupId(data, activeGroup);
  if (resolved === GROUP_ALL || resolved === GROUP_UNGROUPED) return "";
  return resolved;
}

function groupNameOf(data, groupId) {
  if (!groupId) return "";
  for (let i = 0; i < data.groups.length; i++) {
    if (data.groups[i].id === groupId) return data.groups[i].name;
  }
  return "";
}

function buildSubmenuItems(data) {
  if (!data.items.length) return [];
  const out = [];
  const groupSet = {};
  for (let i = 0; i < data.groups.length; i++) {
    groupSet[data.groups[i].id] = true;
  }

  for (let i = 0; i < data.items.length; i++) {
    const it = data.items[i];
    if (!it.groupId || !groupSet[it.groupId]) {
      out.push({
        id: it.id,
        title: it.title,
        icon: resolveItemIcon(it),
        showTitle: !!it.showTitle
      });
    }
  }

  for (let g = 0; g < data.groups.length; g++) {
    const grp = data.groups[g];
    const children = [];
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      if (it.groupId === grp.id) {
        children.push({
          id: it.id,
          title: it.title,
          icon: resolveItemIcon(it),
          showTitle: !!it.showTitle
        });
      }
    }
    if (children.length > 0) {
      out.push({
        title: grp.name,
        icon: "text",
        showTitle: false,
        children
      });
    }
  }

  if (out.length > 0) {
    out.push({ separator: true });
    out.push({
      id: MANAGE_ID,
      title: tr("管理快捷启动…", "Manage Launcher…"),
      icon: "settings-2",
      showTitle: false
    });
  }
  return out;
}

function filterItems(data, query, activeGroup) {
  const resolved = resolveActiveGroupId(data, activeGroup);
  const groupSet = {};
  for (let i = 0; i < data.groups.length; i++) {
    groupSet[data.groups[i].id] = true;
  }
  const q = String(query || "").trim().toLowerCase();
  return data.items.filter((it) => {
    if (resolved === GROUP_UNGROUPED) {
      if (it.groupId && groupSet[it.groupId]) return false;
    } else if (resolved !== GROUP_ALL) {
      if (it.groupId !== resolved) return false;
    }
    if (!q) return true;
    return it.title.toLowerCase().includes(q) || it.target.toLowerCase().includes(q);
  });
}

function buildLauncherRowStyle(isSelected) {
  const style = {
    padding: [7, 10],
    radius: 8,
    minHeight: 48,
    hoverBg: ROW_HOVER_BG
  };
  if (isSelected) {
    style.bg = ROW_SELECTED_BG;
  }
  return style;
}

function buildConciseSubtitle(item, grpName) {
  const parts = [];
  if (grpName) parts.push(grpName);
  if (item.kind === "url") {
    parts.push(String(item.target || "").replace(/^https?:\/\//i, "").replace(/\/$/, ""));
  } else if (item.kind === "folder") {
    parts.push(shortenPath(item.target));
  } else {
    parts.push(kindLabel(item.kind));
    if (!/\.lnk$/i.test(String(item.target || ""))) {
      const folder = parentDirName(item.target);
      if (folder && folder.toLowerCase() !== "programs") {
        parts.push(folder);
      }
    }
  }
  return parts.filter(Boolean).join(" · ");
}

function buildAddMenuItems() {
  return [
    {
      id: "pick-app",
      label: tr("从已安装应用添加", "Add from Installed Apps"),
      icon: "app-window",
      on: { press: { action: "openPickApp" } }
    },
    {
      id: "browse-app",
      label: tr("选择本地应用 / 文件…", "Browse App / File…"),
      icon: "file-plus",
      on: { press: { action: "browseAppFile" } }
    },
    {
      id: "add-folder",
      label: tr("添加文件夹…", "Add Folder…"),
      icon: "folder",
      on: { press: { action: "pickFolder" } }
    },
    {
      id: "add-url",
      label: tr("添加网址…", "Add Website…"),
      icon: "globe",
      on: { press: { action: "openAddUrl" } }
    },
    { divider: true },
    {
      id: "add-group",
      label: tr("新建分组…", "New Group…"),
      icon: "folder-plus",
      on: { press: { action: "openAddGroup" } }
    }
  ];
}

function buildGroupTabChildren(data, activeGroup) {
  if (!data.groups.length) return [];
  const resolved = resolveActiveGroupId(data, activeGroup);
  const groupSet = {};
  const groupCounts = {};
  for (let i = 0; i < data.groups.length; i++) {
    const gid = data.groups[i].id;
    groupSet[gid] = true;
    groupCounts[gid] = 0;
  }
  let ungroupedCount = 0;
  for (let i = 0; i < data.items.length; i++) {
    const gid = data.items[i].groupId;
    if (gid && groupSet[gid]) {
      groupCounts[gid] += 1;
    } else {
      ungroupedCount += 1;
    }
  }
  const children = [
    {
      type: "button",
      id: "ql-tab-all",
      label: `${tr("全部", "All")} (${data.items.length})`,
      variant: resolved === GROUP_ALL ? "primary" : "ghost",
      on: { press: { action: "selectGroup", payload: { id: GROUP_ALL } } }
    },
    {
      type: "button",
      id: "ql-tab-ungrouped",
      label: `${tr("未分组", "Ungrouped")} (${ungroupedCount})`,
      variant: resolved === GROUP_UNGROUPED ? "primary" : "ghost",
      on: { press: { action: "selectGroup", payload: { id: GROUP_UNGROUPED } } }
    }
  ];

  let activeGrpObj = null;
  for (let i = 0; i < data.groups.length; i++) {
    const g = data.groups[i];
    if (resolved === g.id) activeGrpObj = g;
    children.push({
      type: "button",
      id: `ql-tab-${g.id}`,
      icon: g.icon || "folder",
      label: `${g.name} (${groupCounts[g.id] || 0})`,
      variant: resolved === g.id ? "primary" : "ghost",
      on: { press: { action: "selectGroup", payload: { id: g.id } } }
    });
  }

  if (activeGrpObj) {
    children.push({
      type: "button",
      id: "ql-del-active-group",
      icon: "trash",
      variant: "ghost",
      tooltip: tr("删除当前分组（项目回到未分组）", "Delete current group (items move to top level)"),
      on: {
        press: {
          action: "deleteGroup",
          payload: { id: activeGrpObj.id },
          confirm: {
            title: tr("删除分组", "Delete Group"),
            message: tr(
              `删除分组「${activeGrpObj.name}」后，其中的启动项将移回未分组。`,
              `Items in "${activeGrpObj.name}" will move back to the top level.`
            ),
            confirmLabel: tr("删除", "Delete"),
            cancelLabel: tr("取消", "Cancel"),
            destructive: true
          }
        }
      }
    });
  }

  return children;
}

function buildEmptyChildren(data, activeGroup) {
  if (data.items.length === 0) {
    return [
      {
        type: "text",
        text: tr("还没有快捷启动项", "No quick launch items yet"),
        weight: "medium",
        style: { fontSize: 14, align: "center" }
      },
      {
        type: "text",
        tone: "muted",
        size: "sm",
        style: { align: "center" },
        text: tr(
          "添加常用应用、文件夹或网址，可在工具条悬停一键秒开",
          "Add apps, folders, or websites for one-click access from the Tools Bar"
        )
      },
      {
        type: "row",
        gap: "xs",
        align: "center",
        wrap: true,
        style: { padding: [8, 0, 0, 0] },
        children: [
          {
            type: "button",
            id: "ql-empty-scan",
            icon: "app-window",
            label: tr("从已安装应用添加", "Scan Installed Apps"),
            variant: "primary",
            on: { press: { action: "openPickApp" } }
          },
          {
            type: "button",
            id: "ql-empty-folder",
            icon: "folder",
            label: tr("添加文件夹", "Add Folder"),
            variant: "secondary",
            on: { press: { action: "pickFolder" } }
          },
          {
            type: "button",
            id: "ql-empty-url",
            icon: "globe",
            label: tr("添加网址", "Add URL"),
            variant: "secondary",
            on: { press: { action: "openAddUrl" } }
          }
        ]
      }
    ];
  }
  const resolved = resolveActiveGroupId(data, activeGroup);
  return [
    {
      type: "text",
      tone: "muted",
      size: "sm",
      style: { align: "center" },
      text:
        resolved !== GROUP_ALL
          ? tr(
              "当前分组暂无启动项，点击右上角「+ 添加」或从条目 ··· 移入",
              "No items in this group yet. Use + Add or move an item via ···"
            )
          : tr("没有匹配的启动项", "No matching items")
    }
  ];
}

function buildItemMenuItems(data, item) {
  const menuItems = [
    {
      id: "edit",
      label: tr("编辑", "Edit"),
      icon: "edit",
      on: { press: { action: "openEdit", payload: { id: item.id } } }
    }
  ];

  if (data.groups.length > 0) {
    menuItems.push({ divider: true });
    if (item.groupId) {
      menuItems.push({
        id: "grp-none",
        label: tr("移出分组", "Move to Top Level"),
        icon: "corner-up-left",
        on: { press: { action: "setItemGroup", payload: { id: item.id, groupId: "" } } }
      });
    }
    const maxGroups = Math.min(data.groups.length, 10);
    for (let g = 0; g < maxGroups; g++) {
      const grp = data.groups[g];
      if (grp.id === item.groupId) continue;
      menuItems.push({
        id: `grp-${grp.id}`,
        label: tr(`移至「${grp.name}」`, `Move to "${grp.name}"`),
        icon: grp.icon || "folder",
        on: { press: { action: "setItemGroup", payload: { id: item.id, groupId: grp.id } } }
      });
    }
  }

  menuItems.push({ divider: true });
  menuItems.push({
    id: "del",
    label: tr("删除", "Delete"),
    icon: "trash",
    tone: "danger",
    on: { press: { action: "deleteItem", payload: { id: item.id } } }
  });
  return menuItems;
}

function buildItemRows(data, visible, selectedIdx, isSettings) {
  return visible.map((it, idx) => {
    const grpName = groupNameOf(data, it.groupId);
    const subtitle = buildConciseSubtitle(it, grpName);
    return {
      type: "row",
      id: `ql-row-${it.id}`,
      gap: "xs",
      align: "center",
      style: buildLauncherRowStyle(!isSettings && idx === selectedIdx),
      children: [
        {
          type: "row",
          id: `ql-launch-${it.id}`,
          gap: "sm",
          align: "center",
          style: { flex: 1 },
          on: { press: { action: "launch", payload: { id: it.id } } },
          children: [
            {
              type: "icon",
              name: resolveItemIcon(it),
              size: 18
            },
            {
              type: "col",
              gap: "none",
              style: { flex: 1 },
              children: [
                {
                  type: "text",
                  text: it.title,
                  weight: "medium",
                  style: { fontSize: 13, wrap: false }
                },
                {
                  type: "text",
                  tone: "muted",
                  text: subtitle,
                  style: { fontSize: 11.5, wrap: false }
                }
              ]
            }
          ]
        },
        {
          type: "menu",
          id: `ql-more-${it.id}`,
          icon: "moreHorizontal",
          variant: "ghost",
          placement: "auto",
          align: "end",
          width: 188,
          tooltip: tr("更多操作", "More actions"),
          items: buildItemMenuItems(data, it)
        }
      ]
    };
  });
}

function buildWindowOpts(isSettings) {
  if (isSettings) return undefined;
  return {
    movable: true,
    closeOnBlur: true,
    alwaysOnTop: false,
    resizable: true,
    minWidth: 440,
    minHeight: 380,
    showCopy: false,
    showPin: true,
    showSettings: false,
    rememberPosition: "quick-launcher"
  };
}

function buildMainDoc(data, state, isSettings) {
  const query = state && typeof state.query === "string" ? state.query : "";
  const activeGroup = resolveActiveGroupId(data, state && state.activeGroup ? state.activeGroup : GROUP_ALL);
  const visible = filterItems(data, query, activeGroup);
  const selectedIdx =
    visible.length === 0 ? 0 : Math.min(Math.max(0, Number(state && state.selectedIdx) || 0), visible.length - 1);
  const visibleIds = visible.map((it) => it.id);
  const listSizeProps = isSettings ? { height: 300 } : { style: { flex: 1 } };

  const doc = {
    title: tr("快捷启动", "Quick Launcher"),
    icon: "rocket",
    help: isEn()
      ? "Click or ↵: Launch item\n↑↓: Select item · Esc: Close\nDrag the left handle to reorder\nClick ··· on each row to edit, move to group, or delete\nHover the Tools Bar button for quick submenu access"
      : "点击条目 / ↵：直接启动\n↑↓：选择条目 · Esc：关闭\n拖拽左侧手柄可调整顺序\n点击每行右侧 ··· 可编辑、移至分组或删除\n在工具条悬停「快捷启动」即可展开子菜单直达",
    width: 540,
    maxHeight: 580,
    window: buildWindowOpts(isSettings),
    state: {
      view: "main",
      query,
      activeGroup,
      selectedIdx,
      visibleIds,
      isSettings: !!isSettings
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
              type: "input",
              id: "ql-search",
              value: query,
              autoFocus: !isSettings,
              style: { flex: 1 },
              placeholder: tr("搜索启动项，回车直接打开…", "Search items, press Enter to launch…"),
              on: {
                change: { action: "search", debounceMs: 40 },
                submit: { action: "launchSelected" }
              }
            },
            {
              type: "menu",
              id: "ql-add-menu",
              icon: "plus",
              label: tr("添加", "Add"),
              variant: "primary",
              placement: "bottom",
              align: "end",
              width: 200,
              items: buildAddMenuItems()
            }
          ]
        },
        {
          type: "row",
          id: "ql-groups",
          gap: "xs",
          align: "center",
          wrap: true,
          hidden: data.groups.length === 0,
          children: buildGroupTabChildren(data, activeGroup)
        }
      ]
    },
    blocks: [
      {
        type: "col",
        id: "ql-empty-wrap",
        align: "center",
        gap: "sm",
        style: { padding: [32, 16] },
        hidden: visible.length > 0,
        children: buildEmptyChildren(data, activeGroup)
      },
      Object.assign(
        {
          type: "scroll",
          id: "ql-list",
          hidden: visible.length === 0,
          reorderable: true,
          gap: "xs",
          on: { reorder: { action: "reorderItems" } },
          children: buildItemRows(data, visible, selectedIdx, isSettings)
        },
        listSizeProps
      )
    ],
    footer: {
      type: "text",
      tone: "muted",
      size: "xs",
      text: isSettings
        ? tr("拖拽左侧手柄可排序 · 配置仅保存在本机", "Drag handle to reorder · Stored locally")
        : tr(
            "↵ 启动 · ↑↓ 选择 · 拖拽排序 · 工具条悬停可直达",
            "↵ Launch · ↑↓ Select · Drag to reorder · Hover Tools Bar for submenu"
          )
    }
  };

  if (!isSettings) {
    doc.shortcuts = {
      down: { action: "moveDown" },
      up: { action: "moveUp" },
      enter: { action: "launchSelected" }
    };
  }
  return doc;
}

function patchMainDoc(data, state, scrollTop) {
  const query = state.query || "";
  const activeGroup = resolveActiveGroupId(data, state.activeGroup || GROUP_ALL);
  const isSettings = !!state.isSettings;
  const visible = filterItems(data, query, activeGroup);
  const selectedIdx =
    visible.length === 0 ? 0 : Math.min(Math.max(0, Number(state.selectedIdx) || 0), visible.length - 1);
  const nextState = {
    view: "main",
    query,
    activeGroup,
    selectedIdx,
    visibleIds: visible.map((it) => it.id),
    isSettings
  };

  const ops = [
    { op: "patchNode", id: "ql-groups", patch: { hidden: data.groups.length === 0 } },
    { op: "replaceChildren", id: "ql-groups", children: buildGroupTabChildren(data, activeGroup) },
    { op: "patchNode", id: "ql-empty-wrap", patch: { hidden: visible.length > 0 } },
    { op: "replaceChildren", id: "ql-empty-wrap", children: buildEmptyChildren(data, activeGroup) },
    { op: "patchNode", id: "ql-list", patch: { hidden: visible.length === 0 } },
    {
      op: "replaceChildren",
      id: "ql-list",
      children: buildItemRows(data, visible, selectedIdx, isSettings)
    },
    { op: "setState", value: nextState, merge: false }
  ];
  if (scrollTop && visible.length > 0 && selectedIdx === 0) {
    ops.push({ op: "scrollTo", id: "ql-list", to: "top" });
  }
  mioclip.patchUI(ops, { mode: "atomic" });
}

function buildAddedTargetSet(data) {
  const set = {};
  for (let i = 0; i < data.items.length; i++) {
    set[String(data.items[i].target || "").toLowerCase()] = true;
  }
  return set;
}

function countAddedMatches(data, apps) {
  const added = buildAddedTargetSet(data);
  let count = 0;
  for (let i = 0; i < apps.length; i++) {
    if (added[String(apps[i].target || "").toLowerCase()]) count += 1;
  }
  return count;
}

function scanStatusText(data, activeGroup, apps) {
  const list = apps || [];
  const addedCount = countAddedMatches(data, list);
  const targetGrp = targetGroupForNewItem(data, activeGroup);
  const targetGrpName = groupNameOf(data, targetGrp);
  const base = tr(
    `已扫描 ${list.length} 个应用 · 已添加 ${addedCount} 项`,
    `${list.length} apps found · ${addedCount} added`
  );
  return targetGrpName
    ? base + tr(` · 将归入「${targetGrpName}」`, ` · Adding to "${targetGrpName}"`)
    : base;
}

function buildScannedAppRows(data, scannedApps, scanQuery) {
  const q = String(scanQuery || "").trim().toLowerCase();
  const added = buildAddedTargetSet(data);
  const matched = [];
  for (let i = 0; i < scannedApps.length; i++) {
    const app = scannedApps[i];
    if (q && !app.title.toLowerCase().includes(q) && !app.target.toLowerCase().includes(q)) {
      continue;
    }
    matched.push(app);
  }
  return matched.map((app, i) => {
    const isAdded = !!added[String(app.target || "").toLowerCase()];
    return {
      type: "row",
      id: `ql-scan-row-${i}`,
      gap: "xs",
      align: "center",
      children: [
        {
          type: "listItem",
          id: `ql-scan-item-${i}`,
          icon: `appicon:${app.target}`,
          title: app.title,
          subtitle: app.folder || shortenPath(app.target),
          style: isAdded ? { flex: 1, opacity: 0.6 } : { flex: 1 },
          on: isAdded
            ? undefined
            : { press: { action: "addScannedApp", payload: { title: app.title, target: app.target, rowIdx: i } } }
        },
        {
          type: "button",
          id: `ql-scan-btn-${i}`,
          label: isAdded ? tr("已添加", "Added") : tr("添加", "Add"),
          variant: isAdded ? "ghost" : "primary",
          disabled: isAdded,
          on: isAdded
            ? undefined
            : { press: { action: "addScannedApp", payload: { title: app.title, target: app.target, rowIdx: i } } }
        }
      ]
    };
  });
}

function buildPickAppDoc(data, state, scannedApps, isSettings) {
  const activeGroup = resolveActiveGroupId(data, state.activeGroup || GROUP_ALL);
  const scanQuery = state.scanQuery || "";
  const apps = scannedApps || [];
  const scanRows = buildScannedAppRows(data, apps, scanQuery);
  const listSizeProps = isSettings ? { height: 300 } : { style: { flex: 1 } };

  return {
    title: tr("添加已安装应用", "Add Installed Apps"),
    icon: "app-window",
    width: 540,
    maxHeight: 580,
    window: buildWindowOpts(isSettings),
    state: {
      view: "pickApp",
      scanQuery,
      activeGroup,
      isSettings: !!isSettings
    },
    header: {
      type: "col",
      gap: "xs",
      children: [
        {
          type: "row",
          gap: "xs",
          align: "center",
          children: [
            {
              type: "button",
              id: "ql-pick-back",
              icon: "chevron-left",
              label: tr("返回", "Back"),
              variant: "secondary",
              on: { press: { action: "backToMain" } }
            },
            {
              type: "input",
              id: "scanSearch",
              value: scanQuery,
              autoFocus: true,
              style: { flex: 1 },
              placeholder: tr("搜索已安装应用…", "Search installed apps…"),
              on: { change: { action: "searchScan", debounceMs: 40 } }
            },
            {
              type: "button",
              id: "ql-browse-file",
              icon: "folder-open",
              label: tr("浏览…", "Browse…"),
              variant: "ghost",
              on: { press: { action: "browseAppFile" } }
            },
            {
              type: "button",
              id: "ql-rescan-apps",
              icon: "refresh-cw",
              variant: "ghost",
              tooltip: tr("重新扫描", "Rescan"),
              on: { press: { action: "rescanApps" } }
            }
          ]
        },
        {
          type: "text",
          id: "ql-scan-status",
          size: "xs",
          tone: "muted",
          text: scanStatusText(data, activeGroup, apps)
        }
      ]
    },
    blocks: [
      {
        type: "text",
        id: "ql-scan-empty",
        hidden: scanRows.length > 0,
        tone: "muted",
        style: { align: "center", padding: [28, 12] },
        text: tr(
          "未找到匹配应用，可点击右上角「浏览…」手动选择",
          "No matching apps. Click Browse… above to select manually."
        )
      },
      Object.assign(
        {
          type: "scroll",
          id: "ql-scan-list",
          hidden: scanRows.length === 0,
          virtualized: true,
          estimatedItemHeight: 50,
          gap: "xs",
          children: scanRows
        },
        listSizeProps
      )
    ],
    footer: {
      type: "text",
      tone: "muted",
      size: "xs",
      text: tr(
        "点击任意应用右侧「添加」即可加入，完成后点左上角「返回」",
        "Click Add next to any app, then press Back when done"
      )
    }
  };
}

function patchScanListOnly(data, state, scannedApps) {
  const activeGroup = resolveActiveGroupId(data, state.activeGroup || GROUP_ALL);
  const scanQuery = state.scanQuery || "";
  const apps = scannedApps || [];
  const scanRows = buildScannedAppRows(data, apps, scanQuery);
  mioclip.patchUI(
    [
      { op: "patchNode", id: "ql-scan-status", patch: { text: scanStatusText(data, activeGroup, apps) } },
      { op: "patchNode", id: "ql-scan-empty", patch: { hidden: scanRows.length > 0 } },
      { op: "patchNode", id: "ql-scan-list", patch: { hidden: scanRows.length === 0 } },
      { op: "replaceChildren", id: "ql-scan-list", children: scanRows },
      {
        op: "setState",
        value: { view: "pickApp", scanQuery, activeGroup, isSettings: !!state.isSettings },
        merge: false
      }
    ],
    { mode: "atomic" }
  );
}

function buildGroupSelectorRow(data, selectedGroupId) {
  const buttons = [
    {
      type: "button",
      id: "ql-form-grp-none",
      label: tr("未分组", "Top Level"),
      variant: !selectedGroupId ? "primary" : "ghost",
      on: { press: { action: "pickFormGroup", payload: { groupId: "" } } }
    }
  ];
  for (let i = 0; i < data.groups.length; i++) {
    const grp = data.groups[i];
    buttons.push({
      type: "button",
      id: `ql-form-grp-${grp.id}`,
      icon: grp.icon || "folder",
      label: grp.name,
      variant: selectedGroupId === grp.id ? "primary" : "ghost",
      on: { press: { action: "pickFormGroup", payload: { groupId: grp.id } } }
    });
  }
  return {
    type: "row",
    gap: "xs",
    align: "center",
    wrap: true,
    children: [{ type: "text", size: "xs", tone: "muted", text: tr("所属分组", "Group") }].concat(buttons)
  };
}

function buildAddUrlSubDoc(data, activeGroup, isSettings) {
  const formGroupId = targetGroupForNewItem(data, activeGroup);
  const blocks = [
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("网址", "URL") },
        {
          type: "input",
          id: "urlTarget",
          value: "",
          autoFocus: true,
          placeholder: "https://example.com",
          on: { submit: { action: "saveUrl" } }
        }
      ]
    },
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("显示名称（可选）", "Title (optional)") },
        {
          type: "input",
          id: "urlTitle",
          value: "",
          placeholder: tr("留空则自动使用域名", "Leave blank to use domain"),
          on: { submit: { action: "saveUrl" } }
        }
      ]
    }
  ];
  if (data.groups.length > 0) {
    blocks.push(buildGroupSelectorRow(data, formGroupId));
  }
  return {
    title: tr("添加网址", "Add Website"),
    icon: "globe",
    width: 480,
    maxHeight: 420,
    state: {
      view: "addUrl",
      activeGroup: resolveActiveGroupId(data, activeGroup),
      formGroupId,
      isSettings: !!isSettings
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        { type: "spacer" },
        {
          type: "button",
          id: "urlCancel",
          label: tr("取消", "Cancel"),
          variant: "ghost",
          on: { press: { pop: true } }
        },
        {
          type: "button",
          id: "urlSave",
          label: tr("添加", "Add"),
          variant: "primary",
          on: { press: { action: "saveUrl" } }
        }
      ]
    }
  };
}

function buildAddGroupSubDoc(activeGroup, isSettings) {
  return {
    title: tr("新建分组", "New Group"),
    icon: "folder-plus",
    width: 440,
    maxHeight: 320,
    state: {
      view: "addGroup",
      activeGroup: activeGroup || GROUP_ALL,
      isSettings: !!isSettings
    },
    blocks: [
      {
        type: "col",
        gap: "xs",
        children: [
          { type: "text", size: "xs", tone: "muted", text: tr("分组名称", "Group Name") },
          {
            type: "input",
            id: "groupName",
            value: "",
            autoFocus: true,
            placeholder: tr("如：开发 / 办公 / 工具", "e.g. Dev / Work / Tools"),
            on: { submit: { action: "saveGroup" } }
          }
        ]
      },
      {
        type: "text",
        size: "xs",
        tone: "muted",
        text: tr(
          "分组会在工具条「快捷启动」悬停菜单里显示为独立子菜单；可在任意启动项右侧 ··· 菜单里移入或移出。",
          "Groups appear as submenus under Quick Launcher in the Tools Bar. Move items via each row's ··· menu."
        )
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        { type: "spacer" },
        {
          type: "button",
          id: "groupCancel",
          label: tr("取消", "Cancel"),
          variant: "ghost",
          on: { press: { pop: true } }
        },
        {
          type: "button",
          id: "groupSave",
          label: tr("创建", "Create"),
          variant: "primary",
          on: { press: { action: "saveGroup" } }
        }
      ]
    }
  };
}

function buildEditSubDoc(data, item, activeGroup, isSettings) {
  let formIcon = item.icon || defaultIconForKind(item.kind);
  if (item.kind === "app" && (!formIcon || formIcon === "app-window")) {
    formIcon = "auto";
  }
  const formGroupId = item.groupId || "";
  const iconBtns = [];
  if (item.kind === "app") {
    iconBtns.push({
      type: "button",
      id: "ql-form-ic-auto",
      icon: `appicon:${item.target}`,
      variant: formIcon === "auto" ? "primary" : "ghost",
      tooltip: tr("自动识别应用图标", "Auto App Icon"),
      on: { press: { action: "pickFormIcon", payload: { icon: "auto" } } }
    });
  }
  for (let i = 0; i < ICON_PRESETS.length; i++) {
    const ic = ICON_PRESETS[i];
    if (item.kind === "app" && ic === "app-window") continue;
    iconBtns.push({
      type: "button",
      id: `ql-form-ic-${ic}`,
      icon: ic,
      variant: formIcon === ic ? "primary" : "ghost",
      tooltip: ic,
      on: { press: { action: "pickFormIcon", payload: { icon: ic } } }
    });
  }

  const blocks = [
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("显示名称", "Display Name") },
        {
          type: "input",
          id: "editTitle",
          value: item.title,
          autoFocus: true,
          placeholder: tr("输入名称", "Enter name"),
          on: { submit: { action: "saveEdit", payload: { id: item.id } } }
        }
      ]
    },
    {
      type: "col",
      gap: "xs",
      children: [
        { type: "text", size: "xs", tone: "muted", text: tr("目标路径或 URL", "Path or URL") },
        {
          type: "input",
          id: "editTarget",
          value: item.target,
          placeholder: tr("输入路径或网址", "Enter path or URL"),
          on: { submit: { action: "saveEdit", payload: { id: item.id } } }
        }
      ]
    },
    {
      type: "row",
      gap: "xs",
      align: "center",
      wrap: true,
      children: [{ type: "text", size: "xs", tone: "muted", text: tr("图标", "Icon") }].concat(iconBtns)
    },
    {
      type: "toggle",
      id: "editShowTitle",
      label: tr("工具条中同时显示名称", "Show name alongside icon in Tools Bar"),
      checked: !!item.showTitle
    }
  ];

  if (data.groups.length > 0) {
    blocks.push(buildGroupSelectorRow(data, formGroupId));
  }

  return {
    title: tr("编辑启动项", "Edit Item") + " · " + kindLabel(item.kind),
    icon: resolveItemIcon({ kind: item.kind, target: item.target, icon: formIcon }),
    width: 500,
    maxHeight: 460,
    state: {
      view: "edit",
      editId: item.id,
      formIcon,
      formGroupId,
      activeGroup: resolveActiveGroupId(data, activeGroup),
      isSettings: !!isSettings
    },
    blocks,
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        { type: "spacer" },
        {
          type: "button",
          id: "editCancel",
          label: tr("取消", "Cancel"),
          variant: "ghost",
          on: { press: { pop: true } }
        },
        {
          type: "button",
          id: "editSave",
          label: tr("保存", "Save"),
          variant: "primary",
          on: { press: { action: "saveEdit", payload: { id: item.id } } }
        }
      ]
    }
  };
}

function applyVisibleReorder(data, orderedIds) {
  if (!Array.isArray(orderedIds) || orderedIds.length < 2) return false;
  const byId = {};
  for (let i = 0; i < data.items.length; i++) {
    byId[data.items[i].id] = data.items[i];
  }
  const wantedSet = {};
  const orderedItems = [];
  for (let i = 0; i < orderedIds.length; i++) {
    const id = String(orderedIds[i] || "");
    if (!id || wantedSet[id] || !byId[id]) continue;
    wantedSet[id] = true;
    orderedItems.push(byId[id]);
  }
  if (orderedItems.length < 2) return false;

  const slotIndices = [];
  for (let i = 0; i < data.items.length; i++) {
    if (wantedSet[data.items[i].id]) {
      slotIndices.push(i);
    }
  }
  if (slotIndices.length !== orderedItems.length) return false;
  for (let i = 0; i < slotIndices.length; i++) {
    data.items[slotIndices[i]] = orderedItems[i];
  }
  return true;
}

function popBackToMain(data, activeGroup, isSettings, toastMsg) {
  const doc = buildMainDoc(data, { query: "", activeGroup, selectedIdx: 0 }, isSettings);
  const ops = [];
  if (toastMsg) {
    ops.push({ op: "toast", message: toastMsg });
  }
  ops.push({ op: "popAndReplace", doc });
  mioclip.patchUI(ops, { mode: "atomic" });
}

function launchAndMaybeClose(it, isSettings) {
  if (it && launchItem(it)) {
    if (!isSettings && typeof mioclip.closeUI === "function") {
      mioclip.closeUI();
    }
  } else {
    mioclip.toast(tr("打开失败，请检查路径是否存在", "Failed to open; check target path"), "error");
  }
}

const ACTIONS = {
  search({ data, state, ev, values }) {
    state.query =
      typeof ev.value === "string"
        ? ev.value
        : typeof values["ql-search"] === "string"
          ? values["ql-search"]
          : state.query;
    state.selectedIdx = 0;
    patchMainDoc(data, state, true);
  },

  selectGroup({ data, state, payload }) {
    state.activeGroup = resolveActiveGroupId(data, String(payload.id || GROUP_ALL));
    state.selectedIdx = 0;
    patchMainDoc(data, state, true);
  },

  moveDown({ data, state }) {
    ACTIONS._moveSelection({ data, state, delta: 1 });
  },

  moveUp({ data, state }) {
    ACTIONS._moveSelection({ data, state, delta: -1 });
  },

  _moveSelection({ data, state, delta }) {
    const visible = filterItems(data, state.query, state.activeGroup);
    if (visible.length === 0) return;
    const curIdx = Math.min(Math.max(0, state.selectedIdx), visible.length - 1);
    const nextIdx = Math.min(Math.max(curIdx + delta, 0), visible.length - 1);
    if (nextIdx === curIdx) return;
    const curItem = visible[curIdx];
    const nextItem = visible[nextIdx];
    mioclip.patchUI(
      [
        { op: "patchNode", id: `ql-row-${curItem.id}`, patch: { style: buildLauncherRowStyle(false) } },
        { op: "patchNode", id: `ql-row-${nextItem.id}`, patch: { style: buildLauncherRowStyle(true) } },
        { op: "scrollTo", id: `ql-row-${nextItem.id}`, to: "nearest" },
        { op: "setState", value: { selectedIdx: nextIdx }, merge: true }
      ],
      { mode: "atomic" }
    );
  },

  launchSelected({ data, state, isSettings }) {
    const visible = filterItems(data, state.query, state.activeGroup);
    if (visible.length === 0) return;
    const idx = Math.min(Math.max(0, state.selectedIdx), visible.length - 1);
    launchAndMaybeClose(visible[idx], isSettings);
  },

  launch({ data, payload, isSettings }) {
    const it = data.items.find((x) => x.id === payload.id);
    launchAndMaybeClose(it, isSettings);
  },

  reorderItems({ data, state, ev }) {
    const prevVisible = filterItems(data, state.query, state.activeGroup);
    const prevSelectedId =
      prevVisible.length > 0
        ? prevVisible[Math.min(Math.max(0, state.selectedIdx), prevVisible.length - 1)].id
        : "";
    const rawOrder = ev.value && Array.isArray(ev.value.order) ? ev.value.order : [];
    const orderedIds = rawOrder.map((nid) => String(nid || "").replace(/^ql-row-/, ""));
    if (!applyVisibleReorder(data, orderedIds)) return;
    saveData(data);
    const visible = filterItems(data, state.query, state.activeGroup);
    const nextIdx = prevSelectedId ? visible.findIndex((it) => it.id === prevSelectedId) : 0;
    state.selectedIdx = nextIdx >= 0 ? nextIdx : 0;
    state.visibleIds = visible.map((it) => it.id);
    patchMainDoc(data, state, false);
  },

  openPickApp({ data, state, isSettings }) {
    const apps = scanInstalledApps(false);
    mioclip.showUI(buildPickAppDoc(data, { activeGroup: state.activeGroup, scanQuery: "" }, apps, isSettings));
  },

  backToMain({ data, state, isSettings }) {
    mioclip.showUI(buildMainDoc(data, { query: "", activeGroup: state.activeGroup, selectedIdx: 0 }, isSettings));
  },

  rescanApps({ data, state }) {
    const apps = scanInstalledApps(true);
    patchScanListOnly(data, state, apps);
    mioclip.toast(tr(`已重新扫描 ${apps.length} 个应用`, `Found ${apps.length} apps`));
  },

  searchScan({ data, state, ev, values }) {
    state.scanQuery =
      typeof ev.value === "string"
        ? ev.value
        : typeof values.scanSearch === "string"
          ? values.scanSearch
          : state.scanQuery;
    const apps = scanInstalledApps(false);
    patchScanListOnly(data, state, apps);
  },

  addScannedApp({ data, state, payload }) {
    const target = String(payload.target || "").trim();
    if (!target) return;
    const targetLower = target.toLowerCase();
    if (data.items.some((x) => String(x.target || "").toLowerCase() === targetLower)) {
      return;
    }
    const title = String(payload.title || cleanBaseName(target) || target).trim();
    data.items.push({
      id: nextId("item", data.items),
      kind: "app",
      title,
      target,
      icon: "auto",
      showTitle: false,
      groupId: targetGroupForNewItem(data, state.activeGroup)
    });
    saveData(data);
    const apps = scanInstalledApps(false);
    const rowIdx = typeof payload.rowIdx === "number" ? payload.rowIdx : -1;
    if (rowIdx >= 0) {
      mioclip.patchUI(
        [
          {
            op: "patchNode",
            id: "ql-scan-status",
            patch: { text: scanStatusText(data, state.activeGroup, apps) }
          },
          {
            op: "patchNode",
            id: `ql-scan-item-${rowIdx}`,
            patch: { disabled: true, style: { flex: 1, opacity: 0.6 } }
          },
          {
            op: "patchNode",
            id: `ql-scan-btn-${rowIdx}`,
            patch: { label: tr("已添加", "Added"), variant: "ghost", disabled: true }
          },
          { op: "toast", message: tr(`已添加「${title}」`, `Added "${title}"`) }
        ],
        { mode: "atomic" }
      );
      return;
    }
    patchScanListOnly(data, state, apps);
    mioclip.toast(tr(`已添加「${title}」`, `Added "${title}"`));
  },

  async browseAppFile({ data, state, isSettings }) {
    const filters = isWindows()
      ? [{ name: tr("应用程序", "Applications"), extensions: ["exe", "lnk", "bat", "cmd"] }]
      : [];
    const picked = await mioclip.dialog.openFile({
      title: tr("选择应用或可执行文件", "Select Application"),
      filters
    });
    if (!picked) return;
    data.items.push({
      id: nextId("item", data.items),
      kind: "app",
      title: cleanBaseName(picked),
      target: picked,
      icon: "auto",
      showTitle: false,
      groupId: targetGroupForNewItem(data, state.activeGroup)
    });
    saveData(data);
    if (state.view === "pickApp") {
      mioclip.showUI(buildMainDoc(data, { query: "", activeGroup: state.activeGroup, selectedIdx: 0 }, isSettings));
    } else {
      patchMainDoc(data, state, false);
    }
    mioclip.toast(tr("已添加应用", "App added"));
  },

  async pickFolder({ data, state }) {
    const picked = await mioclip.dialog.openFolder({
      title: tr("选择常用文件夹", "Select Folder")
    });
    if (!picked) return;
    data.items.push({
      id: nextId("item", data.items),
      kind: "folder",
      title: cleanBaseName(picked),
      target: picked,
      icon: "folder",
      showTitle: true,
      groupId: targetGroupForNewItem(data, state.activeGroup)
    });
    saveData(data);
    patchMainDoc(data, state, false);
    mioclip.toast(tr("已添加文件夹", "Folder added"));
  },

  openAddUrl({ data, state, isSettings }) {
    mioclip.patchUI([{ op: "pushView", doc: buildAddUrlSubDoc(data, state.activeGroup, isSettings) }], {
      mode: "atomic"
    });
  },

  openAddGroup({ state, isSettings }) {
    mioclip.patchUI([{ op: "pushView", doc: buildAddGroupSubDoc(state.activeGroup, isSettings) }], {
      mode: "atomic"
    });
  },

  openEdit({ data, state, payload, isSettings }) {
    const it = data.items.find((x) => x.id === payload.id);
    if (!it) return;
    mioclip.patchUI([{ op: "pushView", doc: buildEditSubDoc(data, it, state.activeGroup, isSettings) }], {
      mode: "atomic"
    });
  },

  pickFormGroup({ data, payload }) {
    const nextGroupId = String(payload.groupId || "");
    const ops = [
      { op: "patchNode", id: "ql-form-grp-none", patch: { variant: !nextGroupId ? "primary" : "ghost" } }
    ];
    for (let i = 0; i < data.groups.length; i++) {
      const grp = data.groups[i];
      ops.push({
        op: "patchNode",
        id: `ql-form-grp-${grp.id}`,
        patch: { variant: nextGroupId === grp.id ? "primary" : "ghost" }
      });
    }
    ops.push({ op: "setState", value: { formGroupId: nextGroupId }, merge: true });
    mioclip.patchUI(ops, { mode: "atomic" });
  },

  pickFormIcon({ data, state, payload }) {
    const nextIcon = String(payload.icon || "");
    if (!nextIcon) return;
    const editItem = data.items.find((x) => x.id === state.editId);
    const isApp = !!(editItem && editItem.kind === "app");
    const ops = [];
    if (isApp) {
      ops.push({
        op: "patchNode",
        id: "ql-form-ic-auto",
        patch: { variant: nextIcon === "auto" ? "primary" : "ghost" }
      });
    }
    for (let i = 0; i < ICON_PRESETS.length; i++) {
      const ic = ICON_PRESETS[i];
      if (isApp && ic === "app-window") continue;
      ops.push({
        op: "patchNode",
        id: `ql-form-ic-${ic}`,
        patch: { variant: ic === nextIcon ? "primary" : "ghost" }
      });
    }
    ops.push({ op: "setState", value: { formIcon: nextIcon }, merge: true });
    mioclip.patchUI(ops, { mode: "atomic" });
  },

  saveUrl({ data, state, values, isSettings }) {
    const rawUrl = String(values.urlTarget || "").trim();
    if (!rawUrl) {
      mioclip.toast(tr("请输入网址", "Please enter a URL"), "error");
      return;
    }
    const url = normalizeUrl(rawUrl);
    const title = String(values.urlTitle || "").trim() || rawUrl.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    const grpId = state.formGroupId && data.groups.some((g) => g.id === state.formGroupId) ? state.formGroupId : "";
    data.items.push({
      id: nextId("item", data.items),
      kind: "url",
      title,
      target: url,
      icon: "globe",
      showTitle: false,
      groupId: grpId
    });
    saveData(data);
    popBackToMain(data, state.activeGroup, isSettings, tr("已添加网址", "URL added"));
  },

  saveGroup({ data, values, isSettings }) {
    const name = String(values.groupName || "").trim();
    if (!name) {
      mioclip.toast(tr("请输入分组名称", "Please enter a group name"), "error");
      return;
    }
    data.groups.push({ id: nextId("grp", data.groups), name, icon: "folder" });
    saveData(data);
    popBackToMain(data, GROUP_ALL, isSettings, tr(`已创建分组「${name}」`, `Group "${name}" created`));
  },

  saveEdit({ data, state, payload, values, isSettings }) {
    const id = String(payload.id || state.editId || "");
    const it = data.items.find((x) => x.id === id);
    if (!it) {
      popBackToMain(data, state.activeGroup, isSettings);
      return;
    }
    const nextTitle = String(values.editTitle || "").trim();
    const nextTarget = String(values.editTarget || "").trim();
    if (!nextTitle || !nextTarget) {
      mioclip.toast(tr("名称和目标路径/网址不能为空", "Name and path/URL cannot be empty"), "error");
      return;
    }
    it.title = nextTitle;
    it.target = it.kind === "url" ? normalizeUrl(nextTarget) : nextTarget;
    if (state.formIcon && (state.formIcon === "auto" || ICON_PRESETS.includes(state.formIcon))) {
      it.icon = state.formIcon;
    }
    if (typeof values.editShowTitle === "boolean") {
      it.showTitle = values.editShowTitle;
    }
    it.groupId = state.formGroupId && data.groups.some((g) => g.id === state.formGroupId) ? state.formGroupId : "";
    saveData(data);
    popBackToMain(data, state.activeGroup, isSettings, tr("已保存修改", "Changes saved"));
  },

  setItemGroup({ data, state, payload }) {
    const it = data.items.find((x) => x.id === payload.id);
    if (!it) return;
    const nextGid = String(payload.groupId || "");
    it.groupId = nextGid && data.groups.some((g) => g.id === nextGid) ? nextGid : "";
    saveData(data);
    patchMainDoc(data, state, false);
    const grpName = groupNameOf(data, it.groupId);
    mioclip.toast(
      grpName ? tr(`已移至「${grpName}」`, `Moved to "${grpName}"`) : tr("已移出分组", "Moved to top level")
    );
  },

  deleteGroup({ data, state, payload }) {
    const gid = String(payload.id || "");
    data.groups = data.groups.filter((g) => g.id !== gid);
    for (let i = 0; i < data.items.length; i++) {
      if (data.items[i].groupId === gid) data.items[i].groupId = "";
    }
    if (state.activeGroup === gid) state.activeGroup = GROUP_ALL;
    saveData(data);
    patchMainDoc(data, state, true);
    mioclip.toast(tr("已删除分组", "Group deleted"));
  },

  deleteItem({ data, state, payload }) {
    const id = String(payload.id || "");
    data.items = data.items.filter((x) => x.id !== id);
    saveData(data);
    patchMainDoc(data, state, false);
  }
};

async function handleAction(ev, isSettings) {
  if (!ev) return;
  const action = String(ev.action || "");
  const handler = Object.prototype.hasOwnProperty.call(ACTIONS, action) ? ACTIONS[action] : null;
  if (!handler || action.startsWith("_")) return;
  const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
  const values = ev.values && typeof ev.values === "object" ? ev.values : {};
  const prev = ev.state && typeof ev.state === "object" ? ev.state : {};
  const data = loadData();
  const state = {
    view: typeof prev.view === "string" ? prev.view : "main",
    query: typeof prev.query === "string" ? prev.query : "",
    scanQuery: typeof prev.scanQuery === "string" ? prev.scanQuery : "",
    activeGroup: resolveActiveGroupId(data, typeof prev.activeGroup === "string" ? prev.activeGroup : GROUP_ALL),
    selectedIdx: Number(prev.selectedIdx) || 0,
    visibleIds: Array.isArray(prev.visibleIds) ? prev.visibleIds : null,
    editId: typeof prev.editId === "string" ? prev.editId : "",
    formGroupId: typeof prev.formGroupId === "string" ? prev.formGroupId : "",
    formIcon: typeof prev.formIcon === "string" ? prev.formIcon : "",
    isSettings: !!isSettings
  };
  await handler({ data, state, ev, payload, values, isSettings });
}

module.exports = {
  populateCommand(cmdId) {
    if (cmdId !== "launch") return [];
    return buildSubmenuItems(loadData());
  },

  commands: {
    launch(_opts, _ctx, itemId) {
      const data = loadData();
      if (itemId && itemId !== MANAGE_ID) {
        const it = data.items.find((x) => x.id === itemId);
        if (it && launchItem(it)) {
          return null;
        }
        mioclip.toast(tr("打开失败，请检查路径是否存在", "Failed to open; check target path"), "error");
      }
      return buildMainDoc(data, { query: "", activeGroup: GROUP_ALL, selectedIdx: 0 }, false);
    }
  },

  settingsUI() {
    return buildMainDoc(loadData(), { query: "", activeGroup: GROUP_ALL, selectedIdx: 0 }, true);
  },

  async onUIAction(ev) {
    await handleAction(ev, false);
  },

  async onSettingsAction(ev) {
    await handleAction(ev, true);
  }
};
