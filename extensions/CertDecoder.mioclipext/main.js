// Official MioClip Certificate Decoder extension (100% offline pure JS ASN.1 DER + X.509 + SHA-256/SHA-1).

const CERT_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>';

const MAX_CERT_FILE_BYTES = 1024 * 1024; // 1 MiB
const EXPIRING_SOON_DAYS = 30;

const OID_DN = {
  "2.5.4.3": "CN",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "STREET",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.5": "serialNumber",
  "1.2.840.113549.1.9.1": "emailAddress",
  "0.9.2342.19200300.100.1.25": "DC"
};

const OID_SIG_ALG = {
  "1.2.840.113549.1.1.4": "md5WithRSAEncryption",
  "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
  "1.2.840.113549.1.1.10": "RSASSA-PSS",
  "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
  "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
  "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
  "1.2.840.113549.1.1.14": "sha224WithRSAEncryption",
  "1.2.840.10045.4.1": "ecdsa-with-SHA1",
  "1.2.840.10045.4.3.1": "ecdsa-with-SHA224",
  "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
  "1.2.840.10045.4.3.3": "ecdsa-with-SHA384",
  "1.2.840.10045.4.3.4": "ecdsa-with-SHA512",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
  "1.2.156.10197.1.501": "SM2-with-SM3"
};

const OID_PUBKEY_ALG = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.10045.2.1": "EC",
  "1.2.840.10040.4.1": "DSA",
  "1.3.101.110": "X25519",
  "1.3.101.111": "X448",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448"
};

const OID_EC_CURVE = {
  "1.2.840.10045.3.1.7": "P-256",
  "1.3.132.0.34": "P-384",
  "1.3.132.0.35": "P-521",
  "1.3.132.0.10": "secp256k1",
  "1.2.156.10197.1.301": "SM2"
};

const OID_EXT = {
  "2.5.29.14": "SKI",
  "2.5.29.15": "KeyUsage",
  "2.5.29.17": "SAN",
  "2.5.29.19": "BasicConstraints",
  "2.5.29.35": "AKI",
  "2.5.29.37": "EKU"
};

const OID_EKU = {
  "1.3.6.1.5.5.7.3.1": "serverAuth",
  "1.3.6.1.5.5.7.3.2": "clientAuth",
  "1.3.6.1.5.5.7.3.3": "codeSigning",
  "1.3.6.1.5.5.7.3.4": "emailProtection",
  "1.3.6.1.5.5.7.3.8": "timeStamping",
  "1.3.6.1.5.5.7.3.9": "OCSPSigning"
};

const KEY_USAGE_BITS = [
  "digitalSignature",
  "nonRepudiation",
  "keyEncipherment",
  "dataEncipherment",
  "keyAgreement",
  "keyCertSign",
  "cRLSign",
  "encipherOnly",
  "decipherOnly"
];

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function baseName(p) {
  const norm = String(p || "").replace(/[\\/]+$/, "");
  const idx = Math.max(norm.lastIndexOf("/"), norm.lastIndexOf("\\"));
  return idx < 0 ? norm : norm.slice(idx + 1);
}

// ---------------------------------------------------------------------------
// Pure JS Base64 / UTF-8 / Hex / SHA-256 / SHA-1
// ---------------------------------------------------------------------------

function base64ToBytes(b64) {
  const clean = String(b64 || "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!clean || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error(tr("无效的 Base64 数据", "Invalid Base64 data"));
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let pad = 0;
  if (clean.endsWith("==")) pad = 2;
  else if (clean.endsWith("=")) pad = 1;
  const outLen = Math.floor((clean.length * 3) / 4) - pad;
  const out = new Uint8Array(Math.max(0, outLen));
  let idx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = alphabet.indexOf(clean[i]);
    const c1 = alphabet.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === "=" ? 0 : alphabet.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === "=" ? 0 : alphabet.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || (clean[i + 2] !== "=" && c2 < 0) || (clean[i + 3] !== "=" && c3 < 0)) {
      throw new Error(tr("Base64 包含非法字符", "Base64 contains invalid characters"));
    }
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (idx < outLen) out[idx++] = (n >>> 16) & 0xff;
    if (idx < outLen) out[idx++] = (n >>> 8) & 0xff;
    if (idx < outLen) out[idx++] = n & 0xff;
  }
  return out;
}

function bytesToHex(bytes, sep, upper) {
  const parts = [];
  for (let i = 0; i < bytes.length; i++) {
    const h = bytes[i].toString(16).padStart(2, "0");
    parts.push(upper ? h.toUpperCase() : h);
  }
  return parts.join(sep || "");
}

function decodeUtf8(bytes, start, end) {
  let out = "";
  let i = start;
  while (i < end) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i < end) {
      const b1 = bytes[i++] & 0x3f;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | b1);
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < end) {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | (b1 << 6) | b2);
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < end) {
      const b1 = bytes[i++] & 0x3f;
      const b2 = bytes[i++] & 0x3f;
      const b3 = bytes[i++] & 0x3f;
      const cp = (((b0 & 0x07) << 18) | (b1 << 12) | (b2 << 6) | b3) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else {
      out += "\ufffd";
    }
  }
  return out;
}

