function emitOutput(out) {
  const mode = String(mioclip.options.outputMode || "preview");
  if (mode === "paste") mioclip.pasteText(out);
  else if (mode === "copy") {
    mioclip.copyText(out);
    mioclip.showSuccess();
  } else {
    mioclip.showText(out, { preview: true });
  }
}

function parseScalar(s) {
  const t = s.trim();
  if (t === "" || t === "null" || t === "~") return null;
  if (t === "true") return true;
  if (t === "false") return false;
  if (t === "[]") return [];
  if (t === "{}") return {};
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(t)) return Number(t);
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    if (t.startsWith('"')) {
      try { return JSON.parse(t); } catch (_) { return t.slice(1, -1); }
    }
    return t.slice(1, -1).replace(/''/g, "'");
  }
  return t;
}

function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote === '"') { i++; continue; }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function parseYaml(src) {
  const lines = src
    .replace(/\r\n|\r/g, "\n")
    .split("\n")
    .map((l) => stripComment(l).replace(/\s+$/, ""))
    .filter((l) => l.trim() !== "" && l.trim() !== "---" && l.trim() !== "...");

  if (lines.length === 0) return null;

  let idx = 0;
  function indentOf(line) {
    return line.match(/^ */)[0].length;
  }

  function parseBlock(minIndent) {
    if (idx >= lines.length) return null;
    const first = lines[idx];
    const firstIndent = indentOf(first);
    const trimmed = first.trim();

    if (trimmed.startsWith("- ") || trimmed === "-") {
      const arr = [];
      while (idx < lines.length) {
        const line = lines[idx];
        const ind = indentOf(line);
        const tr = line.trim();
        if (ind < firstIndent || (!tr.startsWith("- ") && tr !== "-")) break;
        const rest = tr === "-" ? "" : tr.slice(2);
        idx++;
        if (rest === "") {
          arr.push(idx < lines.length && indentOf(lines[idx]) > ind ? parseBlock(ind + 1) : null);
        } else {
          const kv = rest.match(/^([^:"']+):\s*(.*)$/);
          if (kv) {
            const obj = {};
            const k = kv[1].trim();
            const vStr = kv[2].trim();
            if (vStr === "") {
              obj[k] = idx < lines.length && indentOf(lines[idx]) > ind ? parseBlock(ind + 1) : null;
            } else {
              obj[k] = parseScalar(vStr);
            }
            while (idx < lines.length && indentOf(lines[idx]) > ind && !lines[idx].trim().startsWith("- ")) {
              const sub = lines[idx].trim();
              const skv = sub.match(/^(".*?"|'.*?'|[^:]+):\s*(.*)$/);
              if (!skv) break;
              const subInd = indentOf(lines[idx]);
              idx++;
              const sk = String(parseScalar(skv[1]));
              const sv = skv[2].trim();
              obj[sk] = sv === "" && idx < lines.length && indentOf(lines[idx]) > subInd ? parseBlock(subInd + 1) : parseScalar(sv);
            }
            arr.push(obj);
          } else {
            arr.push(parseScalar(rest));
          }
        }
      }
      return arr;
    }

    const kvMatch = trimmed.match(/^(".*?"|'.*?'|[^:]+):\s*(.*)$/);
    if (kvMatch) {
      const obj = {};
      while (idx < lines.length) {
        const line = lines[idx];
        const ind = indentOf(line);
        if (ind < minIndent || ind < firstIndent) break;
        const tr = line.trim();
        const m = tr.match(/^(".*?"|'.*?'|[^:]+):\s*(.*)$/);
        if (!m) break;
        idx++;
        const k = m[1].startsWith('"') || m[1].startsWith("'") ? String(parseScalar(m[1])) : m[1].trim();
        const vStr = m[2].trim();
        if (vStr === "|" || vStr === ">") {
          const blockLines = [];
          const baseInd = idx < lines.length ? indentOf(lines[idx]) : ind + 2;
          while (idx < lines.length && indentOf(lines[idx]) >= baseInd && indentOf(lines[idx]) > ind) {
            blockLines.push(lines[idx].slice(baseInd));
            idx++;
          }
          obj[k] = vStr === "|" ? blockLines.join("\n") : blockLines.join(" ");
        } else if (vStr === "") {
          obj[k] = idx < lines.length && indentOf(lines[idx]) > ind ? parseBlock(ind + 1) : null;
        } else {
          obj[k] = parseScalar(vStr);
        }
      }
      return obj;
    }

    idx++;
    return parseScalar(trimmed);
  }

  return parseBlock(0);
}

const raw = (mioclip.input.text || "").trim();
try {
  const data = parseYaml(raw);
  emitOutput(JSON.stringify(data, null, 2));
} catch (e) {
  mioclip.showFailure("YAML 解析失败：" + (e && e.message ? e.message : e));
}
