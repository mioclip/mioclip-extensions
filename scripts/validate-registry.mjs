import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

export const ALLOWED_CATEGORIES = [
  "translation",
  "search_ai",
  "text_tools",
  "developer",
  "shopping",
];

export const OFFICIAL_ID_PREFIX = "com.mioclip.extension.";
export const IDENTIFIER_RE = /^[a-z0-9-]+(\.[a-z0-9-]+){2,}$/;
export const SEMVER_RE =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export const SHA256_RE = /^[0-9a-f]{64}$/;
export const MAX_PACKAGE_BYTES = 10 * 1024 * 1024;
export const FETCH_TIMEOUT_MS = 30_000;

function loadDeps() {
  const nodePathDirs = String(process.env.NODE_PATH || "")
    .split(path.delimiter)
    .map((p) => p.trim())
    .filter(Boolean);
  const bases = [
    path.join(REPO_ROOT, "package.json"),
    path.resolve(REPO_ROOT, "../mioclip.github.io/package.json"),
    ...nodePathDirs.map((dir) => path.join(dir, "__anchor__.js")),
    import.meta.url,
  ];
  let lastErr;
  for (const base of bases) {
    try {
      const req = createRequire(base);
      const YAML = req("yaml");
      const JSZip = req("jszip");
      return { YAML, JSZip };
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(
    `Could not resolve dependencies 'yaml' and 'jszip'. Install them locally, set NODE_PATH, or ensure ../mioclip.github.io/node_modules exists. (${lastErr ? lastErr.message : ""})`
  );
}

function isLoopbackHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  return h === "127.0.0.1" || h === "localhost" || h === "::1" || h === "[::1]";
}

export function isAllowedHttpsUrl(raw, { allowLoopbackHttp = false } = {}) {
  let u;
  try {
    u = new URL(String(raw || "").trim());
  } catch (_) {
    return { ok: false, reason: `invalid URL: ${raw}` };
  }
  const schemeOk =
    u.protocol === "https:" ||
    (allowLoopbackHttp && u.protocol === "http:" && isLoopbackHost(u.hostname));
  if (!schemeOk) {
    return { ok: false, reason: `URL must use https:// (got ${u.protocol})` };
  }
  if (u.username || u.password) {
    return { ok: false, reason: "URL must not contain credentials" };
  }
  if (u.hash) {
    return { ok: false, reason: "URL must not contain a #fragment" };
  }
  return { ok: true, url: u };
}

export function isFloatingUrl(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const pathname = urlObj.pathname;

  if (/\/releases\/latest\/download\//i.test(pathname)) {
    return "must not use floating /releases/latest/download/ URL; pin a version tag";
  }
  if (
    host === "raw.githubusercontent.com" &&
    /^\/[^/]+\/[^/]+\/(?:main|master)\//i.test(pathname)
  ) {
    return "must not use floating raw.githubusercontent.com branch URL (main/master); pin a release tag or commit SHA";
  }
  if (
    host === "github.com" &&
    /^\/[^/]+\/[^/]+\/raw\/(?:main|master)\//i.test(pathname)
  ) {
    return "must not use floating github.com /raw/(main|master)/ URL; pin a release tag or commit SHA";
  }
  if (host === "github.com" && /^\/[^/]+\/[^/]+\/blob\//i.test(pathname)) {
    return "must not use github.com /blob/ HTML page URL; use a direct release asset URL";
  }
  return null;
}

export function isSafeZipEntryPath(entryPath) {
  const raw = String(entryPath || "");
  if (!raw) return false;
  if (raw.startsWith("/") || raw.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(raw)) return false;
  const parts = raw.replace(/\\/g, "/").split("/");
  if (parts.some((p) => p === "..")) return false;
  return true;
}

export function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function listManifestFiles(registryDir) {
  if (!fs.existsSync(registryDir)) return [];
  return fs
    .readdirSync(registryDir, { withFileTypes: true })
    .filter((entry) => {
      if (!entry.isFile()) return false;
      const name = entry.name;
      if (name.startsWith(".") || name.startsWith("_")) return false;
      if (!name.endsWith(".yaml")) return false;
      return true;
    })
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export function collectOfficialIds(extensionsDir, YAML) {
  const ids = new Set();
  if (!extensionsDir || !fs.existsSync(extensionsDir)) return ids;
  for (const entry of fs.readdirSync(extensionsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.endsWith(".mioclipext")) continue;
    const cfgPath = path.join(extensionsDir, entry.name, "Config.yaml");
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const parsed = YAML.parse(fs.readFileSync(cfgPath, "utf8"));
      if (parsed && typeof parsed.identifier === "string" && parsed.identifier.trim()) {
        ids.add(parsed.identifier.trim());
      }
    } catch (_) {}
  }
  return ids;
}

export function validateManifestObject(
  manifest,
  fileName,
  { officialIds = new Set(), seenIds = new Set(), allowLoopbackHttp = false } = {}
) {
  const errors = [];
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return ["manifest must be a YAML object"];
  }

  const identifier =
    typeof manifest.identifier === "string" ? manifest.identifier.trim() : "";
  if (!identifier) {
    errors.push("missing required field: identifier");
  } else {
    if (!IDENTIFIER_RE.test(identifier)) {
      errors.push(
        `invalid identifier "${identifier}" (expected lowercase reverse-domain with >= 3 dot-separated segments)`
      );
    }
    if (identifier.startsWith(OFFICIAL_ID_PREFIX)) {
      errors.push(
        `identifier "${identifier}" uses reserved official prefix "${OFFICIAL_ID_PREFIX}"`
      );
    }
    if (fileName && fileName !== `${identifier}.yaml`) {
      errors.push(
        `filename "${fileName}" must match identifier "${identifier}.yaml"`
      );
    }
    if (officialIds.has(identifier)) {
      errors.push(
        `identifier "${identifier}" collides with an official extension`
      );
    }
    if (seenIds.has(identifier)) {
      errors.push(`duplicate registry identifier "${identifier}"`);
    }
  }

  const version =
    manifest.version == null ? "" : String(manifest.version).trim();
  if (!version) {
    errors.push("missing required field: version");
  } else if (!SEMVER_RE.test(version)) {
    errors.push(`invalid semver version "${version}"`);
  }

  const category =
    typeof manifest.category === "string" ? manifest.category.trim() : "";
  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.push(
      `invalid category "${category}" (allowed: ${ALLOWED_CATEGORIES.join(", ")})`
    );
  }

  const repo = typeof manifest.repo === "string" ? manifest.repo.trim() : "";
  if (!repo) {
    errors.push("missing required field: repo");
  } else {
    const res = isAllowedHttpsUrl(repo, { allowLoopbackHttp: false });
    if (!res.ok) errors.push(`invalid repo URL: ${res.reason}`);
  }

  if (manifest.homepage != null && String(manifest.homepage).trim() !== "") {
    const res = isAllowedHttpsUrl(String(manifest.homepage).trim(), {
      allowLoopbackHttp: false,
    });
    if (!res.ok) errors.push(`invalid homepage URL: ${res.reason}`);
  }

  const downloadUrl =
    typeof manifest.downloadUrl === "string" ? manifest.downloadUrl.trim() : "";
  if (!downloadUrl) {
    errors.push("missing required field: downloadUrl");
  } else {
    const res = isAllowedHttpsUrl(downloadUrl, { allowLoopbackHttp });
    if (!res.ok) {
      errors.push(`invalid downloadUrl: ${res.reason}`);
    } else {
      if (!res.url.pathname.toLowerCase().endsWith(".mioclipextz")) {
        errors.push(`downloadUrl must end with .mioclipextz (got "${res.url.pathname}")`);
      }
      const floatingErr = isFloatingUrl(res.url);
      if (floatingErr) {
        errors.push(`downloadUrl ${floatingErr}`);
      }
    }
  }

  const sha256 =
    typeof manifest.sha256 === "string" ? manifest.sha256.trim() : "";
  if (!sha256) {
    errors.push("missing required field: sha256");
  } else if (!SHA256_RE.test(sha256)) {
    errors.push(
      `invalid sha256 "${sha256}" (expected 64-char lowercase hex string)`
    );
  }

  return errors;
}