function decodeAscii(bytes, start, end) {
  let out = "";
  for (let i = start; i < end; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function decodeUtf16Be(bytes, start, end) {
  let out = "";
  for (let i = start; i + 1 < end; i += 2) {
    out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
  }
  return out;
}

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

function rotl(x, n) {
  return (x << n) | (x >>> (32 - n));
}

function sha256Bytes(input) {
  const len = input.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLen);
  msg.set(input, 0);
  msg[len] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const digest = new Uint8Array(32);
  const dv = new DataView(digest.buffer);
  dv.setUint32(0, h0, false);
  dv.setUint32(4, h1, false);
  dv.setUint32(8, h2, false);
  dv.setUint32(12, h3, false);
  dv.setUint32(16, h4, false);
  dv.setUint32(20, h5, false);
  dv.setUint32(24, h6, false);
  dv.setUint32(28, h7, false);
  return digest;
}

function sha1Bytes(input) {
  const len = input.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLen);
  msg.set(input, 0);
  msg[len] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i++) {
      let f;
      let k;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30) >>> 0;
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const digest = new Uint8Array(20);
  const dv = new DataView(digest.buffer);
  dv.setUint32(0, h0, false);
  dv.setUint32(4, h1, false);
  dv.setUint32(8, h2, false);
  dv.setUint32(12, h3, false);
  dv.setUint32(16, h4, false);
  return digest;
}

// ---------------------------------------------------------------------------
// ASN.1 DER Reader & X.509 Parser
// ---------------------------------------------------------------------------

function readDerNode(bytes, offset, limit) {
  if (offset + 2 > limit) throw new Error("Unexpected end of DER data");
  const tag = bytes[offset];
  const tagClass = (tag & 0xc0) >> 6;
  const constructed = (tag & 0x20) !== 0;
  const tagNum = tag & 0x1f;
  let pos = offset + 1;
  if (tagNum === 0x1f) {
    throw new Error("High-tag-number DER form not supported");
  }
  const lenByte = bytes[pos++];
  let contentLen = 0;
  if ((lenByte & 0x80) === 0) {
    contentLen = lenByte;
  } else {
    const numBytes = lenByte & 0x7f;
    if (numBytes === 0 || numBytes > 4 || pos + numBytes > limit) {
      throw new Error("Invalid DER length encoding");
    }
    for (let i = 0; i < numBytes; i++) {
      contentLen = (contentLen * 256) + bytes[pos++];
    }
  }
  const contentStart = pos;
  const contentEnd = contentStart + contentLen;
  if (contentEnd > limit) throw new Error("DER node exceeds container bounds");
  return {
    tag,
    tagClass,
    constructed,
    tagNum,
    start: offset,
    contentStart,
    contentEnd,
    end: contentEnd
  };
}

function readChildren(bytes, node) {
  const out = [];
  let pos = node.contentStart;
  while (pos < node.contentEnd) {
    const child = readDerNode(bytes, pos, node.contentEnd);
    out.push(child);
    pos = child.end;
  }
  return out;
}

function decodeOid(bytes, node) {
  if (node.contentStart >= node.contentEnd) return "";
  const first = bytes[node.contentStart];
  const parts = [Math.floor(first / 40), first % 40];
  let val = 0;
  for (let i = node.contentStart + 1; i < node.contentEnd; i++) {
    const b = bytes[i];
    val = val * 128 + (b & 0x7f);
    if ((b & 0x80) === 0) {
      parts.push(val);
      val = 0;
    }
  }
  return parts.join(".");
}

function decodeStringNode(bytes, node) {
  if (node.tag === 0x0c) return decodeUtf8(bytes, node.contentStart, node.contentEnd);
  if (node.tag === 0x1e) return decodeUtf16Be(bytes, node.contentStart, node.contentEnd);
  if (node.tag === 0x13 || node.tag === 0x16 || node.tag === 0x14 || node.tag === 0x1a) {
    return decodeAscii(bytes, node.contentStart, node.contentEnd);
  }
  return decodeUtf8(bytes, node.contentStart, node.contentEnd);
}

function decodeAsn1Time(bytes, node) {
  const s = decodeAscii(bytes, node.contentStart, node.contentEnd).trim();
  let m;
  let year;
  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMMSSZ
    m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/);
    if (!m) return null;
    const yy = Number(m[1]);
    year = yy >= 50 ? 1900 + yy : 2000 + yy;
  } else if (node.tag === 0x18) {
    // GeneralizedTime: YYYYMMDDHHMMSSZ
    m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?Z$/);
    if (!m) return null;
    year = Number(m[1]);
  } else {
    return null;
  }
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const min = Number(m[5]);
  const sec = Number(m[6] || "0");
  return new Date(Date.UTC(year, month, day, hour, min, sec));
}

function stripLeadingZeroBytes(bytes, start, end) {
  let s = start;
  while (s < end - 1 && bytes[s] === 0) s++;
  return bytes.subarray(s, end);
}

function bitLengthOfBigUnsigned(sub) {
  if (!sub || sub.length === 0) return 0;
  let first = sub[0];
  let bits = 0;
  while (first > 0) {
    bits++;
    first >>= 1;
  }
  return (sub.length - 1) * 8 + bits;
}

function parseDn(bytes, dnNode) {
  const fields = [];
  const rdns = readChildren(bytes, dnNode);
  for (let i = 0; i < rdns.length; i++) {
    const atvs = readChildren(bytes, rdns[i]);
    for (let j = 0; j < atvs.length; j++) {
      const pair = readChildren(bytes, atvs[j]);
      if (pair.length < 2) continue;
      const oid = decodeOid(bytes, pair[0]);
      const key = OID_DN[oid] || oid;
      const value = decodeStringNode(bytes, pair[1]);
      fields.push({ key, value, oid });
    }
  }
  const formatted = fields.map((f) => `${f.key}=${f.value}`).join(", ");
  const cnEntry = fields.find((f) => f.key === "CN");
  return { fields, formatted, cn: cnEntry ? cnEntry.value : "" };
}

