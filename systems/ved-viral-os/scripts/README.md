# Scripts

- `local_ingest.py`: creates local/source-provided ingestion JSON and extracts audio with ffmpeg when available.
- `validate_json.py`: validates JSON artifacts in schemas/tests/content_queue/workflows.

These scripts do not scrape platforms and do not publish content.

Usage:

```bash
cd /Users/vedantswami/ved-viral-os
python3 scripts/validate_json.py
python3 scripts/local_ingest.py --platform local --creator Ved --file /path/to/clip.mp4 --caption "raw idea"
```
