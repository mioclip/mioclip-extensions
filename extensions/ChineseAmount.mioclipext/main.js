function sectionToZh(sec, digits, units) {
  let out = "";
  let zero = false;
  for (let i = 3; i >= 0; i--) {
    const div = Math.pow(10, i);
    const d = Math.floor(sec / div) % 10;
    if (d === 0) {
      if (out) zero = true;
    } else {
      if (zero) {
        out += "零";
        zero = false;
      }
      out += digits[d] + units[i];
    }
  }
  return out;
}

exports.actions = function (input) {
  const raw = String((input && input.text) || "").trim().replace(/[¥￥,\s]/g, "");
  const num = Number(raw);
  if (!Number.isFinite(num) || Math.abs(num) >= 1e12) {
    return [];
  }
  const digits = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"];
  const units = ["", "拾", "佰", "仟"];
  const bigUnits = ["", "万", "亿"];
  const neg = num < 0;
  const centsTotal = Math.round(Math.abs(num) * 100);
  const yuan = Math.floor(centsTotal / 100);
  const jiao = Math.floor((centsTotal % 100) / 10);
  const fen = centsTotal % 10;

  let res = "";
  if (yuan === 0) {
    res = "零元";
  } else {
    let n = yuan;
    let idx = 0;
    let needZero = false;
    while (n > 0) {
      const sec = n % 10000;
      if (sec === 0) {
        needZero = !!res;
      } else {
        let s = sectionToZh(sec, digits, units);
        if (needZero && res) s += "零";
        if (sec < 1000 && Math.floor(n / 10000) > 0) s = "零" + s;
        res = s + bigUnits[idx] + res;
        needZero = false;
      }
      n = Math.floor(n / 10000);
      idx++;
    }
    res = res.replace(/零+/g, "零").replace(/零$/, "") + "元";
  }
  if (jiao === 0 && fen === 0) {
    res += "整";
  } else {
    if (jiao > 0) res += digits[jiao] + "角";
    else if (yuan > 0) res += "零";
    if (fen > 0) res += digits[fen] + "分";
  }
  const upper = (neg ? "负" : "") + res;
  return [
    {
      title: "人民币大写",
      icon: "text:壹",
      submenu: [
        { title: `复制：${upper}`, icon: "copy", code: () => mioclip.copyText(upper) },
        { title: `粘贴：${upper}`, icon: "paste", code: () => mioclip.pasteText(upper) }
      ]
    }
  ];
};
