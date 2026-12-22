// Pure-JS deterministic UTC-offset timezone converter (zero ICU/Intl tz dependency).
const TZ_OFFSETS_MIN = {
  UTC: 0, GMT: 0,
  PST: -480, PDT: -420,
  MST: -420, MDT: -360,
  CST: -360, CDT: -300,
  EST: -300, EDT: -240,
  BST: 60, CET: 60, CEST: 120,
  IST: 330,
  SGT: 480, HKT: 480, BJT: 480,
  JST: 540, KST: 540,
  AEST: 600, AEDT: 660
};

const DISPLAY_ZONES = [
  { label: "北京", code: "BJT", offset: 480 },
  { label: "UTC", code: "UTC", offset: 0 },
  { label: "东京", code: "JST", offset: 540 },
  { label: "伦敦", code: "GMT", offset: 0 },
  { label: "美东", code: "EST", offset: -300 },
  { label: "美西", code: "PST", offset: -480 }
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function fmtWithOffset(utcMs, offsetMin, hasDate) {
  const d = new Date(utcMs + offsetMin * 60000);
  const hh = pad2(d.getUTCHours());
  const mm = pad2(d.getUTCMinutes());
  if (!hasDate) return `${hh}:${mm}`;
  const yyyy = d.getUTCFullYear();
  const mo = pad2(d.getUTCMonth() + 1);
  const dd = pad2(d.getUTCDate());
  return `${yyyy}-${mo}-${dd} ${hh}:${mm}`;
}

function parseInput(raw) {
  // 1) ISO-8601 with explicit Z or ±HH:MM
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i);
  if (iso) {
    const y = Number(iso[1]), mo = Number(iso[2]) - 1, d = Number(iso[3]);
    const h = Number(iso[4]), mi = Number(iso[5]), s = Number(iso[6] || 0);
    let offMin = 0;
    const z = iso[7].toUpperCase();
    if (z !== "Z") {
      const sign = z[0] === "-" ? -1 : 1;
      const clean = z.slice(1).replace(":", "");
      offMin = sign * (Number(clean.slice(0, 2)) * 60 + Number(clean.slice(2, 4)));
    }
    const utcMs = Date.UTC(y, mo, d, h, mi, s) - offMin * 60000;
    return { utcMs, hasDate: true };
  }

  // 2) Time + timezone abbreviation (e.g. "10:00 PST", "9am EST", "14:30 UTC")
  const tm = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?\s*(UTC|GMT|PST|PDT|MST|MDT|CST|CDT|EST|EDT|BST|CET|CEST|IST|SGT|HKT|JST|KST|AEST|AEDT)$/i);
  if (tm) {
    let h = Number(tm[1]);
    const mi = Number(tm[2] || 0);
    const ap = (tm[3] || "").toUpperCase();
    const tz = tm[4].toUpperCase();
    if (mi > 59) return null;
    if (ap === "PM" && h < 12) h += 12;
    else if (ap === "AM" && h === 12) h = 0;
    if (h > 23) return null;
    const offMin = TZ_OFFSETS_MIN[tz];
    if (typeof offMin !== "number") return null;
    const now = new Date();
    const utcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h, mi, 0) - offMin * 60000;
    return { utcMs, hasDate: false };
  }

  return null;
}

function applyResult(val, mode) {
  if (mode === "paste") mioclip.pasteText(val);
  else mioclip.copyText(val);
}

exports.actions = function (input, options) {
  const raw = String((input && input.text) || "").trim();
  const parsed = parseInput(raw);
  if (!parsed) return [];

  const mode = String((options && options.mode) || "copy").trim() === "paste" ? "paste" : "copy";
  const items = DISPLAY_ZONES.map((z) => {
    const val = `${fmtWithOffset(parsed.utcMs, z.offset, parsed.hasDate)} ${z.code}`;
    return {
      title: `${z.label}  ${val}`,
      icon: `text:${z.code}`,
      code: () => applyResult(val, mode)
    };
  });

  return [
    {
      title: "时区换算",
      icon: "iconify:lucide:clock-4",
      submenu: items
    }
  ];
};
