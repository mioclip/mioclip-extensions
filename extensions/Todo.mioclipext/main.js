// Standalone MioClip Todo extension (cloud-synced via `mioclip.storage.sync`).
// Offers a selection action ("加入待办") and a standalone floating board (`exports.open`).

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function loadTodos() {
  const raw = mioclip.storage.sync.get("todos");
  return Array.isArray(raw) ? raw.slice() : [];
}

function saveTodos(todos) {
  mioclip.storage.sync.set("todos", todos);
}

function sortTodos(todos) {
  return todos.slice().sort((a, b) => {
    if (!!a.done !== !!b.done) return a.done ? 1 : -1;
    if (!!a.starred !== !!b.starred) return a.starred ? -1 : 1;
    return (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0);
  });
}

function formatShortTime(epochMs) {
  if (!epochMs) return "";
  try {
    const d = new Date(Number(epochMs));
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}-${dd} ${hh}:${mi}`;
  } catch (_) {
    return "";
  }
}

function filterTodos(todos, tab) {
  const sorted = sortTodos(todos);
  if (tab === "active") return sorted.filter((t) => !t.done);
  if (tab === "done") return sorted.filter((t) => !!t.done);
  return sorted;
}

function emptyText(tab) {
  if (tab === "done") return tr("暂无已完成任务", "No completed tasks");
  if (tab === "all") return tr("暂无待办，输入内容或划词添加吧", "No tasks yet");
  return tr("全部完成！输入内容或划词添加新待办", "All clear! Add a new task above");
}

function buildTabs(tab, todos) {
  const activeCount = todos.filter((t) => !t.done).length;
  const doneCount = todos.filter((t) => !!t.done).length;
  return {
    type: "tabs",
    id: "todoTab",
    variant: "segmented",
    value: tab,
    style: { flex: 1 },
    tabs: [
      { id: "active", label: `${tr("进行中", "Active")} (${activeCount})` },
      { id: "done", label: `${tr("已完成", "Done")} (${doneCount})` },
      { id: "all", label: `${tr("全部", "All")} (${todos.length})` }
    ],
    on: { change: { action: "switchTab" } }
  };
}

function buildRow(item) {
  const metaParts = [];
  if (item.sourceApp) metaParts.push(String(item.sourceApp));
  const tm = formatShortTime(item.createdAtMs);
  if (tm) metaParts.push(tm);
  if (item.done) metaParts.push(tr("已完成", "Done"));

  return {
    type: "row",
    id: `todo-item-${item.id}`,
    gap: "xs",
    align: "center",
    children: [
      {
        type: "button",
        id: `todo-toggle-${item.id}`,
        icon: item.done ? "check-square" : "check",
        variant: "ghost",
        tooltip: item.done ? tr("标为未完成", "Mark active") : tr("标为完成", "Mark done"),
        style: item.done ? { color: "#10B981" } : { opacity: 0.4 },
        on: { press: { action: "toggle", payload: { id: item.id } } }
      },
      {
        type: "listItem",
        id: `todo-row-${item.id}`,
        title: String(item.title || ""),
        subtitle: metaParts.join(" · "),
        style: item.done ? { flex: 1, opacity: 0.6 } : { flex: 1 },
        on: { press: { action: "toggle", payload: { id: item.id } } }
      },
      {
        type: "button",
        id: `todo-star-${item.id}`,
        icon: "star",
        variant: "ghost",
        tooltip: item.starred ? tr("取消置顶", "Unstar") : tr("星标置顶", "Star"),
        style: item.starred ? { color: "#F59E0B" } : { opacity: 0.5 },
        on: { press: { action: "star", payload: { id: item.id } } }
      },
      {
        type: "button",
        id: `todo-copy-${item.id}`,
        icon: "copy",
        variant: "ghost",
        tooltip: tr("复制", "Copy"),
        on: { press: { action: "copy", payload: { id: item.id } } }
      },
      {
        type: "button",
        id: `todo-del-${item.id}`,
        icon: "trash",
        variant: "ghost",
        tooltip: tr("删除", "Delete"),
        on: { press: { action: "delete", payload: { id: item.id } } }
      }
    ]
  };
}

function buildRows(visible) {
  return visible.map(buildRow);
}

function buildDoc(tab, todos) {
  const visible = filterTodos(todos, tab);
  return {
    title: tr("待办事项", "Todo List"),
    icon: "check-square",
    width: 540,
    maxHeight: 580,
    window: {
      movable: true,
      closeOnBlur: true,
      alwaysOnTop: false,
      resizable: true,
      minWidth: 440,
      minHeight: 380,
      showCopy: false,
      showPin: true,
      showSettings: false,
      rememberPosition: "todo-board"
    },
    state: { tab },
    header: {
      type: "col",
      gap: "sm",
      children: [
        {
          type: "row",
          gap: "sm",
          align: "center",
          children: [
            buildTabs(tab, todos),
            {
              type: "button",
              id: "clearDone",
              icon: "trash",
              label: tr("清理", "Clear"),
              variant: "ghost",
              on: {
                press: {
                  action: "clearDone",
                  confirm: {
                    title: tr("清理已完成任务", "Clear Completed"),
                    message: tr(
                      "将移除所有已完成任务，进行中的任务会保留。",
                      "Removes all completed tasks while keeping active ones."
                    ),
                    confirmLabel: tr("确认清理", "Clear"),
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
              id: "newTodo",
              value: "",
              autoFocus: true,
              style: { flex: 1 },
              placeholder: tr("输入新待办，按回车添加…", "Add a task and press Enter…"),
              on: { submit: { action: "add" } }
            },
            {
              type: "button",
              id: "addBtn",
              icon: "plus",
              variant: "primary",
              tooltip: tr("添加待办", "Add task"),
              on: { press: { action: "add" } }
            }
          ]
        }
      ]
    },
    blocks: [
      {
        type: "text",
        id: "todoEmpty",
        hidden: visible.length > 0,
        tone: "muted",
        style: { align: "center", padding: [24, 12] },
        text: emptyText(tab)
      },
      {
        type: "scroll",
        id: "todoList",
        hidden: visible.length === 0,
        virtualized: true,
        estimatedItemHeight: 54,
        style: { flex: 1 },
        gap: "sm",
        children: buildRows(visible)
      }
    ],
    footer: {
      type: "text",
      tone: "muted",
      size: "xs",
      text: tr(
        "↵ 添加待办 · Tab 切换筛选 · 点击任务切换完成 · 数据自动云同步",
        "↵ Add · Tab Filter · Click task to toggle · Cloud-synced"
      )
    },
    shortcuts: {
      tab: { action: "cycleTab" }
    }
  };
}

function patchView(tab, todos, clearInput) {
  const visible = filterTodos(todos, tab);
  const ops = [
    { op: "replaceNode", id: "todoTab", node: buildTabs(tab, todos) },
    {
      op: "patchNode",
      id: "todoEmpty",
      patch: {
        hidden: visible.length > 0,
        text: emptyText(tab)
      }
    },
    {
      op: "patchNode",
      id: "todoList",
      patch: { hidden: visible.length === 0 }
    },
    {
      op: "replaceChildren",
      id: "todoList",
      children: buildRows(visible)
    },
    {
      op: "setState",
      value: { tab },
      merge: true
    }
  ];
  if (clearInput) {
    ops.unshift({ op: "patchNode", id: "newTodo", patch: { value: "" } });
  }
  mioclip.patchUI(ops, { mode: "atomic" });
}

function addTodo(title, sourceApp, existingTodos) {
  const trimmed = String(title || "").trim();
  const todos = Array.isArray(existingTodos) ? existingTodos : loadTodos();
  if (!trimmed) return todos;
  const nextId = todos.reduce((m, t) => Math.max(m, Number(t.id) || 0), 0) + 1;
  todos.unshift({
    id: nextId,
    title: trimmed,
    done: false,
    starred: false,
    sourceApp: sourceApp ? String(sourceApp) : "",
    createdAtMs: Date.now()
  });
  saveTodos(todos);
  return todos;
}

const TODO_ACTIONS = {
  switchTab({ ev, todos }) {
    const next = ["active", "done", "all"].includes(ev.value) ? ev.value : "active";
    patchView(next, todos, false);
  },
  cycleTab({ tab, todos }) {
    const next = tab === "active" ? "done" : tab === "done" ? "all" : "active";
    patchView(next, todos, false);
  },
  add({ ev, tab, todos }) {
    const raw =
      ev.values && typeof ev.values.newTodo === "string"
        ? ev.values.newTodo
        : ev.value != null
          ? String(ev.value)
          : "";
    if (!raw.trim()) return;
    const nextTodos = addTodo(raw, "", todos);
    patchView(tab === "done" ? "active" : tab, nextTodos, true);
    mioclip.toast(tr("已添加待办", "Task added"));
  },
  toggle({ id, tab, todos }) {
    const it = todos.find((t) => t.id === id);
    if (it) {
      it.done = !it.done;
      saveTodos(todos);
    }
    patchView(tab, todos, false);
  },
  star({ id, tab, todos }) {
    const it = todos.find((t) => t.id === id);
    if (it) {
      it.starred = !it.starred;
      saveTodos(todos);
    }
    patchView(tab, todos, false);
  },
  copy({ id, todos }) {
    const it = todos.find((t) => t.id === id);
    if (it && mioclip.clipboard.write(it.title)) {
      mioclip.toast(tr("已复制", "Copied"));
    }
  },
  delete({ id, tab, todos }) {
    const nextTodos = todos.filter((t) => t.id !== id);
    saveTodos(nextTodos);
    patchView(tab, nextTodos, false);
  },
  clearDone({ tab, todos }) {
    const kept = todos.filter((t) => !t.done);
    const removed = todos.length - kept.length;
    saveTodos(kept);
    patchView(tab, kept, false);
    mioclip.toast(isEn() ? `Cleared ${removed}` : `已清理 ${removed} 条已完成`);
  }
};

module.exports = {
  actions(input) {
    const text = String((input && (input.fullText || input.text)) || "").trim();
    if (!text) return [];
    return [
      {
        title: tr("加入待办", "Add to Todo"),
        icon: "check-square",
        code(inp, _opts, ctx) {
          const content = String((inp && (inp.fullText || inp.text)) || "").trim();
          const todos = addTodo(content, (ctx && (ctx.appName || ctx.process)) || "");
          mioclip.showUI(buildDoc("active", todos));
        }
      }
    ];
  },

  commands: {
    open() {
      return buildDoc("active", loadTodos());
    }
  },

  onUIAction(ev) {
    if (!ev) return;
    const action = String(ev.action || "");
    const handler = Object.prototype.hasOwnProperty.call(TODO_ACTIONS, action)
      ? TODO_ACTIONS[action]
      : null;
    if (!handler) return;
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const tab = ["active", "done", "all"].includes(state.tab) ? state.tab : "active";
    const id = ev.payload && ev.payload.id != null ? Number(ev.payload.id) : 0;
    handler({ ev, tab, id, todos: loadTodos() });
  }
};
