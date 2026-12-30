use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use chibi_tts::model::{Model, Options};
use zh_frontend::symbols::symbol_id;
use zh_frontend::{MiliYomiZh, ZhFrontend};

const MAX_SENTENCE_CHARS: usize = 60;
const INTER_SENTENCE_PAUSE_MS: u64 = 150;

struct CliArgs {
    model: PathBuf,
    out: PathBuf,
    yomi: Option<PathBuf>,
    voice: usize,
    speed: f32,
    pitch: f32,
    seed: u32,
    text: Option<String>,
}

fn parse_args() -> Result<CliArgs, String> {
    let mut model: Option<PathBuf> = None;
    let mut out: Option<PathBuf> = None;
    let mut yomi: Option<PathBuf> = None;
    let mut voice: usize = 0;
    let mut speed: f32 = 1.0;
    let mut pitch: f32 = 0.0;
    let mut seed: u32 = 42;
    let mut text: Option<String> = None;

    let mut it = std::env::args().skip(1);
    while let Some(arg) = it.next() {
        let mut next_val = || {
            it.next()
                .ok_or_else(|| format!("missing value for argument `{arg}`"))
        };
        match arg.as_str() {
            "--model" => model = Some(PathBuf::from(next_val()?)),
            "--out" => out = Some(PathBuf::from(next_val()?)),
            "--yomi" => {
                let raw = next_val()?;
                if !raw.trim().is_empty() {
                    yomi = Some(PathBuf::from(raw));
                }
            }
            "--voice" => {
                voice = next_val()?
                    .parse::<usize>()
                    .map_err(|e| format!("invalid --voice: {e}"))?;
            }
            "--speed" => {
                speed = next_val()?
                    .parse::<f32>()
                    .map_err(|e| format!("invalid --speed: {e}"))?;
            }
            "--pitch" => {
                pitch = next_val()?
                    .parse::<f32>()
                    .map_err(|e| format!("invalid --pitch: {e}"))?;
            }
            "--seed" => {
                seed = next_val()?
                    .parse::<u32>()
                    .map_err(|e| format!("invalid --seed: {e}"))?;
            }
            "--text" => text = Some(next_val()?),
            "-h" | "--help" => {
                return Err(
                    "usage: mili-tts-cli --model <model.gguf> --out <out.wav> [--yomi <yomi.gguf>] [--voice <idx>] [--speed <f32>] [--pitch <semitones>] [--seed <u32>] [--text <utf8>]"
                        .to_owned(),
                );
            }
            other => return Err(format!("unknown argument: `{other}`")),
        }
    }

    let model = model.ok_or_else(|| "missing required --model <path.gguf>".to_owned())?;
    let out = out.ok_or_else(|| "missing required --out <path.wav>".to_owned())?;
    Ok(CliArgs {
        model,
        out,
        yomi,
        voice,
        speed: speed.clamp(0.5, 2.0),
        pitch: pitch.clamp(-6.0, 6.0),
        seed,
        text,
    })
}

fn read_input_text(arg_text: Option<String>) -> Result<String, String> {
    let raw = match arg_text {
        Some(t) => t,
        None => {
            let mut buf = String::new();
            io::stdin()
                .read_to_string(&mut buf)
                .map_err(|e| format!("failed to read stdin: {e}"))?;
            buf
        }
    };
    let trimmed = raw.trim().to_owned();
    if trimmed.is_empty() {
        return Err("input text is empty".to_owned());
    }
    Ok(trimmed)
}

