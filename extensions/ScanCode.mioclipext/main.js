// Official MioClip Scan Code extension (offline QR & 1D barcode scanner).
// Supports: QR_CODE, CODE_128, EAN_13, EAN_8, UPC_A, CODE_39.

function isEn() {
  return String((mioclip.context && mioclip.context.language) || "")
    .toLowerCase()
    .startsWith("en");
}

function tr(zh, en) {
  return isEn() ? en : zh;
}

function isHttpUrl(s) {
  return /^https?:\/\/\S+$/i.test(String(s || "").trim());
}

function formatScanResult(codes) {
  if (!Array.isArray(codes) || codes.length === 0) return "";
  if (codes.length === 1) return String(codes[0].text || "");
  return codes
    .map((c) => `[${String((c && c.format) || "CODE")}] ${String((c && c.text) || "")}`)
    .join("\n");
}

function safeRemove(path) {
  if (!path) return;
  try {
    mioclip.fs.remove(String(path));
  } catch (_) {}
}

function presentCodes(codes, options) {
  const resultText = formatScanResult(codes);
  if (options && options.autoCopy) {
    mioclip.clipboard.write(resultText);
  }
  if (
    options &&
    options.autoOpenUrl &&
    codes.length === 1 &&
    isHttpUrl(resultText)
  ) {
    mioclip.openUrl(resultText.trim());
  }
  mioclip.showText(resultText, { preview: true });
}

function scanImagePath(imagePath, opts) {
  const scanOpts = {
    multiple: opts && typeof opts.multiple === "boolean" ? opts.multiple : true,
    tryHarder: opts && typeof opts.tryHarder === "boolean" ? opts.tryHarder : true
  };
  if (opts && Array.isArray(opts.formats) && opts.formats.length > 0) {
    scanOpts.formats = opts.formats;
  }
  const codes = mioclip.image.scanCodes(String(imagePath), scanOpts);
  return Array.isArray(codes) ? codes : [];
}

module.exports = {
  commands: {
    async scan(options) {
      let cap = null;
      try {
        cap = await mioclip.screen.captureRegion();
      } catch (err) {
        mioclip.toast(
          tr(`截图失败：${(err && err.message) || err}`, `Capture failed: ${(err && err.message) || err}`),
          "error"
        );
        return null;
      }
      if (!cap || !cap.path) return null;

      let codes = [];
      try {
        codes = scanImagePath(cap.path, { multiple: true, tryHarder: true });
      } catch (err) {
        mioclip.toast(
          tr(`识别失败：${(err && err.message) || err}`, `Scan failed: ${(err && err.message) || err}`),
          "error"
        );
        return null;
      } finally {
        safeRemove(cap.path);
      }

      if (codes.length === 0) {
        mioclip.toast(
          tr("未在截图中识别到二维码或条形码", "No QR code or barcode detected"),
          "warning"
        );
        return null;
      }

      presentCodes(codes, options);
      return null;
    }
  },

  services: {
    "scan.image"(payload, options) {
      const p = payload && typeof payload === "object" ? payload : {};
      const imagePath = String(p.imagePath || "").trim();
      const isCallMode = !!(mioclip.context && mioclip.context.serviceMode === "call");
      if (!imagePath) {
        if (isCallMode) return { codes: [] };
        mioclip.toast(tr("缺少图片路径", "Missing imagePath"), "error");
        return null;
      }
      const codes = scanImagePath(imagePath, p);
      if (isCallMode) return { codes };
      if (codes.length === 0) {
        mioclip.toast(
          tr("未在图片中识别到二维码或条形码", "No QR code or barcode detected"),
          "warning"
        );
        return null;
      }
      presentCodes(codes, options);
      return null;
    }
  }
};