export async function validateArchiveBuffer(buffer, manifest, deps) {
  const { YAML, JSZip } = deps || loadDeps();
  const errors = [];

  if (!Buffer.isBuffer(buffer)) {
    buffer = Buffer.from(buffer);
  }
  if (buffer.length === 0) {
    return { errors: ["downloaded archive is empty"], config: null };
  }
  if (buffer.length > MAX_PACKAGE_BYTES) {
    return {
      errors: [
        `archive exceeds max size (${buffer.length} > ${MAX_PACKAGE_BYTES} bytes)`,
      ],
      config: null,
    };
  }

  const actualSha = sha256Hex(buffer);
  const expectedSha = String(manifest.sha256 || "").trim();
  if (actualSha !== expectedSha) {
    return {
      errors: [`sha256 mismatch: expected ${expectedSha}, got ${actualSha}`],
      config: null,
    };
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (err) {
    return {
      errors: [`failed to parse .mioclipextz zip archive: ${err.message}`],
      config: null,
    };
  }

  const entryNames = Object.keys(zip.files);
  for (const name of entryNames) {
    if (!isSafeZipEntryPath(name)) {
      errors.push(`unsafe zip entry path: "${name}"`);
    }
  }
  if (errors.length > 0) {
    return { errors, config: null };
  }

  const fileEntries = entryNames.filter((n) => !zip.files[n].dir);

  // Locate Config.yaml either at archive root or inside a single top-level *.mioclipext/ folder.
  let configEntryName = fileEntries.find(
    (n) => n.replace(/\\/g, "/") === "Config.yaml"
  );
  if (!configEntryName) {
    const nestedMatches = fileEntries.filter((n) => {
      const norm = n.replace(/\\/g, "/");
      return /^[^/]+\.mioclipext\/Config\.yaml$/i.test(norm);
    });
    if (nestedMatches.length === 1) {
      configEntryName = nestedMatches[0];
    } else if (nestedMatches.length > 1) {
      return {
        errors: [
          `archive contains multiple Config.yaml files: ${nestedMatches.join(", ")}`,
        ],
        config: null,
      };
    }
  }
  if (!configEntryName) {
    return {
      errors: [
        "archive missing Config.yaml (must be at root or inside a single <Name>.mioclipext/ directory)",
      ],
      config: null,
    };
  }

  const rawConfig = await zip.files[configEntryName].async("string");
  let config;
  try {
    config = YAML.parse(rawConfig);
  } catch (err) {
    return {
      errors: [`failed to parse ${configEntryName}: ${err.message}`],
      config: null,
    };
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { errors: [`${configEntryName} must be a YAML object`], config: null };
  }

  if (String(config.identifier || "").trim() !== String(manifest.identifier || "").trim()) {
    errors.push(
      `Config.yaml identifier "${config.identifier}" does not match manifest "${manifest.identifier}"`
    );
  }
  if (
    config.version == null ||
    String(config.version).trim() !== String(manifest.version).trim()
  ) {
    errors.push(
      `Config.yaml version "${config.version}" does not match manifest "${manifest.version}"`
    );
  }

  const hasName =
    (typeof config.name === "string" && config.name.trim() !== "") ||
    (config.name &&
      typeof config.name === "object" &&
      Object.values(config.name).some((v) => typeof v === "string" && v.trim() !== ""));
  if (!hasName) {
    errors.push("Config.yaml missing non-empty name");
  }

  const hasEntrypoint =
    (Array.isArray(config.actions) && config.actions.length > 0) ||
    Boolean(config.action) ||
    (Array.isArray(config.commands) && config.commands.length > 0) ||
    (typeof config.module === "string" && config.module.trim() !== "");
  if (!hasEntrypoint) {
    errors.push(
      "Config.yaml must declare at least one of: actions, commands, or module"
    );
  }

  // Enforce AGENTS.md Rule 2: never call api.github.com in extensions.
  for (const name of fileEntries) {
    if (!/\.(?:js|mjs|cjs)$/i.test(name)) continue;
    const src = await zip.files[name].async("string");
    if (src.includes("api.github.com")) {
      errors.push(`forbidden GitHub API reference (api.github.com) found in "${name}"`);
    }
  }

  return { errors, config, rawConfig: rawConfig.trim() };
}

export async function downloadArchive(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
    }
    const contentLength = Number(resp.headers.get("content-length") || 0);
    if (contentLength > MAX_PACKAGE_BYTES) {
      throw new Error(`content-length ${contentLength} exceeds max ${MAX_PACKAGE_BYTES}`);
    }
    const arrayBuf = await resp.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length > MAX_PACKAGE_BYTES) {
      throw new Error(`downloaded size ${buf.length} exceeds max ${MAX_PACKAGE_BYTES}`);
    }
    return buf;
  } finally {
    clearTimeout(timer);
  }
}