fn write_wav_pcm16_mono(path: &Path, sample_rate: u32, samples: &[f32]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| format!("failed to create output dir: {e}"))?;
        }
    }
    let data_bytes = (samples.len() as u32).saturating_mul(2);
    let mut buf = Vec::with_capacity(44 + data_bytes as usize);
    buf.extend_from_slice(b"RIFF");
    buf.extend_from_slice(&(36u32.saturating_add(data_bytes)).to_le_bytes());
    buf.extend_from_slice(b"WAVE");
    buf.extend_from_slice(b"fmt ");
    buf.extend_from_slice(&16u32.to_le_bytes()); // PCM fmt chunk size
    buf.extend_from_slice(&1u16.to_le_bytes()); // PCM format = 1
    buf.extend_from_slice(&1u16.to_le_bytes()); // channels = 1 (mono)
    buf.extend_from_slice(&sample_rate.to_le_bytes());
    buf.extend_from_slice(&(sample_rate.saturating_mul(2)).to_le_bytes()); // byte rate
    buf.extend_from_slice(&2u16.to_le_bytes()); // block align
    buf.extend_from_slice(&16u16.to_le_bytes()); // bits per sample
    buf.extend_from_slice(b"data");
    buf.extend_from_slice(&data_bytes.to_le_bytes());
    for &s in samples {
        let clamped = if s.is_finite() {
            s.clamp(-1.0, 1.0)
        } else {
            0.0
        };
        let v = (clamped * 32767.0).round() as i16;
        buf.extend_from_slice(&v.to_le_bytes());
    }

    let tmp = path.with_extension("wav.tmp");
    {
        let mut f =
            fs::File::create(&tmp).map_err(|e| format!("failed to create temp wav file: {e}"))?;
        f.write_all(&buf)
            .map_err(|e| format!("failed to write wav data: {e}"))?;
        f.flush()
            .map_err(|e| format!("failed to flush wav file: {e}"))?;
    }
    if fs::rename(&tmp, path).is_err() {
        let _ = fs::remove_file(path);
        fs::rename(&tmp, path).map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("failed to finalize wav file: {e}")
        })?;
    }
    Ok(())
}

fn run() -> Result<(), String> {
    let args = parse_args()?;
    let text = read_input_text(args.text)?;

    let model_bytes = fs::read(&args.model)
        .map_err(|e| format!("failed to read model `{}`: {e}", args.model.display()))?;
    let gguf = chibi_core::gguf::read(&model_bytes)
        .map_err(|e| format!("failed to parse model gguf: {e}"))?;
    let model = Model::new(&gguf).map_err(|e| format!("failed to initialize voice model: {e}"))?;

    let yomi = match args.yomi.as_deref() {
        Some(path) if path.is_file() => {
            let bytes = fs::read(path)
                .map_err(|e| format!("failed to read yomi `{}`: {e}", path.display()))?;
            Some(
                MiliYomiZh::from_bytes(&bytes)
                    .map_err(|e| format!("failed to load yomi model: {e}"))?,
            )
        }
        _ => None,
    };

    let frontend = ZhFrontend::new();
    let sentences = match &yomi {
        Some(y) => frontend.frontend_sentences_with_neural(&text, MAX_SENTENCE_CHARS, y),
        None => frontend.frontend_sentences(&text, MAX_SENTENCE_CHARS),
    };

    let sample_rate = model.config.sample_rate as u32;
    let pause_samples = ((sample_rate as u64 * INTER_SENTENCE_PAUSE_MS) / 1000) as usize;
    let options = Options {
        voice: args.voice,
        speed: args.speed,
        pitch_shift: args.pitch,
        pitch_range: 1.0,
        seed: args.seed,
    };

    let mut all_audio: Vec<f32> = Vec::new();
    for sent in &sentences {
        if sent.symbols.is_empty() {
            continue;
        }
        let ids: Vec<usize> = sent
            .symbols
            .iter()
            .filter_map(|s| symbol_id(s).map(usize::from))
            .collect();
        if ids.is_empty() {
            continue;
        }
        let tones: Vec<usize> = sent.tones.iter().take(ids.len()).map(|&t| usize::from(t)).collect();
        if !all_audio.is_empty() {
            all_audio.resize(all_audio.len() + pause_samples, 0.0);
        }
        let out = model
            .synthesize::<String>(&ids, &tones, &options, None, None, Ok)
            .map_err(|e| format!("synthesis failed: {e}"))?;
        all_audio.extend_from_slice(&out.audio);
    }

    if all_audio.is_empty() {
        return Err("no synthesizable Mandarin phonemes found in input text".to_owned());
    }

    write_wav_pcm16_mono(&args.out, sample_rate, &all_audio)?;
    let duration_ms = ((all_audio.len() as u64) * 1000) / (sample_rate.max(1) as u64);
    println!(
        "{{\"ok\":true,\"sampleRate\":{sample_rate},\"samples\":{},\"durationMs\":{duration_ms}}}",
        all_audio.len()
    );
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("mili-tts-cli error: {e}");
            ExitCode::FAILURE
        }
    }
}
