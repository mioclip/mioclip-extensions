const raw = (mioclip.input.text || "").trim();
if (!raw) return;
let parsed;
try {
  parsed = JSON.parse(raw);
} catch (e) {
  mioclip.showFailure(`JSON 解析失败：${e && e.message ? e.message : String(e)}`);
  return;
}
const safeJson = JSON.stringify(parsed)
  .replace(/</g, "\\u003c")
  .replace(/>/g, "\\u003e")
  .replace(/&/g, "\\u0026")
  .replace(/\u2028/g, "\\u2028")
  .replace(/\u2029/g, "\\u2029");
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>JSON Tailor</title>
<style>
  :root {
    --bg: #ffffff; --fg: #1d1d1f; --muted: #6e6e73; --border: #e5e5ea;
    --panel: #f5f5f7; --accent: #0066cc; --key: #8250df; --str: #0a7f3f;
    --num: #0550ae; --bool: #b45309; --null: #6e7781; --hit: #fff3b0;
  }
  @media (prefers-color-scheme: dark) {
    :root {
--bg: #1c1c1e; --fg: #f5f5f7; --muted: #98989d; --border: #38383a;
--panel: #2c2c2e; --accent: #409cff; --key: #d2a8ff; --str: #7ee787;
--num: #79c0ff; --bool: #ffa657; --null: #8b949e; --hit: #665500;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font: 13px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--bg); color: var(--fg); }
  header { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px 16px; background: var(--panel); border-bottom: 1px solid var(--border); font-family: system-ui, sans-serif; }
  header strong { font-size: 14px; margin-right: 6px; }
  input[type=search] { flex: 1; min-width: 180px; padding: 6px 10px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg); color: var(--fg); outline: none; }
  input[type=search]:focus { border-color: var(--accent); }
  button { padding: 5px 10px; border: 1px solid var(--border); border-radius: 7px; background: var(--bg); color: var(--fg); cursor: pointer; font-size: 12px; }
  button:hover { border-color: var(--accent); color: var(--accent); }
  .meta { color: var(--muted); font-size: 12px; }
  main { padding: 14px 18px 40px; }
  details { margin-left: 18px; }
  details > summary { cursor: pointer; list-style: none; user-select: none; }
  details > summary::-webkit-details-marker { display: none; }
  details > summary::before { content: "▸ "; color: var(--muted); display: inline-block; width: 14px; }
  details[open] > summary::before { content: "▾ "; }
  .leaf { margin-left: 32px; }
  .k { color: var(--key); }
  .s { color: var(--str); }
  .n { color: var(--num); }
  .b { color: var(--bool); }
  .u { color: var(--null); font-style: italic; }
  .c { color: var(--muted); font-size: 12px; }
  mark { background: var(--hit); color: inherit; border-radius: 3px; padding: 0 2px; }
  .hidden { display: none; }
</style>
</head>
<body>
<header>
  <strong>JSON Tailor</strong>
  <input id="q" type="search" placeholder="搜索键名或值…" />
  <button id="exp">展开全部</button>
  <button id="col">折叠全部</button>
  <button id="cpPretty">复制格式化</button>
  <button id="cpMin">复制压缩</button>
  <span id="stat" class="meta"></span>
</header>
<main id="root"></main>
<script>
const DATA = ${safeJson};
const root = document.getElementById("root");
const stat = document.getElementById("stat");
const esc = (s) => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
function valHtml(v) {
  if (v === null) return '<span class="u">null</span>';
  const t = typeof v;
  if (t === "string") return '<span class="s">' + esc(JSON.stringify(v)) + '</span>';
  if (t === "number") return '<span class="n">' + v + '</span>';
  if (t === "boolean") return '<span class="b">' + v + '</span>';
  return esc(String(v));
}
let nodes = 0;
function render(key, val, depth) {
  nodes++;
  const kHtml = key !== null ? '<span class="k">' + esc(JSON.stringify(key)) + '</span>: ' : '';
  if (val !== null && typeof val === "object") {
    const isArr = Array.isArray(val);
    const entries = isArr ? val.map((v, i) => [i, v]) : Object.entries(val);
    const open = isArr ? "[" : "{";
    const close = isArr ? "]" : "}";
    const det = document.createElement("details");
    det.open = depth < 2;
    const sum = document.createElement("summary");
    sum.innerHTML = kHtml + '<span class="c">' + open + entries.length + (isArr ? ' 项' : ' 键') + close + '</span>';
    det.appendChild(sum);
    for (const [k, v] of entries) det.appendChild(render(isArr ? null : k, v, depth + 1));
    return det;
  }
  const div = document.createElement("div");
  div.className = "leaf";
  div.innerHTML = kHtml + valHtml(val);
  return div;
}
root.appendChild(render(null, DATA, 0));
stat.textContent = nodes + " 节点 · " + JSON.stringify(DATA).length + " 字节";
document.getElementById("exp").onclick = () => document.querySelectorAll("details").forEach(d => d.open = true);
document.getElementById("col").onclick = () => document.querySelectorAll("details").forEach((d, idx) => d.open = idx === 0);
document.getElementById("cpPretty").onclick = () => navigator.clipboard.writeText(JSON.stringify(DATA, null, 2));
document.getElementById("cpMin").onclick = () => navigator.clipboard.writeText(JSON.stringify(DATA));
const q = document.getElementById("q");
q.addEventListener("input", () => {
  const term = q.value.trim().toLowerCase();
  const leaves = root.querySelectorAll(".leaf");
  const dets = root.querySelectorAll("details");
  if (!term) {
    leaves.forEach(el => el.classList.remove("hidden"));
    dets.forEach(el => el.classList.remove("hidden"));
    return;
  }
  dets.forEach(el => el.classList.add("hidden"));
  let hits = 0;
  leaves.forEach(el => {
    const match = el.textContent.toLowerCase().includes(term);
    el.classList.toggle("hidden", !match);
    if (match) {
hits++;
let p = el.parentElement;
while (p && p !== root) {
  if (p.tagName === "DETAILS") { p.classList.remove("hidden"); p.open = true; }
  p = p.parentElement;
}
    }
  });
  dets.forEach(el => {
    const sum = el.querySelector(":scope > summary");
    if (sum && sum.textContent.toLowerCase().includes(term)) {
el.classList.remove("hidden");
let p = el.parentElement;
while (p && p !== root) {
  if (p.tagName === "DETAILS") { p.classList.remove("hidden"); p.open = true; }
  p = p.parentElement;
}
    }
  });
  stat.textContent = "匹配 " + hits + " 项";
});
<\/script>
</body>
</html>`;
mioclip.openHtml(html);
