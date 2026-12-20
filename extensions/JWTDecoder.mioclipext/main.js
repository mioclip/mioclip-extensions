function decodeBase64UrlUtf8(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < padded.length; i++) {
    const ch = padded[i];
    if (ch === "=") break;
    const idx = chars.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base64url");
    buf = (buf << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buf >> bits) & 0xff);
    }
  }
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b1 = bytes[i++];
    if (b1 < 0x80) out += String.fromCharCode(b1);
    else if (b1 >= 0xc0 && b1 < 0xe0) {
      out += String.fromCharCode(((b1 & 0x1f) << 6) | (bytes[i++] & 0x3f));
    } else if (b1 >= 0xe0 && b1 < 0xf0) {
      const b2 = bytes[i++], b3 = bytes[i++];
      out += String.fromCharCode(((b1 & 0x0f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f));
    } else {
      const b2 = bytes[i++], b3 = bytes[i++], b4 = bytes[i++];
      const cp = ((b1 & 0x07) << 18) | ((b2 & 0x3f) << 12) | ((b3 & 0x3f) << 6) | (b4 & 0x3f) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function fmtTime(sec) {
  const d = new Date(sec * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function applyResult(val, mode) {
  if (mode === "paste") mioclip.pasteText(val);
  else {
    mioclip.copyText(val);
    mioclip.showSuccess();
  }
}

exports.actions = function (input, options) {
  const raw = String((input && input.text) || "").trim();
  const parts = raw.split(".");
  if (parts.length !== 3) return [];
  let header, payload;
  try {
    header = JSON.parse(decodeBase64UrlUtf8(parts[0]));
    payload = JSON.parse(decodeBase64UrlUtf8(parts[1]));
  } catch (e) {
    return [];
  }
  const mode = String((options && options.mode) || "copy").trim() === "paste" ? "paste" : "copy";
  const headerStr = JSON.stringify(header, null, 2);
  const payloadStr = JSON.stringify(payload, null, 2);
  const items = [
    { title: `Payload (${Object.keys(payload || {}).length} claims)`, icon: "braces", code: () => applyResult(payloadStr, mode) },
    { title: `Header (${header.alg || "none"})`, icon: "code", code: () => applyResult(headerStr, mode) }
  ];
  if (typeof payload.exp === "number") {
    const expired = payload.exp * 1000 < Date.now();
    const label = `${expired ? "已过期" : "有效至"} ${fmtTime(payload.exp)}`;
    items.push({ title: label, icon: "clock", code: () => applyResult(label, mode) });
  }
  if (typeof payload.iat === "number") {
    const label = `签发 ${fmtTime(payload.iat)}`;
    items.push({ title: label, icon: "calendar", code: () => applyResult(label, mode) });
  }
  if (payload.sub != null) {
    const s = String(payload.sub);
    items.push({ title: `sub: ${s.slice(0, 28)}`, icon: "user", code: () => applyResult(s, mode) });
  }
  if (payload.iss != null) {
    const s = String(payload.iss);
    items.push({ title: `iss: ${s.slice(0, 28)}`, icon: "globe", code: () => applyResult(s, mode) });
  }
  items.push({
    title: "完整解码 (JSON)",
    icon: "file-json",
    code: () => applyResult(JSON.stringify({ header, payload }, null, 2), mode)
  });

  return [
    {
      title: "JWT 解码",
      icon: "key-round",
      submenu: items
    }
  ];
};
