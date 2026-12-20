exports.actions = function (input, options) {
  const raw = String((input && input.text) || "").trim();
  const symMatch = raw.match(/^[¥$€£]/);
  const sym = symMatch ? symMatch[0] : "";
  const num = parseFloat(raw.replace(/[¥$€£,\s]/g, ""));
  if (!Number.isFinite(num)) {
    return [];
  }
  const rateNum = Number(options && options.rate);
  const ratePct = Number.isFinite(rateNum) && rateNum >= 0 ? rateNum : 13;
  const factor = 1 + ratePct / 100;
  const withTax = (num * factor).toFixed(2);
  const exclTax = (num / factor).toFixed(2);
  const taxDiffAdd = (num * (factor - 1)).toFixed(2);
  return [
    {
      title: "含税/去税计算",
      icon: "calculator",
      submenu: [
        { title: `含税 ${sym}${withTax}`, icon: `text:含税 ${sym}${withTax}`, code: () => mioclip.copyText(withTax) },
        { title: `税额 ${sym}${taxDiffAdd}`, icon: `text:税额 ${sym}${taxDiffAdd}`, code: () => mioclip.copyText(taxDiffAdd) },
        { title: `去税 ${sym}${exclTax}`, icon: `text:去税 ${sym}${exclTax}`, code: () => mioclip.copyText(exclTax) }
      ]
    }
  ];
};
