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

function toPascal(name) {
  const clean = String(name || "Item")
    .replace(/[^A-Za-z0-9_]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ""))
    .join("");
  if (!clean) return "Item";
  return /^\d/.test(clean) ? `T${clean}` : clean;
}

function safeKey(k) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
}

const raw = (mioclip.input.text || "").trim();
let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  mioclip.showFailure("JSON 解析失败：" + (e && e.message ? e.message : e));
  data = undefined;
}

if (data !== undefined) {
  const interfaces = [];
  const usedNames = new Set();

  function allocName(hint) {
    const base = toPascal(hint);
    let candidate = base;
    let i = 2;
    while (usedNames.has(candidate)) candidate = `${base}${i++}`;
    usedNames.add(candidate);
    return candidate;
  }

  function inferType(val, hint) {
    if (val === null) return "null";
    if (Array.isArray(val)) {
      if (val.length === 0) return "unknown[]";
      const types = Array.from(new Set(val.map((item) => inferType(item, `${hint}Item`))));
      const union = types.length === 1 ? types[0] : `(${types.join(" | ")})`;
      return `${union}[]`;
    }
    const t = typeof val;
    if (t === "string" || t === "number" || t === "boolean") return t;
    if (t === "object") {
      const keys = Object.keys(val);
      if (keys.length === 0) return "Record<string, unknown>";
      const name = allocName(hint);
      const fields = keys.map((k) => `  ${safeKey(k)}: ${inferType(val[k], k)};`);
      interfaces.push(`export interface ${name} {\n${fields.join("\n")}\n}`);
      return name;
    }
    return "unknown";
  }

  const rootName = toPascal(mioclip.options.rootName || "Root");
  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    inferType(data, rootName);
    emitOutput(interfaces.reverse().join("\n\n"));
  } else {
    const expr = inferType(data, rootName);
    const out = [...interfaces.reverse(), `export type ${rootName} = ${expr};`].join("\n\n");
    emitOutput(out);
  }
}
