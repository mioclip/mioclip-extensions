const CSS_COLORS = [
  ["black", "#000000"], ["white", "#FFFFFF"], ["red", "#FF0000"], ["lime", "#00FF00"],
  ["blue", "#0000FF"], ["yellow", "#FFFF00"], ["cyan", "#00FFFF"], ["magenta", "#FF00FF"],
  ["silver", "#C0C0C0"], ["gray", "#808080"], ["maroon", "#800000"], ["olive", "#808000"],
  ["green", "#008000"], ["purple", "#800080"], ["teal", "#008080"], ["navy", "#000080"],
  ["orange", "#FFA500"], ["orangered", "#FF4500"], ["gold", "#FFD700"], ["coral", "#FF7F50"],
  ["salmon", "#FA8072"], ["tomato", "#FF6347"], ["crimson", "#DC143C"], ["pink", "#FFC0CB"],
  ["hotpink", "#FF69B4"], ["deeppink", "#FF1493"], ["violet", "#EE82EE"], ["orchid", "#DA70D6"],
  ["plum", "#DDA0DD"], ["indigo", "#4B0082"], ["slateblue", "#6A5ACD"], ["royalblue", "#4169E1"],
  ["dodgerblue", "#1E90FF"], ["deepskyblue", "#00BFFF"], ["skyblue", "#87CEEB"], ["steelblue", "#4682B4"],
  ["cornflowerblue", "#6495ED"], ["turquoise", "#40E0D0"], ["aquamarine", "#7FFFD4"], ["seagreen", "#2E8B57"],
  ["mediumseagreen", "#3CB371"], ["limegreen", "#32CD32"], ["forestgreen", "#228B22"], ["yellowgreen", "#9ACD32"],
  ["khaki", "#F0E68C"], ["wheat", "#F5DEB3"], ["tan", "#D2B48C"], ["sandybrown", "#F4A460"],
  ["chocolate", "#D2691E"], ["sienna", "#A0522D"], ["brown", "#A52A2A"], ["peru", "#CD853F"],
  ["beige", "#F5F5DC"], ["ivory", "#FFFFF0"], ["linen", "#FAF0E6"], ["whitesmoke", "#F5F5F5"],
  ["lightgray", "#D3D3D3"], ["darkgray", "#A9A9A9"], ["dimgray", "#696969"], ["slategray", "#708090"],
  ["darkslategray", "#2F4F4F"], ["midnightblue", "#191970"], ["rebeccapurple", "#663399"],
  ["amber", "#F59E0B"], ["emerald", "#10B981"], ["rose", "#F43F5E"], ["slate", "#64748B"]
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function srgbToLinear(c) {
  c = c / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c) {
  c = clamp(c, 0, 1);
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp(v * 255, 0, 255));
}

function rgbToOklch(r, g, b) {
  const lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const C = Math.sqrt(a * a + bb * bb);
  let H = Math.atan2(bb, a) * (180 / Math.PI);
  if (H < 0) H += 360;
  return { L: clamp(L, 0, 1), C: Math.max(0, C), H: C < 0.0005 ? 0 : H };
}

