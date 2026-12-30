"""sherpa-onnx ASR 服务（FastAPI）。

支持多种模型（通过环境变量选择）：
  ASR_MODEL_TYPE   sense_voice | paraformer | whisper
  ASR_MODEL_FILE   sense_voice / paraformer 的 onnx 模型路径
  ASR_TOKENS_FILE  tokens 路径
  ASR_ENCODER_FILE / ASR_DECODER_FILE  whisper 的 encoder / decoder 路径
  ASR_LANGUAGE     whisper 的语言（默认 zh）
  ASR_VAD_FILE     Silero VAD 模型路径

接口：
  GET  /health                       健康检查
  POST /v1/audio/transcriptions      OpenAI 兼容的转写接口（multipart: file）
  POST /transcribe                   同上，简写别名
  GET  /docs                         Swagger UI
"""

import logging
import os
import re
import subprocess
import tempfile
import threading

import numpy as np
import sherpa_onnx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s"
)
logger = logging.getLogger("sherpa_asr")

MODEL_TYPE = os.environ.get("ASR_MODEL_TYPE", "sense_voice").strip().lower()
MODEL_FILE = os.environ.get("ASR_MODEL_FILE", "/models/sense-voice/model.int8.onnx")
TOKENS_FILE = os.environ.get("ASR_TOKENS_FILE", "/models/sense-voice/tokens.txt")
ENCODER_FILE = os.environ.get("ASR_ENCODER_FILE", "")
DECODER_FILE = os.environ.get("ASR_DECODER_FILE", "")
JOINER_FILE = os.environ.get("ASR_JOINER_FILE", "")
HOTWORDS_FILE = os.environ.get("ASR_HOTWORDS_FILE", "").strip()
HOTWORDS_SCORE = float(os.environ.get("ASR_HOTWORDS_SCORE", "1.5"))
ASR_LANGUAGE = os.environ.get("ASR_LANGUAGE", "auto").strip().lower()
VAD_MODEL = os.environ.get(
    "ASR_VAD_FILE", os.environ.get("SHERPA_VAD_MODEL", "/models/silero_vad.onnx")
)
VAD_THRESHOLD = float(os.environ.get("ASR_VAD_THRESHOLD", "0.5"))
VAD_MIN_SILENCE = float(os.environ.get("ASR_VAD_MIN_SILENCE", "0.4"))
VAD_MIN_SPEECH = float(os.environ.get("ASR_VAD_MIN_SPEECH", "0.25"))
VAD_MAX_SPEECH = float(os.environ.get("ASR_VAD_MAX_SPEECH", "20"))
ASR_AUTO_GAIN = os.environ.get("ASR_AUTO_GAIN", "0").strip().lower() in ("1", "true", "yes")
NUM_THREADS = int(os.environ.get("SHERPA_THREADS", "4"))
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "200"))
SAMPLE_RATE = 16000

LOADED_MODEL = ""


def _hotwords_ready() -> bool:
    """热词文件存在且非空时才启用解码期热词（modified_beam_search）。"""
    if not HOTWORDS_FILE:
        return False
    try:
        return os.path.isfile(HOTWORDS_FILE) and os.path.getsize(HOTWORDS_FILE) > 0
    except OSError:
        return False


