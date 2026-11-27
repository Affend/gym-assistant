"""
=========================================================================
 GYMBOT CHATBOT (CLI) — Ollama + data gym dari database
=========================================================================
CARA PAKAI (dari folder backend):

  Mode Ollama (default, jawaban natural dari AI lokal):
      python chatbot.py

  Mode demo (tanpa Ollama, tampil data mentah):
      $env:CHAT_MODE="demo"; python chatbot.py

  Mode FastAPI (lewat server: uvicorn app.main:app):
      $env:CHAT_MODE="fastapi"; python chatbot.py
=========================================================================
"""

import os

import requests

from app.config import get_settings
from app.data import load_data
from app.data.repository import DataLoadError
from app.services.ai import bangun_konteks, tanya_ollama
from app.services.gym import generate_weekly_schedule, print_jadwal

CHAT_MODE = os.environ.get("CHAT_MODE", "ollama")
FASTAPI_URL = os.environ.get("FASTAPI_URL", "http://localhost:8000/chat")


def _via_fastapi(query: str) -> str:
    try:
        r = requests.post(FASTAPI_URL, json={"pertanyaan": query}, timeout=60)
        return r.json()["jawaban"]
    except requests.exceptions.ConnectionError:
        return (
            f"API server tidak bisa dihubungi di {FASTAPI_URL}.\n"
            "Jalankan dulu di terminal lain (folder backend): uvicorn app.main:app --reload"
        )


def jawab(query: str) -> str:
    if CHAT_MODE == "ollama":
        return tanya_ollama(query)
    if CHAT_MODE == "fastapi":
        return _via_fastapi(query)
    return bangun_konteks(query) or "Tidak ada data relevan di dataset untuk pertanyaan ini."


def chat_loop():
    data = load_data()
    mode_label = {
        "ollama": f"Ollama ({get_settings().ollama_model}) — AI lokal",
        "fastapi": "FastAPI server lokal",
        "demo": "Demo — tampilkan data dataset",
    }.get(CHAT_MODE, CHAT_MODE)

    print("=" * 65)
    print(f"  GYMBOT — {mode_label}")
    print(f"  Sumber data: {data.source}")
    print("=" * 65)
    print("  Contoh pertanyaan:")
    print("  - apa itu diet body contest?")
    print("  - protein dada ayam berapa?")
    print("  - bedanya bulking vs bulking contest prep apa?")
    print("  - jadwal diet_body_contest 70")
    print("  Ketik 'exit' untuk keluar")
    print("=" * 65)

    while True:
        try:
            query = input("\nKamu: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nSampai jumpa!")
            break

        if not query:
            continue
        if query.lower() in ("exit", "quit", "q"):
            print("Sampai jumpa!")
            break

        # Shortcut generate jadwal: "jadwal <program> <berat_badan>"
        if query.lower().startswith("jadwal "):
            parts = query.split()
            if len(parts) == 3:
                try:
                    print_jadwal(generate_weekly_schedule(program=parts[1], berat_badan_kg=float(parts[2])))
                except (ValueError, KeyError) as e:
                    print(f"GymBot: {e}")
                continue

        print("\nGymBot: ", end="", flush=True)
        print(jawab(query))


if __name__ == "__main__":
    try:
        chat_loop()
    except DataLoadError as e:
        print(f"ERROR: {e}")
        raise SystemExit(1)