function oklchToRgb(L, C, H) {
  const rad = (H * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return { r: linearToSrgb(lr), g: linearToSrgb(lg), b: linearToSrgb(lb) };
}

function hslToRgb(h, s, l) {
  const H = (((h % 360) + 360) % 360) / 360;
  const S = clamp(s, 0, 100) / 100;
  const L = clamp(l, 0, 100) / 100;
  if (S === 0) {
    const v = Math.round(L * 255);
    return { r: v, g: v, b: v };
  }
  const q = L < 0.5 ? L * (1 + S) : L + S - L * S;
  const p = 2 * L - q;
  const hue = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return {
    r: Math.round(hue(H + 1 / 3) * 255),
    g: Math.round(hue(H) * 255),
    b: Math.round(hue(H - 1 / 3) * 255)
  };
}

function rgbToHsl(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function parseAlpha(raw) {
  if (raw == null || raw === "") return 1;
  const t = raw.trim();
  if (t.endsWith("%")) return clamp(parseFloat(t) / 100, 0, 1);
  return clamp(parseFloat(t), 0, 1);
}

function parseColor(text) {
  const s = text.trim();
  let m = s.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? Math.round((parseInt(h.slice(6, 8), 16) / 255) * 100) / 100 : 1;
    return { r, g, b, a };
  }
  m = s.match(/^rgba?\(\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)\s*[,\s]\s*([\d.]+%?)(?:\s*[,\/]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const ch = (v) => v.endsWith("%") ? Math.round(clamp(parseFloat(v), 0, 100) * 2.55) : Math.round(clamp(parseFloat(v), 0, 255));
    return { r: ch(m[1]), g: ch(m[2]), b: ch(m[3]), a: parseAlpha(m[4]) };
  }
  m = s.match(/^hsla?\(\s*([\d.-]+)(?:deg)?\s*[,\s]\s*([\d.]+)%\s*[,\s]\s*([\d.]+)%(?:\s*[,\/]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const rgb = hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    return { r: rgb.r, g: rgb.g, b: rgb.b, a: parseAlpha(m[4]) };
  }
  m = s.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.-]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const L = m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
    const rgb = oklchToRgb(clamp(L, 0, 1), parseFloat(m[2]), parseFloat(m[3]));
    return { r: rgb.r, g: rgb.g, b: rgb.b, a: parseAlpha(m[4]) };
  }
  return null;
}

function closestCssName(r, g, b) {
  let best = "black";
  let bestDist = Infinity;
  for (const [name, hex] of CSS_COLORS) {
    const nr = parseInt(hex.slice(1, 3), 16);
    const ng = parseInt(hex.slice(3, 5), 16);
    const nb = parseInt(hex.slice(5, 7), 16);
    const d = (r - nr) * (r - nr) * 2 + (g - ng) * (g - ng) * 4 + (b - nb) * (b - nb) * 3;
    if (d < bestDist) {
      bestDist = d;
      best = name;
    }
  }
  return best;
}

function hex2(n) {
  return Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0").toUpperCase();
}

function applyResult(val, mode) {
  if (mode === "paste") mioclip.pasteText(val);
  else {
    mioclip.copyText(val);
    mioclip.showSuccess();
  }
}

exports.actions = function (input, options) {
  const c = parseColor(String((input && input.text) || ""));
  if (!c) return [];
  const mode = String((options && options.mode) || "copy").trim() === "paste" ? "paste" : "copy";
  const hasAlpha = c.a < 0.999;
  const alphaStr = String(Math.round(c.a * 100) / 100);
  const hex = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${hasAlpha ? hex2(c.a * 255) : ""}`;
  const hex6 = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  const rgb = hasAlpha ? `rgba(${c.r}, ${c.g}, ${c.b}, ${alphaStr})` : `rgb(${c.r}, ${c.g}, ${c.b})`;
  const hslObj = rgbToHsl(c.r, c.g, c.b);
  const hsl = hasAlpha ? `hsla(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%, ${alphaStr})` : `hsl(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%)`;
  const ok = rgbToOklch(c.r, c.g, c.b);
  const oklch = `oklch(${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${ok.H.toFixed(1)}${hasAlpha ? ` / ${alphaStr}` : ""})`;
  const nearest = closestCssName(c.r, c.g, c.b);
  const swatch = `preserve-color svg:<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="6" fill="${hex6}" stroke="#88888866" stroke-width="1.2"/></svg>`;

  return [
    {
      title: `${hex} (${nearest})`,
      icon: swatch,
      submenu: [
        { title: nearest, icon: swatch, code: () => applyResult(nearest, mode) },
        { title: hex, icon: "text:#", code: () => applyResult(hex, mode) },
        { title: rgb, icon: "text:RGB", code: () => applyResult(rgb, mode) },
        { title: hsl, icon: "text:HSL", code: () => applyResult(hsl, mode) },
        { title: oklch, icon: "text:OKL", code: () => applyResult(oklch, mode) }
      ]
    }
  ];
};
