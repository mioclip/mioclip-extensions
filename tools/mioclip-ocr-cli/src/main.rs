use std::collections::HashMap;
use std::env;
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use oar_ocr::core::config::OrtSessionConfig;
use oar_ocr::prelude::*;
use oar_ocr::processors::BoundingBox;
use serde::{Deserialize, Serialize};

const DEFAULT_IDLE_SECS: u64 = 180;
const MIN_IDLE_SECS: u64 = 15;
const MAX_IDLE_SECS: u64 = 1800;
const MAX_HTTP_HEADER_BYTES: usize = 64 * 1024;
const MAX_HTTP_BODY_BYTES: usize = 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Preset {
    Auto,
    PpOcrV6,
    PpOcrV6Tiny,
    Default,
}

impl Preset {
    fn as_str(self) -> &'static str {
        match self {
            Preset::Auto => "auto",
            Preset::PpOcrV6 => "pp-ocrv6",
            Preset::PpOcrV6Tiny => "pp-ocrv6-tiny",
            Preset::Default => "default",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum OutputFormat {
    Json,
    Text,
}

#[derive(Debug, Clone)]
struct ModelSpec {
    models_dir: Option<PathBuf>,
    det: PathBuf,
    rec: PathBuf,
    keys: PathBuf,
    cls: Option<PathBuf>,
    preset: Preset,
    max_side_len: Option<u32>,
    threads: usize,
    score_thresh: Option<f32>,
    box_thresh: Option<f32>,
    do_angle: bool,
}

#[derive(Debug)]
struct Args {
    serve: bool,
    port_file: Option<PathBuf>,
    idle_secs: u64,
    token: Option<String>,
    models_dir: Option<PathBuf>,
    det: Option<PathBuf>,
    rec: Option<PathBuf>,
    keys: Option<PathBuf>,
    cls: Option<PathBuf>,
    image: Option<PathBuf>,
    preset: Preset,
    max_side_len: Option<u32>,
    threads: usize,
    score_thresh: Option<f32>,
    box_thresh: Option<f32>,
    do_angle: bool,
    format: OutputFormat,
}

#[derive(Debug, Serialize)]
struct OcrLineOut {
    #[serde(rename = "box")]
    quad: [[f32; 2]; 4],
    score: f32,
    text: String,
}

#[derive(Debug, Serialize)]
struct JsonResponse<T: Serialize> {
    code: u32,
    data: T,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ServeJsonResponse<T: Serialize> {
    code: u32,
    data: T,
    elapsed_ms: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct HealthResponse {
    ok: bool,
    version: &'static str,
    pid: u32,
    ready: bool,
    model_key: String,
}

#[derive(Debug, Serialize)]
struct PortFileInfo {
    port: u16,
    pid: u32,
    token: String,
    version: &'static str,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ServeOcrRequest {
    image: Option<String>,
    models_dir: Option<String>,
    det: Option<String>,
    rec: Option<String>,
    keys: Option<String>,
    cls: Option<String>,
    preset: Option<String>,
    max_side_len: Option<u32>,
    threads: Option<usize>,
    score_thresh: Option<f32>,
    box_thresh: Option<f32>,
    do_angle: Option<bool>,
}

#[derive(Debug, PartialEq, Eq)]
struct HttpRequest {
    method: String,
    path: String,
    headers: HashMap<String, String>,
    body: Vec<u8>,
}

fn default_threads() -> usize {
    std::thread::available_parallelism()
        .map(|n| n.get().clamp(4, 8))
        .unwrap_or(6)
}

fn print_help() {
    println!(
        "mioclip-ocr-cli {}\n\
         Standalone cross-platform OCR CLI wrapping oar-ocr (PP-OCRv3/v4/v5/v6 ONNX)\n\n\
         USAGE:\n\
         \x20 mioclip-ocr-cli --det <det.onnx> --rec <rec.onnx> --keys <dict.txt> --image <img.png> [OPTIONS]\n\
         \x20 mioclip-ocr-cli --serve [--det <det.onnx> --rec <rec.onnx> --keys <dict.txt>] [OPTIONS]\n\n\
         OPTIONS:\n\
         \x20 --models <dir>          Base directory for relative model paths\n\
         \x20 --det <path>            Text detection ONNX model path (required in one-shot mode)\n\
         \x20 --rec <path>            Text recognition ONNX model path (required in one-shot mode)\n\
         \x20 --keys <path>           Character dictionary file path (required in one-shot mode)\n\
         \x20 --cls <path>            Optional textline orientation ONNX model\n\
         \x20 --image, --imagePath    Input image path (required in one-shot mode)\n\
         \x20 --preset <mode>         auto | pp-ocrv6 | pp-ocrv6-tiny | default (default: auto)\n\
         \x20 --max-side-len, --maxSideLen <u32>   Max detection side length\n\
         \x20 --threads, --numThread <usize>       Intra-op thread count (default: clamp(4, 8))\n\
         \x20 --score-thresh <f32>    Override detection score threshold\n\
         \x20 --box-thresh <f32>      Override detection box threshold\n\
         \x20 --do-angle, --doAngle <0|1>          Enable line angle cls (default: 0)\n\
         \x20 --mostAngle <0|1>       Accepted for RapidOCR-json compatibility (ignored)\n\
         \x20 --ensureAscii <0|1>     Accepted for RapidOCR-json compatibility (ignored)\n\
         \x20 --format <json|text>    Output format (default: json)\n\
         \x20 --serve                 Run loopback HTTP warm daemon (auto-exits when idle)\n\
         \x20 --port-file <path>      Write server port/pid/token JSON to file (with --serve)\n\
         \x20 --idle-secs <u64>       Idle auto-exit seconds (default: {DEFAULT_IDLE_SECS}, range {MIN_IDLE_SECS}..={MAX_IDLE_SECS})\n\
         \x20 --token <str>           Auth token for POST /ocr and POST /shutdown (auto-generated if omitted)\n\
         \x20 -V, --version           Print version\n\
         \x20 -h, --help              Print help",
        env!("CARGO_PKG_VERSION")
    );
}

fn parse_bool_flag(raw: &str, name: &str) -> Result<bool, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "1" | "true" | "yes" | "on" => Ok(true),
        "0" | "false" | "no" | "off" => Ok(false),
        _ => Err(format!("invalid boolean value for {name}: {raw}")),
    }
}

fn parse_preset(val: &str) -> Result<Preset, String> {
    match val.trim().to_ascii_lowercase().as_str() {
        "auto" => Ok(Preset::Auto),
        "pp-ocrv6" | "ppocrv6" | "v6" => Ok(Preset::PpOcrV6),
        "pp-ocrv6-tiny" | "ppocrv6-tiny" | "v6-tiny" => Ok(Preset::PpOcrV6Tiny),
        "default" => Ok(Preset::Default),
        _ => Err(format!("invalid --preset value: {val}")),
    }
}

fn parse_args_from(raw_args: &[String]) -> Result<Option<Args>, String> {
    if raw_args.is_empty() {
        print_help();
        return Ok(None);
    }

    let mut serve = false;
    let mut port_file: Option<PathBuf> = None;
    let mut idle_secs: u64 = DEFAULT_IDLE_SECS;
    let mut token: Option<String> = None;
    let mut models_dir: Option<PathBuf> = None;
    let mut det: Option<PathBuf> = None;
    let mut rec: Option<PathBuf> = None;
    let mut keys: Option<PathBuf> = None;
    let mut cls: Option<PathBuf> = None;
    let mut image: Option<PathBuf> = None;
    let mut preset = Preset::Auto;
    let mut max_side_len: Option<u32> = None;
    let mut threads: usize = default_threads();
    let mut score_thresh: Option<f32> = None;
    let mut box_thresh: Option<f32> = None;
    let mut do_angle = false;
    let mut format = OutputFormat::Json;

    let mut i = 0;
    while i < raw_args.len() {
        let arg = &raw_args[i];
        if arg == "-h" || arg == "--help" {
            print_help();
            return Ok(None);
        }
        if arg == "-V" || arg == "--version" {
            println!("mioclip-ocr-cli {}", env!("CARGO_PKG_VERSION"));
            return Ok(None);
        }
        if arg == "--serve" {
            serve = true;
            i += 1;
            continue;
        }

        let (key, val) = if let Some((k, v)) = arg.split_once('=') {
            (k.to_owned(), v.to_owned())
        } else if arg.starts_with("--") {
            let next = raw_args
                .get(i + 1)
                .ok_or_else(|| format!("missing value for {arg}"))?;
            i += 1;
            (arg.clone(), next.clone())
        } else {
            return Err(format!("unexpected argument: {arg}"));
        };

        match key.as_str() {
            "--serve" => serve = parse_bool_flag(&val, &key)?,
            "--port-file" => {
                if !val.trim().is_empty() {
                    port_file = Some(PathBuf::from(val));
                }
            }
            "--idle-secs" => {
                let n: u64 = val
                    .parse()
                    .map_err(|_| format!("invalid {key} value: {val}"))?;
                idle_secs = n.clamp(MIN_IDLE_SECS, MAX_IDLE_SECS);
            }
            "--token" => {
                let trimmed = val.trim();
                if !trimmed.is_empty() {
                    token = Some(trimmed.to_owned());
                }
            }
            "--models" => models_dir = Some(PathBuf::from(val)),
            "--det" => det = Some(PathBuf::from(val)),
            "--rec" => rec = Some(PathBuf::from(val)),
            "--keys" => keys = Some(PathBuf::from(val)),
            "--cls" => {
                if !val.trim().is_empty() {
                    cls = Some(PathBuf::from(val));
                }
            }
            "--image" | "--imagePath" => image = Some(PathBuf::from(val)),
            "--preset" => preset = parse_preset(&val)?,
            "--max-side-len" | "--maxSideLen" => {
                let n: u32 = val
                    .parse()
                    .map_err(|_| format!("invalid {key} value: {val}"))?;
                max_side_len = Some(n);
            }
            "--threads" | "--numThread" => {
                let n: usize = val
                    .parse()
                    .map_err(|_| format!("invalid {key} value: {val}"))?;
                threads = n.max(1);
            }
            "--score-thresh" => {
                let n: f32 = val
                    .parse()
                    .map_err(|_| format!("invalid {key} value: {val}"))?;
                score_thresh = Some(n);
            }
            "--box-thresh" => {
                let n: f32 = val
                    .parse()
                    .map_err(|_| format!("invalid {key} value: {val}"))?;
                box_thresh = Some(n);
            }
            "--do-angle" | "--doAngle" => {
                do_angle = parse_bool_flag(&val, &key)?;
            }
            "--mostAngle" | "--ensureAscii" => {}
            "--format" => {
                format = match val.trim().to_ascii_lowercase().as_str() {
                    "json" => OutputFormat::Json,
                    "text" => OutputFormat::Text,
                    _ => return Err(format!("invalid --format value: {val}")),
                };
            }
            _ => return Err(format!("unknown option: {key}")),
        }
        i += 1;
    }

    if !serve {
        if det.is_none() {
            return Err("missing required option --det".to_owned());
        }
        if rec.is_none() {
            return Err("missing required option --rec".to_owned());
        }
        if keys.is_none() {
            return Err("missing required option --keys".to_owned());
        }
        if image.is_none() {
            return Err("missing required option --image".to_owned());
        }
    }

    Ok(Some(Args {
        serve,
        port_file,
        idle_secs,
        token,
        models_dir,
        det,
        rec,
        keys,
        cls,
        image,
        preset,
        max_side_len,
        threads,
        score_thresh,
        box_thresh,
        do_angle,
        format,
    }))
}

fn parse_args() -> Result<Option<Args>, String> {
    let raw_args: Vec<String> = env::args().skip(1).collect();
    parse_args_from(&raw_args)
}

fn resolve_path(base: Option<&Path>, p: &Path) -> PathBuf {
    if p.is_absolute() {
        p.to_path_buf()
    } else if let Some(b) = base {
        b.join(p)
    } else {
        p.to_path_buf()
    }
}

fn resolve_det_config(spec: &ModelSpec, det_path: &Path) -> TextDetectionConfig {
    let effective_preset = match spec.preset {
        Preset::Auto => {
            let name = det_path
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            if name.contains("v6_det_tiny")
                || name.contains("pp-ocrv6-tiny")
                || name.contains("ppocrv6_tiny")
            {
                Preset::PpOcrV6Tiny
            } else if name.contains("pp-ocrv6") || name.contains("ppocrv6") {
                Preset::PpOcrV6
            } else {
                Preset::Default
            }
        }
        other => other,
    };

    let mut cfg = match effective_preset {
        Preset::PpOcrV6 => TextDetectionConfig::pp_ocrv6(),
        Preset::PpOcrV6Tiny => TextDetectionConfig {
            score_threshold: 0.2,
            box_threshold: 0.4,
            unclip_ratio: 1.4,
            max_candidates: 3000,
            ..TextDetectionConfig::default()
        },
        Preset::Default | Preset::Auto => TextDetectionConfig::default(),
    };

    if let Some(limit) = spec.max_side_len {
        cfg.limit_side_len = Some(limit);
    }
    if let Some(st) = spec.score_thresh {
        cfg.score_threshold = st;
    }
    if let Some(bt) = spec.box_thresh {
        cfg.box_threshold = bt;
    }
    cfg
}

fn model_key(spec: &ModelSpec) -> String {
    let base = spec.models_dir.as_deref();
    let det = resolve_path(base, &spec.det);
    let rec = resolve_path(base, &spec.rec);
    let keys = resolve_path(base, &spec.keys);
    let cls = spec
        .cls
        .as_ref()
        .map(|p| resolve_path(base, p).to_string_lossy().into_owned())
        .unwrap_or_default();
    format!(
        "det={}|rec={}|keys={}|cls={}|preset={}|max={:?}|st={:?}|bt={:?}|angle={}|threads={}",
        det.to_string_lossy(),
        rec.to_string_lossy(),
        keys.to_string_lossy(),
        cls,
        spec.preset.as_str(),
        spec.max_side_len,
        spec.score_thresh,
        spec.box_thresh,
        spec.do_angle,
        spec.threads
    )
}

fn build_ocr_pipeline(spec: &ModelSpec) -> Result<OAROCR, String> {
    let base = spec.models_dir.as_deref();
    let det_path = resolve_path(base, &spec.det);
    let rec_path = resolve_path(base, &spec.rec);
    let keys_path = resolve_path(base, &spec.keys);

    let det_cfg = resolve_det_config(spec, &det_path);
    let ort_cfg = OrtSessionConfig::new().with_intra_threads(spec.threads);

    let mut builder = OAROCRBuilder::new(det_path, rec_path, keys_path)
        .text_detection_config(det_cfg)
        .ort_session(ort_cfg);

    if spec.do_angle
        && let Some(ref cls_rel) = spec.cls
    {
        let cls_path = resolve_path(base, cls_rel);
        builder = builder.with_text_line_orientation_classification(cls_path);
    }

    builder
        .build()
        .map_err(|e| format!("failed to build OCR pipeline: {e}"))
}

fn bbox_to_quad(bbox: &BoundingBox) -> [[f32; 2]; 4] {
    if bbox.points.len() == 4 {
        [
            [bbox.points[0].x, bbox.points[0].y],
            [bbox.points[1].x, bbox.points[1].y],
            [bbox.points[2].x, bbox.points[2].y],
            [bbox.points[3].x, bbox.points[3].y],
        ]
    } else {
        let x1 = bbox.x_min();
        let y1 = bbox.y_min();
        let x2 = bbox.x_max();
        let y2 = bbox.y_max();
        [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]
    }
}

fn predict_lines(ocr: &OAROCR, image_path: &Path) -> Result<Vec<OcrLineOut>, String> {
    let img = load_image(image_path).map_err(|e| format!("failed to load image: {e}"))?;
    let pages = ocr
        .predict(&[img])
        .map_err(|e| format!("OCR inference failed: {e}"))?;

    Ok(pages
        .first()
        .map(|page| {
            page.text_regions
                .iter()
                .filter_map(|region| {
                    let txt = region.text.as_ref()?.trim();
                    if txt.is_empty() {
                        return None;
                    }
                    Some(OcrLineOut {
                        quad: bbox_to_quad(&region.bounding_box),
                        score: region.confidence.unwrap_or(0.0),
                        text: txt.to_owned(),
                    })
                })
                .collect()
        })
        .unwrap_or_default())
}

fn run_one_shot(args: Args) -> Result<(), String> {
    let spec = ModelSpec {
        models_dir: args.models_dir,
        det: args.det.ok_or_else(|| "missing required option --det".to_owned())?,
        rec: args.rec.ok_or_else(|| "missing required option --rec".to_owned())?,
        keys: args.keys.ok_or_else(|| "missing required option --keys".to_owned())?,
        cls: args.cls,
        preset: args.preset,
        max_side_len: args.max_side_len,
        threads: args.threads,
        score_thresh: args.score_thresh,
        box_thresh: args.box_thresh,
        do_angle: args.do_angle,
    };
    let image = args
        .image
        .ok_or_else(|| "missing required option --image".to_owned())?;

    let ocr = build_ocr_pipeline(&spec)?;
    let lines = predict_lines(&ocr, &image)?;

    match args.format {
        OutputFormat::Text => {
            for line in &lines {
                println!("{}", line.text);
            }
        }
        OutputFormat::Json => {
            if lines.is_empty() {
                let resp = JsonResponse {
                    code: 101,
                    data: "No text detected",
                };
                println!(
                    "{}",
                    serde_json::to_string(&resp).map_err(|e| e.to_string())?
                );
            } else {
                let resp = JsonResponse {
                    code: 100,
                    data: lines,
                };
                println!(
                    "{}",
                    serde_json::to_string(&resp).map_err(|e| e.to_string())?
                );
            }
        }
    }
    Ok(())
}

fn generate_token() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = process::id() as u128;
    let stack_hint = (&nanos as *const u128) as usize as u128;
    let mut a = nanos ^ (pid.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    let mut b = stack_hint ^ nanos.rotate_left(37) ^ (pid << 17);
    // SplitMix64 mixing so output is 32 well-distributed hex chars.
    a = a.wrapping_add(0x9E37_79B9_7F4A_7C15);
    let mut z1 = a as u64;
    z1 = (z1 ^ (z1 >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z1 = (z1 ^ (z1 >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z1 ^= z1 >> 31;

    b = b.wrapping_add(0xD1B5_4A32_D192_ED03);
    let mut z2 = b as u64;
    z2 = (z2 ^ (z2 >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z2 = (z2 ^ (z2 >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z2 ^= z2 >> 31;

    format!("{z1:016x}{z2:016x}")
}

fn verify_token(headers: &HashMap<String, String>, expected: &str) -> bool {
    let Some(provided) = headers.get("x-mioclip-token") else {
        return false;
    };
    let a = provided.as_bytes();
    let b = expected.as_bytes();
    if a.len() != b.len() || a.is_empty() {
        return false;
    }
    let mut diff: u8 = 0;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn find_header_end(buf: &[u8]) -> Option<usize> {
    buf.windows(4)
        .position(|w| w == b"\r\n\r\n")
        .map(|i| i + 4)
}

fn parse_http_request<R: Read>(reader: &mut R) -> Result<HttpRequest, (u16, String)> {
    let mut buf = Vec::with_capacity(1024);
    let mut chunk = [0u8; 4096];

    let header_end = loop {
        if let Some(pos) = find_header_end(&buf) {
            break pos;
        }
        if buf.len() >= MAX_HTTP_HEADER_BYTES {
            return Err((431, "request headers too large".to_owned()));
        }
        let n = reader
            .read(&mut chunk)
            .map_err(|e| (400, format!("failed to read request: {e}")))?;
        if n == 0 {
            return Err((400, "unexpected EOF while reading headers".to_owned()));
        }
        buf.extend_from_slice(&chunk[..n]);
    };

    let header_text = std::str::from_utf8(&buf[..header_end - 4])
        .map_err(|_| (400, "invalid UTF-8 in HTTP headers".to_owned()))?;
    let mut lines = header_text.split("\r\n");
    let req_line = lines
        .next()
        .ok_or_else(|| (400, "missing request line".to_owned()))?;
    let mut parts = req_line.split_whitespace();
    let method = parts
        .next()
        .ok_or_else(|| (400, "missing HTTP method".to_owned()))?
        .to_ascii_uppercase();
    let raw_target = parts
        .next()
        .ok_or_else(|| (400, "missing HTTP path".to_owned()))?;
    let path = raw_target
        .split_once('?')
        .map(|(p, _)| p)
        .unwrap_or(raw_target)
        .to_owned();

    let mut headers = HashMap::new();
    for line in lines {
        if line.is_empty() {
            continue;
        }
        if let Some((k, v)) = line.split_once(':') {
            headers.insert(k.trim().to_ascii_lowercase(), v.trim().to_owned());
        }
    }

    let content_length: usize = match headers.get("content-length") {
        Some(raw) => raw
            .parse::<usize>()
            .map_err(|_| (400, "invalid Content-Length".to_owned()))?,
        None => 0,
    };
    if content_length > MAX_HTTP_BODY_BYTES {
        return Err((413, "request body too large".to_owned()));
    }

    let mut body = buf[header_end..].to_vec();
    while body.len() < content_length {
        let need = (content_length - body.len()).min(chunk.len());
        let n = reader
            .read(&mut chunk[..need])
            .map_err(|e| (400, format!("failed to read request body: {e}")))?;
        if n == 0 {
            return Err((400, "unexpected EOF while reading body".to_owned()));
        }
        body.extend_from_slice(&chunk[..n]);
    }
    body.truncate(content_length);

    Ok(HttpRequest {
        method,
        path,
        headers,
        body,
    })
}

fn write_http_json<W: Write, T: Serialize>(stream: &mut W, status: u16, reason: &str, body: &T) {
    let payload = match serde_json::to_vec(body) {
        Ok(b) => b,
        Err(_) => br#"{"code":200,"data":"serialization error"}"#.to_vec(),
    };
    let head = format!(
        "HTTP/1.1 {status} {reason}\r\n\
         Content-Type: application/json; charset=utf-8\r\n\
         Content-Length: {}\r\n\
         Connection: close\r\n\r\n",
        payload.len()
    );
    let _ = stream.write_all(head.as_bytes());
    let _ = stream.write_all(&payload);
    let _ = stream.flush();
}

struct PortFileGuard {
    path: Option<PathBuf>,
    pid: u32,
}

impl Drop for PortFileGuard {
    fn drop(&mut self) {
        let Some(ref path) = self.path else {
            return;
        };
        let should_remove = fs::read_to_string(path)
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
            .and_then(|v| v.get("pid").and_then(|p| p.as_u64()))
            .map(|p| p == self.pid as u64)
            .unwrap_or(false);
        if should_remove {
            let _ = fs::remove_file(path);
        }
    }
}

fn write_port_file(path: &Path, info: &PortFileInfo) -> Result<(), String> {
    if let Some(parent) = path.parent()
        && !parent.as_os_str().is_empty()
    {
        fs::create_dir_all(parent)
            .map_err(|e| format!("failed to create port-file dir: {e}"))?;
    }
    let json = serde_json::to_string(info).map_err(|e| e.to_string())?;
    let tmp_name = format!(
        "{}.tmp.{}",
        path.file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("ocr-daemon.json"),
        info.pid
    );
    let tmp_path = path.with_file_name(tmp_name);
    fs::write(&tmp_path, json.as_bytes())
        .map_err(|e| format!("failed to write temp port-file: {e}"))?;
    if fs::rename(&tmp_path, path).is_err() {
        // On Windows rename fails if destination already exists; fall back to overwrite.
        let _ = fs::remove_file(&tmp_path);
        fs::write(path, json.as_bytes())
            .map_err(|e| format!("failed to write port-file: {e}"))?;
    }
    Ok(())
}

fn resolve_request_spec(args: &Args, req: &ServeOcrRequest) -> Result<ModelSpec, String> {
    let models_dir = req
        .models_dir
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| args.models_dir.clone());
    let det = req
        .det
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| args.det.clone())
        .ok_or_else(|| "missing det model path".to_owned())?;
    let rec = req
        .rec
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| args.rec.clone())
        .ok_or_else(|| "missing rec model path".to_owned())?;
    let keys = req
        .keys
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| args.keys.clone())
        .ok_or_else(|| "missing keys dict path".to_owned())?;
    let cls = req
        .cls
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| args.cls.clone());
    let preset = match req.preset.as_deref() {
        Some(p) if !p.trim().is_empty() => parse_preset(p)?,
        _ => args.preset,
    };
    let max_side_len = req.max_side_len.or(args.max_side_len);
    let threads = req.threads.map(|n| n.max(1)).unwrap_or(args.threads);
    let score_thresh = req.score_thresh.or(args.score_thresh);
    let box_thresh = req.box_thresh.or(args.box_thresh);
    let do_angle = req.do_angle.unwrap_or(args.do_angle);

    Ok(ModelSpec {
        models_dir,
        det,
        rec,
        keys,
        cls,
        preset,
        max_side_len,
        threads,
        score_thresh,
        box_thresh,
        do_angle,
    })
}

fn handle_connection(
    mut stream: TcpStream,
    args: &Args,
    token: &str,
    cached_ocr: &mut Option<(String, OAROCR)>,
) -> bool {
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(30)));

    let req = match parse_http_request(&mut stream) {
        Ok(r) => r,
        Err((status, msg)) => {
            let reason = if status == 413 {
                "Payload Too Large"
            } else if status == 431 {
                "Request Header Fields Too Large"
            } else {
                "Bad Request"
            };
            write_http_json(
                &mut stream,
                status,
                reason,
                &serde_json::json!({ "ok": false, "error": msg }),
            );
            return false;
        }
    };

    match (req.method.as_str(), req.path.as_str()) {
        ("GET", "/health") => {
            let (ready, active_key) = match cached_ocr {
                Some((k, _)) => (true, k.clone()),
                None => (false, String::new()),
            };
            write_http_json(
                &mut stream,
                200,
                "OK",
                &HealthResponse {
                    ok: true,
                    version: env!("CARGO_PKG_VERSION"),
                    pid: process::id(),
                    ready,
                    model_key: active_key,
                },
            );
            false
        }
        ("POST", "/shutdown") => {
            if !verify_token(&req.headers, token) {
                write_http_json(
                    &mut stream,
                    401,
                    "Unauthorized",
                    &serde_json::json!({ "ok": false, "error": "unauthorized" }),
                );
                return false;
            }
            write_http_json(&mut stream, 200, "OK", &serde_json::json!({ "ok": true }));
            true
        }
        ("POST", "/ocr") => {
            let started = Instant::now();
            if !verify_token(&req.headers, token) {
                write_http_json(
                    &mut stream,
                    401,
                    "Unauthorized",
                    &ServeJsonResponse {
                        code: 200,
                        data: "unauthorized",
                        elapsed_ms: started.elapsed().as_millis() as u64,
                    },
                );
                return false;
            }

            let payload: ServeOcrRequest = match serde_json::from_slice(&req.body) {
                Ok(p) => p,
                Err(e) => {
                    write_http_json(
                        &mut stream,
                        400,
                        "Bad Request",
                        &ServeJsonResponse {
                            code: 200,
                            data: format!("invalid JSON body: {e}"),
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        },
                    );
                    return false;
                }
            };

            let Some(image_str) = payload.image.as_deref().filter(|s| !s.trim().is_empty()) else {
                write_http_json(
                    &mut stream,
                    400,
                    "Bad Request",
                    &ServeJsonResponse {
                        code: 200,
                        data: "missing image path",
                        elapsed_ms: started.elapsed().as_millis() as u64,
                    },
                );
                return false;
            };

            let spec = match resolve_request_spec(args, &payload) {
                Ok(s) => s,
                Err(e) => {
                    write_http_json(
                        &mut stream,
                        400,
                        "Bad Request",
                        &ServeJsonResponse {
                            code: 200,
                            data: e,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        },
                    );
                    return false;
                }
            };

            let desired_key = model_key(&spec);
            let need_rebuild = !matches!(cached_ocr, Some((k, _)) if k == &desired_key);
            if need_rebuild {
                match build_ocr_pipeline(&spec) {
                    Ok(ocr) => {
                        *cached_ocr = Some((desired_key, ocr));
                    }
                    Err(e) => {
                        write_http_json(
                            &mut stream,
                            500,
                            "Internal Server Error",
                            &ServeJsonResponse {
                                code: 200,
                                data: e,
                                elapsed_ms: started.elapsed().as_millis() as u64,
                            },
                        );
                        return false;
                    }
                }
            }

            let ocr_ref = &cached_ocr.as_ref().expect("pipeline initialized").1;
            match predict_lines(ocr_ref, Path::new(image_str)) {
                Ok(lines) if lines.is_empty() => {
                    write_http_json(
                        &mut stream,
                        200,
                        "OK",
                        &ServeJsonResponse {
                            code: 101,
                            data: "No text detected",
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        },
                    );
                }
                Ok(lines) => {
                    write_http_json(
                        &mut stream,
                        200,
                        "OK",
                        &ServeJsonResponse {
                            code: 100,
                            data: lines,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        },
                    );
                }
                Err(e) => {
                    write_http_json(
                        &mut stream,
                        500,
                        "Internal Server Error",
                        &ServeJsonResponse {
                            code: 200,
                            data: e,
                            elapsed_ms: started.elapsed().as_millis() as u64,
                        },
                    );
                }
            }
            false
        }
        _ => {
            write_http_json(
                &mut stream,
                404,
                "Not Found",
                &serde_json::json!({ "ok": false, "error": "not found" }),
            );
            false
        }
    }
}

fn run_server(args: Args) -> Result<(), String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("failed to bind 127.0.0.1:0: {e}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("failed to set nonblocking listener: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("failed to read local addr: {e}"))?
        .port();
    let pid = process::id();
    let token = args.token.clone().unwrap_or_else(generate_token);

    let mut cached_ocr: Option<(String, OAROCR)> = None;
    if let (Some(det), Some(rec), Some(keys)) = (&args.det, &args.rec, &args.keys) {
        let initial_spec = ModelSpec {
            models_dir: args.models_dir.clone(),
            det: det.clone(),
            rec: rec.clone(),
            keys: keys.clone(),
            cls: args.cls.clone(),
            preset: args.preset,
            max_side_len: args.max_side_len,
            threads: args.threads,
            score_thresh: args.score_thresh,
            box_thresh: args.box_thresh,
            do_angle: args.do_angle,
        };
        let key = model_key(&initial_spec);
        let ocr = build_ocr_pipeline(&initial_spec)?;
        cached_ocr = Some((key, ocr));
    }

    let info = PortFileInfo {
        port,
        pid,
        token: token.clone(),
        version: env!("CARGO_PKG_VERSION"),
    };
    let _guard = PortFileGuard {
        path: args.port_file.clone(),
        pid,
    };
    if let Some(ref pf) = args.port_file {
        write_port_file(pf, &info)?;
    } else if let Ok(line) = serde_json::to_string(&info) {
        println!("{line}");
    }

    let idle_limit = Duration::from_secs(args.idle_secs);
    let mut last_active = Instant::now();

    loop {
        match listener.accept() {
            Ok((stream, _addr)) => {
                last_active = Instant::now();
                let should_exit = handle_connection(stream, &args, &token, &mut cached_ocr);
                if should_exit {
                    break;
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                if last_active.elapsed() >= idle_limit {
                    break;
                }
                std::thread::sleep(Duration::from_millis(50));
            }
            Err(e) => {
                eprintln!("accept error: {e}");
                std::thread::sleep(Duration::from_millis(50));
            }
        }
    }

    Ok(())
}

fn main() {
    let args = match parse_args() {
        Ok(Some(a)) => a,
        Ok(None) => return,
        Err(e) => {
            let resp = JsonResponse {
                code: 200,
                data: &e,
            };
            if let Ok(line) = serde_json::to_string(&resp) {
                println!("{line}");
            }
            eprintln!("error: {e}");
            process::exit(1);
        }
    };

    let format = args.format;
    let is_serve = args.serve;
    let res = if is_serve {
        run_server(args)
    } else {
        run_one_shot(args)
    };
    if let Err(e) = res {
        if is_serve || format == OutputFormat::Json {
            let resp = JsonResponse {
                code: 200,
                data: &e,
            };
            if let Ok(line) = serde_json::to_string(&resp) {
                println!("{line}");
            }
        }
        eprintln!("error: {e}");
        process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    fn vec_s(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_owned()).collect()
    }

    #[test]
    fn default_threads_in_expected_range() {
        let t = default_threads();
        assert!((4..=8).contains(&t), "threads={t} out of 4..=8");
    }

    #[test]
    fn parse_serve_without_image_or_models() {
        let args = parse_args_from(&vec_s(&[
            "--serve",
            "--port-file",
            "daemon.json",
            "--idle-secs",
            "5",
            "--token",
            "abc123",
        ]))
        .expect("should parse")
        .expect("should return Some");
        assert!(args.serve);
        assert!(args.image.is_none());
        assert_eq!(args.idle_secs, MIN_IDLE_SECS);
        assert_eq!(args.token.as_deref(), Some("abc123"));
        assert_eq!(args.port_file, Some(PathBuf::from("daemon.json")));
    }

    #[test]
    fn parse_oneshot_requires_image() {
        let err = parse_args_from(&vec_s(&[
            "--det", "d.onnx", "--rec", "r.onnx", "--keys", "k.txt",
        ]))
        .unwrap_err();
        assert!(err.contains("--image"), "unexpected error: {err}");
    }

    #[test]
    fn parse_http_request_with_body_and_case_insensitive_headers() {
        let raw = b"post /ocr?v=1 HTTP/1.1\r\nHost: 127.0.0.1\r\nX-Mioclip-Token: secret\r\nContent-Length: 15\r\n\r\n{\"image\":\"a.p\"}";
        let mut cursor = Cursor::new(&raw[..]);
        let req = parse_http_request(&mut cursor).expect("should parse");
        assert_eq!(req.method, "POST");
        assert_eq!(req.path, "/ocr");
        assert_eq!(
            req.headers.get("x-mioclip-token").map(String::as_str),
            Some("secret")
        );
        assert_eq!(req.body, br#"{"image":"a.p"}"#);
    }

    #[test]
    fn parse_http_request_rejects_oversized_body() {
        let raw = format!(
            "POST /ocr HTTP/1.1\r\nContent-Length: {}\r\n\r\n",
            MAX_HTTP_BODY_BYTES + 1
        );
        let mut cursor = Cursor::new(raw.as_bytes());
        let (status, _) = parse_http_request(&mut cursor).unwrap_err();
        assert_eq!(status, 413);
    }

    #[test]
    fn verify_token_checks_exact_match() {
        let mut h = HashMap::new();
        assert!(!verify_token(&h, "tok"));
        h.insert("x-mioclip-token".to_owned(), "tok".to_owned());
        assert!(verify_token(&h, "tok"));
        assert!(!verify_token(&h, "toK"));
        assert!(!verify_token(&h, "tok2"));
        assert!(!verify_token(&h, ""));
    }

    #[test]
    fn model_key_changes_with_preset_or_threads() {
        let base = ModelSpec {
            models_dir: Some(PathBuf::from("/m")),
            det: PathBuf::from("d.onnx"),
            rec: PathBuf::from("r.onnx"),
            keys: PathBuf::from("k.txt"),
            cls: None,
            preset: Preset::PpOcrV6,
            max_side_len: Some(1024),
            threads: 4,
            score_thresh: None,
            box_thresh: None,
            do_angle: false,
        };
        let mut v5 = base.clone();
        v5.preset = Preset::Default;
        let mut t8 = base.clone();
        t8.threads = 8;
        assert_ne!(model_key(&base), model_key(&v5));
        assert_ne!(model_key(&base), model_key(&t8));
    }
}