function parseAlgId(bytes, algNode) {
  const kids = readChildren(bytes, algNode);
  const oid = kids.length > 0 ? decodeOid(bytes, kids[0]) : "";
  const paramNode = kids.length > 1 ? kids[1] : null;
  return { oid, paramNode };
}

function formatIpBytes(bytes, start, end) {
  const len = end - start;
  if (len === 4) {
    return `${bytes[start]}.${bytes[start + 1]}.${bytes[start + 2]}.${bytes[start + 3]}`;
  }
  if (len === 16) {
    const groups = [];
    for (let i = 0; i < 16; i += 2) {
      groups.push(((bytes[start + i] << 8) | bytes[start + i + 1]).toString(16));
    }
    return groups.join(":");
  }
  return bytesToHex(bytes.subarray(start, end), ":", true);
}

function parsePublicKeyInfo(bytes, spkiNode) {
  const kids = readChildren(bytes, spkiNode);
  if (kids.length < 2) return { algorithm: "Unknown", bits: null, curve: "" };
  const alg = parseAlgId(bytes, kids[0]);
  const algName = OID_PUBKEY_ALG[alg.oid] || alg.oid;
  const bitStr = kids[1];
  const unused = bytes[bitStr.contentStart] || 0;
  const keyStart = bitStr.contentStart + 1;
  const keyEnd = bitStr.contentEnd;

  if (algName === "RSA") {
    try {
      const rsaSeq = readDerNode(bytes, keyStart, keyEnd);
      const rsaParts = readChildren(bytes, rsaSeq);
      if (rsaParts.length > 0 && rsaParts[0].tag === 0x02) {
        const modBytes = stripLeadingZeroBytes(bytes, rsaParts[0].contentStart, rsaParts[0].contentEnd);
        return { algorithm: "RSA", bits: bitLengthOfBigUnsigned(modBytes), curve: "" };
      }
    } catch (_) {}
    return { algorithm: "RSA", bits: Math.max(0, (keyEnd - keyStart) * 8 - unused), curve: "" };
  }

  if (algName === "EC") {
    let curve = "";
    if (alg.paramNode && alg.paramNode.tag === 0x06) {
      const cOid = decodeOid(bytes, alg.paramNode);
      curve = OID_EC_CURVE[cOid] || cOid;
    }
    let bits = null;
    if (curve === "P-256" || curve === "secp256k1" || curve === "SM2") bits = 256;
    else if (curve === "P-384") bits = 384;
    else if (curve === "P-521") bits = 521;
    return { algorithm: "EC", bits, curve };
  }

  if (algName === "Ed25519") return { algorithm: "Ed25519", bits: 256, curve: "Curve25519" };
  if (algName === "Ed448") return { algorithm: "Ed448", bits: 448, curve: "Curve448" };
  return { algorithm: algName, bits: Math.max(0, (keyEnd - keyStart) * 8 - unused), curve: "" };
}

function parseExtensions(bytes, extSeqNode) {
  const result = {
    sans: [],
    basicConstraints: null,
    keyUsage: [],
    extKeyUsage: [],
    ski: "",
    aki: ""
  };
  const exts = readChildren(bytes, extSeqNode);
  for (let i = 0; i < exts.length; i++) {
    const parts = readChildren(bytes, exts[i]);
    if (parts.length < 2) continue;
    const oid = decodeOid(bytes, parts[0]);
    const valNode = parts[parts.length - 1];
    if (valNode.tag !== 0x04) continue;
    const extName = OID_EXT[oid];
    if (!extName) continue;

    try {
      if (extName === "SAN") {
        const sanSeq = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        const items = readChildren(bytes, sanSeq);
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          if (it.tagClass !== 2) continue;
          if (it.tagNum === 2) {
            result.sans.push({ type: "DNS", value: decodeAscii(bytes, it.contentStart, it.contentEnd) });
          } else if (it.tagNum === 7) {
            result.sans.push({ type: "IP", value: formatIpBytes(bytes, it.contentStart, it.contentEnd) });
          } else if (it.tagNum === 1) {
            result.sans.push({ type: "Email", value: decodeAscii(bytes, it.contentStart, it.contentEnd) });
          } else if (it.tagNum === 6) {
            result.sans.push({ type: "URI", value: decodeAscii(bytes, it.contentStart, it.contentEnd) });
          }
        }
      } else if (extName === "BasicConstraints") {
        const bcSeq = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        const items = readChildren(bytes, bcSeq);
        let isCA = false;
        let pathLen = null;
        for (let j = 0; j < items.length; j++) {
          if (items[j].tag === 0x01) {
            isCA = bytes[items[j].contentStart] !== 0;
          } else if (items[j].tag === 0x02) {
            let n = 0;
            for (let k = items[j].contentStart; k < items[j].contentEnd; k++) n = n * 256 + bytes[k];
            pathLen = n;
          }
        }
        result.basicConstraints = { isCA, pathLen };
      } else if (extName === "KeyUsage") {
        const bs = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        if (bs.tag === 0x03 && bs.contentEnd > bs.contentStart + 1) {
          const unused = bytes[bs.contentStart];
          const dataBytes = bytes.subarray(bs.contentStart + 1, bs.contentEnd);
          const totalBits = dataBytes.length * 8 - unused;
          for (let b = 0; b < Math.min(totalBits, KEY_USAGE_BITS.length); b++) {
            const byteIdx = Math.floor(b / 8);
            const mask = 0x80 >> (b % 8);
            if ((dataBytes[byteIdx] & mask) !== 0) {
              result.keyUsage.push(KEY_USAGE_BITS[b]);
            }
          }
        }
      } else if (extName === "EKU") {
        const ekuSeq = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        const items = readChildren(bytes, ekuSeq);
        for (let j = 0; j < items.length; j++) {
          if (items[j].tag === 0x06) {
            const eOid = decodeOid(bytes, items[j]);
            result.extKeyUsage.push(OID_EKU[eOid] || eOid);
          }
        }
      } else if (extName === "SKI") {
        const os = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        if (os.tag === 0x04) {
          result.ski = bytesToHex(bytes.subarray(os.contentStart, os.contentEnd), ":", true);
        }
      } else if (extName === "AKI") {
        const akiSeq = readDerNode(bytes, valNode.contentStart, valNode.contentEnd);
        const items = readChildren(bytes, akiSeq);
        for (let j = 0; j < items.length; j++) {
          if (items[j].tagClass === 2 && items[j].tagNum === 0) {
            result.aki = bytesToHex(bytes.subarray(items[j].contentStart, items[j].contentEnd), ":", true);
          }
        }
      }
    } catch (_) {}
  }
  return result;
}

