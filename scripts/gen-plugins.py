#!/usr/bin/env python3
"""Generate plugins/index.json + plugins/<id>.json manifests.

Run from the repo root:  python3 scripts/gen-plugins.py

Two groups of entries:

* bundled models (MODELS / LLM_MODELS): shipped inside the package as the
  offline snapshot, listed in the bundled index with "bundled": true;
* catalog models (CATALOG_ASR / CATALOG_LLM): optional plugins that are only
  installed on demand from the online index ("bundled": false); their manifests
  live in this repo (plugins/<id>.json) and are served from GitHub.

For every model file the real upstream size and sha256 are fetched (Hugging Face
via hf-mirror for LFS files; small non-LFS files such as tokens.txt are
downloaded and hashed locally; GitHub release assets use the API digest).  The
generated manifests embed `sha256` so the app verifies downloads.

Requires network access and curl (or urllib); no third-party packages.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import subprocess
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLUGIN_DIR = os.path.join(ROOT, "plugins")
HF_MIRROR = "https://hf-mirror.com"
UA = "Mozilla/5.0 (tux-asr gen-plugins)"

MODELS = [
    {
        "id": "sense-voice",
        "name": "SenseVoiceSmall",
        "type": "sense_voice",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["multilingual", "punctuation", "itn"],
        "desc": {
            "zh": "多语种（中/英/日/韩/粤），自带标点与 ITN，CPU 速度快，推荐默认使用。",
            "en": "Multilingual (zh/en/ja/ko/yue) with punctuation and ITN; fast on CPU — the recommended default.",
        },
        "files": [
            {
                "path": "sense-voice/model.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/model.int8.onnx",
                "minBytes": 100 * 1024 * 1024,
            },
            {
                "path": "sense-voice/tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/tokens.txt",
                "minBytes": 1024,
            },
        ],
    },
    {
        "id": "paraformer-zh",
        "name": "Paraformer-zh",
        "type": "paraformer",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["zh"],
        "desc": {
            "zh": "中文非自回归模型，速度极快；输出不带标点，适合中文短句/转写。",
            "en": "Non-autoregressive Chinese model, extremely fast; output has no punctuation — good for short Chinese phrases.",
        },
        "files": [
            {
                "path": "paraformer-zh/model.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-2024-03-09/resolve/main/model.int8.onnx",
                "minBytes": 100 * 1024 * 1024,
            },
            {
                "path": "paraformer-zh/tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-2024-03-09/resolve/main/tokens.txt",
                "minBytes": 1024,
            },
        ],
    },
    {
        "id": "paraformer-zh-small",
        "name": "Paraformer-zh-small",
        "type": "paraformer",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["zh", "lightweight"],
        "desc": {
            "zh": "中文轻量版 Paraformer（int8 约 82MB），更省内存，精度略低。",
            "en": "Lightweight Chinese Paraformer (int8, ~82MB); less memory, slightly lower accuracy.",
        },
        "files": [
            {
                "path": "paraformer-zh-small/model.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-small-2024-03-09/resolve/main/model.int8.onnx",
                "minBytes": 50 * 1024 * 1024,
            },
            {
                "path": "paraformer-zh-small/tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-small-2024-03-09/resolve/main/tokens.txt",
                "minBytes": 1024,
            },
        ],
    },
    {
        "id": "whisper-small",
        "name": "Whisper small",
        "type": "whisper",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["multilingual"],
        "desc": {
            "zh": "多语种 Whisper small（int8，共约 375MB），CPU 上比 SenseVoice 慢，默认中文识别。",
            "en": "Multilingual Whisper small; slower on CPU, Chinese by default.",
        },
        "files": [
            {
                "path": "whisper-small/small-encoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-encoder.int8.onnx",
                "minBytes": 50 * 1024 * 1024,
            },
            {
                "path": "whisper-small/small-decoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-decoder.int8.onnx",
                "minBytes": 100 * 1024 * 1024,
            },
            {
                "path": "whisper-small/small-tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-tokens.txt",
                "minBytes": 1024,
            },
        ],
    },
    {
        "id": "zipformer-zh",
        "name": "Zipformer zh",
        "type": "transducer",
        "quantization": "int8",
        "hotwords": True,
        "capabilities": ["zh", "hotwords"],
        "desc": {
            "zh": "中文 Zipformer transducer（int8 约 73MB）：唯一支持解码期热词（contextual biasing）的模型，人名/术语多时选它；不带标点，速度比 SenseVoice 慢。",
            "en": "Chinese Zipformer transducer (int8, ~73MB): the only model with decoding-time hotwords (contextual biasing) — pick it when names/jargon matter; no punctuation and slower than SenseVoice.",
        },
        "files": [
            {
                "path": "zipformer-zh/encoder.int8.onnx",
                "url": "https://huggingface.co/pkufool/icefall-asr-zipformer-wenetspeech-20230615/resolve/main/exp/encoder-epoch-12-avg-4.int8.onnx",
                "minBytes": 60 * 1024 * 1024,
            },
            {
                "path": "zipformer-zh/decoder.int8.onnx",
                "url": "https://huggingface.co/pkufool/icefall-asr-zipformer-wenetspeech-20230615/resolve/main/exp/decoder-epoch-12-avg-4.int8.onnx",
                "minBytes": 2500000,
            },
            {
                "path": "zipformer-zh/joiner.int8.onnx",
                "url": "https://huggingface.co/pkufool/icefall-asr-zipformer-wenetspeech-20230615/resolve/main/exp/joiner-epoch-12-avg-4.int8.onnx",
                "minBytes": 1500000,
            },
            {
                "path": "zipformer-zh/tokens.txt",
                "url": "https://huggingface.co/pkufool/icefall-asr-zipformer-wenetspeech-20230615/resolve/main/data/lang_char/tokens.txt",
                "minBytes": 20 * 1024,
            },
        ],
    },
]

LLM_MODELS = [
    {
        "id": "qwen3-0.6b",
        "name": {"zh": "Qwen3-0.6B（Q4_K_M）", "en": "Qwen3-0.6B (Q4_K_M)"},
        "file": "Qwen3-0.6B-Q4_K_M.gguf",
        "url": "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf",
        "minBytes": 360 * 1024 * 1024,
        "capabilities": ["local-llm", "qwen3"],
        "desc": {
            "zh": "约 378MB，CPU 速度快，适合摘要/改写/问答等简单任务。",
            "en": "~378MB, fast on CPU, good for summarising / rewriting / simple Q&A.",
        },
    },
    {
        "id": "qwen3-1.7b",
        "name": {"zh": "Qwen3-1.7B（Q4_K_M）", "en": "Qwen3-1.7B (Q4_K_M)"},
        "file": "Qwen3-1.7B-Q4_K_M.gguf",
        "url": "https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf",
        "minBytes": 1050 * 1024 * 1024,
        "capabilities": ["local-llm", "qwen3"],
        "desc": {
            "zh": "约 1.03GB，效果更好一些，CPU 速度比 0.6B 慢。",
            "en": "~1.03GB, a bit better quality, slower than 0.6B on CPU.",
        },
    },
]

# Optional catalog plugins (bundled: false) — browsed and installed from the modal.
CATALOG_ASR = [
    {
        "id": "whisper-tiny",
        "name": "Whisper tiny",
        "type": "whisper",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["multilingual", "lightweight"],
        "desc": {
            "zh": "多语种 Whisper tiny（int8，共约 98MB）：体积最小、启动最快，精度一般；默认中文解码。",
            "en": "Multilingual Whisper tiny (int8, ~98MB total): smallest and fastest to start, modest accuracy; Chinese decoding by default.",
        },
        "files": [
            {
                "path": "whisper-tiny/tiny-encoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny/resolve/main/tiny-encoder.int8.onnx",
                "minBytes": 10 * 1024 * 1024,
            },
            {
                "path": "whisper-tiny/tiny-decoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny/resolve/main/tiny-decoder.int8.onnx",
                "minBytes": 70 * 1024 * 1024,
            },
            {
                "path": "whisper-tiny/tiny-tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny/resolve/main/tiny-tokens.txt",
                "minBytes": 100 * 1024,
            },
        ],
    },
    {
        "id": "whisper-base",
        "name": "Whisper base",
        "type": "whisper",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["multilingual"],
        "desc": {
            "zh": "多语种 Whisper base（int8，共约 153MB）：比 tiny 准一些、比 small 省内存；默认中文解码。",
            "en": "Multilingual Whisper base (int8, ~153MB total): more accurate than tiny and lighter than small; Chinese decoding by default.",
        },
        "files": [
            {
                "path": "whisper-base/base-encoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base/resolve/main/base-encoder.int8.onnx",
                "minBytes": 20 * 1024 * 1024,
            },
            {
                "path": "whisper-base/base-decoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base/resolve/main/base-decoder.int8.onnx",
                "minBytes": 100 * 1024 * 1024,
            },
            {
                "path": "whisper-base/base-tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base/resolve/main/base-tokens.txt",
                "minBytes": 100 * 1024,
            },
        ],
    },
    {
        "id": "whisper-medium",
        "name": "Whisper medium",
        "type": "whisper",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["multilingual", "large"],
        "desc": {
            "zh": "多语种 Whisper medium（int8，共约 900MB）：精度更高，但体积大、CPU 上明显更慢；默认中文解码。",
            "en": "Multilingual Whisper medium (int8, ~900MB total): better accuracy but large and noticeably slower on CPU; Chinese decoding by default.",
        },
        "files": [
            {
                "path": "whisper-medium/medium-encoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-medium/resolve/main/medium-encoder.int8.onnx",
                "minBytes": 300 * 1024 * 1024,
            },
            {
                "path": "whisper-medium/medium-decoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-medium/resolve/main/medium-decoder.int8.onnx",
                "minBytes": 450 * 1024 * 1024,
            },
            {
                "path": "whisper-medium/medium-tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-medium/resolve/main/medium-tokens.txt",
                "minBytes": 100 * 1024,
            },
        ],
    },
    {
        "id": "zipformer-en",
        "name": "Zipformer en",
        "type": "transducer",
        "quantization": "int8",
        "hotwords": False,
        "capabilities": ["en"],
        "desc": {
            "zh": "英文 Zipformer transducer（int8 约 70MB）：英文语音输入专用；不支持热词与标点。",
            "en": "English Zipformer transducer (int8, ~70MB): for English dictation; no hotwords or punctuation.",
        },
        "files": [
            {
                "path": "zipformer-en/encoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-zipformer-en-2023-06-26/resolve/main/encoder-epoch-99-avg-1.int8.onnx",
                "minBytes": 60 * 1024 * 1024,
            },
            {
                "path": "zipformer-en/decoder.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-zipformer-en-2023-06-26/resolve/main/decoder-epoch-99-avg-1.onnx",
                "minBytes": 1500000,
            },
            {
                "path": "zipformer-en/joiner.int8.onnx",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-zipformer-en-2023-06-26/resolve/main/joiner-epoch-99-avg-1.int8.onnx",
                "minBytes": 150000,
            },
            {
                "path": "zipformer-en/tokens.txt",
                "url": "https://huggingface.co/csukuangfj/sherpa-onnx-zipformer-en-2023-06-26/resolve/main/tokens.txt",
                "minBytes": 1024,
            },
        ],
    },
]

CATALOG_LLM = [
    {
        "id": "qwen3-4b",
        "name": {"zh": "Qwen3-4B（Q4_K_M）", "en": "Qwen3-4B (Q4_K_M)"},
        "file": "Qwen3-4B-Q4_K_M.gguf",
        "url": "https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf",
        "minBytes": 2300 * 1024 * 1024,
        "capabilities": ["local-llm", "qwen3"],
        "desc": {
            "zh": "约 2.3GB，效果明显好于 1.7B；CPU 较慢，建议 8GB 以上内存。",
            "en": "~2.3GB, clearly better than 1.7B; slower on CPU, 8GB+ RAM recommended.",
        },
    },
    {
        "id": "qwen3-8b",
        "name": {"zh": "Qwen3-8B（Q4_K_M）", "en": "Qwen3-8B (Q4_K_M)"},
        "file": "Qwen3-8B-Q4_K_M.gguf",
        "url": "https://huggingface.co/unsloth/Qwen3-8B-GGUF/resolve/main/Qwen3-8B-Q4_K_M.gguf",
        "minBytes": 4500 * 1024 * 1024,
        "capabilities": ["local-llm", "qwen3"],
        "desc": {
            "zh": "约 4.7GB，质量最好；CPU 很慢，建议 16GB 以上内存。",
            "en": "~4.7GB, best quality; very slow on CPU, 16GB+ RAM recommended.",
        },
    },
]


def http_get(url: str, dest: str | None = None, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310
        data = r.read()
    if dest:
        with open(dest, "wb") as fh:
            fh.write(data)
    return data


def hf_head(mirror_url: str) -> tuple[int, str]:
    """HEAD a hf-mirror resolve URL (following redirects) -> (size, x-linked-etag)."""
    out = ""
    for attempt in range(5):
        out = subprocess.run(
            ["curl", "-sIL", "--max-time", "60", "-A", UA, mirror_url],
            capture_output=True,
            text=True,
            check=False,
        ).stdout
        if "HTTP/" in out and " 429" not in out.split("HTTP/")[-1].split("\n")[0]:
            break
        time.sleep(8 + 8 * attempt)
    size = -1
    etag = ""
    for line in out.splitlines():
        low = line.lower()
        if low.startswith("x-linked-size:"):
            try:
                size = int(line.split(":", 1)[1].strip())
            except ValueError:
                pass
        elif low.startswith("x-linked-etag:"):
            etag = line.split(":", 1)[1].strip().strip('"')
        elif low.startswith("content-length:"):
            try:
                n = int(line.split(":", 1)[1].strip())
                if size < 0:
                    size = n
            except ValueError:
                pass
    return size, etag


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def resolve_file(url: str) -> tuple[int, str]:
    """Return (size, sha256) of the upstream file."""
    m = re.match(r"https://huggingface\.co/([^/]+/[^/]+)/resolve/main/(.+)$", url)
    if m:
        mirror_url = url.replace("https://huggingface.co/", f"{HF_MIRROR}/")
        size, etag = hf_head(mirror_url)
        if size <= 0:
            raise SystemExit(f"cannot HEAD {mirror_url}")
        if re.fullmatch(r"[0-9a-f]{64}", etag):
            return size, etag  # LFS file: X-Linked-ETag is the sha256
        # small non-LFS file (e.g. tokens.txt): download via mirror and hash locally
        with tempfile.NamedTemporaryFile(delete=False) as tf:
            tmp = tf.name
        try:
            out = None
            for attempt in range(6):
                out = subprocess.run(
                    ["curl", "-fsSL", "--max-time", "120", "-A", UA, "-o", tmp, mirror_url],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                if out.returncode == 0:
                    break
                time.sleep(10 + 10 * attempt)
            if out is None or out.returncode != 0:
                raise SystemExit(f"download failed for {url}: {out.stderr.strip() if out else '?'}")
            got = os.path.getsize(tmp)
            if got != size:
                raise SystemExit(f"size mismatch for {url}: head={size} got={got}")
            return size, sha256_file(tmp)
        finally:
            try:
                os.unlink(tmp)
            except OSError:
                pass
    m = re.match(r"https://github\.com/([^/]+/[^/]+)/releases/download/([^/]+)/(.+)$", url)
    if m:
        repo, tag, name = m.group(1), m.group(2), m.group(3)
        rel = json.loads(http_get(f"https://api.github.com/repos/{repo}/releases/tags/{tag}"))
        for a in rel.get("assets", []):
            if a["name"] == name:
                digest = (a.get("digest") or "").replace("sha256:", "")
                if not digest:
                    raise SystemExit(f"github asset has no sha256 digest: {name}")
                return int(a["size"]), digest.lower()
        raise SystemExit(f"GitHub asset not found: {repo} {tag} {name}")
    raise SystemExit(f"unsupported url: {url}")


def emit_asr(spec: dict, bundled: bool, index_entries: list[dict]) -> None:
    files = []
    for f in spec["files"]:
        size, sha = resolve_file(f["url"])
        if size < f["minBytes"]:
            raise SystemExit(f"{f['path']}: real size {size} < minBytes {f['minBytes']}")
        files.append(
            {
                "path": f["path"],
                "url": f["url"],
                "sizeBytes": size,
                "minBytes": f["minBytes"],
                "sha256": sha,
            }
        )
    manifest = {
        "apiVersion": 1,
        "id": spec["id"],
        "kind": "asr-model",
        "version": "1.0.0",
        "type": spec["type"],
        "quantization": spec["quantization"],
        "hotwords": spec["hotwords"],
        "capabilities": spec["capabilities"],
        "name": {"zh": spec["name"], "en": spec["name"]},
        "desc": spec["desc"],
        "files": files,
    }
    raw = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with open(os.path.join(PLUGIN_DIR, spec["id"] + ".json"), "wb") as fh:
        fh.write(raw)
    total = sum(f["sizeBytes"] for f in files)
    index_entries.append(
        {
            "id": spec["id"],
            "kind": "asr-model",
            "bundled": bundled,
            "apiVersion": 1,
            "version": manifest["version"],
            "name": spec["name"],
            "description": spec["desc"],
            "sizeBytes": total,
            "capabilities": spec["capabilities"],
            "manifest": spec["id"] + ".json",
            "manifestSha256": sha256_bytes(raw),
        }
    )
    print(f"{spec['id']}: {len(files)} files, {total} bytes, bundled={bundled}")


def emit_llm(spec: dict, bundled: bool, index_entries: list[dict]) -> None:
    size, sha = resolve_file(spec["url"])
    if size < spec["minBytes"]:
        raise SystemExit(f"{spec['id']}: real size {size} < minBytes {spec['minBytes']}")
    manifest = {
        "apiVersion": 1,
        "id": spec["id"],
        "kind": "llm-model",
        "version": "1.0.0",
        "capabilities": spec["capabilities"],
        "name": spec["name"],
        "desc": spec["desc"],
        "files": [
            {
                "path": spec["file"],
                "url": spec["url"],
                "sizeBytes": size,
                "minBytes": spec["minBytes"],
                "sha256": sha,
            }
        ],
    }
    raw = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with open(os.path.join(PLUGIN_DIR, spec["id"] + ".json"), "wb") as fh:
        fh.write(raw)
    index_entries.append(
        {
            "id": spec["id"],
            "kind": "llm-model",
            "bundled": bundled,
            "apiVersion": 1,
            "version": manifest["version"],
            "name": spec["name"]["zh"],
            "description": spec["desc"],
            "sizeBytes": size,
            "capabilities": spec["capabilities"],
            "manifest": spec["id"] + ".json",
            "manifestSha256": sha256_bytes(raw),
        }
    )
    print(f"{spec['id']}: 1 file, {size} bytes, bundled={bundled}")


def main() -> None:
    os.makedirs(PLUGIN_DIR, exist_ok=True)
    index_entries: list[dict] = []
    for spec in MODELS:
        emit_asr(spec, True, index_entries)
    for spec in LLM_MODELS:
        emit_llm(spec, True, index_entries)
    for spec in CATALOG_ASR:
        emit_asr(spec, False, index_entries)
    for spec in CATALOG_LLM:
        emit_llm(spec, False, index_entries)

    index = {
        "apiVersion": 1,
        "updated": "2026-12-31",
        "plugins": index_entries,
    }
    with open(os.path.join(PLUGIN_DIR, "index.json"), "w", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(f"wrote plugins/index.json ({len(index_entries)} entries)")


if __name__ == "__main__":
    sys.exit(main())
