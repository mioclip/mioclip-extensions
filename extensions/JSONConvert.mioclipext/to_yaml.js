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

function formatScalar(val) {
  if (val === null) return "null";
  if (typeof val === "boolean" || typeof val === "number") return String(val);
  const s = String(val);
  if (s === "") return '""';
  if (
    /^(?:true|false|null|~|yes|no|on|off)$/i.test(s) ||
    /^-?(?:\d+(?:\.\d+)?|0x[0-9a-f]+)$/i.test(s) ||
    /[:#{}[\],&*!|>'"%@`]/.test(s) ||
    /^\s|\s$/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

function formatKey(k) {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(k) ? k : JSON.stringify(k);
}

function toYaml(val, indent) {
  const pad = "  ".repeat(indent);
  if (val === null || typeof val !== "object") {
    return formatScalar(val);
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    return val
      .map((item) => {
        if (item !== null && typeof item === "object" && ((Array.isArray(item) && item.length > 0) || Object.keys(item).length > 0)) {
          const inner = toYaml(item, indent + 1);
          const firstTrimmed = inner.replace(/^\s+/, "");
          return `${pad}- ${firstTrimmed}`;
        }
        return `${pad}- ${toYaml(item, indent + 1)}`;
      })
      .join("\n");
  }
  const keys = Object.keys(val);
  if (keys.length === 0) return "{}";
  return keys
    .map((k) => {
      const v = val[k];
      const keyStr = formatKey(k);
      if (v !== null && typeof v === "object" && ((Array.isArray(v) && v.length > 0) || Object.keys(v).length > 0)) {
        return `${pad}${keyStr}:\n${toYaml(v, indent + 1)}`;
      }
      return `${pad}${keyStr}: ${toYaml(v, indent + 1)}`;
    })
    .join("\n");
}

const raw = (mioclip.input.text || "").trim();
try {
  const data = JSON.parse(raw);
  emitOutput(toYaml(data, 0));
} catch (e) {
  mioclip.showFailure("JSON 解析失败：" + (e && e.message ? e.message : e));
}
