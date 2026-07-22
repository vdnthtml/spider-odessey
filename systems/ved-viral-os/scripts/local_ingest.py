#!/usr/bin/env python3
"""Local/source-provided media ingestion helper for Ved Viral OS.

Creates a source_item JSON stub. If ffmpeg is installed and a local media file is provided,
extracts 16k mono WAV for transcription by a configured STT provider.
This script does not scrape platforms and does not publish anywhere.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def maybe_extract_audio(media_path: Path, out_dir: Path):
    if not media_path.exists() or not shutil.which("ffmpeg"):
        return None
    audio_path = out_dir / f"{media_path.stem}.wav"
    subprocess.run([
        "ffmpeg", "-y", "-i", str(media_path), "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", str(audio_path)
    ], check=True)
    return str(audio_path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--platform", required=True)
    parser.add_argument("--creator", default="")
    parser.add_argument("--url", default="")
    parser.add_argument("--file", default="")
    parser.add_argument("--caption", default="")
    parser.add_argument("--out", default="data/ingested")
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    ref = args.url or args.file or args.caption
    item = {
        "source_platform": args.platform,
        "creator": args.creator,
        "source_url": args.url,
        "local_file": args.file,
        "title_or_caption": args.caption,
        "source_url_hash": sha256_text(ref),
        "ingested_at": datetime.now(timezone.utc).isoformat(),
        "ownership_status": "manual_or_owned" if args.file else "public_metadata_only",
        "status": "needs_transcription_or_analysis",
        "risk_flags": []
    }
    if args.file:
        audio = maybe_extract_audio(Path(args.file), out_dir)
        if audio:
            item["extracted_audio"] = audio
    out_file = out_dir / f"source_item_{item['source_url_hash'][:12]}.json"
    out_file.write_text(json.dumps(item, indent=2), encoding="utf-8")
    print(out_file)


if __name__ == "__main__":
    main()
