// Pure-JS IPv4 CIDR subnet calculator (handles /0 through /32 safely using unsigned 32-bit math).
function ipToInt(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return null;
  }
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0);
}

function intToIp(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

function isPrivateIp(n) {
  const a = (n >>> 24) & 255;
  const b = (n >>> 16) & 255;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

function applyResult(val, mode) {
  if (mode === "paste") mioclip.pasteText(val);
  else mioclip.copyText(val);
}

exports.actions = function (input, options) {
  const raw = String((input && input.text) || "").trim();
  const m = raw.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/);
  if (!m) return [];
  const ip = ipToInt(m[1]);
  const prefix = Number(m[2]);
  if (ip === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return [];

  const mask = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);
  const wildcard = (~mask) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalAddrs = Math.pow(2, 32 - prefix);

  let hostRange, usableCount;
  if (prefix === 32) {
    hostRange = intToIp(network);
    usableCount = 1;
  } else if (prefix === 31) {
    hostRange = `${intToIp(network)} – ${intToIp(broadcast)}`;
    usableCount = 2;
  } else {
    hostRange = `${intToIp((network + 1) >>> 0)} – ${intToIp((broadcast - 1) >>> 0)}`;
    usableCount = totalAddrs - 2;
  }

  const netStr = `${intToIp(network)}/${prefix}`;
  const maskStr = intToIp(mask);
  const wildStr = intToIp(wildcard);
  const bcStr = intToIp(broadcast);
  const tag = isPrivateIp(network) ? "内网 (Private)" : "公网 (Public)";
  const mode = String((options && options.mode) || "copy").trim() === "paste" ? "paste" : "copy";

  return [
    {
      title: "子网计算",
      icon: "iconify:lucide:network",
      submenu: [
        { title: `网络  ${netStr}  [${tag}]`, icon: "text:NET", code: () => applyResult(netStr, mode) },
        { title: `范围  ${hostRange}`, icon: "text:RNG", code: () => applyResult(hostRange, mode) },
        { title: `掩码  ${maskStr}`, icon: "text:MSK", code: () => applyResult(maskStr, mode) },
        { title: `反掩  ${wildStr}`, icon: "text:WLD", code: () => applyResult(wildStr, mode) },
        { title: `广播  ${bcStr}`, icon: "text:BRD", code: () => applyResult(bcStr, mode) },
        { separator: true, title: `可用  ${usableCount.toLocaleString("en-US")} 台主机`, icon: "text:CNT", code: () => applyResult(String(usableCount), mode) }
      ]
    }
  ];
};
