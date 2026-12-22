// Pure-JS offline 5-field Cron explainer & next-runs calculator.
const ALIASES = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *"
};

const DOW_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseField(expr, min, max, isDow) {
  const values = new Set();
  const parts = expr.split(",");
  for (const part of parts) {
    const stepSplit = part.split("/");
    if (stepSplit.length > 2) return null;
    const rangeStr = stepSplit[0];
    const step = stepSplit.length === 2 ? Number(stepSplit[1]) : 1;
    if (!Number.isInteger(step) || step <= 0) return null;

    let start, end;
    if (rangeStr === "*") {
      start = min;
      end = max;
    } else if (rangeStr.includes("-")) {
      const bounds = rangeStr.split("-");
      if (bounds.length !== 2) return null;
      start = Number(bounds[0]);
      end = Number(bounds[1]);
    } else {
      start = Number(rangeStr);
      end = stepSplit.length === 2 ? max : start;
    }
    if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
    if (isDow && start === 7) start = 0;
    if (isDow && end === 7) end = 6;
    if (start < min || end > max || start > end) return null;
    for (let v = start; v <= end; v += step) {
      values.add(isDow && v === 7 ? 0 : v);
    }
  }
  return values;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function fmtLocal(d) {
  const dow = DOW_ZH[d.getDay()];
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())} (${dow})`;
}

function describe(fields, isZh) {
  const [m, h, dom, mon, dow] = fields;
  const parts = [];

  if (m === "*" && h === "*") {
    parts.push(isZh ? "每分钟" : "Every minute");
  } else if (/^\*\/(\d+)$/.test(m) && h === "*") {
    const n = m.slice(2);
    parts.push(isZh ? `每 ${n} 分钟` : `Every ${n} minutes`);
  } else if (/^\d+$/.test(m) && h === "*") {
    parts.push(isZh ? `每小时的第 ${m} 分钟` : `At minute ${m} of every hour`);
  } else if (/^\d+$/.test(m) && /^\*\/(\d+)$/.test(h)) {
    const n = h.slice(2);
    parts.push(isZh ? `每 ${n} 小时的第 ${m} 分钟` : `At minute ${m} past every ${n} hours`);
  } else if (/^\d+$/.test(m) && /^\d+$/.test(h)) {
    parts.push(isZh ? `每天 ${pad2(Number(h))}:${pad2(Number(m))}` : `At ${pad2(Number(h))}:${pad2(Number(m))}`);
  } else {
    parts.push(isZh ? `分钟 [${m}] · 小时 [${h}]` : `Minute [${m}] · Hour [${h}]`);
  }

  if (dom !== "*") {
    parts.push(isZh ? `每月 ${dom} 日` : `on day ${dom} of the month`);
  }
  if (mon !== "*") {
    parts.push(isZh ? `${mon} 月` : `in month ${mon}`);
  }
  if (dow !== "*") {
    const names = isZh ? DOW_ZH : DOW_EN;
    if (dow === "1-5") parts.push(isZh ? "工作日 (周一至周五)" : "Mon–Fri");
    else if (dow === "0,6" || dow === "6,0") parts.push(isZh ? "周末" : "weekends");
    else if (/^[0-7]$/.test(dow)) parts.push(names[Number(dow) % 7]);
    else parts.push(isZh ? `星期 [${dow}]` : `on weekday [${dow}]`);
  }
  return parts.join(" · ");
}

function nextRuns(parsed, count) {
  const results = [];
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const [mSet, hSet, domSet, monSet, dowSet] = parsed;
  const maxIter = 525600 * 2; // Up to 2 years of minutes
  for (let i = 0; i < maxIter && results.length < count; i++) {
    if (!monSet.has(d.getMonth() + 1)) {
      d.setMonth(d.getMonth() + 1, 1);
      d.setHours(0, 0, 0, 0);
      continue;
    }
    if (!domSet.has(d.getDate()) || !dowSet.has(d.getDay())) {
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
      continue;
    }
    if (!hSet.has(d.getHours())) {
      d.setHours(d.getHours() + 1, 0, 0, 0);
      continue;
    }
    if (!mSet.has(d.getMinutes())) {
      d.setMinutes(d.getMinutes() + 1);
      continue;
    }
    results.push(new Date(d.getTime()));
    d.setMinutes(d.getMinutes() + 1);
  }
  return results;
}

const raw = (mioclip.input.text || "").trim();
const isZh = String(mioclip.context.language || "").toLowerCase().startsWith("zh");
const normalized = ALIASES[raw.toLowerCase()] || raw;
const fields = normalized.split(/\s+/);

if (fields.length !== 5) {
  mioclip.showFailure(isZh ? "仅支持标准 5 段 Cron 表达式" : "Only standard 5-field cron expressions are supported");
} else {
  const mSet = parseField(fields[0], 0, 59, false);
  const hSet = parseField(fields[1], 0, 23, false);
  const domSet = parseField(fields[2], 1, 31, false);
  const monSet = parseField(fields[3], 1, 12, false);
  const dowSet = parseField(fields[4], 0, 7, true);
  if (!mSet || !hSet || !domSet || !monSet || !dowSet) {
    mioclip.showFailure(isZh ? "Cron 表达式格式无效或取值越界" : "Invalid cron expression or value out of range");
  } else {
    const desc = describe(fields, isZh);
    const runs = nextRuns([mSet, hSet, domSet, monSet, dowSet], 5);
    const lines = [
      `${raw}${raw.startsWith("@") ? `  (${normalized})` : ""}`,
      desc,
      "",
      isZh ? "接下来 5 次触发：" : "Next 5 runs:"
    ];
    for (const r of runs) lines.push(`• ${fmtLocal(r)}`);
    mioclip.showText(lines.join("\n"), { preview: true });
  }
}