export async function validateRegistryDir({
  registryDir = path.join(REPO_ROOT, "registry"),
  extensionsDir = path.join(REPO_ROOT, "extensions"),
  allowLoopbackHttp = process.env.MIOCLIP_REGISTRY_ALLOW_HTTP_LOOPBACK === "1",
  fetchBuffer = downloadArchive,
} = {}) {
  const deps = loadDeps();
  const files = listManifestFiles(registryDir);
  if (files.length === 0) {
    return { ok: true, count: 0, results: [], errors: [] };
  }

  const officialIds = collectOfficialIds(extensionsDir, deps.YAML);
  const seenIds = new Set();
  const allErrors = [];
  const results = [];

  for (const fileName of files) {
    const fullPath = path.join(registryDir, fileName);
    let manifest;
    try {
      manifest = deps.YAML.parse(fs.readFileSync(fullPath, "utf8"));
    } catch (err) {
      allErrors.push(`${fileName}: YAML parse error: ${err.message}`);
      continue;
    }

    const schemaErrors = validateManifestObject(manifest, fileName, {
      officialIds,
      seenIds,
      allowLoopbackHttp,
    });
    if (manifest && typeof manifest.identifier === "string" && manifest.identifier.trim()) {
      seenIds.add(manifest.identifier.trim());
    }
    if (schemaErrors.length > 0) {
      for (const e of schemaErrors) allErrors.push(`${fileName}: ${e}`);
      continue;
    }

    let buffer;
    try {
      buffer = await fetchBuffer(manifest.downloadUrl.trim());
    } catch (err) {
      allErrors.push(`${fileName}: download failed (${manifest.downloadUrl}): ${err.message}`);
      continue;
    }

    const { errors: archiveErrors, config, rawConfig } =
      await validateArchiveBuffer(buffer, manifest, deps);
    if (archiveErrors.length > 0) {
      for (const e of archiveErrors) allErrors.push(`${fileName}: ${e}`);
      continue;
    }

    results.push({ fileName, manifest, config, rawConfig });
  }

  return {
    ok: allErrors.length === 0,
    count: files.length,
    results,
    errors: allErrors,
  };
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--registry" && argv[i + 1]) {
      opts.registryDir = path.resolve(argv[++i]);
    } else if (arg.startsWith("--registry=")) {
      opts.registryDir = path.resolve(arg.slice("--registry=".length));
    } else if (arg === "--extensions" && argv[i + 1]) {
      opts.extensionsDir = path.resolve(argv[++i]);
    } else if (arg.startsWith("--extensions=")) {
      opts.extensionsDir = path.resolve(arg.slice("--extensions=".length));
    }
  }
  return opts;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  const opts = parseCliArgs(process.argv.slice(2));
  validateRegistryDir(opts)
    .then((res) => {
      if (res.count === 0) {
        console.log("[OK] No external registry manifests found (0 files)");
        process.exit(0);
      }
      if (!res.ok) {
        console.error(`[FAIL] Registry validation failed (${res.errors.length} error(s)):`);
        for (const err of res.errors) {
          console.error(`  - ${err}`);
        }
        process.exit(1);
      }
      console.log(`[OK] Validated ${res.count} external registry manifest(s)`);
    })
    .catch((err) => {
      console.error(`[ERROR] ${err.message}`);
      process.exit(1);
    });
}
