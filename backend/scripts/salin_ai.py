"""
Langkah build di Vercel: salin ai/Modelfile & ai/training_data.jsonl ke backend/ai.

Service backend di Vercel hanya membawa isi folder backend/, padahal kepribadian Buddy
(blok SYSTEM di Modelfile) dan contoh percakapan ada di ai/ di folder utama. Sumber aslinya
tetap ai/ — salinan backend/ai tidak di-commit (lihat .gitignore).
"""

import shutil
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
SUMBER = BACKEND.parent / "ai"
TUJUAN = BACKEND / "ai"

if not (SUMBER / "Modelfile").exists():
    sys.exit(f"ai/Modelfile tidak ditemukan di {SUMBER}")
TUJUAN.mkdir(exist_ok=True)
for nama in ("Modelfile", "training_data.jsonl"):
    if (SUMBER / nama).exists():
        shutil.copy2(SUMBER / nama, TUJUAN / nama)
        print(f"disalin: ai/{nama} -> backend/ai/{nama}")