function parseSingleX509Der(bytes, nowMs) {
  const root = readDerNode(bytes, 0, bytes.length);
  if (root.tag !== 0x30) {
    throw new Error(tr("不是有效的 X.509 DER 证书", "Not a valid X.509 DER certificate"));
  }
  const certKids = readChildren(bytes, root);
  if (certKids.length < 3 || certKids[0].tag !== 0x30) {
    throw new Error(tr("证书结构不完整", "Incomplete certificate structure"));
  }
  const tbsKids = readChildren(bytes, certKids[0]);
  let idx = 0;
  let version = 1;
  if (tbsKids[idx] && tbsKids[idx].tagClass === 2 && tbsKids[idx].tagNum === 0) {
    const vNode = readDerNode(bytes, tbsKids[idx].contentStart, tbsKids[idx].contentEnd);
    version = (bytes[vNode.contentStart] || 0) + 1;
    idx++;
  }
  const serialNode = tbsKids[idx++];
  const sigAlgNode = tbsKids[idx++];
  const issuerNode = tbsKids[idx++];
  const validityNode = tbsKids[idx++];
  const subjectNode = tbsKids[idx++];
  const spkiNode = tbsKids[idx++];

  const serialBytes = stripLeadingZeroBytes(bytes, serialNode.contentStart, serialNode.contentEnd);
  const serialNumber = bytesToHex(serialBytes, ":", true);
  const sigAlgObj = parseAlgId(bytes, sigAlgNode);
  const signatureAlgorithm = OID_SIG_ALG[sigAlgObj.oid] || sigAlgObj.oid;
  const issuer = parseDn(bytes, issuerNode);
  const subject = parseDn(bytes, subjectNode);

  const valKids = readChildren(bytes, validityNode);
  const notBeforeDate = valKids[0] ? decodeAsn1Time(bytes, valKids[0]) : null;
  const notAfterDate = valKids[1] ? decodeAsn1Time(bytes, valKids[1]) : null;
  const notBeforeMs = notBeforeDate ? notBeforeDate.getTime() : 0;
  const notAfterMs = notAfterDate ? notAfterDate.getTime() : 0;

  const refNow = typeof nowMs === "number" ? nowMs : Date.now();
  let status = "valid";
  let daysDelta = 0;
  if (notBeforeDate && refNow < notBeforeMs) {
    status = "not_yet_valid";
    daysDelta = Math.ceil((notBeforeMs - refNow) / 86400000);
  } else if (notAfterDate && refNow > notAfterMs) {
    status = "expired";
    daysDelta = Math.floor((refNow - notAfterMs) / 86400000);
  } else if (notAfterDate) {
    daysDelta = Math.ceil((notAfterMs - refNow) / 86400000);
    if (daysDelta <= EXPIRING_SOON_DAYS) status = "expiring_soon";
  }

  const publicKey = parsePublicKeyInfo(bytes, spkiNode);

  let ext = {
    sans: [],
    basicConstraints: null,
    keyUsage: [],
    extKeyUsage: [],
    ski: "",
    aki: ""
  };
  for (let i = idx; i < tbsKids.length; i++) {
    if (tbsKids[i].tagClass === 2 && tbsKids[i].tagNum === 3) {
      const extSeq = readDerNode(bytes, tbsKids[i].contentStart, tbsKids[i].contentEnd);
      ext = parseExtensions(bytes, extSeq);
      break;
    }
  }

  const sha256 = bytesToHex(sha256Bytes(bytes), ":", true);
  const sha1 = bytesToHex(sha1Bytes(bytes), ":", true);
  const selfSigned = !!(issuer.formatted && issuer.formatted === subject.formatted);

  return {
    version,
    serialNumber,
    signatureAlgorithm,
    issuer,
    subject,
    notBefore: notBeforeDate ? notBeforeDate.toISOString() : "",
    notAfter: notAfterDate ? notAfterDate.toISOString() : "",
    status,
    daysDelta,
    publicKey,
    selfSigned,
    isCA: !!(ext.basicConstraints && ext.basicConstraints.isCA),
    pathLen: ext.basicConstraints ? ext.basicConstraints.pathLen : null,
    sans: ext.sans,
    keyUsage: ext.keyUsage,
    extKeyUsage: ext.extKeyUsage,
    ski: ext.ski,
    aki: ext.aki,
    fingerprints: {
      sha256,
      sha1
    }
  };
}

