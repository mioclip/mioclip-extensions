use std::env;
use std::path::{Path, PathBuf};
use std::process;

use oar_ocr::core::config::OrtSessionConfig;
use oar_ocr::prelude::*;
use oar_ocr::processors::BoundingBox;
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Preset {
    Auto,
    PpOcrV6,
    PpOcrV6Tiny,
    Default,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum OutputFormat {
    Json,
    Text,
}

#[derive(Debug)]
struct Args {
    models_dir: Option<PathBuf>,
    det: PathBuf,
    rec: PathBuf,
    keys: PathBuf,
    cls: Option<PathBuf>,
    image: PathBuf,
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

fn print_help() {
    println!(
        "mioclip-ocr-cli {}\n\
         Standalone cross-platform OCR CLI wrapping oar-ocr (PP-OCRv3/v4/v5/v6 ONNX)\n\n\
         USAGE:\n\
         \x20 mioclip-ocr-cli --det <det.onnx> --rec <rec.onnx> --keys <dict.txt> --image <img.png> [OPTIONS]\n\n\
         OPTIONS:\n\
         \x20 --models <dir>          Base directory for relative model paths\n\
         \x20 --det <path>            Text detection ONNX model path (required)\n\
         \x20 --rec <path>            Text recognition ONNX model path (required)\n\
         \x20 --keys <path>           Character dictionary file path (required)\n\
         \x20 --cls <path>            Optional textline orientation ONNX model\n\
         \x20 --image, --imagePath    Input image path (required)\n\
         \x20 --preset <mode>         auto | pp-ocrv6 | pp-ocrv6-tiny | default (default: auto)\n\
         \x20 --max-side-len, --maxSideLen <u32>   Max detection side length\n\
         \x20 --threads, --numThread <usize>       Intra-op thread count (default: 4)\n\
         \x20 --score-thresh <f32>    Override detection score threshold\n\
         \x20 --box-thresh <f32>      Override detection box threshold\n\
         \x20 --do-angle, --doAngle <0|1>          Enable line angle cls (default: 0)\n\
         \x20 --mostAngle <0|1>       Accepted for RapidOCR-json compatibility (ignored)\n\
         \x20 --ensureAscii <0|1>     Accepted for RapidOCR-json compatibility (ignored)\n\
         \x20 --format <json|text>    Output format (default: json)\n\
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

fn parse_args() -> Result<Option<Args>, String> {
    let raw_args: Vec<String> = env::args().skip(1).collect();
    if raw_args.is_empty() {
        print_help();
        return Ok(None);
    }

    let mut models_dir: Option<PathBuf> = None;
    let mut det: Option<PathBuf> = None;
    let mut rec: Option<PathBuf> = None;
    let mut keys: Option<PathBuf> = None;
    let mut cls: Option<PathBuf> = None;
    let mut image: Option<PathBuf> = None;
    let mut preset = Preset::Auto;
    let mut max_side_len: Option<u32> = None;
    let mut threads: usize = 4;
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
            "--preset" => {
                preset = match val.trim().to_ascii_lowercase().as_str() {
                    "auto" => Preset::Auto,
                    "pp-ocrv6" | "ppocrv6" | "v6" => Preset::PpOcrV6,
                    "pp-ocrv6-tiny" | "ppocrv6-tiny" | "v6-tiny" => Preset::PpOcrV6Tiny,
                    "default" => Preset::Default,
                    _ => return Err(format!("invalid --preset value: {val}")),
                };
            }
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

    let det = det.ok_or_else(|| "missing required option --det".to_owned())?;
    let rec = rec.ok_or_else(|| "missing required option --rec".to_owned())?;
    let keys = keys.ok_or_else(|| "missing required option --keys".to_owned())?;
    let image = image.ok_or_else(|| "missing required option --image".to_owned())?;

    Ok(Some(Args {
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

fn resolve_path(base: Option<&Path>, p: &Path) -> PathBuf {
    if p.is_absolute() {
        p.to_path_buf()
    } else if let Some(b) = base {
        b.join(p)
    } else {
        p.to_path_buf()
    }
}

fn resolve_det_config(args: &Args, det_path: &Path) -> TextDetectionConfig {
    let effective_preset = match args.preset {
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

    if let Some(limit) = args.max_side_len {
        cfg.limit_side_len = Some(limit);
    }
    if let Some(st) = args.score_thresh {
        cfg.score_threshold = st;
    }
    if let Some(bt) = args.box_thresh {
        cfg.box_threshold = bt;
    }
    cfg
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

fn run(args: Args) -> Result<(), String> {
    let base = args.models_dir.as_deref();
    let det_path = resolve_path(base, &args.det);
    let rec_path = resolve_path(base, &args.rec);
    let keys_path = resolve_path(base, &args.keys);

    let det_cfg = resolve_det_config(&args, &det_path);
    let ort_cfg = OrtSessionConfig::new().with_intra_threads(args.threads);

    let mut builder = OAROCRBuilder::new(det_path, rec_path, keys_path)
        .text_detection_config(det_cfg)
        .ort_session(ort_cfg);

    if args.do_angle
        && let Some(ref cls_rel) = args.cls
    {
        let cls_path = resolve_path(base, cls_rel);
        builder = builder.with_text_line_orientation_classification(cls_path);
    }

    let ocr = builder
        .build()
        .map_err(|e| format!("failed to build OCR pipeline: {e}"))?;
    let img = load_image(&args.image).map_err(|e| format!("failed to load image: {e}"))?;
    let pages = ocr
        .predict(&[img])
        .map_err(|e| format!("OCR inference failed: {e}"))?;

    let lines: Vec<OcrLineOut> = pages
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
        .unwrap_or_default();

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
    if let Err(e) = run(args) {
        if format == OutputFormat::Json {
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