def build_recognizer():
    """按环境变量加载模型；transducer 模型在热词文件有内容时启用 context biasing。"""
    global LOADED_MODEL
    logger.info("Loading ASR model type=%s (threads=%d)", MODEL_TYPE, NUM_THREADS)
    if MODEL_TYPE in ("sense_voice", "sense-voice", "sensevoice"):
        rec = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=MODEL_FILE,
            tokens=TOKENS_FILE,
            num_threads=NUM_THREADS,
            use_itn=True,
            language="auto",
        )
        LOADED_MODEL = os.path.basename(MODEL_FILE)
    elif MODEL_TYPE == "paraformer":
        rec = sherpa_onnx.OfflineRecognizer.from_paraformer(
            paraformer=MODEL_FILE,
            tokens=TOKENS_FILE,
            num_threads=NUM_THREADS,
        )
        LOADED_MODEL = os.path.basename(MODEL_FILE)
    elif MODEL_TYPE == "whisper":
        lang = ASR_LANGUAGE if ASR_LANGUAGE and ASR_LANGUAGE != "auto" else "zh"
        rec = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=ENCODER_FILE,
            decoder=DECODER_FILE,
            tokens=TOKENS_FILE,
            language=lang,
            task="transcribe",
            num_threads=NUM_THREADS,
        )
        LOADED_MODEL = os.path.basename(ENCODER_FILE)
    elif MODEL_TYPE in ("transducer", "zipformer"):
        kwargs = dict(
            encoder=ENCODER_FILE,
            decoder=DECODER_FILE,
            joiner=JOINER_FILE,
            tokens=TOKENS_FILE,
            num_threads=NUM_THREADS,
        )
        if _hotwords_ready():
            # sherpa-onnx 只有 transducer 支持热词，且必须用 modified_beam_search；
            # 中文 char-based 模型用 modeling_unit=cjkchar，热词文件一行一个词。
            kwargs.update(
                decoding_method="modified_beam_search",
                max_active_paths=4,
                modeling_unit="cjkchar",
                hotwords_file=HOTWORDS_FILE,
                hotwords_score=HOTWORDS_SCORE,
            )
            logger.info("hotwords enabled: %s (score=%.2f)", HOTWORDS_FILE, HOTWORDS_SCORE)
        else:
            kwargs.update(decoding_method="greedy_search")
        rec = sherpa_onnx.OfflineRecognizer.from_transducer(**kwargs)
        LOADED_MODEL = os.path.basename(ENCODER_FILE)
    else:
        raise ValueError(f"Unsupported ASR_MODEL_TYPE: {MODEL_TYPE}")
    logger.info("ASR model loaded: type=%s file=%s", MODEL_TYPE, LOADED_MODEL)
    return rec


def _hotwords_mtime() -> float:
    if not HOTWORDS_FILE:
        return 0.0
    try:
        return os.path.getmtime(HOTWORDS_FILE) if os.path.isfile(HOTWORDS_FILE) else 0.0
    except OSError:
        return -1.0


recognizer = build_recognizer()
_HOTWORDS_MTIME = _hotwords_mtime()


def _maybe_reload_hotwords():
    """热词文件被宿主端改写后（mtime 变化）原地重建 recognizer，调用方需持有 _lock。"""
    global recognizer, _HOTWORDS_MTIME
    if MODEL_TYPE not in ("transducer", "zipformer"):
        return
    m = _hotwords_mtime()
    if m == _HOTWORDS_MTIME:
        return
    try:
        recognizer = build_recognizer()
        _HOTWORDS_MTIME = m
        logger.info("hotwords reloaded (mtime=%s)", m)
    except Exception as e:  # 热词文件写坏时保留旧 recognizer
        logger.error("hotwords reload failed: %s", e)

vad = None
vad_window = 512
if os.path.exists(VAD_MODEL):
    vad_cfg = sherpa_onnx.VadModelConfig()
    vad_cfg.silero_vad.model = VAD_MODEL
    vad_cfg.silero_vad.threshold = VAD_THRESHOLD
    vad_cfg.silero_vad.min_silence_duration = VAD_MIN_SILENCE
    vad_cfg.silero_vad.min_speech_duration = VAD_MIN_SPEECH
    vad_cfg.silero_vad.max_speech_duration = VAD_MAX_SPEECH
    vad_cfg.sample_rate = SAMPLE_RATE
    vad_cfg.num_threads = 1
    vad = sherpa_onnx.VoiceActivityDetector(vad_cfg, buffer_size_in_seconds=60)
    vad_window = vad_cfg.silero_vad.window_size
    logger.info("VAD enabled (window=%d samples)", vad_window)
else:
    logger.warning(
        "VAD model %s not found; long audio will be recognized as a single chunk",
        VAD_MODEL,
    )

# sherpa-onnx 的 recognizer / VAD 实例不是线程安全的，用锁串行化识别
_lock = threading.Lock()

app = FastAPI(title="sherpa-onnx ASR", version="1.1.0")


def decode_audio(data: bytes) -> np.ndarray:
    """用 ffmpeg 把任意格式音频解码成 16k 单声道 float32。"""
    with tempfile.NamedTemporaryFile(prefix="sherpa_asr_", suffix=".bin") as f:
        f.write(data)
        f.flush()
        try:
            proc = subprocess.run(
                [
                    "ffmpeg", "-nostdin", "-v", "error", "-i", f.name,
                    "-f", "f32le", "-acodec", "pcm_f32le",
                    "-ac", "1", "-ar", str(SAMPLE_RATE), "pipe:1",
                ],
                capture_output=True,
                timeout=600,
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=400, detail="audio decoding timed out")
    if proc.returncode != 0:
        msg = proc.stderr.decode("utf-8", "ignore")[:500]
        raise HTTPException(status_code=400, detail=f"ffmpeg failed to decode audio: {msg}")
    samples = np.frombuffer(proc.stdout, dtype=np.float32).copy()
    if samples.size == 0:
        raise HTTPException(status_code=400, detail="decoded audio is empty")
    return samples