function parseCertificatesFromInput(rawText, nowMs) {
  const s = String(rawText || "").trim();
  if (!s) return [];
  const pemRe = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
  const certs = [];
  let m;
  while ((m = pemRe.exec(s)) !== null) {
    const der = base64ToBytes(m[1]);
    certs.push(parseSingleX509Der(der, nowMs));
  }
  if (certs.length > 0) return certs;

  // Try raw Base64 DER
  const der = base64ToBytes(s);
  if (der.length > 0 && der[0] === 0x30) {
    certs.push(parseSingleX509Der(der, nowMs));
    return certs;
  }
  throw new Error(tr("未识别到有效的 PEM 或 Base64 DER 证书", "No valid PEM or Base64 DER certificate found"));
}

function parseCertificatesFromBytes(bytes, nowMs) {
  if (!bytes || bytes.length === 0) {
    throw new Error(tr("证书文件为空", "Certificate file is empty"));
  }
  if (bytes[0] === 0x30) {
    return [parseSingleX509Der(bytes, nowMs)];
  }
  const text = decodeUtf8(bytes, 0, bytes.length);
  return parseCertificatesFromInput(text, nowMs);
}

// ---------------------------------------------------------------------------
// Formatting & Declarative UI
// ---------------------------------------------------------------------------

function fmtUtcIso(iso) {
  if (!iso) return "-";
  return String(iso).replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

function fmtLocalDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${mo}-${da} ${h}:${mi}`;
}

function formatPublicKey(pk) {
  if (!pk) return "-";
  if (pk.curve && pk.bits) return `${pk.algorithm} ${pk.curve} (${pk.bits}-bit)`;
  if (pk.bits) return `${pk.algorithm} ${pk.bits}-bit`;
  return pk.algorithm;
}

function certDisplayTitle(cert, idx) {
  if (!cert) return `#${idx + 1}`;
  if (cert.subject && cert.subject.cn) return cert.subject.cn;
  if (cert.sans && cert.sans.length > 0) return cert.sans[0].value;
  return cert.subject && cert.subject.formatted ? cert.subject.formatted.slice(0, 40) : `#${idx + 1}`;
}

function formatCertSummary(cert) {
  const lines = [
    `Subject: ${cert.subject.formatted || "-"}`,
    `Issuer: ${cert.issuer.formatted || "-"}`,
    `Version: v${cert.version}`,
    `Serial: ${cert.serialNumber}`,
    `Valid From: ${fmtUtcIso(cert.notBefore)}`,
    `Valid To: ${fmtUtcIso(cert.notAfter)}`,
    `Public Key: ${formatPublicKey(cert.publicKey)}`,
    `Signature: ${cert.signatureAlgorithm}`
  ];
  if (cert.sans.length > 0) {
    lines.push(`SANs: ${cert.sans.map((s) => `${s.type}:${s.value}`).join(", ")}`);
  }
  if (cert.isCA) lines.push("Basic Constraints: CA=TRUE" + (cert.pathLen != null ? `, pathLen=${cert.pathLen}` : ""));
  if (cert.keyUsage.length > 0) lines.push(`Key Usage: ${cert.keyUsage.join(", ")}`);
  if (cert.extKeyUsage.length > 0) lines.push(`Extended Key Usage: ${cert.extKeyUsage.join(", ")}`);
  lines.push(`SHA-256: ${cert.fingerprints.sha256}`);
  lines.push(`SHA-1: ${cert.fingerprints.sha1}`);
  return lines.join("\n");
}

function cardStyle() {
  return {
    padding: 10,
    radius: 10,
    bg: { light: "#00000006", dark: "#FFFFFF0A" },
    borderWidth: 1,
    borderColor: { light: "#00000010", dark: "#FFFFFF14" }
  };
}

function statusMeta(cert) {
  if (cert.status === "expired") {
    return {
      text: tr(`已过期 ${cert.daysDelta} 天`, `Expired ${cert.daysDelta}d ago`),
      fg: { light: "#C62828", dark: "#FF6B6B" },
      bg: { light: "#FF3B3018", dark: "#FF453A26" }
    };
  }
  if (cert.status === "not_yet_valid") {
    return {
      text: tr(`${cert.daysDelta} 天后生效`, `Valid in ${cert.daysDelta}d`),
      fg: { light: "#B45309", dark: "#FBBF24" },
      bg: { light: "#F59E0B1A", dark: "#F59E0B28" }
    };
  }
  if (cert.status === "expiring_soon") {
    return {
      text: tr(`即将过期 · 剩余 ${cert.daysDelta} 天`, `Expiring soon · ${cert.daysDelta}d left`),
      fg: { light: "#B45309", dark: "#FBBF24" },
      bg: { light: "#F59E0B1A", dark: "#F59E0B28" }
    };
  }
  return {
    text: tr(`有效 · 剩余 ${cert.daysDelta} 天`, `Valid · ${cert.daysDelta}d left`),
    fg: { light: "#15803D", dark: "#4ADE80" },
    bg: { light: "#22C55E1A", dark: "#22C55E28" }
  };
}

function badge(label, fg, bg) {
  return {
    type: "row",
    style: { padding: [2, 7], radius: 6, bg },
    children: [{ type: "text", size: "xs", weight: "semibold", text: label, style: { color: fg } }]
  };
}

function kvRow(k, v, copyLabel) {
  const children = [
    { type: "text", size: "xs", tone: "muted", text: k, style: { width: 108 } },
    { type: "text", size: "xs", selectable: true, text: String(v || "-"), style: { flex: 1, mono: !!copyLabel } }
  ];
  if (copyLabel && v) {
    children.push({
      type: "button",
      icon: "copy",
      variant: "ghost",
      tooltip: tr(`复制 ${copyLabel}`, `Copy ${copyLabel}`),
      on: { press: { action: "copyText", payload: { text: String(v), label: copyLabel } } }
    });
  }
  return { type: "row", gap: "xs", align: "center", children };
}

