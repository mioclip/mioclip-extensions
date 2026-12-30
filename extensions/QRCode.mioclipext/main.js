const text = (mioclip.input.text || "").trim();
if (!text) return;

// Pure JS QR Code encoder (Byte mode, EC Level M, Versions 1..10)
function utf8Bytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}

// [version, dataCodewords, ecPerBlock, [[count, dataLen]...], alignCenters, remBits]
const SPECS = [
  [1, 16, 10, [[1, 16]], [], 0],
  [2, 28, 16, [[1, 28]], [6, 18], 7],
  [3, 44, 26, [[1, 44]], [6, 22], 7],
  [4, 64, 18, [[2, 32]], [6, 26], 7],
  [5, 86, 24, [[2, 43]], [6, 30], 7],
  [6, 108, 16, [[4, 27]], [6, 34], 7],
  [7, 124, 18, [[4, 31]], [6, 22, 38], 0],
  [8, 154, 22, [[2, 38], [2, 39]], [6, 24, 42], 0],
  [9, 182, 22, [[3, 36], [2, 37]], [6, 26, 46], 0],
  [10, 216, 26, [[4, 43], [1, 44]], [6, 28, 50], 0]
];

const data = utf8Bytes(text);
const spec = SPECS.find((s) => {
  const lenBits = s[0] < 10 ? 8 : 16;
  return Math.ceil((4 + lenBits + data.length * 8) / 8) <= s[1];
});
if (!spec) {
  mioclip.showFailure(`文本过长（${data.length} 字节，本地 QR 最多支持 213 字节）`);
  return;
}

const [ver, totalData, ecLen, groups, align, remBits] = spec;
const size = ver * 4 + 17;

// GF(256)
const EXP = new Array(512);
const LOG = new Array(256).fill(0);
let x = 1;
for (let i = 0; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenPoly(deg) {
  let p = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(p.length + 1).fill(0);
    for (let j = 0; j < p.length; j++) {
      next[j] ^= p[j];
      next[j + 1] ^= gfMul(p[j], EXP[i]);
    }
    p = next;
  }
  return p;
}

function rsEncode(msg, ecCount) {
  const gen = rsGenPoly(ecCount);
  const buf = msg.concat(new Array(ecCount).fill(0));
  for (let i = 0; i < msg.length; i++) {
    const coef = buf[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef);
    }
  }
  return buf.slice(msg.length);
}

// Build data bitstream
const bits = [];
const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
pushBits(4, 4); // Byte mode
pushBits(data.length, ver < 10 ? 8 : 16);
for (const b of data) pushBits(b, 8);
for (let i = 0; i < 4 && bits.length < totalData * 8; i++) bits.push(0);
while (bits.length % 8 !== 0) bits.push(0);
const cw = [];
for (let i = 0; i < bits.length; i += 8) {
  let v = 0;
  for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
  cw.push(v);
}
const pads = [0xec, 0x11];
for (let i = 0; cw.length < totalData; i++) cw.push(pads[i % 2]);

// Split blocks & compute RS EC
const dataBlocks = [];
const ecBlocks = [];
let off = 0;
for (const [cnt, dlen] of groups) {
  for (let i = 0; i < cnt; i++) {
    const blk = cw.slice(off, off + dlen);
    off += dlen;
    dataBlocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecLen));
  }
}
const finalCw = [];
const maxD = Math.max(...dataBlocks.map((b) => b.length));
for (let i = 0; i < maxD; i++) for (const b of dataBlocks) if (i < b.length) finalCw.push(b[i]);
for (let i = 0; i < ecLen; i++) for (const b of ecBlocks) finalCw.push(b[i]);
const finalBits = [];
for (const b of finalCw) for (let i = 7; i >= 0; i--) finalBits.push((b >> i) & 1);
for (let i = 0; i < remBits; i++) finalBits.push(0);

// Matrix helpers
function buildBase() {
  const m = Array.from({ length: size }, () => new Array(size).fill(0));
  const res = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (r, c, v) => { if (r >= 0 && r < size && c >= 0 && c < size) { m[r][c] = v ? 1 : 0; res[r][c] = true; } };
  const finder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
      const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (
        dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
      );
      set(r0 + dr, c0 + dc, on);
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  set(size - 8, 8, true); // dark module
  for (const r0 of align) for (const c0 of align) {
    if ((r0 < 9 && c0 < 9) || (r0 < 9 && c0 >= size - 8) || (r0 >= size - 8 && c0 < 9)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      set(r0 + dr, c0 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  }
  // Reserve format info
  for (let i = 0; i <= 8; i++) {
    if (!res[8][i]) set(8, i, false);
    if (!res[i][8]) set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!res[8][size - 1 - i]) set(8, size - 1 - i, false);
    if (!res[size - 1 - i][8]) set(size - 1 - i, 8, false);
  }
  // Version info (V7+)
  if (ver >= 7) {
    let vbits = ver << 12;
    for (let i = 0; i < 6; i++) if (vbits & (1 << (17 - i))) vbits ^= 0x1f25 << (5 - i);
    vbits |= ver << 12;
    for (let i = 0; i < 18; i++) {
      const bit = (vbits >> i) & 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(b, a, bit);
      set(a, b, bit);
    }
  }
  // Place data bits in zig-zag
  let bi = 0, up = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!res[r][c]) {
          m[r][c] = bi < finalBits.length ? finalBits[bi++] : 0;
        }
      }
    }
    up = !up;
  }
  return { m, res };
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
];