def _recognize_one(samples: np.ndarray):
    stream = recognizer.create_stream()
    stream.accept_waveform(SAMPLE_RATE, samples)
    recognizer.decode_stream(stream)
    return stream.result


def _norm_lang(value: str) -> str:
    # sherpa-onnx 返回的 SenseVoice 语言形如 "<|zh|>"
    return (value or "").strip().strip("<|>").strip()


def _join_texts(parts):
    text = " ".join(p.strip() for p in parts if p and p.strip())
    # 去掉中文（含中文标点）之间的多余空格
    text = re.sub(
        r"(?<=[\u4e00-\u9fff，。！？、；：])\s+(?=[\u4e00-\u9fff，。！？、；：])",
        "",
        text,
    )
    return text.strip()


def transcribe(samples: np.ndarray):
    """返回 (text, language)。有 VAD 时按语音段切分识别，否则整段识别。"""
    if ASR_AUTO_GAIN and samples.size:
        peak = float(np.max(np.abs(samples)))
        if 0.0001 < peak < 0.9:
            gain = min(0.9 / peak, 8.0)
            if gain > 1.0:
                samples = samples * gain
                logger.info("auto gain applied: peak=%.4f gain=%.2f", peak, gain)
    texts = []
    lang = ""
    with _lock:
        _maybe_reload_hotwords()
        if vad is not None:
            vad.reset()
            for i in range(0, len(samples), vad_window):
                vad.accept_waveform(samples[i : i + vad_window])
            vad.flush()
            while not vad.empty():
                seg = np.asarray(vad.front.samples, dtype=np.float32)
                r = _recognize_one(seg)
                seg_text = getattr(r, "text", "") or ""
                if seg_text.strip():
                    texts.append(seg_text)
                lang = _norm_lang(getattr(r, "lang", "") or getattr(r, "language", "")) or lang
                vad.pop()
        if not texts:
            # 没检测到语音（或未启用 VAD）时，退回整段识别
            r = _recognize_one(samples)
            texts.append(getattr(r, "text", "") or "")
            lang = _norm_lang(getattr(r, "lang", "") or getattr(r, "language", "")) or lang
    return _join_texts(texts), lang


async def _handle(file: UploadFile):
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="empty file")
    if len(data) > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"file too large (max {MAX_UPLOAD_MB} MB)")

    def _process() -> dict:
        samples = decode_audio(data)
        text, lang = transcribe(samples)
        return {
            "text": text,
            "language": lang,
            "duration": round(len(samples) / SAMPLE_RATE, 2),
        }

    return await run_in_threadpool(_process)


@app.get("/")
def root():
    return {
        "service": "sherpa-onnx ASR",
        "model_type": MODEL_TYPE,
        "model": LOADED_MODEL,
        "endpoints": [
            "GET /health",
            "POST /v1/audio/transcriptions",
            "POST /transcribe",
        ],
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_type": MODEL_TYPE,
        "model": LOADED_MODEL,
        "sample_rate": SAMPLE_RATE,
        "threads": NUM_THREADS,
        "vad": vad is not None,
        "vad_threshold": VAD_THRESHOLD,
        "vad_min_silence": VAD_MIN_SILENCE,
        "vad_min_speech": VAD_MIN_SPEECH,
        "vad_max_speech": VAD_MAX_SPEECH,
        "auto_gain": ASR_AUTO_GAIN,
    }


@app.post("/v1/audio/transcriptions")
async def transcriptions(
    file: UploadFile = File(...),
    model: str | None = Form(None),
    language: str | None = Form(None),
    response_format: str | None = Form(None),
):
    # model / language / response_format 为兼容 OpenAI 客户端而接收，当前忽略
    return await _handle(file)


@app.post("/transcribe")
async def transcribe_alias(file: UploadFile = File(...), language: str | None = Form(None)):
    return await _handle(file)