function buildResultChildren(certs, activeIdx, errorMsg) {
  if (errorMsg) {
    return [
      {
        type: "row",
        gap: "xs",
        align: "center",
        style: {
          padding: 10,
          radius: 10,
          bg: { light: "#FF3B3014", dark: "#FF453A22" },
          borderWidth: 1,
          borderColor: { light: "#FF3B3038", dark: "#FF453A44" }
        },
        children: [
          { type: "icon", name: "alert-circle", size: 15, tone: "danger" },
          { type: "text", size: "xs", text: errorMsg, style: { flex: 1 } }
        ]
      }
    ];
  }

  if (!certs || certs.length === 0) {
    return [
      {
        type: "col",
        gap: "xs",
        align: "center",
        style: { padding: 24 },
        children: [
          { type: "icon", name: "shield", size: 24, tone: "muted" },
          {
            type: "text",
            size: "xs",
            tone: "muted",
            text: tr(
              "粘贴 PEM / Base64 证书内容，或拖入 / 打开 .pem、.crt、.cer、.der 文件",
              "Paste PEM / Base64 DER text, or drop / open .pem, .crt, .cer, .der files"
            )
          }
        ]
      }
    ];
  }

  const cert = certs[Math.min(Math.max(0, activeIdx), certs.length - 1)];
  const st = statusMeta(cert);
  const heroBadges = [badge(st.text, st.fg, st.bg)];
  if (cert.isCA) {
    heroBadges.push(
      badge(
        cert.pathLen != null ? `CA (pathLen=${cert.pathLen})` : "CA",
        { light: "#1D4ED8", dark: "#60A5FA" },
        { light: "#3B82F61A", dark: "#3B82F62A" }
      )
    );
  }
  if (cert.selfSigned) {
    heroBadges.push(
      badge(
        tr("自签名", "Self-Signed"),
        { light: "#6D28D9", dark: "#C4B5FD" },
        { light: "#8B5CF61A", dark: "#8B5CF62A" }
      )
    );
  }

  const cards = [
    {
      type: "col",
      gap: "xs",
      style: cardStyle(),
      children: [
        { type: "text", size: "sm", weight: "semibold", selectable: true, text: certDisplayTitle(cert, activeIdx) },
        { type: "row", gap: "xs", wrap: true, children: heroBadges }
      ]
    },
    {
      type: "col",
      gap: "xs",
      style: cardStyle(),
      children: [
        { type: "text", size: "xs", weight: "semibold", text: tr("有效期", "Validity") },
        kvRow(tr("生效时间", "Not Before"), `${fmtUtcIso(cert.notBefore)} (${fmtLocalDate(cert.notBefore)})`),
        kvRow(tr("过期时间", "Not After"), `${fmtUtcIso(cert.notAfter)} (${fmtLocalDate(cert.notAfter)})`)
      ]
    }
  ];

  if (cert.sans && cert.sans.length > 0) {
    const sanText = cert.sans.map((s) => `${s.type}: ${s.value}`).join("\n");
    cards.push({
      type: "col",
      gap: "xs",
      style: cardStyle(),
      children: [
        {
          type: "row",
          align: "center",
          children: [
            { type: "text", size: "xs", weight: "semibold", text: tr(`备用名称 SAN (${cert.sans.length})`, `Subject Alternative Names (${cert.sans.length})`) },
            { type: "spacer" },
            {
              type: "button",
              icon: "copy",
              variant: "ghost",
              tooltip: tr("复制全部 SAN", "Copy all SANs"),
              on: { press: { action: "copyText", payload: { text: sanText, label: "SAN" } } }
            }
          ]
        },
        {
          type: "text",
          size: "xs",
          selectable: true,
          text: sanText,
          style: { mono: true }
        }
      ]
    });
  }

  cards.push({
    type: "col",
    gap: "xs",
    style: cardStyle(),
    children: [
      {
        type: "row",
        align: "center",
        children: [
          { type: "text", size: "xs", weight: "semibold", text: tr("主体与颁发者", "Subject & Issuer") },
          { type: "spacer" },
          {
            type: "button",
            icon: "copy",
            variant: "ghost",
            tooltip: tr("复制 Subject DN", "Copy Subject DN"),
            on: { press: { action: "copyText", payload: { text: cert.subject.formatted, label: "Subject" } } }
          }
        ]
      },
      kvRow(tr("主体 Subject", "Subject"), cert.subject.formatted || "-"),
      kvRow(tr("颁发者 Issuer", "Issuer"), cert.issuer.formatted || "-")
    ]
  });

  const techChildren = [
    { type: "text", size: "xs", weight: "semibold", text: tr("公钥与技术详情", "Key & Details") },
    kvRow(tr("版本", "Version"), `X.509 v${cert.version}`),
    kvRow(tr("序列号", "Serial"), cert.serialNumber, "Serial"),
    kvRow(tr("公钥", "Public Key"), formatPublicKey(cert.publicKey)),
    kvRow(tr("签名算法", "Signature"), cert.signatureAlgorithm)
  ];
  if (cert.keyUsage.length > 0) techChildren.push(kvRow("Key Usage", cert.keyUsage.join(", ")));
  if (cert.extKeyUsage.length > 0) techChildren.push(kvRow("Ext Key Usage", cert.extKeyUsage.join(", ")));
  if (cert.ski) techChildren.push(kvRow("SKI", cert.ski, "SKI"));
  if (cert.aki) techChildren.push(kvRow("AKI", cert.aki, "AKI"));
  cards.push({ type: "col", gap: "xs", style: cardStyle(), children: techChildren });

  cards.push({
    type: "col",
    gap: "xs",
    style: cardStyle(),
    children: [
      { type: "text", size: "xs", weight: "semibold", text: tr("指纹", "Fingerprints") },
      kvRow("SHA-256", cert.fingerprints.sha256, "SHA-256"),
      kvRow("SHA-1", cert.fingerprints.sha1, "SHA-1")
    ]
  });

  return cards;
}