function formatBits(maskIdx) {
  const d = (0 << 3) | maskIdx; // EC M = 00
  let v = d << 10;
  for (let i = 0; i < 5; i++) if (v & (1 << (14 - i))) v ^= 0x537 << (4 - i);
  return ((d << 10) | v) ^ 0x5412;
}

function applyMask(base, maskIdx) {
  const m = base.m.map((row) => row.slice());
  const fn = MASKS[maskIdx];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (!base.res[r][c] && fn(r, c)) m[r][c] ^= 1;
  }
  const fb = formatBits(maskIdx);
  for (let i = 0; i < 15; i++) {
    const bit = (fb >> (14 - i)) & 1;
    // Top-left copy
    if (i < 6) m[8][i] = bit;
    else if (i < 8) m[8][i + 1] = bit;
    else if (i === 8) m[7][8] = bit;
    else m[14 - i][8] = bit;
    // Other two edges
    if (i < 7) m[size - 1 - i][8] = bit;
    else m[8][size - 15 + i] = bit;
  }
  return m;
}

function penalty(m) {
  let score = 0;
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (m[r][c] === m[r][c - 1]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (m[r][c] === m[r - 1][c]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
    const v = m[r][c];
    if (m[r][c + 1] === v && m[r + 1][c] === v && m[r + 1][c + 1] === v) score += 3;
  }
  let dark = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += m[r][c];
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

const base = buildBase();
let bestM = null, bestScore = Infinity;
for (let i = 0; i < 8; i++) {
  const cand = applyMask(base, i);
  const sc = penalty(cand);
  if (sc < bestScore) { bestScore = sc; bestM = cand; }
}

const quiet = 4;
const total = size + quiet * 2;
let pathD = "";
for (let r = 0; r < size; r++) {
  for (let c = 0; c < size; c++) {
    if (bestM[r][c]) pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${pathD}" fill="#000000"/></svg>`;
const escHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const svgData = JSON.stringify(svg);

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>QR Code</title>
<style>
  :root { --bg: #f5f5f7; --card: #ffffff; --fg: #1d1d1f; --muted: #6e6e73; --border: #e5e5ea; --accent: #0066cc; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #1c1c1e; --card: #2c2c2e; --fg: #f5f5f7; --muted: #98989d; --border: #3a3a3c; --accent: #409cff; }
  }
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--bg); color: var(--fg); font-family: system-ui, -apple-system, sans-serif; padding: 24px; box-sizing: border-box; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 28px; max-width: 420px; width: 100%; text-align: center; box-shadow: 0 12px 32px rgba(0,0,0,.08); }
  .qr { width: 280px; height: 280px; margin: 0 auto 16px; border-radius: 10px; overflow: hidden; border: 1px solid var(--border); background: #fff; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .text { font-size: 13px; color: var(--muted); word-break: break-all; margin: 0 0 18px; max-height: 84px; overflow: auto; }
  .actions { display: flex; gap: 10px; justify-content: center; }
  button { padding: 8px 16px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--fg); cursor: pointer; font-size: 13px; }
  button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
  .meta { font-size: 11px; color: var(--muted); margin-top: 12px; }
</style>
</head>
<body>
  <div class="card">
    <div class="qr">${svg}</div>
    <p class="text">${escHtml(text)}</p>
    <div class="actions">
<button class="primary" id="dl">下载 SVG</button>
<button id="cp">复制 SVG</button>
    </div>
    <div class="meta">Version ${ver} · EC Level M · ${data.length} bytes · Offline</div>
  </div>
  <script>
    const SVG = ${svgData};
    document.getElementById("dl").onclick = () => {
const a = document.createElement("a");
a.href = URL.createObjectURL(new Blob([SVG], { type: "image/svg+xml" }));
a.download = "qrcode.svg";
a.click();
    };
    document.getElementById("cp").onclick = () => navigator.clipboard.writeText(SVG);
  <\/script>
</body>
</html>`;
if (typeof mioclip.showImage === "function") {
  mioclip.showImage(svg, { caption: text, width: 220 });
} else {
  mioclip.openHtml(html);
}
