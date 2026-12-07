"""
=========================================================================
 GYM ASSISTANT FINE-TUNING SCRIPT
=========================================================================
Script ini melakukan 2 hal:
1. Buat model custom "gymbot" dari Modelfile (kepribadian + parameter)
2. Test model dengan contoh pertanyaan dari training_data.jsonl, memakai
   prompt yang sama dengan aplikasi (persona + pengetahuan gym + fakta relevan)

Catatan: ini belum fine-tuning bobot model — kepribadian ditanam lewat
blok SYSTEM di Modelfile. Backend juga membaca blok SYSTEM yang sama,
jadi kepribadian Buddy cukup diubah di Modelfile saja.

CARA PAKAI (dari root proyek, pakai python dari virtualenv backend):
    backend/.venv/Scripts/python ai/finetune.py

PRASYARAT:
    - Ollama sudah terinstall dan jalan
    - qwen2.5:7b sudah didownload (ollama pull qwen2.5:7b) — base model di Modelfile
    - Modelfile & training_data.jsonl ada di folder ai/ (sama dengan script ini)
=========================================================================
"""

import json
import os
import random
import subprocess
import sys
import time
from pathlib import Path

import requests

OLLAMA_URL   = "http://127.0.0.1:11434"
MODEL_NAME   = "gymbot"
AI_DIR        = Path(__file__).resolve().parent
MODELFILE     = AI_DIR / "Modelfile"
TRAINING_DATA = AI_DIR / "training_data.jsonl"


def cek_ollama_jalan():
    """Cek apakah Ollama server aktif."""
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        return r.status_code == 200
    except requests.exceptions.RequestException:
        return False


def buat_model_custom():
    """
    Buat model gymbot dari Modelfile.
    Ini yang 'menanam' kepribadian dan parameter ke dalam model.
    """
    print("=" * 60)
    print("STEP 1 — Membuat model custom 'gymbot'...")
    print("=" * 60)

    if not os.path.exists(MODELFILE):
        print(f"ERROR: File '{MODELFILE}' tidak ditemukan!")
        print("Pastikan Modelfile ada di folder yang sama.")
        return False

    result = subprocess.run(
        ["ollama", "create", MODEL_NAME, "-f", str(MODELFILE)],
        capture_output=True, text=True
    )

    if result.returncode == 0:
        print(f"Model '{MODEL_NAME}' berhasil dibuat!")
        return True
    else:
        print(f"Gagal membuat model: {result.stderr}")
        return False


def load_training_data():
    """Load contoh percakapan dari training_data.jsonl."""
    if not os.path.exists(TRAINING_DATA):
        print(f"WARNING: '{TRAINING_DATA}' tidak ditemukan, skip testing.")
        return []
    data = []
    with open(TRAINING_DATA, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                data.append(json.loads(line))
    return data


def penyusun_prompt():
    """
    Pakai penyusun prompt backend supaya tes mencerminkan jawaban asli di aplikasi.
    Tanpa itu model hanya dapat persona tanpa data gym, sehingga angkanya mengarang.
    None kalau dependensi backend belum terpasang.
    """
    sys.path.insert(0, str(AI_DIR.parent / "backend"))
    try:
        from app.services.prompts import build_messages
        from app.services.retrieval import catatan_untuk
    except ImportError as e:
        print(f"(Info: prompt backend tidak dipakai — {e}.")
        print(" Jalankan pakai python dari backend/.venv supaya tesnya sama dengan aplikasi.)")
        return None
    return lambda q: build_messages(q, catatan=catatan_untuk(q) or None)


def test_model(n_samples=3):
    """
    Test model gymbot dengan beberapa pertanyaan dari training data.
    Bandingkan jawaban model dengan jawaban ideal di training data.
    """
    print("\n" + "=" * 60)
    print("STEP 2 — Testing model gymbot...")
    print("=" * 60)

    training_data = load_training_data()
    if not training_data:
        return

    susun = penyusun_prompt()
    if susun:
        # Contoh "fewshot" sudah ikut di system prompt — jangan dipakai sebagai soal tes.
        training_data = [d for d in training_data if not d.get("fewshot")] or training_data

    # Ambil beberapa sample untuk test
    samples = random.sample(training_data, min(n_samples, len(training_data)))

    for i, sample in enumerate(samples, 1):
        pertanyaan = sample["messages"][0]["content"]
        jawaban_ideal = sample["messages"][1]["content"]

        print(f"\n[Test {i}/{n_samples}]")
        print(f"Pertanyaan : {pertanyaan}")
        print(f"Ideal      : {jawaban_ideal[:100]}...")

        # Kirim ke model gymbot
        try:
            messages = susun(pertanyaan) if susun else [{"role": "user", "content": pertanyaan}]
            r = requests.post(f"{OLLAMA_URL}/api/chat", json={
                "model": MODEL_NAME,
                "messages": messages,
                "stream": False,
            }, timeout=120)
            jawaban_model = r.json()["message"]["content"]
            print(f"Buddy     : {jawaban_model[:200]}...")
        except Exception as e:
            print(f"Error test: {e}")

        print("-" * 60)
        time.sleep(1)


def lihat_model_tersedia():
    """Tampilkan semua model Ollama yang sudah ada."""
    print("\n" + "=" * 60)
    print("Model Ollama yang tersedia di laptop kamu:")
    print("=" * 60)
    try:
        r = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        models = r.json().get("models", [])
        if models:
            for m in models:
                print(f"  - {m['name']} ({round(m.get('size', 0) / 1e9, 1)} GB)")
        else:
            print("  Belum ada model. Jalankan: ollama pull qwen2.5:7b")
    except requests.exceptions.RequestException:
        print("  Tidak bisa konek ke Ollama.")


if __name__ == "__main__":
    print("\n GYM ASSISTANT FINE-TUNING SCRIPT")
    print("=" * 60)

    # Cek Ollama jalan
    if not cek_ollama_jalan():
        print("ERROR: Ollama tidak aktif!")
        print("Jalankan Ollama dulu, atau cek apakah sudah terinstall.")
        exit(1)

    print("Ollama aktif!")
    lihat_model_tersedia()

    # Buat model custom
    if buat_model_custom():
        # Test model
        test_model(n_samples=3)

        print("\n" + "=" * 60)
        print("SELESAI! Langkah selanjutnya:")
        print("  1. cd backend")
        print("  2. python chatbot.py")
        print("  3. Coba tanya: 'apa itu diet body contest?'")
        print("=" * 60)