function buildCertSelectOptions(certs) {
  return (certs || []).map((c, idx) => ({
    value: String(idx),
    label: `#${idx + 1} ${certDisplayTitle(c, idx)}`
  }));
}

function buildFooterText(certs, sourceLabel) {
  if (!certs || certs.length === 0) {
    return tr("纯离线解析，不上传任何证书数据", "100% offline parsing; certificates never leave your device");
  }
  const countTxt = certs.length > 1
    ? tr(`共 ${certs.length} 张证书`, `${certs.length} certificates`)
    : tr("1 张证书", "1 certificate");
  return sourceLabel ? `${sourceLabel} · ${countTxt}` : countTxt;
}

function buildDoc(initPem, initCerts, initError, sourceLabel) {
  const certs = Array.isArray(initCerts) ? initCerts : [];
  const pem = String(initPem || "");
  const err = String(initError || "");
  const src = String(sourceLabel || "");
  return {
    title: tr("证书解码器", "Certificate Decoder"),
    icon: CERT_ICON_SVG,
    width: 620,
    maxHeight: 660,
    window: {
      closeOnBlur: false,
      alwaysOnTop: true,
      movable: true,
      resizable: true,
      minWidth: 500,
      minHeight: 420,
      showCopy: false,
      showPin: true,
      rememberPosition: "cert-decoder"
    },
    on: {
      fileDrop: { action: "onDrop" },
      paste: { action: "onPaste" }
    },
    state: {
      certs,
      activeIdx: 0,
      sourceLabel: src,
      pem
    },
    header: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "button",
          id: "btnOpenFile",
          icon: "folder",
          label: tr("打开证书文件", "Open Certificate"),
          variant: "secondary",
          on: { press: { action: "openFile" } }
        },
        {
          type: "button",
          id: "btnPaste",
          icon: "clipboard",
          label: tr("粘贴 PEM", "Paste PEM"),
          variant: "secondary",
          on: { press: { action: "pastePem" } }
        },
        {
          type: "button",
          id: "btnClear",
          icon: "trash",
          variant: "ghost",
          tooltip: tr("清空", "Clear"),
          on: { press: { action: "clearAll" } }
        },
        { type: "spacer" },
        {
          type: "select",
          id: "certSelect",
          value: "0",
          hidden: certs.length <= 1,
          style: { width: 220 },
          options: certs.length > 1 ? buildCertSelectOptions(certs) : [{ value: "0", label: "#1" }],
          on: { change: { action: "selectCert" } }
        }
      ]
    },
    blocks: [
      {
        type: "input",
        id: "pemInput",
        multiline: true,
        value: pem,
        placeholder: tr("粘贴 -----BEGIN CERTIFICATE----- ... 或 Base64 DER 证书内容…", "Paste -----BEGIN CERTIFICATE----- ... or Base64 DER…"),
        style: { height: 76, mono: true },
        on: { change: { action: "onPemChange", debounceMs: 180 } }
      },
      {
        type: "scroll",
        id: "resultScroll",
        maxHeight: 420,
        gap: "xs",
        children: buildResultChildren(certs, 0, err)
      }
    ],
    footer: {
      type: "row",
      gap: "xs",
      align: "center",
      children: [
        {
          type: "text",
          id: "summaryText",
          size: "xs",
          tone: "muted",
          text: buildFooterText(certs, src)
        },
        { type: "spacer" },
        {
          type: "button",
          id: "btnCopySummary",
          icon: "copy",
          label: tr("复制完整摘要", "Copy Summary"),
          variant: "primary",
          disabled: certs.length === 0,
          on: { press: { action: "copySummary" } }
        }
      ]
    }
  };
}

function commitDecoded(certs, activeIdx, errorMsg, pem, sourceLabel, patchPem) {
  const safeIdx = certs.length > 0 ? Math.min(Math.max(0, activeIdx), certs.length - 1) : 0;
  const ops = [
    {
      op: "setState",
      value: { certs, activeIdx: safeIdx, sourceLabel: sourceLabel || "", pem: pem || "" },
      merge: true
    },
    {
      op: "patchNode",
      id: "certSelect",
      patch: {
        hidden: certs.length <= 1,
        value: String(safeIdx),
        options: certs.length > 1 ? buildCertSelectOptions(certs) : [{ value: "0", label: "#1" }]
      }
    },
    {
      op: "replaceChildren",
      id: "resultScroll",
      children: buildResultChildren(certs, safeIdx, errorMsg)
    },
    {
      op: "patchNode",
      id: "summaryText",
      patch: { text: buildFooterText(certs, sourceLabel) }
    },
    {
      op: "patchNode",
      id: "btnCopySummary",
      patch: { disabled: certs.length === 0 }
    }
  ];
  if (patchPem) {
    ops.push({ op: "patchNode", id: "pemInput", patch: { value: pem || "" } });
  }
  mioclip.patchUI(ops, { mode: "atomic" });
}

