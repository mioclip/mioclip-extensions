// Pure-JS offline Code 128B & EAN-13 SVG barcode generator (zero dependencies).
const CODE128_PATTERNS = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112"
];

const EAN_L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
const EAN_G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
const EAN_R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
const EAN_PARITY = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];

function escXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function encodeCode128B(text) {
  const codes = [104]; // Start B
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 32 || c > 126) {
      throw new Error("Code 128B 仅支持可见 ASCII 字符 (32–126)");
    }
    codes.push(c - 32);
  }
  let checksum = codes[0];
  for (let i = 1; i < codes.length; i++) {
    checksum += codes[i] * i;
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  let bits = "";
  for (const code of codes) {
    const pat = CODE128_PATTERNS[code];
    for (let i = 0; i < pat.length; i++) {
      const bit = i % 2 === 0 ? "1" : "0";
      bits += bit.repeat(Number(pat[i]));
    }
  }
  return bits;
}

function ean13CheckDigit(d12) {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(d12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

function encodeEan13(raw) {
  if (!/^\d{12,13}$/.test(raw)) {
    throw new Error("EAN-13 需为 12 位（自动补校验位）或 13 位纯数字");
  }
  const d12 = raw.slice(0, 12);
  const expected = ean13CheckDigit(d12);
  if (raw.length === 13 && Number(raw[12]) !== expected) {
    throw new Error(`EAN-13 校验位错误：应为 ${expected}（完整码 ${d12}${expected}）`);
  }
  const full = d12 + String(expected);
  const parity = EAN_PARITY[Number(full[0])];
  let bits = "101"; // Start guard
  for (let i = 0; i < 6; i++) {
    const digit = Number(full[i + 1]);
    bits += parity[i] === "L" ? EAN_L[digit] : EAN_G[digit];
  }
  bits += "01010"; // Center guard
  for (let i = 7; i < 13; i++) {
    bits += EAN_R[Number(full[i])];
  }
  bits += "101"; // End guard
  return { bits, label: full };
}

function buildSvg(bits, label, showLabel) {
  const quiet = 10;
  const barW = 2;
  const barH = 84;
  const padY = 12;
  const textH = showLabel ? 22 : 0;
  const totalW = (bits.length + quiet * 2) * barW;
  const totalH = padY * 2 + barH + textH;

  let rects = "";
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === "1") {
      let j = i;
      while (j < bits.length && bits[j] === "1") j++;
      rects += `<rect x="${(quiet + i) * barW}" y="${padY}" width="${(j - i) * barW}" height="${barH}" fill="#111827"/>`;
      i = j;
    } else {
      i++;
    }
  }

  const labelEl = showLabel
    ? `<text x="${totalW / 2}" y="${padY + barH + 17}" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="14" letter-spacing="1.5" fill="#111827">${escXml(label)}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}"><rect width="${totalW}" height="${totalH}" rx="8" fill="#FFFFFF"/>${rects}${labelEl}</svg>`;
}

const raw = (mioclip.input.text || "").trim();
if (!raw) {
  mioclip.showFailure("未选中有效文本");
} else {
  const mode = String(mioclip.options.format || "auto");
  const showLabel = mioclip.options.showLabel !== false && mioclip.options.showLabel !== "0";
  const useEan = mode === "ean13" || (mode === "auto" && /^\d{12,13}$/.test(raw));
  try {
    let bits, label, caption;
    if (useEan) {
      const res = encodeEan13(raw);
      bits = res.bits;
      label = res.label;
      caption = `EAN-13 · ${label}`;
    } else {
      bits = encodeCode128B(raw);
      label = raw;
      caption = `Code 128 · ${label}`;
    }
    const svg = buildSvg(bits, label, showLabel);
    if (!mioclip.showImage(svg, { caption, width: 420 })) {
      mioclip.showFailure("条形码渲染失败");
    }
  } catch (e) {
    mioclip.showFailure(String(e && e.message ? e.message : e));
  }
}
