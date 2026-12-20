function applyResult(val, mode) {
  if (mode === "paste") {
    mioclip.pasteText(val);
  } else {
    mioclip.copyText(val);
  }
}

exports.actions = function (input, options) {
  const raw = String((input && input.text) || "").trim().replace(/_/g, "");
  let n;
  try {
    n = BigInt(raw);
  } catch (e) {
    return [];
  }
  const mode = String((options && options.mode) || "copy").trim() === "paste" ? "paste" : "copy";
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const sign = neg ? "-" : "";
  const hex = `${sign}0x${abs.toString(16).toUpperCase()}`;
  const dec = `${n.toString(10)}`;
  const bin = `${sign}0b${abs.toString(2)}`;
  const oct = `${sign}0o${abs.toString(8)}`;
  return [
    {
      title: "进制转换",
      icon: "text:0x",
      submenu: [
        { title: `HEX ${hex}`, icon: `text:${hex}`, code: () => applyResult(hex, mode) },
        { title: `DEC ${dec}`, icon: `text:${dec}`, code: () => applyResult(dec, mode) },
        { title: `BIN ${bin}`, icon: `text:${bin}`, code: () => applyResult(bin, mode) },
        { title: `OCT ${oct}`, icon: `text:${oct}`, code: () => applyResult(oct, mode) }
      ]
    }
  ];
};