function loadCertFromFile(filePath) {
  const st = mioclip.fs.stat(filePath);
  if (!st || !st.exists || !st.isFile) {
    throw new Error(tr("文件不存在或不是普通文件", "File does not exist or is not a regular file"));
  }
  if ((Number(st.size) || 0) > MAX_CERT_FILE_BYTES) {
    throw new Error(tr("证书文件超过 1 MB 上限", "Certificate file exceeds 1 MB limit"));
  }
  const b64 = mioclip.fs.readBase64(filePath);
  const bytes = base64ToBytes(b64);
  const certs = parseCertificatesFromBytes(bytes);
  const isBinaryDer = bytes[0] === 0x30;
  const pemText = isBinaryDer ? "" : decodeUtf8(bytes, 0, bytes.length);
  commitDecoded(certs, 0, "", pemText, baseName(filePath), true);
  mioclip.toast(tr(`已解析 ${certs.length} 张证书`, `Decoded ${certs.length} certificate(s)`));
}

function decodeTextAndCommit(raw, sourceLabel, patchPem) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    commitDecoded([], 0, "", "", "", patchPem);
    return;
  }
  try {
    const certs = parseCertificatesFromInput(trimmed);
    commitDecoded(certs, 0, "", trimmed, sourceLabel, patchPem);
  } catch (err) {
    commitDecoded([], 0, String((err && err.message) || err), trimmed, sourceLabel, patchPem);
  }
}

module.exports = {
  commands: {
    open() {
      return buildDoc("", [], "", "");
    }
  },

  actions(input) {
    const text = input && typeof input.text === "string" ? input.text : "";
    if (text.indexOf("-----BEGIN CERTIFICATE-----") < 0) return [];
    return [
      {
        title: tr("解码证书", "Decode Certificate"),
        icon: CERT_ICON_SVG,
        code() {
          try {
            const certs = parseCertificatesFromInput(text);
            mioclip.showUI(buildDoc(text.trim(), certs, "", tr("选区", "Selection")));
          } catch (err) {
            mioclip.showUI(buildDoc(text.trim(), [], String((err && err.message) || err), tr("选区", "Selection")));
          }
        }
      }
    ];
  },

  async onUIAction(ev) {
    if (!ev) return;
    const action = String(ev.action || "");
    const state = ev.state && typeof ev.state === "object" ? ev.state : {};
    const certs = Array.isArray(state.certs) ? state.certs : [];
    const activeIdx = Number(state.activeIdx) || 0;
    const sourceLabel = String(state.sourceLabel || "");
    const pem = String(state.pem || "");

    if (action === "onPemChange") {
      decodeTextAndCommit(ev.value != null ? ev.value : "", tr("输入", "Input"), false);
      return;
    }

    if (action === "pastePem") {
      const clip = String(mioclip.clipboard.read() || "");
      decodeTextAndCommit(clip, tr("剪贴板", "Clipboard"), true);
      return;
    }

    if (action === "openFile") {
      const picked = await mioclip.dialog.openFile({
        title: tr("选择证书文件", "Select Certificate File"),
        filters: [{ name: "Certificates", extensions: ["pem", "crt", "cer", "der"] }]
      });
      if (!picked) return;
      try {
        loadCertFromFile(String(Array.isArray(picked) ? picked[0] : picked));
      } catch (err) {
        commitDecoded([], 0, String((err && err.message) || err), "", "", false);
      }
      return;
    }

    if (action === "onDrop") {
      const items = ev.value && Array.isArray(ev.value.items) ? ev.value.items : [];
      const first = items.find((it) => it && it.path && !it.isDir);
      if (!first) return;
      try {
        loadCertFromFile(String(first.path));
      } catch (err) {
        commitDecoded([], 0, String((err && err.message) || err), "", "", false);
      }
      return;
    }

    if (action === "onPaste") {
      const p = ev.value;
      if (!p || typeof p !== "object") return;
      if (p.kind === "files" && Array.isArray(p.items) && p.items[0] && p.items[0].path) {
        try {
          loadCertFromFile(String(p.items[0].path));
        } catch (err) {
          commitDecoded([], 0, String((err && err.message) || err), "", "", false);
        }
        return;
      }
      if (p.kind === "text") {
        decodeTextAndCommit(String(p.text || ""), tr("剪贴板", "Clipboard"), true);
      }
      return;
    }

    if (action === "selectCert") {
      const nextIdx = Number(ev.value) || 0;
      commitDecoded(certs, nextIdx, "", pem, sourceLabel, false);
      return;
    }

    if (action === "clearAll") {
      commitDecoded([], 0, "", "", "", true);
      return;
    }

    if (action === "copyText") {
      const payload = ev.payload && typeof ev.payload === "object" ? ev.payload : {};
      const val = String(payload.text || "");
      const label = String(payload.label || "");
      if (val && mioclip.clipboard.write(val)) {
        mioclip.toast(tr(`已复制 ${label}`, `Copied ${label}`));
      }
      return;
    }

    if (action === "copySummary") {
      if (certs.length === 0) return;
      const cert = certs[Math.min(Math.max(0, activeIdx), certs.length - 1)];
      if (mioclip.clipboard.write(formatCertSummary(cert))) {
        mioclip.toast(tr("已复制证书摘要", "Copied certificate summary"));
      }
    }
  },

  _test: {
    base64ToBytes,
    bytesToHex,
    sha256Bytes,
    sha1Bytes,
    parseSingleX509Der,
    parseCertificatesFromInput,
    parseCertificatesFromBytes,
    formatCertSummary,
    buildDoc
  }
};
