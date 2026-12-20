const GREEK = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ",
  tau: "τ", upsilon: "υ", phi: "φ", varphi: "ϕ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π",
  Sigma: "Σ", Upsilon: "Υ", Phi: "Φ", Psi: "Ψ", Omega: "Ω"
};

const OPS = {
  pm: "±", mp: "∓", times: "×", div: "÷", cdot: "·", ast: "∗",
  le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈",
  equiv: "≡", propto: "∝", sim: "∼", infty: "∞", partial: "∂", nabla: "∇",
  to: "→", rightarrow: "→", leftarrow: "←", leftrightarrow: "↔",
  Rightarrow: "⇒", Leftarrow: "⇐", Leftrightarrow: "⇔", mapsto: "↦",
  in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", superset: "⊃", supseteq: "⊇",
  cup: "∪", cap: "∩", emptyset: "∅", forall: "∀", exists: "∃",
  sum: "∑", prod: "∏", int: "∫", iint: "∬", oint: "∮",
  ldots: "…", cdots: "⋯", vdots: "⋮", ddots: "⋱", deg: "°", angle: "∠",
  perp: "⊥", parallel: "∥", therefore: "∴", because: "∵",
  sin: "sin", cos: "cos", tan: "tan", cot: "cot", sec: "sec", csc: "csc",
  log: "log", ln: "ln", exp: "exp", lim: "lim", max: "max", min: "min"
};

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function stripDelims(raw) {
  let s = raw.trim();
  if (s.startsWith("$$") && s.endsWith("$$") && s.length >= 4) return s.slice(2, -2).trim();
  if (s.startsWith("\\[") && s.endsWith("\\]") && s.length >= 4) return s.slice(2, -2).trim();
  if (s.startsWith("\\(") && s.endsWith("\\)") && s.length >= 4) return s.slice(2, -2).trim();
  if (s.startsWith("$") && s.endsWith("$") && s.length >= 2) return s.slice(1, -1).trim();
  return s;
}

function parseLatex(src) {
  let i = 0;
  function skipWs() { while (i < src.length && /\s/.test(src[i])) i++; }
  function readGroupRaw() {
    skipWs();
    if (src[i] === "{") {
      let depth = 0, start = ++i;
      while (i < src.length) {
        if (src[i] === "{") depth++;
        else if (src[i] === "}") { if (depth === 0) return src.slice(start, i++); depth--; }
        i++;
      }
      return src.slice(start);
    }
    if (src[i] === "\\") {
      let start = i++;
      while (i < src.length && /[a-zA-Z]/.test(src[i])) i++;
      return src.slice(start, i);
    }
    return i < src.length ? src[i++] : "";
  }
  function parseAtom() {
    skipWs();
    if (i >= src.length) return null;
    const ch = src[i];
    if (ch === "}") return null;
    if (ch === "{") {
      i++;
      const inner = parseExpr("}");
      if (src[i] === "}") i++;
      return `<mrow>${inner}</mrow>`;
    }
    if (ch === "\\") {
      i++;
      if (i < src.length && !/[a-zA-Z]/.test(src[i])) {
        const sym = src[i++];
        if (sym === "{" || sym === "}") return `<mo>${esc(sym)}</mo>`;
        if (sym === "," || sym === ";" || sym === " ") return `<mspace width="0.2em"/>`;
        if (sym === "\\") return `<mo linebreak="newline"/>`;
        return `<mo>${esc(sym)}</mo>`;
      }
      let cmd = "";
      while (i < src.length && /[a-zA-Z]/.test(src[i])) cmd += src[i++];
      if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac") {
        const num = parseAtom() || "<mrow/>";
        const den = parseAtom() || "<mrow/>";
        return `<mfrac>${num}${den}</mfrac>`;
      }
      if (cmd === "sqrt") {
        skipWs();
        if (src[i] === "[") {
          const end = src.indexOf("]", i);
          const idx = end > i ? parseLatex(src.slice(i + 1, end)) : "";
          i = end > i ? end + 1 : i + 1;
          const body = parseAtom() || "<mrow/>";
          return `<mroot>${body}<mrow>${idx}</mrow></mroot>`;
        }
        return `<msqrt>${parseAtom() || "<mrow/>"}</msqrt>`;
      }
      if (cmd === "text" || cmd === "mathrm" || cmd === "operatorname") {
        return `<mtext>${esc(readGroupRaw())}</mtext>`;
      }
      if (cmd === "mathbf" || cmd === "boldsymbol") {
        const raw = readGroupRaw();
        return `<mi mathvariant="bold">${esc(raw)}</mi>`;
      }
      if (cmd === "left" || cmd === "right") {
        skipWs();
        if (src[i] === ".") { i++; return ""; }
        if (src[i] === "\\") { i++; const c = src[i++] || ""; return `<mo>${esc(c)}</mo>`; }
        return i < src.length ? `<mo>${esc(src[i++])}</mo>` : "";
      }
      if (GREEK[cmd]) return `<mi>${GREEK[cmd]}</mi>`;
      if (OPS[cmd]) {
        const tag = /^[a-z]+$/.test(OPS[cmd]) ? "mi" : "mo";
        return `<${tag}>${esc(OPS[cmd])}</${tag}>`;
      }
      return `<mi>${esc(cmd)}</mi>`;
    }
    if (/[0-9]/.test(ch)) {
      let num = "";
      while (i < src.length && /[0-9.]/.test(src[i])) num += src[i++];
      return `<mn>${num}</mn>`;
    }
    if (/[a-zA-Z]/.test(ch)) {
      i++;
      return `<mi>${ch}</mi>`;
    }
    i++;
    return `<mo>${esc(ch)}</mo>`;
  }
  function parseScripted() {
    let base = parseAtom();
    if (base == null) return null;
    let sub = null, sup = null;
    while (true) {
      skipWs();
      if (src[i] === "_") { i++; sub = parseAtom() || "<mrow/>"; }
      else if (src[i] === "^") { i++; sup = parseAtom() || "<mrow/>"; }
      else break;
    }
    if (sub && sup) return `<msubsup>${base}${sub}${sup}</msubsup>`;
    if (sub) return `<msub>${base}${sub}</msub>`;
    if (sup) return `<msup>${base}${sup}</msup>`;
    return base;
  }
  function parseExpr(stopChar) {
    const parts = [];
    while (i < src.length) {
      skipWs();
      if (stopChar && src[i] === stopChar) break;
      const node = parseScripted();
      if (node == null) break;
      if (node) parts.push(node);
    }
    return parts.join("");
  }
  return parseExpr(null);
}

const raw = String((mioclip.input && mioclip.input.text) || "").trim();
if (!raw) return;
const inner = stripDelims(raw);
const mathml = `<math xmlns="http://www.w3.org/1998/Math/MathML" display="inline"><mrow>${parseLatex(inner)}</mrow></math>`;
const mode = String((mioclip.options && mioclip.options.mode) || "copy").trim() === "paste" ? "paste" : "copy";
if (mode === "paste") {
  mioclip.pasteText(mathml);
} else {
  mioclip.copyText(mathml);
  mioclip.showSuccess();
}
